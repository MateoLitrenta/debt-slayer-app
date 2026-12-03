import { NextResponse } from 'next/server'
import {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  buildAuthCookieOptions,
  completeOwnerRecoveryServer,
  consumeRecoveryRateLimitPersistent,
  enforceMinimumFailureDelay,
  extractClientIp,
  isAllowedAuthOrigin,
} from '@/lib/serverAuth'

export const dynamic = 'force-dynamic'

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
}

/**
 * Completa el restablecimiento del código secreto del propietario desde el enlace
 * de recuperación enviado por Supabase Auth. Verifica el claim propietario en servidor.
 */
export async function POST(request: Request) {
  const startedAt = Date.now()

  if (!isAllowedAuthOrigin(request)) {
    return NextResponse.json({ ok: false }, { status: 403, headers: NO_STORE_HEADERS })
  }

  const clientIp = extractClientIp(request.headers)
  const limit = await consumeRecoveryRateLimitPersistent(clientIp)

  if (limit.unavailable) {
    await enforceMinimumFailureDelay(startedAt)
    return NextResponse.json(
      { ok: false, unavailable: true },
      { status: 503, headers: NO_STORE_HEADERS },
    )
  }

  if (!limit.allowed) {
    await enforceMinimumFailureDelay(startedAt)
    return NextResponse.json(
      { ok: false, rateLimited: true, retryAfterSeconds: limit.retryAfterSeconds },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          'Retry-After': String(limit.retryAfterSeconds),
        },
      },
    )
  }

  let accessToken = ''
  let refreshToken = ''
  let newCode = ''
  try {
    const body = (await request.json()) as {
      accessToken?: unknown
      refreshToken?: unknown
      newCode?: unknown
    }
    if (typeof body?.accessToken === 'string') accessToken = body.accessToken
    if (typeof body?.refreshToken === 'string') refreshToken = body.refreshToken
    // Conservar exactamente todos los caracteres incluyendo espacios
    if (typeof body?.newCode === 'string') newCode = body.newCode
  } catch {
    await enforceMinimumFailureDelay(startedAt)
    return NextResponse.json({ ok: false }, { status: 400, headers: NO_STORE_HEADERS })
  }

  const result = await completeOwnerRecoveryServer({
    accessToken,
    refreshToken,
    newCode,
  })

  if (!result.ok) {
    await enforceMinimumFailureDelay(startedAt)
    return NextResponse.json({ ok: false }, { status: result.status, headers: NO_STORE_HEADERS })
  }

  const response = NextResponse.json(
    {
      ok: true,
      message: 'Clave de acceso actualizada. Ingresá tu nueva clave en la terminal.',
    },
    { status: 200, headers: NO_STORE_HEADERS },
  )
  response.cookies.set(ACCESS_COOKIE_NAME, '', buildAuthCookieOptions(0))
  response.cookies.set(REFRESH_COOKIE_NAME, '', buildAuthCookieOptions(0))
  return response
}
