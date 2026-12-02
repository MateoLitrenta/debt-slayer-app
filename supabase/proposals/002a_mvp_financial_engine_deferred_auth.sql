-- =============================================================================
-- PROPUESTA DE MIGRACIÓN MVP COMPATIBLE CON MODO DE ACCESO TEMPORAL (NO EJECUTADA)
-- Archivo: supabase/proposals/002a_mvp_financial_engine_deferred_auth.sql
-- Propósito:
--   Permite publicar el Motor Financiero MVP (partida doble, saldos iniciales,
--   USD/ARS, snapshots reales y operaciones atómicas idempotentes) difiriendo
--   temporalmente 001_harden_rls_and_migrate_owner.sql SOLO para datos de prueba.
--
-- SEGURIDAD:
--   - NO amplía los permisos existentes: aplica sobre financial_snapshots exactamente
--     el mismo alcance temporal que ya tienen las otras 5 tablas (UUID fijo legado),
--     sin políticas abiertas globales.
--   - Todas las funciones RPC usan SECURITY INVOKER (respetan RLS 100%, nunca la saltan).
--   - Preserva el 100% de los registros existentes (solo DDL aditivo + funciones).
--   - Cuando se apruebe 001_harden_rls_and_migrate_owner.sql, 001 cerrará también
--     financial_snapshots y migrará todos sus registros al auth.uid() del propietario.
-- =============================================================================

BEGIN;

-- 1) Columnas aditivas con defaults seguros (preservan todos los registros actuales)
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
  ADD COLUMN IF NOT EXISTS payment_source text,
  ADD COLUMN IF NOT EXISTS client_tx_id text;

-- Clave de idempotencia para evitar escrituras duplicadas ante reintentos o doble clic
CREATE UNIQUE INDEX IF NOT EXISTS idx_transactions_client_tx_id_unique
  ON public.transactions (user_id, client_tx_id)
  WHERE client_tx_id IS NOT NULL;

-- 2) Tabla de snapshots históricos reales (sin valores interpolados ficticios)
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

ALTER TABLE public.financial_snapshots ENABLE ROW LEVEL SECURITY;

-- Políticas espejo del alcance temporal actual (SIN ampliar permisos a otras cuentas o tablas)
DROP POLICY IF EXISTS financial_snapshots_all_own ON public.financial_snapshots;
DROP POLICY IF EXISTS financial_snapshots_chicha_personal_access ON public.financial_snapshots;

CREATE POLICY financial_snapshots_all_own
  ON public.financial_snapshots FOR ALL
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY financial_snapshots_chicha_personal_access
  ON public.financial_snapshots FOR ALL
  USING (user_id = '11111111-1111-1111-1111-111111111111'::uuid)
  WITH CHECK (user_id = '11111111-1111-1111-1111-111111111111'::uuid);

-- =============================================================================
-- 3) FUNCIONES RPC ATÓMICAS E IDEMPOTENTES (SECURITY INVOKER — respetan RLS)
--    Cada operación financiera actualiza todas las tablas involucradas dentro de
--    UNA ÚNICA TRANSACCIÓN ATÓMICA: ante cualquier error, Postgres revierte todo.
-- =============================================================================

-- 3A. Saldos iniciales (Banco, Efectivo, cotización) sin contar como ingreso del mes
CREATE OR REPLACE FUNCTION public.mvp_set_initial_balances(
  p_user_id uuid,
  p_bank_usd numeric,
  p_cash_usd numeric,
  p_usd_ars_rate numeric,
  p_total_assets numeric,
  p_total_debt numeric,
  p_snapshot_date date,
  p_description text,
  p_client_tx_id text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_liquidity numeric := round((coalesce(p_bank_usd, 0) + coalesce(p_cash_usd, 0))::numeric, 2);
  v_net_worth numeric := round((v_liquidity + coalesce(p_total_assets, 0) - coalesce(p_total_debt, 0))::numeric, 2);
  v_tx_id uuid;
BEGIN
  IF p_client_tx_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.transactions WHERE user_id = p_user_id AND client_tx_id = p_client_tx_id
  ) THEN
    RETURN jsonb_build_object('duplicate', true);
  END IF;

  UPDATE public.profiles
  SET bank_balance_usd = round(coalesce(p_bank_usd, 0)::numeric, 2),
      cash_balance_usd = round(coalesce(p_cash_usd, 0)::numeric, 2),
      usd_ars_rate = greatest(1, round(coalesce(p_usd_ars_rate, 1200)::numeric, 2)),
      net_worth = v_net_worth
  WHERE id = p_user_id;

  INSERT INTO public.transactions (user_id, type, amount, description, currency, client_tx_id)
  VALUES (p_user_id, 'initial_balance', v_liquidity, p_description, 'USD', p_client_tx_id)
  RETURNING id INTO v_tx_id;

  INSERT INTO public.financial_snapshots (user_id, snapshot_date, liquidity_usd, assets_usd, debts_usd, net_worth_usd)
  VALUES (p_user_id, p_snapshot_date, v_liquidity, coalesce(p_total_assets, 0), coalesce(p_total_debt, 0), v_net_worth)
  ON CONFLICT (user_id, snapshot_date) DO UPDATE
    SET liquidity_usd = EXCLUDED.liquidity_usd,
        assets_usd = EXCLUDED.assets_usd,
        debts_usd = EXCLUDED.debts_usd,
        net_worth_usd = EXCLUDED.net_worth_usd;

  RETURN jsonb_build_object('duplicate', false, 'transaction_id', v_tx_id, 'net_worth', v_net_worth);
