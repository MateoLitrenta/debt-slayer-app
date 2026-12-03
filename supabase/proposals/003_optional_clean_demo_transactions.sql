-- =============================================================================
-- PROPUESTA DE INICIO DE PARTIDA DESDE CERO (NO EJECUTADA — REQUIERE AUTORIZACIÓN)
-- Archivo: supabase/proposals/003_optional_clean_demo_transactions.sql
-- Propósito:
--   1. Permite diferenciar campos "sin registrar" (NULL) de saldos registrados en 0
--      en public.profiles y public.physical_stats, actualizando las RPCs mvp_*
--      (SECURITY INVOKER) para preservar NULL en cuentas no cargadas.
--   2. Elimina EXCLUSIVAMENTE los 9 registros de demostración auditados el 2026-12-01/02
--      mediante lista explícita de UUIDs (nunca TRUNCATE ni DELETE sin WHERE).
--   3. Reinicia el perfil de CHICHA a Nivel 1, 0 XP y todos los valores financieros
--      y físicos en NULL (sin registrar) para comenzar una partida desde cero.
--
-- SEGURIDAD:
--   - NO modifica políticas RLS ni reglas de autenticación.
--   - Todas las funciones RPC mantienen SECURITY INVOKER + SET search_path = public.
--   - Ejecutar SOLO después de revisar el respaldo y confirmar que no existen datos
--     reales nuevos en la base de producción.
-- =============================================================================

BEGIN;

-- 0) GUARDIAS TRANSACCIONALES ESTRICTAS:
--    Aborta toda la transacción si existen registros nuevos o cualquier desvío respecto
--    a los datos de demostración auditados (protege 100% contra pérdida de datos reales).
DO $$
DECLARE
  v_demo_ids uuid[] := ARRAY[
    '11ff9cfa-ce39-4408-832f-471e19bac1da'::uuid,
    '84aed25e-ef69-4be6-a2ec-cce4161b61dd'::uuid,
    '37fdd4f3-4a19-4e22-919b-66b06969d95f'::uuid,
    '0c12f557-9363-4d3b-aca1-bdc3e956688e'::uuid,
    'f0f5a088-9ee8-4647-b264-2c5c21ff0a76'::uuid,
    'f28fa749-5eb7-4ff0-b6d5-0535c16c2411'::uuid,
    '9ff13a5b-dc28-4ea4-b990-20a73fc1adb4'::uuid,
    '626c935f-11f4-45c9-b1fc-4a72d5ef1166'::uuid,
    '13a9c849-ddcd-44d1-a831-eef15b375c32'::uuid
  ];
  v_unexpected_tx int;
  v_demo_tx_count int;
  v_debts_count int;
  v_assets_count int;
  v_snaps_count int;
  v_profile_match int;
  v_phys_match int;
BEGIN
  SELECT count(*) INTO v_debts_count FROM public.debts;
  SELECT count(*) INTO v_assets_count FROM public.assets;
  SELECT count(*) INTO v_snaps_count FROM public.financial_snapshots;
  IF v_debts_count <> 0 OR v_assets_count <> 0 OR v_snaps_count <> 0 THEN
    RAISE EXCEPTION 'ABORTADO: existen registros inesperados (debts=%, assets=%, snapshots=%).',
      v_debts_count, v_assets_count, v_snaps_count;
  END IF;

  SELECT count(*) INTO v_unexpected_tx FROM public.transactions WHERE NOT (id = ANY(v_demo_ids));
  SELECT count(*) INTO v_demo_tx_count FROM public.transactions WHERE id = ANY(v_demo_ids);
  IF v_unexpected_tx <> 0 OR v_demo_tx_count <> 9 THEN
    RAISE EXCEPTION 'ABORTADO: transactions no coincide con los 9 registros demo auditados (inesperados=%, demo=%).',
      v_unexpected_tx, v_demo_tx_count;
  END IF;

  SELECT count(*) INTO v_profile_match
  FROM public.profiles
  WHERE id = '11111111-1111-1111-1111-111111111111'::uuid
    AND current_level = 1
    AND current_xp = 250
    AND net_worth = -6445
    AND coalesce(bank_balance_usd, 0) = 0
    AND coalesce(cash_balance_usd, 0) = 0;
  IF v_profile_match <> 1 THEN
    RAISE EXCEPTION 'ABORTADO: el perfil no coincide con el estado demo auditado.';
  END IF;

  SELECT count(*) INTO v_phys_match
  FROM public.physical_stats
  WHERE id = '81ab3265-c73c-4a45-a772-4714355ed0c5'::uuid
    AND user_id = '11111111-1111-1111-1111-111111111111'::uuid
    AND weight_kg = 82.4
    AND target_weight_kg = 76
    AND sportclub_sessions_week = 3;
  IF v_phys_match <> 1 THEN
    RAISE EXCEPTION 'ABORTADO: physical_stats no coincide con el estado demo auditado.';
  END IF;
