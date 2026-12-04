'use client'

import { useEffect, useRef, useState } from 'react'
import {
  Briefcase,
  CreditCard,
  Dumbbell,
  FolderKanban,
  Package,
  Plus,
  ShieldAlert,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react'
import { formatCurrencyAmount, formatUsd } from '@/lib/rpgLogic'
import type {
  CustomHabitRow,
  DebtRow,
  UserJobRow,
  UserProjectRow,
} from '@/types/database'

interface QuickRegisterSheetProps {
  open: boolean
  activeDebts: DebtRow[]
  activeJobs: UserJobRow[]
  activeProjects: UserProjectRow[]
  customHabits: CustomHabitRow[]
  onClose: () => void
  onOpenIncome: () => void
  onOpenExpense: () => void
  onOpenPayDebt: (debt: DebtRow) => void
  onOpenInitialSetup: () => void
  onRecordJobPayment: (job: UserJobRow) => void
  onRecordProjectIncome: (project: UserProjectRow) => void
  onOpenAddAssetInitial: () => void
  onOpenBuyAsset: () => void
  onOpenAddDebt: () => void
  onOpenAddJob: () => void
  onOpenAddProject: () => void
  onTriggerHabit: (habit: CustomHabitRow) => void
  onGoToHabits: () => void
}

export default function QuickRegisterSheet({
  open,
  activeDebts,
  activeJobs,
  activeProjects,
  customHabits,
  onClose,
  onOpenIncome,
  onOpenExpense,
  onOpenPayDebt,
  onOpenInitialSetup,
  onRecordJobPayment,
  onRecordProjectIncome,
  onOpenAddAssetInitial,
  onOpenBuyAsset,
  onOpenAddDebt,
  onOpenAddJob,
  onOpenAddProject,
  onTriggerHabit,
  onGoToHabits,
}: QuickRegisterSheetProps) {
  const [selectedDebtId, setSelectedDebtId] = useState<string>('')
  const prevOpenRef = useRef(false)

  useEffect(() => {
    const justOpened = open && !prevOpenRef.current
    prevOpenRef.current = open
    if (!open) return

    if (justOpened) {
      setSelectedDebtId(activeDebts[0]?.id ?? '')
      return
    }
    if (selectedDebtId && !activeDebts.some((d) => d.id === selectedDebtId)) {
      setSelectedDebtId(activeDebts[0]?.id ?? '')
    }
  }, [open, activeDebts, selectedDebtId])

  useEffect(() => {
    if (!open) return
    const previousActive =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
      previousActive?.focus()
    }
  }, [open, onClose])

  if (!open) return null

  const selectedDebt =
    activeDebts.find((d) => d.id === selectedDebtId) ?? activeDebts[0] ?? null
  const selectedDebtIndex = selectedDebt
    ? activeDebts.findIndex((d) => d.id === selectedDebt.id)
    : -1

  const runAndClose = (fn: () => void) => {
    onClose()
    fn()
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Registrar acontecimiento"
      data-testid="quick-register-sheet"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-[#00e5ff]/30 bg-[#0d1018] shadow-[0_24px_80px_rgba(0,0,0,0.92)] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#00e5ff] via-[#00ff9d] to-[#ff2e55]" />

        {/* Encabezado */}
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#00ff9d]/45 bg-[#00ff9d]/12 text-[#00ff9d]">
              <Plus className="h-4 w-4 stroke-[2.6]" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-white sm:text-lg">
                Registrar (+)
              </h2>
              <p className="font-mono-num text-[11px] text-slate-400">
                Un único registro actualiza Finanzas, Inicio y Mi mundo al instante
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="close-register-sheet-btn"
            onClick={onClose}
            aria-label="Cerrar menú Registrar"
            className="cursor-pointer rounded-lg border border-white/10 bg-white/[0.04] p-2 text-slate-400 transition hover:border-white/25 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Contenido scrollable por grupos */}
        <div
          className="flex-1 space-y-5 overflow-y-auto px-5 py-4"
          style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
        >
          {/* GRUPO 1: FINANZAS */}
          <div className="space-y-2.5">
            <div className="font-mono-num text-[10px] font-bold uppercase tracking-[0.18em] text-[#00ff9d]">
              Finanzas · MICRO
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                data-testid="register-action-income"
                onClick={() => runAndClose(onOpenIncome)}
                className="flex cursor-pointer items-center gap-3 rounded-xl border border-[#00e5ff]/25 bg-[#00e5ff]/[0.06] px-3.5 py-3 text-left transition hover:border-[#00e5ff]/65 hover:bg-[#00e5ff]/12"
              >
                <TrendingUp className="h-4 w-4 shrink-0 text-[#00e5ff]" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white">Registrar ingreso</div>
                  <div className="font-mono-num truncate text-[10px] text-slate-400">
                    Acredita en Banco o Efectivo (ARS/USD)
                  </div>
                </div>
              </button>

              <button
                type="button"
                data-testid="register-action-expense"
                onClick={() => runAndClose(onOpenExpense)}
                className="flex cursor-pointer items-center gap-3 rounded-xl border border-[#ff2e55]/25 bg-[#ff2e55]/[0.06] px-3.5 py-3 text-left transition hover:border-[#ff2e55]/65 hover:bg-[#ff2e55]/12"
              >
                <ShieldAlert className="h-4 w-4 shrink-0 text-[#ff5c7c]" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white">Registrar gasto</div>
                  <div className="font-mono-num truncate text-[10px] text-slate-400">
                    Descuenta caja o suma a tarjeta
                  </div>
                </div>
              </button>

              {selectedDebt && (
                <div className="flex flex-col gap-2 rounded-xl border border-[#00ff9d]/25 bg-[#00ff9d]/[0.06] p-3">
                  <button
                    type="button"
                    data-testid="register-action-pay-debt"
                    onClick={() => runAndClose(() => onOpenPayDebt(selectedDebt))}
                    className="flex w-full cursor-pointer items-center gap-3 text-left transition hover:opacity-95"
                  >
                    <CreditCard className="h-4 w-4 shrink-0 text-[#00ff9d]" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-bold text-white">
                        Registrar pago de deuda
                      </div>
                      <div className="font-mono-num truncate text-[10px] text-slate-300">
                        #{selectedDebtIndex + 1} {selectedDebt.name} ·{' '}
                        {formatUsd(
                          Math.max(
                            0,
                            Number(selectedDebt.total_amount) - Number(selectedDebt.paid_amount),
                          ),
                        )}
                      </div>
                    </div>
                  </button>

                  {activeDebts.length > 1 && (
                    <div className="border-t border-white/[0.07] pt-2">
                      <label
                        htmlFor="quick-register-debt-select"
                        className="sr-only"
                      >
                        Elegir deuda pendiente a pagar
                      </label>
                      <select
                        id="quick-register-debt-select"
                        data-testid="register-debt-select"
                        value={selectedDebt.id}
                        onChange={(e) => setSelectedDebtId(e.target.value)}
                        className="font-mono-num w-full cursor-pointer rounded-lg border border-white/15 bg-[#090d14] px-2.5 py-1.5 text-[11px] text-slate-200 outline-none focus:border-[#00ff9d]"
                      >
                        {activeDebts.map((debt, idx) => {
                          const rem = Math.max(
                            0,
                            Number(debt.total_amount) - Number(debt.paid_amount),
                          )
                          return (
                            <option key={debt.id} value={debt.id}>
                              #{idx + 1} {debt.name} — Pendiente {formatUsd(rem)}
                              {idx === 0 ? ' (Sugerida)' : ''}
                            </option>
                          )
                        })}
                      </select>
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                data-testid="register-action-balances"
                onClick={() => runAndClose(onOpenInitialSetup)}
                className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-left transition hover:border-[#00e5ff]/50 hover:bg-white/[0.06]"
              >
                <SlidersHorizontal className="h-4 w-4 shrink-0 text-slate-300" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white">Ajustar saldos</div>
                  <div className="font-mono-num truncate text-[10px] text-slate-400">
                    Banco/Efectivo ARS y USD + cotización
                  </div>
                </div>
              </button>
            </div>

            {/* Accesos directos a cobros laborales y de proyectos existentes */}
            {activeJobs.length > 0 && (
              <div className="rounded-xl border border-white/[0.07] bg-[#121620] p-3">
                <div className="mb-2 font-mono-num text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Registrar cobro de sueldo
                </div>
                <div className="flex flex-wrap gap-2">
                  {activeJobs.map((job) => (
                    <button
                      key={job.id}
                      type="button"
                      onClick={() => runAndClose(() => onRecordJobPayment(job))}
                      className="font-mono-num inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-lg border border-[#00ff9d]/35 bg-[#00ff9d]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#00ff9d] transition hover:border-[#00ff9d] hover:bg-[#00ff9d]/20"
                    >
                      <Briefcase className="h-3 w-3 shrink-0" />
                      <span className="truncate">
                        {job.employer} ({formatCurrencyAmount(job.expected_salary, job.currency)})
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeProjects.length > 0 && (
              <div className="rounded-xl border border-white/[0.07] bg-[#121620] p-3">
                <div className="mb-2 font-mono-num text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Registrar ingreso de proyecto
                </div>
                <div className="flex flex-wrap gap-2">
                  {activeProjects.map((project) => (
                    <button
                      key={project.id}
                      type="button"
                      onClick={() => runAndClose(() => onRecordProjectIncome(project))}
                      className="font-mono-num inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-lg border border-[#00e5ff]/35 bg-[#00e5ff]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#00e5ff] transition hover:border-[#00e5ff] hover:bg-[#00e5ff]/20"
                    >
                      <FolderKanban className="h-3 w-3 shrink-0" />
                      <span className="truncate">{project.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* GRUPO 2: PATRIMONIO */}
          <div className="space-y-2.5">
            <div className="font-mono-num text-[10px] font-bold uppercase tracking-[0.18em] text-[#00e5ff]">
              Patrimonio · MACRO
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                data-testid="register-action-asset-initial"
                onClick={() => runAndClose(onOpenAddAssetInitial)}
                className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-left transition hover:border-[#00ff9d]/50 hover:bg-[#00ff9d]/[0.06]"
              >
                <Package className="h-4 w-4 shrink-0 text-[#00ff9d]" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white">Agregar activo</div>
                  <div className="font-mono-num truncate text-[10px] text-slate-400">
                    Bien preexistente
                  </div>
                </div>
              </button>

              <button
                type="button"
                data-testid="register-action-asset-buy"
                onClick={() => runAndClose(onOpenBuyAsset)}
                className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-left transition hover:border-[#00e5ff]/50 hover:bg-[#00e5ff]/[0.06]"
              >
                <ShoppingBag className="h-4 w-4 shrink-0 text-[#00e5ff]" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white">Compra de activo</div>
                  <div className="font-mono-num truncate text-[10px] text-slate-400">
                    Descuenta de liquidez
                  </div>
                </div>
              </button>

              <button
                type="button"
                data-testid="register-action-debt"
                onClick={() => runAndClose(onOpenAddDebt)}
                className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-left transition hover:border-[#ff2e55]/50 hover:bg-[#ff2e55]/[0.06]"
              >
                <CreditCard className="h-4 w-4 shrink-0 text-[#ff5c7c]" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white">Agregar deuda</div>
                  <div className="font-mono-num truncate text-[10px] text-slate-400">
                    Tarjeta o préstamo
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* GRUPO 3: CARRERA */}
          <div className="space-y-2.5">
            <div className="font-mono-num text-[10px] font-bold uppercase tracking-[0.18em] text-purple-300">
              Carrera profesional
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                data-testid="register-action-job"
                onClick={() => runAndClose(onOpenAddJob)}
                className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-left transition hover:border-[#00e5ff]/50 hover:bg-white/[0.06]"
              >
                <Briefcase className="h-4 w-4 shrink-0 text-[#00e5ff]" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white">Agregar trabajo</div>
                  <div className="font-mono-num truncate text-[10px] text-slate-400">
                    Empleador, salario y día de cobro
                  </div>
                </div>
              </button>

              <button
                type="button"
                data-testid="register-action-project"
                onClick={() => runAndClose(onOpenAddProject)}
                className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-left transition hover:border-purple-400/50 hover:bg-white/[0.06]"
              >
                <FolderKanban className="h-4 w-4 shrink-0 text-purple-300" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white">Agregar proyecto</div>
                  <div className="font-mono-num truncate text-[10px] text-slate-400">
                    Proyecto personal para vincular cobros
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* GRUPO 4: VIDA PERSONAL */}
          <div className="space-y-2.5">
            <div className="font-mono-num text-[10px] font-bold uppercase tracking-[0.18em] text-sky-300">
              Vida personal
            </div>
            {customHabits.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {customHabits.map((habit) => (
                  <button
                    key={habit.id}
                    type="button"
                    onClick={() => runAndClose(() => onTriggerHabit(habit))}
                    className="font-mono-num inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-400/10 px-3 py-2 text-xs font-semibold text-sky-200 transition hover:border-sky-400 hover:bg-sky-400/20"
                  >
                    <Dumbbell className="h-3.5 w-3.5 text-sky-300" />
                    <span>{habit.name}</span>
                    <span className="text-[10px] text-[#00ff9d]">+{habit.xp_reward} exp.</span>
                  </button>
                ))}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => runAndClose(onGoToHabits)}
                className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-left transition hover:border-sky-400/45 hover:bg-sky-400/[0.06]"
              >
                <Sparkles className="h-4 w-4 shrink-0 text-sky-300" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white">
                    Configurar hábito o estado físico
                  </div>
                  <div className="font-mono-num truncate text-[10px] text-slate-400">
                    Creá tus propios hábitos en Mi mundo → Estado físico y hábitos
                  </div>
                </div>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
