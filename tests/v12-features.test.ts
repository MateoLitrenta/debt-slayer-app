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
  calculateJobReceivedTotals,
  computeJobsSummary,
  computeLifeMetrics,
  createEmptyDashboardSnapshot,
  estimateMonthlyJobAmount,
  getNextDebtPriorityOrder,
  hasSimilarIncomeSource,
  moveActiveDebtByOffset,
  reorderActiveDebts,
  sortActiveDebtsByPriority,
} from '../lib/rpgLogic.ts'
import {
  AUTH_RATE_LIMIT_MAX_ATTEMPTS,
  buildAuthCookieOptions,
  checkAuthRateLimit,
  consumeTerminalRateLimitPersistent,
  extractClientIp,
  getActiveRateLimitBackend,
  hashRateLimitBucket,
  isAllowedAuthOrigin,
  isStrictProductionRateLimitRequired,
  parseJwtExpirySeconds,
  recordFailedAuthAttempt,
  resetAuthRateLimit,
} from '../lib/serverAuth.ts'
import {
  clearInMemoryAccessSession,
  getInMemoryAccessSession,
  setInMemoryAccessSession,
} from '../utils/supabase/client.ts'
import type { DebtRow, IncomeSourceRow, ProfileRow, TransactionRow, UserJobRow } from '../types/database.ts'