END;
$$;

-- 3B. Ingreso real (incrementa Banco o Efectivo + XP/Nivel + transacción + snapshot)
CREATE OR REPLACE FUNCTION public.mvp_record_income(
  p_user_id uuid,
  p_account text,
  p_amount_usd numeric,
  p_tx_type text,
  p_next_level integer,
  p_next_xp integer,
  p_total_assets numeric,
  p_total_debt numeric,
  p_snapshot_date date,
  p_description text,
  p_currency text,
  p_original_amount numeric,
  p_client_tx_id text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_bank numeric;
  v_cash numeric;
  v_liquidity numeric;
  v_net_worth numeric;
  v_tx_id uuid;
BEGIN
  IF p_client_tx_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.transactions WHERE user_id = p_user_id AND client_tx_id = p_client_tx_id
  ) THEN
    RETURN jsonb_build_object('duplicate', true);
  END IF;

  SELECT bank_balance_usd, cash_balance_usd INTO v_bank, v_cash
  FROM public.profiles WHERE id = p_user_id FOR UPDATE;

  IF p_account = 'cash' THEN
    v_cash := round((coalesce(v_cash, 0) + greatest(0, p_amount_usd))::numeric, 2);
  ELSE
    v_bank := round((coalesce(v_bank, 0) + greatest(0, p_amount_usd))::numeric, 2);
  END IF;

  v_liquidity := round((v_bank + v_cash)::numeric, 2);
  v_net_worth := round((v_liquidity + coalesce(p_total_assets, 0) - coalesce(p_total_debt, 0))::numeric, 2);

  UPDATE public.profiles
  SET bank_balance_usd = v_bank,
      cash_balance_usd = v_cash,
      current_level = p_next_level,
      current_xp = p_next_xp,
      net_worth = v_net_worth
  WHERE id = p_user_id;

  INSERT INTO public.transactions (user_id, type, amount, description, currency, original_amount, payment_source, client_tx_id)
  VALUES (p_user_id, p_tx_type, p_amount_usd, p_description, coalesce(p_currency, 'USD'), p_original_amount, p_account, p_client_tx_id)
  RETURNING id INTO v_tx_id;

  INSERT INTO public.financial_snapshots (user_id, snapshot_date, liquidity_usd, assets_usd, debts_usd, net_worth_usd)
  VALUES (p_user_id, p_snapshot_date, v_liquidity, coalesce(p_total_assets, 0), coalesce(p_total_debt, 0), v_net_worth)
  ON CONFLICT (user_id, snapshot_date) DO UPDATE
    SET liquidity_usd = EXCLUDED.liquidity_usd,
        assets_usd = EXCLUDED.assets_usd,
        debts_usd = EXCLUDED.debts_usd,
        net_worth_usd = EXCLUDED.net_worth_usd;

  RETURN jsonb_build_object('duplicate', false, 'transaction_id', v_tx_id, 'bank_balance_usd', v_bank, 'cash_balance_usd', v_cash, 'net_worth', v_net_worth);
END;
$$;

