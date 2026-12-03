import { createHash } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { validateOwnerSession } from './authGuard.ts'

export const ACCESS_COOKIE_NAME = 'ds_auth_access'
export const REFRESH_COOKIE_NAME = 'ds_auth_refresh'

export const AUTH_RATE_LIMIT_MAX_ATTEMPTS = 5
export const AUTH_GLOBAL_MAX_ATTEMPTS = 25
export const AUTH_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000 // 15 minutos
export const AUTH_LOCKOUT_MS = 15 * 60 * 1000 // 15 minutos de bloqueo temporal
export const RECOVERY_RATE_LIMIT_MAX_ATTEMPTS = 2
export const RECOVERY_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000

const AUTH_WINDOW_SECONDS = Math.round(AUTH_RATE_LIMIT_WINDOW_MS / 1000)
const AUTH_LOCKOUT_SECONDS = Math.round(AUTH_LOCKOUT_MS / 1000)
const RECOVERY_WINDOW_SECONDS = Math.round(RECOVERY_RATE_LIMIT_WINDOW_MS / 1000)

export type RateLimitBackendKind = 'upstash_redis' | 'supabase_postgres' | 'memory_fallback'

interface RateLimitBucket {
  failedAttempts: number
  windowStartedAt: number
  lockedUntil: number
}

export interface RateLimitCheckResult {
  allowed: boolean
  retryAfterSeconds: number
  remainingAttempts: number
  backend?: RateLimitBackendKind
}

const terminalAttemptsStore = new Map<string, RateLimitBucket>()
const recoveryAttemptsStore = new Map<string, RateLimitBucket>()
let warnedMemoryFallback = false

function pruneExpiredBuckets(store: Map<string, RateLimitBucket>, now: number, windowMs: number) {
  if (store.size < 256) return
  for (const [key, bucket] of store.entries()) {
    if (bucket.lockedUntil <= now && now - bucket.windowStartedAt > windowMs) {
      store.delete(key)
    }
  }
}

export function extractClientIp(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for')
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim()
    if (first) return first.slice(0, 64)
  }
  const realIp = headers.get('x-real-ip')?.trim()
  if (realIp) return realIp.slice(0, 64)
  return 'local-client'
}

/**
 * Hashea la clave de cliente con SHA-256 para nunca almacenar IPs en texto plano.
 */
export function hashRateLimitBucket(scope: 'terminal' | 'recovery', rawIdentifier: string): string {
  const digest = createHash('sha256').update(`${scope}:${rawIdentifier}`).digest('hex').slice(0, 32)
  return `${scope}:ip:${digest}`
}

function getRuntimeSupabaseUrl(): string {
  const urlKey = 'NEXT_PUBLIC_SUPABASE_URL'
  return (process.env.SUPABASE_URL ?? process.env[urlKey] ?? '').trim()
}

function getRuntimeSupabaseAnonKey(): string {
  const anonKeyName = 'NEXT_PUBLIC_SUPABASE_ANON_KEY'
  return (process.env.SUPABASE_ANON_KEY ?? process.env[anonKeyName] ?? '').trim()
}

export function getActiveRateLimitBackend(): RateLimitBackendKind {
  const upstashUrl = (process.env.UPSTASH_REDIS_REST_URL ?? '').trim()
  const upstashToken = (process.env.UPSTASH_REDIS_REST_TOKEN ?? '').trim()
  if (upstashUrl && upstashToken) return 'upstash_redis'

  const supabaseUrl = getRuntimeSupabaseUrl()
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim()
  if (supabaseUrl.startsWith('http') && serviceRoleKey) return 'supabase_postgres'

  return 'memory_fallback'
}

