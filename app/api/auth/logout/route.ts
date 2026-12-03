import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  buildAuthCookieOptions,
  createEphemeralServerSupabaseClient,
  isAllowedAuthOrigin,
} from '@/lib/serverAuth'

export const dynamic = 'force-dynamic'

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
}

export async function POST(request: Request) {
  if (!isAllowedAuthOrigin(request)) {
    return NextResponse.json({ ok: false }, { status: 403, headers: NO_STORE_HEADERS })
  }

  const cookieStore = await cookies()
  const accessToken = cookieStore.get(ACCESS_COOKIE_NAME)?.value
  const refreshToken = cookieStore.get(REFRESH_COOKIE_NAME)?.value

  if (accessToken || refreshToken) {
    const client = createEphemeralServerSupabaseClient()
    if (client) {
      try {
        if (accessToken && refreshToken) {
          await client.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          })
        } else if (refreshToken) {
          await client.auth.refreshSession({ refresh_token: refreshToken })
        }
        await client.auth.signOut({ scope: 'global' })
      } catch {
        // Aunque falle la revocación remota, siempre se limpian las cookies HttpOnly locales.
      }
    }
  }

  const response = NextResponse.json({ ok: true }, { status: 200, headers: NO_STORE_HEADERS })
  response.cookies.set(ACCESS_COOKIE_NAME, '', buildAuthCookieOptions(0))
  response.cookies.set(REFRESH_COOKIE_NAME, '', buildAuthCookieOptions(0))
  return response
}
