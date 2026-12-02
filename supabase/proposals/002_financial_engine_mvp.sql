-- =============================================================================
-- PROPUESTA DE MIGRACIÓN (NO EJECUTADA EN PRODUCCIÓN)
-- Archivo: supabase/proposals/002_financial_engine_mvp.sql
-- Prerrequisito: Ejecutar DESPUÉS de 001_harden_rls_and_migrate_owner.sql
-- Objetivo:
--   1. Incorporar saldos de liquidez (Banco y Efectivo) y cotización USD/ARS en profiles.
--   2. Soportar moneda original (USD / ARS) en assets, debts y transactions, y tipo de deuda
--      (personal / card / loan) en debts, conservando TODAS las columnas existentes.
--   3. Crear tabla public.financial_snapshots para gráficos históricos 100% reales
--      (sin valores interpolados ficticios), protegida con RLS estricta de propietario.
-- =============================================================================

BEGIN;

-- 1) Columnas aditivas con defaults seguros (cero ruptura de contratos existentes)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS bank_balance_usd numeric(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cash_balance_usd numeric(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS usd_ars_rate numeric(12, 2) NOT NULL DEFAULT 1200;

ALTER TABLE public.assets
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'USD',
  ADD COLUMN IF NOT EXISTS original_amount numeric(14, 2);

ALTER TABLE public.debts
  ADD COLUMN IF NOT EXISTS debt_category text NOT NULL DEFAULT 'personal',
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'USD',
  ADD COLUMN IF NOT EXISTS original_amount numeric(14, 2);

ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'USD',
  ADD COLUMN IF NOT EXISTS original_amount numeric(14, 2),
  ADD COLUMN IF NOT EXISTS payment_source text;

-- 2) Tabla de snapshots históricos reales (1 fila por día y usuario, sin interpolaciones)
CREATE TABLE IF NOT EXISTS public.financial_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  snapshot_date date NOT NULL,
  liquidity_usd numeric(12, 2) NOT NULL DEFAULT 0,
  assets_usd numeric(12, 2) NOT NULL DEFAULT 0,
  debts_usd numeric(12, 2) NOT NULL DEFAULT 0,
  net_worth_usd numeric(12, 2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT financial_snapshots_user_date_unique UNIQUE (user_id, snapshot_date)
);

CREATE INDEX IF NOT EXISTS idx_financial_snapshots_user_date
  ON public.financial_snapshots (user_id, snapshot_date ASC);

-- 3) Seguridad estricta idéntica al resto del esquema (cero acceso anon, solo propietario)
REVOKE ALL ON public.financial_snapshots FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.financial_snapshots TO authenticated;
ALTER TABLE public.financial_snapshots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS financial_snapshots_owner_select ON public.financial_snapshots;
DROP POLICY IF EXISTS financial_snapshots_owner_insert ON public.financial_snapshots;
DROP POLICY IF EXISTS financial_snapshots_owner_update ON public.financial_snapshots;
DROP POLICY IF EXISTS financial_snapshots_owner_delete ON public.financial_snapshots;

CREATE POLICY financial_snapshots_owner_select
  ON public.financial_snapshots FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  );

CREATE POLICY financial_snapshots_owner_insert
  ON public.financial_snapshots FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  );

CREATE POLICY financial_snapshots_owner_update
  ON public.financial_snapshots FOR UPDATE TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  )
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  );

CREATE POLICY financial_snapshots_owner_delete
  ON public.financial_snapshots FOR DELETE TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  );

COMMIT;