// ---------------------------------------------------------------------------
// Implementación síncrona en memoria (tests unitarios y fallback de desarrollo)
// ---------------------------------------------------------------------------
export function checkAuthRateLimit(
  clientKey: string,
  options?: {
    now?: number
    maxAttempts?: number
    windowMs?: number
    store?: Map<string, RateLimitBucket>
  },
): RateLimitCheckResult {
  const now = options?.now ?? Date.now()
  const maxAttempts = options?.maxAttempts ?? AUTH_RATE_LIMIT_MAX_ATTEMPTS
  const windowMs = options?.windowMs ?? AUTH_RATE_LIMIT_WINDOW_MS
  const store = options?.store ?? terminalAttemptsStore

  const bucket = store.get(clientKey)
  if (!bucket) {
    return {
      allowed: true,
      retryAfterSeconds: 0,
      remainingAttempts: maxAttempts,
      backend: 'memory_fallback',
    }
  }

  if (bucket.lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.lockedUntil - now) / 1000)),
      remainingAttempts: 0,
      backend: 'memory_fallback',
    }
  }

  if (now - bucket.windowStartedAt > windowMs) {
    store.delete(clientKey)
    return {
      allowed: true,
      retryAfterSeconds: 0,
      remainingAttempts: maxAttempts,
      backend: 'memory_fallback',
    }
  }

  const remaining = Math.max(0, maxAttempts - bucket.failedAttempts)
  return {
    allowed: remaining > 0,
    retryAfterSeconds: 0,
    remainingAttempts: remaining,
    backend: 'memory_fallback',
  }
}

export function recordFailedAuthAttempt(
  clientKey: string,
  options?: {
    now?: number
    maxAttempts?: number
    windowMs?: number
    lockoutMs?: number
    store?: Map<string, RateLimitBucket>
  },
): RateLimitCheckResult {
  const now = options?.now ?? Date.now()
  const maxAttempts = options?.maxAttempts ?? AUTH_RATE_LIMIT_MAX_ATTEMPTS
  const windowMs = options?.windowMs ?? AUTH_RATE_LIMIT_WINDOW_MS
  const lockoutMs = options?.lockoutMs ?? AUTH_LOCKOUT_MS
  const store = options?.store ?? terminalAttemptsStore

  pruneExpiredBuckets(store, now, windowMs)

  const existing = store.get(clientKey)
  if (!existing || now - existing.windowStartedAt > windowMs) {
    const failedAttempts = 1
    const lockedUntil = failedAttempts >= maxAttempts ? now + lockoutMs : 0
    store.set(clientKey, {
      failedAttempts,
      windowStartedAt: now,
      lockedUntil,
    })
    return {
      allowed: lockedUntil === 0,
      retryAfterSeconds: lockedUntil > 0 ? Math.ceil(lockoutMs / 1000) : 0,
      remainingAttempts: Math.max(0, maxAttempts - failedAttempts),
      backend: 'memory_fallback',
    }
  }

  const failedAttempts = existing.failedAttempts + 1
  const lockedUntil = failedAttempts >= maxAttempts ? now + lockoutMs : existing.lockedUntil
  store.set(clientKey, {
    failedAttempts,
    windowStartedAt: existing.windowStartedAt,
    lockedUntil,
  })

  return {
    allowed: lockedUntil <= now,
    retryAfterSeconds: lockedUntil > now ? Math.max(1, Math.ceil((lockedUntil - now) / 1000)) : 0,
    remainingAttempts: Math.max(0, maxAttempts - failedAttempts),
    backend: 'memory_fallback',
  }
}

export function resetAuthRateLimit(
  clientKey: string,
  store: Map<string, RateLimitBucket> = terminalAttemptsStore,
): void {
  store.delete(clientKey)
}

export function checkRecoveryRateLimit(clientKey: string, now = Date.now()): RateLimitCheckResult {
  return checkAuthRateLimit(clientKey, {
    now,
    maxAttempts: RECOVERY_RATE_LIMIT_MAX_ATTEMPTS,
    windowMs: RECOVERY_RATE_LIMIT_WINDOW_MS,
    store: recoveryAttemptsStore,
  })
}

export function recordRecoveryAttempt(clientKey: string, now = Date.now()): RateLimitCheckResult {
  return recordFailedAuthAttempt(clientKey, {
    now,
    maxAttempts: RECOVERY_RATE_LIMIT_MAX_ATTEMPTS,
    windowMs: RECOVERY_RATE_LIMIT_WINDOW_MS,
    lockoutMs: RECOVERY_RATE_LIMIT_WINDOW_MS,
    store: recoveryAttemptsStore,
  })
}

