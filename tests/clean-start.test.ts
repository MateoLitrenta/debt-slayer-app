import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import {
  applyAssetAdditionAccounting,
  applyDebtPaymentAccounting,
  applyExpenseAccounting,
  applyLiquidityDelta,
  buildRealProgression,
  calculateProjectIncomeUsd,
  computeFinancialHealthScore,
  computeLifeMetrics,
  convertToUsd,
  createEmptyDashboardSnapshot,
  deriveChichaState,
  hasRegisteredUsdArsRate,
} from '../lib/rpgLogic.ts'

test('Inicio de partida vacío: CHICHA en Nivel 1, 0 XP, neutral, salud pendiente y sin datos ficticios', () => {
  const empty = createEmptyDashboardSnapshot()

  assert.equal(empty.profile.username, 'CHICHA')
  assert.equal(empty.profile.current_level, 1)
  assert.equal(empty.profile.current_xp, 0)
  assert.equal(empty.profile.net_worth, null)
  assert.equal(empty.profile.bank_balance_usd, null)
  assert.equal(empty.profile.cash_balance_usd, null)
  assert.equal(empty.profile.usd_ars_rate, null)
  assert.equal(hasRegisteredUsdArsRate(empty.profile.usd_ars_rate), false)

  assert.equal(empty.physical.weight_kg, null)
  assert.equal(empty.physical.target_weight_kg, null)
  assert.equal(empty.physical.sportclub_sessions_week, null)

  assert.equal(empty.assets.length, 0)
  assert.equal(empty.debts.length, 0)
  assert.equal(empty.transactions.length, 0)
  assert.equal(empty.monthlyTransactions.length, 0)
  assert.equal(empty.snapshots.length, 0)
  assert.equal(empty.progression.length, 0)
  assert.equal(empty.incomeSources.length, 0)
  assert.equal(empty.projects.length, 0)
  assert.equal(empty.expenseTemplates.length, 0)
  assert.equal(empty.customHabits.length, 0)

  const m = computeLifeMetrics(empty.assets, empty.debts, empty.monthlyTransactions, {
    bankBalanceUsd: empty.profile.bank_balance_usd,
    cashBalanceUsd: empty.profile.cash_balance_usd,
  })

  assert.equal(m.hasFinancialData, false)
  assert.equal(m.hasBankRegistered, false)
  assert.equal(m.hasCashRegistered, false)
  assert.equal(m.hasLiquidityRegistered, false)
  assert.equal(m.hasAssetsRegistered, false)
  assert.equal(m.hasDebtsRegistered, false)
  assert.equal(m.hasIncomeRegistered, false)
  assert.equal(m.hasExpenseRegistered, false)
  assert.equal(m.hasMonthlyFlowRegistered, false)

  // Sin porcentaje ficticio de deudas pagadas ni objetivos completados
  assert.equal(m.debtPaidPct, null)
  assert.equal(m.phase, null)
  assert.equal(m.amountToNextPhase, null)
  assert.equal(m.nextPhaseName, null)

  // Salud financiera pendiente y avatar CHICHA en estado neutral ('idle')
  const health = computeFinancialHealthScore(m)
  assert.equal(health, null)
  assert.equal(
    deriveChichaState({
      netWorth: m.netWorth,
      financialHealth: health,
      hasFinancialData: m.hasFinancialData,
    }),
    'idle',
  )

  // Gráfico sin puntos inventados cuando no hay datos ni snapshots
  const prog = buildRealProgression(
    [],
    {
      liquidityUsd: m.totalLiquidity,
      assetsUsd: m.totalAssets,
      debtsUsd: m.totalDebt,
      netWorthUsd: m.netWorth,
    },
    m.hasFinancialData,
  )
  assert.deepEqual(prog, [])
})

test('Diferencia explícita entre campo sin registrar (null) y saldo registrado en US$ 0', () => {
  const empty = createEmptyDashboardSnapshot()

  // Registrar explícitamente Banco = 0, dejando Efectivo sin registrar (null)
  const m = computeLifeMetrics([], [], [], {
    bankBalanceUsd: 0,
    cashBalanceUsd: empty.profile.cash_balance_usd,
  })

  assert.equal(m.hasBankRegistered, true)
  assert.equal(m.hasCashRegistered, false)
  assert.equal(m.hasLiquidityRegistered, true)
  assert.equal(m.hasFinancialData, true)
  assert.equal(m.bankBalanceUsd, 0)
  assert.equal(m.availableMoney, 0)
  assert.equal(m.netWorth, 0)
  assert.notEqual(m.phase, null)
  assert.notEqual(computeFinancialHealthScore(m), null)
})

