import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import {
  APP_ROUTES,
  buildAppRouteHref,
  computeNextOccurrenceOfDayOfMonth,
  computeUpcomingExpenseCommitments,
  filterTransactionsForDisplay,
  resolveAppSection,
} from '../lib/navigation.ts'
import {
  DEMO_USER_ID,
  applyAssetAdditionAccounting,
  applyDebtPaymentAccounting,
  applyExpenseAccounting,
  applyLiquidityDelta,
  computeJobsSummary,
  computeLifeMetrics,
  createEmptyDashboardSnapshot,
  reorderActiveDebts,
} from '../lib/rpgLogic.ts'
import type { DebtRow, ExpenseTemplateRow, TransactionRow, UserJobRow } from '../types/database.ts'

test('V1.3 Navegación: resolución de rutas y preservación de ?sandbox=1 sin perder estado', () => {
  assert.equal(APP_ROUTES.inicio, '/')
  assert.equal(APP_ROUTES.finanzas, '/finanzas')
  assert.equal(APP_ROUTES['mi-mundo'], '/mi-mundo')

  assert.equal(resolveAppSection('/'), 'inicio')
  assert.equal(resolveAppSection('/finanzas'), 'finanzas')
  assert.equal(resolveAppSection('/finanzas/'), 'finanzas')
  assert.equal(resolveAppSection('/mi-mundo'), 'mi-mundo')
  assert.equal(resolveAppSection('/mi-mundo/'), 'mi-mundo')
  assert.equal(resolveAppSection(null), 'inicio')

  // Preserva sandbox/demo y descarta parámetros irrelevantes
  assert.equal(buildAppRouteHref('finanzas', '?sandbox=1&foo=bar'), '/finanzas?sandbox=1')
  assert.equal(buildAppRouteHref('mi-mundo', '?sandbox=1', 'deudas'), '/mi-mundo?sandbox=1#deudas')
  assert.equal(buildAppRouteHref('inicio', ''), '/')
  assert.equal(buildAppRouteHref('finanzas', '?demo=1', '#movimientos'), '/finanzas?demo=1#movimientos')
})

test('V1.3 Micro: filtros de visualización de movimientos no alteran cálculos ni saldos', () => {
  const refDate = new Date('2026-12-10T12:00:00-03:00')
  const entries: TransactionRow[] = [
    {
      id: 't1',
      user_id: DEMO_USER_ID,
      type: 'income_fixed',
      amount: 1000,
      currency: 'ARS',
      original_amount: 1200000,
      description: 'Cobro sueldo',
      payment_source: 'bank',
      created_at: '2026-12-08T10:00:00-03:00',
    },
    {
      id: 't2',
      user_id: DEMO_USER_ID,
      type: 'ant_expense',
      amount: 50,
      currency: 'USD',
      original_amount: 50,
      description: 'Suscripción',
      payment_source: 'bank',
      created_at: '2026-12-09T10:00:00-03:00',
    },
    {
      id: 't3',
      user_id: DEMO_USER_ID,
      type: 'debt_attack',
      amount: 200,
      currency: 'USD',
      original_amount: 200,
      description: 'Pago deuda',
      payment_source: 'bank',
      created_at: '2026-11-15T10:00:00-03:00',
    },
  ]

  const onlyArs = filterTransactionsForDisplay(
    entries,
    { type: 'all', currency: 'ARS', period: 'all' },
    refDate,
  )
  assert.deepEqual(
    onlyArs.map((e) => e.id),
    ['t1'],
  )

  const only7d = filterTransactionsForDisplay(
    entries,
    { type: 'all', currency: 'all', period: '7d' },
    refDate,
  )
  assert.deepEqual(
    only7d.map((e) => e.id),
    ['t1', 't2'],
  )

  const onlyDebt = filterTransactionsForDisplay(
    entries,
    { type: 'debt', currency: 'USD', period: 'all' },
    refDate,
  )
  assert.deepEqual(
    onlyDebt.map((e) => e.id),
    ['t3'],
  )

  // Compromisos próximos conocidos desde gastos fijos con día de vencimiento
  const templates: ExpenseTemplateRow[] = [
    {
      id: 'e1',
      user_id: DEMO_USER_ID,
      kind: 'fixed',
      name: 'Alquiler',
      amount: 400000,
      currency: 'ARS',
      due_day: 12,
    },
    {
      id: 'e2',
      user_id: DEMO_USER_ID,
      kind: 'fixed',
      name: 'Internet',
      amount: 35000,
      currency: 'ARS',
      due_day: 5,
    },
    {
      id: 'e3',
      user_id: DEMO_USER_ID,
      kind: 'variable',
      name: 'Variable sin fecha',
      amount: 10000,
      currency: 'ARS',
      due_day: null,
    },
  ]
  const commitments = computeUpcomingExpenseCommitments(templates, refDate)
  assert.equal(commitments.length, 2)
  assert.equal(commitments[0].name, 'Alquiler')
  assert.equal(commitments[0].daysUntil, 2)
  assert.equal(commitments[1].name, 'Internet')
  assert.ok(commitments[1].daysUntil > commitments[0].daysUntil)
})