END $$;

-- 1) Permitir NULL para diferenciar "Sin registrar" vs "US$ 0"
ALTER TABLE public.profiles
  ALTER COLUMN net_worth DROP NOT NULL,
  ALTER COLUMN net_worth SET DEFAULT NULL,
  ALTER COLUMN bank_balance_usd DROP NOT NULL,
  ALTER COLUMN bank_balance_usd SET DEFAULT NULL,
  ALTER COLUMN cash_balance_usd DROP NOT NULL,
  ALTER COLUMN cash_balance_usd SET DEFAULT NULL,
  ALTER COLUMN usd_ars_rate DROP NOT NULL,
  ALTER COLUMN usd_ars_rate SET DEFAULT NULL;

ALTER TABLE public.physical_stats
  ALTER COLUMN weight_kg DROP NOT NULL,
  ALTER COLUMN weight_kg SET DEFAULT NULL,
  ALTER COLUMN target_weight_kg DROP NOT NULL,
  ALTER COLUMN target_weight_kg SET DEFAULT NULL,
  ALTER COLUMN sportclub_sessions_week DROP NOT NULL,
  ALTER COLUMN sportclub_sessions_week SET DEFAULT NULL;

-- 2) Actualizar RPCs atómicas mvp_* (SECURITY INVOKER) para preservar NULL vs 0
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
  v_bank numeric := CASE WHEN p_bank_usd IS NULL THEN NULL ELSE round(p_bank_usd::numeric, 2) END;
  v_cash numeric := CASE WHEN p_cash_usd IS NULL THEN NULL ELSE round(p_cash_usd::numeric, 2) END;
  v_rate numeric := CASE WHEN p_usd_ars_rate IS NULL THEN NULL ELSE greatest(1, round(p_usd_ars_rate::numeric, 2)) END;
  v_has_liquidity boolean := (v_bank IS NOT NULL OR v_cash IS NOT NULL);
  v_liquidity numeric := round((coalesce(v_bank, 0) + coalesce(v_cash, 0))::numeric, 2);
  v_net_worth numeric := round((v_liquidity + coalesce(p_total_assets, 0) - coalesce(p_total_debt, 0))::numeric, 2);
  v_tx_id uuid;
