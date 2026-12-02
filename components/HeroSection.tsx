'use client'

import {
  Coffee,
  Dumbbell,
  Flame,
  Heart,
  Home,
  Laptop,
  Moon,
  Scale,
  Shield,
  Sparkles,
  Sun,
  TrendingUp,
  Zap,
} from 'lucide-react'
import InteractiveChichaAvatar from '@/components/InteractiveChichaAvatar'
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

const PHASE_ICON_SETS = {
  survival: [
    { icon: Moon, label: 'Madrugada' },
    { icon: Laptop, label: 'MSL Factory' },
    { icon: Coffee, label: 'Resistencia' },
  ],
  rowing: [
    { icon: Dumbbell, label: 'SportClub' },
    { icon: TrendingUp, label: 'Cash Flow +' },
    { icon: Shield, label: 'En Control' },
  ],
  expansion: [
    { icon: Flame, label: 'Asado en casa' },
    { icon: Sun, label: 'Champagnat' },
    { icon: Home, label: 'Mudanza' },
  ],
}

interface HeroSectionProps {
  profile: ProfileRow
  physical: PhysicalStatsRow
  metrics: {
    totalAssets: number
    totalIncome: number
    totalDebt: number
    totalExpenses: number
    netWorth: number
    debtPaidPct: number
    phase: LifePhaseMeta
    amountToNextPhase: number
    nextPhaseName: string | null
  }
  characterHp: number
  energyPct: number
  avatarFx: {
    id: number
    kind: 'damage' | 'xp'
    label: string
    detail?: string
  } | null
}