// ---------------------------------------------------------------------------
// Backends persistentes multi-instancia (Vercel Serverless):
//   1) Upstash Redis REST (opcional si UPSTASH_REDIS_REST_URL/TOKEN existen)
//   2) Supabase PostgreSQL `public.auth_rate_limits` vía `SUPABASE_SERVICE_ROLE_KEY`
//   3) Fallback local en memoria (solo dev/tests o antes de configurar envs)
// ---------------------------------------------------------------------------
async function upstashPipeline(commands: Array<Array<string | number>>): Promise<unknown[] | null> {
  const url = (process.env.UPSTASH_REDIS_REST_URL ?? '').trim().replace(/\/+$/, '')
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN ?? '').trim()
  if (!url || !token) return null

  const res = await fetch(`${url}/pipeline`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(commands),
    cache: 'no-store',
  })
  if (!res.ok) return null
  const json = (await res.json()) as Array<{ result?: unknown }>
  return json.map((item) => item?.result)
}

function createServiceRoleSupabaseClient() {
  const url = getRuntimeSupabaseUrl()
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim()
  if (!url.startsWith('http') || !serviceRoleKey) return null
  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })
}

async function checkBucketPersistent(params: {
  bucketKey: string
  scope: 'terminal' | 'recovery'
  maxAttempts: number
  windowSeconds: number
  fallbackStore: Map<string, RateLimitBucket>
}): Promise<RateLimitCheckResult> {
  const backend = getActiveRateLimitBackend()

  if (backend === 'upstash_redis') {
    try {
      const lockKey = `ds:rl:lock:${params.bucketKey}`
      const cntKey = `ds:rl:cnt:${params.bucketKey}`
      const res = await upstashPipeline([
        ['TTL', lockKey],
        ['GET', cntKey],
      ])
      if (res) {
        const lockTtl = Number(res[0] ?? -2)
        if (lockTtl > 0) {
          return {
            allowed: false,
            retryAfterSeconds: lockTtl,
            remainingAttempts: 0,
            backend: 'upstash_redis',
          }
        }
        const count = Number(res[1] ?? 0) || 0
        return {
          allowed: count < params.maxAttempts,
          retryAfterSeconds: 0,
          remainingAttempts: Math.max(0, params.maxAttempts - count),
          backend: 'upstash_redis',
        }
      }
    } catch {
      // Caer a fallback si Upstash falla transitoriamente
    }
  }

  if (backend === 'supabase_postgres') {
    const admin = createServiceRoleSupabaseClient()
    if (admin) {
      const { data, error } = await admin.rpc('ds_auth_rate_limit_check', {
        p_bucket_key: params.bucketKey,
        p_max_attempts: params.maxAttempts,
        p_window_seconds: params.windowSeconds,
      })
      if (!error && data) {
        const row = data as {
          allowed?: boolean
          retry_after_seconds?: number
          remaining_attempts?: number
        }
        return {
          allowed: Boolean(row.allowed),
          retryAfterSeconds: Number(row.retry_after_seconds ?? 0) || 0,
          remainingAttempts: Number(row.remaining_attempts ?? 0) || 0,
          backend: 'supabase_postgres',
        }
      }
    }
  }

  if (
    process.env.NODE_ENV === 'production' &&
    process.env.NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH === 'true' &&
    !warnedMemoryFallback
  ) {
    warnedMemoryFallback = true
    console.warn(
      '[DebtSlayer Auth] Rate limiter ejecutándose en memoria local. Configurá SUPABASE_SERVICE_ROLE_KEY (con migración 005) o UPSTASH_REDIS_REST_URL/TOKEN para persistencia multi-instancia en Vercel.',
    )
  }

  return checkAuthRateLimit(params.bucketKey, {
    maxAttempts: params.maxAttempts,
    windowMs: params.windowSeconds * 1000,
    store: params.fallbackStore,
  })
}

