import {
  DEFAULT_USD_ARS_RATE,
  DEMO_USER_ID,
  buildRealProgression,
  computeLifeMetrics,
} from '../lib/rpgLogic.ts'
import type {
  AssetRow,
  DashboardSnapshot,
  DebtRow,
  FinancialSnapshotRow,
  TransactionRow,
} from '../types/database.ts'

/**
 * Fixture sintético exclusivamente para pruebas automatizadas aisladas.
 * Nunca se importa ni se renderiza en la aplicación (ni en Preview ni en producción).
 */
export function createTestFinancialSnapshot(): DashboardSnapshot {
  const assets: AssetRow[] = [
    {
      id: 'test-asset-1',
      user_id: DEMO_USER_ID,
      name: 'Equipo de trabajo A',
      value_amount: 3200,
      asset_category: 'Tecnología',
      currency: 'USD',
      original_amount: 3200,
    },
    {
      id: 'test-asset-2',
      user_id: DEMO_USER_ID,
      name: 'Equipo de trabajo B',
      value_amount: 1650,
      asset_category: 'Tecnología',
      currency: 'USD',
      original_amount: 1650,
    },
    {
      id: 'test-asset-3',
      user_id: DEMO_USER_ID,
      name: 'Periférico oficina',
      value_amount: 320,
      asset_category: 'Hardware',
      currency: 'ARS',
      original_amount: 384000,
    },
    {
      id: 'test-asset-4',
      user_id: DEMO_USER_ID,
      name: 'Teléfono móvil',
      value_amount: 850,
      asset_category: 'Hardware',
      currency: 'USD',
      original_amount: 850,
    },
  ]

  const debts: DebtRow[] = [
    {
      id: 'test-debt-card',
      user_id: DEMO_USER_ID,
      name: 'Tarjeta de crédito',
      total_amount: 3200,
      paid_amount: 1100,
      is_active: true,
      debt_category: 'card',
      currency: 'USD',
      original_amount: 3200,
    },
    {
      id: 'test-debt-loan',
      user_id: DEMO_USER_ID,
      name: 'Préstamo bancario',
      total_amount: 5300,
      paid_amount: 800,
      is_active: true,
      debt_category: 'loan',
      currency: 'USD',
      original_amount: 5300,
    },
  ]

  const bankBalanceUsd = 196
  const cashBalanceUsd = 80

  const transactions: TransactionRow[] = [
    {
      id: 'test-tx-1',
      user_id: DEMO_USER_ID,
      type: 'workout_checkin',
      amount: 60,
      description: '+60 Experiencia · Entrenamiento semanal',
      created_at: '2026-12-01T21:40:00.000-03:00',
    },
    {
      id: 'test-tx-2',
      user_id: DEMO_USER_ID,
      type: 'debt_attack',
      amount: 350,
      description: 'Importe pagado US$ 350 en Tarjeta de crédito desde Banco (+210 Experiencia)',
      created_at: '2026-12-01T20:15:00.000-03:00',
      payment_source: 'bank',
    },
    {
      id: 'test-tx-3',
      user_id: DEMO_USER_ID,
      type: 'ant_expense',
      amount: 24,
      description: '-US$ 24 Gasto (Banco) · Consumo de prueba',
      created_at: '2026-12-01T19:05:00.000-03:00',
      payment_source: 'bank',
    },
    {
      id: 'test-tx-4',
      user_id: DEMO_USER_ID,
      type: 'income_variable',
      amount: 300,
      description: '+US$ 300 Ingreso (Banco) · Ingreso de prueba (+85 Experiencia)',
      created_at: '2026-12-01T16:30:00.000-03:00',
      payment_source: 'bank',
    },
    {
      id: 'test-tx-5',
      user_id: DEMO_USER_ID,
      type: 'initial_balance',
      amount: 350,
      description: 'Saldo inicial cargado: Banco US$ 270 · Efectivo US$ 80 (no cuenta como ingreso)',
      created_at: '2026-12-01T15:00:00.000-03:00',
    },
  ]

  const metrics = computeLifeMetrics(
    assets,
    debts,
    transactions,
    { bankBalanceUsd, cashBalanceUsd },
    '2026-12-01T21:40:00.000-03:00',
  )

  const snapshots: FinancialSnapshotRow[] = [
    {
      id: 'test-snap-1',
      user_id: DEMO_USER_ID,
      snapshot_date: '2026-12-01',
      liquidity_usd: 350,
      assets_usd: 6020,
      debts_usd: 6950,
      net_worth_usd: -580,
      created_at: '2026-12-01T15:00:00.000-03:00',
    },
    {
      id: 'test-snap-2',
      user_id: DEMO_USER_ID,
      snapshot_date: '2026-12-02',
      liquidity_usd: metrics.totalLiquidity,
      assets_usd: metrics.totalAssets,
      debts_usd: metrics.totalDebt,
      net_worth_usd: metrics.netWorth,
      created_at: '2026-12-02T00:10:00.000-03:00',
    },
  ]

  return {
    profile: {
      id: DEMO_USER_ID,
      username: 'CHICHA',
      current_level: 1,
      current_xp: 250,
      net_worth: metrics.netWorth,
      bank_balance_usd: bankBalanceUsd,
      cash_balance_usd: cashBalanceUsd,
      bank_balance_ars: null,
      cash_balance_ars: null,
      usd_ars_rate: DEFAULT_USD_ARS_RATE,
    },
    assets,
    debts,
    physical: {
      id: 'test-phys',
      user_id: DEMO_USER_ID,
      weight_kg: 80,
      target_weight_kg: 75,
      sportclub_sessions_week: 3,
    },
    transactions,
    monthlyTransactions: transactions,
    snapshots,
    progression: buildRealProgression(snapshots, {
      liquidityUsd: metrics.totalLiquidity,
      assetsUsd: metrics.totalAssets,
      debtsUsd: metrics.totalDebt,
      netWorthUsd: metrics.netWorth,
    }),
    incomeSources: [],
    projects: [],
    jobs: [],
    expenseTemplates: [],
    customHabits: [],
  }
}
