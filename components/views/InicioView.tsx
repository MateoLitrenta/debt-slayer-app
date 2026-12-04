'use client'

import Link from 'next/link'
import {
  ArrowRight,
  Briefcase,
  CalendarClock,
  Compass,
  CreditCard,
  HeartPulse,
  Plus,
  Scale,
  Sparkles,
  Target,
  Terminal,
  TrendingDown,
  TrendingUp,
  Wallet,
  Zap,
} from 'lucide-react'
import ChichaStage from '@/components/chicha/ChichaStage'
import type { ChichaState } from '@/components/chicha/types'
import {
  buildAppRouteHref,
  computeUpcomingExpenseCommitments,
} from '@/lib/navigation'
import {
  computeJobsSummary,
  formatArs,
  formatCurrencyAmount,
  formatLogDateTime,
  formatSignedArs,
  formatSignedUsd,
  formatUsd,
  getPlayerRank,
  getXpToNextLevel,
  type LifePhaseMeta,
} from '@/lib/rpgLogic'
import type {
  DebtRow,
  ExpenseTemplateRow,
  IncomeSourceRow,
  ProfileRow,
  TransactionRow,
  UserJobRow,
} from '@/types/database'

interface InicioViewProps {
  currentSearch: string
  profile: ProfileRow
  chichaState: ChichaState
  previewStateOverride: ChichaState | null
  onPreviewStateChange: (state: ChichaState | null) => void
  showStatePreviewControls: boolean
  financialHealth: number | null
  eventFeedback: {
    id: number
    kind: 'positive' | 'warning' | 'levelUp'
    label: string
  } | null
  metrics: {
    hasArsLiquidityRegistered: boolean
    hasUsdLiquidityRegistered: boolean
    hasLiquidityRegistered: boolean
    hasDebtsRegistered: boolean
    hasIncomeRegistered: boolean
    hasExpenseRegistered: boolean
    hasFinancialData: boolean
    totalLiquidityArs: number
    totalLiquidityUsd: number
    totalDebt: number
    monthlyIncome: number
    monthlyExpenses: number
    monthlyIncomeArsUnconverted: number
    monthlyExpensesArsUnconverted: number
    monthlyIncomePendingRate: boolean
    monthlyExpensesPendingRate: boolean
    netWorth: number
    debtPaidPct: number | null
    phase: LifePhaseMeta | null
    amountToNextPhase: number | null
    nextPhaseName: string | null
    pendingRateForConsolidation: boolean
  }
  activeDebts: DebtRow[]
  jobs: UserJobRow[]
  incomeSources: IncomeSourceRow[]
  expenseTemplates: ExpenseTemplateRow[]
  recentTransactions: TransactionRow[]
  onOpenRegister: () => void
  onOpenInitialSetup: () => void
  onPayDebt: (debt: DebtRow) => void
  onRecordJobPayment: (job: UserJobRow) => void
}

