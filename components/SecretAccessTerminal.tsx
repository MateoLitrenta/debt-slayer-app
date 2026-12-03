'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  CornerDownLeft,
  FlaskConical,
  KeyRound,
  Lock,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Unlock,
} from 'lucide-react'

export type TerminalAuthStatus = 'idle' | 'verifying' | 'granted' | 'denied' | 'locked'

export interface TerminalSessionTokens {
  userId: string
  accessToken: string
  refreshToken: string
}

interface SecretAccessTerminalProps {
  reason?: 'unauthenticated' | 'not_owner' | 'legacy_fixed_id_forbidden'
  previewMode?: boolean
  onAccessGranted: (tokens?: TerminalSessionTokens) => void
  onExitPreview?: () => void
}

const AMBIENT_PARTICLES = [
  { id: 'p1', left: '8%', top: '18%', size: 2, delay: 0, duration: 7.4, tint: 'cyan' },
  { id: 'p2', left: '19%', top: '74%', size: 3, delay: 1.2, duration: 8.6, tint: 'blue' },
  { id: 'p3', left: '31%', top: '28%', size: 2, delay: 0.6, duration: 9.2, tint: 'magenta' },
  { id: 'p4', left: '47%', top: '86%', size: 2, delay: 2.1, duration: 7.9, tint: 'cyan' },
  { id: 'p5', left: '63%', top: '16%', size: 3, delay: 0.9, duration: 8.4, tint: 'blue' },
  { id: 'p6', left: '74%', top: '69%', size: 2, delay: 1.7, duration: 9.5, tint: 'cyan' },
  { id: 'p7', left: '86%', top: '34%', size: 2, delay: 0.3, duration: 7.8, tint: 'magenta' },
  { id: 'p8', left: '92%', top: '80%', size: 3, delay: 2.4, duration: 8.9, tint: 'cyan' },
] as const

