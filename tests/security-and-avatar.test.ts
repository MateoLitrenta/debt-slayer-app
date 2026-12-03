import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import {
  CHICHA_ALL_STATES,
  CHICHA_SCENE_PATHS,
  CHICHA_SPRITE_PATHS,
  CHICHA_STATE_META,
} from '../components/chicha/types.ts'
import {
  canPersistFinancialChange,
  validateOwnerSession,
} from '../lib/authGuard.ts'
import {
  DEMO_USER_ID,
  computeLifeMetrics,
  deriveChichaState,
} from '../lib/rpgLogic.ts'
import { createTestFinancialSnapshot } from './fixtures.ts'
import { isIsolatedPreviewMode } from '../utils/supabase/client.ts'

test('AuthGuard: bloquea usuarios no autenticados, cuentas ajenas y UUID fijo legado', () => {
  // 1. No autenticado
  const unauth = validateOwnerSession(null, { isSandbox: false })
  assert.equal(unauth.authorized, false)
  assert.equal(unauth.reason, 'unauthenticated')

  // 2. Cuenta autenticada distinta sin app_metadata.debt_slayer_owner
  const otherAccount = validateOwnerSession(
    {
      id: '22222222-2222-4222-8222-222222222222',
      email: 'intruso@example.com',
      app_metadata: { debt_slayer_owner: false },
    },
    { isSandbox: false },
  )
  assert.equal(otherAccount.authorized, false)
  assert.equal(otherAccount.reason, 'not_owner')

  // 3. Prohibición estricta de autorizar mediante el UUID fijo legado
  const legacyFixed = validateOwnerSession(
    {
      id: DEMO_USER_ID,
      email: 'legacy@example.com',
      app_metadata: { debt_slayer_owner: true },
    },
    { isSandbox: false },
  )
  assert.equal(legacyFixed.authorized, false)
  assert.equal(legacyFixed.reason, 'legacy_fixed_id_forbidden')

  // 4. Propietario real autenticado con claim inmutable app_metadata
  const owner = validateOwnerSession(
    {
      id: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
      email: 'propietario@example.com',
      app_metadata: { debt_slayer_owner: true },
    },
    { isSandbox: false },
  )
  assert.equal(owner.authorized, true)
  assert.equal(owner.userId, 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee')
  assert.equal(owner.reason, 'ok')
})

test('Sandbox: impide cualquier escritura hacia producción en Preview o modo aislado', () => {
  const prevEnv = process.env.NEXT_PUBLIC_VERCEL_ENV
  try {
    process.env.NEXT_PUBLIC_VERCEL_ENV = 'preview'
    assert.equal(isIsolatedPreviewMode(), true)

    assert.equal(
      canPersistFinancialChange({
        isSandbox: true,
        dbConnected: true,
        strictAuthEnabled: true,
        authenticatedOwnerId: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
      }),
      false,
    )

    assert.equal(
      canPersistFinancialChange({
        isSandbox: false,
        dbConnected: true,
        strictAuthEnabled: true,
        authenticatedOwnerId: null,
      }),
      false,
    )

    assert.equal(
      canPersistFinancialChange({
        isSandbox: false,
        dbConnected: true,
        strictAuthEnabled: true,
        authenticatedOwnerId: DEMO_USER_ID,
      }),
      false,
    )

    assert.equal(
      canPersistFinancialChange({
        isSandbox: false,
        dbConnected: true,
        strictAuthEnabled: true,
        authenticatedOwnerId: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
      }),
      true,
    )
  } finally {
    if (prevEnv === undefined) delete process.env.NEXT_PUBLIC_VERCEL_ENV
    else process.env.NEXT_PUBLIC_VERCEL_ENV = prevEnv
  }
})

test('Capa de servicio Supabase bloquea accesos cuando isIsolatedPreviewMode() está activo', () => {
  const serviceCode = fs.readFileSync(
    path.resolve(process.cwd(), 'lib/lifeRpgService.ts'),
    'utf8',
  )
  assert.ok(serviceCode.includes('isIsolatedPreviewMode()'))
  assert.ok(serviceCode.includes('getAuthorizedProductionClient()'))
  assert.equal(
    serviceCode.includes('const client = getSupabaseClient()'),
    false,
    'Todos los métodos de lifeRpgService deben pasar por getAuthorizedProductionClient()',
  )
})

test('Propuesta SQL de seguridad elimina políticas vulnerables y aplica RLS estricta con auth.uid()', () => {
  const sql = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/proposals/001_harden_rls_and_migrate_owner.sql'),
    'utf8',
  )

  const vulnerablePolicies = [
    'profiles_chicha_personal_access',
    'assets_chicha_personal_access',
    'debts_chicha_personal_access',
    'physical_stats_chicha_personal_access',
    'transactions_chicha_personal_access',
  ]
  for (const pol of vulnerablePolicies) {
    assert.ok(sql.includes(`DROP POLICY IF EXISTS ${pol}`), `Falta DROP POLICY de ${pol}`)
  }

  assert.ok(sql.includes('REVOKE ALL ON public.profiles, public.assets, public.debts, public.physical_stats, public.transactions FROM anon'))
  assert.ok(sql.includes('TO authenticated'))
  assert.ok(sql.includes('(SELECT auth.uid())'))
  assert.ok(sql.includes("'app_metadata'"))
  assert.equal(sql.includes('user_metadata'), false, 'Nunca usar user_metadata en decisiones RLS')
  assert.ok(sql.includes('WITH CHECK'), 'Las políticas UPDATE/INSERT deben incluir WITH CHECK')
  assert.ok(sql.includes('RAISE EXCEPTION'), 'Debe bloquear ejecución accidental con UUID placeholder')
  // Verificación de contención de emergencia y AuthGatePanel (sesión, logout y recuperación)
  const containmentSql = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/proposals/000_emergency_containment.sql'),
    'utf8',
  )
  for (const pol of vulnerablePolicies) {
    assert.ok(containmentSql.includes(`DROP POLICY IF EXISTS ${pol}`))
  }
  assert.ok(containmentSql.includes('REVOKE ALL ON public.profiles'))

  const serverAuthCode = fs.readFileSync(
    path.resolve(process.cwd(), 'lib/serverAuth.ts'),
    'utf8',
  )
  const logoutRouteCode = fs.readFileSync(
    path.resolve(process.cwd(), 'app/api/auth/logout/route.ts'),
    'utf8',
  )
  const recoveryRouteCode = fs.readFileSync(
    path.resolve(process.cwd(), 'app/api/auth/recovery/route.ts'),
    'utf8',
  )
  const terminalCode = fs.readFileSync(
    path.resolve(process.cwd(), 'components/SecretAccessTerminal.tsx'),
    'utf8',
  )
  assert.ok(serverAuthCode.includes('signInWithPassword'))
  assert.ok(logoutRouteCode.includes('signOut'))
  assert.ok(recoveryRouteCode.includes('resetPasswordForEmail'))
  assert.ok(!terminalCode.includes('type="email"'), 'La terminal no debe mostrar campo de correo')
})