test('V1.3 Integración MICRO + MACRO: motor único sin doble contabilización entre vistas', () => {
  const empty = createEmptyDashboardSnapshot()

  // 1) Ingreso USD 1000 en Banco -> impacta liquidez USD y patrimonio neto +1000
  const prof1 = applyLiquidityDelta(empty.profile, 'bank', 1000, 'USD')
  // 2) Gasto USD 200 desde Banco -> liquidez 800, patrimonio 800
  const afterExpense = applyExpenseAccounting({
    profile: prof1,
    debts: [],
    amountUsd: 200,
    source: 'bank',
    currency: 'USD',
    originalAmount: 200,
  })
  // 3) Alta de 2 deudas (500 y 300) + pago de 100 a deuda #1 -> liquidez 700, deuda 700, patrimonio 0
  const debts: DebtRow[] = [
    {
      id: 'd1',
      user_id: DEMO_USER_ID,
      name: 'Deuda A',
      total_amount: 500,
      paid_amount: 0,
      is_active: true,
      priority_order: 1,
    },
    {
      id: 'd2',
      user_id: DEMO_USER_ID,
      name: 'Deuda B',
      total_amount: 300,
      paid_amount: 0,
      is_active: true,
      priority_order: 2,
    },
  ]
  const afterDebtPay = applyDebtPaymentAccounting({
    profile: afterExpense.profile,
    debts,
    debtId: 'd1',
    amountUsd: 100,
    source: 'bank',
    paymentCurrency: 'USD',
    sourceDebitAmount: 100,
  })
  const mAfterPay = computeLifeMetrics([], afterDebtPay.debts, [], {
    bankBalanceUsd: afterDebtPay.profile.bank_balance_usd,
    cashBalanceUsd: afterDebtPay.profile.cash_balance_usd,
  })
  assert.equal(mAfterPay.totalLiquidityUsd, 700)
  assert.equal(mAfterPay.totalDebt, 700)
  assert.equal(mAfterPay.netWorth, 0)

  // 4) Reordenar deudas no modifica patrimonio ni deudas
  const reordered = reorderActiveDebts(afterDebtPay.debts, 'd2', 'd1')
  const mAfterReorder = computeLifeMetrics([], reordered.nextDebts, [], {
    bankBalanceUsd: afterDebtPay.profile.bank_balance_usd,
    cashBalanceUsd: afterDebtPay.profile.cash_balance_usd,
  })
  assert.equal(mAfterReorder.netWorth, mAfterPay.netWorth)
  assert.equal(mAfterReorder.totalDebt, mAfterPay.totalDebt)

  // 5) Compra de activo desde Banco (300 USD): liquidez 400 + activo 300 - deuda 700 = patrimonio 0 (cero doble conteo)
  const afterAsset = applyAssetAdditionAccounting({
    profile: afterDebtPay.profile,
    assets: [],
    funding: 'bank',
    currency: 'USD',
    originalAmount: 300,
    newAsset: {
      id: 'a1',
      user_id: DEMO_USER_ID,
      name: 'Equipo',
      value_amount: 300,
      asset_category: 'Tecnología',
    },
  })
  const mFinal = computeLifeMetrics(afterAsset.assets, reordered.nextDebts, [], {
    bankBalanceUsd: afterAsset.profile.bank_balance_usd,
    cashBalanceUsd: afterAsset.profile.cash_balance_usd,
  })
  assert.equal(mFinal.totalLiquidityUsd, 400)
  assert.equal(mFinal.totalAssets, 300)
  assert.equal(mFinal.totalDebt, 700)
  assert.equal(mFinal.netWorth, 0)
})

