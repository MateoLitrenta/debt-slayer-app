-- =============================================================================
-- MIGRACIÓN DEFINITIVA DE SEGURIDAD Y PROPIETARIO — DEBT SLAYER V1.2
-- Archivo: supabase/proposals/001_harden_rls_and_migrate_owner.sql
--
-- Propietario verificado en Supabase Auth:
--   OWNER_AUTH_UID = e144f7c7-b292-4579-9afb-7c8a633ba44a
--
-- Objetivo:
--   1. Bloquear escrituras concurrentes durante la transacción y validar guardias
--      estrictas (existencia en auth.users, correo confirmado, ausencia de perfil
--      conflictivo en el UID nuevo y existencia del perfil legado).
--   2. Migrar el perfil existente (11111111-1111-1111-1111-111111111111) y todos
--      sus registros hijos al auth.users.id real del propietario SIN pérdida de datos
--      (preservando nivel, XP, patrimonio, saldos USD/ARS, cotización, updated_at,
--      deudas, prioridades, activos, proyectos, trabajos y movimientos).
--   3. Verificar igualdad exacta de conteos y sumas contables antes de quitar el
--      perfil técnico legado.
--   4. Eliminar TODAS las políticas públicas vulnerables (*_chicha_personal_access).
--   5. Revocar TODOS los permisos del rol anon sobre las 12 tablas y todas las RPCs.
--   6. Aplicar políticas RLS estrictas TO authenticated basadas en auth.uid()
--      y claim inmutable app_metadata.debt_slayer_owner = true en las 11 tablas
--      financieras y mantener public.auth_rate_limits aislada solo para service_role.
--   7. Enlazar public.profiles(id) -> auth.users(id) con ON DELETE RESTRICT.
-- =============================================================================

BEGIN;

DO $$
DECLARE
  v_legacy_id uuid := '11111111-1111-1111-1111-111111111111'::uuid;
  v_owner_id  uuid := 'e144f7c7-b292-4579-9afb-7c8a633ba44a'::uuid;
  v_email_confirmed timestamptz;
  v_table text;
  v_child_tables text[] := ARRAY[
    'assets',
    'debts',
    'physical_stats',
    'transactions',
    'financial_snapshots',
    'income_sources',
    'user_projects',
    'expense_templates',
    'custom_habits',
    'user_jobs'
  ];
  v_before integer;
  v_after integer;
  v_remaining_legacy integer;
  v_debts_sum_before numeric;
  v_debts_sum_after numeric;
  v_assets_sum_before numeric;
  v_assets_sum_after numeric;
  v_xp_before integer;
  v_xp_after integer;
  v_cols text;
  v_select_cols text;