test('V1.2 Bloque A: rate limiting fail-closed, CSRF/Origin, cookies HttpOnly y cero refreshToken en cliente', async () => {
  const store = new Map()
  const now = 1_700_000_000_000
  const ip = '203.0.113.42'

  assert.equal(checkAuthRateLimit(ip, { now, store }).allowed, true)

  for (let i = 1; i < AUTH_RATE_LIMIT_MAX_ATTEMPTS; i += 1) {
    const res = recordFailedAuthAttempt(ip, { now: now + i * 1000, store })
    assert.equal(res.allowed, true)
  }

  const locked = recordFailedAuthAttempt(ip, { now: now + 6000, store })
  assert.equal(locked.allowed, false)
  assert.ok(locked.retryAfterSeconds > 0)
  assert.equal(checkAuthRateLimit(ip, { now: now + 7000, store }).allowed, false)

  resetAuthRateLimit(ip, store)
  assert.equal(checkAuthRateLimit(ip, { now: now + 8000, store }).allowed, true)

  // Cabeceras de IP confiables en Vercel vs desarrollo local
  const prevVercel = process.env.VERCEL
  try {
    process.env.VERCEL = '1'
    const spoofedHeaders = new Headers({
      'x-forwarded-for': '1.2.3.4',
      'x-vercel-forwarded-for': '198.51.100.77, 10.0.0.1',
    })
    assert.equal(extractClientIp(spoofedHeaders), '198.51.100.77')

    const onlySpoofed = new Headers({ 'x-forwarded-for': '1.2.3.4' })
    assert.equal(extractClientIp(onlySpoofed), 'vercel-unknown-ip')
  } finally {
    if (prevVercel === undefined) delete process.env.VERCEL
    else process.env.VERCEL = prevVercel
  }

  // Validación Origin / CSRF
  const sameOriginReq = new Request('https://debt-slayer-app.vercel.app/api/auth/terminal', {
    method: 'POST',
    headers: {
      host: 'debt-slayer-app.vercel.app',
      origin: 'https://debt-slayer-app.vercel.app',
      'sec-fetch-site': 'same-origin',
    },
  })
  assert.equal(isAllowedAuthOrigin(sameOriginReq), true)

  const crossOriginReq = new Request('https://debt-slayer-app.vercel.app/api/auth/terminal', {
    method: 'POST',
    headers: {
      host: 'debt-slayer-app.vercel.app',
      origin: 'https://evil.example',
      'sec-fetch-site': 'cross-site',
    },
  })
  assert.equal(isAllowedAuthOrigin(crossOriginReq), false)

  // Fail-closed en producción estricta si falta backend persistente (NO cae en Map local)
  const prevEnv = {
    NODE_ENV: process.env.NODE_ENV,
    NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH: process.env.NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL,
    UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN,
    DEBT_SLAYER_ALLOW_MEMORY_RATE_LIMIT_FOR_TEST:
      process.env.DEBT_SLAYER_ALLOW_MEMORY_RATE_LIMIT_FOR_TEST,
  }
  try {
    ;(process.env as Record<string, string | undefined>).NODE_ENV = 'production'
    process.env.NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH = 'true'
    delete process.env.SUPABASE_SERVICE_ROLE_KEY
    delete process.env.UPSTASH_REDIS_REST_URL
    delete process.env.UPSTASH_REDIS_REST_TOKEN
    delete process.env.DEBT_SLAYER_ALLOW_MEMORY_RATE_LIMIT_FOR_TEST

    assert.equal(isStrictProductionRateLimitRequired(), true)
    const failClosed = await consumeTerminalRateLimitPersistent('203.0.113.99')
    assert.equal(failClosed.allowed, false)
    assert.equal(failClosed.unavailable, true)
  } finally {
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete (process.env as Record<string, string | undefined>)[k]
      else (process.env as Record<string, string | undefined>)[k] = v
    }
  }

  // Decodificación real de `exp` en JWT y sesión en memoria solo para propietario (UUID sintético de prueba)
  const syntheticOwnerUid = '44444444-4444-4444-8444-444444444444'
  const futureExp = Math.floor(Date.now() / 1000) + 1800
  const b64u = (obj: unknown) => Buffer.from(JSON.stringify(obj)).toString('base64url')
  const ownerJwt = `${b64u({ alg: 'HS256', typ: 'JWT' })}.${b64u({
    sub: syntheticOwnerUid,
    exp: futureExp,
    app_metadata: { debt_slayer_owner: true },
  })}.sig`
  assert.equal(parseJwtExpirySeconds(ownerJwt), futureExp)

  // Probar ambos entornos explícitamente: CI hereda NEXT_PUBLIC_VERCEL_ENV=preview.
  // Solo se usan JWT sintéticos y estado en memoria; no hay llamadas a Supabase.
  const prevPreviewEnv = process.env.NEXT_PUBLIC_VERCEL_ENV
  try {
    process.env.NEXT_PUBLIC_VERCEL_ENV = 'production'
    const okMem = setInMemoryAccessSession(
      { userId: syntheticOwnerUid, accessToken: ownerJwt },
      { broadcast: false },
    )
    assert.equal(okMem.authorized, true)
    assert.equal(getInMemoryAccessSession()?.expiresAt, futureExp)

    const strangerJwt = `${b64u({ alg: 'HS256', typ: 'JWT' })}.${b64u({
      sub: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
      exp: futureExp,
      app_metadata: { debt_slayer_owner: false },
    })}.sig`
    const deniedMem = setInMemoryAccessSession(
      { userId: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee', accessToken: strangerJwt },
      { broadcast: false },
    )
    assert.equal(deniedMem.authorized, false)
    assert.equal(getInMemoryAccessSession(), null)

    // Preview debe rechazar incluso un token sintético con claim de propietario.
    process.env.NEXT_PUBLIC_VERCEL_ENV = 'preview'
    const previewMem = setInMemoryAccessSession(
      { userId: syntheticOwnerUid, accessToken: ownerJwt },
      { broadcast: false },
    )
    assert.equal(previewMem.authorized, false)
    assert.equal(getInMemoryAccessSession(), null)
  } finally {
    clearInMemoryAccessSession(false)
    if (prevPreviewEnv === undefined) delete process.env.NEXT_PUBLIC_VERCEL_ENV
    else process.env.NEXT_PUBLIC_VERCEL_ENV = prevPreviewEnv
  }

  const prodCookie = buildAuthCookieOptions(3600, true)
  assert.equal(prodCookie.httpOnly, true)
  assert.equal(prodCookie.secure, true)
  assert.equal(prodCookie.sameSite, 'lax')

  // Hash HMAC determinístico de IP (nunca almacena IP en texto plano)
  const h1 = hashRateLimitBucket('terminal', '203.0.113.42')
  const h2 = hashRateLimitBucket('terminal', '203.0.113.42')
  assert.equal(h1, h2)
  assert.ok(!h1.includes('203.0.113.42'))
  assert.ok(
    ['upstash_redis', 'supabase_postgres', 'memory_fallback'].includes(getActiveRateLimitBackend()),
  )

  // Verificar que los endpoints JSON jamás devuelven refreshToken al navegador
  const terminalRouteCode = fs.readFileSync(
    path.resolve(process.cwd(), 'app/api/auth/terminal/route.ts'),
    'utf8',
  )
  assert.ok(!terminalRouteCode.includes('refreshToken:'))
  assert.ok(terminalRouteCode.includes('consumeTerminalRateLimitPersistent'))
  assert.ok(terminalRouteCode.includes('isAllowedAuthOrigin'))

  const sessionRouteCode = fs.readFileSync(
    path.resolve(process.cwd(), 'app/api/auth/session/route.ts'),
    'utf8',
  )
  assert.ok(!sessionRouteCode.includes('refreshToken:'))
  assert.ok(sessionRouteCode.includes('isAllowedAuthOrigin'))

  // Verificar existencia de recuperación completa y endurecimiento en lifeRpgService
  const recoveryCompleteCode = fs.readFileSync(
    path.resolve(process.cwd(), 'app/api/auth/recovery/complete/route.ts'),
    'utf8',
  )
  assert.ok(recoveryCompleteCode.includes('completeOwnerRecoveryServer'))

  const serviceCode = fs.readFileSync(
    path.resolve(process.cwd(), 'lib/lifeRpgService.ts'),
    'utf8',
  )
  assert.ok(serviceCode.includes('AuthSessionExpiredError'))
  assert.ok(serviceCode.includes('refreshAccessTokenFromServer'))

  // Verificar ausencia de usuario/email/pistas/PIN en la terminal y uso de accessToken en memoria sin refreshToken
  const terminalCode = fs.readFileSync(
    path.resolve(process.cwd(), 'components/SecretAccessTerminal.tsx'),
    'utf8',
  )
  assert.ok(!terminalCode.includes('type="email"'))
  assert.ok(!terminalCode.includes('autoComplete="username"'))
  assert.ok(!terminalCode.includes('maxLength='))
  assert.ok(terminalCode.includes('ACCESO RESTRINGIDO'))
  assert.ok(terminalCode.includes('ACCESO CONCEDIDO'))
  assert.ok(terminalCode.includes('ACCESO DENEGADO'))

  const clientCode = fs.readFileSync(
    path.resolve(process.cwd(), 'utils/supabase/client.ts'),
    'utf8',
  )
  assert.ok(clientCode.includes('accessToken: async ()'))
  assert.ok(clientCode.includes('BroadcastChannel'))
  assert.ok(clientCode.includes('navigator.locks'))
  assert.ok(!clientCode.includes('localStorage'))
  assert.ok(!clientCode.includes('sessionStorage'))
})

