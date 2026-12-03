import { createClient } from '@supabase/supabase-js'
import { validateOwnerSession } from './authGuard.ts'

export const ACCESS_COOKIE_NAME = 'ds_auth_access'
export const REFRESH_COOKIE_NAME = 'ds_auth_refresh'

export const AUTH_RATE_LIMIT_MAX_ATTEMPTS = 5
export const AUTH_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000 // 15 minutos
export const AUTH_LOCKOUT_MS = 15 * 60 * 1000 // 15 minutos de bloqueo temporal
export const RECOVERY_RATE_LIMIT_MAX_ATTEMPTS = 2
export const RECOVERY_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000

interface RateLimitBucket {
  failedAttempts: number
  windowStartedAt: number
  lockedUntil: number
}

export interface RateLimitCheckResult {
  allowed: boolean
  retryAfterSeconds: number
  remainingAttempts: number
}

const terminalAttemptsStore = new Map<string, RateLimitBucket>()
const recoveryAttemptsStore = new Map<string, RateLimitBucket>()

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
    return { allowed: true, retryAfterSeconds: 0, remainingAttempts: maxAttempts }
  }

  if (bucket.lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.lockedUntil - now) / 1000)),
      remainingAttempts: 0,
    }
  }

  if (now - bucket.windowStartedAt > windowMs) {
    store.delete(clientKey)
    return { allowed: true, retryAfterSeconds: 0, remainingAttempts: maxAttempts }
  }

  const remaining = Math.max(0, maxAttempts - bucket.failedAttempts)
  return { allowed: remaining > 0, retryAfterSeconds: 0, remainingAttempts: remaining }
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

export function getServerSupabaseConfig(): {
  url: string
  anonKey: string
  ownerEmail: string
} | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ''
  const ownerEmail = (process.env.DEBT_SLAYER_OWNER_EMAIL ?? '').trim()

  if (!url || !anonKey || !url.startsWith('http') || !ownerEmail) {
    return null
  }
  return { url, anonKey, ownerEmail }
}

export function createEphemeralServerSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ''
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

export function buildAuthCookieOptions(maxAgeSeconds: number, isProduction = process.env.NODE_ENV === 'production') {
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

  return {
    granted: true,
    userId: ownerCheck.userId,
    accessToken: data.session.access_token,
    refreshToken: data.session.refresh_token,
    expiresIn: data.session.expires_in ?? 3600,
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
      return {
        authenticated: true,
        userId: check.userId,
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
        expiresIn: data.session.expires_in ?? 3600,
        rotated: true,
      }
    }
  }

  return { authenticated: false, reason: 'unauthenticated' }
}

export async function enforceMinimumFailureDelay(startedAtMs: number, minMs = 240): Promise<void> {
  const elapsed = Date.now() - startedAtMs
  const remaining = minMs - elapsed
  if (remaining > 0) {
    await new Promise((resolve) => setTimeout(resolve, remaining))
  }
}
