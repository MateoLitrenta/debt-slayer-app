import { NextResponse } from 'next/server'
import {
  consumeRecoveryRateLimitPersistent,
  createEphemeralServerSupabaseClient,
  enforceMinimumFailureDelay,
  extractClientIp,
  getServerSupabaseConfig,
  isAllowedAuthOrigin,
} from '@/lib/serverAuth'

export const dynamic = 'force-dynamic'

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
}

/**
 * Envía el enlace de restablecimiento exclusivamente al correo privado configurado
 * en variables de servidor (DEBT_SLAYER_OWNER_EMAIL), sin jamás revelarlo al cliente.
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

  const config = getServerSupabaseConfig()
  const client = createEphemeralServerSupabaseClient()
  if (config && client) {
    try {
      const origin = request.headers.get('origin') ?? undefined
      await client.auth.resetPasswordForEmail(config.ownerEmail, {
        redirectTo: origin ? `${origin}/?recovery=1` : undefined,
      })
    } catch {
      // Respuesta neutra para no revelar estado de configuración ni identidad
    }
  }

  await enforceMinimumFailureDelay(startedAt)
  return NextResponse.json(
    {
      ok: true,
      message:
        'Si el canal de recuperación está habilitado en el servidor, se envió un enlace privado al propietario.',
    },
    { status: 200, headers: NO_STORE_HEADERS },
  )
}
