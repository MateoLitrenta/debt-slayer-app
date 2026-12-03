-- =============================================================================
-- PROPUESTA DE MIGRACIÓN V1.2 (NO EJECUTADA EN PRODUCCIÓN — REQUIERE AUTORIZACIÓN)
-- Archivo: supabase/proposals/005_v12_multicurrency_priority_jobs.sql
--
-- Incluye exclusivamente las mejoras de Debt Slayer V1.2:
--   1. Orden manual de prioridad de deudas (`debts.priority_order` + `mvp_reorder_debts`).
--   2. Liquidez independiente en Pesos (ARS) y Dólares (USD):
--      - `profiles.bank_balance_ars` y `profiles.cash_balance_ars` (DEFAULT NULL).
--      - `financial_snapshots.liquidity_ars` (DEFAULT 0).
--      - RPCs atómicas e idempotentes v2 (`SECURITY INVOKER`) que respetan
--        independencia nominal entre ARS y USD sin conversiones forzadas.
--   3. Módulo "Trabajos actuales":
--      - `public.user_jobs` + `public.transactions.job_id` (`ON DELETE SET NULL`).
--      - RLS estricta exclusiva para el propietario autenticado (`auth.uid()` +
--        `app_metadata.debt_slayer_owner = true`). CERO políticas anónimas nuevas.
--
-- Preservación garantizada:
--   - NO modifica ni elimina registros existentes de `profiles`, `debts`, `assets`,
--     `user_projects`, `transactions` ni `financial_snapshots`.
--   - NO convierte saldos existentes entre ARS y USD.
--   - Se recomienda aplicar `005` y luego `001_harden_rls_and_migrate_owner.sql`
--     al activar el acceso privado definitivo.
-- =============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. PRIORIDAD MANUAL DE DEUDAS
-- ---------------------------------------------------------------------------
ALTER TABLE public.debts
  ADD COLUMN IF NOT EXISTS priority_order integer;

-- Backfill determinístico para deudas existentes sin prioridad asignada
-- (ordena por fecha de creación ascendente, sin alterar montos ni estado)
WITH ranked AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY user_id
      ORDER BY created_at ASC, id ASC
    ) AS rn
  FROM public.debts
  WHERE is_active = true
    AND (total_amount - paid_amount) > 0
    AND priority_order IS NULL
)
UPDATE public.debts d
SET priority_order = r.rn
FROM ranked r
WHERE d.id = r.id;

CREATE INDEX IF NOT EXISTS idx_debts_user_priority
  ON public.debts (user_id, priority_order ASC NULLS LAST, created_at ASC);

-- ---------------------------------------------------------------------------
-- 2. LIQUIDEZ INDEPENDIENTE EN PESOS (ARS) Y DÓLARES (USD)
-- ---------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS bank_balance_ars numeric(14,2) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS cash_balance_ars numeric(14,2) DEFAULT NULL;

ALTER TABLE public.financial_snapshots
  ADD COLUMN IF NOT EXISTS liquidity_ars numeric(14,2) NOT NULL DEFAULT 0;

-- ---------------------------------------------------------------------------
-- 3. TRABAJOS ACTUALES (`public.user_jobs` + `transactions.job_id`)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  employer text NOT NULL CHECK (char_length(trim(employer)) > 0),
  role_title text NOT NULL CHECK (char_length(trim(role_title)) > 0),
  job_type text NOT NULL DEFAULT 'dependencia'
    CHECK (job_type IN ('dependencia', 'freelance', 'medio_tiempo', 'contrato', 'otro')),
  expected_salary numeric(14,2) NOT NULL CHECK (expected_salary > 0),
  currency text NOT NULL DEFAULT 'ARS' CHECK (currency IN ('ARS', 'USD')),
  frequency text NOT NULL DEFAULT 'mensual'
    CHECK (frequency IN ('mensual', 'quincenal', 'semanal', 'bimestral', 'anual', 'eventual')),
  pay_day integer NULL CHECK (pay_day IS NULL OR (pay_day >= 1 AND pay_day <= 31)),
  start_date date NULL,
  notes text NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'ended')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_jobs_user_status
  ON public.user_jobs (user_id, status, created_at DESC);

ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS job_id uuid REFERENCES public.user_jobs(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_transactions_user_job
  ON public.transactions (user_id, job_id)
  WHERE job_id IS NOT NULL;

-- RLS estricta en `user_jobs`: SOLO propietario autenticado (CERO acceso anónimo)
REVOKE ALL ON public.user_jobs FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_jobs TO authenticated;
ALTER TABLE public.user_jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_jobs_chicha_personal_access ON public.user_jobs;
DROP POLICY IF EXISTS user_jobs_owner_select ON public.user_jobs;
DROP POLICY IF EXISTS user_jobs_owner_insert ON public.user_jobs;
DROP POLICY IF EXISTS user_jobs_owner_update ON public.user_jobs;
DROP POLICY IF EXISTS user_jobs_owner_delete ON public.user_jobs;

CREATE POLICY user_jobs_owner_select
  ON public.user_jobs FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  );

CREATE POLICY user_jobs_owner_insert
  ON public.user_jobs FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  );

CREATE POLICY user_jobs_owner_update
  ON public.user_jobs FOR UPDATE TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  )
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  );

