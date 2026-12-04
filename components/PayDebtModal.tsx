'use client'

import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  CreditCard,
  Landmark,
  Sparkles,
  Wallet,
  X,
  Zap,
} from 'lucide-react'
import {
  calculatePaymentXp,
  formatArs,
  formatUsd,
  getDebtRemaining,
  hasRegisteredUsdArsRate,
  isRegisteredNumber,
} from '@/lib/rpgLogic'
import type { CurrencyCode, DebtPaymentSource, DebtRow } from '@/types/database'

interface PayDebtModalProps {
  debt: DebtRow | null
  bankBalanceArs: number | null
  cashBalanceArs: number | null
  bankBalanceUsd: number | null
  cashBalanceUsd: number | null
  usdArsRate: number | null
  onClose: () => void
  onConfirm: (payload: {
    debtId: string
    amount: number
    source: DebtPaymentSource
    paymentCurrency: CurrencyCode
    sourceDebitAmount: number
    exchangeRateUsed: number | null
    note: string
  }) => void
}

export default function PayDebtModal({
  debt,
  bankBalanceArs,
  cashBalanceArs,
  bankBalanceUsd,
  cashBalanceUsd,
  usdArsRate,
  onClose,
  onConfirm,
}: PayDebtModalProps) {
  const [rawAmount, setRawAmount] = useState('')
  const [source, setSource] = useState<DebtPaymentSource>('bank')
  const [paymentCurrency, setPaymentCurrency] = useState<CurrencyCode>('USD')
  const [customRateRaw, setCustomRateRaw] = useState('')
  const [confirmConversion, setConfirmConversion] = useState(false)
  const [note, setNote] = useState('')

  useEffect(() => {
    if (!debt) return
    const remaining = getDebtRemaining(debt)
    const suggested = Math.min(remaining, Math.max(50, Math.round((remaining * 0.25) / 10) * 10))
    setRawAmount(String(suggested))
    setSource('bank')
    setPaymentCurrency(debt.currency === 'ARS' ? 'ARS' : 'USD')
    setCustomRateRaw('')
    setConfirmConversion(false)
    setNote('')
  }, [debt])

  useEffect(() => {
    if (!debt) return
    const previousActive =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKey)
      previousActive?.focus()
    }
  }, [debt, onClose])

  if (!debt) return null

  const remaining = getDebtRemaining(debt)
  const total = Math.max(1, Number(debt.total_amount))
  const numericAmount = Number(String(rawAmount).replace(/[^\d]/g, '')) || 0
  const effectivePayment = Math.min(numericAmount, remaining)
  const projectedRemaining = Math.max(0, remaining - effectivePayment)
  const cancelsDebt = effectivePayment > 0 && projectedRemaining === 0
  const xpProgress =
    effectivePayment > 0 ? calculatePaymentXp(effectivePayment) + (cancelsDebt ? 250 : 0) : 0

  const hasSavedRate = hasRegisteredUsdArsRate(usdArsRate)
  const parsedCustomRate = Number(customRateRaw.replace(/[^\d]/g, '')) || 0
  const effectiveRate = hasSavedRate
    ? Number(usdArsRate)
    : parsedCustomRate > 0
      ? parsedCustomRate
      : null

  const usesArsAccount = source !== 'external' && paymentCurrency === 'ARS'
  const needsRate = usesArsAccount && effectiveRate === null
  const sourceDebitAmount =
    usesArsAccount && effectiveRate !== null
      ? Math.round(effectivePayment * effectiveRate * 100) / 100
      : effectivePayment

  const currentPct = (remaining / total) * 100
  const projectedPct = (projectedRemaining / total) * 100

  const presets = [
    { label: '10%', value: Math.max(10, Math.round((remaining * 0.1) / 10) * 10) },
    { label: '25%', value: Math.max(10, Math.round((remaining * 0.25) / 10) * 10) },
    { label: '50%', value: Math.max(10, Math.round((remaining * 0.5) / 10) * 10) },
    { label: 'Cancelar 100%', value: remaining, full: true },
  ]

  const shownBankBalance = paymentCurrency === 'ARS' ? bankBalanceArs : bankBalanceUsd
  const shownCashBalance = paymentCurrency === 'ARS' ? cashBalanceArs : cashBalanceUsd
  const formatBySelected = (val: number) =>
    paymentCurrency === 'ARS' ? formatArs(val) : formatUsd(val)

  const sourceOptions: Array<{
    id: DebtPaymentSource
    label: string
    sub: string
    icon: typeof Landmark
  }> = [
    {
      id: 'bank',
      label: `Banco ${paymentCurrency}`,
      sub: isRegisteredNumber(shownBankBalance) ? formatBySelected(shownBankBalance) : 'Sin registrar',
      icon: Landmark,
    },
    {
      id: 'cash',
      label: `Efectivo ${paymentCurrency}`,
      sub: isRegisteredNumber(shownCashBalance) ? formatBySelected(shownCashBalance) : 'Sin registrar',
      icon: Banknote,
    },
    { id: 'external', label: 'Externo', sub: 'Sin descontar caja', icon: Wallet },
  ]

  const isDisabled =
    effectivePayment <= 0 || needsRate || (usesArsAccount && !confirmConversion)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (isDisabled) return
    onConfirm({
      debtId: debt.id,
      amount: effectivePayment,
      source,
      paymentCurrency: source === 'external' ? 'USD' : paymentCurrency,
      sourceDebitAmount,
      exchangeRateUsed: usesArsAccount ? effectiveRate : null,
      note,
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Pagar deuda: ${debt.name}`}
        className="neu-panel relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 p-4 shadow-[0_24px_80px_rgba(0,0,0,0.85)] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#ff2e55] via-orange-400 to-[#00ff9d]" />

        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#00ff9d]/40 bg-[#00ff9d]/12 text-[#00ff9d]">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <div className="font-mono-num text-[10px] font-semibold uppercase tracking-widest text-[#00ff9d]">
                Registrar pago de deuda (USD)
              </div>
              <h3 className="font-display text-lg font-bold text-white">{debt.name}</h3>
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

        {/* Proyección del saldo y efecto contable real */}
        <div className="neu-inset mt-5 rounded-xl p-4">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-mono-num text-slate-400">Saldo proyectado</span>
            <span className="font-mono-num font-semibold text-slate-200">
              {formatUsd(remaining)} <span className="text-slate-500">→</span>{' '}
              <span className={cancelsDebt ? 'text-[#00ff9d]' : 'text-[#ff5c7c]'}>
                {formatUsd(projectedRemaining)}
              </span>
            </span>
          </div>

          <div className="relative h-4 w-full overflow-hidden rounded-md bg-[#090b0f] ring-1 ring-white/[0.06]">
            <div
              className="absolute inset-y-0 left-0 bg-amber-400/50 transition-all duration-300"
              style={{ width: `${currentPct}%` }}
            />
            <div
              className="relative h-full bg-gradient-to-r from-[#d9143c] to-[#ff2e55] transition-all duration-300"
              style={{ width: `${projectedPct}%` }}
            />
          </div>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono-num flex items-center gap-1 text-[#00ff9d]">
              <Zap className="h-3.5 w-3.5" />
              Progreso estimado: <strong>+{xpProgress.toLocaleString('es-AR')} experiencia</strong>
            </span>
            {cancelsDebt && (
              <span className="font-mono-num flex items-center gap-1 rounded bg-[#00ff9d]/15 px-2 py-0.5 text-[11px] font-bold text-[#00ff9d]">
                <Sparkles className="h-3 w-3" />
                Cancela el total (+250 exp.)
              </span>
            )}
          </div>

          <p className="mt-2 border-t border-white/[0.06] pt-2 font-mono-num text-[10px] text-slate-400">
            {source === 'external'
              ? 'Pago externo: reduce deuda sin descontar tu liquidez registrada.'
              : usesArsAccount
                ? effectiveRate !== null
                  ? `Conversión explícita: descuenta ${formatArs(sourceDebitAmount)} de ${source === 'bank' ? 'Banco ARS' : 'Efectivo ARS'} (no modifica USD) y abona ${formatUsd(effectivePayment)} a la deuda.`
                  : 'Requiere cotización manual válida para calcular el débito exacto en ARS.'
                : `Partida doble en USD: descuenta ${formatUsd(effectivePayment)} de ${source === 'bank' ? 'Banco USD' : 'Efectivo USD'} (no modifica ARS) y reduce la deuda en igual monto.`}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Moneda y origen del dinero */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono-num text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Origen del dinero
              </span>
              {source !== 'external' && (
                <div className="inline-flex rounded-lg border border-white/10 bg-[#0b0d12] p-0.5 font-mono-num text-[10px]">
                  {(['USD', 'ARS'] as const).map((curr) => (
                    <button
                      key={curr}
                      type="button"
                      onClick={() => {
                        setPaymentCurrency(curr)
                        setConfirmConversion(false)
                      }}
                      className={`cursor-pointer rounded-md px-2.5 py-0.5 font-bold transition ${
                        paymentCurrency === curr
                          ? curr === 'ARS'
                            ? 'bg-sky-400/20 text-sky-300'
                            : 'bg-[#00ff9d]/20 text-[#00ff9d]'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Cuenta {curr}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {sourceOptions.map((opt) => {
                const Icon = opt.icon
                const active = source === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSource(opt.id)}
                    className={`cursor-pointer rounded-xl border px-2.5 py-2 text-left transition ${
                      active
                        ? 'border-[#00e5ff]/60 bg-[#00e5ff]/12 text-white'
                        : 'border-white/[0.08] bg-[#12151b] text-slate-400 hover:border-white/20 hover:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <Icon
                        className={`h-3.5 w-3.5 ${active ? 'text-[#00e5ff]' : 'text-slate-500'}`}
                      />
                      <span className="truncate">{opt.label}</span>
                    </div>
                    <div className="font-mono-num mt-0.5 truncate text-[10px] text-slate-400">
                      {opt.sub}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="pay-debt-usd"
              className="font-mono-num mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
            >
              Importe abonado a la deuda (USD)
            </label>
            <div className="relative">
              <span className="font-mono-num pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-base font-bold text-[#00ff9d]">
                US$
              </span>
              <input
                id="pay-debt-usd"
                type="text"
                inputMode="numeric"
                autoFocus
                value={
                  rawAmount
                    ? Number(rawAmount.replace(/[^\d]/g, '') || 0).toLocaleString('es-AR')
                    : ''
                }
                onChange={(e) => setRawAmount(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="500"
                className="font-mono-num w-full rounded-xl border border-white/10 bg-[#0c0e13] py-3.5 pl-14 pr-4 text-2xl font-bold text-white outline-none transition focus:border-[#00ff9d]/70 focus:ring-2 focus:ring-[#00ff9d]/20"
              />
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {presets.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setRawAmount(String(Math.min(preset.value, remaining)))}
                  className={`font-mono-num cursor-pointer rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                    preset.full
                      ? 'border-[#00ff9d]/40 bg-[#00ff9d]/10 text-[#00ff9d] hover:border-[#00ff9d] hover:bg-[#00ff9d]/20'
                      : 'border-white/[0.08] bg-[#14171f] text-slate-300 hover:border-[#00e5ff]/50 hover:text-[#00e5ff]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Conversión explícita obligatoria cuando se paga desde cuenta ARS */}
          {usesArsAccount && (
            <div className="space-y-2.5 rounded-xl border border-amber-400/35 bg-amber-400/[0.07] p-3">
              <div className="flex items-start gap-2 font-mono-num text-[11px] text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <span>
                  Pago con conversión desde <strong>{source === 'bank' ? 'Banco ARS' : 'Efectivo ARS'}</strong>.
                  Nunca se asume una cotización automática.
                </span>
              </div>

              {!hasSavedRate && (
                <div>
                  <label className="font-mono-num mb-1 block text-[10px] font-semibold text-amber-200">
                    Ingresá la cotización USD/ARS para esta operación
                  </label>
                  <div className="relative">
                    <span className="font-mono-num pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">
                      ARS
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={customRateRaw ? parsedCustomRate.toLocaleString('es-AR') : ''}
                      onChange={(e) => setCustomRateRaw(e.target.value.replace(/[^\d]/g, ''))}
                      placeholder="Ej: 1250"
                      className="font-mono-num w-full rounded-lg border border-white/10 bg-[#0b0d12] py-1.5 pl-11 pr-3 text-right text-xs font-bold text-white placeholder:text-slate-600 outline-none focus:border-[#00e5ff]/60"
                    />
                  </div>
                </div>
              )}

              {effectiveRate !== null && effectivePayment > 0 && (
                <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-white/10 bg-[#0c0f15] px-3 py-2 text-xs text-slate-200">
                  <input
                    type="checkbox"
                    checked={confirmConversion}
                    onChange={(e) => setConfirmConversion(e.target.checked)}
                    className="mt-0.5 accent-[#00e5ff]"
                  />
                  <span>
                    Confirmo descontar <strong className="text-sky-300">{formatArs(sourceDebitAmount)}</strong>{' '}
                    de {source === 'bank' ? 'Banco ARS' : 'Efectivo ARS'} (TC ARS{' '}
                    {effectiveRate.toLocaleString('es-AR')}/USD) para pagar{' '}
                    <strong className="text-[#00ff9d]">{formatUsd(effectivePayment)}</strong>.
                  </span>
                </label>
              )}
            </div>
          )}

          <div>
            <label
              htmlFor="pay-debt-note"
              className="font-mono-num mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
            >
              Nota del pago (opcional)
            </label>
            <input
              id="pay-debt-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ej: Pago resumen, transferencia..."
              className="w-full rounded-xl border border-white/[0.08] bg-[#0c0e13] px-3.5 py-2.5 text-sm text-slate-200 placeholder:text-slate-600 outline-none transition focus:border-[#00e5ff]/60"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-white/10 bg-[#151820] px-4 py-3 text-sm font-medium text-slate-300 transition hover:bg-[#1e222d] hover:text-white"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isDisabled}
              className="btn-crimson-confirm flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold tracking-wide sm:flex-none sm:min-w-[200px]"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Confirmar pago</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
