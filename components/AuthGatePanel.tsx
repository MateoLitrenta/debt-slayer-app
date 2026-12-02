'use client'

import { useState } from 'react'
import { Lock, LogIn, ShieldAlert } from 'lucide-react'
import { getSupabaseClient } from '@/utils/supabase/client'

interface AuthGatePanelProps {
  reason: 'unauthenticated' | 'not_owner' | 'legacy_fixed_id_forbidden'
  onSignedIn: () => void
}

/**
 * Pantalla privada de inicio de sesión persistente (Supabase Auth).
 * Solo se muestra cuando NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH=true y no hay sesión
 * válida del propietario. Al iniciar sesión una vez, el refresh token mantiene
 * la sesión activa automáticamente en el navegador.
 */
export default function AuthGatePanel({ reason, onSignedIn }: AuthGatePanelProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [recoveryInfo, setRecoveryInfo] = useState<string | null>(null)

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setRecoveryInfo(null)
    const client = getSupabaseClient()
    if (!client) {
      setErrorMsg('Supabase no está configurado en este entorno.')
      return
    }
    setSubmitting(true)
    try {
      const { error } = await client.auth.signInWithPassword({
        email: email.trim(),
        password,
      })
      if (error) {
        setErrorMsg('Credenciales inválidas o cuenta no autorizada.')
        return
      }
      onSignedIn()
    } catch {
      setErrorMsg('No se pudo conectar con el servicio de autenticación.')
    } finally {
      setSubmitting(false)
    }
  }

  const handlePasswordRecovery = async () => {
    setErrorMsg(null)
    setRecoveryInfo(null)
    const cleanEmail = email.trim()
    if (!cleanEmail) {
      setErrorMsg('Ingresá tu correo electrónico para enviarte el enlace de recuperación.')
      return
    }
    const client = getSupabaseClient()
    if (!client) {
      setErrorMsg('Supabase no está configurado en este entorno.')
      return
    }
    setSubmitting(true)
    try {
      const redirectTo =
        typeof window !== 'undefined' ? `${window.location.origin}/` : undefined
      const { error } = await client.auth.resetPasswordForEmail(cleanEmail, { redirectTo })
      if (error) {
        setErrorMsg('No se pudo enviar el correo de recuperación en este momento.')
        return
      }
      setRecoveryInfo(
        'Si el correo pertenece al propietario, recibirás un enlace de recuperación de acceso.',
      )
    } catch {
      setErrorMsg('Error de conexión al solicitar recuperación de acceso.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleSignOut = async () => {
    const client = getSupabaseClient()
    if (!client) return
    await client.auth.signOut()
    onSignedIn()
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0f1115] px-4 py-10 text-slate-100">
      <div className="neu-panel w-full max-w-md rounded-2xl p-6 sm:p-7">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#00ff9d]/35 bg-[#00ff9d]/10 text-[#00ff9d]">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-lg font-bold text-white">Acceso privado · Debt Slayer</h1>
            <p className="font-mono-num text-[11px] text-slate-400">
              Sesión persistente exclusiva para el propietario
            </p>
          </div>
        </div>

        {reason === 'not_owner' || reason === 'legacy_fixed_id_forbidden' ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-[#ff2e55]/40 bg-[#ff2e55]/10 p-3.5 text-xs text-[#ff8aa0]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#ff2e55]" />
              <span>
                Esta cuenta no está autorizada para acceder a los datos financieros privados de Debt
                Slayer.
              </span>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full cursor-pointer rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
            >
              Cerrar sesión y cambiar de cuenta
            </button>
          </div>
        ) : (
          <form onSubmit={handleSignIn} className="space-y-4">
            <div>
              <label
                htmlFor="auth-email"
                className="font-mono-num mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
              >
                Correo electrónico
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu-correo@ejemplo.com"
                className="w-full rounded-xl border border-white/10 bg-[#0b0d12] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#00e5ff]/60"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="font-mono-num mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
              >
                Contraseña
              </label>
              <input
                id="auth-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full rounded-xl border border-white/10 bg-[#0b0d12] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#00e5ff]/60"
              />
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-[#ff2e55]/40 bg-[#ff2e55]/10 px-3 py-2 text-xs text-[#ff8aa0]">
                {errorMsg}
              </div>
            )}

            {recoveryInfo && (
              <div className="rounded-xl border border-[#00e5ff]/40 bg-[#00e5ff]/10 px-3 py-2 text-xs text-sky-200">
                {recoveryInfo}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn-neon-primary flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
            >
              <LogIn className="h-4 w-4" />
              <span>{submitting ? 'Verificando sesión...' : 'Ingresar (sesión persistente)'}</span>
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={handlePasswordRecovery}
              className="font-mono-num w-full cursor-pointer py-1 text-center text-[11px] text-slate-400 transition hover:text-[#00e5ff] disabled:opacity-50"
            >
              ¿Necesitás recuperar acceso? Enviar enlace de restablecimiento
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
