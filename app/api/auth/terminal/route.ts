import { NextResponse } from 'next/server'
import {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  authenticateTerminalCodeServer,
  buildAuthCookieOptions,
  checkTerminalRateLimitPersistent,
  enforceMinimumFailureDelay,
  extractClientIp,
  recordTerminalFailurePersistent,
  resetTerminalRateLimitPersistent,
} from '@/lib/serverAuth'

export const dynamic = 'force-dynamic'

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
}

export async function POST(request: Request) {
  const startedAt = Date.now()
  const clientIp = extractClientIp(request.headers)

  const rateCheck = await checkTerminalRateLimitPersistent(clientIp)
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
    await recordTerminalFailurePersistent(clientIp)
    await enforceMinimumFailureDelay(startedAt)
    return NextResponse.json({ granted: false }, { status: 400, headers: NO_STORE_HEADERS })
  }

  if (rawCode.length === 0) {
    const afterFail = await recordTerminalFailurePersistent(clientIp)
    await enforceMinimumFailureDelay(startedAt)
    return NextResponse.json(
      {
        granted: false,
        rateLimited: !afterFail.allowed,
        retryAfterSeconds: afterFail.retryAfterSeconds || undefined,
      },
      {
        status: afterFail.allowed ? 401 : 429,
        headers: afterFail.allowed
          ? NO_STORE_HEADERS
          : { ...NO_STORE_HEADERS, 'Retry-After': String(afterFail.retryAfterSeconds) },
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

    const afterFail = await recordTerminalFailurePersistent(clientIp)
    await enforceMinimumFailureDelay(startedAt)
    return NextResponse.json(
      {
        granted: false,
        rateLimited: !afterFail.allowed,
        retryAfterSeconds: afterFail.retryAfterSeconds || undefined,
      },
      {
        status: afterFail.allowed ? 401 : 429,
        headers: afterFail.allowed
          ? NO_STORE_HEADERS
          : { ...NO_STORE_HEADERS, 'Retry-After': String(afterFail.retryAfterSeconds) },
      },
    )
  }

  await resetTerminalRateLimitPersistent(clientIp)

  const response = NextResponse.json(
    {
      granted: true,
      userId: result.userId,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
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