CREATE POLICY user_jobs_owner_delete
  ON public.user_jobs FOR DELETE TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND coalesce(((SELECT auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE
  );

-- ---------------------------------------------------------------------------
-- 4. RPC ATÓMICA DE REORDENAMIENTO DE DEUDAS (`SECURITY INVOKER`)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.mvp_reorder_debts(
  p_user_id uuid,
  p_debt_ids uuid[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_idx integer;
  v_id uuid;
  v_distinct_count integer;
  v_owned_count integer;
BEGIN
  IF p_debt_ids IS NULL OR array_length(p_debt_ids, 1) IS NULL THEN
    RETURN jsonb_build_object('updated', 0);
  END IF;

  SELECT count(DISTINCT x) INTO v_distinct_count FROM unnest(p_debt_ids) AS x;
  IF v_distinct_count <> array_length(p_debt_ids, 1) THEN
    RAISE EXCEPTION 'Lista de prioridades inválida: contiene identificadores duplicados.';
  END IF;

  SELECT count(*) INTO v_owned_count
  FROM public.debts
  WHERE user_id = p_user_id
    AND id = ANY(p_debt_ids);

  IF v_owned_count <> v_distinct_count THEN
    RAISE EXCEPTION 'Todas las deudas a reordenar deben pertenecer al usuario propietario.';
  END IF;

  FOR v_idx IN 1..array_length(p_debt_ids, 1) LOOP
    v_id := p_debt_ids[v_idx];
    UPDATE public.debts
    SET priority_order = v_idx
    WHERE id = v_id
      AND user_id = p_user_id;
  END LOOP;

  RETURN jsonb_build_object('updated', v_distinct_count);
END;
$$;

-- ---------------------------------------------------------------------------
-- 5. RPCs ATÓMICAS MULTIMONEDA V2 (ARS Y USD INDEPENDIENTES, SECURITY INVOKER)
-- ---------------------------------------------------------------------------

-- Helper interno: calcula liquidez consolidada en USD SOLO cuando hay cotización válida
CREATE OR REPLACE FUNCTION public.mvp_compute_consolidated_liquidity_usd(
  p_bank_ars numeric,
  p_cash_ars numeric,
  p_bank_usd numeric,
  p_cash_usd numeric,
  p_usd_ars_rate numeric
)
RETURNS numeric
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_usd numeric := round(coalesce(p_bank_usd, 0) + coalesce(p_cash_usd, 0), 2);
  v_ars numeric := round(coalesce(p_bank_ars, 0) + coalesce(p_cash_ars, 0), 2);
BEGIN
  IF v_ars <> 0 AND p_usd_ars_rate IS NOT NULL AND p_usd_ars_rate > 0 THEN
    RETURN round(v_usd + (v_ars / p_usd_ars_rate), 2);
  END IF;
  RETURN v_usd;
END;
$$;

-- 5A. Saldos iniciales / ajuste independiente de ARS, USD y cotización
CREATE OR REPLACE FUNCTION public.mvp_set_initial_balances_v2(
  p_user_id uuid,
  p_bank_ars numeric,
  p_cash_ars numeric,
  p_bank_usd numeric,
  p_cash_usd numeric,
  p_usd_ars_rate numeric,
  p_total_assets numeric,
  p_total_debt numeric,
  p_snapshot_date date,
  p_description text,
  p_client_tx_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_existing_id uuid;
  v_liq_ars numeric;
  v_liq_usd numeric;
  v_net_worth numeric;
  v_tx_id uuid;
BEGIN
  IF p_client_tx_id IS NOT NULL THEN
    SELECT id INTO v_existing_id
    FROM public.transactions
    WHERE user_id = p_user_id AND client_tx_id = p_client_tx_id
    LIMIT 1;

    IF v_existing_id IS NOT NULL THEN
      RETURN jsonb_build_object('duplicate', true, 'transaction_id', v_existing_id);
    END IF;
  END IF;

  v_liq_ars := round(coalesce(p_bank_ars, 0) + coalesce(p_cash_ars, 0), 2);
  v_liq_usd := public.mvp_compute_consolidated_liquidity_usd(
    p_bank_ars, p_cash_ars, p_bank_usd, p_cash_usd, p_usd_ars_rate
  );
  v_net_worth := round(v_liq_usd + coalesce(p_total_assets, 0) - coalesce(p_total_debt, 0), 2);

  UPDATE public.profiles
  SET
    bank_balance_ars = p_bank_ars,
    cash_balance_ars = p_cash_ars,
    bank_balance_usd = p_bank_usd,
    cash_balance_usd = p_cash_usd,
    usd_ars_rate = p_usd_ars_rate,
    net_worth = v_net_worth
  WHERE id = p_user_id;

  INSERT INTO public.transactions (
    user_id, type, amount, description, currency, original_amount, payment_source, client_tx_id
  )
  VALUES (
    p_user_id, 'initial_balance', v_liq_usd, p_description, 'USD', v_liq_usd, 'initial', p_client_tx_id
  )
  RETURNING id INTO v_tx_id;

  INSERT INTO public.financial_snapshots (
    user_id, snapshot_date, liquidity_usd, liquidity_ars, assets_usd, debts_usd, net_worth_usd
  )
  VALUES (
    p_user_id, p_snapshot_date, v_liq_usd, v_liq_ars, coalesce(p_total_assets, 0), coalesce(p_total_debt, 0), v_net_worth
  )
  ON CONFLICT (user_id, snapshot_date)
  DO UPDATE SET
    liquidity_usd = EXCLUDED.liquidity_usd,
    liquidity_ars = EXCLUDED.liquidity_ars,
    assets_usd = EXCLUDED.assets_usd,
    debts_usd = EXCLUDED.debts_usd,
    net_worth_usd = EXCLUDED.net_worth_usd;

  RETURN jsonb_build_object('duplicate', false, 'transaction_id', v_tx_id, 'net_worth', v_net_worth);
END;
$$;

-- 5B. Registro de ingreso multimoneda independiente (+ project_id / job_id)
CREATE OR REPLACE FUNCTION public.mvp_record_income_v2(
  p_user_id uuid,
  p_account text,
  p_currency text,
  p_original_amount numeric,
  p_amount_usd numeric,
  p_tx_type text,
  p_next_level integer,
  p_next_xp integer,
  p_total_assets numeric,
  p_total_debt numeric,
  p_snapshot_date date,
  p_description text,
  p_project_id uuid,
  p_job_id uuid,
  p_client_tx_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_existing_id uuid;
  v_bank_ars numeric;
  v_cash_ars numeric;
  v_bank_usd numeric;
  v_cash_usd numeric;
  v_rate numeric;
  v_liq_ars numeric;
  v_liq_usd numeric;
  v_net_worth numeric;
  v_tx_id uuid;
  v_delta numeric;
BEGIN
  IF p_client_tx_id IS NOT NULL THEN
    SELECT id INTO v_existing_id
    FROM public.transactions
    WHERE user_id = p_user_id AND client_tx_id = p_client_tx_id
    LIMIT 1;
    IF v_existing_id IS NOT NULL THEN
      RETURN jsonb_build_object('duplicate', true, 'transaction_id', v_existing_id);
    END IF;
  END IF;

  SELECT bank_balance_ars, cash_balance_ars, bank_balance_usd, cash_balance_usd, usd_ars_rate
  INTO v_bank_ars, v_cash_ars, v_bank_usd, v_cash_usd, v_rate
  FROM public.profiles
  WHERE id = p_user_id
  FOR UPDATE;

  IF p_currency = 'ARS' THEN
    v_delta := round(greatest(coalesce(p_original_amount, 0), 0), 2);
    IF p_account = 'cash' THEN
      v_cash_ars := round(coalesce(v_cash_ars, 0) + v_delta, 2);
    ELSE
      v_bank_ars := round(coalesce(v_bank_ars, 0) + v_delta, 2);
    END IF;
  ELSE
    v_delta := round(greatest(coalesce(p_amount_usd, 0), 0), 2);
    IF p_account = 'cash' THEN
      v_cash_usd := round(coalesce(v_cash_usd, 0) + v_delta, 2);
    ELSE
      v_bank_usd := round(coalesce(v_bank_usd, 0) + v_delta, 2);
    END IF;
  END IF;

  v_liq_ars := round(coalesce(v_bank_ars, 0) + coalesce(v_cash_ars, 0), 2);
  v_liq_usd := public.mvp_compute_consolidated_liquidity_usd(
    v_bank_ars, v_cash_ars, v_bank_usd, v_cash_usd, v_rate
  );
  v_net_worth := round(v_liq_usd + coalesce(p_total_assets, 0) - coalesce(p_total_debt, 0), 2);

  UPDATE public.profiles
  SET
    current_level = p_next_level,
    current_xp = p_next_xp,
    bank_balance_ars = v_bank_ars,
    cash_balance_ars = v_cash_ars,
    bank_balance_usd = v_bank_usd,
    cash_balance_usd = v_cash_usd,
    net_worth = v_net_worth
  WHERE id = p_user_id;

  INSERT INTO public.transactions (
    user_id, type, amount, description, currency, original_amount, payment_source, project_id, job_id, client_tx_id
  )
  VALUES (
    p_user_id, p_tx_type, coalesce(p_amount_usd, 0), p_description, p_currency, p_original_amount, p_account, p_project_id, p_job_id, p_client_tx_id
  )
  RETURNING id INTO v_tx_id;

  INSERT INTO public.financial_snapshots (
    user_id, snapshot_date, liquidity_usd, liquidity_ars, assets_usd, debts_usd, net_worth_usd
  )
  VALUES (
    p_user_id, p_snapshot_date, v_liq_usd, v_liq_ars, coalesce(p_total_assets, 0), coalesce(p_total_debt, 0), v_net_worth
  )
  ON CONFLICT (user_id, snapshot_date)
  DO UPDATE SET
    liquidity_usd = EXCLUDED.liquidity_usd,
    liquidity_ars = EXCLUDED.liquidity_ars,
    assets_usd = EXCLUDED.assets_usd,
    debts_usd = EXCLUDED.debts_usd,
    net_worth_usd = EXCLUDED.net_worth_usd;

  RETURN jsonb_build_object('duplicate', false, 'transaction_id', v_tx_id, 'net_worth', v_net_worth);
END;
$$;

-- 5C. Registro de gasto multimoneda independiente (ARS descuenta solo ARS; tarjeta suma solo deuda)
CREATE OR REPLACE FUNCTION public.mvp_record_expense_v2(
  p_user_id uuid,
  p_source text,
  p_card_debt_id uuid,
  p_currency text,
  p_original_amount numeric,
  p_amount_usd numeric,
  p_tx_type text,
  p_total_assets numeric,
  p_snapshot_date date,
  p_description text,
  p_client_tx_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_existing_id uuid;
  v_bank_ars numeric;
  v_cash_ars numeric;
  v_bank_usd numeric;
  v_cash_usd numeric;
  v_rate numeric;
  v_liq_ars numeric;
  v_liq_usd numeric;
  v_total_debt numeric;
  v_net_worth numeric;
  v_tx_id uuid;
  v_delta numeric;
BEGIN
  IF p_client_tx_id IS NOT NULL THEN
    SELECT id INTO v_existing_id
    FROM public.transactions
    WHERE user_id = p_user_id AND client_tx_id = p_client_tx_id
    LIMIT 1;
    IF v_existing_id IS NOT NULL THEN
      RETURN jsonb_build_object('duplicate', true, 'transaction_id', v_existing_id);
    END IF;
  END IF;

  SELECT bank_balance_ars, cash_balance_ars, bank_balance_usd, cash_balance_usd, usd_ars_rate
  INTO v_bank_ars, v_cash_ars, v_bank_usd, v_cash_usd, v_rate
  FROM public.profiles
  WHERE id = p_user_id
  FOR UPDATE;

  IF p_source = 'card' AND p_card_debt_id IS NOT NULL THEN
    UPDATE public.debts
    SET total_amount = round(total_amount + greatest(coalesce(p_amount_usd, 0), 0), 2),
        is_active = true
    WHERE id = p_card_debt_id AND user_id = p_user_id;
  ELSIF p_currency = 'ARS' THEN
    v_delta := round(greatest(coalesce(p_original_amount, 0), 0), 2);
    IF p_source = 'cash' THEN
      v_cash_ars := round(coalesce(v_cash_ars, 0) - v_delta, 2);
    ELSE
      v_bank_ars := round(coalesce(v_bank_ars, 0) - v_delta, 2);
    END IF;
  ELSE
    v_delta := round(greatest(coalesce(p_amount_usd, 0), 0), 2);
    IF p_source = 'cash' THEN
      v_cash_usd := round(coalesce(v_cash_usd, 0) - v_delta, 2);
    ELSE
      v_bank_usd := round(coalesce(v_bank_usd, 0) - v_delta, 2);
    END IF;
  END IF;

  SELECT coalesce(sum(greatest(total_amount - paid_amount, 0)), 0)
  INTO v_total_debt
  FROM public.debts
  WHERE user_id = p_user_id;

  v_liq_ars := round(coalesce(v_bank_ars, 0) + coalesce(v_cash_ars, 0), 2);
  v_liq_usd := public.mvp_compute_consolidated_liquidity_usd(
    v_bank_ars, v_cash_ars, v_bank_usd, v_cash_usd, v_rate
  );
  v_net_worth := round(v_liq_usd + coalesce(p_total_assets, 0) - v_total_debt, 2);

  UPDATE public.profiles
  SET
    bank_balance_ars = v_bank_ars,
    cash_balance_ars = v_cash_ars,
    bank_balance_usd = v_bank_usd,
    cash_balance_usd = v_cash_usd,
    net_worth = v_net_worth
  WHERE id = p_user_id;

  INSERT INTO public.transactions (
    user_id, type, amount, description, currency, original_amount, payment_source, client_tx_id
  )
  VALUES (
    p_user_id, p_tx_type, coalesce(p_amount_usd, 0), p_description, p_currency, p_original_amount, p_source, p_client_tx_id
  )
  RETURNING id INTO v_tx_id;

  INSERT INTO public.financial_snapshots (
    user_id, snapshot_date, liquidity_usd, liquidity_ars, assets_usd, debts_usd, net_worth_usd
  )
  VALUES (
    p_user_id, p_snapshot_date, v_liq_usd, v_liq_ars, coalesce(p_total_assets, 0), v_total_debt, v_net_worth
  )
  ON CONFLICT (user_id, snapshot_date)
  DO UPDATE SET
    liquidity_usd = EXCLUDED.liquidity_usd,
    liquidity_ars = EXCLUDED.liquidity_ars,
    assets_usd = EXCLUDED.assets_usd,
    debts_usd = EXCLUDED.debts_usd,
    net_worth_usd = EXCLUDED.net_worth_usd;

  RETURN jsonb_build_object('duplicate', false, 'transaction_id', v_tx_id, 'net_worth', v_net_worth);
END;
$$;

-- 5D. Pago de deuda multimoneda independiente (debita únicamente la moneda elegida)
CREATE OR REPLACE FUNCTION public.mvp_record_debt_payment_v2(
  p_user_id uuid,
  p_debt_id uuid,
  p_source text,
  p_payment_currency text,
  p_source_debit_amount numeric,
  p_amount_usd numeric,
  p_next_level integer,
  p_next_xp integer,
  p_total_assets numeric,
  p_snapshot_date date,
  p_description text,
  p_client_tx_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_existing_id uuid;
  v_total numeric;
  v_paid numeric;
  v_remaining numeric;
  v_effective numeric;
  v_next_paid numeric;
  v_active boolean;
  v_bank_ars numeric;
  v_cash_ars numeric;
  v_bank_usd numeric;
  v_cash_usd numeric;
  v_rate numeric;
  v_liq_ars numeric;
  v_liq_usd numeric;
  v_total_debt numeric;
  v_net_worth numeric;
  v_tx_id uuid;
  v_debit numeric;
BEGIN
  IF p_client_tx_id IS NOT NULL THEN
    SELECT id INTO v_existing_id
    FROM public.transactions
    WHERE user_id = p_user_id AND client_tx_id = p_client_tx_id
    LIMIT 1;
    IF v_existing_id IS NOT NULL THEN
      RETURN jsonb_build_object('duplicate', true, 'transaction_id', v_existing_id);
    END IF;
  END IF;

  SELECT total_amount, paid_amount
  INTO v_total, v_paid
  FROM public.debts
  WHERE id = p_debt_id AND user_id = p_user_id
  FOR UPDATE;

  IF v_total IS NULL THEN
    RAISE EXCEPTION 'Deuda no encontrada para el usuario propietario.';
  END IF;

  v_remaining := greatest(v_total - v_paid, 0);
  v_effective := least(greatest(round(coalesce(p_amount_usd, 0), 2), 0), v_remaining);
  v_next_paid := round(v_paid + v_effective, 2);
  v_active := v_next_paid < v_total;

  UPDATE public.debts
  SET paid_amount = v_next_paid,
      is_active = v_active
  WHERE id = p_debt_id AND user_id = p_user_id;

  SELECT bank_balance_ars, cash_balance_ars, bank_balance_usd, cash_balance_usd, usd_ars_rate
  INTO v_bank_ars, v_cash_ars, v_bank_usd, v_cash_usd, v_rate
  FROM public.profiles
  WHERE id = p_user_id
  FOR UPDATE;

  IF p_source IN ('bank', 'cash') THEN
    IF p_payment_currency = 'ARS' THEN
      v_debit := round(greatest(coalesce(p_source_debit_amount, 0), 0), 2);
      IF p_source = 'cash' THEN
        v_cash_ars := round(coalesce(v_cash_ars, 0) - v_debit, 2);
      ELSE
        v_bank_ars := round(coalesce(v_bank_ars, 0) - v_debit, 2);
      END IF;
    ELSE
      v_debit := v_effective;
      IF p_source = 'cash' THEN
        v_cash_usd := round(coalesce(v_cash_usd, 0) - v_debit, 2);
      ELSE
        v_bank_usd := round(coalesce(v_bank_usd, 0) - v_debit, 2);
      END IF;
    END IF;
  END IF;

  SELECT coalesce(sum(greatest(total_amount - paid_amount, 0)), 0)
  INTO v_total_debt
  FROM public.debts
  WHERE user_id = p_user_id;

  v_liq_ars := round(coalesce(v_bank_ars, 0) + coalesce(v_cash_ars, 0), 2);
  v_liq_usd := public.mvp_compute_consolidated_liquidity_usd(
    v_bank_ars, v_cash_ars, v_bank_usd, v_cash_usd, v_rate
  );
  v_net_worth := round(v_liq_usd + coalesce(p_total_assets, 0) - v_total_debt, 2);

  UPDATE public.profiles
  SET
    current_level = p_next_level,
    current_xp = p_next_xp,
    bank_balance_ars = v_bank_ars,
    cash_balance_ars = v_cash_ars,
    bank_balance_usd = v_bank_usd,
    cash_balance_usd = v_cash_usd,
    net_worth = v_net_worth
  WHERE id = p_user_id;

  INSERT INTO public.transactions (
    user_id, type, amount, description, currency, original_amount, payment_source, client_tx_id
  )
  VALUES (
    p_user_id, 'debt_attack', v_effective, p_description, p_payment_currency, coalesce(p_source_debit_amount, v_effective), p_source, p_client_tx_id
  )
  RETURNING id INTO v_tx_id;

  INSERT INTO public.financial_snapshots (
    user_id, snapshot_date, liquidity_usd, liquidity_ars, assets_usd, debts_usd, net_worth_usd
  )
  VALUES (
    p_user_id, p_snapshot_date, v_liq_usd, v_liq_ars, coalesce(p_total_assets, 0), v_total_debt, v_net_worth
  )
  ON CONFLICT (user_id, snapshot_date)
  DO UPDATE SET
    liquidity_usd = EXCLUDED.liquidity_usd,
    liquidity_ars = EXCLUDED.liquidity_ars,
    assets_usd = EXCLUDED.assets_usd,
    debts_usd = EXCLUDED.debts_usd,
    net_worth_usd = EXCLUDED.net_worth_usd;

  RETURN jsonb_build_object('duplicate', false, 'transaction_id', v_tx_id, 'effective_payment', v_effective, 'net_worth', v_net_worth);
END;
$$;

-- 5E. Alta de activo multimoneda independiente
CREATE OR REPLACE FUNCTION public.mvp_record_asset_addition_v2(
  p_user_id uuid,
  p_name text,
  p_value_usd numeric,
  p_category text,
  p_currency text,
  p_original_amount numeric,
  p_funding text,
  p_next_level integer,
  p_next_xp integer,
  p_snapshot_date date,
  p_description text,
  p_client_tx_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_existing_id uuid;
  v_asset_id uuid;
  v_bank_ars numeric;
  v_cash_ars numeric;
  v_bank_usd numeric;
  v_cash_usd numeric;
  v_rate numeric;
  v_liq_ars numeric;
  v_liq_usd numeric;
  v_total_assets numeric;
  v_total_debt numeric;
  v_net_worth numeric;
  v_tx_id uuid;
BEGIN
  IF p_client_tx_id IS NOT NULL THEN
    SELECT id INTO v_existing_id
    FROM public.transactions
    WHERE user_id = p_user_id AND client_tx_id = p_client_tx_id
    LIMIT 1;
    IF v_existing_id IS NOT NULL THEN
      RETURN jsonb_build_object('duplicate', true, 'transaction_id', v_existing_id);
    END IF;
  END IF;

  INSERT INTO public.assets (user_id, name, value_amount, asset_category, currency, original_amount)
  VALUES (p_user_id, p_name, p_value_usd, p_category, p_currency, p_original_amount)
  RETURNING id INTO v_asset_id;

  SELECT bank_balance_ars, cash_balance_ars, bank_balance_usd, cash_balance_usd, usd_ars_rate
  INTO v_bank_ars, v_cash_ars, v_bank_usd, v_cash_usd, v_rate
  FROM public.profiles
  WHERE id = p_user_id
  FOR UPDATE;

  IF p_funding IN ('bank', 'cash') THEN
    IF p_currency = 'ARS' THEN
      IF p_funding = 'cash' THEN
        v_cash_ars := round(coalesce(v_cash_ars, 0) - greatest(coalesce(p_original_amount, 0), 0), 2);
      ELSE
        v_bank_ars := round(coalesce(v_bank_ars, 0) - greatest(coalesce(p_original_amount, 0), 0), 2);
      END IF;
    ELSE
      IF p_funding = 'cash' THEN
        v_cash_usd := round(coalesce(v_cash_usd, 0) - greatest(coalesce(p_value_usd, 0), 0), 2);
      ELSE
        v_bank_usd := round(coalesce(v_bank_usd, 0) - greatest(coalesce(p_value_usd, 0), 0), 2);
      END IF;
    END IF;
  END IF;

  SELECT coalesce(sum(value_amount), 0) INTO v_total_assets FROM public.assets WHERE user_id = p_user_id;
  SELECT coalesce(sum(greatest(total_amount - paid_amount, 0)), 0) INTO v_total_debt FROM public.debts WHERE user_id = p_user_id;

  v_liq_ars := round(coalesce(v_bank_ars, 0) + coalesce(v_cash_ars, 0), 2);
  v_liq_usd := public.mvp_compute_consolidated_liquidity_usd(
    v_bank_ars, v_cash_ars, v_bank_usd, v_cash_usd, v_rate
  );
  v_net_worth := round(v_liq_usd + v_total_assets - v_total_debt, 2);

  UPDATE public.profiles
  SET
    current_level = p_next_level,
    current_xp = p_next_xp,
    bank_balance_ars = v_bank_ars,
    cash_balance_ars = v_cash_ars,
    bank_balance_usd = v_bank_usd,
    cash_balance_usd = v_cash_usd,
    net_worth = v_net_worth
  WHERE id = p_user_id;

  INSERT INTO public.transactions (
    user_id, type, amount, description, currency, original_amount, payment_source, client_tx_id
  )
  VALUES (
    p_user_id, 'asset_added', p_value_usd, p_description, p_currency, p_original_amount, p_funding, p_client_tx_id
  )
  RETURNING id INTO v_tx_id;

  INSERT INTO public.financial_snapshots (
    user_id, snapshot_date, liquidity_usd, liquidity_ars, assets_usd, debts_usd, net_worth_usd
  )
  VALUES (
    p_user_id, p_snapshot_date, v_liq_usd, v_liq_ars, v_total_assets, v_total_debt, v_net_worth
  )
  ON CONFLICT (user_id, snapshot_date)
  DO UPDATE SET
    liquidity_usd = EXCLUDED.liquidity_usd,
    liquidity_ars = EXCLUDED.liquidity_ars,
    assets_usd = EXCLUDED.assets_usd,
    debts_usd = EXCLUDED.debts_usd,
    net_worth_usd = EXCLUDED.net_worth_usd;

  RETURN jsonb_build_object('duplicate', false, 'asset_id', v_asset_id, 'transaction_id', v_tx_id, 'net_worth', v_net_worth);
END;
$$;

-- Permisos estrictos: SOLO authenticated (nunca anon ni PUBLIC)
REVOKE ALL ON FUNCTION public.mvp_reorder_debts(uuid, uuid[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mvp_compute_consolidated_liquidity_usd(numeric, numeric, numeric, numeric, numeric) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mvp_set_initial_balances_v2(uuid, numeric, numeric, numeric, numeric, numeric, numeric, numeric, date, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mvp_record_income_v2(uuid, text, text, numeric, numeric, text, integer, integer, numeric, numeric, date, text, uuid, uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mvp_record_expense_v2(uuid, text, uuid, text, numeric, numeric, text, numeric, date, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mvp_record_debt_payment_v2(uuid, uuid, text, text, numeric, numeric, integer, integer, numeric, date, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mvp_record_asset_addition_v2(uuid, text, numeric, text, text, numeric, text, integer, integer, date, text, text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.mvp_reorder_debts(uuid, uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mvp_compute_consolidated_liquidity_usd(numeric, numeric, numeric, numeric, numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mvp_set_initial_balances_v2(uuid, numeric, numeric, numeric, numeric, numeric, numeric, numeric, date, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mvp_record_income_v2(uuid, text, text, numeric, numeric, text, integer, integer, numeric, numeric, date, text, uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mvp_record_expense_v2(uuid, text, uuid, text, numeric, numeric, text, numeric, date, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mvp_record_debt_payment_v2(uuid, uuid, text, text, numeric, numeric, integer, integer, numeric, date, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mvp_record_asset_addition_v2(uuid, text, numeric, text, text, numeric, text, integer, integer, date, text, text) TO authenticated;

-- ---------------------------------------------------------------------------
-- 6. RATE LIMITER PERSISTENTE MULTI-INSTANCIA (COMPATIBLE CON VERCEL SERVERLESS)
--    Tabla privada sin acceso ni políticas para anon/authenticated.
--    Accesible únicamente desde el servidor vía service_role.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.auth_rate_limits (
  bucket_key text PRIMARY KEY,
  scope text NOT NULL,
  failed_attempts integer NOT NULL DEFAULT 0,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  locked_until timestamptz NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_auth_rate_limits_updated_at
  ON public.auth_rate_limits (updated_at);

REVOKE ALL ON public.auth_rate_limits FROM PUBLIC, anon, authenticated;
ALTER TABLE public.auth_rate_limits ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.ds_auth_rate_limit_check(
  p_bucket_key text,
  p_max_attempts integer,
  p_window_seconds integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.auth_rate_limits%ROWTYPE;
  v_now timestamptz := now();
  v_retry integer;
BEGIN
  SELECT * INTO v_row
  FROM public.auth_rate_limits
  WHERE bucket_key = p_bucket_key;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'allowed', true,
      'retry_after_seconds', 0,
      'remaining_attempts', p_max_attempts
    );
  END IF;

  IF v_row.locked_until IS NOT NULL AND v_row.locked_until > v_now THEN
    v_retry := greatest(1, ceil(extract(epoch FROM (v_row.locked_until - v_now)))::integer);
    RETURN jsonb_build_object(
      'allowed', false,
      'retry_after_seconds', v_retry,
      'remaining_attempts', 0
    );
  END IF;

  IF v_now - v_row.window_started_at > make_interval(secs => p_window_seconds) THEN
    DELETE FROM public.auth_rate_limits WHERE bucket_key = p_bucket_key;
    RETURN jsonb_build_object(
      'allowed', true,
      'retry_after_seconds', 0,
      'remaining_attempts', p_max_attempts
    );
  END IF;

  RETURN jsonb_build_object(
    'allowed', v_row.failed_attempts < p_max_attempts,
    'retry_after_seconds', 0,
    'remaining_attempts', greatest(0, p_max_attempts - v_row.failed_attempts)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.ds_auth_rate_limit_record_failure(
  p_bucket_key text,
  p_scope text,
  p_max_attempts integer,
  p_window_seconds integer,
  p_lockout_seconds integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.auth_rate_limits%ROWTYPE;
  v_now timestamptz := now();
  v_attempts integer;
  v_locked_until timestamptz;
  v_retry integer := 0;
BEGIN
  -- Limpieza oportunista de entradas viejas (> 24 horas)
  DELETE FROM public.auth_rate_limits
  WHERE updated_at < v_now - interval '24 hours'
    AND (locked_until IS NULL OR locked_until < v_now);

  SELECT * INTO v_row
  FROM public.auth_rate_limits
  WHERE bucket_key = p_bucket_key
  FOR UPDATE;

  IF NOT FOUND OR (v_now - v_row.window_started_at > make_interval(secs => p_window_seconds) AND (v_row.locked_until IS NULL OR v_row.locked_until <= v_now)) THEN
    v_attempts := 1;
    v_locked_until := CASE
      WHEN v_attempts >= p_max_attempts THEN v_now + make_interval(secs => p_lockout_seconds)
      ELSE NULL
    END;

    INSERT INTO public.auth_rate_limits (bucket_key, scope, failed_attempts, window_started_at, locked_until, updated_at)
    VALUES (p_bucket_key, p_scope, v_attempts, v_now, v_locked_until, v_now)
    ON CONFLICT (bucket_key) DO UPDATE SET
      scope = EXCLUDED.scope,
      failed_attempts = EXCLUDED.failed_attempts,
      window_started_at = EXCLUDED.window_started_at,
      locked_until = EXCLUDED.locked_until,
      updated_at = EXCLUDED.updated_at;
  ELSE
    v_attempts := v_row.failed_attempts + 1;
    v_locked_until := CASE
      WHEN v_attempts >= p_max_attempts THEN greatest(coalesce(v_row.locked_until, v_now), v_now + make_interval(secs => p_lockout_seconds))
      ELSE v_row.locked_until
    END;

    UPDATE public.auth_rate_limits
    SET
      failed_attempts = v_attempts,
      locked_until = v_locked_until,
      updated_at = v_now
    WHERE bucket_key = p_bucket_key;
  END IF;

  IF v_locked_until IS NOT NULL AND v_locked_until > v_now THEN
    v_retry := greatest(1, ceil(extract(epoch FROM (v_locked_until - v_now)))::integer);
  END IF;

  RETURN jsonb_build_object(
    'allowed', (v_locked_until IS NULL OR v_locked_until <= v_now),
    'retry_after_seconds', v_retry,
    'remaining_attempts', greatest(0, p_max_attempts - v_attempts)
  );
END;
$$;

-- Reserva atómica previa a verificar credenciales (serializa intentos concurrentes con FOR UPDATE)
CREATE OR REPLACE FUNCTION public.ds_auth_rate_limit_consume(
  p_bucket_key text,
  p_scope text,
  p_max_attempts integer,
  p_window_seconds integer,
  p_lockout_seconds integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.auth_rate_limits%ROWTYPE;
  v_now timestamptz := now();
  v_attempts integer;
  v_locked_until timestamptz;
  v_retry integer := 0;
BEGIN
  -- Limpieza oportunista de entradas expiradas (> 24 horas)
  DELETE FROM public.auth_rate_limits
  WHERE updated_at < v_now - interval '24 hours'
    AND (locked_until IS NULL OR locked_until < v_now);

  -- Asegurar fila existente antes de tomar lock exclusivo para serializar concurrencia
  INSERT INTO public.auth_rate_limits (
    bucket_key, scope, failed_attempts, window_started_at, locked_until, updated_at
  )
  VALUES (p_bucket_key, p_scope, 0, v_now, NULL, v_now)
  ON CONFLICT (bucket_key) DO NOTHING;

  SELECT * INTO v_row
  FROM public.auth_rate_limits
  WHERE bucket_key = p_bucket_key
  FOR UPDATE;

  -- Si ya está bloqueado, rechazar de inmediato antes de validar credenciales
  IF v_row.locked_until IS NOT NULL AND v_row.locked_until > v_now THEN
    v_retry := greatest(1, ceil(extract(epoch FROM (v_row.locked_until - v_now)))::integer);
    RETURN jsonb_build_object(
      'allowed', false,
      'locked_now', false,
      'retry_after_seconds', v_retry,
      'remaining_attempts', 0
    );
  END IF;

  -- Reiniciar ventana si expiró o si un bloqueo previo ya venció
  IF (v_row.locked_until IS NOT NULL AND v_row.locked_until <= v_now)
     OR (v_now - v_row.window_started_at > make_interval(secs => p_window_seconds)) THEN
    v_attempts := 1;
    v_locked_until := CASE
      WHEN v_attempts >= p_max_attempts THEN v_now + make_interval(secs => p_lockout_seconds)
      ELSE NULL
    END;
    UPDATE public.auth_rate_limits
    SET
      scope = p_scope,
      failed_attempts = v_attempts,
      window_started_at = v_now,
      locked_until = v_locked_until,
      updated_at = v_now
    WHERE bucket_key = p_bucket_key;
  ELSE
    v_attempts := v_row.failed_attempts + 1;
    IF v_attempts > p_max_attempts THEN
      v_locked_until := v_now + make_interval(secs => p_lockout_seconds);
      UPDATE public.auth_rate_limits
      SET
        failed_attempts = v_attempts,
        locked_until = v_locked_until,
        updated_at = v_now
      WHERE bucket_key = p_bucket_key;
      v_retry := greatest(1, p_lockout_seconds);
      RETURN jsonb_build_object(
        'allowed', false,
        'locked_now', true,
        'retry_after_seconds', v_retry,
        'remaining_attempts', 0
      );
    END IF;

    v_locked_until := CASE
      WHEN v_attempts = p_max_attempts THEN v_now + make_interval(secs => p_lockout_seconds)
      ELSE NULL
    END;

    UPDATE public.auth_rate_limits
    SET
      failed_attempts = v_attempts,
      locked_until = v_locked_until,
      updated_at = v_now
    WHERE bucket_key = p_bucket_key;
  END IF;

  IF v_locked_until IS NOT NULL AND v_locked_until > v_now THEN
    v_retry := greatest(1, ceil(extract(epoch FROM (v_locked_until - v_now)))::integer);
  END IF;

  RETURN jsonb_build_object(
    'allowed', true,
    'locked_now', (v_locked_until IS NOT NULL),
    'retry_after_seconds', v_retry,
    'remaining_attempts', greatest(0, p_max_attempts - v_attempts)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.ds_auth_rate_limit_reset(
  p_bucket_key text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.auth_rate_limits WHERE bucket_key = p_bucket_key;
END;
$$;

REVOKE ALL ON FUNCTION public.ds_auth_rate_limit_check(text, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ds_auth_rate_limit_record_failure(text, text, integer, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ds_auth_rate_limit_consume(text, text, integer, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ds_auth_rate_limit_reset(text) FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.ds_auth_rate_limit_check(text, integer, integer) TO service_role;
    GRANT EXECUTE ON FUNCTION public.ds_auth_rate_limit_record_failure(text, text, integer, integer, integer) TO service_role;
    GRANT EXECUTE ON FUNCTION public.ds_auth_rate_limit_consume(text, text, integer, integer, integer) TO service_role;
    GRANT EXECUTE ON FUNCTION public.ds_auth_rate_limit_reset(text) TO service_role;
  END IF;
END $$;

COMMIT;
