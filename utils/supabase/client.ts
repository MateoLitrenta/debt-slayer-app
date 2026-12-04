import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { validateOwnerSession } from '../../lib/authGuard.ts'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ''

export interface InMemoryAccessSession {
  userId: string
  accessToken: string
  expiresAt: number
}

type AuthSyncEvent =
  | { type: 'TOKEN_UPDATED'; session: InMemoryAccessSession }
  | { type: 'LOGGED_OUT' }

const AUTH_SYNC_CHANNEL = 'debt-slayer-auth-sync'
const ACCESS_TOKEN_REFRESH_BUFFER_SECONDS = 90

let inMemorySession: InMemoryAccessSession | null = null
let inFlightServerRefresh: Promise<InMemoryAccessSession | null> | null = null
let authBroadcastChannel: BroadcastChannel | null = null
const authSyncListeners = new Set<(event: AuthSyncEvent) => void>()

export function isSupabaseConfigured(): boolean {
  return Boolean(
    supabaseUrl &&
      supabaseAnonKey &&
      supabaseUrl.startsWith('http') &&
      !supabaseUrl.includes('tu-proyecto.supabase.co'),
  )
}

/**
 * Protege los datos reales de producción cuando la app corre en despliegues
 * Preview de Vercel o cuando se abre explícitamente en modo sandbox (?sandbox=1).
 */
export function isIsolatedPreviewMode(): boolean {
  if (process.env.NEXT_PUBLIC_VERCEL_ENV === 'preview') return true
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search)
    if (params.get('sandbox') === '1' || params.get('demo') === '1') return true
    const host = window.location.hostname
    if (host.endsWith('.vercel.app') && host !== 'debt-slayer-app.vercel.app') {
      return true
    }
  }
  return false
}

function decodeBase64UrlToUtf8(segment: string): string | null {
  try {
    const normalized = segment.replace(/-/g, '+').replace(/_/g, '/')
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=')
    if (typeof atob === 'function') {
      const binary = atob(padded)
      const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
      return new TextDecoder().decode(bytes)
    }
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(padded, 'base64').toString('utf8')
    }
    return null
  } catch {
    return null
  }
}

export function decodeJwtPayload(
  jwt: string,
): { sub?: string; exp?: number; app_metadata?: Record<string, unknown> } | null {
  if (typeof jwt !== 'string') return null
  const parts = jwt.split('.')
  if (parts.length !== 3 || !parts[1]) return null
  const raw = decodeBase64UrlToUtf8(parts[1])
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as {
      sub?: unknown
      exp?: unknown
      app_metadata?: unknown
    }
    return {
      sub: typeof parsed.sub === 'string' ? parsed.sub : undefined,
      exp: typeof parsed.exp === 'number' && Number.isFinite(parsed.exp) ? parsed.exp : undefined,
      app_metadata:
        parsed.app_metadata && typeof parsed.app_metadata === 'object'
          ? (parsed.app_metadata as Record<string, unknown>)
          : undefined,
    }
  } catch {
    return null
  }
}

function notifyLocalAuthListeners(event: AuthSyncEvent): void {
  for (const listener of authSyncListeners) {
    try {
      listener(event)
    } catch {
      // Ignorar fallo de un listener individual
    }
  }
}

function ensureBroadcastChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null
  if (!authBroadcastChannel) {
    authBroadcastChannel = new BroadcastChannel(AUTH_SYNC_CHANNEL)
    authBroadcastChannel.onmessage = (event: MessageEvent<AuthSyncEvent>) => {
      const payload = event.data
      if (!payload || typeof payload !== 'object') return
      if (payload.type === 'LOGGED_OUT') {
        inMemorySession = null
        notifyLocalAuthListeners(payload)
      } else if (payload.type === 'TOKEN_UPDATED' && payload.session?.accessToken) {
        // Revalidar siempre el JWT recibido desde otra pestaña antes de aceptarlo en memoria
        const validated = setInMemoryAccessSession(payload.session, { broadcast: false })
        if (validated.authorized && inMemorySession) {
          notifyLocalAuthListeners({ type: 'TOKEN_UPDATED', session: inMemorySession })
        }
      }
    }
  }
  return authBroadcastChannel
}

function broadcastAuthSync(event: AuthSyncEvent): void {
  const channel = ensureBroadcastChannel()
  if (channel) {
    try {
      channel.postMessage(event)
    } catch {
      // Ignorar si la pestaña está cerrando
    }
  }
}

export function subscribeAuthSync(listener: (event: AuthSyncEvent) => void): () => void {
  ensureBroadcastChannel()
  authSyncListeners.add(listener)
  return () => {
    authSyncListeners.delete(listener)
  }
}

export function getInMemoryAccessSession(): InMemoryAccessSession | null {
  return inMemorySession
}

export function isAccessSessionFresh(
  session: InMemoryAccessSession | null,
  bufferSeconds = ACCESS_TOKEN_REFRESH_BUFFER_SECONDS,
): boolean {
  if (!session || !session.accessToken) return false
  const nowSeconds = Math.floor(Date.now() / 1000)
  return session.expiresAt - nowSeconds > bufferSeconds
}

