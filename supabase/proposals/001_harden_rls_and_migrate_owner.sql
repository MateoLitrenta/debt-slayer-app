-- =============================================================================
-- PROPUESTA DE MIGRACIÓN (NO EJECUTADA EN PRODUCCIÓN — REQUIERE AUTORIZACIÓN)
-- Archivo: supabase/proposals/001_harden_rls_and_migrate_owner.sql
-- Actualizada para Debt Slayer V1.2 (cubre las 11 tablas y todas las RPCs mvp_*)
--
-- Objetivo:
--   1. Migrar el perfil existente (11111111-1111-1111-1111-111111111111) y todos
--      sus registros hijos al auth.users.id real del propietario SIN pérdida de datos
--      (preservando saldos USD/ARS, cotización, deudas, prioridades, proyectos, trabajos).
--   2. Eliminar TODAS las políticas públicas vulnerables (*_chicha_personal_access).
--   3. Revocar TODOS los permisos de tabla y RPCs del rol anon.
--   4. Aplicar políticas RLS estrictas TO authenticated basadas en auth.uid()
--      y claim inmutable app_metadata.debt_slayer_owner = true en las 11 tablas:
--        profiles, assets, debts, physical_stats, transactions, financial_snapshots,
--        income_sources, user_projects, expense_templates, custom_habits, user_jobs.
--   5. Enlazar public.profiles(id) -> auth.users(id) con ON DELETE RESTRICT.
--
-- INSTRUCCIONES:
--   Reemplazar '00000000-0000-0000-0000-000000000000' por el UUID real creado
--   en Supabase Auth para el propietario ANTES de ejecutar.
-- =============================================================================

BEGIN;

DO $$
DECLARE
  v_legacy_id uuid := '11111111-1111-1111-1111-111111111111'::uuid;
  v_owner_id  uuid := '00000000-0000-0000-0000-000000000000'::uuid; -- <-- REEMPLAZAR CON <OWNER_AUTH_UID>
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
  v_cols text;
  v_select_cols text;
BEGIN
  IF v_owner_id = '00000000-0000-0000-0000-000000000000'::uuid THEN
    RAISE EXCEPTION 'Debés reemplazar v_owner_id por el UUID real de auth.users antes de ejecutar esta migración.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = v_owner_id) THEN
    RAISE EXCEPTION 'El usuario % no existe en auth.users. Crealo primero en Authentication -> Users.', v_owner_id;
  END IF;

  -- Marcar claim inmutable de propietario en app_metadata (no editable por el usuario)
  UPDATE auth.users
  SET raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"debt_slayer_owner": true}'::jsonb
  WHERE id = v_owner_id;

  -- 1) Copiar perfil existente preservando TODAS las columnas de liquidez USD/ARS y progreso
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = v_legacy_id)
     AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_owner_id) THEN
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

    EXECUTE format(
      'INSERT INTO public.profiles (%s) SELECT %s FROM public.profiles WHERE id = %L',
      v_cols,
      v_select_cols,
      v_legacy_id
    );
  END IF;

  -- 2) Reasignar TODAS las filas hijas existentes y verificar integridad tabla por tabla
  FOREACH v_table IN ARRAY v_child_tables LOOP
    IF to_regclass('public.' || v_table) IS NOT NULL THEN
      EXECUTE format('SELECT count(*) FROM public.%I WHERE user_id = %L', v_table, v_legacy_id)
        INTO v_before;

      EXECUTE format('UPDATE public.%I SET user_id = %L WHERE user_id = %L', v_table, v_owner_id, v_legacy_id);

      EXECUTE format('SELECT count(*) FROM public.%I WHERE user_id = %L', v_table, v_owner_id)
        INTO v_after;

      IF v_after < v_before THEN
        RAISE EXCEPTION 'Falló verificación de integridad migrando %. Se revierte la transacción.', v_table;
      END IF;
    END IF;
  END LOOP;

  -- 3) Eliminar únicamente el registro placeholder legado ya sin hijos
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

-- 6) Endurecer TODAS las tablas hijas existentes (10 tablas -> total 11 con profiles)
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

-- 7) Revocar EXECUTE de anon/PUBLIC sobre todas las RPCs financieras mvp_*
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
END $$;

-- 7B) Garantizar aislamiento absoluto de public.auth_rate_limits (solo service_role)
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
