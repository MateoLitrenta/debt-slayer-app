-- =============================================================================
-- MEDIDA DE CONTENCIÓN INMEDIATA (NO EJECUTADA EN PRODUCCIÓN)
-- Archivo: supabase/proposals/000_emergency_containment.sql
-- Propósito:
--   Si se detecta actividad sospechosa o acceso no autorizado antes de completar
--   el alta del propietario en Supabase Auth, este script bloquea de inmediato
--   todo acceso público (anon y otras cuentas) a las 5 tablas financieras sin
--   eliminar ningún registro.
--
-- Efecto:
--   - Elimina las 5 políticas públicas *_chicha_personal_access.
--   - Revoca permisos de tabla al rol anon.
--   - La app pública dejará de leer/escribir producción hasta aplicar
--     001_harden_rls_and_migrate_owner.sql y activar NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH=true.
-- =============================================================================

BEGIN;

DROP POLICY IF EXISTS profiles_chicha_personal_access ON public.profiles;
DROP POLICY IF EXISTS assets_chicha_personal_access ON public.assets;
DROP POLICY IF EXISTS debts_chicha_personal_access ON public.debts;
DROP POLICY IF EXISTS physical_stats_chicha_personal_access ON public.physical_stats;
DROP POLICY IF EXISTS transactions_chicha_personal_access ON public.transactions;

DO $$
BEGIN
  IF to_regclass('public.financial_snapshots') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS financial_snapshots_chicha_personal_access ON public.financial_snapshots';
    EXECUTE 'REVOKE ALL ON public.financial_snapshots FROM anon';
  END IF;
END $$;

REVOKE ALL ON public.profiles, public.assets, public.debts, public.physical_stats, public.transactions FROM anon;

COMMIT;