test('V1.3 Arquitectura de rutas, protección de vistas y cero duplicación de CHICHA', () => {
  const layoutPath = path.resolve(process.cwd(), 'app/(app)/layout.tsx')
  const inicioPage = path.resolve(process.cwd(), 'app/(app)/page.tsx')
  const finanzasPage = path.resolve(process.cwd(), 'app/(app)/finanzas/page.tsx')
  const miMundoPage = path.resolve(process.cwd(), 'app/(app)/mi-mundo/page.tsx')

  assert.ok(fs.existsSync(layoutPath), 'Debe existir layout compartido app/(app)/layout.tsx')
  assert.ok(fs.existsSync(inicioPage), 'Debe existir ruta /')
  assert.ok(fs.existsSync(finanzasPage), 'Debe existir ruta /finanzas')
  assert.ok(fs.existsSync(miMundoPage), 'Debe existir ruta /mi-mundo')

  const layoutCode = fs.readFileSync(layoutPath, 'utf8')
  assert.ok(layoutCode.includes('LifeRpgDashboard'), 'Layout compartido debe montar el shell autenticado')

  const shellCode = fs.readFileSync(
    path.resolve(process.cwd(), 'components/LifeRpgDashboard.tsx'),
    'utf8',
  )
  assert.ok(shellCode.includes("activeSection === 'inicio'"))
  assert.ok(shellCode.includes("activeSection === 'finanzas'"))
  assert.ok(shellCode.includes("activeSection === 'mi-mundo'"))
  assert.ok(shellCode.includes('<SecretAccessTerminal'))
  assert.ok(shellCode.includes('<QuickRegisterSheet'))
  assert.ok(shellCode.includes('<AppNavigation'))
  // Asegurar que la guarda de autenticación aparece ANTES de renderizar las vistas
  assert.ok(
    shellCode.indexOf('<SecretAccessTerminal') < shellCode.indexOf('<InicioView'),
    'Ninguna vista financiera debe renderizarse antes de la terminal privada',
  )
})

test('V1.3 QA Fix 1: filtros Ingresos y Gastos excluyen altas/bajas/revaluaciones de activos y ajustes de deuda', () => {
  const refDate = new Date('2026-12-10T12:00:00-03:00')
  const entries: TransactionRow[] = [
    {
      id: 'inc-real',
      user_id: DEMO_USER_ID,
      type: 'income_variable',
      amount: 500,
      currency: 'USD',
      description: 'Ingreso real',
      created_at: '2026-12-09T10:00:00-03:00',
    },
    {
      id: 'exp-real',
      user_id: DEMO_USER_ID,
      type: 'ant_expense',
      amount: 40,
      currency: 'USD',
      description: 'Gasto real',
      created_at: '2026-12-09T11:00:00-03:00',
    },
    {
      id: 'act-add',
      user_id: DEMO_USER_ID,
      type: 'asset_added',
      amount: 2000,
      currency: 'USD',
      description: 'Alta de activo',
      created_at: '2026-12-09T12:00:00-03:00',
    },
    {
      id: 'act-upd',
      user_id: DEMO_USER_ID,
      type: 'asset_updated',
      amount: 2200,
      currency: 'USD',
      description: 'Revaluación de activo',
      created_at: '2026-12-09T13:00:00-03:00',
    },
    {
      id: 'act-rem',
      user_id: DEMO_USER_ID,
      type: 'asset_removed',
      amount: 2200,
      currency: 'USD',
      description: 'Baja de activo',
      created_at: '2026-12-09T14:00:00-03:00',
    },
    {
      id: 'debt-inc',
      user_id: DEMO_USER_ID,
      type: 'debt_increase',
      amount: 100,
      currency: 'USD',
      description: 'Aumento de deuda',
      created_at: '2026-12-09T15:00:00-03:00',
    },
  ]

  const onlyIncome = filterTransactionsForDisplay(
    entries,
    { type: 'income', currency: 'all', period: 'all' },
    refDate,
  )
  assert.deepEqual(
    onlyIncome.map((e) => e.id),
    ['inc-real'],
    'Filtro Ingresos no debe incluir asset_added ni asset_updated',
  )

  const onlyExpense = filterTransactionsForDisplay(
    entries,
    { type: 'expense', currency: 'all', period: 'all' },
    refDate,
  )
  assert.deepEqual(
    onlyExpense.map((e) => e.id),
    ['exp-real'],
    'Filtro Gastos no debe incluir asset_removed ni debt_increase',
  )

  const onlyAssets = filterTransactionsForDisplay(
    entries,
    { type: 'assets', currency: 'all', period: 'all' },
    refDate,
  )
  assert.deepEqual(
    onlyAssets.map((e) => e.id),
    ['act-add', 'act-upd', 'act-rem', 'debt-inc'],
  )
})