BEGIN
  -- Guardia 1: impedir ejecución con UUID placeholder
  IF v_owner_id = '00000000-0000-0000-0000-000000000000'::uuid THEN
    RAISE EXCEPTION 'Debés especificar un v_owner_id válido de auth.users antes de ejecutar esta migración.';
  END IF;

  -- Guardia 2: confirmar existencia y correo verificado del propietario en auth.users
  SELECT email_confirmed_at INTO v_email_confirmed
  FROM auth.users
  WHERE id = v_owner_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'El usuario % no existe en auth.users. Se aborta la migración.', v_owner_id;
  END IF;

  IF v_email_confirmed IS NULL THEN
    RAISE EXCEPTION 'El usuario % no tiene correo confirmado en auth.users. Se aborta la migración.', v_owner_id;
  END IF;

  -- Bloquear escrituras concurrentes durante toda la migración transaccional
  LOCK TABLE public.profiles IN SHARE ROW EXCLUSIVE MODE;
  FOREACH v_table IN ARRAY v_child_tables LOOP
    IF to_regclass('public.' || v_table) IS NOT NULL THEN
      EXECUTE format('LOCK TABLE public.%I IN SHARE ROW EXCLUSIVE MODE', v_table);
    END IF;
  END LOOP;

  -- Guardia 3: confirmar existencia del perfil legado y ausencia de perfil conflictivo
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_legacy_id) THEN
    RAISE EXCEPTION 'No existe el perfil legado %. Si la migración ya se aplicó, no ejecutar nuevamente.', v_legacy_id;
  END IF;

  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = v_owner_id) THEN
    RAISE EXCEPTION 'Ya existe un perfil conflictivo para %. Se aborta para evitar sobrescrituras.', v_owner_id;
  END IF;

  -- Sumas contables previas para verificación de integridad exacta
  SELECT current_xp INTO v_xp_before FROM public.profiles WHERE id = v_legacy_id;
  SELECT coalesce(sum(total_amount), 0) INTO v_debts_sum_before FROM public.debts WHERE user_id = v_legacy_id;
  SELECT coalesce(sum(value_amount), 0) INTO v_assets_sum_before FROM public.assets WHERE user_id = v_legacy_id;

  -- Marcar claim inmutable de propietario exclusivamente en app_metadata (jamás en metadatos editables por cliente)
  UPDATE auth.users
  SET raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"debt_slayer_owner": true}'::jsonb
  WHERE id = v_owner_id;

  -- 1) Copiar perfil existente preservando TODAS las columnas de liquidez USD/ARS, XP, nivel y metadatos
  v_cols := 'id, username, current_level, current_xp, net_worth';
  v_select_cols := format('%L::uuid, username, current_level, current_xp, net_worth', v_owner_id);

  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'bank_balance_usd') THEN
    v_cols := v_cols || ', bank_balance_usd';
    v_select_cols := v_select_cols || ', bank_balance_usd';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'cash_balance_usd') THEN
    v_cols := v_cols || ', cash_balance_usd';
    v_select_cols := v_select_cols || ', cash_balance_usd';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'bank_balance_ars') THEN
    v_cols := v_cols || ', bank_balance_ars';
    v_select_cols := v_select_cols || ', bank_balance_ars';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'cash_balance_ars') THEN
    v_cols := v_cols || ', cash_balance_ars';
    v_select_cols := v_select_cols || ', cash_balance_ars';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'usd_ars_rate') THEN
    v_cols := v_cols || ', usd_ars_rate';
    v_select_cols := v_select_cols || ', usd_ars_rate';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'updated_at') THEN
    v_cols := v_cols || ', updated_at';
    v_select_cols := v_select_cols || ', updated_at';
  END IF;

  EXECUTE format(
    'INSERT INTO public.profiles (%s) SELECT %s FROM public.profiles WHERE id = %L',
    v_cols,
    v_select_cols,
    v_legacy_id
  );

  -- 2) Reasignar TODAS las filas hijas conservando IDs y relaciones, verificando conteos exactos
  FOREACH v_table IN ARRAY v_child_tables LOOP
    IF to_regclass('public.' || v_table) IS NOT NULL THEN
      EXECUTE format('SELECT count(*) FROM public.%I WHERE user_id = %L', v_table, v_legacy_id)
        INTO v_before;

      EXECUTE format('UPDATE public.%I SET user_id = %L WHERE user_id = %L', v_table, v_owner_id, v_legacy_id);

      EXECUTE format('SELECT count(*) FROM public.%I WHERE user_id = %L', v_table, v_owner_id)
        INTO v_after;

      EXECUTE format('SELECT count(*) FROM public.%I WHERE user_id = %L', v_table, v_legacy_id)
        INTO v_remaining_legacy;

      IF v_after <> v_before OR v_remaining_legacy <> 0 THEN
        RAISE EXCEPTION 'Falló verificación de integridad migrando % (antes: %, después: %, remanentes: %). Se revierte.',
          v_table, v_before, v_after, v_remaining_legacy;
      END IF;
    END IF;
  END LOOP;

  -- Verificación de igualdad contable exacta (XP, suma de deudas y suma de activos)
  SELECT current_xp INTO v_xp_after FROM public.profiles WHERE id = v_owner_id;
  SELECT coalesce(sum(total_amount), 0) INTO v_debts_sum_after FROM public.debts WHERE user_id = v_owner_id;
  SELECT coalesce(sum(value_amount), 0) INTO v_assets_sum_after FROM public.assets WHERE user_id = v_owner_id;

  IF v_xp_after <> v_xp_before OR v_debts_sum_after <> v_debts_sum_before OR v_assets_sum_after <> v_assets_sum_before THEN
    RAISE EXCEPTION 'Discrepancia contable detectada tras reasignación (XP %/%, deudas %/%, activos %/%). Se revierte.',
      v_xp_before, v_xp_after, v_debts_sum_before, v_debts_sum_after, v_assets_sum_before, v_assets_sum_after;
  END IF;

  -- 3) Eliminar únicamente el registro técnico legado ya sin ningún hijo asociado
  DELETE FROM public.profiles WHERE id = v_legacy_id;
END $$;

-- 4) Enlazar profiles.id con auth.users(id) protegiendo contra borrado accidental
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE table_schema = 'public'
      AND table_name = 'profiles'
      AND constraint_name = 'profiles_id_auth_users_fkey'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_id_auth_users_fkey
      FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE RESTRICT;
  END IF;
END $$;

