'use client'

import { useEffect, useState } from 'react'
import { Flame, Gem, PlusCircle, ShieldAlert, TrendingUp, X } from 'lucide-react'
import { ANT_EXPENSE_PRESETS, INCOME_PRESETS } from '@/lib/rpgLogic'
import type { DebtRow } from '@/types/database'

export type QuickModalMode = 'income' | 'expense' | 'boss-regen' | 'boss' | 'asset' | null

const ASSET_CATEGORIES = ['Tecnología', 'Hardware', 'Liquidez', 'Inversión', 'Propiedad']

interface QuickEventModalProps {
  mode: QuickModalMode
  targetDebt: DebtRow | null
  onClose: () => void
  onSubmit: (
    mode: Exclude<QuickModalMode, null>,
    payload: { debtId?: string; amount: number; label: string; category: string },
  ) => void
}

export default function QuickEventModal({
  mode,
  targetDebt,
  onClose,
  onSubmit,
}: QuickEventModalProps) {
  const [amount, setAmount] = useState('')
  const [label, setLabel] = useState('')
  const [category, setCategory] = useState('Tecnología')

  useEffect(() => {
    if (mode === 'income') {
      setAmount('650')
      setLabel('MSL Factory (Proyecto web / automatización)')
    } else if (mode === 'expense') {
      setAmount('24')
      setLabel('Delivery: Burger Couple (Hamburguesas dobles)')
    } else if (mode === 'boss-regen') {
      setAmount('150')
      setLabel('Nuevo consumo / interés')
    } else if (mode === 'boss') {
      setAmount('1200')
      setLabel('')
    } else if (mode === 'asset') {
      setAmount('320')
      setLabel('')
      setCategory('Hardware')
    }
  }, [mode, targetDebt])

  useEffect(() => {
    if (!mode) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mode, onClose])

  if (!mode) return null

  const numericAmount = Number(String(amount).replace(/[^\d]/g, '')) || 0

  const config = {
    income: {
      title: 'Registrar Ingreso (Cash Flow)',
      subtitle: 'SUMA AL NET WORTH EXACTO // +XP',
      icon: TrendingUp,
      accent: 'text-[#00e5ff]',
      iconBox: 'border-[#00e5ff]/40 bg-[#00e5ff]/10 text-[#00e5ff]',
      amountLabel: 'Monto del ingreso (USD)',
      textLabel: 'Fuente del ingreso',
      textPlaceholder: "Ej: St. Brendan's College, MSL Factory, Taykay, Zéilo...",
      buttonText: 'Acreditar Ingreso (+XP)',
      buttonClass:
        'border border-[#00e5ff]/70 bg-[#00e5ff]/15 text-[#00e5ff] hover:bg-[#00e5ff]/25 shadow-[0_0_20px_rgba(0,229,255,0.22)]',
    },
    expense: {
      title: 'Registrar Gasto Hormiga (Daño HP)',
      subtitle: 'RESTA NET WORTH Y BAJA HP DE CHICHA',
      icon: ShieldAlert,
      accent: 'text-[#ff4d6d]',
      iconBox: 'border-[#ff2e55]/40 bg-[#ff2e55]/15 text-[#ff4d6d]',
      amountLabel: 'Monto del gasto (USD)',
      textLabel: 'Concepto del daño',
      textPlaceholder: 'Ej: Burger Couple, Sushi Crunch, Mi Gusto, Rappi...',
      buttonText: 'Registrar Daño Recibido',
      buttonClass: 'btn-crimson-execute',
    },
    'boss-regen': {
      title: `Subir HP de ${targetDebt?.name || 'Jefe'}`,
      subtitle: 'INVOLUCIÓN POR NUEVO GASTO // DAÑA A CHICHA',
      icon: Flame,
      accent: 'text-[#ff4d6d]',
      iconBox: 'border-[#ff2e55]/45 bg-[#ff2e55]/15 text-[#ff4d6d]',
      amountLabel: 'Aumento de deuda en USD (+HP)',
      textLabel: 'Motivo del aumento',
      textPlaceholder: 'Ej: Consumo tarjeta, intereses...',
      buttonText: 'Aplicar Involución (+HP)',
      buttonClass: 'btn-crimson-execute',
    },
    boss: {
      title: 'Invocar Nuevo Jefe (Deuda)',
      subtitle: 'NUEVO PASIVO EN USD // TABLA DEBTS',
      icon: PlusCircle,
      accent: 'text-amber-300',
      iconBox: 'border-amber-400/40 bg-amber-400/10 text-amber-300',
      amountLabel: 'Monto total de la deuda (USD)',
      textLabel: 'Nombre de la deuda / Jefe',
      textPlaceholder: 'Ej: Tarjeta Mastercard, Préstamo Auto...',
      buttonText: 'Añadir Jefe',
      buttonClass: 'btn-crimson-execute',
    },
    asset: {
      title: 'Agregar Loot (Nuevo Activo)',
      subtitle: 'MACBOOK M5 PRO · PC WINDOWS · EPSON ECOTANK',
      icon: Gem,
      accent: 'text-[#00ff9d]',
      iconBox: 'border-[#00ff9d]/40 bg-[#00ff9d]/10 text-[#00ff9d]',
      amountLabel: 'Valor estimado en USD',
      textLabel: 'Nombre del Activo / Loot',
      textPlaceholder: 'Ej: Epson EcoTank, Monitor 4K, Inversión ETF...',
      buttonText: 'Agregar Loot (+Net Worth)',
      buttonClass: 'btn-neon-attack',
    },
  }[mode]

  const Icon = config.icon
  const isDisabled = numericAmount <= 0 || ((mode === 'boss' || mode === 'asset') && !label.trim())

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (isDisabled) return
    onSubmit(mode, {
      debtId: targetDebt?.id,
      amount: numericAmount,
      label,
      category,
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="neu-panel relative w-full max-w-md overflow-hidden rounded-2xl border border-white/10 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={`flex h-10 w-10 items-center justify-center rounded-xl border ${config.iconBox}`}>
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <div className={`font-mono-num text-[10px] font-semibold uppercase tracking-widest ${config.accent}`}>
                {config.subtitle}
              </div>
              <h3 className="font-display text-lg font-bold text-white">{config.title}</h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-white/[0.06] bg-[#12151b] p-1.5 text-slate-400 transition hover:border-white/20 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Presets inside modal for fast selection */}
        {mode === 'expense' && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {ANT_EXPENSE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setLabel(`${p.label} (${p.detail})`)
                  setAmount(String(p.amountUsd))
                }}
                className="font-mono-num cursor-pointer rounded-lg border border-[#ff2e55]/30 bg-[#ff2e55]/10 px-2 py-1 text-[10px] font-semibold text-[#ff6b85] transition hover:border-[#ff2e55] hover:bg-[#ff2e55]/20"
              >
                {p.label.replace('Delivery: ', '').replace('Antojo nocturno: ', '')} (-US$ {p.amountUsd})
              </button>
            ))}
          </div>
        )}

        {mode === 'income' && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {INCOME_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setLabel(`${p.label} (${p.subtitle})`)
                  setAmount(String(p.defaultAmountUsd))
                }}
                className="font-mono-num cursor-pointer rounded-lg border border-[#00e5ff]/30 bg-[#00e5ff]/10 px-2 py-1 text-[10px] font-semibold text-[#00e5ff] transition hover:border-[#00e5ff] hover:bg-[#00e5ff]/20"
              >
                {p.label} (+US$ {p.defaultAmountUsd})
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="font-mono-num mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {config.textLabel}
            </label>
            <input
              type="text"
              autoFocus={mode === 'boss' || mode === 'asset'}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={config.textPlaceholder}
              className="w-full rounded-xl border border-white/10 bg-[#0c0e13] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 outline-none transition focus:border-[#00e5ff]/60"
            />
          </div>

          {mode === 'asset' && (
            <div>
              <label className="font-mono-num mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Categoría
              </label>
              <div className="flex flex-wrap gap-1.5">
                {ASSET_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`font-mono-num cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                      category === cat
                        ? 'border-[#00ff9d]/65 bg-[#00ff9d]/15 text-[#00ff9d]'
                        : 'border-white/[0.08] bg-[#12151b] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="font-mono-num mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {config.amountLabel}
            </label>
            <div className="relative">
              <span className="font-mono-num pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                US$
              </span>
              <input
                type="text"
                inputMode="numeric"
                autoFocus={mode !== 'boss' && mode !== 'asset'}
                value={amount ? Number(amount.replace(/[^\d]/g, '') || 0).toLocaleString('es-AR') : ''}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ''))}
                className="font-mono-num w-full rounded-xl border border-white/10 bg-[#0c0e13] py-3 pl-14 pr-4 text-xl font-bold text-white outline-none transition focus:border-[#00ff9d]/60"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-white/10 bg-[#151820] px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-[#1e222d] hover:text-white"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isDisabled}
              className={`cursor-pointer rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${config.buttonClass}`}
            >
              {config.buttonText}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
