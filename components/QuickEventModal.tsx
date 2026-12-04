'use client'

import { useEffect, useState } from 'react'
import { Package, PlusCircle, Receipt, ShieldAlert, TrendingUp, X } from 'lucide-react'
import { convertToUsd, formatArs, formatUsd, hasRegisteredUsdArsRate } from '@/lib/rpgLogic'
import type {
  AssetFundingSource,
  CurrencyCode,
  DebtCategory,
  DebtRow,
  ExpensePaymentSource,
  LiquidityAccount,
} from '@/types/database'

export type QuickModalMode = 'income' | 'expense' | 'debt-increase' | 'debt' | 'asset' | null

const ASSET_CATEGORIES = ['Tecnología', 'Hardware', 'Inversión', 'Ahorro', 'Propiedad']

export interface QuickEventPrefill {
  label?: string
  amount?: number
  currency?: CurrencyCode
  projectId?: string
  projectName?: string
  jobId?: string
  jobName?: string
  duplicateWarning?: string
  txCategory?: 'fixed' | 'variable'
  assetFunding?: AssetFundingSource
}

export interface QuickEventPayload {
  debtId?: string
  amountUsd: number
  originalAmount: number
  currency: CurrencyCode
  label: string
  category: string
  liquidityAccount?: LiquidityAccount
  expenseSource?: ExpensePaymentSource
  cardDebtId?: string
  assetFunding?: AssetFundingSource
  debtCategory?: DebtCategory
  isInitialDebt?: boolean
  projectId?: string | null
  jobId?: string | null
  txCategory?: 'fixed' | 'variable'
}

interface QuickEventModalProps {
  mode: QuickModalMode
  targetDebt: DebtRow | null
  prefill?: QuickEventPrefill | null
  activeDebts: DebtRow[]
  usdArsRate: number | null
  onClose: () => void
  onSubmit: (mode: Exclude<QuickModalMode, null>, payload: QuickEventPayload) => void
}

