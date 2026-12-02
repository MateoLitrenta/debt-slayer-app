'use client'

import { HeartPulse, Scale, Sparkles, Target, Wallet, Zap } from 'lucide-react'
import ChichaStage from '@/components/chicha/ChichaStage'
import type { ChichaState } from '@/components/chicha/types'
import {
  LIFE_PHASES,
  formatSignedUsd,
  formatUsd,
  getPlayerRank,
  getXpToNextLevel,
  type LifePhaseMeta,
} from '@/lib/rpgLogic'
import type { ProfileRow } from '@/types/database'

interface HeroSectionProps {
  profile: ProfileRow
  chichaState: ChichaState
  previewStateOverride: ChichaState | null
  onPreviewStateChange: (state: ChichaState | null) => void
  showStatePreviewControls: boolean
  onOpenInitialSetup: () => void
  metrics: {
    bankBalanceUsd: number
    cashBalanceUsd: number
    totalLiquidity: number
    totalAssets: number
    totalIncome: number
    totalDebt: number
    totalExpenses: number
    monthlyNetFlow: number
    availableMoney: number
    netWorth: number
    debtPaidPct: number
    phase: LifePhaseMeta
    amountToNextPhase: number
    nextPhaseName: string | null
  }
  financialHealth: number
  eventFeedback: {
    id: number
    kind: 'positive' | 'warning' | 'levelUp'
    label: string
  } | null
}