-- 3C. Gasto real (Banco/Efectivo descuenta liquidez; Tarjeta incrementa deuda sin descontar caja)
CREATE OR REPLACE FUNCTION public.mvp_record_expense(
  p_user_id uuid,
  p_source text,
  p_card_debt_id uuid,
  p_amount_usd numeric,
  p_tx_type text,
  p_total_assets numeric,
  p_snapshot_date date,
  p_description text,
  p_currency text,
  p_original_amount numeric,
  p_client_tx_id text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_bank numeric;
  v_cash numeric;
  v_liquidity numeric;
  v_total_debt numeric;
  v_net_worth numeric;
  v_tx_id uuid;
BEGIN
  IF p_client_tx_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.transactions WHERE user_id = p_user_id AND client_tx_id = p_client_tx_id
  ) THEN
    RETURN jsonb_build_object('duplicate', true);
  END IF;

  SELECT bank_balance_usd, cash_balance_usd INTO v_bank, v_cash
  FROM public.profiles WHERE id = p_user_id FOR UPDATE;

  IF p_source = 'card' AND p_card_debt_id IS NOT NULL THEN
    UPDATE public.debts
    SET total_amount = round((total_amount + greatest(0, p_amount_usd))::numeric, 2),
        is_active = true
    WHERE id = p_card_debt_id AND user_id = p_user_id;
  ELSIF p_source = 'cash' THEN
    v_cash := round((coalesce(v_cash, 0) - greatest(0, p_amount_usd))::numeric, 2);
  ELSE
    v_bank := round((coalesce(v_bank, 0) - greatest(0, p_amount_usd))::numeric, 2);
  END IF;

  SELECT coalesce(sum(greatest(0, total_amount - paid_amount)), 0) INTO v_total_debt
  FROM public.debts WHERE user_id = p_user_id;

  v_liquidity := round((coalesce(v_bank, 0) + coalesce(v_cash, 0))::numeric, 2);
  v_net_worth := round((v_liquidity + coalesce(p_total_assets, 0) - v_total_debt)::numeric, 2);

  UPDATE public.profiles
  SET bank_balance_usd = v_bank,
      cash_balance_usd = v_cash,
      net_worth = v_net_worth
  WHERE id = p_user_id;

  INSERT INTO public.transactions (user_id, type, amount, description, currency, original_amount, payment_source, client_tx_id)
  VALUES (p_user_id, p_tx_type, p_amount_usd, p_description, coalesce(p_currency, 'USD'), p_original_amount, p_source, p_client_tx_id)
  RETURNING id INTO v_tx_id;

  INSERT INTO public.financial_snapshots (user_id, snapshot_date, liquidity_usd, assets_usd, debts_usd, net_worth_usd)
  VALUES (p_user_id, p_snapshot_date, v_liquidity, coalesce(p_total_assets, 0), v_total_debt, v_net_worth)
  ON CONFLICT (user_id, snapshot_date) DO UPDATE
    SET liquidity_usd = EXCLUDED.liquidity_usd,
        assets_usd = EXCLUDED.assets_usd,
        debts_usd = EXCLUDED.debts_usd,
        net_worth_usd = EXCLUDED.net_worth_usd;

  RETURN jsonb_build_object('duplicate', false, 'transaction_id', v_tx_id, 'bank_balance_usd', v_bank, 'cash_balance_usd', v_cash, 'total_debt', v_total_debt, 'net_worth', v_net_worth);
END;
$$;

