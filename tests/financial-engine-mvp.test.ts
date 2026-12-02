import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import {
  DEMO_USER_ID,
  applyAssetAdditionAccounting,
  applyDebtPaymentAccounting,
  applyExpenseAccounting,
  applyLiquidityDelta,
  buildRealProgression,
  computeLifeMetrics,
  convertToUsd,
} from '../lib/rpgLogic.ts'
import type { AssetRow, DebtRow, ProfileRow, TransactionRow } from '../types/database.ts'

function baseState() {
  const profile: ProfileRow = {
    id: DEMO_USER_ID,
    username: 'CHICHA',
    current_level: 1,
    current_xp: 0,
    net_worth: 0,
    bank_balance_usd: 1000,
    cash_balance_usd: 500,
    usd_ars_rate: 1200,
  }
  const assets: AssetRow[] = [
    {
      id: 'a1',
      user_id: DEMO_USER_ID,
      name: 'MacBook Pro',
      value_amount: 2000,
      asset_category: 'Tecnología',
      currency: 'USD',
      original_amount: 2000,
    },
  ]
  const debts: DebtRow[] = [
    {
      id: 'd-card',
      user_id: DEMO_USER_ID,
      name: 'Tarjeta Visa',
      total_amount: 1000,
      paid_amount: 0,
      is_active: true,
      debt_category: 'card',
      currency: 'USD',
      original_amount: 1000,
    },
  ]
  return { profile, assets, debts }
}

test('Motor MVP: pago de deuda desde liquidez descuenta caja y reduce deuda (Δ Patrimonio neto = 0)', () => {
  const { profile, assets, debts } = baseState()
  const before = computeLifeMetrics(assets, debts, [], {
    bankBalanceUsd: profile.bank_balance_usd,
    cashBalanceUsd: profile.cash_balance_usd,
  })
  // 1500 liquidez + 2000 activos - 1000 deuda = 2500
  assert.equal(before.netWorth, 2500)

  const paid = applyDebtPaymentAccounting({
    profile,
    debts,
    debtId: 'd-card',
    amountUsd: 400,
    source: 'bank',
  })

  const after = computeLifeMetrics(assets, paid.debts, [], {
    bankBalanceUsd: paid.profile.bank_balance_usd,
    cashBalanceUsd: paid.profile.cash_balance_usd,
  })
  assert.equal(after.bankBalanceUsd, 600)
  assert.equal(after.totalLiquidity, 1100)
  assert.equal(after.totalDebt, 600)
  assert.equal(after.netWorth, 2500, 'Pagar deuda con dinero propio es patrimonialmente neutro')
})

test('Motor MVP: compra de activo desde caja no duplica patrimonio; activo preexistente sí suma', () => {
  const { profile, assets, debts } = baseState()
  const before = computeLifeMetrics(assets, debts, [], {
    bankBalanceUsd: profile.bank_balance_usd,
    cashBalanceUsd: profile.cash_balance_usd,
  })

  // Compra de activo en ARS desde Banco (ARS 600.000 @ 1200 = US$ 500)
  const usdValue = convertToUsd(600000, 'ARS', 1200)
  assert.equal(usdValue, 500)

  const bought = applyAssetAdditionAccounting({
    profile,
    assets,
    funding: 'bank',
    newAsset: {
      id: 'a2',
      user_id: DEMO_USER_ID,
      name: 'Monitor 4K',
      value_amount: usdValue,
      asset_category: 'Hardware',
      currency: 'ARS',
      original_amount: 600000,
    },
  })

  const afterPurchase = computeLifeMetrics(bought.assets, debts, [], {
    bankBalanceUsd: bought.profile.bank_balance_usd,
    cashBalanceUsd: bought.profile.cash_balance_usd,
  })
  assert.equal(afterPurchase.bankBalanceUsd, 500)
  assert.equal(afterPurchase.totalAssets, 2500)
  assert.equal(afterPurchase.netWorth, before.netWorth, 'Comprar activo con caja mantiene Δ Patrimonio = 0')

  // Carga de bien preexistente (saldo inicial)
  const preexisting = applyAssetAdditionAccounting({
    profile: bought.profile,
    assets: bought.assets,
    funding: 'initial',
    newAsset: {
      id: 'a3',
      user_id: DEMO_USER_ID,
      name: 'CEDEARs iniciales',
      value_amount: 700,
      asset_category: 'Inversión',
      currency: 'USD',
      original_amount: 700,
    },
  })
  const afterInitial = computeLifeMetrics(preexisting.assets, debts, [], {
    bankBalanceUsd: preexisting.profile.bank_balance_usd,
    cashBalanceUsd: preexisting.profile.cash_balance_usd,
  })
  assert.equal(afterInitial.bankBalanceUsd, 500, 'Bien preexistente no descuenta caja')
  assert.equal(afterInitial.netWorth, before.netWorth + 700)
})

test('Motor MVP: gasto con tarjeta suma deuda sin descontar efectivo (evita doble contabilización)', () => {
  const { profile, assets, debts } = baseState()
  const before = computeLifeMetrics(assets, debts, [], {
    bankBalanceUsd: profile.bank_balance_usd,
    cashBalanceUsd: profile.cash_balance_usd,
  })

  const cardSpend = applyExpenseAccounting({
    profile,
    debts,
    amountUsd: 150,
    source: 'card',
    cardDebtId: 'd-card',
  })

  const afterCard = computeLifeMetrics(assets, cardSpend.debts, [], {
    bankBalanceUsd: cardSpend.profile.bank_balance_usd,
    cashBalanceUsd: cardSpend.profile.cash_balance_usd,
  })
  assert.equal(cardSpend.usedCard, true)
  assert.equal(afterCard.totalLiquidity, before.totalLiquidity, 'Gasto con tarjeta no toca liquidez')
  assert.equal(afterCard.totalDebt, before.totalDebt + 150)
  assert.equal(afterCard.netWorth, before.netWorth - 150, 'Impacta el patrimonio neto una sola vez')
})