export default function HeroSection({
  profile,
  chichaState,
  previewStateOverride,
  onPreviewStateChange,
  showStatePreviewControls,
  onOpenInitialSetup,
  metrics,
  financialHealth,
  eventFeedback,
}: HeroSectionProps) {
  const rank = getPlayerRank(profile.current_level)
  const xpToNext = getXpToNextLevel(profile.current_level)
  const xpPercent = Math.min(100, Math.round((profile.current_xp / xpToNext) * 100))
  const {
    phase,
    bankBalanceUsd,
    cashBalanceUsd,
    totalLiquidity,
    totalAssets,
    totalDebt,
    monthlyNetFlow,
    availableMoney,
    netWorth,
    amountToNextPhase,
    nextPhaseName,
  } = metrics

  const isPositiveNetWorth = netWorth >= 0
  const isLowHealth = financialHealth <= 45
  const phaseList = [LIFE_PHASES.survival, LIFE_PHASES.rowing, LIFE_PHASES.expansion]

  const healthBarGradient =
    financialHealth > 65
      ? 'from-[#00e5ff] via-[#00ff9d] to-emerald-300'
      : financialHealth > 35
        ? 'from-amber-500 via-orange-400 to-yellow-300'
        : 'from-[#d9143c] via-[#ff2e55] to-orange-500'

  return (
    <section className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
      {/* 1A. PROGRESIÓN FINANCIERA: NIVEL, EXPERIENCIA Y SALUD FINANCIERA */}
      <div className="neu-panel relative order-2 flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl p-4 sm:p-5 lg:order-1 lg:col-span-3">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#00e5ff] via-[#00ff9d] to-transparent opacity-80" />

        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-num text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Nivel y experiencia
            </span>
            <span className="font-mono-num rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-slate-300">
              {rank.code}
            </span>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl border border-[#00ff9d]/40 bg-gradient-to-br from-[#00ff9d]/15 via-[#131820] to-[#00e5ff]/10 shadow-[0_0_24px_rgba(0,255,157,0.14)]">
              <span className="font-mono-num text-[9px] font-semibold uppercase tracking-widest text-[#00ff9d]/85">
                Nivel
              </span>
              <span className="font-mono-num text-3xl font-bold leading-none text-white">
                {String(profile.current_level).padStart(2, '0')}
              </span>
            </div>

            <div className="min-w-0">
              <div className="font-mono-num text-[10px] uppercase tracking-wider text-[#00e5ff]">
                Etapa actual
              </div>
              <h2 className="font-display truncate text-lg font-bold leading-tight text-white">
                {rank.title}
              </h2>
              <p className="font-mono-num mt-0.5 text-[11px] text-slate-400">
                Deuda pagada: {metrics.debtPaidPct}%
              </p>
            </div>
          </div>

          {/* Barra de Experiencia */}
          <div className="neu-inset rounded-xl p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono-num flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
                <Zap className="h-3.5 w-3.5 text-[#00ff9d]" />
                Experiencia
              </span>
              <span className="font-mono-num rounded bg-[#00ff9d]/12 px-1.5 py-0.5 text-[10px] font-bold text-[#00ff9d]">
                {xpPercent}%
              </span>
            </div>

            <div className="relative h-3.5 w-full overflow-hidden rounded-full bg-[#090b0f] ring-1 ring-white/[0.06]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#00e5ff] via-[#00ff9d] to-[#74ffc8] transition-all duration-700 ease-out"
                style={{
                  width: `${Math.max(3, xpPercent)}%`,
                  boxShadow: '0 0 14px rgba(0, 255, 157, 0.45)',
                }}
              />
            </div>

            <div className="mt-2 flex items-baseline justify-between font-mono-num text-xs">
              <span className="font-bold text-[#00ff9d]">
                {profile.current_xp.toLocaleString('es-AR')}
              </span>
              <span className="text-[11px] text-slate-400">
                / {xpToNext.toLocaleString('es-AR')} exp.
              </span>
            </div>
          </div>

          {/* Barra de Salud Financiera */}
          <div className="neu-inset rounded-xl p-3.5">
            <div className="mb-1.5 flex items-center justify-between text-[11px]">
              <span className="font-mono-num flex items-center gap-1.5 font-semibold text-slate-300">
                <HeartPulse
                  className={`h-3.5 w-3.5 ${isLowHealth ? 'text-[#ff2e55]' : 'text-[#00ff9d]'}`}
                />
                Salud financiera
              </span>
              <span
                className={`font-mono-num font-bold ${
                  isLowHealth ? 'text-[#ff4d6d]' : 'text-slate-100'
                }`}
              >
                {financialHealth}/100
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-[#090b0f] ring-1 ring-white/[0.06]">
              <div
                className={`h-full rounded-full bg-gradient-to-r transition-all duration-500 ${healthBarGradient}`}
                style={{ width: `${Math.max(4, financialHealth)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Próximo hito de nivel */}
        <div className="neu-inset mt-4 flex items-center justify-between rounded-xl px-3.5 py-2.5">
          <span className="font-mono-num flex items-center gap-1.5 text-[11px] text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-[#00e5ff]" />
            Próximo nivel
          </span>
          <span className="font-mono-num text-xs font-bold text-slate-100">
            Faltan {(xpToNext - profile.current_xp).toLocaleString('es-AR')} exp.
          </span>
        </div>
      </div>

      {/* 1B. PERSONAJE CENTRAL: CHICHA EN BUENOS AIRES NOCTURNO */}
      <div className="neu-panel relative order-1 flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl p-4 sm:p-6 lg:order-2 lg:col-span-6">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
          style={{
            background: `linear-gradient(90deg, transparent, ${phase.accentHex}, #c084fc, transparent)`,
          }}
        />

        {/* Encabezado dinámico fuera de los SVG */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
              {profile.username}
            </h2>
            <span
              className={`font-mono-num rounded-md border px-2.5 py-0.5 text-[11px] font-bold tracking-wide ${phase.badgeClass}`}
            >
              Fase {phase.phaseNumber} · {phase.name}
            </span>
          </div>
          <span className="font-mono-num inline-flex items-center gap-1.5 text-[11px] text-slate-400">
            <Target className="h-3.5 w-3.5 text-[#00e5ff]" />
            Objetivo financiero activo
          </span>
        </div>

        {/* Escenario interactivo + Personaje pixel art por capas */}
        <ChichaStage
          activeState={chichaState}
          eventFeedback={eventFeedback}
          showStatePreviewControls={showStatePreviewControls}
          onPreviewStateChange={onPreviewStateChange}
          previewOverride={previewStateOverride}
        />

        {/* Progreso entre etapas */}
        <div className="mt-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-slate-200">{phase.headline}</span>
            {nextPhaseName ? (
              <span className="font-mono-num text-[11px] text-slate-400">
                Faltan{' '}
                <strong className="text-[#00ff9d]">{formatUsd(amountToNextPhase)}</strong> para{' '}
                <strong className="text-white">{nextPhaseName}</strong>
              </span>
            ) : (
              <span className="font-mono-num text-[11px] font-bold text-[#00ff9d]">
                Etapa de expansión alcanzada
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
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
                          boxShadow: `0 0 14px ${item.accentHex}1c`,
                        }
                      : undefined
                  }
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="font-mono-num text-[10px] font-bold uppercase"
                      style={{ color: isCurrent ? item.accentHex : '#94a3b8' }}
                    >
                      Fase 0{item.phaseNumber}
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
                  <div className="font-mono-num truncate text-[10px] text-slate-400">
                    {item.thresholdLabel}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* 2. DINERO DISPONIBLE Y PATRIMONIO NETO */}
      <div className="neu-panel relative order-3 flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl p-4 sm:p-5 lg:col-span-3">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] transition-all duration-500"
          style={{
            background: isPositiveNetWorth
              ? 'linear-gradient(90deg, transparent, #00ff9d, #00e5ff)'
              : 'linear-gradient(90deg, transparent, #ff2e55, #ff6b2b)',
          }}
        />

        <div className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-num text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Patrimonio neto
            </span>
            <Scale
              className={`h-4 w-4 ${isPositiveNetWorth ? 'text-[#00ff9d]' : 'text-[#ff2e55]'}`}
            />
          </div>

          <div className="neu-inset flex flex-col items-center justify-center rounded-xl px-3 py-5 text-center">
            <span className="font-mono-num text-[10px] uppercase tracking-wider text-slate-400">
              Liquidez + Activos − Deudas
            </span>
            <div
              className={`font-mono-num mt-2 text-3xl font-bold tracking-tight transition-colors duration-300 ${
                isPositiveNetWorth
                  ? 'text-[#00ff9d] drop-shadow-[0_0_16px_rgba(0,255,157,0.3)]'
                  : 'text-[#ff2e55] drop-shadow-[0_0_16px_rgba(255,46,85,0.3)]'
              }`}
            >
              {formatSignedUsd(netWorth)}
            </div>

            <span
              className={`font-mono-num mt-2.5 inline-flex items-center rounded-md border px-2.5 py-0.5 text-[10px] font-bold tracking-wider ${
                isPositiveNetWorth
                  ? 'border-[#00ff9d]/35 bg-[#00ff9d]/12 text-[#00ff9d]'
                  : 'border-[#ff2e55]/40 bg-[#ff2e55]/15 text-[#ff5c7c]'
              }`}
            >
              {isPositiveNetWorth ? 'Patrimonio positivo' : 'Patrimonio negativo'}
            </span>
          </div>

          {/* Dinero disponible real (Banco + Efectivo) */}
          <div className="neu-inset space-y-2 rounded-xl px-3.5 py-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-num flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
                <Wallet className="h-3.5 w-3.5 text-[#00e5ff]" />
                Dinero disponible
              </span>
              <span
                className={`font-mono-num text-sm font-bold ${
                  availableMoney >= 0 ? 'text-[#00e5ff]' : 'text-orange-400'
                }`}
              >
                {formatSignedUsd(availableMoney)}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.05] pt-1.5 font-mono-num text-[10px] text-slate-400">
              <span>Banco: {formatUsd(bankBalanceUsd)}</span>
              <span>Efectivo: {formatUsd(cashBalanceUsd)}</span>
              <button
                type="button"
                onClick={onOpenInitialSetup}
                className="cursor-pointer font-semibold text-[#00e5ff] hover:underline"
              >
                Ajustar
              </button>
            </div>
          </div>
        </div>

        {/* Desglose contable exacto (Stock + Flujo mensual separado) */}
        <div className="mt-4 space-y-2">
          <div className="neu-inset flex items-center justify-between rounded-xl px-3.5 py-2">
            <span className="font-mono-num text-[11px] text-slate-400">+ Liquidez</span>
            <span className="font-mono-num text-xs font-bold text-[#00e5ff]">
              {formatSignedUsd(totalLiquidity)}
            </span>
          </div>
          <div className="neu-inset flex items-center justify-between rounded-xl px-3.5 py-2">
            <span className="font-mono-num text-[11px] text-slate-400">+ Activos</span>
            <span className="font-mono-num text-xs font-bold text-[#00ff9d]">
              +{formatUsd(totalAssets)}
            </span>
          </div>
          <div className="neu-inset flex items-center justify-between rounded-xl px-3.5 py-2">
            <span className="font-mono-num text-[11px] text-slate-400">− Deudas</span>
            <span className="font-mono-num text-xs font-bold text-[#ff2e55]">
              -{formatUsd(totalDebt)}
            </span>
          </div>
          <div className="neu-inset flex items-center justify-between rounded-xl px-3.5 py-2">
            <span className="font-mono-num text-[11px] text-slate-400">Flujo del mes</span>
            <span
              className={`font-mono-num text-xs font-bold ${
                monthlyNetFlow >= 0 ? 'text-[#00ff9d]' : 'text-orange-400'
              }`}
            >
              {formatSignedUsd(monthlyNetFlow)}
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}
