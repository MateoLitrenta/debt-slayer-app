'use client'

import { useEffect, useState } from 'react'
import { Banknote, Landmark, Save, Wallet, X } from 'lucide-react'
import {
  convertToUsd,
  formatUsd,
  getEffectiveUsdArsRate,
} from '@/lib/rpgLogic'

interface InitialSetupModalProps {
  open: boolean
  initialBankUsd: number
  initialCashUsd: number
  initialRate: number
  onClose: () => void
  onSave: (payload: {
    bankBalanceUsd: number
    cashBalanceUsd: number
    usdArsRate: number
    note: string
  }) => void
}

/**
 * Modal para registrar o ajustar saldos iniciales reales (saldos bancarios y efectivo)
 * en USD y/o ARS con cotización configurable.
 * Actualiza liquidez y patrimonio neto SIN contar como ingresos nuevos del mes.
 */
export default function InitialSetupModal({
  open,
  initialBankUsd,
  initialCashUsd,
  initialRate,
  onClose,
  onSave,
}: InitialSetupModalProps) {
  const [rateRaw, setRateRaw] = useState(String(getEffectiveUsdArsRate(initialRate)))
  const [bankUsdRaw, setBankUsdRaw] = useState(String(Math.round(initialBankUsd)))
  const [bankArsRaw, setBankArsRaw] = useState('0')
  const [cashUsdRaw, setCashUsdRaw] = useState(String(Math.round(initialCashUsd)))
  const [cashArsRaw, setCashArsRaw] = useState('0')

  useEffect(() => {
    if (!open) return
    setRateRaw(String(getEffectiveUsdArsRate(initialRate)))
    setBankUsdRaw(String(Math.round(initialBankUsd)))
    setBankArsRaw('0')
    setCashUsdRaw(String(Math.round(initialCashUsd)))
    setCashArsRaw('0')
  }, [open, initialBankUsd, initialCashUsd, initialRate])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const cleanNum = (v: string) => Number(v.replace(/[^\d]/g, '')) || 0
  const usdArsRate = Math.max(1, cleanNum(rateRaw))
  const bankUsd = cleanNum(bankUsdRaw) + convertToUsd(cleanNum(bankArsRaw), 'ARS', usdArsRate)
  const cashUsd = cleanNum(cashUsdRaw) + convertToUsd(cleanNum(cashArsRaw), 'ARS', usdArsRate)
  const totalLiquidityUsd = Math.round((bankUsd + cashUsd) * 100) / 100

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const bankRounded = Math.round(bankUsd * 100) / 100
    const cashRounded = Math.round(cashUsd * 100) / 100
    const parts: string[] = []
    if (cleanNum(bankArsRaw) > 0) {
      parts.push(`Banco ARS ${cleanNum(bankArsRaw).toLocaleString('es-AR')}`)
    }
    if (cleanNum(cashArsRaw) > 0) {
      parts.push(`Efectivo ARS ${cleanNum(cashArsRaw).toLocaleString('es-AR')}`)
    }
    const arsNote = parts.length > 0 ? ` · TC ${usdArsRate.toLocaleString('es-AR')} (${parts.join(', ')})` : ''
    onSave({
      bankBalanceUsd: bankRounded,
      cashBalanceUsd: cashRounded,
      usdArsRate,
      note: `Saldos iniciales actualizados: Banco ${formatUsd(bankRounded)} · Efectivo ${formatUsd(cashRounded)}${arsNote}`,
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="neu-panel relative w-full max-w-lg overflow-hidden rounded-2xl border border-white/10 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#00e5ff] via-[#00ff9d] to-transparent" />

        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#00e5ff]/40 bg-[#00e5ff]/12 text-[#00e5ff]">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <div className="font-mono-num text-[10px] font-semibold uppercase tracking-widest text-[#00e5ff]">
                Situación inicial · Sin doble conteo
              </div>
              <h3 className="font-display text-lg font-bold text-white">
                Saldos iniciales y liquidez
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-white/[0.06] bg-[#12151b] p-1.5 text-slate-400 transition hover:border-white/20 hover:text-white"
            aria-label="Cerrar ventana"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 rounded-xl border border-[#00e5ff]/20 bg-[#00e5ff]/[0.06] px-3.5 py-2.5 text-xs leading-relaxed text-slate-300">
          Cargá tu dinero real disponible hoy (cuentas bancarias y efectivo). Estos saldos actualizan
          tu <strong className="text-white">Patrimonio neto</strong> y{' '}
          <strong className="text-white">Dinero disponible</strong> sin sumarse como ingresos nuevos
          del mes.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Cotización USD/ARS */}
          <div className="neu-inset flex flex-wrap items-center justify-between gap-3 rounded-xl px-3.5 py-2.5">
            <label
              htmlFor="setup-rate"
              className="font-mono-num text-[11px] font-semibold uppercase tracking-wider text-slate-300"
            >
              Cotización referencia (ARS por 1 USD)
            </label>
            <div className="relative w-32">
              <span className="font-mono-num pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-500">
                ARS
              </span>
              <input
                id="setup-rate"
                type="text"
                inputMode="numeric"
                value={rateRaw ? cleanNum(rateRaw).toLocaleString('es-AR') : ''}
                onChange={(e) => setRateRaw(e.target.value.replace(/[^\d]/g, ''))}
                className="font-mono-num w-full rounded-lg border border-white/10 bg-[#0b0d12] py-1.5 pl-10 pr-2.5 text-right text-xs font-bold text-white outline-none focus:border-[#00e5ff]/60"
              />
            </div>
          </div>

          {/* Saldos bancarios */}
          <div className="space-y-2">
            <div className="flex items-center justify-between font-mono-num text-[11px] font-semibold uppercase tracking-wider text-[#00e5ff]">
              <span className="flex items-center gap-1.5">
                <Landmark className="h-3.5 w-3.5" />
                Saldos bancarios / billeteras
              </span>
              <span className="text-slate-200">{formatUsd(bankUsd)}</span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="relative">
                <span className="font-mono-num pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                  US$
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Saldo bancario en USD"
                  value={bankUsdRaw ? cleanNum(bankUsdRaw).toLocaleString('es-AR') : ''}
                  onChange={(e) => setBankUsdRaw(e.target.value.replace(/[^\d]/g, ''))}
                  placeholder="0"
                  className="font-mono-num w-full rounded-xl border border-white/10 bg-[#0c0e13] py-2.5 pl-12 pr-3 text-right text-sm font-bold text-white outline-none focus:border-[#00e5ff]/60"
                />
              </div>
              <div className="relative">
                <span className="font-mono-num pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                  ARS
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Saldo bancario en ARS"
                  value={bankArsRaw ? cleanNum(bankArsRaw).toLocaleString('es-AR') : ''}
                  onChange={(e) => setBankArsRaw(e.target.value.replace(/[^\d]/g, ''))}
                  placeholder="0"
                  className="font-mono-num w-full rounded-xl border border-white/10 bg-[#0c0e13] py-2.5 pl-12 pr-3 text-right text-sm font-bold text-white outline-none focus:border-[#00e5ff]/60"
                />
              </div>
            </div>
          </div>

          {/* Efectivo */}
          <div className="space-y-2">
            <div className="flex items-center justify-between font-mono-num text-[11px] font-semibold uppercase tracking-wider text-[#00ff9d]">
              <span className="flex items-center gap-1.5">
                <Banknote className="h-3.5 w-3.5" />
                Efectivo disponible
              </span>
              <span className="text-slate-200">{formatUsd(cashUsd)}</span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="relative">
                <span className="font-mono-num pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                  US$
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Efectivo en USD"
                  value={cashUsdRaw ? cleanNum(cashUsdRaw).toLocaleString('es-AR') : ''}
                  onChange={(e) => setCashUsdRaw(e.target.value.replace(/[^\d]/g, ''))}
                  placeholder="0"
                  className="font-mono-num w-full rounded-xl border border-white/10 bg-[#0c0e13] py-2.5 pl-12 pr-3 text-right text-sm font-bold text-white outline-none focus:border-[#00ff9d]/60"
                />
              </div>
              <div className="relative">
                <span className="font-mono-num pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                  ARS
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Efectivo en ARS"
                  value={cashArsRaw ? cleanNum(cashArsRaw).toLocaleString('es-AR') : ''}
                  onChange={(e) => setCashArsRaw(e.target.value.replace(/[^\d]/g, ''))}
                  placeholder="0"
                  className="font-mono-num w-full rounded-xl border border-white/10 bg-[#0c0e13] py-2.5 pl-12 pr-3 text-right text-sm font-bold text-white outline-none focus:border-[#00ff9d]/60"
                />
              </div>
            </div>
          </div>

          <div className="neu-inset flex items-center justify-between rounded-xl px-4 py-3">
            <span className="font-mono-num text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Total dinero disponible (USD)
            </span>
            <span className="font-mono-num text-xl font-bold text-[#00e5ff]">
              {formatUsd(totalLiquidityUsd)}
            </span>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-white/10 bg-[#151820] px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-[#1e222d] hover:text-white"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-neon-primary inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
            >
              <Save className="h-4 w-4" />
              <span>Guardar saldos iniciales</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