export default function InicioView({
  currentSearch,
  profile,
  chichaState,
  previewStateOverride,
  onPreviewStateChange,
  showStatePreviewControls,
  financialHealth,
  eventFeedback,
  metrics,
  activeDebts,
  jobs,
  incomeSources,
  expenseTemplates,
  recentTransactions,
  onOpenRegister,
  onOpenInitialSetup,
  onPayDebt,
  onRecordJobPayment,
}: InicioViewProps) {
  const rank = getPlayerRank(profile.current_level)
  const xpToNext = Math.max(1, getXpToNextLevel(profile.current_level))
  const safeXp = Math.max(0, Number(profile.current_xp) || 0)
  const xpPercent = Math.max(0, Math.min(100, Math.round((safeXp / xpToNext) * 100)))
  const stageAccentHex = metrics.phase?.accentHex ?? '#00e5ff'

  const priorityDebt = activeDebts[0] ?? null
  const priorityDebtRemaining = priorityDebt
    ? Math.max(0, Number(priorityDebt.total_amount) - Number(priorityDebt.paid_amount))
    : 0

  const jobsSummary = computeJobsSummary(jobs)
  const upcomingCommitments = computeUpcomingExpenseCommitments(expenseTemplates).slice(0, 4)
  const recentFive = recentTransactions.slice(0, 5)

  const finanzasHref = buildAppRouteHref('finanzas', currentSearch)
  const miMundoHref = buildAppRouteHref('mi-mundo', currentSearch)
  const deudasHref = buildAppRouteHref('mi-mundo', currentSearch, 'deudas')
  const movimientosHref = buildAppRouteHref('finanzas', currentSearch, 'movimientos')

  const monthlyIncomeDisplay = !metrics.hasIncomeRegistered
    ? 'Sin registrar'
    : metrics.monthlyIncomePendingRate && metrics.monthlyIncome === 0
      ? `+${formatArs(metrics.monthlyIncomeArsUnconverted)} (sin TC)`
      : metrics.monthlyIncomePendingRate
        ? `+${formatUsd(metrics.monthlyIncome)} + ${formatArs(metrics.monthlyIncomeArsUnconverted)}`
        : `+${formatUsd(metrics.monthlyIncome)}`

  const monthlyExpensesDisplay = !metrics.hasExpenseRegistered
    ? 'Sin registrar'
    : metrics.monthlyExpensesPendingRate && metrics.monthlyExpenses === 0
      ? `-${formatArs(metrics.monthlyExpensesArsUnconverted)} (sin TC)`
      : metrics.monthlyExpensesPendingRate
        ? `-${formatUsd(metrics.monthlyExpenses)} + ${formatArs(metrics.monthlyExpensesArsUnconverted)}`
        : `-${formatUsd(metrics.monthlyExpenses)}`

  return (
    <div data-testid="view-inicio" className="space-y-6">
      {/* 5.1 PERSONAJE CHICHA Y EVOLUCIÓN (PROTAGONISTA) */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12 xl:items-stretch">
        {/* Escenario interactivo + CHICHA (exacto sin rediseñar) */}
        <div className="neu-panel relative flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl p-4 sm:p-5 xl:col-span-7">
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
            style={{
              background: `linear-gradient(90deg, transparent, ${stageAccentHex}, #c084fc, transparent)`,
            }}
          />

          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
                {profile.username.toUpperCase()}
              </h2>
              {metrics.phase ? (
                <span
                  className={`font-mono-num rounded-md border px-2.5 py-0.5 text-[11px] font-bold tracking-wide ${metrics.phase.badgeClass}`}
                >
                  Fase {metrics.phase.phaseNumber} · {metrics.phase.name}
                </span>
              ) : (
                <span className="font-mono-num rounded-md border border-slate-500/35 bg-slate-500/10 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-slate-300">
                  Partida nueva · Pendiente
                </span>
              )}
            </div>
            <span className="font-mono-num inline-flex items-center gap-1.5 text-[11px] text-slate-400">
              <Target className="h-3.5 w-3.5 text-[#00e5ff]" />
              {metrics.phase ? metrics.phase.shortName : 'Sin evaluar'}
            </span>
          </div>

          <ChichaStage
            activeState={chichaState}
            eventFeedback={eventFeedback}
            showStatePreviewControls={showStatePreviewControls}
            onPreviewStateChange={onPreviewStateChange}
            previewOverride={previewStateOverride}
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 font-mono-num text-[11px] text-slate-400">
            <span>
              {metrics.phase
                ? metrics.phase.headline
                : 'Registrá tu primer movimiento para iniciar tu evaluación real'}
            </span>
            {metrics.phase && metrics.nextPhaseName && metrics.amountToNextPhase !== null && (
              <span>
                Faltan <strong className="text-[#00ff9d]">{formatUsd(metrics.amountToNextPhase)}</strong>{' '}
                para <strong className="text-white">{metrics.nextPhaseName}</strong>
              </span>
            )}
          </div>
        </div>

        {/* Estado de progresión compacto + Accesos rápidos */}
        <div className="neu-panel relative flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl p-4 sm:p-5 xl:col-span-5">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#00e5ff] via-[#00ff9d] to-transparent opacity-80" />

          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl border border-[#00ff9d]/40 bg-gradient-to-br from-[#00ff9d]/15 via-[#131820] to-[#00e5ff]/10">
                  <span className="font-mono-num text-[9px] font-semibold uppercase tracking-widest text-[#00ff9d]/85">
                    Nivel
                  </span>
                  <span className="font-mono-num text-2xl font-bold leading-none text-white">
                    {String(profile.current_level).padStart(2, '0')}
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="font-mono-num text-[10px] uppercase tracking-wider text-[#00e5ff]">
                    {rank.code} · Evolución
                  </div>
                  <h3 className="font-display truncate text-lg font-bold text-white">
                    {rank.title}
                  </h3>
                  <p className="font-mono-num text-[11px] text-slate-400">
                    {metrics.debtPaidPct === null
                      ? 'Sin deudas registradas'
                      : `Deuda pagada: ${metrics.debtPaidPct}%`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenRegister}
                className="font-mono-num inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-[#00ff9d]/50 bg-[#00ff9d]/15 px-3 py-2 text-xs font-bold text-[#00ff9d] transition hover:border-[#00ff9d] hover:bg-[#00ff9d]/25"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Registrar</span>
              </button>
            </div>

            {/* Experiencia */}
            <div className="neu-inset rounded-xl p-3">
              <div className="mb-1.5 flex items-center justify-between font-mono-num text-[11px]">
                <span className="flex items-center gap-1.5 font-semibold text-slate-300">
                  <Zap className="h-3.5 w-3.5 text-[#00ff9d]" />
                  Experiencia
                </span>
                <span className="font-bold text-[#00ff9d]">
                  {safeXp.toLocaleString('es-AR')} / {xpToNext.toLocaleString('es-AR')} ({xpPercent}%)
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#090b0f] ring-1 ring-white/[0.06]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#00e5ff] via-[#00ff9d] to-[#74ffc8] transition-all duration-700"
                  style={{ width: `${xpPercent > 0 ? Math.max(3, xpPercent) : 0}%` }}
                />
              </div>
            </div>

            {/* Salud financiera */}
            <div className="neu-inset rounded-xl p-3">
              <div className="mb-1.5 flex items-center justify-between font-mono-num text-[11px]">
                <span className="flex items-center gap-1.5 font-semibold text-slate-300">
                  <HeartPulse className="h-3.5 w-3.5 text-[#00e5ff]" />
                  Salud financiera
                </span>
                <span className="font-bold text-slate-200">
                  {financialHealth === null ? 'Pendiente' : `${financialHealth}/100`}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#090b0f] ring-1 ring-white/[0.06]">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    financialHealth === null
                      ? 'bg-slate-600'
                      : financialHealth > 65
                        ? 'bg-gradient-to-r from-[#00e5ff] to-[#00ff9d]'
                        : financialHealth > 35
                          ? 'bg-gradient-to-r from-amber-500 to-yellow-300'
                          : 'bg-gradient-to-r from-[#ff2e55] to-orange-400'
                  }`}
                  style={{ width: `${financialHealth !== null ? Math.max(4, financialHealth) : 0}%` }}
                />
              </div>
            </div>
          </div>

          {/* 5.4 Accesos directos a MICRO y MACRO */}
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Link
              href={finanzasHref}
              data-testid="inicio-goto-finanzas"
              className="group flex items-center justify-between gap-2 rounded-xl border border-[#00ff9d]/30 bg-[#00ff9d]/[0.06] px-3.5 py-3 transition hover:border-[#00ff9d]/70 hover:bg-[#00ff9d]/12"
            >
              <div className="min-w-0">
                <div className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#00ff9d]">
                  MICRO
                </div>
                <div className="text-sm font-bold text-white">Ir a Finanzas</div>
                <div className="font-mono-num truncate text-[10px] text-slate-400">
                  Saldos, movimientos y flujo
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-[#00ff9d] transition group-hover:translate-x-0.5" />
            </Link>

            <Link
              href={miMundoHref}
              data-testid="inicio-goto-mi-mundo"
              className="group flex items-center justify-between gap-2 rounded-xl border border-[#ff2e55]/30 bg-[#ff2e55]/[0.06] px-3.5 py-3 transition hover:border-[#ff2e55]/70 hover:bg-[#ff2e55]/12"
            >
              <div className="min-w-0">
                <div className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#ff6b85]">
                  MACRO
                </div>
                <div className="text-sm font-bold text-white">Ir a Mi mundo</div>
                <div className="font-mono-num truncate text-[10px] text-slate-400">
                  Patrimonio, deudas y carrera
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-[#ff6b85] transition group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* 5.2 RESUMEN FINANCIERO COMPACTO (DATOS REALES ÚNICAMENTE) */}
      <section aria-label="Resumen financiero" data-testid="inicio-financial-summary">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-white">Resumen financiero</h2>
          <button
            type="button"
            onClick={onOpenInitialSetup}
            className="font-mono-num cursor-pointer text-[11px] font-semibold text-[#00e5ff] hover:underline"
          >
            {metrics.hasLiquidityRegistered ? 'Ajustar saldos' : 'Cargar saldos iniciales'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {/* Liquidez ARS */}
          <Link
            href={finanzasHref}
            className="neu-panel group rounded-2xl p-4 transition hover:border-sky-400/40"
          >
            <div className="flex items-center justify-between font-mono-num text-[10px] uppercase tracking-wider text-sky-300">
              <span>Liquidez ARS</span>
              <Wallet className="h-3.5 w-3.5" />
            </div>
            <div
              data-testid="inicio-kpi-ars"
              className={`font-mono-num mt-2 text-xl font-bold ${
                !metrics.hasArsLiquidityRegistered
                  ? 'text-slate-500'
                  : metrics.totalLiquidityArs >= 0
                    ? 'text-sky-300'
                    : 'text-orange-400'
              }`}
            >
              {metrics.hasArsLiquidityRegistered
                ? formatSignedArs(metrics.totalLiquidityArs)
                : 'Sin registrar'}
            </div>
            <p className="font-mono-num mt-1 text-[10px] text-slate-500">
              Banco + Efectivo nominal en pesos
            </p>
          </Link>

          {/* Liquidez USD */}
          <Link
            href={finanzasHref}
            className="neu-panel group rounded-2xl p-4 transition hover:border-[#00ff9d]/40"
          >
            <div className="flex items-center justify-between font-mono-num text-[10px] uppercase tracking-wider text-[#00ff9d]">
              <span>Liquidez USD</span>
              <Wallet className="h-3.5 w-3.5" />
            </div>
            <div
              data-testid="inicio-kpi-usd"
              className={`font-mono-num mt-2 text-xl font-bold ${
                !metrics.hasUsdLiquidityRegistered
                  ? 'text-slate-500'
                  : metrics.totalLiquidityUsd >= 0
                    ? 'text-[#00ff9d]'
                    : 'text-orange-400'
              }`}
            >
              {metrics.hasUsdLiquidityRegistered
                ? formatSignedUsd(metrics.totalLiquidityUsd)
                : 'Sin registrar'}
            </div>
            <p className="font-mono-num mt-1 text-[10px] text-slate-500">
              Banco + Efectivo nominal en dólares
            </p>
          </Link>

          {/* Patrimonio neto */}
          <Link
            href={miMundoHref}
            className="neu-panel group rounded-2xl p-4 transition hover:border-[#00e5ff]/40"
          >
            <div className="flex items-center justify-between font-mono-num text-[10px] uppercase tracking-wider text-slate-400">
              <span>Patrimonio neto</span>
              <Scale className="h-3.5 w-3.5 text-[#00e5ff]" />
            </div>
            <div
              data-testid="inicio-kpi-networth"
              className={`font-mono-num mt-2 text-xl font-bold ${
                !metrics.hasFinancialData
                  ? 'text-slate-500'
                  : metrics.netWorth >= 0
                    ? 'text-[#00ff9d]'
                    : 'text-[#ff5c7c]'
              }`}
            >
              {metrics.hasFinancialData ? formatSignedUsd(metrics.netWorth) : 'Sin registrar'}
            </div>
            <p className="font-mono-num mt-1 text-[10px] text-slate-500">
              {metrics.pendingRateForConsolidation
                ? 'Cotización pendiente para ARS'
                : 'Liquidez + Activos − Deudas'}
            </p>
          </Link>

          {/* Deudas pendientes */}
          <Link
            href={deudasHref}
            className="neu-panel group rounded-2xl p-4 transition hover:border-[#ff2e55]/40"
          >
            <div className="flex items-center justify-between font-mono-num text-[10px] uppercase tracking-wider text-[#ff6b85]">
              <span>Deudas pendientes</span>
              <CreditCard className="h-3.5 w-3.5" />
            </div>
            <div
              data-testid="inicio-kpi-debt"
              className={`font-mono-num mt-2 text-xl font-bold ${
                metrics.hasDebtsRegistered ? 'text-[#ff5c7c]' : 'text-slate-500'
              }`}
            >
              {metrics.hasDebtsRegistered ? formatUsd(metrics.totalDebt) : 'Sin registrar'}
            </div>
            <p className="font-mono-num mt-1 truncate text-[10px] text-slate-500">
              {priorityDebt
                ? `Prioridad #1: ${priorityDebt.name}`
                : 'Sin deudas activas'}
            </p>
          </Link>
        </div>

        {/* Flujo del período (Ingresos y Gastos del mes) */}
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="neu-panel flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#00e5ff]/35 bg-[#00e5ff]/10 text-[#00e5ff]">
                <TrendingUp className="h-4 w-4" />
              </div>
              <div>
                <div className="font-mono-num text-[10px] uppercase tracking-wider text-slate-400">
                  Ingresos del período
                </div>
                <div
                  data-testid="inicio-kpi-income"
                  className={`font-mono-num text-base font-bold ${
                    metrics.hasIncomeRegistered ? 'text-[#00e5ff]' : 'text-slate-500'
                  }`}
                >
                  {monthlyIncomeDisplay}
                </div>
              </div>
            </div>
            <Link
              href={finanzasHref}
              className="font-mono-num text-[11px] font-semibold text-[#00e5ff] hover:underline"
            >
              Ver Finanzas →
            </Link>
          </div>

          <div className="neu-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#ff2e55]/35 bg-[#ff2e55]/10 text-[#ff5c7c]">
                <TrendingDown className="h-4 w-4" />
              </div>
              <div>
                <div className="font-mono-num text-[10px] uppercase tracking-wider text-slate-400">
                  Gastos del período
                </div>
                <div
                  data-testid="inicio-kpi-expenses"
                  className={`font-mono-num text-base font-bold ${
                    metrics.hasExpenseRegistered ? 'text-[#ff5c7c]' : 'text-slate-500'
                  }`}
                >
                  {monthlyExpensesDisplay}
                </div>
              </div>
            </div>
            <Link
              href={finanzasHref}
              className="font-mono-num text-[11px] font-semibold text-[#ff6b85] hover:underline"
            >
              Ver gastos →
            </Link>
          </div>
        </div>
      </section>

      {/* 5.3 MI SITUACIÓN HOY */}
      <section aria-label="Mi situación hoy" className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Deuda prioritaria + Próximos cobros y compromisos */}
        <div className="space-y-4 lg:col-span-6">
          {/* Próxima deuda prioritaria (compromiso pendiente real) */}
          <div className="neu-panel rounded-2xl p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <CreditCard className="h-4 w-4 text-[#ff5c7c]" />
                <h3 className="font-display text-sm font-bold text-white">
                  Deuda prioritaria (#1)
                </h3>
                <span className="font-mono-num rounded border border-[#ff2e55]/35 bg-[#ff2e55]/10 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#ff6b85]">
                  Pendiente real
                </span>
              </div>
              <Link
                href={deudasHref}
                className="font-mono-num text-[11px] text-slate-400 hover:text-white"
              >
                Ver todas ({activeDebts.length}) →
              </Link>
            </div>

            {priorityDebt ? (
              <div className="neu-inset flex flex-wrap items-center justify-between gap-3 rounded-xl p-3.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num rounded border border-[#ff2e55]/45 bg-[#ff2e55]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#ff6b85]">
                      #1
                    </span>
                    <span className="truncate text-sm font-bold text-white">
                      {priorityDebt.name}
                    </span>
                  </div>
                  <div className="font-mono-num mt-1 text-xs text-slate-400">
                    Pendiente:{' '}
                    <strong className="text-[#ff5c7c]">{formatUsd(priorityDebtRemaining)}</strong>
                    {priorityDebt.currency === 'ARS' && priorityDebt.original_amount ? (
                      <span className="ml-1.5 text-[10px] text-slate-500">
                        ({formatArs(priorityDebt.original_amount)})
                      </span>
                    ) : null}
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="inicio-pay-priority-debt-btn"
                  onClick={() => onPayDebt(priorityDebt)}
                  className="btn-neon-primary cursor-pointer rounded-xl px-3.5 py-2 font-mono-num text-xs font-bold"
                >
                  Pagar deuda
                </button>
              </div>
            ) : (
              <div className="neu-inset rounded-xl px-4 py-4 font-mono-num text-xs text-slate-500">
                Sin deudas activas registradas.
              </div>
            )}
          </div>

          {/* Cobros y compromisos previstos (sin estado de pago mensual individual en V1.3) */}
          <div className="neu-panel rounded-2xl p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-[#00e5ff]" />
                <h3 className="font-display text-sm font-bold text-white">
                  Cobros y compromisos previstos
                </h3>
              </div>
              <span className="font-mono-num rounded border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-300">
                Previstos
              </span>
            </div>
            <p className="mb-3 font-mono-num text-[10px] text-slate-500">
              Referencias según tus trabajos y gastos fijos cargados · No indican pagos impagos confirmados
            </p>

            {jobsSummary.upcomingPayDates.length === 0 &&
            upcomingCommitments.length === 0 ? (
              <div className="neu-inset rounded-xl px-4 py-4 font-mono-num text-xs text-slate-400">
                {incomeSources.length > 0
                  ? `Tenés ${incomeSources.length} ${incomeSources.length === 1 ? 'fuente de ingreso frecuente' : 'fuentes de ingreso frecuente'} en Finanzas, sin fechas fijas de cobro ni vencimientos cargados.`
                  : 'Todavía no registraste fechas de cobro ni gastos fijos con vencimiento.'}
              </div>
            ) : (
              <div className="space-y-2.5">
                {jobsSummary.upcomingPayDates.slice(0, 3).map((item) => {
                  const matchedJob = jobs.find((j) => j.id === item.jobId)
                  return (
                    <div
                      key={item.jobId}
                      className="neu-inset flex items-center justify-between gap-2 rounded-xl px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <Briefcase className="h-3.5 w-3.5 shrink-0 text-[#00ff9d]" />
                          <span className="truncate text-xs font-bold text-white">
                            {item.employer}
                          </span>
                          <span className="font-mono-num rounded bg-[#00ff9d]/12 px-1 py-0.5 text-[9px] text-[#00ff9d]">
                            Cobro previsto
                          </span>
                        </div>
                        <div className="font-mono-num text-[10px] text-slate-400">
                          Día {item.effectiveDay} ·{' '}
                          {item.daysUntil === 0 ? 'Hoy' : `En ${item.daysUntil} días`} ·{' '}
                          {formatCurrencyAmount(item.amount, item.currency)}
                        </div>
                      </div>
                      {matchedJob && (
                        <button
                          type="button"
                          onClick={() => onRecordJobPayment(matchedJob)}
                          className="font-mono-num shrink-0 cursor-pointer rounded-lg border border-[#00ff9d]/40 bg-[#00ff9d]/12 px-2.5 py-1 text-[10px] font-bold text-[#00ff9d] hover:bg-[#00ff9d]/22"
                        >
                          Cobrar
                        </button>
                      )}
                    </div>
                  )
                })}

                {upcomingCommitments.map((c) => (
                  <div
                    key={c.templateId}
                    className="neu-inset flex items-center justify-between gap-2 rounded-xl px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-semibold text-slate-200">{c.name}</span>
                        <span className="font-mono-num rounded bg-amber-400/12 px-1 py-0.5 text-[9px] text-amber-300">
                          Previsto
                        </span>
                      </div>
                      <div className="font-mono-num text-[10px] text-slate-400">
                        Fecha prevista día {c.effectiveDay} ·{' '}
                        {c.daysUntil === 0 ? 'Hoy' : `En ${c.daysUntil} días`}
                      </div>
                    </div>
                    <span className="font-mono-num shrink-0 text-xs font-bold text-[#ff6b85]">
                      {formatCurrencyAmount(c.amount, c.currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Movimientos recientes */}
        <div className="neu-panel flex flex-col justify-between rounded-2xl p-4 sm:p-5 lg:col-span-6">
          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Terminal className="h-4 w-4 text-[#00ff9d]" />
                <h3 className="font-display text-sm font-bold text-white">
                  Movimientos recientes
                </h3>
              </div>
              <Link
                href={movimientosHref}
                className="font-mono-num text-[11px] font-semibold text-[#00ff9d] hover:underline"
              >
                Ver historial →
              </Link>
            </div>

            {recentFive.length === 0 ? (
              <div className="neu-inset rounded-xl px-4 py-8 text-center font-mono-num text-xs text-slate-500">
                Partida nueva · Todavía no hay movimientos registrados.
              </div>
            ) : (
              <div className="space-y-2">
                {recentFive.map((tx) => (
                  <div
                    key={tx.id}
                    className="neu-inset flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 font-mono-num text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-slate-200">{tx.description}</div>
                      <div className="text-[10px] text-slate-400">
                        {formatLogDateTime(tx.created_at)}
                      </div>
                    </div>
                    <span className="shrink-0 font-bold text-slate-200">
                      {tx.type === 'workout_checkin' || tx.type === 'habit_xp'
                        ? `+${Math.round(Number(tx.amount) || 0)} XP`
                        : tx.type === 'weight_update'
                          ? `${Number(tx.amount).toFixed(1)} kg`
                          : tx.currency === 'ARS' &&
                              tx.original_amount !== null &&
                              tx.original_amount !== undefined
                            ? formatArs(Number(tx.original_amount))
                            : formatUsd(Number(tx.amount) || 0)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3 font-mono-num text-[10px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3 w-3 text-[#00e5ff]" />
              Motor financiero único MICRO + MACRO
            </span>
            <Link
              href={miMundoHref}
              className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
            >
              <Compass className="h-3 w-3 text-[#ff6b85]" />
              Explorar Mi mundo
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
