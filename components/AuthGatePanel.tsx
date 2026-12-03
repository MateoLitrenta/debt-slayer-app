'use client'

import SecretAccessTerminal, {
  type TerminalSessionTokens,
} from '@/components/SecretAccessTerminal'

interface AuthGatePanelProps {
  reason: 'unauthenticated' | 'not_owner' | 'legacy_fixed_id_forbidden'
  onSignedIn: (tokens?: TerminalSessionTokens) => void
}

/**
 * Puerta de acceso privado de Debt Slayer.
 * Delega completamente en SecretAccessTerminal (terminal de ciencia ficción con
 * validación exclusiva en servidor, cookies HttpOnly y cero credenciales en cliente).
 */
export default function AuthGatePanel({ reason, onSignedIn }: AuthGatePanelProps) {
  return <SecretAccessTerminal reason={reason} onAccessGranted={onSignedIn} />
}
