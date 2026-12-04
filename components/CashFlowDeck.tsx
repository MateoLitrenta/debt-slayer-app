'use client'

import { useState } from 'react'
import {
  Archive,
  Briefcase,
  CalendarClock,
  Check,
  FolderKanban,
  Pencil,
  Plus,
  Receipt,
  RotateCcw,
  ShieldAlert,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react'
import {
  calculateProjectIncomeUsd,
  formatArs,
  formatCurrencyAmount,
  formatFrequencyLabel,
  formatUsd,
} from '@/lib/rpgLogic'
import type {
  CurrencyCode,
  ExpenseTemplateRow,
  IncomeSourceRow,
  RecurrenceFrequency,
  TransactionRow,
  UserJobRow,
  UserProjectRow,
} from '@/types/database'

const INCOME_FREQUENCIES: RecurrenceFrequency[] = [
  'mensual',
  'quincenal',
  'semanal',
  'anual',
  'eventual',
]

const FIXED_EXPENSE_FREQUENCIES: RecurrenceFrequency[] = [
  'mensual',
  'bimestral',
  'anual',
  'semanal',
]

interface CashFlowDeckProps {
  totalIncome: number
  totalExpenses: number
  monthlyIncomeArsUnconverted?: number
  monthlyExpensesArsUnconverted?: number
  hasIncomeRegistered: boolean
  hasExpenseRegistered: boolean
  incomeSources: IncomeSourceRow[]
  projects: UserProjectRow[]
  jobs?: UserJobRow[]
  expenseTemplates: ExpenseTemplateRow[]
  transactions: TransactionRow[]
  showProjects?: boolean
  onRecordJobPayment?: (job: UserJobRow) => void
  onSaveIncomeSource: (
    payload: {
      id?: string
      name: string
      amount: number
      currency: CurrencyCode
      frequency: RecurrenceFrequency
    },
  ) => void
  onDeleteIncomeSource: (id: string) => void
  onRecordIncomeFromSource: (source: IncomeSourceRow) => void
  onSaveProject: (payload: { id?: string; name: string; description: string }) => void
  onToggleArchiveProject: (project: UserProjectRow) => void
  onDeleteProject: (id: string) => void
  onRecordIncomeForProject: (project: UserProjectRow) => void
  onSaveExpenseTemplate: (
    payload: {
      id?: string
      kind: 'variable' | 'fixed'
      name: string
      amount: number
      currency: CurrencyCode
      frequency?: RecurrenceFrequency | null
      due_day?: number | null
      category?: string | null
    },
  ) => void
  onDeleteExpenseTemplate: (id: string) => void
  onRecordExpenseFromTemplate: (template: ExpenseTemplateRow) => void
  onOpenCustomIncome: () => void
  onOpenCustomExpense: () => void
}

export default function CashFlowDeck({
  totalIncome,
  totalExpenses,
  monthlyIncomeArsUnconverted = 0,
  monthlyExpensesArsUnconverted = 0,
  hasIncomeRegistered,
  hasExpenseRegistered,
  incomeSources,
  projects,
  jobs = [],
  expenseTemplates,
  transactions,
  showProjects = true,
  onRecordJobPayment,
  onSaveIncomeSource,
  onDeleteIncomeSource,
  onRecordIncomeFromSource,
  onSaveProject,
  onToggleArchiveProject,
  onDeleteProject,
  onRecordIncomeForProject,
  onSaveExpenseTemplate,
  onDeleteExpenseTemplate,
  onRecordExpenseFromTemplate,
  onOpenCustomIncome,
  onOpenCustomExpense,
}: CashFlowDeckProps) {
  // Form: Ingresos frecuentes
  const [incomeFormOpen, setIncomeFormOpen] = useState(false)
  const [editingIncomeId, setEditingIncomeId] = useState<string | null>(null)
  const [incName, setIncName] = useState('')
  const [incAmount, setIncAmount] = useState('')
  const [incCurrency, setIncCurrency] = useState<CurrencyCode>('USD')
  const [incFreq, setIncFreq] = useState<RecurrenceFrequency>('mensual')

  // Form: Proyectos personalizados
  const [projectFormOpen, setProjectFormOpen] = useState(false)
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null)
  const [projName, setProjName] = useState('')
  const [projDesc, setProjDesc] = useState('')
  const [showArchivedProjects, setShowArchivedProjects] = useState(false)

  // Form: Gastos variables (accesos rápidos)
  const [varFormOpen, setVarFormOpen] = useState(false)
  const [editingVarId, setEditingVarId] = useState<string | null>(null)
  const [varName, setVarName] = useState('')
  const [varAmount, setVarAmount] = useState('')
  const [varCurrency, setVarCurrency] = useState<CurrencyCode>('USD')
  const [varCategory, setVarCategory] = useState('')

  // Form: Gastos fijos (compromisos mensuales)
  const [fixedFormOpen, setFixedFormOpen] = useState(false)
  const [editingFixedId, setEditingFixedId] = useState<string | null>(null)
  const [fixedName, setFixedName] = useState('')
  const [fixedAmount, setFixedAmount] = useState('')
  const [fixedCurrency, setFixedCurrency] = useState<CurrencyCode>('USD')
  const [fixedFreq, setFixedFreq] = useState<RecurrenceFrequency>('mensual')
  const [fixedDueDay, setFixedDueDay] = useState('')

  const variableTemplates = expenseTemplates.filter((t) => t.kind === 'variable')
  const fixedTemplates = expenseTemplates.filter((t) => t.kind === 'fixed')
  const activeProjects = projects.filter((p) => p.status === 'active')
  const archivedProjects = projects.filter((p) => p.status === 'archived')
  const visibleProjects = showArchivedProjects ? projects : activeProjects

  const openNewIncomeForm = () => {
    setEditingIncomeId(null)
    setIncName('')
    setIncAmount('')
    setIncCurrency('USD')
    setIncFreq('mensual')
    setIncomeFormOpen(true)
  }

  const openEditIncomeForm = (src: IncomeSourceRow) => {
    setEditingIncomeId(src.id)
    setIncName(src.name)
    setIncAmount(String(Math.round(Number(src.amount) || 0)))
    setIncCurrency(src.currency)
    setIncFreq(src.frequency)
    setIncomeFormOpen(true)
  }

  const submitIncomeForm = (e: React.FormEvent) => {
    e.preventDefault()
    const amountNum = Number(incAmount.replace(/[^\d]/g, '')) || 0
    if (!incName.trim() || amountNum <= 0) return
    onSaveIncomeSource({
      id: editingIncomeId ?? undefined,
      name: incName.trim(),
      amount: amountNum,
      currency: incCurrency,
      frequency: incFreq,
    })
    setIncomeFormOpen(false)
    setEditingIncomeId(null)
  }

  const openNewProjectForm = () => {
    setEditingProjectId(null)
    setProjName('')
    setProjDesc('')
    setProjectFormOpen(true)
  }

  const openEditProjectForm = (p: UserProjectRow) => {
    setEditingProjectId(p.id)
    setProjName(p.name)
    setProjDesc(p.description ?? '')
    setProjectFormOpen(true)
  }

  const submitProjectForm = (e: React.FormEvent) => {
    e.preventDefault()
    if (!projName.trim()) return
    onSaveProject({
      id: editingProjectId ?? undefined,
      name: projName.trim(),
      description: projDesc.trim(),
    })
    setProjectFormOpen(false)
    setEditingProjectId(null)
  }

  const openNewVarForm = () => {
    setEditingVarId(null)
    setVarName('')
    setVarAmount('')
    setVarCurrency('USD')
    setVarCategory('')
    setVarFormOpen(true)
  }

  const openEditVarForm = (tpl: ExpenseTemplateRow) => {
    setEditingVarId(tpl.id)
    setVarName(tpl.name)
    setVarAmount(String(Math.round(Number(tpl.amount) || 0)))
    setVarCurrency(tpl.currency)
    setVarCategory(tpl.category ?? '')
    setVarFormOpen(true)
  }

  const submitVarForm = (e: React.FormEvent) => {
    e.preventDefault()
    const amountNum = Number(varAmount.replace(/[^\d]/g, '')) || 0
    if (!varName.trim() || amountNum <= 0) return
    onSaveExpenseTemplate({
      id: editingVarId ?? undefined,
      kind: 'variable',
      name: varName.trim(),
      amount: amountNum,
      currency: varCurrency,
      category: varCategory.trim() || null,
    })
    setVarFormOpen(false)
    setEditingVarId(null)
  }

  const openNewFixedForm = () => {
    setEditingFixedId(null)
    setFixedName('')
    setFixedAmount('')
    setFixedCurrency('USD')
    setFixedFreq('mensual')
    setFixedDueDay('')
    setFixedFormOpen(true)
  }

  const openEditFixedForm = (tpl: ExpenseTemplateRow) => {
    setEditingFixedId(tpl.id)
    setFixedName(tpl.name)
    setFixedAmount(String(Math.round(Number(tpl.amount) || 0)))
    setFixedCurrency(tpl.currency)
    setFixedFreq(tpl.frequency ?? 'mensual')
    setFixedDueDay(tpl.due_day ? String(tpl.due_day) : '')
    setFixedFormOpen(true)
  }

  const submitFixedForm = (e: React.FormEvent) => {
    e.preventDefault()
    const amountNum = Number(fixedAmount.replace(/[^\d]/g, '')) || 0
    if (!fixedName.trim() || amountNum <= 0) return
    const parsedDay = Number(fixedDueDay.replace(/[^\d]/g, ''))
    const dueDay =
      fixedDueDay.trim() !== '' && parsedDay >= 1 && parsedDay <= 31 ? parsedDay : null
    onSaveExpenseTemplate({
      id: editingFixedId ?? undefined,
      kind: 'fixed',
      name: fixedName.trim(),
      amount: amountNum,
      currency: fixedCurrency,
      frequency: fixedFreq,
      due_day: dueDay,
    })
    setFixedFormOpen(false)
    setEditingFixedId(null)
  }

  return (
    <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* COLUMNA IZQUIERDA: INGRESOS FRECUENTES Y PROYECTOS PERSONALIZADOS */}
      <div className="space-y-6 xl:col-span-7">
        {/* 3A. INGRESOS FRECUENTES */}
        <div className="neu-panel relative overflow-hidden rounded-2xl p-5">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#00ff9d] via-[#00e5ff] to-transparent opacity-80" />

          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#00ff9d]/35 bg-[#00ff9d]/10 text-[#00ff9d]">
                <TrendingUp className="h-4 w-4" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-bold tracking-tight text-white">
                    Ingresos frecuentes
                  </h2>
                  <span
                    className={`font-mono-num rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                      hasIncomeRegistered
                        ? 'border-[#00ff9d]/30 bg-[#00ff9d]/10 text-[#00ff9d]'
                        : 'border-white/10 bg-white/[0.04] text-slate-400'
                    }`}
                  >
                    {hasIncomeRegistered
                      ? monthlyIncomeArsUnconverted > 0 && totalIncome === 0
                        ? `+${formatArs(monthlyIncomeArsUnconverted)} (sin TC)`
                        : monthlyIncomeArsUnconverted > 0
                          ? `+${formatUsd(totalIncome)} + ${formatArs(monthlyIncomeArsUnconverted)}`
                          : `+${formatUsd(totalIncome)}`
                      : 'Sin registrar'}
                  </span>
                </div>
                <p className="font-mono-num text-[11px] text-slate-400">
                  Definí tus fuentes habituales · Crear una fuente no registra cobros automáticamente
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openNewIncomeForm}
                className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#00ff9d]/40 bg-[#00ff9d]/12 px-2.5 py-1.5 text-[11px] font-semibold text-[#00ff9d] transition hover:border-[#00ff9d] hover:bg-[#00ff9d]/20"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Nueva fuente</span>
              </button>
              <button
                type="button"
                onClick={onOpenCustomIncome}
                className="font-mono-num cursor-pointer rounded-lg border border-[#00e5ff]/35 bg-[#00e5ff]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#00e5ff] transition hover:border-[#00e5ff] hover:bg-[#00e5ff]/20"
              >
                + Cobro único
              </button>
            </div>
          </div>

          {incomeFormOpen && (
            <form
              onSubmit={submitIncomeForm}
              className="neu-inset mb-4 space-y-3 rounded-xl border border-[#00ff9d]/25 p-3.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-[#00ff9d]">
                  {editingIncomeId ? 'Editar fuente de ingreso' : 'Nueva fuente de ingreso frecuente'}
                </span>
                <button
                  type="button"
                  onClick={() => setIncomeFormOpen(false)}
                  aria-label="Cerrar formulario de ingreso frecuente"
                  className="cursor-pointer rounded p-1 text-slate-400 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  value={incName}
                  onChange={(e) => setIncName(e.target.value)}
                  placeholder="Nombre (ej: Sueldo, alquiler, honorarios)"
                  aria-label="Nombre de fuente de ingreso"
                  className="rounded-lg border border-white/10 bg-[#0b0d12] px-3 py-2 text-xs text-white placeholder:text-slate-600 outline-none focus:border-[#00ff9d]/60"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={incAmount}
                    onChange={(e) => setIncAmount(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="Importe"
                    aria-label="Importe de fuente de ingreso"
                    className="font-mono-num w-full rounded-lg border border-white/10 bg-[#0b0d12] px-3 py-2 text-right text-xs font-bold text-white placeholder:text-slate-600 outline-none focus:border-[#00ff9d]/60"
                  />
                  <select
                    value={incCurrency}
                    onChange={(e) => setIncCurrency(e.target.value as CurrencyCode)}
                    aria-label="Moneda de fuente de ingreso"
                    className="font-mono-num rounded-lg border border-white/10 bg-[#0b0d12] px-2.5 py-2 text-xs font-bold text-[#00e5ff] outline-none"
                  >
                    <option value="USD">USD</option>
                    <option value="ARS">ARS</option>
                  </select>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono-num text-[10px] uppercase text-slate-400">
                    Frecuencia:
                  </span>
                  {INCOME_FREQUENCIES.map((freq) => (
                    <button
                      key={freq}
                      type="button"
                      onClick={() => setIncFreq(freq)}
                      className={`font-mono-num cursor-pointer rounded-md border px-2 py-1 text-[10px] font-semibold transition ${
                        incFreq === freq
                          ? 'border-[#00ff9d]/60 bg-[#00ff9d]/15 text-[#00ff9d]'
                          : 'border-white/[0.08] bg-[#12151b] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {formatFrequencyLabel(freq)}
                    </button>
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={!incName.trim() || (Number(incAmount) || 0) <= 0}
                  className="btn-neon-primary inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 font-mono-num text-xs font-bold disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Guardar fuente</span>
                </button>
              </div>
            </form>
          )}

          {incomeSources.length === 0 ? (
            <div className="neu-inset rounded-xl px-4 py-6 text-center">
              <p className="font-display text-sm font-semibold text-slate-200">
                Sin fuentes de ingresos frecuentes
              </p>
              <p className="mt-1 font-mono-num text-[11px] text-slate-400">
                Creá tus propias fuentes (sueldo, honorarios o cobros habituales). Guardar una
                fuente no acredita dinero hasta que confirmes un cobro.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {incomeSources.map((src) => (
                <div
                  key={src.id}
                  className="neu-inset flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-white">{src.name}</span>
                      <span className="font-mono-num rounded bg-[#00e5ff]/12 px-1.5 py-0.5 text-[10px] font-semibold text-[#00e5ff]">
                        {formatFrequencyLabel(src.frequency)}
                      </span>
                    </div>
                    <p className="font-mono-num mt-0.5 text-xs font-semibold text-[#00ff9d]">
                      {formatCurrencyAmount(src.amount, src.currency)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditIncomeForm(src)}
                      title="Editar fuente"
                      aria-label={`Editar ${src.name}`}
                      className="cursor-pointer rounded-lg border border-white/10 bg-[#12151b] p-1.5 text-slate-400 transition hover:border-[#00e5ff]/50 hover:text-[#00e5ff]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteIncomeSource(src.id)}
                      title="Eliminar fuente"
                      aria-label={`Eliminar ${src.name}`}
                      className="cursor-pointer rounded-lg border border-white/10 bg-[#12151b] p-1.5 text-slate-400 transition hover:border-[#ff2e55]/50 hover:text-[#ff4d6d]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRecordIncomeFromSource(src)}
                      className="btn-neon-primary cursor-pointer rounded-lg px-3 py-1.5 font-mono-num text-xs font-bold"
                    >
                      Registrar cobro
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 3B. PROYECTOS PERSONALIZADOS O ACCESO A COBROS LABORALES Y DE PROYECTOS (EN FINANZAS MICRO) */}
        {showProjects ? (
        <div className="neu-panel relative overflow-hidden rounded-2xl p-5">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#00e5ff] via-purple-400 to-transparent opacity-80" />

          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#00e5ff]/35 bg-[#00e5ff]/10 text-[#00e5ff]">
                <FolderKanban className="h-4 w-4" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-bold tracking-tight text-white">
                    Proyectos
                  </h2>
                  <span
                    className={`font-mono-num rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                      activeProjects.length > 0
                        ? 'border-[#00e5ff]/35 bg-[#00e5ff]/10 text-[#00e5ff]'
                        : 'border-white/10 bg-white/[0.04] text-slate-400'
                    }`}
                  >
                    {activeProjects.length > 0
                      ? `${activeProjects.length} ${activeProjects.length === 1 ? 'activo' : 'activos'}`
                      : 'Sin registrar'}
                  </span>
                </div>
                <p className="font-mono-num text-[11px] text-slate-400">
                  Seguimiento de ingresos reales generados por tus proyectos personales
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {archivedProjects.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowArchivedProjects((v) => !v)}
                  className="font-mono-num cursor-pointer rounded-lg border border-white/10 bg-[#12151b] px-2.5 py-1.5 text-[10px] font-semibold text-slate-400 hover:text-slate-200"
                >
                  {showArchivedProjects
                    ? 'Ocultar archivados'
                    : `Ver archivados (${archivedProjects.length})`}
                </button>
              )}
              <button
                type="button"
                onClick={openNewProjectForm}
                className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#00e5ff]/40 bg-[#00e5ff]/12 px-2.5 py-1.5 text-[11px] font-semibold text-[#00e5ff] transition hover:border-[#00e5ff] hover:bg-[#00e5ff]/20"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Nuevo proyecto</span>
              </button>
            </div>
          </div>

          {projectFormOpen && (
            <form
              onSubmit={submitProjectForm}
              className="neu-inset mb-4 space-y-3 rounded-xl border border-[#00e5ff]/25 p-3.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-[#00e5ff]">
                  {editingProjectId ? 'Editar proyecto' : 'Nuevo proyecto personalizado'}
                </span>
                <button
                  type="button"
                  onClick={() => setProjectFormOpen(false)}
                  aria-label="Cerrar formulario de proyecto"
                  className="cursor-pointer rounded p-1 text-slate-400 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  value={projName}
                  onChange={(e) => setProjName(e.target.value)}
                  placeholder="Nombre del proyecto"
                  aria-label="Nombre del proyecto"
                  className="rounded-lg border border-white/10 bg-[#0b0d12] px-3 py-2 text-xs text-white placeholder:text-slate-600 outline-none focus:border-[#00e5ff]/60"
                />
                <input
                  type="text"
                  value={projDesc}
                  onChange={(e) => setProjDesc(e.target.value)}
                  placeholder="Descripción breve (opcional)"
                  aria-label="Descripción del proyecto"
                  className="rounded-lg border border-white/10 bg-[#0b0d12] px-3 py-2 text-xs text-white placeholder:text-slate-600 outline-none focus:border-[#00e5ff]/60"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!projName.trim()}
                  className="font-mono-num inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#00e5ff]/60 bg-[#00e5ff]/15 px-3.5 py-1.5 text-xs font-bold text-[#00e5ff] transition hover:bg-[#00e5ff]/25 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Guardar proyecto</span>
                </button>
              </div>
            </form>
          )}

          {visibleProjects.length === 0 ? (
            <div className="neu-inset rounded-xl px-4 py-6 text-center">
              <p className="font-display text-sm font-semibold text-slate-200">
                Sin proyectos registrados
              </p>
              <p className="mt-1 font-mono-num text-[11px] text-slate-400">
                Agregá tus propios proyectos o actividades independientes para asociarles cobros
                reales y consultar lo efectivamente generado.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {visibleProjects.map((project) => {
                const generatedUsd = calculateProjectIncomeUsd(project.id, transactions)
                const isArchived = project.status === 'archived'
                return (
                  <div
                    key={project.id}
                    className={`neu-inset flex flex-col justify-between gap-3 rounded-xl p-3.5 ${
                      isArchived ? 'opacity-65' : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-sm font-bold text-white">
                              {project.name}
                            </span>
                            {isArchived && (
                              <span className="font-mono-num rounded bg-white/10 px-1.5 py-0.5 text-[9px] uppercase text-slate-300">
                                Archivado
                              </span>
                            )}
                          </div>
                          {project.description && (
                            <p className="mt-0.5 text-xs text-slate-400">{project.description}</p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditProjectForm(project)}
                            title="Editar proyecto"
                            aria-label={`Editar proyecto ${project.name}`}
                            className="cursor-pointer rounded p-1 text-slate-400 hover:bg-white/10 hover:text-[#00e5ff]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleArchiveProject(project)}
                            title={isArchived ? 'Restaurar proyecto' : 'Archivar proyecto'}
                            aria-label={`${isArchived ? 'Restaurar' : 'Archivar'} proyecto ${project.name}`}
                            className="cursor-pointer rounded p-1 text-slate-400 hover:bg-white/10 hover:text-amber-300"
                          >
                            {isArchived ? (
                              <RotateCcw className="h-3.5 w-3.5" />
                            ) : (
                              <Archive className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProject(project.id)}
                            title="Eliminar proyecto"
                            aria-label={`Eliminar proyecto ${project.name}`}
                            className="cursor-pointer rounded p-1 text-slate-400 hover:bg-[#ff2e55]/15 hover:text-[#ff4d6d]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-2.5 flex items-center justify-between rounded-lg border border-white/[0.05] bg-[#0b0d12] px-2.5 py-1.5 font-mono-num text-[11px]">
                        <span className="text-slate-400">Generado real</span>
                        <span
                          className={
                            generatedUsd > 0 ? 'font-bold text-[#00ff9d]' : 'text-slate-500'
                          }
                        >
                          {generatedUsd > 0 ? formatUsd(generatedUsd) : 'Sin cobros'}
                        </span>
                      </div>
                    </div>

                    {!isArchived && (
                      <button
                        type="button"
                        onClick={() => onRecordIncomeForProject(project)}
                        className="font-mono-num w-full cursor-pointer rounded-lg border border-[#00e5ff]/45 bg-[#00e5ff]/12 px-3 py-1.5 text-xs font-bold text-[#00e5ff] transition hover:border-[#00e5ff] hover:bg-[#00e5ff]/22 hover:text-white"
                      >
                        + Registrar ingreso
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
        ) : (
          <div className="neu-panel relative overflow-hidden rounded-2xl p-5">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#00e5ff] via-[#00ff9d] to-transparent opacity-75" />
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#00e5ff]/35 bg-[#00e5ff]/10 text-[#00e5ff]">
                  <Briefcase className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-white">
                    Cobros laborales y de proyectos
                  </h2>
                  <p className="font-mono-num text-[11px] text-slate-400">
                    Accesos rápidos desde Finanzas · Gestión completa en Mi mundo → Carrera
                  </p>
                </div>
              </div>
            </div>

            {jobs.filter((j) => j.status === 'active').length === 0 && activeProjects.length === 0 ? (
              <div className="neu-inset rounded-xl px-4 py-5 text-center font-mono-num text-[11px] text-slate-400">
                Todavía no cargaste trabajos ni proyectos activos. Podés agregarlos desde{' '}
                <strong className="text-slate-200">Registrar (+)</strong> o en{' '}
                <strong className="text-slate-200">Mi mundo</strong>.
              </div>
            ) : (
              <div className="space-y-3">
                {jobs.filter((j) => j.status === 'active').length > 0 && onRecordJobPayment && (
                  <div className="space-y-2">
                    <div className="font-mono-num text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Trabajos activos (esperado → registrar cobro)
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {jobs
                        .filter((j) => j.status === 'active')
                        .map((job) => (
                          <div
                            key={job.id}
                            className="neu-inset flex items-center justify-between gap-2 rounded-xl px-3 py-2.5"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-xs font-bold text-white">
                                {job.employer}
                              </div>
                              <div className="font-mono-num text-[10px] text-slate-400">
                                Esperado: {formatCurrencyAmount(job.expected_salary, job.currency)}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onRecordJobPayment(job)}
                              className="font-mono-num shrink-0 cursor-pointer rounded-lg border border-[#00ff9d]/45 bg-[#00ff9d]/12 px-2.5 py-1.5 text-[10px] font-bold text-[#00ff9d] transition hover:border-[#00ff9d] hover:bg-[#00ff9d]/22"
                            >
                              Cobrar
                            </button>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {activeProjects.length > 0 && (
                  <div className="space-y-2">
                    <div className="font-mono-num text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Proyectos activos (cobros confirmados)
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {activeProjects.map((project) => {
                        const generatedUsd = calculateProjectIncomeUsd(project.id, transactions)
                        return (
                          <div
                            key={project.id}
                            className="neu-inset flex items-center justify-between gap-2 rounded-xl px-3 py-2.5"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-xs font-bold text-white">
                                {project.name}
                              </div>
                              <div className="font-mono-num text-[10px] text-slate-400">
                                Cobrado: {generatedUsd > 0 ? formatUsd(generatedUsd) : 'Sin cobros'}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onRecordIncomeForProject(project)}
                              className="font-mono-num shrink-0 cursor-pointer rounded-lg border border-[#00e5ff]/45 bg-[#00e5ff]/12 px-2.5 py-1.5 text-[10px] font-bold text-[#00e5ff] transition hover:border-[#00e5ff] hover:bg-[#00e5ff]/22"
                            >
                              + Ingreso
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* COLUMNA DERECHA: GASTOS VARIABLES (ACCESOS RÁPIDOS) Y GASTOS FIJOS */}
      <div className="space-y-6 xl:col-span-5">
        {/* 3C. GASTOS VARIABLES (ACCESOS RÁPIDOS PERSONALIZADOS) */}
        <div className="neu-panel relative overflow-hidden rounded-2xl p-5">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#ff2e55] via-orange-500 to-transparent opacity-85" />

          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#ff2e55]/40 bg-[#ff2e55]/12 text-[#ff4d6d]">
                <ShieldAlert className="h-4 w-4" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-bold tracking-tight text-white">
                    Gastos variables
                  </h2>
                  <span
                    className={`font-mono-num rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                      hasExpenseRegistered
                        ? 'border-[#ff2e55]/35 bg-[#ff2e55]/12 text-[#ff5c7c]'
                        : 'border-white/10 bg-white/[0.04] text-slate-400'
                    }`}
                  >
                    {hasExpenseRegistered
                      ? monthlyExpensesArsUnconverted > 0 && totalExpenses === 0
                        ? `-${formatArs(monthlyExpensesArsUnconverted)} (sin TC)`
                        : monthlyExpensesArsUnconverted > 0
                          ? `-${formatUsd(totalExpenses)} + ${formatArs(monthlyExpensesArsUnconverted)}`
                          : `-${formatUsd(totalExpenses)}`
                      : 'Sin registrar'}
                  </span>
                </div>
                <p className="font-mono-num text-[11px] text-slate-400">
                  Accesos rápidos propios · Crear un atajo no descuenta dinero
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={openNewVarForm}
                className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#ff2e55]/40 bg-[#ff2e55]/12 px-2.5 py-1.5 text-[11px] font-semibold text-[#ff6b85] transition hover:border-[#ff2e55] hover:bg-[#ff2e55]/20"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Acceso rápido</span>
              </button>
              <button
                type="button"
                onClick={onOpenCustomExpense}
                className="font-mono-num cursor-pointer rounded-lg border border-white/10 bg-[#14171e] px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 transition hover:border-[#ff2e55]/50 hover:text-[#ff6b85]"
              >
                - Gasto único
              </button>
            </div>
          </div>

          {varFormOpen && (
            <form
              onSubmit={submitVarForm}
              className="neu-inset mb-4 space-y-2.5 rounded-xl border border-[#ff2e55]/25 p-3.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-[#ff6b85]">
                  {editingVarId ? 'Editar acceso rápido' : 'Nuevo acceso rápido de gasto'}
                </span>
                <button
                  type="button"
                  onClick={() => setVarFormOpen(false)}
                  aria-label="Cerrar formulario de gasto variable"
                  className="cursor-pointer rounded p-1 text-slate-400 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <input
                type="text"
                value={varName}
                onChange={(e) => setVarName(e.target.value)}
                placeholder="Nombre (ej: Café, supermercado, transporte)"
                aria-label="Nombre de acceso rápido de gasto"
                className="w-full rounded-lg border border-white/10 bg-[#0b0d12] px-3 py-2 text-xs text-white placeholder:text-slate-600 outline-none focus:border-[#ff2e55]/60"
              />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={varAmount}
                    onChange={(e) => setVarAmount(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="Importe"
                    aria-label="Importe de acceso rápido de gasto"
                    className="font-mono-num w-full rounded-lg border border-white/10 bg-[#0b0d12] px-2.5 py-2 text-right text-xs font-bold text-white placeholder:text-slate-600 outline-none focus:border-[#ff2e55]/60"
                  />
                  <select
                    value={varCurrency}
                    onChange={(e) => setVarCurrency(e.target.value as CurrencyCode)}
                    aria-label="Moneda de acceso rápido de gasto"
                    className="font-mono-num rounded-lg border border-white/10 bg-[#0b0d12] px-2 py-2 text-xs font-bold text-[#ff6b85] outline-none"
                  >
                    <option value="USD">USD</option>
                    <option value="ARS">ARS</option>
                  </select>
                </div>
                <input
                  type="text"
                  value={varCategory}
                  onChange={(e) => setVarCategory(e.target.value)}
                  placeholder="Categoría (opcional)"
                  aria-label="Categoría de gasto variable"
                  className="rounded-lg border border-white/10 bg-[#0b0d12] px-3 py-2 text-xs text-white placeholder:text-slate-600 outline-none focus:border-[#ff2e55]/60"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!varName.trim() || (Number(varAmount) || 0) <= 0}
                  className="btn-crimson-confirm inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 font-mono-num text-xs font-bold disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Guardar acceso rápido</span>
                </button>
              </div>
            </form>
          )}

          {variableTemplates.length === 0 ? (
            <div className="neu-inset rounded-xl px-4 py-6 text-center">
              <p className="font-display text-sm font-semibold text-slate-200">
                Sin accesos rápidos de gastos
              </p>
              <p className="mt-1 font-mono-num text-[11px] text-slate-400">
                Creá atajos para tus gastos frecuentes o cargá gastos puntuales desde «- Gasto».
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {variableTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#ff2e55]/20 bg-[#141118] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-slate-100 sm:text-sm">
                      {tpl.name}
                    </div>
                    <div className="font-mono-num mt-0.5 flex items-center gap-2 text-[11px] text-slate-400">
                      <span className="font-semibold text-[#ff5c7c]">
                        {formatCurrencyAmount(tpl.amount, tpl.currency)}
                      </span>
                      {tpl.category && <span>· {tpl.category}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditVarForm(tpl)}
                      title="Editar acceso rápido"
                      aria-label={`Editar gasto ${tpl.name}`}
                      className="cursor-pointer rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteExpenseTemplate(tpl.id)}
                      title="Eliminar acceso rápido"
                      aria-label={`Eliminar gasto ${tpl.name}`}
                      className="cursor-pointer rounded-md p-1 text-slate-400 hover:bg-[#ff2e55]/20 hover:text-[#ff4d6d]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRecordExpenseFromTemplate(tpl)}
                      className="font-mono-num cursor-pointer rounded-lg border border-[#ff2e55]/50 bg-[#ff2e55]/15 px-2.5 py-1.5 text-[11px] font-bold text-[#ff6b85] transition hover:border-[#ff2e55] hover:bg-[#ff2e55]/25 hover:text-white"
                    >
                      Registrar gasto
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 3D. GASTOS FIJOS (COMPROMISOS MENSUALES PERSONALIZADOS) */}
        <div className="neu-panel relative overflow-hidden rounded-2xl p-5">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-amber-400 via-[#ff2e55] to-transparent opacity-80" />

          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-400/10 text-amber-300">
                <CalendarClock className="h-4 w-4" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-bold tracking-tight text-white">
                    Gastos fijos
                  </h2>
                  <span
                    className={`font-mono-num rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                      fixedTemplates.length > 0
                        ? 'border-amber-400/35 bg-amber-400/10 text-amber-200'
                        : 'border-white/10 bg-white/[0.04] text-slate-400'
                    }`}
                  >
                    {fixedTemplates.length > 0
                      ? `${fixedTemplates.length} ${fixedTemplates.length === 1 ? 'compromiso' : 'compromisos'}`
                      : 'Sin registrar'}
                  </span>
                </div>
                <p className="font-mono-num text-[11px] text-slate-400">
                  Compromisos recurrentes · Sin débitos ni pagos automáticos
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={openNewFixedForm}
              className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-400/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 transition hover:border-amber-400 hover:bg-amber-400/20"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Nuevo gasto fijo</span>
            </button>
          </div>

          {fixedFormOpen && (
            <form
              onSubmit={submitFixedForm}
              className="neu-inset mb-4 space-y-2.5 rounded-xl border border-amber-400/25 p-3.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-amber-200">
                  {editingFixedId ? 'Editar gasto fijo' : 'Nuevo compromiso recurrente'}
                </span>
                <button
                  type="button"
                  onClick={() => setFixedFormOpen(false)}
                  aria-label="Cerrar formulario de gasto fijo"
                  className="cursor-pointer rounded p-1 text-slate-400 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <input
                type="text"
                value={fixedName}
                onChange={(e) => setFixedName(e.target.value)}
                placeholder="Nombre (ej: Alquiler, internet, obra social)"
                aria-label="Nombre de gasto fijo"
                className="w-full rounded-lg border border-white/10 bg-[#0b0d12] px-3 py-2 text-xs text-white placeholder:text-slate-600 outline-none focus:border-amber-400/60"
              />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={fixedAmount}
                    onChange={(e) => setFixedAmount(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="Importe"
                    aria-label="Importe de gasto fijo"
                    className="font-mono-num w-full rounded-lg border border-white/10 bg-[#0b0d12] px-2.5 py-2 text-right text-xs font-bold text-white placeholder:text-slate-600 outline-none focus:border-amber-400/60"
                  />
                  <select
                    value={fixedCurrency}
                    onChange={(e) => setFixedCurrency(e.target.value as CurrencyCode)}
                    aria-label="Moneda de gasto fijo"
                    className="font-mono-num rounded-lg border border-white/10 bg-[#0b0d12] px-2 py-2 text-xs font-bold text-amber-200 outline-none"
                  >
                    <option value="USD">USD</option>
                    <option value="ARS">ARS</option>
                  </select>
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  value={fixedDueDay}
                  onChange={(e) => setFixedDueDay(e.target.value.replace(/[^\d]/g, '').slice(0, 2))}
                  placeholder="Día vto. (1-31 opc.)"
                  aria-label="Día de vencimiento opcional"
                  className="font-mono-num rounded-lg border border-white/10 bg-[#0b0d12] px-3 py-2 text-xs text-white placeholder:text-slate-600 outline-none focus:border-amber-400/60"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1">
                  {FIXED_EXPENSE_FREQUENCIES.map((freq) => (
                    <button
                      key={freq}
                      type="button"
                      onClick={() => setFixedFreq(freq)}
                      className={`font-mono-num cursor-pointer rounded-md border px-2 py-1 text-[10px] font-semibold transition ${
                        fixedFreq === freq
                          ? 'border-amber-400/60 bg-amber-400/15 text-amber-200'
                          : 'border-white/[0.08] bg-[#12151b] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {formatFrequencyLabel(freq)}
                    </button>
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={!fixedName.trim() || (Number(fixedAmount) || 0) <= 0}
                  className="font-mono-num inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-400/60 bg-amber-400/15 px-3 py-1.5 text-xs font-bold text-amber-200 transition hover:bg-amber-400/25 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Guardar</span>
                </button>
              </div>
            </form>
          )}

          {fixedTemplates.length === 0 ? (
            <div className="neu-inset rounded-xl px-4 py-6 text-center">
              <p className="font-display text-sm font-semibold text-slate-200">
                Sin gastos fijos registrados
              </p>
              <p className="mt-1 font-mono-num text-[11px] text-slate-400">
                Cargá tus compromisos mensuales o servicios con vencimiento opcional. El dinero solo
                se descuenta cuando confirmás el pago.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {fixedTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="neu-inset flex flex-wrap items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Receipt className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                      <span className="truncate text-xs font-bold text-slate-100 sm:text-sm">
                        {tpl.name}
                      </span>
                    </div>
                    <div className="font-mono-num mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                      <span className="font-semibold text-amber-200">
                        {formatCurrencyAmount(tpl.amount, tpl.currency)}
                      </span>
                      {tpl.frequency && <span>· {formatFrequencyLabel(tpl.frequency)}</span>}
                      {tpl.due_day && <span>· Vence día {tpl.due_day}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditFixedForm(tpl)}
                      title="Editar gasto fijo"
                      aria-label={`Editar gasto fijo ${tpl.name}`}
                      className="cursor-pointer rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteExpenseTemplate(tpl.id)}
                      title="Eliminar gasto fijo"
                      aria-label={`Eliminar gasto fijo ${tpl.name}`}
                      className="cursor-pointer rounded-md p-1 text-slate-400 hover:bg-[#ff2e55]/20 hover:text-[#ff4d6d]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRecordExpenseFromTemplate(tpl)}
                      className="font-mono-num cursor-pointer rounded-lg border border-amber-400/45 bg-amber-400/12 px-2.5 py-1.5 text-[11px] font-bold text-amber-200 transition hover:border-amber-400 hover:bg-amber-400/22 hover:text-white"
                    >
                      Registrar pago
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