test('V1.2 Bloque B: orden manual de prioridad de deudas sin impacto contable ni orden automático por monto', () => {
  const debts: DebtRow[] = [
    {
      id: 'd-small',
      user_id: DEMO_USER_ID,
      name: 'Deuda chica urgente',
      total_amount: 300,
      paid_amount: 0,
      is_active: true,
      priority_order: 1,
      created_at: '2026-12-01T10:00:00Z',
    },
    {
      id: 'd-large',
      user_id: DEMO_USER_ID,
      name: 'Préstamo grande',
      total_amount: 9000,
      paid_amount: 0,
      is_active: true,
      priority_order: 2,
      created_at: '2026-12-01T09:00:00Z',
    },
    {
      id: 'd-mid',
      user_id: DEMO_USER_ID,
      name: 'Tarjeta media',
      total_amount: 1500,
      paid_amount: 0,
      is_active: true,
      priority_order: 3,
      created_at: '2026-12-01T11:00:00Z',
    },
    {
      id: 'd-paid',
      user_id: DEMO_USER_ID,
      name: 'Deuda saldada',
      total_amount: 800,
      paid_amount: 800,
      is_active: false,
      priority_order: 1,
      created_at: '2026-11-01T09:00:00Z',
    },
  ]

  // Respeta prioridad manual (#1 es la chica de 300, NO la grande de 9000)
  const initialActive = sortActiveDebtsByPriority(debts)
  assert.deepEqual(
    initialActive.map((d) => d.id),
    ['d-small', 'd-large', 'd-mid'],
  )

  // Nueva deuda siempre se agrega al final
  assert.equal(getNextDebtPriorityOrder(debts), 4)

  const beforeMetrics = computeLifeMetrics([], debts, [], { bankBalanceUsd: 1000 })

  // Mover #3 a #1 por drag-and-drop
  const dragged = reorderActiveDebts(debts, 'd-mid', 'd-small')
  assert.equal(dragged.moved, true)
  assert.deepEqual(dragged.orderedActiveIds, ['d-mid', 'd-small', 'd-large'])
  const activeAfterDrag = sortActiveDebtsByPriority(dragged.nextDebts)
  assert.deepEqual(
    activeAfterDrag.map((d) => d.priority_order),
    [1, 2, 3],
    'Debe asignar posiciones contiguas 1..N sin duplicados',
  )

  // Mover arriba/abajo por botones/teclado
  const movedDown = moveActiveDebtByOffset(dragged.nextDebts, 'd-mid', 1)
  assert.equal(movedDown.moved, true)
  assert.deepEqual(movedDown.orderedActiveIds, ['d-small', 'd-mid', 'd-large'])

  // Verificar cero impacto financiero (montos, deuda total y patrimonio idénticos)
  const afterMetrics = computeLifeMetrics([], movedDown.nextDebts, [], { bankBalanceUsd: 1000 })
  assert.equal(afterMetrics.totalDebt, beforeMetrics.totalDebt)
  assert.equal(afterMetrics.netWorth, beforeMetrics.netWorth)
})