BEGIN
  IF p_client_tx_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.transactions WHERE user_id = p_user_id AND client_tx_id = p_client_tx_id
  ) THEN
    RETURN jsonb_build_object('duplicate', true);
  END IF;

  UPDATE public.profiles
  SET bank_balance_usd = v_bank,
      cash_balance_usd = v_cash,
      usd_ars_rate = v_rate,
      net_worth = CASE
        WHEN v_has_liquidity OR coalesce(p_total_assets, 0) > 0 OR coalesce(p_total_debt, 0) > 0
          THEN v_net_worth
        ELSE NULL
      END
  WHERE id = p_user_id;

  INSERT INTO public.transactions (user_id, type, amount, description, currency, client_tx_id)
  VALUES (p_user_id, 'initial_balance', v_liquidity, p_description, 'USD', p_client_tx_id)
  RETURNING id INTO v_tx_id;

  IF v_has_liquidity OR coalesce(p_total_assets, 0) > 0 OR coalesce(p_total_debt, 0) > 0 THEN
    INSERT INTO public.financial_snapshots (user_id, snapshot_date, liquidity_usd, assets_usd, debts_usd, net_worth_usd)
    VALUES (p_user_id, p_snapshot_date, v_liquidity, coalesce(p_total_assets, 0), coalesce(p_total_debt, 0), v_net_worth)
    ON CONFLICT (user_id, snapshot_date) DO UPDATE
      SET liquidity_usd = EXCLUDED.liquidity_usd,
          assets_usd = EXCLUDED.assets_usd,
          debts_usd = EXCLUDED.debts_usd,
          net_worth_usd = EXCLUDED.net_worth_usd;
  END IF;

  RETURN jsonb_build_object(
    'duplicate', false,
    'transaction_id', v_tx_id,
    'bank_balance_usd', v_bank,
    'cash_balance_usd', v_cash,
    'usd_ars_rate', v_rate,
    'net_worth', v_net_worth
  );
END;
$$;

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

  v_liquidity := round((coalesce(v_bank, 0) + coalesce(v_cash, 0))::numeric, 2);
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

-- 3) Limpieza acotada EXCLUSIVAMENTE a los 9 registros de demostración auditados
DELETE FROM public.transactions
WHERE id IN (
  -- 4 registros seed iniciales (2026-12-01 23:49:28 UTC)
  '11ff9cfa-ce39-4408-832f-471e19bac1da'::uuid, -- +50 XP por SportClub (seed)
  '84aed25e-ef69-4be6-a2ec-cce4161b61dd'::uuid, -- -US$ 350 HP a Tarjeta Visa (seed)
  '37fdd4f3-4a19-4e22-919b-66b06969d95f'::uuid, -- -US$ 45 Daño recibido (seed)
  '0c12f557-9363-4d3b-aca1-bdc3e956688e'::uuid, -- +US$ 200 XP ganada freelance (seed)
  -- 5 registros de baja cuando se borraron los 5 activos seed (2026-12-02 00:39 UTC)
  'f0f5a088-9ee8-4647-b264-2c5c21ff0a76'::uuid, -- Loot removido: PC Windows Workstation
  'f28fa749-5eb7-4ff0-b6d5-0535c16c2411'::uuid, -- Loot removido: MacBook Pro M5 Pro
  '9ff13a5b-dc28-4ea4-b990-20a73fc1adb4'::uuid, -- Loot removido: Smartphone Flagship
  '626c935f-11f4-45c9-b1fc-4a72d5ef1166'::uuid, -- Loot removido: Liquidez / Fondo USD
  '13a9c849-ddcd-44d1-a831-eef15b375c32'::uuid  -- Loot removido: Epson EcoTank
);

-- 4) Reiniciar perfil de CHICHA a partida nueva (Nivel 1, 0 XP, saldos sin registrar en NULL)
UPDATE public.profiles
SET username = 'CHICHA',
    current_level = 1,
    current_xp = 0,
    net_worth = NULL,
    bank_balance_usd = NULL,
    cash_balance_usd = NULL,
    usd_ars_rate = NULL
WHERE id = '11111111-1111-1111-1111-111111111111'::uuid;

-- 5) Dejar estado físico sin registrar (NULL) en el registro demo auditado
UPDATE public.physical_stats
SET weight_kg = NULL,
    target_weight_kg = NULL,
    sportclub_sessions_week = NULL
WHERE id = '81ab3265-c73c-4a45-a772-4714355ed0c5'::uuid
  AND user_id = '11111111-1111-1111-1111-111111111111'::uuid;

COMMIT;