-- 5) Endurecer public.profiles y tablas base (revocar anon, eliminar políticas vulnerables, RLS estricta)
REVOKE ALL ON public.profiles, public.assets, public.debts, public.physical_stats, public.transactions FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS profiles_chicha_personal_access ON public.profiles;
DROP POLICY IF EXISTS assets_chicha_personal_access ON public.assets;
DROP POLICY IF EXISTS debts_chicha_personal_access ON public.debts;
DROP POLICY IF EXISTS physical_stats_chicha_personal_access ON public.physical_stats;
DROP POLICY IF EXISTS transactions_chicha_personal_access ON public.transactions;
DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
DROP POLICY IF EXISTS profiles_insert_own ON public.profiles;
DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
DROP POLICY IF EXISTS profiles_owner_select ON public.profiles;
DROP POLICY IF EXISTS profiles_owner_insert ON public.profiles;
DROP POLICY IF EXISTS profiles_owner_update ON public.profiles;

CREATE POLICY profiles_owner_select
  ON public.profiles FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) = id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  );

CREATE POLICY profiles_owner_insert
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  );

CREATE POLICY profiles_owner_update
  ON public.profiles FOR UPDATE TO authenticated
  USING (
    (SELECT auth.uid()) = id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  )
  WITH CHECK (
    (SELECT auth.uid()) = id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  );

-- 6) Endurecer TODAS las tablas hijas existentes (10 tablas -> total 11 financieras con profiles)
DO $$
DECLARE
  v_table text;
  v_tables text[] := ARRAY[
    'assets',
    'debts',
    'physical_stats',
    'transactions',
    'financial_snapshots',
    'income_sources',
    'user_projects',
    'expense_templates',
    'custom_habits',
    'user_jobs'
  ];
BEGIN
  FOREACH v_table IN ARRAY v_tables LOOP
    IF to_regclass('public.' || v_table) IS NOT NULL THEN
      EXECUTE format('REVOKE ALL ON public.%I FROM anon', v_table);
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', v_table);
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_table);

      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', v_table || '_chicha_personal_access', v_table);
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', v_table || '_all_own', v_table);
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', v_table || '_owner_select', v_table);
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', v_table || '_owner_insert', v_table);
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', v_table || '_owner_update', v_table);
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', v_table || '_owner_delete', v_table);

      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id AND coalesce(((SELECT auth.jwt()) -> ''app_metadata'' ->> ''debt_slayer_owner'')::boolean, false) IS TRUE)',
        v_table || '_owner_select',
        v_table
      );
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id AND coalesce(((SELECT auth.jwt()) -> ''app_metadata'' ->> ''debt_slayer_owner'')::boolean, false) IS TRUE)',
        v_table || '_owner_insert',
        v_table
      );
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id AND coalesce(((SELECT auth.jwt()) -> ''app_metadata'' ->> ''debt_slayer_owner'')::boolean, false) IS TRUE) WITH CHECK ((SELECT auth.uid()) = user_id AND coalesce(((SELECT auth.jwt()) -> ''app_metadata'' ->> ''debt_slayer_owner'')::boolean, false) IS TRUE)',
        v_table || '_owner_update',
        v_table
      );
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id AND coalesce(((SELECT auth.jwt()) -> ''app_metadata'' ->> ''debt_slayer_owner'')::boolean, false) IS TRUE)',
        v_table || '_owner_delete',
        v_table
      );
    END IF;
  END LOOP;
END $$;

-- 7) Revocar EXECUTE de anon/PUBLIC sobre todas las RPCs financieras mvp_* y privadas ds_auth_rate_limit_*
DO $$
DECLARE
  v_proc record;
BEGIN
  FOR v_proc IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname LIKE 'mvp_%'
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', v_proc.sig);
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM anon', v_proc.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', v_proc.sig);
  END LOOP;

  FOR v_proc IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname LIKE 'ds_auth_rate_limit_%'
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', v_proc.sig);
  END LOOP;
END $$;

-- 7B) Garantizar aislamiento absoluto de public.auth_rate_limits (tabla 12 — solo service_role)
DO $$
BEGIN
  IF to_regclass('public.auth_rate_limits') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON public.auth_rate_limits FROM PUBLIC, anon, authenticated';
    EXECUTE 'ALTER TABLE public.auth_rate_limits ENABLE ROW LEVEL SECURITY';
  END IF;
END $$;

-- 8) Índices recomendados sobre user_id para rendimiento óptimo de RLS
CREATE INDEX IF NOT EXISTS idx_assets_user_id ON public.assets (user_id);
CREATE INDEX IF NOT EXISTS idx_debts_user_id ON public.debts (user_id);
CREATE INDEX IF NOT EXISTS idx_physical_stats_user_id ON public.physical_stats (user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_user_created ON public.transactions (user_id, created_at DESC);

COMMIT;