export default function SecretAccessTerminal({
  reason = 'unauthenticated',
  previewMode = false,
  onAccessGranted,
  onExitPreview,
}: SecretAccessTerminalProps) {
  const prefersReducedMotion = useReducedMotion()
  const inputRef = useRef<HTMLInputElement | null>(null)
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const transitionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [code, setCode] = useState('')
  const [status, setStatus] = useState<TerminalAuthStatus>('idle')
  const [statusNote, setStatusNote] = useState<string | null>(null)
  const [glitchNonce, setGlitchNonce] = useState(0)
  const [exiting, setExiting] = useState(false)
  const [recoverySending, setRecoverySending] = useState(false)
  const [recoveryNotice, setRecoveryNotice] = useState<string | null>(null)
  const [recoveryTokens, setRecoveryTokens] = useState<{
    accessToken: string
    refreshToken: string
  } | null>(null)
  const [newCode, setNewCode] = useState('')
  const [confirmNewCode, setConfirmNewCode] = useState('')
  const [recoverySaving, setRecoverySaving] = useState(false)
  const [focused, setFocused] = useState(true)

  const clearTimers = useCallback(() => {
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current)
      resetTimerRef.current = null
    }
    if (transitionTimerRef.current) {
      clearTimeout(transitionTimerRef.current)
      transitionTimerRef.current = null
    }
  }, [])

  const focusInput = useCallback(() => {
    requestAnimationFrame(() => {
      inputRef.current?.focus()
    })
  }, [])

  useEffect(() => {
    if (!previewMode && typeof window !== 'undefined' && window.location.hash) {
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
      const type = hashParams.get('type')
      const accessToken = hashParams.get('access_token')
      const refreshToken = hashParams.get('refresh_token')
      if (type === 'recovery' && accessToken && refreshToken) {
        setRecoveryTokens({ accessToken, refreshToken })
        setRecoveryNotice('Enlace de recuperación verificado. Definí tu nueva clave privada.')
        // Limpiar inmediatamente los tokens sensibles del historial del navegador
        window.history.replaceState(null, '', window.location.pathname)
      }
    }
    focusInput()
    return () => clearTimers()
  }, [focusInput, clearTimers, previewMode])

  const triggerDenied = useCallback(
    (note: string | null = null, locked = false) => {
      clearTimers()
      setCode('')
      setStatus(locked ? 'locked' : 'denied')
      setStatusNote(note)
      setGlitchNonce((n) => n + 1)
      focusInput()

      if (!locked) {
        resetTimerRef.current = setTimeout(() => {
          setStatus('idle')
          setStatusNote(null)
        }, 2100)
      }
    },
    [clearTimers, focusInput],
  )

  const triggerGranted = useCallback(
    (tokens?: TerminalSessionTokens) => {
      clearTimers()
      setCode('')
      setStatus('granted')
      setStatusNote(null)

      const unlockDurationMs = prefersReducedMotion ? 160 : 880
      const exitFadeMs = prefersReducedMotion ? 80 : 280

      transitionTimerRef.current = setTimeout(() => {
        setExiting(true)
        transitionTimerRef.current = setTimeout(() => {
          onAccessGranted(tokens)
        }, exitFadeMs)
      }, unlockDurationMs)
    },
    [clearTimers, onAccessGranted, prefersReducedMotion],
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (status === 'verifying' || status === 'granted' || exiting) return

    // Jamás aplicar .trim(): conservar exactamente espacios, letras, números y símbolos
    const submittedCode = code

    if (previewMode) {
      // Modo simulación visual en Preview: sin ningún código por defecto embebido.
      // Cualquier envío manual por teclado muestra el flujo real de rechazo.
      triggerDenied(null, false)
      return
    }

    setStatus('verifying')
    setStatusNote(null)

    try {
      const res = await fetch('/api/auth/terminal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        cache: 'no-store',
        body: JSON.stringify({ code: submittedCode }),
      })

      const payload = (await res.json().catch(() => ({}))) as {
        granted?: boolean
        rateLimited?: boolean
        unavailable?: boolean
        userId?: string
        accessToken?: string
        refreshToken?: string
      }

      if (res.ok && payload.granted && payload.userId && payload.accessToken && payload.refreshToken) {
        triggerGranted({
          userId: payload.userId,
          accessToken: payload.accessToken,
          refreshToken: payload.refreshToken,
        })
        return
      }

      if (res.status === 429 || payload.rateLimited) {
        triggerDenied('BLOQUEO TEMPORAL ACTIVO · REINTENTÁ MÁS TARDE', true)
        return
      }

      if (res.status === 503 || payload.unavailable) {
        triggerDenied('AUTENTICACIÓN DE SERVIDOR NO CONFIGURADA', false)
        return
      }

      triggerDenied(null, false)
    } catch {
      triggerDenied('ENLACE INTERRUMPIDO · REINTENTÁ', false)
    }
  }

  const handleRecovery = async () => {
    if (recoverySending || status === 'granted') return
    if (previewMode) {
      setRecoveryNotice(
        'Simulación Preview: en producción el servidor envía un enlace privado sin exponer tu correo.',
      )
      return
    }
    setRecoverySending(true)
    setRecoveryNotice(null)
    try {
      const res = await fetch('/api/auth/recovery', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
      })
      if (res.status === 429) {
        setRecoveryNotice('Protocolo en espera temporal. Intentá nuevamente en unos minutos.')
        return
      }
      setRecoveryNotice(
        'Si el canal de recuperación está habilitado en el servidor, se envió un enlace privado al propietario.',
      )
    } catch {
      setRecoveryNotice('No se pudo contactar al servicio de recuperación en este momento.')
    } finally {
      setRecoverySending(false)
    }
  }

  const handleCompleteRecovery = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!recoveryTokens || recoverySaving) return
    if (newCode.length < 6) {
      setRecoveryNotice('La nueva clave debe tener al menos 6 caracteres.')
      return
    }
    if (newCode !== confirmNewCode) {
      setRecoveryNotice('Las claves ingresadas no coinciden.')
      return
    }
    setRecoverySaving(true)
    setRecoveryNotice(null)
    try {
      const res = await fetch('/api/auth/recovery/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        cache: 'no-store',
        body: JSON.stringify({
          accessToken: recoveryTokens.accessToken,
          refreshToken: recoveryTokens.refreshToken,
          newCode,
        }),
      })
      if (!res.ok) {
        setRecoveryNotice('El enlace expiró o no corresponde a la cuenta propietaria.')
        return
      }
      setRecoveryTokens(null)
      setNewCode('')
      setConfirmNewCode('')
      setRecoveryNotice('Clave de acceso actualizada. Ingresá tu nueva clave para desbloquear.')
      focusInput()
    } catch {
      setRecoveryNotice('Error de conexión al actualizar la clave.')
    } finally {
      setRecoverySaving(false)
    }
  }

  const isGranted = status === 'granted'
  const isDenied = status === 'denied' || status === 'locked'
  const isVerifying = status === 'verifying'

  const accentBorder = isGranted
    ? 'border-[#00ff9d]/70 shadow-[0_0_55px_rgba(0,255,157,0.22),inset_0_0_32px_rgba(0,255,157,0.08)]'
    : isDenied
      ? 'border-[#ff2e55]/75 shadow-[0_0_55px_rgba(255,46,85,0.28),inset_0_0_30px_rgba(255,46,85,0.09)]'
      : 'border-[#00e5ff]/35 shadow-[0_0_50px_rgba(0,229,255,0.12),inset_0_0_30px_rgba(0,229,255,0.04)]'

  const cornerColor = isGranted
    ? 'border-[#00ff9d]'
    : isDenied
      ? 'border-[#ff2e55]'
      : 'border-[#00e5ff]'

  const badgeText = isGranted
    ? 'ACCESO CONCEDIDO'
    : isDenied
      ? 'ACCESO DENEGADO'
      : isVerifying
        ? 'VERIFICANDO...'
        : 'ACCESO RESTRINGIDO'

  const badgeStyle = isGranted
    ? 'border-[#00ff9d]/60 bg-[#00ff9d]/15 text-[#00ff9d]'
    : isDenied
      ? 'border-[#ff2e55]/65 bg-[#ff2e55]/15 text-[#ff6b85]'
      : 'border-[#00e5ff]/40 bg-[#00e5ff]/10 text-[#00e5ff]'

  return (
    <motion.div
      data-testid="secret-access-terminal"
      data-terminal-status={status}
      initial={prefersReducedMotion ? false : { opacity: 0 }}
      animate={{
        opacity: exiting ? 0 : 1,
        scale: exiting && !prefersReducedMotion ? 1.03 : 1,
      }}
      transition={{ duration: prefersReducedMotion ? 0.08 : 0.3, ease: [0.22, 1, 0.36, 1] }}
      onClick={() => focusInput()}
      className="fixed inset-0 z-50 flex min-h-screen w-full flex-col justify-between overflow-x-hidden overflow-y-auto bg-[#05070c] text-slate-100 selection:bg-[#00e5ff]/25 selection:text-white"
    >
      {/* Fondo atmosférico nocturno Buenos Aires + neones reactivos */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-[0.11] mix-blend-screen blur-[1px]"
          style={{ backgroundImage: "url('/sprites/chicha/bg-buenos-aires.webp')" }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#04060b]/95 via-[#070b14]/88 to-[#04060a]/98" />

        {/* Iluminación ambiental dinámica según estado */}
        <motion.div
          animate={{
            opacity: isGranted ? 0.42 : isDenied ? 0.45 : 0.28,
            background: isGranted
              ? 'radial-gradient(circle at 50% 45%, rgba(0,255,157,0.34), rgba(0,229,255,0.12) 38%, transparent 72%)'
              : isDenied
                ? 'radial-gradient(circle at 50% 45%, rgba(255,46,85,0.36), rgba(168,85,247,0.12) 40%, transparent 72%)'
                : 'radial-gradient(circle at 50% 42%, rgba(0,229,255,0.22), rgba(59,130,246,0.14) 36%, rgba(255,46,85,0.08) 58%, transparent 76%)',
          }}
          transition={{ duration: prefersReducedMotion ? 0.05 : 0.35 }}
          className="absolute inset-0"
        />

        {/* Grilla técnica fina */}
        <div
          className="absolute inset-0 opacity-[0.22]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(0, 229, 255, 0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(0, 229, 255, 0.05) 1px, transparent 1px)',
            backgroundSize: '42px 42px',
          }}
        />

        {/* Scanlines sutiles */}
        <div
          className="absolute inset-0 opacity-45"
          style={{
            backgroundImage:
              'repeating-linear-gradient(to bottom, rgba(255,255,255,0.02) 0px, rgba(255,255,255,0.02) 1px, transparent 1px, transparent 3px)',
          }}
        />

        {/* Haz de barrido vertical lento */}
        {!prefersReducedMotion && (
          <div
            className="terminal-scan-beam absolute inset-x-0 top-0 h-28"
            style={{
              background: isGranted
                ? 'linear-gradient(to bottom, transparent, rgba(0,255,157,0.14), transparent)'
                : isDenied
                  ? 'linear-gradient(to bottom, transparent, rgba(255,46,85,0.16), transparent)'
                  : 'linear-gradient(to bottom, transparent, rgba(0,229,255,0.09), transparent)',
            }}
          />
        )}

        {/* Partículas ambientales sutiles */}
        {AMBIENT_PARTICLES.map((p) => {
          const color =
            isGranted
              ? 'bg-[#00ff9d]/70 shadow-[0_0_8px_#00ff9d]'
              : isDenied
                ? 'bg-[#ff2e55]/75 shadow-[0_0_8px_#ff2e55]'
                : p.tint === 'magenta'
                  ? 'bg-[#ff2e55]/60 shadow-[0_0_8px_rgba(255,46,85,0.7)]'
                  : p.tint === 'blue'
                    ? 'bg-sky-400/60 shadow-[0_0_8px_rgba(56,189,248,0.7)]'
                    : 'bg-[#00e5ff]/70 shadow-[0_0_8px_rgba(0,229,255,0.75)]'
          return (
            <motion.span
              key={p.id}
              className={`absolute rounded-full ${color}`}
              style={{ left: p.left, top: p.top, width: p.size, height: p.size }}
              animate={
                prefersReducedMotion
                  ? undefined
                  : {
                      y: [0, -14, 4, 0],
                      opacity: [0.25, 0.78, 0.35, 0.25],
                    }
              }
              transition={
                prefersReducedMotion
                  ? undefined
                  : {
                      duration: p.duration,
                      delay: p.delay,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }
              }
            />
          )
        })}
      </div>

      {/* Barra superior de telemetría del OS privado */}
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] bg-[#060911]/75 px-4 py-3 backdrop-blur-md sm:px-6">
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              isGranted
                ? 'bg-[#00ff9d] shadow-[0_0_10px_#00ff9d]'
                : isDenied
                  ? 'bg-[#ff2e55] shadow-[0_0_10px_#ff2e55]'
                  : 'bg-[#00e5ff] shadow-[0_0_10px_#00e5ff]'
            }`}
          />
          <span className="font-mono-num text-[11px] font-semibold tracking-[0.22em] text-slate-200">
            DEBT SLAYER // OS PRIVADO
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono-num text-[10px] tracking-[0.16em] text-slate-400">
          <span className="hidden items-center gap-1.5 sm:inline-flex">
            <Radio className="h-3 w-3 text-[#00e5ff]" />
            NODO BUE-AR-01
          </span>
          <span className="hidden text-slate-600 sm:inline">|</span>
          <span className="rounded border border-white/10 bg-white/[0.03] px-2 py-0.5 text-slate-300">
            CIFRADO ACTIVO
          </span>
        </div>
      </header>

      {/* Núcleo central de la terminal */}
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-3 py-8 sm:px-6">
        <motion.section
          key={`frame-${glitchNonce}`}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: prefersReducedMotion ? 0.08 : 0.4, ease: [0.22, 1, 0.36, 1] }}
          className={`relative w-full max-w-xl rounded-2xl border bg-[#080c14]/90 p-5 backdrop-blur-xl transition-colors duration-300 sm:p-8 ${accentBorder} ${
            isDenied && !prefersReducedMotion ? 'animate-terminal-glitch' : ''
          }`}
        >
          {/* Esquinas técnicas HUD */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 border-l-2 border-t-2 transition-colors duration-300 ${cornerColor}`}
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute right-2.5 top-2.5 h-3.5 w-3.5 border-r-2 border-t-2 transition-colors duration-300 ${cornerColor}`}
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-2.5 left-2.5 h-3.5 w-3.5 border-b-2 border-l-2 transition-colors duration-300 ${cornerColor}`}
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-2.5 right-2.5 h-3.5 w-3.5 border-b-2 border-r-2 transition-colors duration-300 ${cornerColor}`}
          />

          {/* Encabezado de terminal */}
          <div className="mb-6 flex flex-col gap-4 border-b border-white/[0.07] pb-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors duration-300 ${
                    isGranted
                      ? 'border-[#00ff9d]/60 bg-[#00ff9d]/15 text-[#00ff9d]'
                      : isDenied
                        ? 'border-[#ff2e55]/60 bg-[#ff2e55]/15 text-[#ff2e55]'
                        : 'border-[#00e5ff]/40 bg-[#00e5ff]/10 text-[#00e5ff]'
                  }`}
                >
                  {isGranted ? (
                    <Unlock className="h-5 w-5" />
                  ) : isDenied ? (
                    <ShieldAlert className="h-5 w-5" />
                  ) : (
                    <Lock className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <h1 className="font-display text-xl font-bold tracking-[0.14em] text-white sm:text-2xl">
                    DEBT SLAYER
                  </h1>
                  <p className="font-mono-num text-[10px] tracking-[0.2em] text-slate-400">
                    TERMINAL PRIVADA · CHICHA CORE
                  </p>
                </div>
              </div>

              <span
                data-testid="terminal-status-badge"
                className={`font-mono-num inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[10px] font-bold tracking-[0.18em] transition-colors duration-300 ${badgeStyle}`}
              >
                {isGranted ? (
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                ) : isDenied ? (
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <Terminal className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>{badgeText}</span>
              </span>
            </div>

            <div className="font-mono-num space-y-1 text-[11px] text-slate-400">
              <p className="flex items-center gap-2">
                <span className="text-[#00e5ff]">[SYS]</span>
                <span>ENTORNO FINANCIERO PROTEGIDO · BUENOS AIRES // ARG</span>
              </p>
              <p className="flex items-center gap-2">
                <span className="text-sky-400">[AUTH]</span>
                <span>
                  {reason === 'not_owner' || reason === 'legacy_fixed_id_forbidden'
                    ? 'IDENTIDAD NO AUTORIZADA · REQUERIDA CREDENCIAL DEL PROPIETARIO'
                    : 'INGRESÁ TU CLAVE DE ACCESO Y PRESIONÁ ENTER'}
                </span>
              </p>
            </div>
          </div>

          {/* Formulario de restablecimiento (solo si se ingresó desde enlace de recuperación) o terminal estándar */}
          {recoveryTokens ? (
            <form
              onSubmit={handleCompleteRecovery}
              onClick={(e) => e.stopPropagation()}
              autoComplete="off"
              data-testid="terminal-recovery-form"
              className="space-y-3.5"
            >
              <div>
                <label className="font-mono-num mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#00e5ff]">
                  Nueva clave de acceso
                </label>
                <input
                  type="password"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  autoFocus
                  autoComplete="new-password"
                  className="font-mono-num w-full rounded-xl border border-[#00e5ff]/45 bg-[#04070d]/95 px-3.5 py-3 text-sm tracking-[0.16em] text-white outline-none focus:border-[#00ff9d]"
                />
              </div>
              <div>
                <label className="font-mono-num mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                  Confirmar nueva clave
                </label>
                <input
                  type="password"
                  value={confirmNewCode}
                  onChange={(e) => setConfirmNewCode(e.target.value)}
                  autoComplete="new-password"
                  className="font-mono-num w-full rounded-xl border border-white/15 bg-[#04070d]/95 px-3.5 py-3 text-sm tracking-[0.16em] text-white outline-none focus:border-[#00ff9d]"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setRecoveryTokens(null)
                    setNewCode('')
                    setConfirmNewCode('')
                  }}
                  className="font-mono-num cursor-pointer rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-[11px] text-slate-300 hover:bg-white/10"
                >
                  CANCELAR
                </button>
                <button
                  type="submit"
                  disabled={recoverySaving}
                  className="font-mono-num cursor-pointer rounded-lg border border-[#00ff9d]/60 bg-[#00ff9d]/15 px-4 py-2 text-[11px] font-bold tracking-[0.14em] text-[#00ff9d] hover:bg-[#00ff9d]/25 disabled:opacity-45"
                >
                  {recoverySaving ? 'ACTUALIZANDO...' : 'ACTUALIZAR CLAVE'}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
            <div
              className={`relative flex items-center gap-2.5 rounded-xl border bg-[#04070d]/95 px-3.5 py-3.5 transition-all duration-200 ${
                isGranted
                  ? 'border-[#00ff9d]/70 shadow-[0_0_24px_rgba(0,255,157,0.2)]'
                  : isDenied
                    ? 'border-[#ff2e55]/75 shadow-[0_0_24px_rgba(255,46,85,0.22)]'
                    : focused
                      ? 'border-[#00e5ff]/75 shadow-[0_0_22px_rgba(0,229,255,0.16)]'
                      : 'border-white/12'
              }`}
            >
              <span
                aria-hidden="true"
                className={`font-mono-num select-none text-base font-bold ${
                  isGranted
                    ? 'text-[#00ff9d]'
                    : isDenied
                      ? 'text-[#ff2e55]'
                      : 'text-[#00e5ff]'
                }`}
              >
                &gt;_
              </span>

              <input
                ref={inputRef}
                data-testid="terminal-code-input"
                type="password"
                name="terminal_access_code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                disabled={isVerifying || isGranted}
                autoFocus
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                aria-label="Código de acceso privado"
                className="font-mono-num min-w-0 flex-1 bg-transparent text-base tracking-[0.2em] text-white outline-none disabled:opacity-50"
              />

              {/* Cursor parpadeante sci-fi cuando el input está vacío y enfocado */}
              {code.length === 0 && focused && !isVerifying && !isGranted && (
                <span
                  aria-hidden="true"
                  className="animate-cursor pointer-events-none absolute left-11 h-5 w-2 rounded-[1px] bg-[#00e5ff]/80"
                />
              )}

              {/* Botón discreto de confirmación (útil en mobile) */}
              <button
                type="submit"
                data-testid="terminal-submit-btn"
                disabled={isVerifying || isGranted}
                aria-label="Confirmar acceso"
                className={`font-mono-num inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold tracking-wider transition disabled:cursor-not-allowed disabled:opacity-45 ${
                  isGranted
                    ? 'border-[#00ff9d]/60 bg-[#00ff9d]/15 text-[#00ff9d]'
                    : isDenied
                      ? 'border-[#ff2e55]/50 bg-[#ff2e55]/15 text-[#ff8aa0]'
                      : 'border-[#00e5ff]/40 bg-[#00e5ff]/10 text-[#00e5ff] hover:border-[#00e5ff]/80 hover:bg-[#00e5ff]/20'
                }`}
              >
                <CornerDownLeft className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">ENTER</span>
              </button>
            </div>

            {/* Zona de estado dinámico (Concedido / Denegado / Desbloqueo) */}
            <div className="min-h-[52px]">
              <AnimatePresence mode="wait">
                {isGranted && (
                  <motion.div
                    key="granted-banner"
                    data-testid="terminal-granted-state"
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="space-y-2 rounded-xl border border-[#00ff9d]/50 bg-[#00ff9d]/10 px-3.5 py-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 font-mono-num text-xs font-bold tracking-[0.18em] text-[#00ff9d]">
                      <span className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 shrink-0" />
                        ACCESO CONCEDIDO
                      </span>
                      <span className="text-[10px] text-emerald-200">DESBLOQUEANDO...</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-emerald-950/90">
                      <motion.div
                        initial={{ width: prefersReducedMotion ? '100%' : '8%' }}
                        animate={{ width: '100%' }}
                        transition={{ duration: prefersReducedMotion ? 0.05 : 0.78, ease: 'easeOut' }}
                        className="h-full rounded-full bg-gradient-to-r from-[#00e5ff] to-[#00ff9d] shadow-[0_0_12px_#00ff9d]"
                      />
                    </div>
                  </motion.div>
                )}

                {isDenied && (
                  <motion.div
                    key={`denied-banner-${glitchNonce}`}
                    data-testid="terminal-denied-state"
                    initial={prefersReducedMotion ? false : { opacity: 0, x: -4 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0 }}
                    className="flex flex-col gap-1 rounded-xl border border-[#ff2e55]/55 bg-[#ff2e55]/12 px-3.5 py-2.5 font-mono-num"
                  >
                    <div className="flex items-center gap-2 text-xs font-bold tracking-[0.18em] text-[#ff5c7c]">
                      <ShieldAlert className="h-4 w-4 shrink-0 text-[#ff2e55]" />
                      <span>ACCESO DENEGADO</span>
                    </div>
                    {statusNote && (
                      <p className="text-[10px] tracking-[0.12em] text-[#ff9db0]">{statusNote}</p>
                    )}
                  </motion.div>
                )}

                {isVerifying && (
                  <motion.div
                    key="verifying-banner"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex items-center gap-2 rounded-xl border border-[#00e5ff]/35 bg-[#00e5ff]/8 px-3.5 py-2.5 font-mono-num text-xs tracking-[0.16em] text-[#00e5ff]"
                  >
                    <span className="h-2 w-2 rounded-full bg-[#00e5ff] animate-pulse" />
                    <span>VALIDANDO CREDENCIAL EN SERVIDOR...</span>
                  </motion.div>
                )}

                {status === 'idle' && (
                  <motion.div
                    key="idle-banner"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex flex-wrap items-center justify-between gap-2 px-1 pt-1 font-mono-num text-[10px] tracking-[0.14em] text-slate-500"
                  >
                    <span>VALIDACIÓN EXCLUSIVA EN SERVIDOR</span>
                    <span>ENTER PARA CONFIRMAR</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </form>
          )}

          {/* Aviso de recuperación privada (sin pedir ni revelar correo) */}
          {recoveryNotice && (
            <div className="mt-3 rounded-xl border border-[#00e5ff]/30 bg-[#00e5ff]/8 px-3 py-2 font-mono-num text-[11px] text-sky-200">
              {recoveryNotice}
            </div>
          )}

          {/* Controles exclusivos de simulación visual en Preview aislada (NUNCA en producción) */}
          {previewMode && (
            <div
              data-testid="terminal-preview-controls"
              onClick={(e) => e.stopPropagation()}
              className="mt-5 rounded-xl border border-amber-400/35 bg-amber-500/8 p-3 font-mono-num"
            >
              <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold tracking-[0.14em] text-amber-300">
                <FlaskConical className="h-3.5 w-3.5 shrink-0" />
                <span>MODO PREVIEW AISLADO · SIMULACIÓN VISUAL SIN CREDENCIALES REALES</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="preview-sim-granted"
                  onClick={() => triggerGranted()}
                  className="cursor-pointer rounded-lg border border-[#00ff9d]/50 bg-[#00ff9d]/12 px-2.5 py-1.5 text-[10px] font-semibold text-[#00ff9d] transition hover:bg-[#00ff9d]/22"
                >
                  Simular acceso concedido
                </button>
                <button
                  type="button"
                  data-testid="preview-sim-denied"
                  onClick={() => triggerDenied(null, false)}
                  className="cursor-pointer rounded-lg border border-[#ff2e55]/50 bg-[#ff2e55]/12 px-2.5 py-1.5 text-[10px] font-semibold text-[#ff708c] transition hover:bg-[#ff2e55]/22"
                >
                  Simular acceso denegado
                </button>
                {onExitPreview && (
                  <button
                    type="button"
                    onClick={onExitPreview}
                    className="ml-auto cursor-pointer rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[10px] text-slate-300 transition hover:bg-white/10"
                  >
                    Volver a Preview
                  </button>
                )}
              </div>
            </div>
          )}
        </motion.section>
      </main>

      {/* Pie de terminal con referencias ambientales de Buenos Aires y recuperación */}
      <footer
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] bg-[#060911]/80 px-4 py-3 font-mono-num text-[10px] tracking-[0.14em] text-slate-500 backdrop-blur-md sm:px-6"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span>-34.6037° S · 58.3816° W</span>
          <span className="text-slate-700">|</span>
          <span>BUENOS AIRES // ARG</span>
        </div>

        <button
          type="button"
          disabled={recoverySending || isGranted}
          onClick={handleRecovery}
          className="inline-flex cursor-pointer items-center gap-1.5 text-slate-400 transition hover:text-[#00e5ff] disabled:opacity-45"
        >
          <KeyRound className="h-3 w-3" />
          <span>{recoverySending ? 'ENVIANDO PROTOCOLO...' : 'RECUPERAR ACCESO'}</span>
        </button>
      </footer>
    </motion.div>
  )
}
