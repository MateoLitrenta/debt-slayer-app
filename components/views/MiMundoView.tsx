'use client'

import Link from 'next/link'
import {
  Briefcase,
  Building2,
  Compass,
  CreditCard,
  Plus,
  Scale,
  ShieldCheck,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react'
import AssetsPanel from '@/components/AssetsPanel'
import DebtCard from '@/components/DebtCard'
import JobsPanel, { type SaveJobPayload } from '@/components/JobsPanel'
import PhysicalStatusPanel from '@/components/PhysicalStatusPanel'
import ProgressionChart from '@/components/ProgressionChart'
import ProjectsPanel from '@/components/ProjectsPanel'
import ChichaStage from '@/components/chicha/ChichaStage'
import type { ChichaState } from '@/components/chicha/types'
import { buildAppRouteHref } from '@/lib/navigation'
import {
  LIFE_PHASES,
  formatSignedUsd,
  formatUsd,
  getPlayerRank,
  getXpToNextLevel,
  type LifePhaseMeta,
} from '@/lib/rpgLogic'
import type {
  AssetRow,
  CustomHabitRow,
  DebtRow,
  PhysicalStatsRow,
  ProfileRow,
  ProgressionPoint,
  TransactionRow,
  UserJobRow,
  UserProjectRow,
} from '@/types/database'

interface MiMundoViewProps {
  currentSearch: string
  profile: ProfileRow
  chichaState: ChichaState
  previewStateOverride: ChichaState | null
  onPreviewStateChange: (state: ChichaState | null) => void
  showStatePreviewControls: boolean
  eventFeedback: {
    id: number
    kind: 'positive' | 'warning' | 'levelUp'
    label: string
  } | null
  metrics: {
    hasLiquidityRegistered: boolean
    hasAssetsRegistered: boolean
    hasDebtsRegistered: boolean
    hasFinancialData: boolean
    pendingRateForConsolidation: boolean
    totalLiquidity: number
    totalAssets: number
    totalDebt: number
    netWorth: number
    debtPaidPct: number | null
    phase: LifePhaseMeta | null
    amountToNextPhase: number | null
    nextPhaseName: string | null
  }
  progression: ProgressionPoint[]
  debts: DebtRow[]
  activeDebts: DebtRow[]
  paidDebts: DebtRow[]
  assets: AssetRow[]
  jobs: UserJobRow[]
  projects: UserProjectRow[]
  transactions: TransactionRow[]
  physical: PhysicalStatsRow
  energyPct: number | null
  customHabits: CustomHabitRow[]
  draggingDebtId: string | null
  dragOverDebtId: string | null
  paymentEffect: {
    id: number
    debtId: string
    amount: number
    kind: 'payment' | 'increase'
  } | null
  openJobFormNonce: number
  openProjectFormNonce: number
  onConsumeJobFormNonce?: () => void
  onConsumeProjectFormNonce?: () => void
  onMoveDebtUp: (id: string) => void
  onMoveDebtDown: (id: string) => void
  onDragStartDebt: (id: string) => void
  onDragOverDebt: (id: string) => void
  onDropDebt: (targetId: string) => void
  onDragEndDebt: () => void
  onPayDebt: (debt: DebtRow) => void
  onIncreaseDebt: (debt: DebtRow) => void
  onOpenAddDebt: () => void
  onOpenAddAsset: () => void
  onUpdateAssetValue: (assetId: string, newValue: number) => void
  onDeleteAsset: (assetId: string) => void
  onSaveJob: (payload: SaveJobPayload) => void
  onToggleJobStatus: (job: UserJobRow) => void
  onDeleteJob: (jobId: string) => void
  onRecordJobPayment: (job: UserJobRow) => void
  onSaveProject: (payload: { id?: string; name: string; description: string }) => void
  onToggleArchiveProject: (project: UserProjectRow) => void
  onDeleteProject: (id: string) => void
  onRecordIncomeForProject: (project: UserProjectRow) => void
  onSaveCustomHabit: (payload: {
    id?: string
    name: string
    counts_as_workout: boolean
    xp_reward: number
  }) => void
  onDeleteCustomHabit: (id: string) => void
  onTriggerCustomHabit: (habit: CustomHabitRow) => void
  onResetWeek: () => void
  onUpdateWeight: (currentKg: number, targetKg: number) => void
}

export default function MiMundoView({
  currentSearch,
  profile,
  chichaState,
  previewStateOverride,
  onPreviewStateChange,
  showStatePreviewControls,
  eventFeedback,
  metrics,
  progression,
  debts,
  activeDebts,
  paidDebts,
  assets,
  jobs,
  projects,
  transactions,
  physical,
  energyPct,
  customHabits,
  draggingDebtId,
  dragOverDebtId,
  paymentEffect,
  openJobFormNonce,
  openProjectFormNonce,
  onConsumeJobFormNonce,
  onConsumeProjectFormNonce,
  onMoveDebtUp,
  onMoveDebtDown,
  onDragStartDebt,
  onDragOverDebt,
  onDropDebt,
  onDragEndDebt,
  onPayDebt,
  onIncreaseDebt,
  onOpenAddDebt,
  onOpenAddAsset,
  onUpdateAssetValue,
  onDeleteAsset,
  onSaveJob,
  onToggleJobStatus,
  onDeleteJob,
  onRecordJobPayment,
  onSaveProject,
  onToggleArchiveProject,
  onDeleteProject,
  onRecordIncomeForProject,
  onSaveCustomHabit,
  onDeleteCustomHabit,
  onTriggerCustomHabit,
  onResetWeek,
  onUpdateWeight,
}: MiMundoViewProps) {
  const rank = getPlayerRank(profile.current_level)
  const xpToNext = Math.max(1, getXpToNextLevel(profile.current_level))
  const safeXp = Math.max(0, Number(profile.current_xp) || 0)
  const xpPercent = Math.max(0, Math.min(100, Math.round((safeXp / xpToNext) * 100)))
  const phaseList = [LIFE_PHASES.survival, LIFE_PHASES.rowing, LIFE_PHASES.expansion]
  const stageAccentHex = metrics.phase?.accentHex ?? '#00e5ff'
  const orderedDebts = [...activeDebts, ...paidDebts]
  const finanzasHref = buildAppRouteHref('finanzas', currentSearch)

  return (
    <div data-testid="view-mi-mundo" className="space-y-7">
      {/* Cabecera MACRO RPG */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/[0.06] pb-4">
        <div>
          <div className="font-mono-num inline-flex items-center gap-1.5 rounded-md border border-[#ff2e55]/40 bg-[#ff2e55]/12 px-2 py-0.5 text-[10px] font-bold tracking-[0.18em] text-[#ff6b85]">
            <Compass className="h-3 w-3" />
            <span>MACRO // MI MUNDO</span>
          </div>
          <h2 className="font-display mt-2 text-2xl font-bold tracking-tight text-white">
            Evolución patrimonial, carrera y progreso real
          </h2>
          <p className="font-mono-num mt-0.5 text-xs text-slate-400">
            Tu mundo RPG impulsado exclusivamente por acontecimientos reales registrados en el motor único
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono-num text-[11px]">
          <a
            href="#evolucion"
            className="rounded-lg border border-white/10 bg-[#141821] px-2.5 py-1.5 text-slate-300 hover:border-[#00e5ff]/50 hover:text-white"
          >
            Evolución
          </a>
          <a
            href="#patrimonio"
            className="rounded-lg border border-white/10 bg-[#141821] px-2.5 py-1.5 text-slate-300 hover:border-[#00ff9d]/50 hover:text-white"
          >
            Patrimonio
          </a>
          <a
            href="#deudas"
            className="rounded-lg border border-white/10 bg-[#141821] px-2.5 py-1.5 text-slate-300 hover:border-[#ff2e55]/50 hover:text-white"
          >
            Deudas
          </a>
          <a
            href="#activos"
            className="rounded-lg border border-white/10 bg-[#141821] px-2.5 py-1.5 text-slate-300 hover:border-[#00ff9d]/50 hover:text-white"
          >
            Activos
          </a>
          <a
            href="#carrera"
            className="rounded-lg border border-white/10 bg-[#141821] px-2.5 py-1.5 text-slate-300 hover:border-[#00e5ff]/50 hover:text-white"
          >
            Carrera
          </a>
          <a
            href="#habitos"
            className="rounded-lg border border-white/10 bg-[#141821] px-2.5 py-1.5 text-slate-300 hover:border-sky-400/50 hover:text-white"
          >
            Hábitos
          </a>
        </div>
      </div>

      {/* 7.1 MI EVOLUCIÓN: CHICHA + PROGRESO + HISTÓRICO */}
      <section id="evolucion" className="scroll-mt-20 grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="neu-panel relative flex flex-col justify-between overflow-hidden rounded-2xl p-4 sm:p-5 xl:col-span-6">
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
            style={{
              background: `linear-gradient(90deg, transparent, ${stageAccentHex}, #c084fc, transparent)`,
            }}
          />

          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#00ff9d]/40 bg-[#00ff9d]/12 font-mono-num text-sm font-bold text-white">
                {String(profile.current_level).padStart(2, '0')}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-lg font-bold text-white">
                    {profile.username.toUpperCase()} · {rank.title}
                  </h3>
                  <span className="font-mono-num rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-slate-300">
                    {rank.code}
                  </span>
                </div>
                <p className="font-mono-num text-[11px] text-slate-400">
                  <Zap className="mr-1 inline h-3 w-3 text-[#00ff9d]" />
                  {safeXp.toLocaleString('es-AR')} / {xpToNext.toLocaleString('es-AR')} exp. ({xpPercent}%)
                </p>
              </div>
            </div>
            <span className="font-mono-num inline-flex items-center gap-1 text-[11px] text-[#00e5ff]">
              <Target className="h-3.5 w-3.5" />
              {metrics.phase ? `Fase ${metrics.phase.phaseNumber}` : 'Sin evaluar'}
            </span>
          </div>

          <ChichaStage
            activeState={chichaState}
            eventFeedback={eventFeedback}
            showStatePreviewControls={showStatePreviewControls}
            onPreviewStateChange={onPreviewStateChange}
            previewOverride={previewStateOverride}
          />

          {/* Etapas patrimoniales */}
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {phaseList.map((item) => {
              const isCurrent = Boolean(metrics.phase && item.id === metrics.phase.id)
              const isUnlocked = Boolean(metrics.phase && metrics.phase.phaseNumber >= item.phaseNumber)
              return (
                <div
                  key={item.id}
                  className={`rounded-xl border px-2.5 py-2 ${
                    isCurrent
                      ? 'bg-[#131720]'
                      : isUnlocked
                        ? 'border-white/[0.08] bg-[#10131a]/80 opacity-85'
                        : 'border-white/[0.04] bg-[#0c0e13]/60 opacity-45'
                  }`}
                  style={
                    isCurrent
                      ? { borderColor: `${item.accentHex}75`, boxShadow: `0 0 14px ${item.accentHex}1c` }
                      : undefined
                  }
                >
                  <div
                    className="font-mono-num text-[10px] font-bold uppercase"
                    style={{ color: isCurrent ? item.accentHex : '#94a3b8' }}
                  >
                    Fase 0{item.phaseNumber}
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

        {/* Gráfico histórico real */}
        <div className="xl:col-span-6">
          <ProgressionChart data={progression} />
        </div>
      </section>

      {/* 7.2 MI PATRIMONIO (SIN DOBLE CONTEO DE LIQUIDEZ) */}
      <section
        id="patrimonio"
        data-testid="mi-mundo-patrimonio"
        className="neu-panel scroll-mt-20 relative overflow-hidden rounded-2xl p-4 sm:p-5"
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#00ff9d] via-[#00e5ff] to-[#ff2e55]" />

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#00ff9d]/35 bg-[#00ff9d]/10 text-[#00ff9d]">
              <Scale className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-white">Mi patrimonio</h3>
              <p className="font-mono-num text-[11px] text-slate-400">
                Consolidación sin doble conteo: Liquidez + Activos − Deudas pendientes
              </p>
            </div>
          </div>

          <Link
            href={finanzasHref}
            className="font-mono-num rounded-lg border border-[#00e5ff]/35 bg-[#00e5ff]/10 px-3 py-1.5 text-[11px] font-semibold text-[#00e5ff] hover:bg-[#00e5ff]/20"
          >
            Ajustar liquidez en Finanzas →
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="neu-inset rounded-xl p-3.5">
            <div className="font-mono-num text-[10px] uppercase tracking-wider text-slate-400">
              + Liquidez (USD eq.)
            </div>
            <div
              className={`font-mono-num mt-1.5 text-lg font-bold ${
                metrics.pendingRateForConsolidation
                  ? 'text-amber-300'
                  : metrics.hasLiquidityRegistered
                    ? 'text-[#00e5ff]'
                    : 'text-slate-500'
              }`}
            >
              {metrics.pendingRateForConsolidation
                ? 'Pendiente TC'
                : metrics.hasLiquidityRegistered
                  ? formatSignedUsd(metrics.totalLiquidity)
                  : 'Sin registrar'}
            </div>
            <p className="font-mono-num mt-0.5 text-[10px] text-slate-500">
              Contabilizada una sola vez desde MICRO
            </p>
          </div>

          <div className="neu-inset rounded-xl p-3.5">
            <div className="font-mono-num text-[10px] uppercase tracking-wider text-slate-400">
              + Activos
            </div>
            <div
              data-testid="patrimonio-assets-total"
              className={`font-mono-num mt-1.5 text-lg font-bold ${
                metrics.hasAssetsRegistered ? 'text-[#00ff9d]' : 'text-slate-500'
              }`}
            >
              {metrics.hasAssetsRegistered ? `+${formatUsd(metrics.totalAssets)}` : 'Sin registrar'}
            </div>
            <p className="font-mono-num mt-0.5 text-[10px] text-slate-500">
              {assets.length} {assets.length === 1 ? 'bien registrado' : 'bienes registrados'}
            </p>
          </div>

          <div className="neu-inset rounded-xl p-3.5">
            <div className="font-mono-num text-[10px] uppercase tracking-wider text-slate-400">
              − Deudas pendientes
            </div>
            <div
              data-testid="patrimonio-debts-total"
              className={`font-mono-num mt-1.5 text-lg font-bold ${
                metrics.hasDebtsRegistered ? 'text-[#ff5c7c]' : 'text-slate-500'
              }`}
            >
              {metrics.hasDebtsRegistered ? `-${formatUsd(metrics.totalDebt)}` : 'Sin registrar'}
            </div>
            <p className="font-mono-num mt-0.5 text-[10px] text-slate-500">
              {activeDebts.length} {activeDebts.length === 1 ? 'deuda activa' : 'deudas activas'}
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#121722] p-3.5">
            <div className="font-mono-num text-[10px] uppercase tracking-wider text-slate-300">
              = Patrimonio neto
            </div>
            <div
              data-testid="patrimonio-networth-total"
              className={`font-mono-num mt-1.5 text-xl font-bold ${
                !metrics.hasFinancialData
                  ? 'text-slate-500'
                  : metrics.netWorth >= 0
                    ? 'text-[#00ff9d]'
                    : 'text-[#ff5c7c]'
              }`}
            >
              {metrics.hasFinancialData ? formatSignedUsd(metrics.netWorth) : 'Sin registrar'}
            </div>
            <p className="font-mono-num mt-0.5 text-[10px] text-slate-500">
              Ahorros e inversiones dedicados en V1.6
            </p>
          </div>
        </div>
      </section>

      {/* 7.3 MIS DEUDAS Y 7.4 MIS ACTIVOS */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start">
        <section id="deudas" className="scroll-mt-20 space-y-4 xl:col-span-7">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#ff2e55]/35 bg-[#ff2e55]/10 text-[#ff4d6d]">
                <CreditCard className="h-4 w-4" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-lg font-bold tracking-tight text-white sm:text-xl">
                    Mis deudas
                  </h3>
                  <span
                    className={`font-mono-num rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                      orderedDebts.length > 0
                        ? 'border-[#ff2e55]/35 bg-[#ff2e55]/10 text-[#ff5c7c]'
                        : 'border-white/10 bg-white/[0.04] text-slate-400'
                    }`}
                  >
                    {orderedDebts.length === 0
                      ? 'Sin registrar'
                      : `${activeDebts.length} ${activeDebts.length === 1 ? 'activa' : 'activas'}`}
                  </span>
                </div>
                <p className="font-mono-num text-[11px] text-slate-400">
                  Prioridad manual (#1 primero) por arrastre o flechas · Sin impacto contable al reordenar
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeDebts.length === 0 && debts.length > 0 && (
                <div className="flex items-center gap-2 rounded-xl border border-[#00ff9d]/40 bg-[#00ff9d]/10 px-3 py-1.5 font-mono-num text-xs font-semibold text-[#00ff9d]">
                  <ShieldCheck className="h-4 w-4" />
                  <span>Todas las deudas saldadas</span>
                </div>
              )}
              <button
                type="button"
                data-testid="mi-mundo-add-debt-btn"
                onClick={onOpenAddDebt}
                className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#ff2e55]/40 bg-[#ff2e55]/12 px-3 py-1.5 text-xs font-semibold text-[#ff6b85] transition hover:border-[#ff2e55] hover:bg-[#ff2e55]/20 hover:text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Nueva deuda</span>
              </button>
            </div>
          </div>

          {orderedDebts.length === 0 ? (
            <div className="neu-panel rounded-2xl p-6 text-center">
              <p className="font-display text-sm font-semibold text-slate-200">
                Sin deudas registradas
              </p>
              <p className="mt-1 font-mono-num text-xs text-slate-400">
                Deudas personales, tarjetas de crédito y préstamos comienzan vacíos. Sumalos en el
                orden que prefieras.
              </p>
              <button
                type="button"
                onClick={onOpenAddDebt}
                className="font-mono-num mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#ff2e55]/40 bg-[#ff2e55]/12 px-4 py-2 text-xs font-semibold text-[#ff6b85] transition hover:border-[#ff2e55] hover:bg-[#ff2e55]/20 hover:text-white"
              >
                + Registrar deuda
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {activeDebts.length > 0 && (
                <div data-testid="active-debts-list" className="space-y-3.5">
                  {activeDebts.map((debt, index) => (
                    <DebtCard
                      key={debt.id}
                      debt={debt}
                      priorityIndex={index}
                      totalActiveCount={activeDebts.length}
                      isDragging={draggingDebtId === debt.id}
                      isDragTarget={dragOverDebtId === debt.id && draggingDebtId !== debt.id}
                      onMoveUp={onMoveDebtUp}
                      onMoveDown={onMoveDebtDown}
                      onDragStartDebt={onDragStartDebt}
                      onDragOverDebt={onDragOverDebt}
                      onDropDebt={onDropDebt}
                      onDragEndDebt={onDragEndDebt}
                      onPayDebt={onPayDebt}
                      onIncreaseDebt={onIncreaseDebt}
                      paymentEffect={paymentEffect}
                    />
                  ))}
                </div>
              )}

              {paidDebts.length > 0 && (
                <div data-testid="paid-debts-list" className="space-y-3 pt-1">
                  <div className="flex items-center gap-2 font-mono-num text-[11px] uppercase tracking-wider text-slate-500">
                    <span>Deudas canceladas ({paidDebts.length})</span>
                    <span className="h-px flex-1 bg-white/[0.06]" />
                  </div>
                  {paidDebts.map((debt) => (
                    <DebtCard
                      key={debt.id}
                      debt={debt}
                      onPayDebt={onPayDebt}
                      onIncreaseDebt={onIncreaseDebt}
                      paymentEffect={paymentEffect}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        <div id="activos" className="scroll-mt-20 xl:col-span-5">
          <AssetsPanel
            assets={assets}
            totalAssets={metrics.totalAssets}
            onOpenAddAsset={onOpenAddAsset}
            onUpdateAssetValue={onUpdateAssetValue}
            onDeleteAsset={onDeleteAsset}
          />
        </div>
      </div>

      {/* 7.5 MI CARRERA PROFESIONAL (TRABAJOS ACTUALES -> PROYECTOS -> PREPARACIÓN NEGOCIOS) */}
      <section id="carrera" className="scroll-mt-20 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Briefcase className="h-4 w-4 text-[#00e5ff]" />
            <h3 className="font-display text-lg font-bold text-white">Mi carrera profesional</h3>
          </div>
          <span className="font-mono-num text-[11px] text-slate-400">
            Trabajos actuales, proyectos personales y base para futuros negocios
          </span>
        </div>

        {/* Trabajos actuales (siempre ANTES de Proyectos) */}
        <div id="trabajos" className="scroll-mt-20">
          <JobsPanel
            jobs={jobs}
            transactions={transactions}
            openFormNonce={openJobFormNonce}
            onConsumeOpenFormNonce={onConsumeJobFormNonce}
            onSaveJob={onSaveJob}
            onToggleJobStatus={onToggleJobStatus}
            onDeleteJob={onDeleteJob}
            onRecordJobPayment={onRecordJobPayment}
          />
        </div>

        {/* Proyectos personalizados */}
        <ProjectsPanel
          projects={projects}
          transactions={transactions}
          openFormNonce={openProjectFormNonce}
          onConsumeOpenFormNonce={onConsumeProjectFormNonce}
          onSaveProject={onSaveProject}
          onToggleArchiveProject={onToggleArchiveProject}
          onDeleteProject={onDeleteProject}
          onRecordIncomeForProject={onRecordIncomeForProject}
        />

        {/* Negocios — Preparación arquitectónica V1.7 (sin convertir proyectos ni inventar valuaciones) */}
        <div className="neu-panel rounded-2xl border border-white/[0.06] p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-purple-400/30 bg-purple-400/10 text-purple-300">
                <Building2 className="h-4 w-4" />
              </div>
              <div>
                <h4 className="font-display text-sm font-bold text-white">
                  Negocios y participaciones empresariales
                </h4>
                <p className="font-mono-num text-[11px] text-slate-400">
                  Módulo planificado para V1.7 · Tus proyectos actuales permanecen como proyectos personales sin valuaciones ficticias. La futura facturación empresarial se mantendrá separada de tus ingresos personales.
                </p>
              </div>
            </div>
            <span className="font-mono-num inline-flex items-center gap-1 rounded-md border border-purple-400/30 bg-purple-400/10 px-2 py-0.5 text-[10px] font-semibold text-purple-300">
              <Sparkles className="h-3 w-3" />
              V1.7
            </span>
          </div>
        </div>
      </section>

      {/* 7.6 ESTADO FÍSICO Y HÁBITOS (SIEMPRE AL FINAL DE MI MUNDO) */}
      <div id="habitos" className="scroll-mt-20 pt-2">
        <PhysicalStatusPanel
          physical={physical}
          energyPct={energyPct}
          customHabits={customHabits}
          onSaveCustomHabit={onSaveCustomHabit}
          onDeleteCustomHabit={onDeleteCustomHabit}
          onTriggerCustomHabit={onTriggerCustomHabit}
          onResetWeek={onResetWeek}
          onUpdateWeight={onUpdateWeight}
        />
      </div>
    </div>
  )
}
