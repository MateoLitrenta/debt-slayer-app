-- =============================================================================
-- PROPUESTA DE MIGRACIÓN (NO EJECUTADA EN PRODUCCIÓN)
-- Archivo: supabase/proposals/001_harden_rls_and_migrate_owner.sql
-- Objetivo:
--   1. Migrar el perfil existente (11111111-1111-1111-1111-111111111111) y todos
--      sus registros hijos al auth.users.id real del propietario SIN pérdida de datos.
--   2. Eliminar las 5 políticas públicas vulnerables (*_chicha_personal_access).
--   3. Revocar permisos de tabla del rol anon.
--   4. Aplicar políticas RLS estrictas TO authenticated basadas en auth.uid()
--      y claim inmutable app_metadata.debt_slayer_owner = true.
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
  v_assets_before integer;
  v_debts_before integer;
  v_phys_before integer;
  v_tx_before integer;
  v_assets_after integer;
  v_debts_after integer;
  v_phys_after integer;
  v_tx_after integer;
BEGIN
  IF v_owner_id = '00000000-0000-0000-0000-000000000000'::uuid THEN
    RAISE EXCEPTION 'Debés reemplazar v_owner_id por el UUID real de auth.users antes de ejecutar esta migración.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = v_owner_id) THEN
    RAISE EXCEPTION 'El usuario % no existe en auth.users. Crealo primero en Authentication -> Users.', v_owner_id;
  END IF;

  -- Marcar claim de propietario en app_metadata (no editable por el usuario)
  UPDATE auth.users
  SET raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"debt_slayer_owner": true}'::jsonb
  WHERE id = v_owner_id;

  -- Conteos previos para auditoría de integridad
  SELECT count(*) INTO v_assets_before FROM public.assets WHERE user_id = v_legacy_id;
  SELECT count(*) INTO v_debts_before  FROM public.debts WHERE user_id = v_legacy_id;
  SELECT count(*) INTO v_phys_before   FROM public.physical_stats WHERE user_id = v_legacy_id;
  SELECT count(*) INTO v_tx_before     FROM public.transactions WHERE user_id = v_legacy_id;

  -- 1) Copiar perfil existente al nuevo UUID (preservando nivel, XP, patrimonio y username)
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = v_legacy_id)
     AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_owner_id) THEN
    INSERT INTO public.profiles (id, username, current_level, current_xp, net_worth)
    SELECT v_owner_id, username, current_level, current_xp, net_worth
    FROM public.profiles
    WHERE id = v_legacy_id;
  END IF;

  -- 2) Reasignar todas las filas hijas al nuevo UUID sin disparar ON DELETE CASCADE
  UPDATE public.assets         SET user_id = v_owner_id WHERE user_id = v_legacy_id;
  UPDATE public.debts          SET user_id = v_owner_id WHERE user_id = v_legacy_id;
  UPDATE public.physical_stats SET user_id = v_owner_id WHERE user_id = v_legacy_id;
  UPDATE public.transactions   SET user_id = v_owner_id WHERE user_id = v_legacy_id;

  IF to_regclass('public.financial_snapshots') IS NOT NULL THEN
    EXECUTE format('UPDATE public.financial_snapshots SET user_id = %L WHERE user_id = %L', v_owner_id, v_legacy_id);
  END IF;

  -- 3) Verificar integridad exacta antes de quitar el perfil placeholder
  SELECT count(*) INTO v_assets_after FROM public.assets WHERE user_id = v_owner_id;
  SELECT count(*) INTO v_debts_after  FROM public.debts WHERE user_id = v_owner_id;
  SELECT count(*) INTO v_phys_after   FROM public.physical_stats WHERE user_id = v_owner_id;
  SELECT count(*) INTO v_tx_after     FROM public.transactions WHERE user_id = v_owner_id;

  IF v_assets_after < v_assets_before
     OR v_debts_after < v_debts_before
     OR v_phys_after < v_phys_before
     OR v_tx_after < v_tx_before THEN
    RAISE EXCEPTION 'Falló la verificación de integridad de registros migrados. Se revierte la transacción.';
  END IF;

  -- 4) Eliminar únicamente el registro placeholder ya sin hijos
  DELETE FROM public.profiles WHERE id = v_legacy_id;
END $$;

-- 5) Enlazar profiles.id con auth.users(id) protegiendo contra borrado accidental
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

-- 6) Revocar todo acceso del rol anon sobre las tablas financieras
REVOKE ALL ON public.profiles, public.assets, public.debts, public.physical_stats, public.transactions FROM anon;

-- 7) Garantizar RLS habilitada y forzada en todas las tablas
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.debts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.physical_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

-- 8) Eliminar TODAS las políticas anteriores (incluidas las 5 vulnerables *_chicha_personal_access)
DROP POLICY IF EXISTS profiles_chicha_personal_access ON public.profiles;
DROP POLICY IF EXISTS assets_chicha_personal_access ON public.assets;
DROP POLICY IF EXISTS debts_chicha_personal_access ON public.debts;
DROP POLICY IF EXISTS physical_stats_chicha_personal_access ON public.physical_stats;
DROP POLICY IF EXISTS transactions_chicha_personal_access ON public.transactions;

DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
DROP POLICY IF EXISTS profiles_insert_own ON public.profiles;
DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
DROP POLICY IF EXISTS assets_all_own ON public.assets;
DROP POLICY IF EXISTS debts_all_own ON public.debts;
DROP POLICY IF EXISTS physical_stats_all_own ON public.physical_stats;
DROP POLICY IF EXISTS transactions_all_own ON public.transactions;

-- 9) Crear políticas estrictas TO authenticated (auth.uid() + app_metadata.debt_slayer_owner = true)
--    Sin políticas duplicadas -> elimina también las 95 advertencias de Performance Advisor.

-- PROFILES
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

-- ASSETS
CREATE POLICY assets_owner_select
  ON public.assets FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  );

CREATE POLICY assets_owner_insert
  ON public.assets FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  );

CREATE POLICY assets_owner_update
  ON public.assets FOR UPDATE TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  )
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  );

CREATE POLICY assets_owner_delete
  ON public.assets FOR DELETE TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  );

-- DEBTS
CREATE POLICY debts_owner_select
  ON public.debts FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  );

CREATE POLICY debts_owner_insert
  ON public.debts FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  );

CREATE POLICY debts_owner_update
  ON public.debts FOR UPDATE TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  )
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  );

CREATE POLICY debts_owner_delete
  ON public.debts FOR DELETE TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  );

-- PHYSICAL STATS
CREATE POLICY physical_stats_owner_select
  ON public.physical_stats FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  );

CREATE POLICY physical_stats_owner_insert
  ON public.physical_stats FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  );

CREATE POLICY physical_stats_owner_update
  ON public.physical_stats FOR UPDATE TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  )
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  );

CREATE POLICY physical_stats_owner_delete
  ON public.physical_stats FOR DELETE TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  );

-- TRANSACTIONS
CREATE POLICY transactions_owner_select
  ON public.transactions FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  );

CREATE POLICY transactions_owner_insert
  ON public.transactions FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  );

CREATE POLICY transactions_owner_update
  ON public.transactions FOR UPDATE TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  )
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  );

CREATE POLICY transactions_owner_delete
  ON public.transactions FOR DELETE TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  );

-- 10) Índices recomendados sobre user_id para rendimiento óptimo de RLS
CREATE INDEX IF NOT EXISTS idx_assets_user_id ON public.assets (user_id);
CREATE INDEX IF NOT EXISTS idx_debts_user_id ON public.debts (user_id);
CREATE INDEX IF NOT EXISTS idx_physical_stats_user_id ON public.physical_stats (user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_user_created ON public.transactions (user_id, created_at DESC);

-- 11) Si financial_snapshots ya existía por 002a (modo diferido), cerrarla también al propietario
DO $$
BEGIN
  IF to_regclass('public.financial_snapshots') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON public.financial_snapshots FROM anon';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.financial_snapshots TO authenticated';
    EXECUTE 'ALTER TABLE public.financial_snapshots ENABLE ROW LEVEL SECURITY';
    EXECUTE 'DROP POLICY IF EXISTS financial_snapshots_chicha_personal_access ON public.financial_snapshots';
    EXECUTE 'DROP POLICY IF EXISTS financial_snapshots_all_own ON public.financial_snapshots';
    EXECUTE 'DROP POLICY IF EXISTS financial_snapshots_owner_select ON public.financial_snapshots';
    EXECUTE 'DROP POLICY IF EXISTS financial_snapshots_owner_insert ON public.financial_snapshots';
    EXECUTE 'DROP POLICY IF EXISTS financial_snapshots_owner_update ON public.financial_snapshots';
    EXECUTE 'DROP POLICY IF EXISTS financial_snapshots_owner_delete ON public.financial_snapshots';

    EXECUTE $p$
      CREATE POLICY financial_snapshots_owner_select ON public.financial_snapshots FOR SELECT TO authenticated
      USING ((SELECT auth.uid()) = user_id AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE)
    $p$;
    EXECUTE $p$
      CREATE POLICY financial_snapshots_owner_insert ON public.financial_snapshots FOR INSERT TO authenticated
      WITH CHECK ((SELECT auth.uid()) = user_id AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE)
    $p$;
    EXECUTE $p$
      CREATE POLICY financial_snapshots_owner_update ON public.financial_snapshots FOR UPDATE TO authenticated
      USING ((SELECT auth.uid()) = user_id AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE)
      WITH CHECK ((SELECT auth.uid()) = user_id AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE)
    $p$;
    EXECUTE $p$
      CREATE POLICY financial_snapshots_owner_delete ON public.financial_snapshots FOR DELETE TO authenticated
      USING ((SELECT auth.uid()) = user_id AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE)
    $p$;
  END IF;
END $$;

COMMIT;