/**
 * Almacena EXCLUSIVAMENTE en memoria JS el access token de corta duración validado por servidor.
 * Jamás recibe ni persiste refreshToken (ese token reside solo en cookie HttpOnly).
 */
export function setInMemoryAccessSession(
  tokens: {
    userId: string
    accessToken: string
    expiresAt?: number
  },
  options?: { broadcast?: boolean },
): { authorized: boolean; userId: string | null } {
  const payload = decodeJwtPayload(tokens.accessToken)
  if (!payload) {
    inMemorySession = null
    return { authorized: false, userId: null }
  }

  const resolvedUserId = payload.sub ?? tokens.userId
  if (payload.sub && payload.sub !== tokens.userId) {
    inMemorySession = null
    return { authorized: false, userId: null }
  }

  const check = validateOwnerSession(
    { id: resolvedUserId, app_metadata: payload.app_metadata ?? null },
    { isSandbox: isIsolatedPreviewMode() },
  )
  if (!check.authorized || !check.userId) {
    inMemorySession = null
    return { authorized: false, userId: null }
  }

  const nowSeconds = Math.floor(Date.now() / 1000)
  const expiresAt = payload.exp ?? tokens.expiresAt ?? nowSeconds + 900

  const nextSession: InMemoryAccessSession = {
    userId: check.userId,
    accessToken: tokens.accessToken,
    expiresAt,
  }
  inMemorySession = nextSession

  if (options?.broadcast !== false) {
    broadcastAuthSync({ type: 'TOKEN_UPDATED', session: nextSession })
  }

  return { authorized: true, userId: check.userId }
}

/**
 * Limpia el token de acceso en memoria y notifica tanto a la pestaña actual como al resto
 * de las pestañas abiertas para bloquear inmediatamente cualquier vista financiera.
 */
export function clearInMemoryAccessSession(broadcast = true): void {
  const hadSession = inMemorySession !== null
  inMemorySession = null
  if (broadcast) {
    broadcastAuthSync({ type: 'LOGGED_OUT' })
    if (hadSession) {
      notifyLocalAuthListeners({ type: 'LOGGED_OUT' })
    }
  }
}

async function runSingleFlightRefresh(): Promise<InMemoryAccessSession | null> {
  if (typeof fetch !== 'function') return null

  const executeFetch = async (): Promise<InMemoryAccessSession | null> => {
    // Si otra pestaña acaba de renovar vía BroadcastChannel mientras esperábamos el lock, reutilizar
    if (isAccessSessionFresh(inMemorySession)) {
      return inMemorySession
    }

    try {
      const res = await fetch('/api/auth/session', {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
      })
      if (!res.ok) {
        clearInMemoryAccessSession(true)
        return null
      }
      const json = (await res.json().catch(() => ({}))) as {
        authenticated?: boolean
        userId?: string
        accessToken?: string
        expiresAt?: number
      }
      if (!json.authenticated || !json.userId || !json.accessToken) {
        clearInMemoryAccessSession(true)
        return null
      }
      const hydrated = setInMemoryAccessSession(
        {
          userId: json.userId,
          accessToken: json.accessToken,
          expiresAt: json.expiresAt,
        },
        { broadcast: true },
      )
      return hydrated.authorized ? inMemorySession : null
    } catch {
      return null
    }
  }

  // Coordinación multi-pestaña con Web Locks API para evitar rotaciones simultáneas del refresh token
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    return navigator.locks.request('debt-slayer-auth-refresh', async () => executeFetch())
  }
  return executeFetch()
}

export async function refreshAccessTokenFromServer(): Promise<InMemoryAccessSession | null> {
  if (inFlightServerRefresh) return inFlightServerRefresh
  inFlightServerRefresh = runSingleFlightRefresh().finally(() => {
    inFlightServerRefresh = null
  })
  return inFlightServerRefresh
}

export async function getValidInMemoryAccessToken(): Promise<string | null> {
  if (isAccessSessionFresh(inMemorySession)) {
    return inMemorySession!.accessToken
  }
  const refreshed = await refreshAccessTokenFromServer()
  return refreshed?.accessToken ?? null
}

let browserClient: SupabaseClient | null = null

export function getSupabaseClient(): SupabaseClient | null {
  if (isIsolatedPreviewMode()) return null
  if (!isSupabaseConfigured()) return null
  if (!browserClient) {
    const strictAuth = process.env.NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH === 'true'
    if (strictAuth) {
      // Modo estricto sin refreshToken en navegador:
      // PostgREST / RPC reciben el accessToken vigente desde memoria vía callback nativo `accessToken`.
      browserClient = createClient(supabaseUrl, supabaseAnonKey, {
        accessToken: async () => {
          const token = await getValidInMemoryAccessToken()
          if (!token) {
            throw new Error('AUTH_SESSION_EXPIRED')
          }
          return token
        },
      })
    } else {
      browserClient = createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
        },
      })
    }
  }
  return browserClient
}
