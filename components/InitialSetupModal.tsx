'use client'

import { useEffect, useState } from 'react'
import { Banknote, Landmark, Save, Wallet, X } from 'lucide-react'
import {
  formatArs,
  formatUsd,
  hasRegisteredUsdArsRate,
  isRegisteredNumber,
} from '@/lib/rpgLogic'

interface InitialSetupModalProps {
  open: boolean
  initialBankArs: number | null
  initialCashArs: number | null
  initialBankUsd: number | null
  initialCashUsd: number | null
  initialRate: number | null
  onClose: () => void
  onSave: (payload: {
    bankBalanceArs: number | null
    cashBalanceArs: number | null
    bankBalanceUsd: number | null
    cashBalanceUsd: number | null
    usdArsRate: number | null
    note: string
  }) => void
}

/**
 * Modal para registrar o ajustar saldos independientes en Pesos (ARS) y Dólares (USD)
 * junto con la cotización manual de referencia USD/ARS.
 *
 * - Los saldos en ARS y USD se guardan por separado SIN convertir pesos en dólares.
 * - Cambiar la cotización jamás modifica los saldos nominales en ARS ni USD.
 * - Diferencia explícitamente campos sin registrar (vacíos -> null) de saldos en 0.
 * - Actualiza liquidez y patrimonio neto SIN contar como ingresos nuevos del mes.
 */