test('V1.3 QA Fix 2 y 3: vencimientos exactos en febrero, bisiestos, meses de 30 días, cambio de año y distinción Previsto', () => {
  // Año bisiesto 2024: 1 feb con vencimiento día 31 -> 29 feb (28 días)
  const leapFeb = computeNextOccurrenceOfDayOfMonth(31, new Date(2024, 1, 1))
  assert.equal(leapFeb.nextDateIso, '2024-02-29')
  assert.equal(leapFeb.effectiveDay, 29)
  assert.equal(leapFeb.daysUntil, 28)

  // Año NO bisiesto 2025: 1 feb con vencimiento día 31 -> 28 feb (27 días)
  const nonLeapFeb = computeNextOccurrenceOfDayOfMonth(31, new Date(2025, 1, 1))
  assert.equal(nonLeapFeb.nextDateIso, '2025-02-28')
  assert.equal(nonLeapFeb.effectiveDay, 28)
  assert.equal(nonLeapFeb.daysUntil, 27)

  // Salto de enero a febrero en año bisiesto vs no bisiesto (30 ene, día 29)
  const janToLeapFeb = computeNextOccurrenceOfDayOfMonth(29, new Date(2024, 0, 30))
  assert.equal(janToLeapFeb.nextDateIso, '2024-02-29')
  assert.equal(janToLeapFeb.daysUntil, 30)

  const janToNonLeapFeb = computeNextOccurrenceOfDayOfMonth(29, new Date(2025, 0, 30))
  assert.equal(janToNonLeapFeb.nextDateIso, '2025-02-28')
  assert.equal(janToNonLeapFeb.daysUntil, 29)

  // Mes de 30 días (abril) con día 31 -> 30 abr
  const april30 = computeNextOccurrenceOfDayOfMonth(31, new Date(2026, 3, 1))
  assert.equal(april30.nextDateIso, '2026-04-30')
  assert.equal(april30.daysUntil, 29)

  // Cambio de año: 20 dic 2026 con día 5 -> 5 ene 2027 (16 días)
  const yearRollover = computeNextOccurrenceOfDayOfMonth(5, new Date(2026, 11, 20))
  assert.equal(yearRollover.nextDateIso, '2027-01-05')
  assert.equal(yearRollover.daysUntil, 16)

  // Verificar que compromisos y cobros se identifican como 'previsto' y coinciden con la lógica calendario
  const fixedTemplates: ExpenseTemplateRow[] = [
    {
      id: 'exp-31',
      user_id: DEMO_USER_ID,
      kind: 'fixed',
      name: 'Servicio fin de mes',
      amount: 50000,
      currency: 'ARS',
      due_day: 31,
    },
  ]
  const commitments = computeUpcomingExpenseCommitments(fixedTemplates, new Date(2025, 0, 31))
  assert.equal(commitments[0].daysUntil, 0)
  assert.equal(commitments[0].status, 'previsto')

  const nextMonthCommitments = computeUpcomingExpenseCommitments(fixedTemplates, new Date(2025, 1, 1))
  assert.equal(nextMonthCommitments[0].nextDateIso, '2025-02-28')
  assert.equal(nextMonthCommitments[0].daysUntil, 27)
  assert.equal(nextMonthCommitments[0].status, 'previsto')

  const jobs: UserJobRow[] = [
    {
      id: 'job-31',
      user_id: DEMO_USER_ID,
      employer: 'Empresa Calendario',
      role_title: 'Dev',
      job_type: 'dependencia',
      expected_salary: 1000000,
      currency: 'ARS',
      frequency: 'mensual',
      pay_day: 31,
      status: 'active',
    },
  ]
  const jobSummaryLeap = computeJobsSummary(jobs, new Date(2024, 1, 1))
  assert.equal(jobSummaryLeap.upcomingPayDates[0].nextDateIso, '2024-02-29')
  assert.equal(jobSummaryLeap.upcomingPayDates[0].daysUntil, 28)
  assert.equal(jobSummaryLeap.upcomingPayDates[0].status, 'previsto')

  // Verificar etiquetas UI en InicioView y selector de deudas en QuickRegisterSheet
  const inicioCode = fs.readFileSync(
    path.resolve(process.cwd(), 'components/views/InicioView.tsx'),
    'utf8',
  )
  assert.ok(inicioCode.includes('Cobros y compromisos previstos'))
  assert.ok(inicioCode.includes('Pendiente real'))

  const registerCode = fs.readFileSync(
    path.resolve(process.cwd(), 'components/QuickRegisterSheet.tsx'),
    'utf8',
  )
  assert.ok(registerCode.includes('data-testid="register-debt-select"'))
  assert.ok(registerCode.includes('(Sugerida)'))
})