-- 3D. Pago de deuda atómico (descuenta Banco/Efectivo si corresponde + reduce deuda + XP + snapshot)
CREATE OR REPLACE FUNCTION public.mvp_record_debt_payment(
  p_user_id uuid,
  p_debt_id uuid,
  p_source text,
  p_amount_usd numeric,
  p_next_level integer,
  p_next_xp integer,
  p_total_assets numeric,
  p_snapshot_date date,
  p_description text,
  p_client_tx_id text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_debt_total numeric;
  v_debt_paid numeric;
  v_remaining numeric;
  v_effective numeric;
  v_next_paid numeric;
  v_bank numeric;
  v_cash numeric;
  v_liquidity numeric;
  v_total_debt numeric;
  v_net_worth numeric;
  v_tx_id uuid;
BEGIN
  IF p_client_tx_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.transactions WHERE user_id = p_user_id AND client_tx_id = p_client_tx_id
  ) THEN
    RETURN jsonb_build_object('duplicate', true);
  END IF;

  SELECT total_amount, paid_amount INTO v_debt_total, v_debt_paid
  FROM public.debts WHERE id = p_debt_id AND user_id = p_user_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Deuda no encontrada para el usuario.';
  END IF;

  v_remaining := greatest(0, v_debt_total - v_debt_paid);
  v_effective := least(greatest(0, round(p_amount_usd::numeric, 2)), v_remaining);
  v_next_paid := round((v_debt_paid + v_effective)::numeric, 2);

  UPDATE public.debts
  SET paid_amount = v_next_paid,
      is_active = (v_next_paid < v_debt_total)
  WHERE id = p_debt_id AND user_id = p_user_id;

  SELECT bank_balance_usd, cash_balance_usd INTO v_bank, v_cash
  FROM public.profiles WHERE id = p_user_id FOR UPDATE;

  IF p_source = 'bank' THEN
    v_bank := round((coalesce(v_bank, 0) - v_effective)::numeric, 2);
  ELSIF p_source = 'cash' THEN
    v_cash := round((coalesce(v_cash, 0) - v_effective)::numeric, 2);
  END IF;

  SELECT coalesce(sum(greatest(0, total_amount - paid_amount)), 0) INTO v_total_debt
  FROM public.debts WHERE user_id = p_user_id;

  v_liquidity := round((coalesce(v_bank, 0) + coalesce(v_cash, 0))::numeric, 2);
  v_net_worth := round((v_liquidity + coalesce(p_total_assets, 0) - v_total_debt)::numeric, 2);

  UPDATE public.profiles
  SET bank_balance_usd = v_bank,
      cash_balance_usd = v_cash,
      current_level = p_next_level,
      current_xp = p_next_xp,
      net_worth = v_net_worth
  WHERE id = p_user_id;

  INSERT INTO public.transactions (user_id, type, amount, description, currency, original_amount, payment_source, client_tx_id)
  VALUES (p_user_id, 'debt_attack', v_effective, p_description, 'USD', v_effective, p_source, p_client_tx_id)
  RETURNING id INTO v_tx_id;

  INSERT INTO public.financial_snapshots (user_id, snapshot_date, liquidity_usd, assets_usd, debts_usd, net_worth_usd)
  VALUES (p_user_id, p_snapshot_date, v_liquidity, coalesce(p_total_assets, 0), v_total_debt, v_net_worth)
  ON CONFLICT (user_id, snapshot_date) DO UPDATE
    SET liquidity_usd = EXCLUDED.liquidity_usd,
        assets_usd = EXCLUDED.assets_usd,
        debts_usd = EXCLUDED.debts_usd,
        net_worth_usd = EXCLUDED.net_worth_usd;

  RETURN jsonb_build_object('duplicate', false, 'transaction_id', v_tx_id, 'effective_payment', v_effective, 'bank_balance_usd', v_bank, 'cash_balance_usd', v_cash, 'net_worth', v_net_worth);
END;
$$;

-- 3E. Alta de activo atómica (preexistente o comprado desde Banco/Efectivo)
CREATE OR REPLACE FUNCTION public.mvp_record_asset_addition(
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
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_asset_id uuid;
  v_bank numeric;
  v_cash numeric;
  v_total_assets numeric;
  v_total_debt numeric;
  v_liquidity numeric;
  v_net_worth numeric;
  v_tx_id uuid;
BEGIN
  IF p_client_tx_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.transactions WHERE user_id = p_user_id AND client_tx_id = p_client_tx_id
  ) THEN
    RETURN jsonb_build_object('duplicate', true);
  END IF;

  INSERT INTO public.assets (user_id, name, value_amount, asset_category, currency, original_amount)
  VALUES (p_user_id, p_name, p_value_usd, p_category, coalesce(p_currency, 'USD'), p_original_amount)
  RETURNING id INTO v_asset_id;

  SELECT bank_balance_usd, cash_balance_usd INTO v_bank, v_cash
  FROM public.profiles WHERE id = p_user_id FOR UPDATE;

  IF p_funding = 'bank' THEN
    v_bank := round((coalesce(v_bank, 0) - greatest(0, p_value_usd))::numeric, 2);
  ELSIF p_funding = 'cash' THEN
    v_cash := round((coalesce(v_cash, 0) - greatest(0, p_value_usd))::numeric, 2);
  END IF;

  SELECT coalesce(sum(value_amount), 0) INTO v_total_assets FROM public.assets WHERE user_id = p_user_id;
  SELECT coalesce(sum(greatest(0, total_amount - paid_amount)), 0) INTO v_total_debt FROM public.debts WHERE user_id = p_user_id;

  v_liquidity := round((coalesce(v_bank, 0) + coalesce(v_cash, 0))::numeric, 2);
  v_net_worth := round((v_liquidity + v_total_assets - v_total_debt)::numeric, 2);

  UPDATE public.profiles
  SET bank_balance_usd = v_bank,
      cash_balance_usd = v_cash,
      current_level = p_next_level,
      current_xp = p_next_xp,
      net_worth = v_net_worth
  WHERE id = p_user_id;

  INSERT INTO public.transactions (user_id, type, amount, description, currency, original_amount, payment_source, client_tx_id)
  VALUES (p_user_id, 'asset_added', p_value_usd, p_description, coalesce(p_currency, 'USD'), p_original_amount, p_funding, p_client_tx_id)
  RETURNING id INTO v_tx_id;

  INSERT INTO public.financial_snapshots (user_id, snapshot_date, liquidity_usd, assets_usd, debts_usd, net_worth_usd)
  VALUES (p_user_id, p_snapshot_date, v_liquidity, v_total_assets, v_total_debt, v_net_worth)
  ON CONFLICT (user_id, snapshot_date) DO UPDATE
    SET liquidity_usd = EXCLUDED.liquidity_usd,
        assets_usd = EXCLUDED.assets_usd,
        debts_usd = EXCLUDED.debts_usd,
        net_worth_usd = EXCLUDED.net_worth_usd;

  RETURN jsonb_build_object('duplicate', false, 'asset_id', v_asset_id, 'transaction_id', v_tx_id, 'net_worth', v_net_worth);
