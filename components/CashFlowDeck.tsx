'use client'

import { useState } from 'react'
import {
  Briefcase,
  Flame,
  GraduationCap,
  Rocket,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  UtensilsCrossed,
  Wine,
} from 'lucide-react'
import {
  ANT_EXPENSE_PRESETS,
  INCOME_PRESETS,
  formatUsd,
  type AntExpensePreset,
  type IncomePreset,
} from '@/lib/rpgLogic'

interface CashFlowDeckProps {
  totalIncome: number
  totalExpenses: number
  onTriggerIncomePreset: (preset: IncomePreset, customAmount?: number) => void
  onTriggerAntExpense: (preset: AntExpensePreset) => void
  onOpenCustomIncome: () => void
  onOpenCustomExpense: () => void
}

export default function CashFlowDeck({
  totalIncome,
  totalExpenses,
  onTriggerIncomePreset,
  onTriggerAntExpense,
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
      {/* 2. MÓDULO DE INGRESOS MENSUALES (FIJOS + VARIABLES) */}
      <div className="neu-panel relative overflow-hidden rounded-2xl p-5 xl:col-span-7">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#00ff9d] via-[#00e5ff] to-transparent opacity-80" />

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#00ff9d]/35 bg-[#00ff9d]/10 text-[#00ff9d]">
              <TrendingUp className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-lg font-bold tracking-tight text-white">
                  Ingresos Mensuales
                </h2>
                <span className="font-mono-num rounded-md border border-[#00ff9d]/30 bg-[#00ff9d]/10 px-2 py-0.5 text-[10px] font-bold text-[#00ff9d]">
                  +{formatUsd(totalIncome)}
                </span>
              </div>
              <p className="font-mono-num text-[10px] uppercase tracking-wider text-slate-400">
                CASH FLOW REAL // 1 CLIC REGISTRA EN SUPABASE + SUBE NET WORTH Y XP
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenCustomIncome}
            className="font-mono-num cursor-pointer rounded-lg border border-[#00e5ff]/35 bg-[#00e5ff]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#00e5ff] transition hover:border-[#00e5ff] hover:bg-[#00e5ff]/20"
          >
            + Monto libre
          </button>
        </div>

        <div className="space-y-4">
          {/* Categoría FIJOS */}
          <div>
            <div className="mb-2 flex items-center gap-1.5 font-mono-num text-[10px] font-bold uppercase tracking-widest text-emerald-400">
              <GraduationCap className="h-3.5 w-3.5" />
              <span>INGRESOS FIJOS (SUELDO)</span>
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
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white">{preset.label}</span>
                        <span className="font-mono-num rounded bg-[#00ff9d]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#00ff9d]">
                          +{preset.xpReward} XP
                        </span>
                      </div>
                      <p className="font-mono-num text-[11px] text-slate-400">{preset.subtitle}</p>
                    </div>

                    <div className="flex items-center gap-2">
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
                          aria-label={`Monto sueldo ${preset.label}`}
                          className="font-mono-num w-24 rounded-lg border border-white/10 bg-[#0b0d12] py-1.5 pl-9 pr-2 text-right text-xs font-bold text-slate-100 outline-none focus:border-[#00ff9d]/60"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => onTriggerIncomePreset(preset, amt)}
                        className="btn-neon-attack cursor-pointer rounded-lg px-3.5 py-1.5 font-mono-num text-xs font-bold"
                      >
                        Cobrar sueldo
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Categoría VARIABLES (Emprendimientos) */}
          <div>
            <div className="mb-2 flex items-center gap-1.5 font-mono-num text-[10px] font-bold uppercase tracking-widest text-[#00e5ff]">
              <Rocket className="h-3.5 w-3.5" />
              <span>INGRESOS VARIABLES (EMPRENDIMIENTOS)</span>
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
                          <Icon className="h-3.5 w-3.5 text-[#00e5ff]" />
                          {preset.label}
                        </span>
                        <span className="font-mono-num rounded bg-[#00e5ff]/12 px-1.5 py-0.5 text-[9px] font-bold text-[#00e5ff]">
                          +{preset.xpReward} XP
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-slate-400">
                        {preset.subtitle}
                      </p>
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
                          aria-label={`Monto ingreso ${preset.label}`}
                          className="font-mono-num w-full rounded-lg border border-white/10 bg-[#0b0d12] py-1.5 pl-9 pr-2.5 text-right text-xs font-bold text-slate-100 outline-none focus:border-[#00e5ff]/60"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => onTriggerIncomePreset(preset, amt)}
                        className="font-mono-num w-full cursor-pointer rounded-lg border border-[#00e5ff]/45 bg-[#00e5ff]/12 px-3 py-1.5 text-[11px] font-bold text-[#00e5ff] transition hover:border-[#00e5ff] hover:bg-[#00e5ff]/22 hover:text-white"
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

      {/* 3. MÓDULO DE GASTOS HORMIGA (DAÑO AL HP) */}
      <div className="neu-panel relative overflow-hidden rounded-2xl p-5 xl:col-span-5">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#ff2e55] via-orange-500 to-transparent opacity-85" />

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#ff2e55]/40 bg-[#ff2e55]/12 text-[#ff4d6d]">
              <ShieldAlert className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-lg font-bold tracking-tight text-white">
                  Gastos Hormiga (Daño HP)
                </h2>
                <span className="font-mono-num rounded-md border border-[#ff2e55]/35 bg-[#ff2e55]/12 px-2 py-0.5 text-[10px] font-bold text-[#ff5c7c]">
                  -{formatUsd(totalExpenses)}
                </span>
              </div>
              <p className="font-mono-num text-[10px] uppercase tracking-wider text-slate-400">
                PRESETS DE DAÑO // RESTA SALDO, BAJA HP Y DISPARA GLITCH ROJO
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
          {ANT_EXPENSE_PRESETS.map((preset) => {
            const isDrink = preset.id.includes('fernet')
            const Icon = isDrink ? Wine : UtensilsCrossed
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onTriggerAntExpense(preset)}
                className="group flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#ff2e55]/20 bg-[#141118] px-3.5 py-3 text-left transition hover:border-[#ff2e55]/70 hover:bg-[#1e1218] hover:shadow-[0_0_20px_rgba(255,46,85,0.18)] active:scale-[0.99]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#ff2e55]/30 bg-[#ff2e55]/12 text-[#ff5c7c] transition group-hover:bg-[#ff2e55]/25">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-slate-100 sm:text-sm">
                      {preset.label}
                    </div>
                    <div className="font-mono-num text-[10px] text-slate-400">{preset.detail}</div>
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-0.5 font-mono-num">
                  <span className="text-xs font-bold text-[#ff4d6d]">
                    -{formatUsd(preset.amountUsd)}
                  </span>
                  <span className="inline-flex items-center gap-0.5 rounded bg-[#ff2e55]/20 px-1.5 py-0.5 text-[9px] font-bold text-orange-300">
                    <Flame className="h-2.5 w-2.5" />-{preset.hpDamage} HP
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
