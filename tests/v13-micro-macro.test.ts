import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import {
  APP_ROUTES,
  buildAppRouteHref,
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
  computeLifeMetrics,
  createEmptyDashboardSnapshot,
  reorderActiveDebts,
} from '../lib/rpgLogic.ts'
import type { DebtRow, ExpenseTemplateRow, TransactionRow } from '../types/database.ts'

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