async function recordFailurePersistent(params: {
  bucketKey: string
  scope: 'terminal' | 'recovery'
  maxAttempts: number
  windowSeconds: number
  lockoutSeconds: number
  fallbackStore: Map<string, RateLimitBucket>
}): Promise<RateLimitCheckResult> {
  const backend = getActiveRateLimitBackend()

  if (backend === 'upstash_redis') {
    try {
      const lockKey = `ds:rl:lock:${params.bucketKey}`
      const cntKey = `ds:rl:cnt:${params.bucketKey}`
      const res = await upstashPipeline([
        ['INCR', cntKey],
        ['EXPIRE', cntKey, params.windowSeconds],
      ])
      if (res) {
        const attempts = Number(res[0] ?? 1) || 1
        if (attempts >= params.maxAttempts) {
          await upstashPipeline([['SET', lockKey, '1', 'EX', params.lockoutSeconds]])
          return {
            allowed: false,
            retryAfterSeconds: params.lockoutSeconds,
            remainingAttempts: 0,
            backend: 'upstash_redis',
          }
        }
        return {
          allowed: true,
          retryAfterSeconds: 0,
          remainingAttempts: Math.max(0, params.maxAttempts - attempts),
          backend: 'upstash_redis',
        }
      }
    } catch {
      // Caer a fallback si Upstash falla transitoriamente
    }
  }

  if (backend === 'supabase_postgres') {
    const admin = createServiceRoleSupabaseClient()
    if (admin) {
      const { data, error } = await admin.rpc('ds_auth_rate_limit_record_failure', {
        p_bucket_key: params.bucketKey,
        p_scope: params.scope,
        p_max_attempts: params.maxAttempts,
        p_window_seconds: params.windowSeconds,
        p_lockout_seconds: params.lockoutSeconds,
      })
      if (!error && data) {
        const row = data as {
          allowed?: boolean
          retry_after_seconds?: number
          remaining_attempts?: number
        }
        return {
          allowed: Boolean(row.allowed),
          retryAfterSeconds: Number(row.retry_after_seconds ?? 0) || 0,
          remainingAttempts: Number(row.remaining_attempts ?? 0) || 0,
          backend: 'supabase_postgres',
        }
      }
    }
  }

  return recordFailedAuthAttempt(params.bucketKey, {
    maxAttempts: params.maxAttempts,
    windowMs: params.windowSeconds * 1000,
    lockoutMs: params.lockoutSeconds * 1000,
    store: params.fallbackStore,
  })
}

async function resetBucketPersistent(
  bucketKey: string,
  fallbackStore: Map<string, RateLimitBucket>,
): Promise<void> {
  const backend = getActiveRateLimitBackend()

  if (backend === 'upstash_redis') {
    await upstashPipeline([
      ['DEL', `ds:rl:lock:${bucketKey}`],
      ['DEL', `ds:rl:cnt:${bucketKey}`],
    ]).catch(() => {})
  } else if (backend === 'supabase_postgres') {
    const admin = createServiceRoleSupabaseClient()
    if (admin) {
      await admin.rpc('ds_auth_rate_limit_reset', { p_bucket_key: bucketKey }).then(
        () => {},
        () => {},
      )
    }
  }

  resetAuthRateLimit(bucketKey, fallbackStore)
}

export async function checkTerminalRateLimitPersistent(clientIp: string): Promise<RateLimitCheckResult> {
  const ipBucket = hashRateLimitBucket('terminal', clientIp)
  const [ipRes, globalRes] = await Promise.all([
    checkBucketPersistent({
      bucketKey: ipBucket,
      scope: 'terminal',
      maxAttempts: AUTH_RATE_LIMIT_MAX_ATTEMPTS,
      windowSeconds: AUTH_WINDOW_SECONDS,
      fallbackStore: terminalAttemptsStore,
    }),
    checkBucketPersistent({
      bucketKey: 'terminal:global',
      scope: 'terminal',
      maxAttempts: AUTH_GLOBAL_MAX_ATTEMPTS,
      windowSeconds: AUTH_WINDOW_SECONDS,
      fallbackStore: terminalAttemptsStore,
    }),
  ])

  if (!ipRes.allowed) return ipRes
  if (!globalRes.allowed) return globalRes
  return ipRes
}

export async function recordTerminalFailurePersistent(clientIp: string): Promise<RateLimitCheckResult> {
  const ipBucket = hashRateLimitBucket('terminal', clientIp)
  const [ipRes, globalRes] = await Promise.all([
    recordFailurePersistent({
      bucketKey: ipBucket,
      scope: 'terminal',
      maxAttempts: AUTH_RATE_LIMIT_MAX_ATTEMPTS,
      windowSeconds: AUTH_WINDOW_SECONDS,
      lockoutSeconds: AUTH_LOCKOUT_SECONDS,
      fallbackStore: terminalAttemptsStore,
    }),
    recordFailurePersistent({
      bucketKey: 'terminal:global',
      scope: 'terminal',
      maxAttempts: AUTH_GLOBAL_MAX_ATTEMPTS,
      windowSeconds: AUTH_WINDOW_SECONDS,
      lockoutSeconds: AUTH_LOCKOUT_SECONDS,
      fallbackStore: terminalAttemptsStore,
    }),
  ])

  if (!ipRes.allowed) return ipRes
  if (!globalRes.allowed) return globalRes
  return ipRes
}