test('Carga individual desde partida vacía actualiza cálculos sin NaN ni divisiones por cero', () => {
  const empty = createEmptyDashboardSnapshot()

  // 1. Ingreso a Banco desde partida vacía: Efectivo sigue sin registrar (null)
  const profAfterIncome = applyLiquidityDelta(empty.profile, 'bank', 1000)
  assert.equal(profAfterIncome.bank_balance_usd, 1000)
  assert.equal(profAfterIncome.cash_balance_usd, null)

  // 2. Alta de deuda + pago desde Banco (Δ Patrimonio = 0)
  const debt = {
    id: 'd1',
    user_id: empty.profile.id,
    name: 'Visa',
    total_amount: 400,
    paid_amount: 0,
    is_active: true,
    debt_category: 'card' as const,
  }
  const beforePay = computeLifeMetrics([], [debt], [], {
    bankBalanceUsd: profAfterIncome.bank_balance_usd,
    cashBalanceUsd: profAfterIncome.cash_balance_usd,
  })
  assert.equal(beforePay.netWorth, 600)
  assert.equal(beforePay.debtPaidPct, 0)

  const paid = applyDebtPaymentAccounting({
    profile: profAfterIncome,
    debts: [debt],
    debtId: 'd1',
    amountUsd: 200,
    source: 'bank',
  })
  const afterPay = computeLifeMetrics([], paid.debts, [], {
    bankBalanceUsd: paid.profile.bank_balance_usd,
    cashBalanceUsd: paid.profile.cash_balance_usd,
  })
  assert.equal(afterPay.bankBalanceUsd, 800)
  assert.equal(afterPay.totalDebt, 200)
  assert.equal(afterPay.netWorth, 600)
  assert.equal(afterPay.debtPaidPct, 50)
  assert.equal(paid.profile.cash_balance_usd, null)

  // 3. Compra de activo desde Banco (Δ Patrimonio = 0) y gasto con tarjeta
  const bought = applyAssetAdditionAccounting({
    profile: paid.profile,
    assets: [],
    funding: 'bank',
    newAsset: {
      id: 'a1',
      user_id: empty.profile.id,
      name: 'Notebook',
      value_amount: 300,
      asset_category: 'Tecnología',
    },
  })
  const afterExpense = applyExpenseAccounting({
    profile: bought.profile,
    debts: paid.debts,
    amountUsd: 50,
    source: 'card',
    cardDebtId: 'd1',
  })
  const finalM = computeLifeMetrics(bought.assets, afterExpense.debts, [], {
    bankBalanceUsd: afterExpense.profile.bank_balance_usd,
    cashBalanceUsd: afterExpense.profile.cash_balance_usd,
  })
  assert.equal(finalM.bankBalanceUsd, 500)
  assert.equal(finalM.totalAssets, 300)
  assert.equal(finalM.totalDebt, 250)
  assert.equal(finalM.netWorth, 550)

  // 4. Casos borde contra NaN / división por cero
  assert.equal(Number.isNaN(convertToUsd(0, 'ARS', 0)), false)
  assert.equal(Number.isNaN(convertToUsd(Number.NaN, 'USD', null)), false)
  const zeroDebtM = computeLifeMetrics(
    [],
    [{ ...debt, total_amount: 0, paid_amount: 0 }],
    [],
    { bankBalanceUsd: null, cashBalanceUsd: null },
  )
  assert.equal(zeroDebtM.debtPaidPct, null)
  assert.equal(Number.isNaN(zeroDebtM.netWorth), false)
})

