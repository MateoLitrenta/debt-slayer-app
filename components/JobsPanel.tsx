'use client'

import { useEffect, useState } from 'react'
import {
  Briefcase,
  CalendarClock,
  Check,
  CheckCircle2,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react'
import {
  calculateJobReceivedTotals,
  computeJobsSummary,
  formatArs,
  formatCurrencyAmount,
  formatFrequencyLabel,
  formatJobTypeLabel,
  formatUsd,
} from '@/lib/rpgLogic'
import type {
  CurrencyCode,
  JobEmploymentType,
  RecurrenceFrequency,
  TransactionRow,
  UserJobRow,
} from '@/types/database'

const JOB_TYPES: JobEmploymentType[] = [
  'dependencia',
  'freelance',
  'medio_tiempo',
  'contrato',
  'otro',
]

const JOB_FREQUENCIES: RecurrenceFrequency[] = [
  'mensual',
  'quincenal',
  'semanal',
  'bimestral',
  'anual',
  'eventual',
]

export interface SaveJobPayload {
  id?: string
  employer: string
  role_title: string
  job_type: JobEmploymentType
  expected_salary: number
  currency: CurrencyCode
  frequency: RecurrenceFrequency
  pay_day: number | null
  start_date: string | null
  notes: string | null
}

interface JobsPanelProps {
  jobs: UserJobRow[]
  transactions: TransactionRow[]
  openFormNonce?: number
  onConsumeOpenFormNonce?: () => void
  onSaveJob: (payload: SaveJobPayload) => void
  onToggleJobStatus: (job: UserJobRow) => void
  onDeleteJob: (jobId: string) => void
  onRecordJobPayment: (job: UserJobRow) => void
}

export default function JobsPanel({
  jobs,
  transactions,
  openFormNonce = 0,
  onConsumeOpenFormNonce,
  onSaveJob,
  onToggleJobStatus,
  onDeleteJob,
  onRecordJobPayment,
}: JobsPanelProps) {
  const [formOpen, setFormOpen] = useState(false)
  const [editingJobId, setEditingJobId] = useState<string | null>(null)
  const [employer, setEmployer] = useState('')
  const [roleTitle, setRoleTitle] = useState('')
  const [jobType, setJobType] = useState<JobEmploymentType>('dependencia')
  const [salaryRaw, setSalaryRaw] = useState('')
  const [currency, setCurrency] = useState<CurrencyCode>('ARS')
  const [frequency, setFrequency] = useState<RecurrenceFrequency>('mensual')
  const [payDayRaw, setPayDayRaw] = useState('')
  const [startDate, setStartDate] = useState('')
  const [notes, setNotes] = useState('')

  const [showEnded, setShowEnded] = useState(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  const summary = computeJobsSummary(jobs)
  const activeJobs = jobs.filter((j) => j.status === 'active')
  const endedJobs = jobs.filter((j) => j.status === 'ended')
  const visibleJobs = showEnded ? endedJobs : activeJobs

  const resetForm = () => {
    setFormOpen(false)
    setEditingJobId(null)
    setEmployer('')
    setRoleTitle('')
    setJobType('dependencia')
    setSalaryRaw('')
    setCurrency('ARS')
    setFrequency('mensual')
    setPayDayRaw('')
    setStartDate('')
    setNotes('')
  }

  const openNewForm = () => {
    setEditingJobId(null)
    setEmployer('')
    setRoleTitle('')
    setJobType('dependencia')
    setSalaryRaw('')
    setCurrency('ARS')
    setFrequency('mensual')
    setPayDayRaw('')
    setStartDate('')
    setNotes('')
    setFormOpen(true)
  }

  useEffect(() => {
    if (openFormNonce > 0) {
      openNewForm()
      onConsumeOpenFormNonce?.()
    }
  }, [openFormNonce, onConsumeOpenFormNonce])

  const openEditForm = (job: UserJobRow) => {
    setEditingJobId(job.id)
    setEmployer(job.employer)
    setRoleTitle(job.role_title)
    setJobType(job.job_type)
    setSalaryRaw(String(Math.round(Number(job.expected_salary) || 0)))
    setCurrency(job.currency)
    setFrequency(job.frequency)
    setPayDayRaw(job.pay_day ? String(job.pay_day) : '')
    setStartDate(job.start_date ?? '')
    setNotes(job.notes ?? '')
    setFormOpen(true)
  }

  const cleanSalary = Number(salaryRaw.replace(/[^\d]/g, '')) || 0
  const parsedPayDay = Number(payDayRaw.replace(/[^\d]/g, '')) || 0
  const validPayDay = parsedPayDay >= 1 && parsedPayDay <= 31 ? parsedPayDay : null
  const canSubmit = employer.trim().length > 0 && roleTitle.trim().length > 0 && cleanSalary > 0

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    onSaveJob({
      id: editingJobId ?? undefined,
      employer: employer.trim(),
      role_title: roleTitle.trim(),
      job_type: jobType,
      expected_salary: cleanSalary,
      currency,
      frequency,
      pay_day: validPayDay,
      start_date: startDate.trim() || null,
      notes: notes.trim() || null,
    })
    resetForm()
  }

  return (
    <section
      data-testid="jobs-section"
      aria-label="Trabajos actuales"
      className="neu-panel relative overflow-hidden rounded-2xl p-4 sm:p-5"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#00e5ff] via-[#00ff9d] to-transparent opacity-80" />

      {/* Encabezado y métricas de Trabajos actuales */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#00ff9d]/35 bg-[#00ff9d]/10 text-[#00ff9d]">
            <Briefcase className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-bold tracking-tight text-white sm:text-xl">
                Trabajos actuales
              </h2>
              <span
                data-testid="jobs-active-count"
                className={`font-mono-num rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                  summary.activeCount > 0
                    ? 'border-[#00ff9d]/40 bg-[#00ff9d]/12 text-[#00ff9d]'
                    : 'border-white/10 bg-white/[0.04] text-slate-400'
                }`}
              >
                {summary.activeCount === 0
                  ? 'Sin registrar'
                  : `${summary.activeCount} ${summary.activeCount === 1 ? 'activo' : 'activos'}`}
              </span>
              {summary.endedCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowEnded((prev) => !prev)}
                  className={`font-mono-num cursor-pointer rounded-md border px-2 py-0.5 text-[10px] font-semibold transition ${
                    showEnded
                      ? 'border-[#00e5ff]/55 bg-[#00e5ff]/15 text-[#00e5ff]'
                      : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {showEnded ? `Ver activos (${summary.activeCount})` : `Finalizados (${summary.endedCount})`}
                </button>
              )}
            </div>
            <p className="font-mono-num mt-0.5 text-[11px] text-slate-400">
              Empleos actuales y relaciones laborales · Independiente de Proyectos · Los cobros se
              confirman manualmente
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="add-job-btn"
          onClick={openNewForm}
          className="btn-neon-primary inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Agregar trabajo</span>
        </button>
      </div>

      {/* Indicadores mensuales estimados ARS / USD y próximos cobros */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="neu-inset rounded-xl px-3.5 py-2.5">
          <div className="font-mono-num text-[10px] uppercase tracking-wider text-slate-400">
            Ingreso mensual estimado · ARS
          </div>
          <div
            data-testid="jobs-monthly-ars"
            className={`font-mono-num mt-1 text-base font-bold ${
              summary.hasArsEstimate ? 'text-sky-300' : 'text-slate-500'
            }`}
          >
            {summary.hasArsEstimate ? formatArs(summary.monthlyEstimatedArs) : 'Sin registrar'}
          </div>
        </div>

        <div className="neu-inset rounded-xl px-3.5 py-2.5">
          <div className="font-mono-num text-[10px] uppercase tracking-wider text-slate-400">
            Ingreso mensual estimado · USD
          </div>
          <div
            data-testid="jobs-monthly-usd"
            className={`font-mono-num mt-1 text-base font-bold ${
              summary.hasUsdEstimate ? 'text-[#00ff9d]' : 'text-slate-500'
            }`}
          >
            {summary.hasUsdEstimate ? formatUsd(summary.monthlyEstimatedUsd) : 'Sin registrar'}
          </div>
        </div>

        <div className="neu-inset rounded-xl px-3.5 py-2.5">
          <div className="font-mono-num flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-400">
            <CalendarClock className="h-3 w-3 text-[#00e5ff]" />
            Próximos cobros
          </div>
          {summary.upcomingPayDates.length > 0 ? (
            <div className="mt-1 space-y-0.5 font-mono-num text-[11px]">
              {summary.upcomingPayDates.slice(0, 2).map((item) => (
                <div key={item.jobId} className="flex items-center justify-between gap-2">
                  <span className="truncate text-slate-200">
                    {item.employer} <span className="text-slate-500">(día {item.payDay})</span>
                  </span>
                  <span className="shrink-0 font-semibold text-[#00e5ff]">
                    {item.daysUntil === 0 ? 'Hoy' : `en ${item.daysUntil}d`}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="font-mono-num mt-1 text-xs text-slate-500">
              Sin fechas configuradas
            </div>
          )}
        </div>
      </div>

      {/* Formulario inline de alta / edición */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          data-testid="job-form"
          className="neu-inset mt-4 space-y-3 rounded-xl border border-[#00ff9d]/25 p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-mono-num text-xs font-bold uppercase tracking-wider text-[#00ff9d]">
              {editingJobId ? 'Editar trabajo' : 'Registrar nuevo trabajo'}
            </h3>
            <button
              type="button"
              onClick={resetForm}
              className="cursor-pointer rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              aria-label="Cerrar formulario"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="font-mono-num mb-1 block text-[10px] uppercase tracking-wider text-slate-400">
                Empresa / empleador *
              </label>
              <input
                type="text"
                required
                data-testid="job-employer-input"
                value={employer}
                onChange={(e) => setEmployer(e.target.value)}
                placeholder="Ej: Estudio, empresa o cliente"
                className="w-full rounded-lg border border-white/10 bg-[#0b0d12] px-3 py-2 text-xs text-white placeholder:text-slate-600 outline-none focus:border-[#00e5ff]/60"
              />
            </div>

            <div>
              <label className="font-mono-num mb-1 block text-[10px] uppercase tracking-wider text-slate-400">
                Puesto / rol *
              </label>
              <input
                type="text"
                required
                data-testid="job-role-input"
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                placeholder="Ej: Desarrollador, analista, diseño..."
                className="w-full rounded-lg border border-white/10 bg-[#0b0d12] px-3 py-2 text-xs text-white placeholder:text-slate-600 outline-none focus:border-[#00e5ff]/60"
              />
            </div>

            <div>
              <label className="font-mono-num mb-1 block text-[10px] uppercase tracking-wider text-slate-400">
                Tipo de trabajo
              </label>
              <select
                value={jobType}
                onChange={(e) => setJobType(e.target.value as JobEmploymentType)}
                className="w-full rounded-lg border border-white/10 bg-[#0b0d12] px-3 py-2 text-xs text-white outline-none focus:border-[#00e5ff]/60"
              >
                {JOB_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {formatJobTypeLabel(t)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="font-mono-num text-[10px] uppercase tracking-wider text-slate-400">
                  Sueldo habitual *
                </label>
                <div className="inline-flex rounded border border-white/10 bg-[#0b0d12] p-0.5 font-mono-num text-[10px]">
                  {(['ARS', 'USD'] as const).map((curr) => (
                    <button
                      key={curr}
                      type="button"
                      data-testid={`job-currency-${curr}`}
                      onClick={() => setCurrency(curr)}
                      className={`cursor-pointer rounded px-1.5 py-0.5 font-bold ${
                        currency === curr
                          ? curr === 'ARS'
                            ? 'bg-sky-400/20 text-sky-300'
                            : 'bg-[#00ff9d]/20 text-[#00ff9d]'
                          : 'text-slate-500 hover:text-slate-200'
                      }`}
                    >
                      {curr}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="text"
                inputMode="numeric"
                required
                data-testid="job-salary-input"
                value={salaryRaw ? cleanSalary.toLocaleString('es-AR') : ''}
                onChange={(e) => setSalaryRaw(e.target.value.replace(/[^\d]/g, ''))}
                placeholder={currency === 'ARS' ? 'Ej: 950.000' : 'Ej: 1.500'}
                className="font-mono-num w-full rounded-lg border border-white/10 bg-[#0b0d12] px-3 py-2 text-xs font-bold text-white placeholder:text-slate-600 outline-none focus:border-[#00e5ff]/60"
              />
            </div>

            <div>
              <label className="font-mono-num mb-1 block text-[10px] uppercase tracking-wider text-slate-400">
                Frecuencia de cobro
              </label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as RecurrenceFrequency)}
                className="w-full rounded-lg border border-white/10 bg-[#0b0d12] px-3 py-2 text-xs text-white outline-none focus:border-[#00e5ff]/60"
              >
                {JOB_FREQUENCIES.map((freq) => (
                  <option key={freq} value={freq}>
                    {formatFrequencyLabel(freq)}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label className="font-mono-num mb-1 block text-[10px] uppercase tracking-wider text-slate-400">
                  Día cobro (1-31)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  data-testid="job-payday-input"
                  value={payDayRaw}
                  onChange={(e) => setPayDayRaw(e.target.value.replace(/[^\d]/g, '').slice(0, 2))}
                  placeholder="Opcional"
                  className="font-mono-num w-full rounded-lg border border-white/10 bg-[#0b0d12] px-2.5 py-2 text-xs text-white placeholder:text-slate-600 outline-none focus:border-[#00e5ff]/60"
                />
              </div>

              <div>
                <label className="font-mono-num mb-1 block text-[10px] uppercase tracking-wider text-slate-400">
                  Fecha inicio
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="font-mono-num w-full rounded-lg border border-white/10 bg-[#0b0d12] px-2 py-2 text-xs text-white outline-none focus:border-[#00e5ff]/60"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="font-mono-num mb-1 block text-[10px] uppercase tracking-wider text-slate-400">
              Notas opcionales
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej: Modalidad remota, horario, esquema de bonos..."
              className="w-full rounded-lg border border-white/10 bg-[#0b0d12] px-3 py-2 text-xs text-white placeholder:text-slate-600 outline-none focus:border-[#00e5ff]/60"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="font-mono-num text-[10px] text-slate-400">
              Guardar un trabajo no genera ingresos ni modifica tu liquidez hasta confirmar un cobro.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={resetForm}
                className="cursor-pointer rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-slate-300 hover:bg-white/10"
              >
                Cancelar
              </button>
              <button
                type="submit"
                data-testid="job-submit-btn"
                disabled={!canSubmit}
                className="btn-neon-primary inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold disabled:opacity-40"
              >
                <Check className="h-3.5 w-3.5" />
                <span>{editingJobId ? 'Guardar cambios' : 'Guardar trabajo'}</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Lista de trabajos (estado vacío limpio por defecto) */}
      <div className="mt-4">
        {visibleJobs.length === 0 ? (
          <div
            data-testid="jobs-empty-state"
            className="neu-inset rounded-xl p-5 text-center"
          >
            <p className="font-display text-sm font-semibold text-slate-200">
              {showEnded ? 'Sin trabajos finalizados' : 'Sin trabajos registrados'}
            </p>
            <p className="mt-1 font-mono-num text-xs text-slate-400">
              {showEnded
                ? 'Cuando finalices un trabajo activo aparecerá acá conservando su historial de cobros.'
                : 'Agregá tus trabajos actuales con su sueldo habitual, moneda y día de cobro para seguir tus ingresos reales.'}
            </p>
          </div>
        ) : (
          <div data-testid="jobs-list" className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {visibleJobs.map((job) => {
              const received = calculateJobReceivedTotals(job.id, transactions)
              const isEnded = job.status === 'ended'
              const isConfirmingDelete = confirmDeleteId === job.id

              return (
                <article
                  key={job.id}
                  data-testid="job-card"
                  className={`neu-inset flex flex-col justify-between gap-3 rounded-xl border p-4 transition ${
                    isEnded
                      ? 'border-white/[0.05] opacity-80'
                      : 'border-white/[0.08] hover:border-[#00ff9d]/30'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`font-mono-num rounded border px-1.5 py-0.5 text-[10px] font-bold tracking-wider ${
                              isEnded
                                ? 'border-slate-500/40 bg-slate-500/15 text-slate-300'
                                : 'border-[#00ff9d]/40 bg-[#00ff9d]/12 text-[#00ff9d]'
                            }`}
                          >
                            {isEnded ? 'FINALIZADO' : 'ACTIVO'}
                          </span>
                          <span className="font-mono-num rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px] text-slate-300">
                            {formatJobTypeLabel(job.job_type)}
                          </span>
                          <span className="font-mono-num rounded border border-white/10 bg-white/[0.03] px-1.5 py-0.5 text-[10px] text-slate-400">
                            {formatFrequencyLabel(job.frequency)}
                          </span>
                        </div>

                        <h3 className="font-display mt-1.5 truncate text-base font-bold text-white">
                          {job.employer}
                        </h3>
                        <p className="truncate text-xs text-slate-300">{job.role_title}</p>
                      </div>

                      <div className="text-right">
                        <div className="font-mono-num text-[10px] uppercase tracking-wider text-slate-500">
                          Sueldo habitual
                        </div>
                        <div
                          className={`font-mono-num text-base font-bold ${
                            job.currency === 'ARS' ? 'text-sky-300' : 'text-[#00ff9d]'
                          }`}
                        >
                          {formatCurrencyAmount(job.expected_salary, job.currency)}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-num text-[10px] text-slate-400">
                      {job.pay_day && <span>Día de cobro: {job.pay_day}</span>}
                      {job.start_date && <span>Inicio: {job.start_date}</span>}
                      <span>
                        Cobrado real:{' '}
                        <strong className="text-slate-200">
                          {received.paymentCount === 0
                            ? 'Sin cobros'
                            : [
                                received.totalArs > 0 ? formatArs(received.totalArs) : null,
                                received.totalUsd > 0 ? formatUsd(received.totalUsd) : null,
                              ]
                                .filter(Boolean)
                                .join(' + ')}
                        </strong>
                        {received.paymentCount > 0 ? ` (${received.paymentCount})` : ''}
                      </span>
                    </div>

                    {job.notes && (
                      <p className="rounded-lg border border-white/[0.05] bg-[#0b0e14] px-2.5 py-1.5 text-[11px] text-slate-400">
                        {job.notes}
                      </p>
                    )}
                  </div>

                  {/* Acciones */}
                  {isConfirmingDelete ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#ff2e55]/45 bg-[#ff2e55]/10 px-3 py-2 font-mono-num text-[11px]">
                      <span className="text-[#ff9bb0]">
                        ¿Eliminar trabajo? Se conserva el historial de cobros.
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="cursor-pointer rounded border border-white/15 bg-white/5 px-2 py-1 text-[10px] text-slate-200 hover:bg-white/10"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          data-testid={`job-confirm-delete-${job.id}`}
                          onClick={() => {
                            setConfirmDeleteId(null)
                            onDeleteJob(job.id)
                          }}
                          className="cursor-pointer rounded border border-[#ff2e55]/70 bg-[#ff2e55]/25 px-2 py-1 text-[10px] font-bold text-white hover:bg-[#ff2e55]/40"
                        >
                          Confirmar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
                      {!isEnded ? (
                        <button
                          type="button"
                          data-testid={`job-record-pay-${job.id}`}
                          onClick={() => onRecordJobPayment(job)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#00e5ff]/45 bg-[#00e5ff]/12 px-3 py-1.5 font-mono-num text-[11px] font-semibold text-[#00e5ff] transition hover:border-[#00e5ff] hover:bg-[#00e5ff]/22"
                        >
                          <TrendingUp className="h-3.5 w-3.5" />
                          <span>Registrar cobro</span>
                        </button>
                      ) : (
                        <span className="font-mono-num inline-flex items-center gap-1 text-[10px] text-slate-500">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Trabajo finalizado
                        </span>
                      )}

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditForm(job)}
                          aria-label={`Editar trabajo ${job.employer}`}
                          title="Editar"
                          className="cursor-pointer rounded-lg border border-white/10 bg-white/[0.04] p-1.5 text-slate-400 transition hover:border-[#00e5ff]/40 hover:text-[#00e5ff]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onToggleJobStatus(job)}
                          title={isEnded ? 'Reactivar trabajo' : 'Finalizar trabajo'}
                          className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1.5 text-[10px] font-semibold text-slate-300 transition hover:border-amber-400/45 hover:text-amber-200"
                        >
                          {isEnded ? (
                            <>
                              <RotateCcw className="h-3 w-3" />
                              <span>Reactivar</span>
                            </>
                          ) : (
                            <span>Finalizar</span>
                          )}
                        </button>

                        <button
                          type="button"
                          data-testid={`job-delete-${job.id}`}
                          onClick={() => setConfirmDeleteId(job.id)}
                          aria-label={`Eliminar trabajo ${job.employer}`}
                          title="Eliminar"
                          className="cursor-pointer rounded-lg border border-white/10 bg-white/[0.04] p-1.5 text-slate-400 transition hover:border-[#ff2e55]/55 hover:text-[#ff6b85]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
