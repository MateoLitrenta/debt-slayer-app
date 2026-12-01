'use client'

import {
  AlertTriangle,
  Coffee,
  Dumbbell,
  Flame,
  Home,
  Laptop,
  Moon,
  Scale,
  Shield,
  Sparkles,
  Sun,
  Swords,
  TrendingUp,
  Trophy,
  User,
  Zap,
} from 'lucide-react'
import {
  LIFE_PHASES,
  WEEKLY_WORKOUT_GOAL,
  formatSignedUsd,
  formatUsd,
  getPlayerRank,
  getXpToNextLevel,
  type LifePhaseMeta,
} from '@/lib/rpgLogic'
import type { PhysicalStatsRow, ProfileRow } from '@/types/database'

// TODO: Insertar render 3D de Chicha (reemplazar cadena vacía por la ruta en /public, ej: '/chicha-3d.png')
const CHICHA_RENDER_3D_SRC = ''

const PHASE_ICON_SETS = {
  survival: [
    { icon: Moon, label: 'Madrugada' },
    { icon: Laptop, label: 'Overtime' },
    { icon: Coffee, label: 'Resistencia' },
  ],
  rowing: [
    { icon: Dumbbell, label: 'SportClub' },
    { icon: TrendingUp, label: 'Net Worth +' },
    { icon: Shield, label: 'En Control' },
  ],
  expansion: [
    { icon: Flame, label: 'Asado' },
    { icon: Sun, label: 'Pádel' },
    { icon: Home, label: 'Mudanza' },
  ],
}

interface HeroSectionProps {
  profile: ProfileRow
  physical: PhysicalStatsRow
  metrics: {
    totalAssets: number
    totalDebt: number
    netWorth: number
    debtPaidPct: number
    phase: LifePhaseMeta
    amountToNextPhase: number
    nextPhaseName: string | null
  }
  energyPct: number
  slainCount: number
  totalBossesCount: number
  avatarDamage: { id: number; amount: number; reason: string } | null
  justEvolved: boolean
}