test('V1.2 Bloque C: liquidez independiente en ARS y USD, invarianza ante cotización y cuentas aisladas', () => {
  // 1) Sin cotización y con saldo ARS > 0 -> ARS nominal visible, equivalente consolidado pendiente (null)
  const noRateMetrics = computeLifeMetrics([], [], [], {
    bankBalanceArs: 500000,
    cashBalanceArs: 100000,
    bankBalanceUsd: 400,
    cashBalanceUsd: 100,
    usdArsRate: null,
  })
  assert.equal(noRateMetrics.totalLiquidityArs, 600000)
  assert.equal(noRateMetrics.totalLiquidityUsd, 500)
  assert.equal(noRateMetrics.pendingRateForConsolidation, true)
  assert.equal(noRateMetrics.consolidatedLiquidityUsd, null)

  // 2) Al cargar cotización 1200 -> jamás altera ARS nominal ni USD nominal; calcula equivalente exacto (500 + 600000/1200 = 1000)
  const rate1200 = computeLifeMetrics([], [], [], {
    bankBalanceArs: 500000,
    cashBalanceArs: 100000,
    bankBalanceUsd: 400,
    cashBalanceUsd: 100,
    usdArsRate: 1200,
  })
  assert.equal(rate1200.totalLiquidityArs, 600000)
  assert.equal(rate1200.totalLiquidityUsd, 500)
  assert.equal(rate1200.pendingRateForConsolidation, false)
  assert.equal(rate1200.consolidatedLiquidityUsd, 1000)

  // 3) Cambiar cotización a 1500 -> ARS nominal sigue en 600.000, USD nominal sigue en 500, consolidado pasa a 900
  const rate1500 = computeLifeMetrics([], [], [], {
    bankBalanceArs: 500000,
    cashBalanceArs: 100000,
    bankBalanceUsd: 400,
    cashBalanceUsd: 100,
    usdArsRate: 1500,
  })
  assert.equal(rate1500.bankBalanceArs, 500000)
  assert.equal(rate1500.cashBalanceArs, 100000)
  assert.equal(rate1500.bankBalanceUsd, 400)
  assert.equal(rate1500.cashBalanceUsd, 100)
  assert.equal(rate1500.consolidatedLiquidityUsd, 900)

  // 4) Un gasto en ARS descuenta EXCLUSIVAMENTE ARS y jamás modifica USD
  const baseProfile: ProfileRow = {
    id: DEMO_USER_ID,
    username: 'CHICHA',
    current_level: 1,
    current_xp: 0,
    net_worth: 1000,
    bank_balance_ars: 500000,
    cash_balance_ars: 100000,
    bank_balance_usd: 400,
    cash_balance_usd: 100,
    usd_ars_rate: 1200,
  }
  const afterArsExpense = applyExpenseAccounting({
    profile: baseProfile,
    debts: [],
    amountUsd: 50,
    source: 'bank',
    currency: 'ARS',
    originalAmount: 60000,
  })
  assert.equal(afterArsExpense.profile.bank_balance_ars, 440000)
  assert.equal(afterArsExpense.profile.cash_balance_ars, 100000)
  assert.equal(afterArsExpense.profile.bank_balance_usd, 400)
  assert.equal(afterArsExpense.profile.cash_balance_usd, 100)

  // 5) Un ingreso en USD acredita EXCLUSIVAMENTE USD y jamás modifica ARS
  const afterUsdIncome = applyLiquidityDelta(afterArsExpense.profile, 'cash', 250, 'USD')
  assert.equal(afterUsdIncome.cash_balance_usd, 350)
  assert.equal(afterUsdIncome.bank_balance_ars, 440000)
  assert.equal(afterUsdIncome.cash_balance_ars, 100000)

  // 6) Pago de deuda USD desde cuenta ARS con conversión explícita debita solo Banco ARS
  const debt: DebtRow = {
    id: 'd1',
    user_id: DEMO_USER_ID,
    name: 'Préstamo USD',
    total_amount: 500,
    paid_amount: 0,
    is_active: true,
  }
  const paidFromArs = applyDebtPaymentAccounting({
    profile: afterUsdIncome,
    debts: [debt],
    debtId: 'd1',
    amountUsd: 100,
    source: 'bank',
    paymentCurrency: 'ARS',
    sourceDebitAmount: 120000,
  })
  assert.equal(paidFromArs.profile.bank_balance_ars, 320000)
  assert.equal(paidFromArs.profile.bank_balance_usd, 400)
  assert.equal(paidFromArs.debts[0].paid_amount, 100)

  // 7) Compra de activo pagada en ARS descuenta solo Efectivo ARS
  const boughtArsAsset = applyAssetAdditionAccounting({
    profile: paidFromArs.profile,
    assets: [],
    funding: 'cash',
    currency: 'ARS',
    originalAmount: 50000,
    newAsset: {
      id: 'a-ars',
      user_id: DEMO_USER_ID,
      name: 'Periférico',
      value_amount: 41.67,
      asset_category: 'Hardware',
      currency: 'ARS',
      original_amount: 50000,
    },
  })
  assert.equal(boughtArsAsset.profile.cash_balance_ars, 50000)
  assert.equal(boughtArsAsset.profile.cash_balance_usd, 350)
})