test('Avatar CHICHA: sprites por capas existentes, escenario independiente y reduced-motion', () => {
  const rigCode = fs.readFileSync(
    path.resolve(process.cwd(), 'components/chicha/ChichaCharacterRig.tsx'),
    'utf8',
  )
  const sceneCode = fs.readFileSync(
    path.resolve(process.cwd(), 'components/chicha/BuenosAiresScene.tsx'),
    'utf8',
  )
  const stageCode = fs.readFileSync(
    path.resolve(process.cwd(), 'components/chicha/ChichaStage.tsx'),
    'utf8',
  )

  // Todos los sprites de los 6 estados + parpadeo y el escenario existen en public/
  for (const [key, relPath] of Object.entries(CHICHA_SPRITE_PATHS)) {
    const absPath = path.resolve(process.cwd(), 'public', relPath.replace(/^\//, ''))
    assert.ok(fs.existsSync(absPath), `Falta el sprite de CHICHA para "${key}": ${relPath}`)
  }
  for (const [key, relPath] of Object.entries(CHICHA_SCENE_PATHS)) {
    const absPath = path.resolve(process.cwd(), 'public', relPath.replace(/^\//, ''))
    assert.ok(fs.existsSync(absPath), `Falta el fondo de escenario "${key}": ${relPath}`)
  }

  // Sin <text> ni importes/barras incrustados en los recursos gráficos
  assert.equal(rigCode.includes('<text'), false, 'ChichaCharacterRig no debe incrustar <text>')
  assert.equal(sceneCode.includes('<text'), false, 'BuenosAiresScene no debe incrustar <text>')

  // Separación de capas y accesibilidad de movimiento
  assert.ok(rigCode.includes('isBlinking'))
  assert.ok(rigCode.includes('reducedMotion'))
  assert.ok(sceneCode.includes('reducedMotion'))
  assert.ok(stageCode.includes('useReducedMotion'))
  assert.ok(stageCode.includes('handleInteract'))

  // Cobertura total de los 6 estados y sus metadatos
  for (const state of CHICHA_ALL_STATES) {
    const meta = CHICHA_STATE_META[state]
    assert.ok(meta.label.length > 0)
    assert.ok(meta.shortLabel.length > 0)
    assert.ok(meta.caption.length > 0)
    assert.ok(meta.accentHex.startsWith('#'))
  }

  // Reacción de alerta prioritaria ante eventos negativos
  assert.equal(
    deriveChichaState({ netWorth: 9000, financialHealth: 95, recentEvent: 'warning' }),
    'worried',
  )
})

test('Auditoría financiera y rollback seguro: determinismo en fixtures y rollback sin políticas vulnerables', () => {
  const s1 = createTestFinancialSnapshot()
  const s2 = createTestFinancialSnapshot()

  // Timestamps deterministas (cero mismatch SSR/CSR)
  assert.deepEqual(
    s1.transactions.map((t) => t.created_at),
    s2.transactions.map((t) => t.created_at),
  )

  const m = computeLifeMetrics(
    s1.assets,
    s1.debts,
    s1.monthlyTransactions,
    {
      bankBalanceUsd: s1.profile.bank_balance_usd,
      cashBalanceUsd: s1.profile.cash_balance_usd,
    },
    '2026-12-01T21:40:00.000-03:00',
  )
  assert.equal(m.netWorth, m.totalLiquidity + m.totalAssets - m.totalDebt)
  assert.equal(m.availableMoney, m.totalLiquidity)

  // Rollback NUNCA debe volver a habilitar políticas vulnerables ni permisos anon
  const rollbackSql = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/proposals/001_rollback_plan.sql'),
    'utf8',
  )
  assert.equal(rollbackSql.includes('chicha_personal_access'), false)
  assert.equal(rollbackSql.toLowerCase().includes('grant all'), false)
  assert.equal(rollbackSql.toLowerCase().includes('create policy'), false)
})