export default function HeroSection({
  profile,
  physical,
  metrics,
  energyPct,
  slainCount,
  totalBossesCount,
  avatarDamage,
  justEvolved,
}: HeroSectionProps) {
  const rank = getPlayerRank(profile.current_level)
  const xpToNext = getXpToNextLevel(profile.current_level)
  const xpPercent = Math.min(100, Math.round((profile.current_xp / xpToNext) * 100))
  const { phase, totalAssets, totalDebt, netWorth, debtPaidPct, amountToNextPhase, nextPhaseName } =
    metrics
  const isPositiveNetWorth = netWorth >= 0
  const sceneIcons = PHASE_ICON_SETS[phase.id]
  const phaseList = [LIFE_PHASES.survival, LIFE_PHASES.rowing, LIFE_PHASES.expansion]

  return (
    <section className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
      {/* LEFT CARD: NIVEL Y XP */}
      <div className="neu-panel relative flex flex-col justify-between overflow-hidden rounded-2xl p-5 lg:col-span-3">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#00e5ff] via-[#00ff9d] to-transparent opacity-80" />

        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-num text-[10px] font-semibold uppercase tracking-widest text-slate-400">
              NIVEL Y XP
            </span>
            <span className="font-mono-num rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-slate-300">
              {rank.code}
            </span>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl border border-[#00ff9d]/40 bg-gradient-to-br from-[#00ff9d]/15 via-[#131820] to-[#00e5ff]/10 shadow-[0_0_24px_rgba(0,255,157,0.14)]">
              <span className="font-mono-num text-[9px] font-semibold uppercase tracking-widest text-[#00ff9d]/85">
                LVL
              </span>
              <span className="font-mono-num text-3xl font-bold leading-none text-white">
                {String(profile.current_level).padStart(2, '0')}
              </span>
            </div>

            <div className="min-w-0">
              <div className="font-mono-num text-[10px] uppercase tracking-wider text-[#00e5ff]">
                OPERADOR LIFE RPG
              </div>
              <h2 className="font-display truncate text-lg font-bold leading-tight text-white">
                {rank.title}
              </h2>
              <p className="font-mono-num mt-0.5 text-[11px] text-slate-400">
                SportClub: {physical.sportclub_sessions_week}/{WEEKLY_WORKOUT_GOAL} sem.
              </p>
            </div>
          </div>

          {/* XP Bar */}
          <div className="neu-inset rounded-xl p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono-num flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
                <Zap className="h-3.5 w-3.5 text-[#00ff9d]" />
                EXPERIENCIA
              </span>
              <span className="font-mono-num rounded bg-[#00ff9d]/12 px-1.5 py-0.5 text-[10px] font-bold text-[#00ff9d]">
                {xpPercent}%
              </span>
            </div>

            <div className="relative h-3.5 w-full overflow-hidden rounded-full bg-[#090b0f] ring-1 ring-white/[0.06]">
              <div
                className="pointer-events-none absolute inset-0 z-10 opacity-25"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(90deg, transparent, transparent 18px, rgba(15,17,21,0.9) 18px, rgba(15,17,21,0.9) 20px)',
                }}
              />
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#00e5ff] via-[#00ff9d] to-[#74ffc8] transition-all duration-700 ease-out"
                style={{
                  width: `${Math.max(3, xpPercent)}%`,
                  boxShadow: '0 0 16px rgba(0, 255, 157, 0.55)',
                }}
              />
            </div>

            <div className="mt-2 flex items-baseline justify-between font-mono-num text-xs">
              <span className="font-bold text-[#00ff9d]">
                {profile.current_xp.toLocaleString('es-AR')}
              </span>
              <span className="text-[11px] text-slate-400">
                / {xpToNext.toLocaleString('es-AR')} XP
              </span>
            </div>
          </div>
        </div>

        {/* Bottom Stats */}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <div className="neu-inset rounded-xl px-3 py-2.5">
            <div className="font-mono-num flex items-center gap-1 text-[10px] uppercase text-slate-500">
              <Sparkles className="h-3 w-3 text-[#00e5ff]" />
              SIG. NIVEL
            </div>
            <div className="font-mono-num mt-1 text-sm font-bold text-slate-200">
              -{(xpToNext - profile.current_xp).toLocaleString('es-AR')} XP
            </div>
          </div>
          <div className="neu-inset rounded-xl px-3 py-2.5">
            <div className="font-mono-num flex items-center gap-1 text-[10px] uppercase text-slate-500">
              <Dumbbell className="h-3 w-3 text-sky-400" />
              FUERZA
            </div>
            <div className="font-mono-num mt-1 text-sm font-bold text-sky-300">
              {energyPct}%
            </div>
          </div>
        </div>
      </div>

      {/* CENTER HERO: AVATAR PRINCIPAL "CHICHA" */}
      <div
        className={`neu-panel relative flex flex-col justify-between overflow-hidden rounded-2xl p-5 sm:p-6 lg:col-span-6 ${
          avatarDamage
            ? 'animate-avatar-damage border-[#ff2e55]/80'
            : justEvolved
              ? 'animate-avatar-evolve border-[#00ff9d]/70'
              : ''
        }`}
      >
        <div
          className={`pointer-events-none absolute inset-0 bg-gradient-to-b ${phase.glowBg} transition-all duration-700`}
        />
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] transition-all duration-500"
          style={{
            background: avatarDamage
              ? 'linear-gradient(90deg, #ff2e55, #ff6b2b, #ff2e55)'
              : `linear-gradient(90deg, transparent, ${phase.accentHex}, transparent)`,
          }}
        />

        {/* Header */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono-num text-[10px] font-semibold uppercase tracking-widest text-slate-400">
              AVATAR CENTRAL // EVOLUCIÓN POR NET WORTH
            </span>
            <div className="mt-0.5 flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-2xl font-bold tracking-tight text-white">
                {profile.username}
              </h2>
              <span
                className={`font-mono-num rounded-md border px-2 py-0.5 text-[11px] font-bold tracking-wide ${phase.badgeClass}`}
              >
                FASE {phase.phaseNumber} · {phase.name.toUpperCase()}
              </span>
            </div>
          </div>

          <span className="font-mono-num rounded-lg border border-white/[0.08] bg-[#0c0e13]/85 px-2.5 py-1 text-[10px] font-medium text-slate-300">
            {phase.clockTag}
          </span>
        </div>

        {/* Dynamic Character Stage */}
        <div className="neu-inset relative z-10 my-4 overflow-hidden rounded-2xl p-4 sm:p-5">
          {avatarDamage && (
            <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-[#ff2e55]/65 bg-[#ff2e55]/20 px-3 py-2 text-[#ff708c] shadow-[0_0_24px_rgba(255,46,85,0.28)]">
              <div className="flex items-center gap-2 font-mono-num text-xs font-bold">
                <AlertTriangle className="h-4 w-4 shrink-0 animate-pulse text-[#ff2e55]" />
                <span>
                  ¡DAÑO RECIBIDO! -{formatUsd(avatarDamage.amount)} ({avatarDamage.reason})
                </span>
              </div>
              <span className="font-mono-num rounded bg-[#ff2e55]/30 px-1.5 py-0.5 text-[10px] font-bold text-white">
                ALERTA
              </span>
            </div>
          )}

          {!avatarDamage && justEvolved && (
            <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-[#00ff9d]/55 bg-[#00ff9d]/15 px-3 py-2 text-[#00ff9d] shadow-[0_0_24px_rgba(0,255,157,0.22)]">
              <div className="flex items-center gap-2 font-mono-num text-xs font-bold">
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>¡EVOLUCIÓN DE CHICHA! ENTRÓ EN {phase.name.toUpperCase()}</span>
              </div>
              <span className="font-mono-num rounded bg-[#00ff9d]/25 px-1.5 py-0.5 text-[10px] font-bold text-white">
                NEW STAGE
              </span>
            </div>
          )}

          <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
            {/* Avatar 3D Render Placeholder */}
            <div className="relative flex shrink-0 flex-col items-center">
              <div
                className={`relative flex h-32 w-32 items-center justify-center overflow-hidden rounded-full border-2 bg-gradient-to-br transition-all duration-500 ${
                  avatarDamage
                    ? 'border-[#ff2e55] from-[#ff2e55]/45 via-[#3d111d] to-[#140a0e]'
                    : phase.avatarBg
                }`}
                style={{
                  borderColor: avatarDamage ? '#ff2e55' : phase.accentHex,
                  boxShadow: avatarDamage
                    ? '0 0 36px rgba(255,46,85,0.55), inset 0 0 24px rgba(255,46,85,0.28)'
                    : `0 0 32px ${phase.accentHex}33, inset 0 0 24px ${phase.accentHex}1f`,
                }}
              >
                {/* // TODO: Insertar render 3D de Chicha */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={CHICHA_RENDER_3D_SRC || undefined}
                  alt={`Render 3D de ${profile.username} - ${phase.name}`}
                  className={CHICHA_RENDER_3D_SRC ? 'h-full w-full object-cover' : 'hidden'}
                />

                {!CHICHA_RENDER_3D_SRC && (
                  <div className="flex flex-col items-center justify-center">
                    <User
                      className="animate-subtle-float h-14 w-14 stroke-[1.75] transition-colors duration-500"
                      style={{ color: avatarDamage ? '#ff6b85' : phase.accentHex }}
                    />
                    <span className="font-mono-num mt-1 text-[9px] font-bold uppercase tracking-widest text-white/75">
                      CHICHA 3D
                    </span>
                  </div>
                )}
              </div>

              <div
                className="font-mono-num -mt-3 rounded-full border bg-[#10131a] px-2.5 py-0.5 text-[10px] font-bold shadow-lg"
                style={{
                  borderColor: avatarDamage ? '#ff2e55' : `${phase.accentHex}66`,
                  color: avatarDamage ? '#ff5c7c' : phase.accentHex,
                }}
              >
                {avatarDamage ? 'DAÑO CRIT' : `LVL ${String(profile.current_level).padStart(2, '0')}`}
              </div>
            </div>

            {/* Character Narrative */}
            <div className="min-w-0 flex-1 text-center sm:text-left">
              <div className="font-mono-num text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {phase.thresholdLabel} ·{' '}
                <span className={isPositiveNetWorth ? 'text-[#00ff9d]' : 'text-[#ff4d6d]'}>
                  NW {formatSignedUsd(netWorth)}
                </span>
              </div>
              <h3 className="font-display mt-1 text-lg font-bold text-white sm:text-xl">
                {phase.headline}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                {phase.description}
              </p>

              <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                {sceneIcons.map(({ icon: SceneIcon, label }) => (
                  <span
                    key={label}
                    className="font-mono-num inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#161a22] px-2.5 py-1 text-[10px] font-medium text-slate-200"
                  >
                    <SceneIcon className="h-3 w-3" style={{ color: phase.accentHex }} />
                    {label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 3-Stage Evolution Stepper */}
        <div className="relative z-10 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-mono-num font-semibold text-slate-300">
              DEUDA LIQUIDADA: <strong className="text-[#00ff9d]">{debtPaidPct}%</strong>
            </span>
            {nextPhaseName ? (
              <span className="font-mono-num text-slate-400">
                Faltan{' '}
                <strong className="text-[#00ff9d]">{formatUsd(amountToNextPhase)}</strong> de Net
                Worth para <strong className="text-white">{nextPhaseName}</strong>
              </span>
            ) : (
              <span className="font-mono-num font-bold text-[#00ff9d]">
                ★ MODO EXPANSIÓN PATRIMONIAL ACTIVO
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {phaseList.map((item) => {
              const isCurrent = item.id === phase.id
              const isUnlocked = phase.phaseNumber >= item.phaseNumber
              return (
                <div
                  key={item.id}
                  className={`rounded-xl border px-2.5 py-2 transition-all duration-300 ${
                    isCurrent
                      ? 'bg-[#131720]'
                      : isUnlocked
                        ? 'border-white/[0.08] bg-[#10131a]/80 opacity-85'
                        : 'border-white/[0.04] bg-[#0c0e13]/60 opacity-45'
                  }`}
                  style={
                    isCurrent
                      ? {
                          borderColor: `${item.accentHex}75`,
                          boxShadow: `0 0 16px ${item.accentHex}1c`,
                        }
                      : undefined
                  }
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="font-mono-num text-[9px] font-bold uppercase tracking-wider"
                      style={{ color: isCurrent ? item.accentHex : '#94a3b8' }}
                    >
                      FASE 0{item.phaseNumber}
                    </span>
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{
                        backgroundColor: isCurrent ? item.accentHex : 'rgba(255,255,255,0.16)',
                      }}
                    />
                  </div>
                  <div className="mt-0.5 truncate text-xs font-semibold text-white">
                    {item.shortName}
                  </div>
                  <div className="font-mono-num text-[9px] text-slate-500">
                    {item.thresholdLabel}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* RIGHT CARD: NET WORTH TOTAL (ACTIVOS - DEUDAS) */}
      <div className="neu-panel relative flex flex-col justify-between overflow-hidden rounded-2xl p-5 lg:col-span-3">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] transition-all duration-500"
          style={{
            background: isPositiveNetWorth
              ? 'linear-gradient(90deg, transparent, #00ff9d, #00e5ff)'
              : 'linear-gradient(90deg, transparent, #ff2e55, #ff6b2b)',
          }}
        />

        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-num text-[10px] font-semibold uppercase tracking-widest text-slate-400">
              NET WORTH TOTAL
            </span>
            <Scale
              className={`h-4 w-4 ${isPositiveNetWorth ? 'text-[#00ff9d]' : 'text-[#ff2e55]'}`}
            />
          </div>

          <div className="neu-inset flex flex-col items-center justify-center rounded-xl px-3 py-5 text-center">
            <span className="font-mono-num text-[10px] uppercase tracking-widest text-slate-500">
              ACTIVOS − DEUDAS (USD)
            </span>
            <div
              className={`font-mono-num mt-2 text-3xl font-bold tracking-tight transition-colors duration-300 ${
                isPositiveNetWorth
                  ? 'text-[#00ff9d] drop-shadow-[0_0_16px_rgba(0,255,157,0.35)]'
                  : 'text-[#ff2e55] drop-shadow-[0_0_16px_rgba(255,46,85,0.35)]'
              }`}
            >
              {formatSignedUsd(netWorth)}
            </div>

            <span
              className={`font-mono-num mt-3 inline-flex items-center rounded-md border px-2.5 py-0.5 text-[10px] font-bold tracking-wider ${
                isPositiveNetWorth
                  ? 'border-[#00ff9d]/35 bg-[#00ff9d]/12 text-[#00ff9d]'
                  : 'border-[#ff2e55]/40 bg-[#ff2e55]/15 text-[#ff5c7c]'
              }`}
            >
              {isPositiveNetWorth ? 'PATRIMONIO POSITIVO' : 'PATRIMONIO NEGATIVO'}
            </span>
          </div>
        </div>

        <div className="mt-4 space-y-2.5">
          <div className="neu-inset flex items-center justify-between rounded-xl px-3 py-2.5">
            <span className="font-mono-num text-[10px] uppercase text-slate-400">
              ACTIVOS (LOOT)
            </span>
            <span className="font-mono-num text-sm font-bold text-[#00ff9d]">
              +{formatUsd(totalAssets)}
            </span>
          </div>

          <div className="neu-inset flex items-center justify-between rounded-xl px-3 py-2.5">
            <span className="font-mono-num text-[10px] uppercase text-slate-400">
              DEUDAS (JEFES)
            </span>
            <span className="font-mono-num text-sm font-bold text-[#ff2e55]">
              -{formatUsd(totalDebt)}
            </span>
          </div>

          <div className="neu-inset flex items-center justify-between rounded-xl px-3 py-2">
            <span className="font-mono-num flex items-center gap-1 text-[10px] uppercase text-slate-400">
              <Trophy className="h-3 w-3 text-[#00ff9d]" />
              JEFES CAÍDOS
            </span>
            <span className="font-mono-num flex items-center gap-1.5 text-xs font-bold text-slate-200">
              <Swords className="h-3 w-3 text-slate-500" />
              {slainCount} / {totalBossesCount}
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}
