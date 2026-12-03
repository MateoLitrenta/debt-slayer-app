import { NextResponse } from 'next/server'
import {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  authenticateTerminalCodeServer,
  buildAuthCookieOptions,
  consumeTerminalRateLimitPersistent,
  enforceMinimumFailureDelay,
  extractClientIp,
  isAllowedAuthOrigin,
  resetTerminalRateLimitPersistent,
} from '@/lib/serverAuth'

export const dynamic = 'force-dynamic'

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
}

export async function POST(request: Request) {
  const startedAt = Date.now()

  if (!isAllowedAuthOrigin(request)) {
    return NextResponse.json({ granted: false }, { status: 403, headers: NO_STORE_HEADERS })
  }

  const clientIp = extractClientIp(request.headers)

  // Reserva atómica previa a cualquier validación de credenciales (fail-closed en producción estricta)
  const rateCheck = await consumeTerminalRateLimitPersistent(clientIp)
  if (rateCheck.unavailable) {
    await enforceMinimumFailureDelay(startedAt)
    return NextResponse.json(
      { granted: false, unavailable: true },
      { status: 503, headers: NO_STORE_HEADERS },
    )
  }

  if (!rateCheck.allowed) {
    await enforceMinimumFailureDelay(startedAt)
    return NextResponse.json(
      {
        granted: false,
        rateLimited: true,
        retryAfterSeconds: rateCheck.retryAfterSeconds,
      },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          'Retry-After': String(rateCheck.retryAfterSeconds),
        },
      },
    )
  }

  let rawCode = ''
  try {
    const body = (await request.json()) as { code?: unknown }
    if (typeof body?.code === 'string') {
      // Preservar exactamente todos los caracteres incluyendo espacios
      rawCode = body.code
    }
  } catch {
    await enforceMinimumFailureDelay(startedAt)
    return NextResponse.json(
      {
        granted: false,
        rateLimited: Boolean(rateCheck.lockedNow),
        retryAfterSeconds: rateCheck.lockedNow ? rateCheck.retryAfterSeconds : undefined,
      },
      {
        status: rateCheck.lockedNow ? 429 : 400,
        headers: rateCheck.lockedNow
          ? { ...NO_STORE_HEADERS, 'Retry-After': String(rateCheck.retryAfterSeconds) }
          : NO_STORE_HEADERS,
      },
    )
  }

  if (rawCode.length === 0) {
    await enforceMinimumFailureDelay(startedAt)
    return NextResponse.json(
      {
        granted: false,
        rateLimited: Boolean(rateCheck.lockedNow),
        retryAfterSeconds: rateCheck.lockedNow ? rateCheck.retryAfterSeconds : undefined,
      },
      {
        status: rateCheck.lockedNow ? 429 : 401,
        headers: rateCheck.lockedNow
          ? { ...NO_STORE_HEADERS, 'Retry-After': String(rateCheck.retryAfterSeconds) }
          : NO_STORE_HEADERS,
      },
    )
  }

  const result = await authenticateTerminalCodeServer(rawCode)

  if (!result.granted) {
    if (result.status === 503) {
      await enforceMinimumFailureDelay(startedAt)
      return NextResponse.json(
        { granted: false, unavailable: true },
        { status: 503, headers: NO_STORE_HEADERS },
      )
    }

    await enforceMinimumFailureDelay(startedAt)
    return NextResponse.json(
      {
        granted: false,
        rateLimited: Boolean(rateCheck.lockedNow),
        retryAfterSeconds: rateCheck.lockedNow ? rateCheck.retryAfterSeconds : undefined,
      },
      {
        status: rateCheck.lockedNow ? 429 : 401,
        headers: rateCheck.lockedNow
          ? { ...NO_STORE_HEADERS, 'Retry-After': String(rateCheck.retryAfterSeconds) }
          : NO_STORE_HEADERS,
      },
    )
  }

  await resetTerminalRateLimitPersistent(clientIp)

  // NUNCA devolver refreshToken en JSON: vive exclusivamente en cookie HttpOnly
  const response = NextResponse.json(
    {
      granted: true,
      userId: result.userId,
      accessToken: result.accessToken,
      expiresAt: result.expiresAt,
    },
    { status: 200, headers: NO_STORE_HEADERS },
  )

  response.cookies.set(
    ACCESS_COOKIE_NAME,
    result.accessToken,
    buildAuthCookieOptions(Math.max(300, result.expiresIn)),
  )
  response.cookies.set(
    REFRESH_COOKIE_NAME,
    result.refreshToken,
    buildAuthCookieOptions(60 * 60 * 24 * 30),
  )

  return response
}