test('Motor MVP: saldos iniciales no se cuentan como ingresos del mes y sin corte en 80 movimientos', () => {
  const { profile, assets, debts } = baseState()
  const refDate = '2026-12-15T12:00:00.000-03:00'

  // Generar 150 transacciones reales en el mes actual (superando ampliamente 80) + 1 saldo inicial grande
  const txs: TransactionRow[] = [
    {
      id: 'tx-init',
      user_id: DEMO_USER_ID,
      type: 'initial_balance',
      amount: 10000,
      description: 'Saldo inicial banco y efectivo',
      created_at: '2026-12-01T10:00:00.000-03:00',
    },
    {
      id: 'tx-old-month',
      user_id: DEMO_USER_ID,
      type: 'extra_income',
      amount: 9999,
      description: 'Ingreso del mes anterior (no debe sumar en diciembre)',
      created_at: '2026-11-28T10:00:00.000-03:00',
    },
  ]

  for (let i = 0; i < 100; i++) {
    txs.push({
      id: `inc-${i}`,
      user_id: DEMO_USER_ID,
      type: 'income_variable',
      amount: 10,
      description: `Cobro #${i}`,
      created_at: '2026-12-10T10:00:00.000-03:00',
    })
  }
  for (let i = 0; i < 50; i++) {
    txs.push({
      id: `exp-${i}`,
      user_id: DEMO_USER_ID,
      type: 'ant_expense',
      amount: 4,
      description: `Gasto #${i}`,
      created_at: '2026-12-12T10:00:00.000-03:00',
    })
  }

  const m = computeLifeMetrics(
    assets,
    debts,
    txs,
    {
      bankBalanceUsd: profile.bank_balance_usd,
      cashBalanceUsd: profile.cash_balance_usd,
    },
    refDate,
  )

  // 100 * 10 = 1000 (NO suma initial_balance de 10000 ni noviembre de 9999)
  assert.equal(m.monthlyIncome, 1000)
  // 50 * 4 = 200
  assert.equal(m.monthlyExpenses, 200)
  assert.equal(m.monthlyNetFlow, 800)

  // Ingreso acreditado en efectivo suma a cash_balance_usd
  const afterCashIncome = applyLiquidityDelta(profile, 'cash', 250)
  assert.equal(afterCashIncome.cash_balance_usd, 750)
})

test('Motor MVP: gráficos usan únicamente snapshots reales sin interpolaciones ficticias', () => {
  const emptySeries = buildRealProgression([], {
    liquidityUsd: 400,
    assetsUsd: 1600,
    debtsUsd: 500,
    netWorthUsd: 1500,
  })

  // Sin snapshots previos -> muestra solo el punto real "Hoy" (cero meses inventados Jul-Nov)
  assert.equal(emptySeries.length, 1)
  assert.equal(emptySeries[0].label, 'Hoy')
  assert.equal(emptySeries[0].activosTotales, 2000)
  assert.equal(emptySeries[0].deudaTotal, 500)
  assert.equal(emptySeries[0].netWorth, 1500)
})

test('Propuestas SQL 002 y 003 mantienen RLS estricta y limpieza acotada por UUIDs exactos', () => {
  const sql002 = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/proposals/002_financial_engine_mvp.sql'),
    'utf8',
  )
  assert.ok(sql002.includes('CREATE TABLE IF NOT EXISTS public.financial_snapshots'))
  assert.ok(sql002.includes('REVOKE ALL ON public.financial_snapshots FROM anon'))
  assert.ok(sql002.includes('TO authenticated'))
  assert.ok(sql002.includes("'app_metadata'"))

  const sql003 = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/proposals/003_optional_clean_demo_transactions.sql'),
    'utf8',
  )
  const sql003Statements = sql003
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n')
  assert.ok(sql003Statements.includes('WHERE id IN ('))
  assert.equal(sql003Statements.toUpperCase().includes('TRUNCATE'), false)

  // Propuesta 002a (modo diferido): SECURITY INVOKER, idempotencia client_tx_id y sin SECURITY DEFINER
  const sql002a = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/proposals/002a_mvp_financial_engine_deferred_auth.sql'),
    'utf8',
  )
  assert.ok(sql002a.includes('SECURITY INVOKER'))
  assert.equal(sql002a.includes('SECURITY DEFINER'), false, 'Las RPCs MVP nunca deben saltar RLS con SECURITY DEFINER')
  assert.ok(sql002a.includes('idx_transactions_client_tx_id_unique'))
  assert.ok(sql002a.includes('mvp_record_debt_payment'))

  // Advertencia visible de acceso temporal no privado + bloqueo contra doble envío en LifeRpgDashboard
  const dashCode = fs.readFileSync(
    path.resolve(process.cwd(), 'components/LifeRpgDashboard.tsx'),
    'utf8',
  )
  assert.ok(dashCode.includes('Acceso temporal sin autenticación privada'))
  assert.ok(dashCode.includes('opInFlightRef'))
  assert.ok(dashCode.includes('persistDebtPaymentAtomic'))
})