export default function HeroSection({
  profile,
  physical,
  metrics,
  characterHp,
  energyPct,
  avatarFx,
}: HeroSectionProps) {
  const rank = getPlayerRank(profile.current_level)
  const xpToNext = getXpToNextLevel(profile.current_level)
  const xpPercent = Math.min(100, Math.round((profile.current_xp / xpToNext) * 100))
  const {
    phase,
    totalAssets,
    totalIncome,
    totalDebt,
    totalExpenses,
    netWorth,
    amountToNextPhase,
    nextPhaseName,
  } = metrics
  const isPositiveNetWorth = netWorth >= 0
  const sceneIcons = PHASE_ICON_SETS[phase.id]
  const phaseList = [LIFE_PHASES.survival, LIFE_PHASES.rowing, LIFE_PHASES.expansion]

  const isDamageFx = avatarFx?.kind === 'damage'
  const isXpFx = avatarFx?.kind === 'xp'
  const isLowHp = characterHp <= 45

  const hpBarColor =
    characterHp > 65
      ? 'from-[#00e5ff] via-[#00ff9d] to-emerald-300'
      : characterHp > 35
        ? 'from-amber-500 via-orange-400 to-yellow-300'
        : 'from-[#d9143c] via-[#ff2e55] to-orange-500'

  return (
    <section className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
      {/* LEFT HUD: NIVEL, XP & HP DE CHICHA */}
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

          {/* Character HP Bar */}
          <div className="neu-inset rounded-xl p-3.5">
            <div className="mb-1.5 flex items-center justify-between text-[11px]">
              <span className="font-mono-num flex items-center gap-1.5 font-semibold text-slate-300">
                <Heart
                  className={`h-3.5 w-3.5 ${
                    isLowHp || isDamageFx ? 'animate-pulse text-[#ff2e55]' : 'text-[#00ff9d]'
                  }`}
                />
                VIDA DE CHICHA (HP)
              </span>
              <span
                className={`font-mono-num font-bold ${
                  isLowHp ? 'text-[#ff4d6d]' : 'text-slate-100'
                }`}
              >
                {characterHp}/100
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-[#090b0f] ring-1 ring-white/[0.06]">
              <div
                className={`h-full rounded-full bg-gradient-to-r transition-all duration-500 ${hpBarColor}`}
                style={{ width: `${Math.max(4, characterHp)}%` }}
              />
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <div className="neu-inset rounded-xl px-3 py-2.5">
            <div className="font-mono-num flex items-center gap-1 text-[10px] uppercase text-slate-500">
              <Sparkles className="h-3 w-3 text-[#00e5ff]" />
              SIG. LVL
            </div>
            <div className="font-mono-num mt-0.5 text-xs font-bold text-slate-200">
              -{(xpToNext - profile.current_xp).toLocaleString('es-AR')} XP
            </div>
          </div>
          <div className="neu-inset rounded-xl px-3 py-2.5">
            <div className="font-mono-num flex items-center gap-1 text-[10px] uppercase text-slate-500">
              <Dumbbell className="h-3 w-3 text-sky-400" />
              FUERZA
            </div>
            <div className="font-mono-num mt-0.5 text-xs font-bold text-sky-300">
              {energyPct}%
            </div>
          </div>
        </div>
      </div>

      {/* CENTER STAGE: MASSIVE INTERACTIVE CHICHA AVATAR ARENA */}
      <div
        className={`neu-panel relative flex flex-col justify-between overflow-hidden rounded-2xl p-5 sm:p-6 lg:col-span-6 ${
          isDamageFx
            ? 'animate-avatar-damage border-[#ff2e55]/85'
            : isXpFx
              ? 'animate-avatar-xp border-[#00ff9d]/85'
              : ''
        }`}
      >
        <div
          className={`pointer-events-none absolute inset-0 bg-gradient-to-b ${phase.glowBg} transition-all duration-700`}
        />
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] transition-all duration-500"
          style={{
            background: isDamageFx
              ? 'linear-gradient(90deg, #ff2e55, #ff6b2b, #ff2e55)'
              : isXpFx
                ? 'linear-gradient(90deg, #00e5ff, #00ff9d, #00e5ff)'
                : `linear-gradient(90deg, transparent, ${phase.accentHex}, transparent)`,
          }}
        />

        {/* Top Arena Header */}
        <div className="relative z-10 mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-2xl font-bold tracking-tight text-white">
              {profile.username}
            </h2>
            <span
              className={`font-mono-num rounded-md border px-2.5 py-0.5 text-[11px] font-bold tracking-wide ${phase.badgeClass}`}
            >
              FASE {phase.phaseNumber} · {phase.name.toUpperCase()}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {sceneIcons.map(({ icon: SceneIcon, label }) => (
              <span
                key={label}
                className="font-mono-num hidden items-center gap-1 rounded-lg border border-white/[0.08] bg-[#0c0e13]/85 px-2 py-1 text-[10px] font-medium text-slate-300 sm:inline-flex"
              >
                <SceneIcon className="h-3 w-3" style={{ color: phase.accentHex }} />
                {label}
              </span>
            ))}
          </div>
        </div>

        {/* Protagonist Interactive Framer Motion Stage */}
        <div className="relative z-10">
          <InteractiveChichaAvatar
            username={profile.username}
            level={profile.current_level}
            characterHp={characterHp}
            phase={phase}
            avatarFx={avatarFx}
          />
        </div>

        {/* Bottom Evolution Strip */}
        <div className="relative z-10 mt-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-medium text-slate-300">{phase.headline}</span>
            {nextPhaseName ? (
              <span className="font-mono-num text-slate-400">
                Faltan{' '}
                <strong className="text-[#00ff9d]">{formatUsd(amountToNextPhase)}</strong> para{' '}
                <strong className="text-white">{nextPhaseName}</strong>
              </span>
            ) : (
              <span className="font-mono-num font-bold text-[#00ff9d]">
                ★ MODO EXPANSIÓN ACTIVO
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

      {/* RIGHT HUD: NET WORTH EXACTO */}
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

          <div className="neu-inset flex flex-col items-center justify-center rounded-xl px-3 py-6 text-center">
            <span className="font-mono-num text-[9px] uppercase tracking-wider text-slate-500">
              (ACTIVOS + INGRESOS) − (DEUDAS + GASTOS)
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

        {/* Exact 4-Term Formula Breakdown */}
        <div className="mt-4 space-y-2.5">
          <div className="neu-inset flex items-center justify-between rounded-xl px-3.5 py-2.5">
            <span className="font-mono-num text-[10px] uppercase text-slate-400">+ ACTIVOS</span>
            <span className="font-mono-num text-sm font-bold text-[#00ff9d]">
              +{formatUsd(totalAssets)}
            </span>
          </div>
          <div className="neu-inset flex items-center justify-between rounded-xl px-3.5 py-2.5">
            <span className="font-mono-num text-[10px] uppercase text-slate-400">+ INGRESOS</span>
            <span className="font-mono-num text-sm font-bold text-[#00e5ff]">
              +{formatUsd(totalIncome)}
            </span>
          </div>
          <div className="neu-inset flex items-center justify-between rounded-xl px-3.5 py-2.5">
            <span className="font-mono-num text-[10px] uppercase text-slate-400">− DEUDAS</span>
            <span className="font-mono-num text-sm font-bold text-[#ff2e55]">
              -{formatUsd(totalDebt)}
            </span>
          </div>
          <div className="neu-inset flex items-center justify-between rounded-xl px-3.5 py-2.5">
            <span className="font-mono-num text-[10px] uppercase text-slate-400">− GASTOS</span>
            <span className="font-mono-num text-sm font-bold text-orange-400">
              -{formatUsd(totalExpenses)}
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}