export default function QuickEventModal({
  mode,
  targetDebt,
  prefill = null,
  activeDebts,
  usdArsRate,
  onClose,
  onSubmit,
}: QuickEventModalProps) {
  const [amount, setAmount] = useState('')
  const [currency, setCurrency] = useState<CurrencyCode>('USD')
  const [customRateRaw, setCustomRateRaw] = useState('')
  const [label, setLabel] = useState('')
  const [category, setCategory] = useState('Tecnología')
  const [liquidityAccount, setLiquidityAccount] = useState<LiquidityAccount>('bank')
  const [expenseSource, setExpenseSource] = useState<ExpensePaymentSource>('bank')
  const [cardDebtId, setCardDebtId] = useState<string>('')
  const [assetFunding, setAssetFunding] = useState<AssetFundingSource>('initial')
  const [debtCategory, setDebtCategory] = useState<DebtCategory>('card')
  const [isInitialDebt, setIsInitialDebt] = useState(true)

  const hasSavedRate = hasRegisteredUsdArsRate(usdArsRate)
  const parsedCustomRate = Number(customRateRaw.replace(/[^\d]/g, '')) || 0
  const effectiveRate = hasSavedRate
    ? Number(usdArsRate)
    : parsedCustomRate > 0
      ? parsedCustomRate
      : null
  const cardDebts = activeDebts.filter(
    (d) =>
      d.debt_category === 'card' ||
      d.name.toLowerCase().includes('tarjeta') ||
      d.name.toLowerCase().includes('visa') ||
      d.name.toLowerCase().includes('master'),
  )
  const selectableCards = cardDebts.length > 0 ? cardDebts : activeDebts

  useEffect(() => {
    setCurrency(prefill?.currency ?? 'USD')
    setCustomRateRaw('')
    setLiquidityAccount('bank')
    setExpenseSource('bank')
    setAssetFunding(prefill?.assetFunding ?? 'initial')
    setDebtCategory('card')
    setIsInitialDebt(true)
    setCardDebtId(selectableCards[0]?.id ?? '')
    setAmount(prefill?.amount && prefill.amount > 0 ? String(Math.round(prefill.amount)) : '')
    setLabel(prefill?.label ?? '')
    setCategory('Tecnología')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, targetDebt, prefill])

  useEffect(() => {
    if (!mode) return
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
  }, [mode, onClose])

  if (!mode) return null

  const numericOriginal = Number(String(amount).replace(/[^\d]/g, '')) || 0
  const isPureArsLiquidityOp =
    currency === 'ARS' &&
    (mode === 'income' || (mode === 'expense' && expenseSource !== 'card'))
  const needsRate = currency === 'ARS' && !isPureArsLiquidityOp && effectiveRate === null
  const amountUsd =
    currency === 'USD'
      ? convertToUsd(numericOriginal, 'USD')
      : effectiveRate !== null
        ? convertToUsd(numericOriginal, 'ARS', effectiveRate)
        : 0

  const config = {
    income: {
      title: 'Registrar ingreso',
      subtitle: 'Suma a tu dinero disponible y al flujo del mes',
      icon: TrendingUp,
      accent: 'text-[#00e5ff]',
      iconBox: 'border-[#00e5ff]/40 bg-[#00e5ff]/10 text-[#00e5ff]',
      amountLabel: `Importe del ingreso (${currency})`,
      textLabel: 'Origen del ingreso',
      textPlaceholder: 'Ej: Sueldo, honorarios, cobro de cliente...',
      buttonText: 'Confirmar ingreso',
      buttonClass:
        'border border-[#00e5ff]/70 bg-[#00e5ff]/15 text-[#00e5ff] hover:bg-[#00e5ff]/25 shadow-[0_0_20px_rgba(0,229,255,0.22)]',
    },
    expense: {
      title: 'Registrar gasto',
      subtitle: 'Contabilidad exacta: descuenta caja o suma a tarjeta (nunca ambos)',
      icon: ShieldAlert,
      accent: 'text-[#ff4d6d]',
      iconBox: 'border-[#ff2e55]/40 bg-[#ff2e55]/15 text-[#ff4d6d]',
      amountLabel: `Importe del gasto (${currency})`,
      textLabel: 'Concepto del gasto',
      textPlaceholder: 'Ej: Supermercado, transporte, servicios, comida...',
      buttonText: 'Confirmar gasto',
      buttonClass: 'btn-crimson-confirm',
    },
    'debt-increase': {
      title: `Sumar cargo a ${targetDebt?.name || 'deuda'}`,
      subtitle: 'Incrementa el saldo pendiente sin descontar tu caja actual',
      icon: Receipt,
      accent: 'text-[#ff4d6d]',
      iconBox: 'border-[#ff2e55]/45 bg-[#ff2e55]/15 text-[#ff4d6d]',
      amountLabel: `Importe a sumar (${currency})`,
      textLabel: 'Motivo del cargo',
      textPlaceholder: 'Ej: Nuevo consumo en cuotas, resumen, intereses...',
      buttonText: 'Sumar cargo',
      buttonClass: 'btn-crimson-confirm',
    },
    debt: {
      title: 'Nueva deuda',
      subtitle: 'Deuda personal, tarjeta de crédito o préstamo (USD o ARS)',
      icon: PlusCircle,
      accent: 'text-amber-300',
      iconBox: 'border-amber-400/40 bg-amber-400/10 text-amber-300',
      amountLabel: `Saldo total de la deuda (${currency})`,
      textLabel: 'Nombre de la deuda',
      textPlaceholder: 'Ej: Tarjeta de crédito, préstamo, deuda personal...',
      buttonText: 'Agregar deuda',
      buttonClass: 'btn-crimson-confirm',
    },
    asset: {
      title: 'Agregar activo',
      subtitle: 'Bienes o inversiones en USD o ARS con origen contable claro',
      icon: Package,
      accent: 'text-[#00ff9d]',
      iconBox: 'border-[#00ff9d]/40 bg-[#00ff9d]/10 text-[#00ff9d]',
      amountLabel: `Valor estimado (${currency})`,
      textLabel: 'Nombre del activo',
      textPlaceholder: 'Ej: Equipamiento, inversión, ahorro, vehículo...',
      buttonText: 'Guardar activo',
      buttonClass: 'btn-neon-primary',
    },
  }[mode]

  const Icon = config.icon
  const needsCardSelection = mode === 'expense' && expenseSource === 'card' && !cardDebtId
  const hasValidAmount = isPureArsLiquidityOp ? numericOriginal > 0 : amountUsd > 0
  const isDisabled =
    !hasValidAmount ||
    needsRate ||
    ((mode === 'debt' || mode === 'asset') && !label.trim()) ||
    needsCardSelection

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (isDisabled) return
    onSubmit(mode, {
      debtId: targetDebt?.id,
      amountUsd,
      originalAmount: numericOriginal,
      currency,
      label,
      category,
      liquidityAccount,
      expenseSource,
      cardDebtId: expenseSource === 'card' ? cardDebtId : undefined,
      assetFunding,
      debtCategory,
      isInitialDebt,
      projectId: prefill?.projectId ?? null,
      jobId: prefill?.jobId ?? null,
      txCategory: prefill?.txCategory,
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
        aria-label={config.title}
        className="neu-panel relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/10 p-4 shadow-[0_24px_80px_rgba(0,0,0,0.85)] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${config.iconBox}`}>
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <div className={`font-mono-num text-[10px] font-semibold uppercase tracking-wider ${config.accent}`}>
                {config.subtitle}
              </div>
              <h3 className="font-display text-lg font-bold text-white">{config.title}</h3>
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

        {mode === 'income' && prefill?.projectName && (
          <div className="mt-3 rounded-xl border border-[#00e5ff]/25 bg-[#00e5ff]/[0.07] px-3 py-2 font-mono-num text-[11px] text-[#00e5ff]">
            Asociado al proyecto: <strong className="text-white">{prefill.projectName}</strong>
          </div>
        )}

        {mode === 'income' && prefill?.jobName && (
          <div className="mt-3 rounded-xl border border-[#00ff9d]/25 bg-[#00ff9d]/[0.07] px-3 py-2 font-mono-num text-[11px] text-[#00ff9d]">
            Cobro asociado al trabajo: <strong className="text-white">{prefill.jobName}</strong>
          </div>
        )}

        {mode === 'income' && prefill?.duplicateWarning && (
          <div className="mt-2 rounded-xl border border-amber-400/35 bg-amber-400/10 px-3 py-2 font-mono-num text-[11px] text-amber-200">
            {prefill.duplicateWarning}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="font-mono-num mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {config.textLabel}
            </label>
            <input
              type="text"
              autoFocus={mode === 'debt' || mode === 'asset'}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={config.textPlaceholder}
              className="w-full rounded-xl border border-white/10 bg-[#0c0e13] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 outline-none transition focus:border-[#00e5ff]/60"
            />
          </div>

          {/* Destino de ingreso (Banco / Efectivo) */}
          {mode === 'income' && (
            <div>
              <span className="font-mono-num mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Dónde ingresa el dinero
              </span>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'bank', label: 'Banco / Billetera' },
                    { id: 'cash', label: 'Efectivo' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLiquidityAccount(opt.id)}
                    className={`font-mono-num cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      liquidityAccount === opt.id
                        ? 'border-[#00e5ff]/65 bg-[#00e5ff]/15 text-[#00e5ff]'
                        : 'border-white/[0.08] bg-[#12151b] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Medio de pago en Gastos (evita doble conteo con tarjeta) */}
          {mode === 'expense' && (
            <div className="space-y-2">
              <span className="font-mono-num block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Medio de pago
              </span>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                {(
                  [
                    { id: 'bank', label: 'Banco / Déb.' },
                    { id: 'cash', label: 'Efectivo' },
                    { id: 'card', label: 'Tarjeta' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={opt.id === 'card' && selectableCards.length === 0}
                    onClick={() => setExpenseSource(opt.id)}
                    className={`font-mono-num cursor-pointer rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      expenseSource === opt.id
                        ? 'border-[#ff2e55]/70 bg-[#ff2e55]/15 text-[#ff6b85]'
                        : 'border-white/[0.08] bg-[#12151b] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {expenseSource === 'card' && selectableCards.length > 0 && (
                <div>
                  <label className="font-mono-num mb-1 block text-[10px] text-slate-400">
                    Tarjeta / deuda donde se carga (no descuenta tu caja actual)
                  </label>
                  <select
                    value={cardDebtId}
                    onChange={(e) => setCardDebtId(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#0c0e13] px-3 py-2 text-xs text-white outline-none focus:border-[#ff2e55]/60"
                  >
                    {selectableCards.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {/* Tipo de deuda y marca de saldo inicial */}
          {mode === 'debt' && (
            <div className="space-y-2.5">
              <div>
                <span className="font-mono-num mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Tipo de deuda
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'card', label: 'Tarjeta' },
                      { id: 'personal', label: 'Personal' },
                      { id: 'loan', label: 'Préstamo' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDebtCategory(opt.id)}
                      className={`font-mono-num cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                        debtCategory === opt.id
                          ? 'border-amber-400/65 bg-amber-400/15 text-amber-200'
                          : 'border-white/[0.08] bg-[#12151b] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/[0.07] bg-[#12151b] px-3 py-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={isInitialDebt}
                  onChange={(e) => setIsInitialDebt(e.target.checked)}
                  className="accent-[#00e5ff]"
                />
                <span>Es una deuda preexistente (saldo inicial, no es gasto del mes)</span>
              </label>
            </div>
          )}

          {/* Categoría y origen de fondos para Activos */}
          {mode === 'asset' && (
            <div className="space-y-3">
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

              <div>
                <span className="font-mono-num mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Origen del dinero
                </span>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                  {(
                    [
                      { id: 'initial', label: 'Preexistente' },
                      { id: 'bank', label: 'Desde Banco' },
                      { id: 'cash', label: 'Desde Efectivo' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAssetFunding(opt.id)}
                      className={`font-mono-num cursor-pointer rounded-lg border px-2 py-1.5 text-[10px] font-semibold transition ${
                        assetFunding === opt.id
                          ? 'border-[#00ff9d]/65 bg-[#00ff9d]/15 text-[#00ff9d]'
                          : 'border-white/[0.08] bg-[#12151b] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <p className="mt-1 font-mono-num text-[10px] text-slate-400">
                  {assetFunding === 'initial'
                    ? 'Bien preexistente / saldo inicial: suma al patrimonio sin descontar caja.'
                    : `Compra con liquidez: descuenta ${
                        currency === 'ARS' ? formatArs(numericOriginal) : formatUsd(amountUsd)
                      } de ${assetFunding === 'bank' ? 'Banco' : 'Efectivo'} ${currency} (Δ Patrimonio = US$ 0).`}
                </p>
              </div>
            </div>
          )}

          {/* Moneda (USD / ARS) e importe */}
          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label className="font-mono-num text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {config.amountLabel}
              </label>
              <div className="inline-flex rounded-lg border border-white/10 bg-[#0b0d12] p-0.5 font-mono-num text-[10px]">
                {(['USD', 'ARS'] as const).map((curr) => (
                  <button
                    key={curr}
                    type="button"
                    onClick={() => setCurrency(curr)}
                    className={`cursor-pointer rounded-md px-2 py-0.5 font-bold transition ${
                      currency === curr
                        ? 'bg-[#00e5ff]/20 text-[#00e5ff]'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {curr}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative">
              <span className="font-mono-num pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                {currency === 'ARS' ? 'ARS' : 'US$'}
              </span>
              <input
                type="text"
                inputMode="numeric"
                autoFocus={mode !== 'debt' && mode !== 'asset'}
                value={amount ? numericOriginal.toLocaleString('es-AR') : ''}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ''))}
                className="font-mono-num w-full rounded-xl border border-white/10 bg-[#0c0e13] py-3 pl-14 pr-4 text-xl font-bold text-white outline-none transition focus:border-[#00ff9d]/60"
              />
            </div>

            {currency === 'ARS' && !hasSavedRate && !isPureArsLiquidityOp && (
              <div className="mt-2 rounded-xl border border-amber-400/30 bg-amber-400/[0.07] p-2.5">
                <label className="font-mono-num mb-1 block text-[10px] font-semibold text-amber-200">
                  Cotización USD/ARS sin registrar · Ingresá la cotización para convertir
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
                    placeholder="Ej: 1200"
                    className="font-mono-num w-full rounded-lg border border-white/10 bg-[#0b0d12] py-1.5 pl-11 pr-3 text-right text-xs font-bold text-white placeholder:text-slate-600 outline-none focus:border-[#00e5ff]/60"
                  />
                </div>
              </div>
            )}

            {isPureArsLiquidityOp && numericOriginal > 0 && (
              <p className="mt-1.5 font-mono-num text-[11px] text-sky-300">
                {mode === 'income'
                  ? `Acredita ${formatArs(numericOriginal)} en ${liquidityAccount === 'bank' ? 'Banco ARS' : 'Efectivo ARS'} (no modifica USD).`
                  : `Descuenta ${formatArs(numericOriginal)} de ${expenseSource === 'bank' ? 'Banco ARS' : 'Efectivo ARS'} (no modifica USD).`}
                {effectiveRate !== null
                  ? ` Equivalente: ${formatUsd(amountUsd)}.`
                  : ' Equivalente USD pendiente de cotización.'}
              </p>
            )}

            {currency === 'USD' && numericOriginal > 0 && (mode === 'income' || (mode === 'expense' && expenseSource !== 'card')) && (
              <p className="mt-1.5 font-mono-num text-[11px] text-[#00ff9d]">
                {mode === 'income'
                  ? `Acredita ${formatUsd(amountUsd)} en ${liquidityAccount === 'bank' ? 'Banco USD' : 'Efectivo USD'} (no modifica ARS).`
                  : `Descuenta ${formatUsd(amountUsd)} de ${expenseSource === 'bank' ? 'Banco USD' : 'Efectivo USD'} (no modifica ARS).`}
              </p>
            )}

            {currency === 'ARS' && !isPureArsLiquidityOp && numericOriginal > 0 && effectiveRate !== null && (
              <p className="mt-1 font-mono-num text-[11px] text-[#00e5ff]">
                Equivalente consolidado: <strong>{formatUsd(amountUsd)}</strong> (TC{' '}
                {effectiveRate.toLocaleString('es-AR')} ARS/USD)
              </p>
            )}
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