export async function resetTerminalRateLimitPersistent(clientIp: string): Promise<void> {
  const ipBucket = hashRateLimitBucket('terminal', clientIp)
  await resetBucketPersistent(ipBucket, terminalAttemptsStore)
}

export async function checkRecoveryRateLimitPersistent(clientIp: string): Promise<RateLimitCheckResult> {
  const ipBucket = hashRateLimitBucket('recovery', clientIp)
  return checkBucketPersistent({
    bucketKey: ipBucket,
    scope: 'recovery',
    maxAttempts: RECOVERY_RATE_LIMIT_MAX_ATTEMPTS,
    windowSeconds: RECOVERY_WINDOW_SECONDS,
    fallbackStore: recoveryAttemptsStore,
  })
}

export async function recordRecoveryAttemptPersistent(clientIp: string): Promise<RateLimitCheckResult> {
  const ipBucket = hashRateLimitBucket('recovery', clientIp)
  return recordFailurePersistent({
    bucketKey: ipBucket,
    scope: 'recovery',
    maxAttempts: RECOVERY_RATE_LIMIT_MAX_ATTEMPTS,
    windowSeconds: RECOVERY_WINDOW_SECONDS,
    lockoutSeconds: RECOVERY_WINDOW_SECONDS,
    fallbackStore: recoveryAttemptsStore,
  })
}

// ---------------------------------------------------------------------------
// Configuración Supabase Auth del lado servidor
// ---------------------------------------------------------------------------
export function getServerSupabaseConfig(): {
  url: string
  anonKey: string
  ownerEmail: string
} | null {
  const url = getRuntimeSupabaseUrl()
  const anonKey = getRuntimeSupabaseAnonKey()
  const ownerEmail = (process.env.DEBT_SLAYER_OWNER_EMAIL ?? '').trim()

  if (!url || !anonKey || !url.startsWith('http') || !ownerEmail) {
    return null
  }
  return { url, anonKey, ownerEmail }
}

export function createEphemeralServerSupabaseClient() {
  const url = getRuntimeSupabaseUrl()
  const anonKey = getRuntimeSupabaseAnonKey()
  if (!url || !anonKey || !url.startsWith('http')) {
    return null
  }
  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })
}

export function buildAuthCookieOptions(
  maxAgeSeconds: number,
  isProduction = process.env.NODE_ENV === 'production',
) {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: maxAgeSeconds,
  }
}

/**
 * Autentica un código secreto ingresado por la terminal contra Supabase Auth del lado servidor.
 * Conserva exactamente cada carácter ingresado (incluyendo espacios internos o en los bordes).
 * Jamás expone correos, motivos específicos ni pistas de formato.
 */
export async function authenticateTerminalCodeServer(rawCode: string): Promise<
  | {
      granted: true
      userId: string
      accessToken: string
      refreshToken: string
      expiresIn: number
      expiresAt: number
    }
  | {
      granted: false
      status: 401 | 503
    }
> {
  if (typeof rawCode !== 'string' || rawCode.length === 0 || rawCode.length > 512) {
    return { granted: false, status: 401 }
  }

  const config = getServerSupabaseConfig()
  if (!config) {
    return { granted: false, status: 503 }
  }

  const client = createClient(config.url, config.anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })

  const { data, error } = await client.auth.signInWithPassword({
    email: config.ownerEmail,
    password: rawCode,
  })

  if (error || !data.session || !data.user) {
    return { granted: false, status: 401 }
  }

  const ownerCheck = validateOwnerSession(data.user, { isSandbox: false })
  if (!ownerCheck.authorized || !ownerCheck.userId) {
    await client.auth.signOut().catch(() => {})
    return { granted: false, status: 401 }
  }

  const expiresIn = data.session.expires_in ?? 3600
  const expiresAt = data.session.expires_at ?? Math.floor(Date.now() / 1000) + expiresIn

  return {
    granted: true,
    userId: ownerCheck.userId,
    accessToken: data.session.access_token,
    refreshToken: data.session.refresh_token,
    expiresIn,
    expiresAt,
  }
}