export default function InitialSetupModal({
  open,
  initialBankArs,
  initialCashArs,
  initialBankUsd,
  initialCashUsd,
  initialRate,
  onClose,
  onSave,
}: InitialSetupModalProps) {
  const [rateRaw, setRateRaw] = useState('')
  const [bankArsRaw, setBankArsRaw] = useState('')
  const [cashArsRaw, setCashArsRaw] = useState('')
  const [bankUsdRaw, setBankUsdRaw] = useState('')
  const [cashUsdRaw, setCashUsdRaw] = useState('')

  useEffect(() => {
    if (!open) return
    setRateRaw(hasRegisteredUsdArsRate(initialRate) ? String(Math.round(Number(initialRate))) : '')
    setBankArsRaw(
      isRegisteredNumber(initialBankArs) ? String(Math.round(Number(initialBankArs))) : '',
    )
    setCashArsRaw(
      isRegisteredNumber(initialCashArs) ? String(Math.round(Number(initialCashArs))) : '',
    )
    setBankUsdRaw(
      isRegisteredNumber(initialBankUsd) ? String(Math.round(Number(initialBankUsd))) : '',
    )
    setCashUsdRaw(
      isRegisteredNumber(initialCashUsd) ? String(Math.round(Number(initialCashUsd))) : '',
    )
  }, [open, initialBankArs, initialCashArs, initialBankUsd, initialCashUsd, initialRate])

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
  const parseNullable = (v: string): number | null => (v.trim() === '' ? null : cleanNum(v))

  const hasRateInput = rateRaw.trim() !== '' && cleanNum(rateRaw) > 0
  const usdArsRate = hasRateInput ? cleanNum(rateRaw) : null

  const bankArs = parseNullable(bankArsRaw)
  const cashArs = parseNullable(cashArsRaw)
  const bankUsd = parseNullable(bankUsdRaw)
  const cashUsd = parseNullable(cashUsdRaw)

  const hasArs = bankArs !== null || cashArs !== null
  const hasUsd = bankUsd !== null || cashUsd !== null
  const totalArs = hasArs ? Math.round(((bankArs ?? 0) + (cashArs ?? 0)) * 100) / 100 : null
  const totalUsd = hasUsd ? Math.round(((bankUsd ?? 0) + (cashUsd ?? 0)) * 100) / 100 : null

  const pendingRateForConsolidation = Boolean(hasArs && (totalArs ?? 0) !== 0 && usdArsRate === null)
  const consolidatedUsd =
    !hasArs && !hasUsd
      ? null
      : pendingRateForConsolidation
        ? null
        : Math.round(
            ((totalUsd ?? 0) + (usdArsRate && totalArs ? totalArs / usdArsRate : 0)) * 100,
          ) / 100

  const hasAnyField = hasArs || hasUsd || usdArsRate !== null

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!hasAnyField) return
    const parts: string[] = []
    if (bankArs !== null) parts.push(`Banco ARS ${formatArs(bankArs)}`)
    if (cashArs !== null) parts.push(`Efectivo ARS ${formatArs(cashArs)}`)
    if (bankUsd !== null) parts.push(`Banco USD ${formatUsd(bankUsd)}`)
    if (cashUsd !== null) parts.push(`Efectivo USD ${formatUsd(cashUsd)}`)
    if (usdArsRate !== null) parts.push(`TC ARS ${usdArsRate.toLocaleString('es-AR')}/USD`)
    onSave({
      bankBalanceArs: bankArs,
      cashBalanceArs: cashArs,
      bankBalanceUsd: bankUsd,
      cashBalanceUsd: cashUsd,
      usdArsRate,
      note: `Saldos actualizados: ${parts.join(' · ')}`,
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="neu-panel relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-sky-400 via-[#00e5ff] to-[#00ff9d]" />

        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#00e5ff]/40 bg-[#00e5ff]/12 text-[#00e5ff]">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <div className="font-mono-num text-[10px] font-semibold uppercase tracking-widest text-[#00e5ff]">
                Liquidez independiente · ARS y USD
              </div>
              <h3 className="font-display text-lg font-bold text-white">
                Saldos disponibles y cotización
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
          Cargá tus saldos nominales en <strong className="text-sky-300">Pesos (ARS)</strong> y en{' '}
          <strong className="text-[#00ff9d]">Dólares (USD)</strong> por separado. Cambiar la
          cotización manual nunca altera tus saldos reales ni cuenta como ingreso del mes.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Bloque 1: Pesos argentinos (ARS) */}
          <div className="space-y-2 rounded-xl border border-sky-400/25 bg-sky-400/[0.04] p-3.5">
            <div className="flex items-center justify-between font-mono-num text-[11px] font-semibold uppercase tracking-wider text-sky-300">
              <span>Pesos argentinos · ARS</span>
              <span className={totalArs !== null ? 'text-sky-200' : 'text-slate-500'}>
                {totalArs !== null ? formatArs(totalArs) : 'Sin registrar'}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="font-mono-num mb-1 flex items-center gap-1 text-[10px] text-slate-400">
                  <Landmark className="h-3 w-3 text-sky-300" />
                  Banco / Billetera ARS
                </label>
                <div className="relative">
                  <span className="font-mono-num pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-sky-300">
                    $
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    data-testid="setup-bank-ars"
                    aria-label="Banco ARS"
                    value={bankArsRaw !== '' ? cleanNum(bankArsRaw).toLocaleString('es-AR') : ''}
                    onChange={(e) => setBankArsRaw(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="Sin registrar"
                    className="font-mono-num w-full rounded-xl border border-white/10 bg-[#0c0e13] py-2.5 pl-8 pr-3 text-right text-sm font-bold text-white placeholder:text-slate-600 outline-none focus:border-sky-400/70"
                  />
                </div>
              </div>

              <div>
                <label className="font-mono-num mb-1 flex items-center gap-1 text-[10px] text-slate-400">
                  <Banknote className="h-3 w-3 text-sky-300" />
                  Efectivo ARS
                </label>
                <div className="relative">
                  <span className="font-mono-num pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-sky-300">
                    $
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    data-testid="setup-cash-ars"
                    aria-label="Efectivo ARS"
                    value={cashArsRaw !== '' ? cleanNum(cashArsRaw).toLocaleString('es-AR') : ''}
                    onChange={(e) => setCashArsRaw(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="Sin registrar"
                    className="font-mono-num w-full rounded-xl border border-white/10 bg-[#0c0e13] py-2.5 pl-8 pr-3 text-right text-sm font-bold text-white placeholder:text-slate-600 outline-none focus:border-sky-400/70"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Bloque 2: Dólares estadounidenses (USD) */}
          <div className="space-y-2 rounded-xl border border-[#00ff9d]/25 bg-[#00ff9d]/[0.04] p-3.5">
            <div className="flex items-center justify-between font-mono-num text-[11px] font-semibold uppercase tracking-wider text-[#00ff9d]">
              <span>Dólares estadounidenses · USD</span>
              <span className={totalUsd !== null ? 'text-emerald-200' : 'text-slate-500'}>
                {totalUsd !== null ? formatUsd(totalUsd) : 'Sin registrar'}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="font-mono-num mb-1 flex items-center gap-1 text-[10px] text-slate-400">
                  <Landmark className="h-3 w-3 text-[#00ff9d]" />
                  Banco / Billetera USD
                </label>
                <div className="relative">
                  <span className="font-mono-num pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#00ff9d]">
                    US$
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    data-testid="setup-bank-usd"
                    aria-label="Banco USD"
                    value={bankUsdRaw !== '' ? cleanNum(bankUsdRaw).toLocaleString('es-AR') : ''}
                    onChange={(e) => setBankUsdRaw(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="Sin registrar"
                    className="font-mono-num w-full rounded-xl border border-white/10 bg-[#0c0e13] py-2.5 pl-12 pr-3 text-right text-sm font-bold text-white placeholder:text-slate-600 outline-none focus:border-[#00ff9d]/70"
                  />
                </div>
              </div>

              <div>
                <label className="font-mono-num mb-1 flex items-center gap-1 text-[10px] text-slate-400">
                  <Banknote className="h-3 w-3 text-[#00ff9d]" />
                  Efectivo USD
                </label>
                <div className="relative">
                  <span className="font-mono-num pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#00ff9d]">
                    US$
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    data-testid="setup-cash-usd"
                    aria-label="Efectivo USD"
                    value={cashUsdRaw !== '' ? cleanNum(cashUsdRaw).toLocaleString('es-AR') : ''}
                    onChange={(e) => setCashUsdRaw(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="Sin registrar"
                    className="font-mono-num w-full rounded-xl border border-white/10 bg-[#0c0e13] py-2.5 pl-12 pr-3 text-right text-sm font-bold text-white placeholder:text-slate-600 outline-none focus:border-[#00ff9d]/70"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Cotización manual USD/ARS (opcional) */}
          <div className="neu-inset flex flex-wrap items-center justify-between gap-3 rounded-xl px-3.5 py-2.5">
            <div>
              <label
                htmlFor="setup-rate"
                className="font-mono-num block text-[11px] font-semibold uppercase tracking-wider text-slate-300"
              >
                Cotización manual USD/ARS (opcional)
              </label>
              <span className="font-mono-num text-[10px] text-slate-500">
                Solo para calcular el equivalente consolidado en USD
              </span>
            </div>
            <div className="relative w-36">
              <span className="font-mono-num pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-500">
                ARS
              </span>
              <input
                id="setup-rate"
                data-testid="setup-usd-ars-rate"
                type="text"
                inputMode="numeric"
                value={rateRaw ? cleanNum(rateRaw).toLocaleString('es-AR') : ''}
                onChange={(e) => setRateRaw(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="Sin registrar"
                className="font-mono-num w-full rounded-lg border border-white/10 bg-[#0b0d12] py-1.5 pl-10 pr-2.5 text-right text-xs font-bold text-white placeholder:text-slate-600 outline-none focus:border-[#00e5ff]/60"
              />
            </div>
          </div>

          {/* Resumen consolidado */}
          <div className="neu-inset flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3">
            <span className="font-mono-num text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Equivalente consolidado (USD)
            </span>
            <span
              className={`font-mono-num text-base font-bold ${
                pendingRateForConsolidation
                  ? 'text-amber-300'
                  : consolidatedUsd !== null
                    ? 'text-[#00e5ff]'
                    : 'text-slate-500'
              }`}
            >
              {pendingRateForConsolidation
                ? 'Pendiente de cotización'
                : consolidatedUsd !== null
                  ? formatUsd(consolidatedUsd)
                  : 'Sin registrar'}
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
              data-testid="setup-save-btn"
              disabled={!hasAnyField}
              className="btn-neon-primary inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Save className="h-4 w-4" />
              <span>Guardar saldos</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
