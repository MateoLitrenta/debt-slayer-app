'use client'

import { useState } from 'react'
import { KeyRound, X } from 'lucide-react'
import { getSupabaseClient } from '@/utils/supabase/client'

interface AuthModalProps {
  open: boolean
  onClose: () => void
  onAuthenticated: () => void
}

export default function AuthModal({ open, onClose, onAuthenticated }: AuthModalProps) {
  const [tab, setTab] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  if (!open) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const client = getSupabaseClient()
    if (!client) {
      setError('Configurá NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY primero.')
      return
    }
    setError(null)
    setInfo(null)
    setLoading(true)

    try {
      if (tab === 'login') {
        const { error: signInErr } = await client.auth.signInWithPassword({ email, password })
        if (signInErr) throw signInErr
        onAuthenticated()
        onClose()
      } else {
        const { error: signUpErr } = await client.auth.signUp({ email, password })
        if (signUpErr) throw signUpErr
        setInfo('Cuenta creada. Si tenés confirmación por email activa, revisá tu casilla.')
        onAuthenticated()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al autenticar con Supabase')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="neu-panel relative w-full max-w-md rounded-2xl border border-white/10 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#00ff9d]/40 bg-[#00ff9d]/10 text-[#00ff9d]">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <div className="font-mono-num text-[10px] font-semibold uppercase tracking-widest text-[#00ff9d]">
                SUPABASE AUTH // RLS SYNC
              </div>
              <h3 className="font-display text-lg font-bold text-white">
                {tab === 'login' ? 'Iniciar Sesión' : 'Crear Cuenta'}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-white/[0.06] bg-[#12151b] p-1.5 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-[#0c0e13] p-1 ring-1 ring-white/[0.06]">
          <button
            type="button"
            onClick={() => setTab('login')}
            className={`font-mono-num cursor-pointer rounded-lg py-1.5 text-xs font-semibold transition ${
              tab === 'login' ? 'bg-[#00ff9d]/15 text-[#00ff9d]' : 'text-slate-400'
            }`}
          >
            Ingresar
          </button>
          <button
            type="button"
            onClick={() => setTab('signup')}
            className={`font-mono-num cursor-pointer rounded-lg py-1.5 text-xs font-semibold transition ${
              tab === 'signup' ? 'bg-[#00e5ff]/15 text-[#00e5ff]' : 'text-slate-400'
            }`}
          >
            Registrarme
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label className="font-mono-num mb-1 block text-[11px] uppercase text-slate-400">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="chicha@ejemplo.com"
              className="w-full rounded-xl border border-white/10 bg-[#0c0e13] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#00ff9d]/60"
            />
          </div>
          <div>
            <label className="font-mono-num mb-1 block text-[11px] uppercase text-slate-400">
              Contraseña
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-white/10 bg-[#0c0e13] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#00ff9d]/60"
            />
          </div>

          {error && (
            <p className="font-mono-num rounded-lg border border-[#ff2e55]/40 bg-[#ff2e55]/10 px-3 py-2 text-xs text-[#ff6b85]">
              {error}
            </p>
          )}
          {info && (
            <p className="font-mono-num rounded-lg border border-[#00ff9d]/40 bg-[#00ff9d]/10 px-3 py-2 text-xs text-[#00ff9d]">
              {info}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-neon-attack w-full cursor-pointer rounded-xl py-2.5 text-sm font-semibold disabled:opacity-50"
          >
            {loading ? 'Conectando...' : tab === 'login' ? 'Conectar a Supabase' : 'Crear cuenta'}
          </button>
        </form>
      </div>
    </div>
  )
}