test('Propuesta 003 y arquitectura clean-start respetan seguridad y ausencia de datos demo en producción', () => {
  const dashCode = fs.readFileSync(
    path.resolve(process.cwd(), 'components/LifeRpgDashboard.tsx'),
    'utf8',
  )
  assert.ok(
    dashCode.includes('useState<DashboardSnapshot>(() => createEmptyDashboardSnapshot())'),
    'El dashboard nunca debe inicializarse con datos sintéticos demo',
  )
  assert.ok(
    dashCode.includes('Acceso temporal sin autenticación privada'),
    'Debe conservar la advertencia visible de acceso temporal no privado',
  )

  const serviceCode = fs.readFileSync(
    path.resolve(process.cwd(), 'lib/lifeRpgService.ts'),
    'utf8',
  )
  assert.equal(
    serviceCode.includes('weight_kg: 82.4'),
    false,
    'lifeRpgService no debe inyectar peso demo 82.4 kg al crear physical_stats',
  )
  assert.equal(
    serviceCode.includes('current_xp: 250'),
    false,
    'lifeRpgService no debe inyectar 250 XP demo al crear profiles',
  )

  const sql003 = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/proposals/003_optional_clean_demo_transactions.sql'),
    'utf8',
  )
  const sql003Code = sql003
    .split('\n')
    .filter((l) => !l.trim().startsWith('--'))
    .join('\n')
  assert.ok(sql003Code.includes('WHERE id IN ('))
  assert.equal(sql003Code.toUpperCase().includes('TRUNCATE'), false)
  assert.equal(sql003Code.toUpperCase().includes('DROP POLICY'), false)
  assert.equal(sql003Code.toUpperCase().includes('CREATE POLICY'), false)
  assert.equal(sql003Code.includes('SECURITY DEFINER'), false)
  assert.ok(sql003Code.includes('current_xp = 0'))
  assert.ok(sql003Code.includes('weight_kg = NULL'))

  const sql004 = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/proposals/004_user_catalogs_clean_start.sql'),
    'utf8',
  )
  assert.ok(sql004.includes('CREATE TABLE IF NOT EXISTS public.income_sources'))
  assert.ok(sql004.includes('CREATE TABLE IF NOT EXISTS public.user_projects'))
  assert.ok(sql004.includes('CREATE TABLE IF NOT EXISTS public.expense_templates'))
  assert.ok(sql004.includes('CREATE TABLE IF NOT EXISTS public.custom_habits'))
  assert.ok(sql004.includes('ENABLE ROW LEVEL SECURITY'))
  assert.equal(sql004.includes('SECURITY DEFINER'), false)
})

test('Regresión anti-datos predefinidos: prohibido incluir ingresos, proyectos, gastos o hábitos hardcodeados en runtime', () => {
  const bannedStrings = [
    'INCOME_PRESETS',
    'EXPENSE_PRESETS',
    'HABIT_PRESETS',
    'createSyntheticSandboxSnapshot',
    "St. Brendan's",
    'San Brendan',
    'MSL Factory',
    'Taykay',
    'Zéilo',
    'Zeilo',
    'Calori',
    'Burger Couple',
    'Sushi Crunch',
    'Mi Gusto',
    'Fernet',
    'Rappi',
    'SportClub',
    'Alto Nono',
    'Champagnat',
    'MacBook Pro M5',
    'Epson EcoTank',
    'PC Windows Workstation',
    '82.4',
  ]

  const runtimeDirs = ['app', 'components', 'lib', 'types', 'utils']
  const runtimeFiles: string[] = []
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) runtimeFiles.push(full)
    }
  }

  for (const d of runtimeDirs) walk(path.resolve(process.cwd(), d))
  assert.ok(runtimeFiles.length >= 15)

  for (const file of runtimeFiles) {
    const content = fs.readFileSync(file, 'utf8')
    for (const banned of bannedStrings) {
      assert.equal(
        content.includes(banned),
        false,
        `Dato o preset predefinido prohibido "${banned}" encontrado en ${path.relative(process.cwd(), file)}`,
      )
    }
  }

  // Cálculo real de ingresos por proyecto: 0 sin cobros confirmados, suma exacta con cobros vinculados
  assert.equal(calculateProjectIncomeUsd('proj-1', []), 0)
  assert.equal(
    calculateProjectIncomeUsd('proj-1', [
      {
        id: 't1',
        user_id: 'u1',
        type: 'income_variable',
        amount: 450,
        description: 'Cobro proyecto',
        created_at: '2026-12-02T10:00:00Z',
        project_id: 'proj-1',
      },
      {
        id: 't2',
        user_id: 'u1',
        type: 'income_variable',
        amount: 200,
        description: 'Cobro otro proyecto',
        created_at: '2026-12-02T11:00:00Z',
        project_id: 'proj-2',
      },
      {
        id: 't3',
        user_id: 'u1',
        type: 'ant_expense',
        amount: 100,
        description: 'Gasto no debe sumar a proyecto',
        created_at: '2026-12-02T12:00:00Z',
        project_id: 'proj-1',
      },
    ]),
    450,
  )
})