END;
$$;

-- 3F. Alta de deuda atómica (preexistente o nueva, personal/tarjeta/préstamo)
CREATE OR REPLACE FUNCTION public.mvp_record_debt_creation(
  p_user_id uuid,
  p_name text,
  p_total_usd numeric,
  p_debt_category text,
  p_currency text,
  p_original_amount numeric,
  p_tx_type text,
  p_snapshot_date date,
  p_description text,
  p_client_tx_id text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_debt_id uuid;
  v_bank numeric;
  v_cash numeric;
  v_total_assets numeric;
  v_total_debt numeric;
  v_liquidity numeric;
  v_net_worth numeric;
  v_tx_id uuid;
BEGIN
  IF p_client_tx_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.transactions WHERE user_id = p_user_id AND client_tx_id = p_client_tx_id
  ) THEN
    RETURN jsonb_build_object('duplicate', true);
  END IF;

  INSERT INTO public.debts (user_id, name, total_amount, paid_amount, is_active, debt_category, currency, original_amount)
  VALUES (p_user_id, p_name, p_total_usd, 0, true, coalesce(p_debt_category, 'personal'), coalesce(p_currency, 'USD'), p_original_amount)
  RETURNING id INTO v_debt_id;

  SELECT bank_balance_usd, cash_balance_usd INTO v_bank, v_cash
  FROM public.profiles WHERE id = p_user_id FOR UPDATE;

  SELECT coalesce(sum(value_amount), 0) INTO v_total_assets FROM public.assets WHERE user_id = p_user_id;
  SELECT coalesce(sum(greatest(0, total_amount - paid_amount)), 0) INTO v_total_debt FROM public.debts WHERE user_id = p_user_id;

  v_liquidity := round((coalesce(v_bank, 0) + coalesce(v_cash, 0))::numeric, 2);
  v_net_worth := round((v_liquidity + v_total_assets - v_total_debt)::numeric, 2);

  UPDATE public.profiles SET net_worth = v_net_worth WHERE id = p_user_id;

  INSERT INTO public.transactions (user_id, type, amount, description, currency, original_amount, client_tx_id)
  VALUES (p_user_id, p_tx_type, p_total_usd, p_description, coalesce(p_currency, 'USD'), p_original_amount, p_client_tx_id)
  RETURNING id INTO v_tx_id;

  INSERT INTO public.financial_snapshots (user_id, snapshot_date, liquidity_usd, assets_usd, debts_usd, net_worth_usd)
  VALUES (p_user_id, p_snapshot_date, v_liquidity, v_total_assets, v_total_debt, v_net_worth)
  ON CONFLICT (user_id, snapshot_date) DO UPDATE
    SET liquidity_usd = EXCLUDED.liquidity_usd,
        assets_usd = EXCLUDED.assets_usd,
        debts_usd = EXCLUDED.debts_usd,
        net_worth_usd = EXCLUDED.net_worth_usd;

  RETURN jsonb_build_object('duplicate', false, 'debt_id', v_debt_id, 'transaction_id', v_tx_id, 'net_worth', v_net_worth);
END;
$$;

COMMIT;
