import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  buildAuthCookieOptions,
  verifyOrRefreshServerSession,
} from '@/lib/serverAuth'

export const dynamic = 'force-dynamic'

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
}

export async function GET() {
  const cookieStore = await cookies()
  const accessToken = cookieStore.get(ACCESS_COOKIE_NAME)?.value
  const refreshToken = cookieStore.get(REFRESH_COOKIE_NAME)?.value

  if (!accessToken && !refreshToken) {
    return NextResponse.json(
      { authenticated: false, reason: 'unauthenticated' },
      { status: 401, headers: NO_STORE_HEADERS },
    )
  }

  const verified = await verifyOrRefreshServerSession({ accessToken, refreshToken })

  if (!verified.authenticated) {
    const response = NextResponse.json(
      { authenticated: false, reason: verified.reason },
      { status: 401, headers: NO_STORE_HEADERS },
    )
    response.cookies.set(ACCESS_COOKIE_NAME, '', buildAuthCookieOptions(0))
    response.cookies.set(REFRESH_COOKIE_NAME, '', buildAuthCookieOptions(0))
    return response
  }

  const response = NextResponse.json(
    {
      authenticated: true,
      userId: verified.userId,
      accessToken: verified.accessToken,
      refreshToken: verified.refreshToken,
      expiresAt: verified.expiresAt,
    },
    { status: 200, headers: NO_STORE_HEADERS },
  )

  if (verified.rotated) {
    response.cookies.set(
      ACCESS_COOKIE_NAME,
      verified.accessToken,
      buildAuthCookieOptions(Math.max(300, verified.expiresIn)),
    )
    response.cookies.set(
      REFRESH_COOKIE_NAME,
      verified.refreshToken,
      buildAuthCookieOptions(60 * 60 * 24 * 30),
    )
  }

  return response
}