test('V1.3 QA Agente A: preservación de saldos negativos/decimales, ingresos ARS sin TC y filtro de moneda excluye hábitos', () => {
  // A-1: verificar que InitialSetupModal preserva signo negativo y decimales al editar saldos/TC
  const setupModalCode = fs.readFileSync(
    path.resolve(process.cwd(), 'components/InitialSetupModal.tsx'),
    'utf8',
  )
  assert.ok(setupModalCode.includes('sanitizeSignedDecimalInput'))
  assert.ok(setupModalCode.includes('parseNullableSignedNumber'))
  assert.ok(setupModalCode.includes('role="dialog"'))
  assert.ok(setupModalCode.includes('aria-modal="true"'))

  // A-2: ingreso y gasto en ARS registrados sin cotización (amount = 0, original_amount > 0)
  const refDate = new Date('2026-12-10T12:00:00-03:00')
  const arsTxs: TransactionRow[] = [
    {
      id: 'ars-inc-notc',
      user_id: DEMO_USER_ID,
      type: 'income_fixed',
      amount: 0,
      currency: 'ARS',
      original_amount: 500000,
      payment_source: 'bank',
      description: 'Sueldo ARS sin TC',
      created_at: '2026-12-09T10:00:00-03:00',
    },
    {
      id: 'ars-exp-notc',
      user_id: DEMO_USER_ID,
      type: 'ant_expense',
      amount: 0,
      currency: 'ARS',
      original_amount: 125000,
      payment_source: 'cash',
      description: 'Supermercado ARS sin TC',
      created_at: '2026-12-09T11:00:00-03:00',
    },
  ]

  const metricsWithoutRate = computeLifeMetrics(
    [],
    [],
    arsTxs,
    { bankBalanceArs: 500000, cashBalanceArs: -125000, usdArsRate: null },
    refDate,
  )
  assert.equal(metricsWithoutRate.monthlyIncome, 0)
  assert.equal(metricsWithoutRate.monthlyIncomePendingRate, true)
  assert.equal(metricsWithoutRate.monthlyIncomeArsUnconverted, 500000)
  assert.equal(metricsWithoutRate.monthlyExpensesPendingRate, true)
  assert.equal(metricsWithoutRate.monthlyExpensesArsUnconverted, 125000)

  // Al cargar cotización manual luego (1250 ARS/USD), los movimientos ARS del mes se revalúan en el KPI
  const metricsWithRateLater = computeLifeMetrics(
    [],
    [],
    arsTxs,
    { bankBalanceArs: 500000, cashBalanceArs: -125000, usdArsRate: 1250 },
    refDate,
  )
  assert.equal(metricsWithRateLater.monthlyIncome, 400)
  assert.equal(metricsWithRateLater.monthlyIncomePendingRate, false)
  assert.equal(metricsWithRateLater.monthlyExpenses, 100)
  assert.equal(metricsWithRateLater.monthlyExpensesPendingRate, false)
  assert.equal(metricsWithRateLater.monthlyNetFlow, 300)

  // A-M2: filtro por moneda USD o ARS nunca incluye registros no monetarios (hábitos / peso)
  const mixedWithHabits: TransactionRow[] = [
    ...arsTxs,
    {
      id: 'usd-real',
      user_id: DEMO_USER_ID,
      type: 'extra_income',
      amount: 100,
      currency: 'USD',
      description: 'Cobro USD',
      created_at: '2026-12-09T12:00:00-03:00',
    },
    {
      id: 'hab-1',
      user_id: DEMO_USER_ID,
      type: 'workout_checkin',
      amount: 60,
      description: 'Entrenamiento (+60 XP)',
      created_at: '2026-12-09T13:00:00-03:00',
    },
    {
      id: 'weight-1',
      user_id: DEMO_USER_ID,
      type: 'weight_update',
      amount: 78.5,
      description: 'Peso actualizado',
      created_at: '2026-12-09T14:00:00-03:00',
    },
  ]

  const onlyUsd = filterTransactionsForDisplay(
    mixedWithHabits,
    { type: 'all', currency: 'USD', period: 'all' },
    refDate,
  )
  assert.deepEqual(
    onlyUsd.map((e) => e.id),
    ['usd-real'],
    'Filtro moneda USD debe excluir workout_checkin y weight_update',
  )
})

