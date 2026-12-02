'use client'

import { useState } from 'react'
import {
  Briefcase,
  GraduationCap,
  HeartPulse,
  Rocket,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  UtensilsCrossed,
  Wine,
} from 'lucide-react'
import {
  EXPENSE_PRESETS,
  INCOME_PRESETS,
  formatUsd,
  type ExpensePreset,
  type IncomePreset,
} from '@/lib/rpgLogic'

interface CashFlowDeckProps {
  totalIncome: number
  totalExpenses: number
  hasIncomeRegistered: boolean
  hasExpenseRegistered: boolean
  onTriggerIncomePreset: (preset: IncomePreset, customAmount?: number) => void
  onTriggerExpensePreset: (preset: ExpensePreset) => void
  onOpenCustomIncome: () => void
  onOpenCustomExpense: () => void
}

export default function CashFlowDeck({
  totalIncome,
  totalExpenses,
  hasIncomeRegistered,
  hasExpenseRegistered,
  onTriggerIncomePreset,
  onTriggerExpensePreset,
  onOpenCustomIncome,
  onOpenCustomExpense,
}: CashFlowDeckProps) {
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>({})

  const fixedIncomes = INCOME_PRESETS.filter((p) => p.category === 'fixed')
  const variableIncomes = INCOME_PRESETS.filter((p) => p.category === 'variable')

  const getEffectiveAmount = (preset: IncomePreset) => {
    const raw = customAmounts[preset.id]
    if (!raw) return preset.defaultAmountUsd
    const parsed = Number(raw.replace(/[^\d]/g, ''))
    return parsed > 0 ? parsed : preset.defaultAmountUsd
  }

  return (
    <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* INGRESOS MENSUALES (FLUJO DE DINERO) */}
      <div className="neu-panel relative overflow-hidden rounded-2xl p-5 xl:col-span-7">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#00ff9d] via-[#00e5ff] to-transparent opacity-80" />

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#00ff9d]/35 bg-[#00ff9d]/10 text-[#00ff9d]">
              <TrendingUp className="h-4 w-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-bold tracking-tight text-white">
                  Ingresos mensuales
                </h2>
                <span
                  className={`font-mono-num rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                    hasIncomeRegistered
                      ? 'border-[#00ff9d]/30 bg-[#00ff9d]/10 text-[#00ff9d]'
                      : 'border-white/10 bg-white/[0.04] text-slate-400'
                  }`}
                >
                  {hasIncomeRegistered ? `+${formatUsd(totalIncome)}` : 'Sin registrar'}
                </span>
              </div>
              <p className="font-mono-num text-[11px] text-slate-400">
                Flujo de dinero entrante · Cada cobro suma experiencia y actualiza tu patrimonio neto
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenCustomIncome}
            className="font-mono-num cursor-pointer rounded-lg border border-[#00e5ff]/35 bg-[#00e5ff]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#00e5ff] transition hover:border-[#00e5ff] hover:bg-[#00e5ff]/20"
          >
            + Otro ingreso
          </button>
        </div>

        <div className="space-y-4">
          {/* Fijos */}
          <div>
            <div className="mb-2 flex items-center gap-1.5 font-mono-num text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              <GraduationCap className="h-3.5 w-3.5" />
              <span>Ingresos fijos</span>
            </div>
            <div className="grid grid-cols-1 gap-2.5">
              {fixedIncomes.map((preset) => {
                const amt = getEffectiveAmount(preset)
                return (
                  <div
                    key={preset.id}
                    className="neu-inset flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-white">{preset.label}</span>
                        <span className="font-mono-num rounded bg-[#00ff9d]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#00ff9d]">
                          +{preset.xpReward} exp.
                        </span>
                      </div>
                      <p className="text-xs text-slate-400">{preset.subtitle}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <span className="font-mono-num pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-500">
                          US$
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={customAmounts[preset.id] ?? String(preset.defaultAmountUsd)}
                          onChange={(e) =>
                            setCustomAmounts((prev) => ({
                              ...prev,
                              [preset.id]: e.target.value.replace(/[^\d]/g, ''),
                            }))
                          }
                          aria-label={`Importe de ${preset.label}`}
                          className="font-mono-num w-24 rounded-lg border border-white/10 bg-[#0b0d12] py-1.5 pl-9 pr-2 text-right text-xs font-bold text-slate-100 outline-none focus:border-[#00ff9d]/60"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => onTriggerIncomePreset(preset, amt)}
                        className="btn-neon-primary cursor-pointer rounded-lg px-3.5 py-1.5 font-mono-num text-xs font-bold"
                      >
                        Registrar cobro
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Variables (Emprendimientos) */}
          <div>
            <div className="mb-2 flex items-center gap-1.5 font-mono-num text-[11px] font-semibold uppercase tracking-wider text-[#00e5ff]">
              <Rocket className="h-3.5 w-3.5" />
              <span>Ingresos variables (emprendimientos)</span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {variableIncomes.map((preset) => {
                const amt = getEffectiveAmount(preset)
                const Icon =
                  preset.id === 'inc-msl'
                    ? Briefcase
                    : preset.id === 'inc-taykay'
                      ? Rocket
                      : Sparkles
                return (
                  <div
                    key={preset.id}
                    className="neu-inset flex flex-col justify-between gap-3 rounded-xl p-3.5 transition hover:border-[#00e5ff]/30"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-sm font-bold text-white">
                          <Icon className="h-3.5 w-3.5 shrink-0 text-[#00e5ff]" />
                          {preset.label}
                        </span>
                        <span className="font-mono-num shrink-0 rounded bg-[#00e5ff]/12 px-1.5 py-0.5 text-[10px] font-bold text-[#00e5ff]">
                          +{preset.xpReward} exp.
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-snug text-slate-400">{preset.subtitle}</p>
                    </div>

                    <div className="space-y-2">
                      <div className="relative">
                        <span className="font-mono-num pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-500">
                          US$
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={customAmounts[preset.id] ?? String(preset.defaultAmountUsd)}
                          onChange={(e) =>
                            setCustomAmounts((prev) => ({
                              ...prev,
                              [preset.id]: e.target.value.replace(/[^\d]/g, ''),
                            }))
                          }
                          aria-label={`Importe de ${preset.label}`}
                          className="font-mono-num w-full rounded-lg border border-white/10 bg-[#0b0d12] py-1.5 pl-9 pr-2.5 text-right text-xs font-bold text-slate-100 outline-none focus:border-[#00e5ff]/60"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => onTriggerIncomePreset(preset, amt)}
                        className="font-mono-num w-full cursor-pointer rounded-lg border border-[#00e5ff]/45 bg-[#00e5ff]/12 px-3 py-1.5 text-xs font-bold text-[#00e5ff] transition hover:border-[#00e5ff] hover:bg-[#00e5ff]/22 hover:text-white"
                      >
                        + Cobrar {formatUsd(amt)}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      {/* GASTOS COTIDIANOS / HORMIGA */}
      <div className="neu-panel relative overflow-hidden rounded-2xl p-5 xl:col-span-5">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#ff2e55] via-orange-500 to-transparent opacity-85" />

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#ff2e55]/40 bg-[#ff2e55]/12 text-[#ff4d6d]">
              <ShieldAlert className="h-4 w-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-bold tracking-tight text-white">
                  Gastos cotidianos
                </h2>
                <span
                  className={`font-mono-num rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                    hasExpenseRegistered
                      ? 'border-[#ff2e55]/35 bg-[#ff2e55]/12 text-[#ff5c7c]'
                      : 'border-white/10 bg-white/[0.04] text-slate-400'
                  }`}
                >
                  {hasExpenseRegistered ? `-${formatUsd(totalExpenses)}` : 'Sin registrar'}
                </span>
              </div>
              <p className="font-mono-num text-[11px] text-slate-400">
                Accesos rápidos · Restan saldo disponible e impactan tu salud financiera
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenCustomExpense}
            className="font-mono-num cursor-pointer rounded-lg border border-[#ff2e55]/35 bg-[#ff2e55]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#ff6b85] transition hover:border-[#ff2e55] hover:bg-[#ff2e55]/20"
          >
            - Otro gasto
          </button>
        </div>

        <div className="space-y-2.5">
          {EXPENSE_PRESETS.map((preset) => {
            const isDrink = preset.id.includes('fernet')
            const Icon = isDrink ? Wine : UtensilsCrossed
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onTriggerExpensePreset(preset)}
                className="group flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#ff2e55]/20 bg-[#141118] px-3.5 py-3 text-left transition hover:border-[#ff2e55]/65 hover:bg-[#1e1218] active:scale-[0.99]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#ff2e55]/30 bg-[#ff2e55]/12 text-[#ff5c7c] transition group-hover:bg-[#ff2e55]/25">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-slate-100 sm:text-sm">
                      {preset.label}
                    </div>
                    <div className="text-[11px] text-slate-400">{preset.detail}</div>
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-0.5 font-mono-num">
                  <span className="text-xs font-bold text-[#ff4d6d]">
                    -{formatUsd(preset.amountUsd)}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded bg-[#ff2e55]/20 px-1.5 py-0.5 text-[10px] font-semibold text-orange-300">
                    <HeartPulse className="h-2.5 w-2.5" />-{preset.healthImpact} salud
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}
