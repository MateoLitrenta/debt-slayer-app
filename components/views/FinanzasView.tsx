'use client'

import Link from 'next/link'
import {
  ArrowRight,
  CalendarRange,
  CreditCard,
  Layers,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import CashFlowDeck from '@/components/CashFlowDeck'
import LiquidityPanel from '@/components/LiquidityPanel'
import MovementLog from '@/components/MovementLog'
import { buildAppRouteHref } from '@/lib/navigation'
import { formatArs, formatSignedUsd, formatUsd } from '@/lib/rpgLogic'
import type {
  CurrencyCode,
  DebtRow,
  ExpenseTemplateRow,
  IncomeSourceRow,
  RecurrenceFrequency,
  TransactionRow,
  UserJobRow,
  UserProjectRow,
} from '@/types/database'

interface FinanzasViewProps {
  currentSearch: string
  usdArsRate: number | null | undefined
  metrics: {
    bankBalanceArs: number
    cashBalanceArs: number
    totalLiquidityArs: number
    bankBalanceUsd: number
    cashBalanceUsd: number
    totalLiquidityUsd: number
    hasBankArsRegistered: boolean
    hasCashArsRegistered: boolean
    hasArsLiquidityRegistered: boolean
    hasBankUsdRegistered: boolean
    hasCashUsdRegistered: boolean
    hasUsdLiquidityRegistered: boolean
    hasLiquidityRegistered: boolean
    pendingRateForConsolidation: boolean
    consolidatedLiquidityUsd: number | null
    monthlyIncome: number
    monthlyExpenses: number
    monthlyIncomeArsUnconverted: number
    monthlyExpensesArsUnconverted: number
    monthlyIncomePendingRate: boolean
    monthlyExpensesPendingRate: boolean
    monthlyNetFlow: number
    hasIncomeRegistered: boolean
    hasExpenseRegistered: boolean
    hasMonthlyFlowRegistered: boolean
  }
  activeDebts: DebtRow[]
  incomeSources: IncomeSourceRow[]
  projects: UserProjectRow[]
  jobs: UserJobRow[]
  expenseTemplates: ExpenseTemplateRow[]
  transactions: TransactionRow[]
  onOpenInitialSetup: () => void
  onPayDebt: (debt: DebtRow) => void
  onSaveIncomeSource: (payload: {
    id?: string
    name: string
    amount: number
    currency: CurrencyCode
    frequency: RecurrenceFrequency
  }) => void
  onDeleteIncomeSource: (id: string) => void
  onRecordIncomeFromSource: (source: IncomeSourceRow) => void
  onSaveProject: (payload: { id?: string; name: string; description: string }) => void
  onToggleArchiveProject: (project: UserProjectRow) => void
  onDeleteProject: (id: string) => void
  onRecordIncomeForProject: (project: UserProjectRow) => void
  onRecordJobPayment: (job: UserJobRow) => void
  onSaveExpenseTemplate: (payload: {
    id?: string
    kind: 'variable' | 'fixed'
    name: string
    amount: number
    currency: CurrencyCode
    frequency?: RecurrenceFrequency | null
    due_day?: number | null
    category?: string | null
  }) => void
  onDeleteExpenseTemplate: (id: string) => void
  onRecordExpenseFromTemplate: (template: ExpenseTemplateRow) => void
  onOpenCustomIncome: () => void
  onOpenCustomExpense: () => void
}

export default function FinanzasView({
  currentSearch,
  usdArsRate,
  metrics,
  activeDebts,
  incomeSources,
  projects,
  jobs,
  expenseTemplates,
  transactions,
  onOpenInitialSetup,
  onPayDebt,
  onSaveIncomeSource,
  onDeleteIncomeSource,
  onRecordIncomeFromSource,
  onSaveProject,
  onToggleArchiveProject,
  onDeleteProject,
  onRecordIncomeForProject,
  onRecordJobPayment,
  onSaveExpenseTemplate,
  onDeleteExpenseTemplate,
  onRecordExpenseFromTemplate,
  onOpenCustomIncome,
  onOpenCustomExpense,
}: FinanzasViewProps) {
  const priorityDebt = activeDebts[0] ?? null
  const priorityRemaining = priorityDebt
    ? Math.max(0, Number(priorityDebt.total_amount) - Number(priorityDebt.paid_amount))
    : 0
  const deudasHref = buildAppRouteHref('mi-mundo', currentSearch, 'deudas')

  const monthlyIncomeDisplay = !metrics.hasIncomeRegistered
    ? 'Sin reg.'
    : metrics.monthlyIncomePendingRate && metrics.monthlyIncome === 0
      ? `+${formatArs(metrics.monthlyIncomeArsUnconverted)} (sin TC)`
      : metrics.monthlyIncomePendingRate
        ? `+${formatUsd(metrics.monthlyIncome)} + ${formatArs(metrics.monthlyIncomeArsUnconverted)}`
        : `+${formatUsd(metrics.monthlyIncome)}`

  const monthlyExpensesDisplay = !metrics.hasExpenseRegistered
    ? 'Sin reg.'
    : metrics.monthlyExpensesPendingRate && metrics.monthlyExpenses === 0
      ? `-${formatArs(metrics.monthlyExpensesArsUnconverted)} (sin TC)`
      : metrics.monthlyExpensesPendingRate
        ? `-${formatUsd(metrics.monthlyExpenses)} + ${formatArs(metrics.monthlyExpensesArsUnconverted)}`
        : `-${formatUsd(metrics.monthlyExpenses)}`

  const hasFlowPendingRate =
    metrics.monthlyIncomePendingRate || metrics.monthlyExpensesPendingRate
  const monthlyNetFlowDisplay = !metrics.hasMonthlyFlowRegistered
    ? 'Sin reg.'
    : hasFlowPendingRate && metrics.monthlyNetFlow === 0
      ? 'Pendiente TC'
      : hasFlowPendingRate
        ? `${formatSignedUsd(metrics.monthlyNetFlow)} + ARS`
        : formatSignedUsd(metrics.monthlyNetFlow)

  return (
    <div data-testid="view-finanzas" className="space-y-6">
      {/* Cabecera de sección MICRO */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/[0.06] pb-4">
        <div>
          <div className="font-mono-num inline-flex items-center gap-1.5 rounded-md border border-[#00ff9d]/35 bg-[#00ff9d]/10 px-2 py-0.5 text-[10px] font-bold tracking-[0.18em] text-[#00ff9d]">
            <Wallet className="h-3 w-3" />
            <span>MICRO // MIS FINANZAS</span>
          </div>
          <h2 className="font-display mt-2 text-2xl font-bold tracking-tight text-white">
            Gestión financiera cotidiana
          </h2>
          <p className="font-mono-num mt-0.5 text-xs text-slate-400">
            Dinero disponible, flujo de ingresos y gastos e historial de movimientos sobre el motor único
          </p>
        </div>

        {/* Resumen rápido del mes en Finanzas */}
        <div className="flex flex-wrap items-center gap-2 font-mono-num text-xs">
          <div className="rounded-xl border border-white/[0.07] bg-[#141821] px-3 py-2">
            <span className="text-[10px] uppercase text-slate-400">Ingresos mes </span>
            <span className={metrics.hasIncomeRegistered ? 'font-bold text-[#00e5ff]' : 'text-slate-500'}>
              {monthlyIncomeDisplay}
            </span>
          </div>
          <div className="rounded-xl border border-white/[0.07] bg-[#141821] px-3 py-2">
            <span className="text-[10px] uppercase text-slate-400">Gastos mes </span>
            <span className={metrics.hasExpenseRegistered ? 'font-bold text-[#ff5c7c]' : 'text-slate-500'}>
              {monthlyExpensesDisplay}
            </span>
          </div>
          <div className="rounded-xl border border-white/[0.07] bg-[#141821] px-3 py-2">
            <span className="text-[10px] uppercase text-slate-400">Balance mes </span>
            <span
              className={
                !metrics.hasMonthlyFlowRegistered
                  ? 'text-slate-500'
                  : hasFlowPendingRate && metrics.monthlyNetFlow === 0
                    ? 'font-bold text-amber-300'
                    : metrics.monthlyNetFlow >= 0
                      ? 'font-bold text-[#00ff9d]'
                      : 'font-bold text-orange-400'
              }
            >
              {monthlyNetFlowDisplay}
            </span>
          </div>
        </div>
      </div>

      {/* Navegación interna rápida de Finanzas */}
      <div className="flex flex-wrap items-center gap-2 font-mono-num text-[11px]">
        <a
          href="#disponible"
          className="rounded-lg border border-white/10 bg-[#141821] px-3 py-1.5 text-slate-300 transition hover:border-[#00e5ff]/50 hover:text-white"
        >
          Dinero disponible
        </a>
        <a
          href="#flujo"
          className="rounded-lg border border-white/10 bg-[#141821] px-3 py-1.5 text-slate-300 transition hover:border-[#00ff9d]/50 hover:text-white"
        >
          Ingresos y Gastos
        </a>
        <a
          href="#movimientos"
          className="rounded-lg border border-white/10 bg-[#141821] px-3 py-1.5 text-slate-300 transition hover:border-[#00ff9d]/50 hover:text-white"
        >
          Movimientos
        </a>
        <a
          href="#planificacion"
          className="rounded-lg border border-white/10 bg-[#141821] px-3 py-1.5 text-slate-300 transition hover:border-white/25 hover:text-white"
        >
          Planificación
        </a>
      </div>

      {/* 6.1 DINERO DISPONIBLE */}
      <div id="disponible" className="scroll-mt-20 space-y-3">
        <LiquidityPanel
          bankBalanceArs={metrics.bankBalanceArs}
          cashBalanceArs={metrics.cashBalanceArs}
          totalLiquidityArs={metrics.totalLiquidityArs}
          bankBalanceUsd={metrics.bankBalanceUsd}
          cashBalanceUsd={metrics.cashBalanceUsd}
          totalLiquidityUsd={metrics.totalLiquidityUsd}
          hasBankArsRegistered={metrics.hasBankArsRegistered}
          hasCashArsRegistered={metrics.hasCashArsRegistered}
          hasArsLiquidityRegistered={metrics.hasArsLiquidityRegistered}
          hasBankUsdRegistered={metrics.hasBankUsdRegistered}
          hasCashUsdRegistered={metrics.hasCashUsdRegistered}
          hasUsdLiquidityRegistered={metrics.hasUsdLiquidityRegistered}
          hasLiquidityRegistered={metrics.hasLiquidityRegistered}
          usdArsRate={usdArsRate}
          pendingRateForConsolidation={metrics.pendingRateForConsolidation}
          consolidatedLiquidityUsd={metrics.consolidatedLiquidityUsd}
          onOpenInitialSetup={onOpenInitialSetup}
        />

        {/* Acceso directo a deuda prioritaria desde Finanzas */}
        {priorityDebt && (
          <div className="neu-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#ff2e55]/25 px-4 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#ff2e55]/35 bg-[#ff2e55]/10 text-[#ff5c7c]">
                <CreditCard className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#ff6b85]">
                  Deuda prioritaria #1 · Pago directo desde caja
                </div>
                <div className="truncate text-xs font-semibold text-white">
                  {priorityDebt.name} · Pendiente {formatUsd(priorityRemaining)}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="finanzas-pay-priority-debt-btn"
                onClick={() => onPayDebt(priorityDebt)}
                className="btn-neon-primary cursor-pointer rounded-xl px-3 py-1.5 font-mono-num text-xs font-bold"
              >
                Pagar deuda
              </button>
              <Link
                href={deudasHref}
                className="font-mono-num inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#14171e] px-3 py-1.5 text-xs text-slate-300 hover:border-white/25 hover:text-white"
              >
                <span>Ver deudas</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* 6.3 & 6.4 INGRESOS Y GASTOS (MOTOR ÚNICO) */}
      <div id="flujo" className="scroll-mt-20 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-[#00e5ff]" />
            <TrendingDown className="h-4 w-4 text-[#ff5c7c]" />
            <h3 className="font-display text-base font-bold text-white">
              Ingresos y gastos operativos
            </h3>
          </div>
          <span className="font-mono-num text-[11px] text-slate-500">
            Ingresos esperados diferenciados de cobros confirmados
          </span>
        </div>

        <CashFlowDeck
          totalIncome={metrics.monthlyIncome}
          totalExpenses={metrics.monthlyExpenses}
          monthlyIncomeArsUnconverted={metrics.monthlyIncomeArsUnconverted}
          monthlyExpensesArsUnconverted={metrics.monthlyExpensesArsUnconverted}
          hasIncomeRegistered={metrics.hasIncomeRegistered}
          hasExpenseRegistered={metrics.hasExpenseRegistered}
          incomeSources={incomeSources}
          projects={projects}
          jobs={jobs}
          expenseTemplates={expenseTemplates}
          transactions={transactions}
          showProjects={false}
          onRecordJobPayment={onRecordJobPayment}
          onSaveIncomeSource={onSaveIncomeSource}
          onDeleteIncomeSource={onDeleteIncomeSource}
          onRecordIncomeFromSource={onRecordIncomeFromSource}
          onSaveProject={onSaveProject}
          onToggleArchiveProject={onToggleArchiveProject}
          onDeleteProject={onDeleteProject}
          onRecordIncomeForProject={onRecordIncomeForProject}
          onSaveExpenseTemplate={onSaveExpenseTemplate}
          onDeleteExpenseTemplate={onDeleteExpenseTemplate}
          onRecordExpenseFromTemplate={onRecordExpenseFromTemplate}
          onOpenCustomIncome={onOpenCustomIncome}
          onOpenCustomExpense={onOpenCustomExpense}
        />
      </div>

      {/* 6.2 MOVIMIENTOS CON FILTROS DE VISUALIZACIÓN */}
      <MovementLog entries={transactions} showExtendedFilters />

      {/* 6.5 PLANIFICACIÓN Y ESTADÍSTICAS (ARQUITECTURA PREPARADA SIN BOTONES NI GRÁFICOS FICTICIOS) */}
      <section
        id="planificacion"
        aria-label="Planificación y estadísticas"
        className="neu-panel scroll-mt-20 rounded-2xl border border-white/[0.06] p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300">
              <CalendarRange className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-white">
                Planificación y estadísticas
              </h3>
              <p className="font-mono-num text-[11px] text-slate-400">
                Arquitectura preparada para próximas etapas (sin datos ni controles simulados)
              </p>
            </div>
          </div>
          <span className="font-mono-num inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold text-slate-400">
            <Layers className="h-3 w-3" />
            Roadmap V1.4 – V1.5
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="neu-inset rounded-xl p-3.5">
            <div className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#00e5ff]">
              Próximo · V1.4
            </div>
            <div className="mt-1 text-xs font-semibold text-slate-200">
              Cuentas personalizadas, transferencias, categorías y conciliación
            </div>
            <p className="font-mono-num mt-1 text-[11px] text-slate-500">
              Múltiples bancos y billeteras virtuales con edición y conciliación exacta sobre el mismo motor financiero.
            </p>
          </div>
          <div className="neu-inset rounded-xl p-3.5">
            <div className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#00ff9d]">
              Planificado · V1.5
            </div>
            <div className="mt-1 text-xs font-semibold text-slate-200">
              Presupuestos, tarjetas con cuotas, calendario financiero y estadísticas
            </div>
            <p className="font-mono-num mt-1 text-[11px] text-slate-500">
              Análisis real por categoría y vencimientos sobre tus movimientos verificados.
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}