test('V1.2 Bloque D: Trabajos actuales vacío al inicio, antes de Proyectos, estimación mensual y cobros reales', () => {
  const empty = createEmptyDashboardSnapshot()
  assert.deepEqual(empty.jobs, [])
  assert.equal(empty.profile.bank_balance_ars, null)
  assert.equal(empty.profile.cash_balance_ars, null)

  // Verificar ubicación de JobsPanel ANTES de ProjectsPanel en MiMundoView.tsx (V1.3 MACRO)
  const miMundoCode = fs.readFileSync(
    path.resolve(process.cwd(), 'components/views/MiMundoView.tsx'),
    'utf8',
  )
  const jobsIdx = miMundoCode.indexOf('<JobsPanel')
  const projectsIdx = miMundoCode.indexOf('<ProjectsPanel')
  assert.ok(jobsIdx > 0 && projectsIdx > 0, 'Deben existir JobsPanel y ProjectsPanel en MiMundoView')
  assert.ok(jobsIdx < projectsIdx, 'Trabajos actuales debe renderizarse ANTES de Proyectos')

  // Estimaciones mensuales por frecuencia y moneda
  assert.equal(estimateMonthlyJobAmount(800000, 'mensual'), 800000)
  assert.equal(estimateMonthlyJobAmount(300000, 'quincenal'), 600000)
  assert.equal(estimateMonthlyJobAmount(250, 'semanal'), 1000)
  assert.equal(estimateMonthlyJobAmount(500, 'eventual'), 0)

  const jobs: UserJobRow[] = [
    {
      id: 'j1',
      user_id: DEMO_USER_ID,
      employer: 'Empresa Demo A',
      role_title: 'Analista',
      job_type: 'dependencia',
      expected_salary: 1000000,
      currency: 'ARS',
      frequency: 'mensual',
      pay_day: 5,
      status: 'active',
    },
    {
      id: 'j2',
      user_id: DEMO_USER_ID,
      employer: 'Cliente Remoto B',
      role_title: 'Consultor',
      job_type: 'freelance',
      expected_salary: 400,
      currency: 'USD',
      frequency: 'quincenal',
      pay_day: 15,
      status: 'active',
    },
    {
      id: 'j3',
      user_id: DEMO_USER_ID,
      employer: 'Empleo Anterior',
      role_title: 'Soporte',
      job_type: 'medio_tiempo',
      expected_salary: 500000,
      currency: 'ARS',
      frequency: 'mensual',
      status: 'ended',
    },
  ]

  const summary = computeJobsSummary(jobs, new Date('2026-12-03T12:00:00-03:00'))
  assert.equal(summary.activeCount, 2)
  assert.equal(summary.endedCount, 1)
  assert.equal(summary.monthlyEstimatedArs, 1000000)
  assert.equal(summary.monthlyEstimatedUsd, 800)
  assert.equal(summary.upcomingPayDates.length, 2)
  assert.equal(summary.upcomingPayDates[0].jobId, 'j1')
  assert.equal(summary.upcomingPayDates[0].daysUntil, 2)

  // Cobros reales vinculados por job_id (sin mezclar ARS y USD)
  const txs: TransactionRow[] = [
    {
      id: 't1',
      user_id: DEMO_USER_ID,
      type: 'income_fixed',
      amount: 800,
      currency: 'ARS',
      original_amount: 1000000,
      description: 'Sueldo',
      created_at: '2026-12-05T10:00:00-03:00',
      job_id: 'j1',
    },
    {
      id: 't2',
      user_id: DEMO_USER_ID,
      type: 'income_fixed',
      amount: 400,
      currency: 'USD',
      original_amount: 400,
      description: 'Honorarios',
      created_at: '2026-12-15T10:00:00-03:00',
      job_id: 'j2',
    },
  ]
  const j1Totals = calculateJobReceivedTotals('j1', txs)
  assert.equal(j1Totals.totalArs, 1000000)
  assert.equal(j1Totals.totalUsd, 0)
  assert.equal(j1Totals.paymentCount, 1)

  // Detección anti-duplicado con ingresos frecuentes
  const freqSources: IncomeSourceRow[] = [
    {
      id: 'inc1',
      user_id: DEMO_USER_ID,
      name: 'Sueldo Empresa Demo A',
      amount: 1000000,
      currency: 'ARS',
      frequency: 'mensual',
    },
  ]
  assert.ok(hasSimilarIncomeSource(jobs[0], freqSources))
  assert.equal(hasSimilarIncomeSource(jobs[1], freqSources), null)

  // Propuesta SQL 005: cero políticas anónimas en user_jobs, rate limiter persistente y ON DELETE SET NULL
  const sql005 = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/proposals/005_v12_multicurrency_priority_jobs.sql'),
    'utf8',
  )
  assert.ok(sql005.includes('REVOKE ALL ON public.user_jobs FROM anon'))
  assert.ok(sql005.includes('CREATE TABLE IF NOT EXISTS public.auth_rate_limits'))
  assert.ok(sql005.includes('REVOKE ALL ON public.auth_rate_limits FROM PUBLIC, anon, authenticated'))
  assert.ok(sql005.includes('ds_auth_rate_limit_check'))
  assert.ok(sql005.includes('ds_auth_rate_limit_record_failure'))
  assert.ok(sql005.includes('ds_auth_rate_limit_consume'))
  assert.ok(sql005.includes('FOR UPDATE'))
  assert.ok(!sql005.includes('TO anon'))
  assert.ok(sql005.includes('ON DELETE SET NULL'))
  assert.ok(sql005.includes('SECURITY INVOKER'))

  // Propuesta SQL 001 actualizada cubre las 11 tablas y columnas ARS/USD
  const sql001 = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/proposals/001_harden_rls_and_migrate_owner.sql'),
    'utf8',
  )
  for (const tbl of ['income_sources', 'user_projects', 'expense_templates', 'custom_habits', 'user_jobs']) {
    assert.ok(sql001.includes(`'${tbl}'`), `001 debe cubrir la tabla ${tbl}`)
  }
  assert.ok(sql001.includes('bank_balance_ars'))
  assert.ok(sql001.includes('cash_balance_ars'))
})
