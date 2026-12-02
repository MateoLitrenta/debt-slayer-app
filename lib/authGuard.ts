import { DEMO_USER_ID } from './rpgLogic.ts'

export interface MinimalAuthUser {
  id: string
  email?: string | null
  app_metadata?: Record<string, unknown> | null
}

export interface AuthValidationResult {
  authorized: boolean
  userId: string | null
  reason:
    | 'ok'
    | 'sandbox_isolated'
    | 'unauthenticated'
    | 'not_owner'
    | 'legacy_fixed_id_forbidden'
}

/**
 * Determina si el entorno exige autenticación estricta con Supabase Auth.
 * Se activa mediante NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH=true tras aprobar y aplicar
 * la migración supabase/proposals/001_harden_rls_and_migrate_owner.sql.
 */
export function isStrictSupabaseAuthEnabled(): boolean {
  return process.env.NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH === 'true'
}

/**
 * Valida una sesión de Supabase Auth para acceso privado exclusivo del propietario.
 * - Rechaza sesiones nulas / no autenticadas.
 * - Rechaza el identificador fijo legado (DEMO_USER_ID) para operaciones autenticadas.
 * - Exige el claim inmutable app_metadata.debt_slayer_owner === true (nunca user_metadata).
 */
export function validateOwnerSession(
  user: MinimalAuthUser | null | undefined,
  options: { isSandbox: boolean },
): AuthValidationResult {
  if (options.isSandbox) {
    return { authorized: false, userId: null, reason: 'sandbox_isolated' }
  }

  if (!user || !user.id) {
    return { authorized: false, userId: null, reason: 'unauthenticated' }
  }

  if (user.id === DEMO_USER_ID) {
    return { authorized: false, userId: null, reason: 'legacy_fixed_id_forbidden' }
  }

  const isOwner = user.app_metadata?.debt_slayer_owner === true
  if (!isOwner) {
    return { authorized: false, userId: null, reason: 'not_owner' }
  }

  return { authorized: true, userId: user.id, reason: 'ok' }
}

/**
 * Impide cualquier escritura hacia producción desde despliegues Preview/Sandbox
 * o cuando el modo estricto está activo sin una sesión válida del propietario.
 */
export function canPersistFinancialChange(params: {
  isSandbox: boolean
  dbConnected: boolean
  strictAuthEnabled: boolean
  authenticatedOwnerId: string | null
}): boolean {
  if (params.isSandbox) return false
  if (!params.dbConnected) return false
  if (params.strictAuthEnabled) {
    return Boolean(params.authenticatedOwnerId && params.authenticatedOwnerId !== DEMO_USER_ID)
  }
  return true
}