/**
 * Verifica y, si expiró el JWT de acceso, rota la sesión usando la cookie HttpOnly de refresh.
 */
export async function verifyOrRefreshServerSession(params: {
  accessToken?: string
  refreshToken?: string
}): Promise<
  | {
      authenticated: true
      userId: string
      accessToken: string
      refreshToken: string
      expiresIn: number
      expiresAt: number
      rotated: boolean
    }
  | {
      authenticated: false
      reason: 'unauthenticated' | 'not_owner' | 'legacy_fixed_id_forbidden'
    }
> {
  const client = createEphemeralServerSupabaseClient()
  if (!client) {
    return { authenticated: false, reason: 'unauthenticated' }
  }

  if (params.accessToken) {
    const { data, error } = await client.auth.getUser(params.accessToken)
    if (!error && data.user) {
      const check = validateOwnerSession(data.user, { isSandbox: false })
      if (!check.authorized || !check.userId) {
        return {
          authenticated: false,
          reason:
            check.reason === 'not_owner' || check.reason === 'legacy_fixed_id_forbidden'
              ? check.reason
              : 'unauthenticated',
        }
      }
      if (params.refreshToken) {
        return {
          authenticated: true,
          userId: check.userId,
          accessToken: params.accessToken,
          refreshToken: params.refreshToken,
          expiresIn: 3600,
          expiresAt: Math.floor(Date.now() / 1000) + 3000,
          rotated: false,
        }
      }
    }
  }

  if (params.refreshToken) {
    const { data, error } = await client.auth.refreshSession({
      refresh_token: params.refreshToken,
    })
    if (!error && data.session && data.user) {
      const check = validateOwnerSession(data.user, { isSandbox: false })
      if (!check.authorized || !check.userId) {
        return {
          authenticated: false,
          reason:
            check.reason === 'not_owner' || check.reason === 'legacy_fixed_id_forbidden'
              ? check.reason
              : 'unauthenticated',
        }
      }
      const expiresIn = data.session.expires_in ?? 3600
      const expiresAt = data.session.expires_at ?? Math.floor(Date.now() / 1000) + expiresIn
      return {
        authenticated: true,
        userId: check.userId,
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
        expiresIn,
        expiresAt,
        rotated: true,
      }
    }
  }

  return { authenticated: false, reason: 'unauthenticated' }
}

/**
 * Completa el restablecimiento del código de acceso del propietario usando el token
 * de recuperación emitido por Supabase Auth (solo válido si la cuenta posee el claim propietario).
 */
export async function completeOwnerRecoveryServer(params: {
  accessToken: string
  refreshToken: string
  newCode: string
}): Promise<{ ok: true } | { ok: false; status: 400 | 401 | 503 }> {
  if (
    typeof params.newCode !== 'string' ||
    params.newCode.length < 6 ||
    params.newCode.length > 512 ||
    !params.accessToken ||
    !params.refreshToken
  ) {
    return { ok: false, status: 400 }
  }

  const client = createEphemeralServerSupabaseClient()
  if (!client) {
    return { ok: false, status: 503 }
  }

  const { data: sessionData, error: setErr } = await client.auth.setSession({
    access_token: params.accessToken,
    refresh_token: params.refreshToken,
  })
  if (setErr || !sessionData.user) {
    return { ok: false, status: 401 }
  }

  const ownerCheck = validateOwnerSession(sessionData.user, { isSandbox: false })
  if (!ownerCheck.authorized) {
    await client.auth.signOut().catch(() => {})
    return { ok: false, status: 401 }
  }

  const { error: updateErr } = await client.auth.updateUser({
    password: params.newCode,
  })
  if (updateErr) {
    return { ok: false, status: 400 }
  }

  await client.auth.signOut({ scope: 'global' }).catch(() => {})
  return { ok: true }
}

export async function enforceMinimumFailureDelay(startedAtMs: number, minMs = 240): Promise<void> {
  const elapsed = Date.now() - startedAtMs
  const remaining = minMs - elapsed
  if (remaining > 0) {
    await new Promise((resolve) => setTimeout(resolve, remaining))
  }
}