test('V1.3 QA Agentes B, C y D: viewportFit cover, accesibilidad de modales, nonces consumidos y limpieza integral de sesión', () => {
  const layoutCode = fs.readFileSync(path.resolve(process.cwd(), 'app/layout.tsx'), 'utf8')
  assert.ok(layoutCode.includes("viewportFit: 'cover'"), 'layout.tsx debe exportar viewportFit: cover')

  for (const modalFile of [
    'components/InitialSetupModal.tsx',
    'components/PayDebtModal.tsx',
    'components/QuickEventModal.tsx',
    'components/QuickRegisterSheet.tsx',
  ]) {
    const code = fs.readFileSync(path.resolve(process.cwd(), modalFile), 'utf8')
    assert.ok(code.includes('role="dialog"'), `${modalFile} debe tener role="dialog"`)
    assert.ok(code.includes('aria-modal="true"'), `${modalFile} debe tener aria-modal="true"`)
    assert.ok(
      code.includes("document.body.style.overflow = 'hidden'"),
      `${modalFile} debe bloquear scroll de body mientras está abierto`,
    )
  }

  const dashboardCode = fs.readFileSync(
    path.resolve(process.cwd(), 'components/LifeRpgDashboard.tsx'),
    'utf8',
  )
  assert.ok(dashboardCode.includes('resetAuthenticatedSessionState'))
  assert.ok(dashboardCode.includes('onConsumeJobFormNonce'))
  assert.ok(dashboardCode.includes('onConsumeProjectFormNonce'))
  assert.ok(dashboardCode.includes('const verifiedSession = await refreshAccessTokenFromServer()'))
  assert.ok(dashboardCode.includes('role="alert"'))
  assert.ok(dashboardCode.includes('aria-live="polite"'))

  const jobsCode = fs.readFileSync(path.resolve(process.cwd(), 'components/JobsPanel.tsx'), 'utf8')
  const projectsCode = fs.readFileSync(
    path.resolve(process.cwd(), 'components/ProjectsPanel.tsx'),
    'utf8',
  )
  assert.ok(jobsCode.includes('onConsumeOpenFormNonce?.()'))
  assert.ok(projectsCode.includes('onConsumeOpenFormNonce?.()'))
})
