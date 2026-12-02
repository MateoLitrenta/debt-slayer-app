-- =============================================================================
-- PLAN DE RECUPERACIÓN / ROLLBACK CONTROLADO (NO EJECUTADO)
-- Archivo: supabase/proposals/001_rollback_plan.sql
-- Propósito:
--   Si tras aplicar 001_harden_rls_and_migrate_owner.sql se necesita diagnosticar
--   un problema de acceso del propietario sin perder datos ni reabrir anon:
--     - Opción 1 (Recomendada): Re-aplicar el claim app_metadata.debt_slayer_owner
--       en auth.users y refrescar sesión (signOut + signIn).
--     - Opción 2 (Emergencia): Restaurar desde snapshot previo en Supabase Dashboard
--       (Database -> Backups / Point-in-Time Recovery).
-- =============================================================================

-- Opción 1: Verificar y reparar el claim de propietario sin debilitar RLS
/*
UPDATE auth.users
SET raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"debt_slayer_owner": true}'::jsonb
WHERE id = '<OWNER_AUTH_UID>'::uuid;

SELECT id, email, raw_app_meta_data
FROM auth.users
WHERE id = '<OWNER_AUTH_UID>'::uuid;
*/

-- Verificación rápida de filas del propietario tras rollback o reparación
/*
SELECT
  (SELECT count(*) FROM public.profiles WHERE id = '<OWNER_AUTH_UID>'::uuid) AS profiles_count,
  (SELECT count(*) FROM public.assets WHERE user_id = '<OWNER_AUTH_UID>'::uuid) AS assets_count,
  (SELECT count(*) FROM public.debts WHERE user_id = '<OWNER_AUTH_UID>'::uuid) AS debts_count,
  (SELECT count(*) FROM public.physical_stats WHERE user_id = '<OWNER_AUTH_UID>'::uuid) AS physical_stats_count,
  (SELECT count(*) FROM public.transactions WHERE user_id = '<OWNER_AUTH_UID>'::uuid) AS transactions_count;
*/
