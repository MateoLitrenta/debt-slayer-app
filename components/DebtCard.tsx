'use client'

import {
  CheckCircle2,
  CreditCard,
  Landmark,
  Receipt,
  TrendingUp,
  WalletCards,
} from 'lucide-react'
import {
  formatCurrencyAmount,
  formatDebtCategoryLabel,
  formatUsd,
  getDebtPriority,
  getDebtRemaining,
} from '@/lib/rpgLogic'
import type { DebtRow } from '@/types/database'

const PRIORITY_STYLES = {
  ALTA: 'border-[#ff2e55]/45 bg-[#ff2e55]/15 text-[#ff5c7c]',
  MEDIA: 'border-orange-500/45 bg-orange-500/15 text-orange-300',
  BAJA: 'border-amber-400/40 bg-amber-400/10 text-amber-300',
}

function getDebtIcon(name: string) {
  const lower = name.toLowerCase()
  if (lower.includes('tarjeta') || lower.includes('visa') || lower.includes('master')) {
    return CreditCard
  }
  if (lower.includes('préstamo') || lower.includes('prestamo') || lower.includes('banco')) {
    return Landmark
  }
  return Receipt
}

interface DebtCardProps {
  debt: DebtRow
  onPayDebt: (debt: DebtRow) => void
  onIncreaseDebt: (debt: DebtRow) => void
  paymentEffect: {
    id: number
    debtId: string
    amount: number
    kind: 'payment' | 'increase'
  } | null
}

export default function DebtCard({
  debt,
  onPayDebt,
  onIncreaseDebt,
  paymentEffect,
}: DebtCardProps) {
  const Icon = getDebtIcon(debt.name)
  const remaining = getDebtRemaining(debt)
  const total = Math.max(1, Number(debt.total_amount))
  const paid = Math.max(0, Number(debt.paid_amount))
  const isPaidOff = remaining <= 0 || !debt.is_active
  const remainingPct = Math.max(0, Math.min(100, (remaining / total) * 100))
  const priority = getDebtPriority(total)

  const hasEffect = paymentEffect && paymentEffect.debtId === debt.id

  return (
    <article
      className={`neu-panel relative overflow-hidden rounded-2xl p-4 transition-all duration-300 sm:p-5 ${
        isPaidOff ? 'border-[#00ff9d]/25 opacity-85' : 'hover:border-white/[0.11]'
      }`}
    >
      <div
        className={`pointer-events-none absolute inset-y-0 left-0 w-1 ${
          isPaidOff
            ? 'bg-gradient-to-b from-[#00ff9d] to-[#00e5ff]'
            : 'bg-gradient-to-b from-[#ff2e55] via-[#ff5e3a] to-orange-500'
        }`}
      />

      {hasEffect && paymentEffect && (
        <div
          key={paymentEffect.id}
          className={`animate-float-feedback pointer-events-none absolute right-5 top-4 z-20 rounded-lg border px-2.5 py-1 font-mono-num text-xs font-bold ${
            paymentEffect.kind === 'increase'
              ? 'border-orange-400/70 bg-[#1a0f12]/95 text-orange-300'
              : 'border-[#00ff9d]/60 bg-[#0b1714]/95 text-[#00ff9d]'
          }`}
        >
          {paymentEffect.kind === 'increase'
            ? `+${formatUsd(paymentEffect.amount)} saldo`
            : `Importe pagado ${formatUsd(paymentEffect.amount)}`}
        </div>
      )}

      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0 flex-1 space-y-3.5 pl-1.5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
                  isPaidOff
                    ? 'border-[#00ff9d]/35 bg-[#00ff9d]/10 text-[#00ff9d]'
                    : 'border-[#ff2e55]/30 bg-[#ff2e55]/10 text-[#ff4d6d]'
                }`}
              >
                {isPaidOff ? <CheckCircle2 className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`font-mono-num rounded border px-1.5 py-0.5 text-[10px] font-bold tracking-wider ${
                      isPaidOff
                        ? 'border-[#00ff9d]/40 bg-[#00ff9d]/15 text-[#00ff9d]'
                        : PRIORITY_STYLES[priority]
                    }`}
                  >
                    {isPaidOff ? 'SALDADA' : `PRIORIDAD ${priority}`}
                  </span>
                  <span className="font-mono-num rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
                    {formatDebtCategoryLabel(debt.debt_category)}
                  </span>
                  <span className="font-mono-num text-[11px] text-slate-400">
                    Total inicial: {formatUsd(total)}
                    {debt.currency === 'ARS' && debt.original_amount
                      ? ` (${formatCurrencyAmount(debt.original_amount, 'ARS')})`
                      : ''}
                  </span>
                </div>
                <h3
                  className={`font-display mt-1 truncate text-base font-bold sm:text-lg ${
                    isPaidOff ? 'text-slate-400 line-through decoration-[#00ff9d]/60' : 'text-white'
                  }`}
                >
                  {debt.name}
                </h3>
              </div>
            </div>

            <div className="text-left sm:text-right">
              <div className="font-mono-num text-[10px] uppercase tracking-wider text-slate-400">
                {isPaidOff ? 'Deuda cancelada' : 'Saldo pendiente (USD)'}
              </div>
              <div
                className={`font-mono-num text-xl font-bold tracking-tight sm:text-2xl ${
                  isPaidOff ? 'text-[#00ff9d]' : 'text-[#ff2e55]'
                }`}
              >
                {formatUsd(remaining)}
              </div>
            </div>
          </div>

          {/* Barra de saldo pendiente */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-mono-num flex items-center gap-1.5 font-semibold text-slate-300">
                <span
                  className={`inline-block h-1.5 w-1.5 rounded-full ${
                    isPaidOff ? 'bg-[#00ff9d]' : 'bg-[#ff2e55]'
                  }`}
                />
                Pendiente: {Math.round(remainingPct)}%
              </span>
              <span className="font-mono-num text-[11px] text-slate-400">
                Importe pagado: <strong className="text-slate-200">{formatUsd(paid)}</strong> /{' '}
                {formatUsd(total)}
              </span>
            </div>

            <div className="relative h-5 w-full overflow-hidden rounded-lg bg-[#0b0d12] p-0.5 ring-1 ring-white/[0.07]">
              <div
                className="pointer-events-none absolute inset-0 z-10 opacity-30"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(90deg, transparent, transparent 10%, rgba(10,12,16,0.9) 10%, rgba(10,12,16,0.9) calc(10% + 1px))',
                }}
              />
              <div
                className={`relative h-full rounded-[6px] transition-all duration-500 ease-out ${
                  isPaidOff
                    ? 'bg-[#00ff9d]/30'
                    : 'bg-gradient-to-r from-[#d9143c] via-[#ff2e55] to-[#ff7a29]'
                }`}
                style={{
                  width: isPaidOff ? '0%' : `${Math.max(1.5, remainingPct)}%`,
                  boxShadow: isPaidOff ? 'none' : '0 0 16px rgba(255, 46, 85, 0.45)',
                }}
              >
                <div className="absolute inset-x-0 top-0 h-1/2 rounded-t-[6px] bg-white/15" />
              </div>
            </div>
          </div>
        </div>

        {/* Botones de acción */}
        <div className="flex shrink-0 flex-col gap-2 md:w-52 md:pl-3">
          {isPaidOff ? (
            <div className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#00ff9d]/30 bg-[#00ff9d]/10 px-4 py-3 font-mono-num text-xs font-bold tracking-wider text-[#00ff9d]">
              <CheckCircle2 className="h-4 w-4" />
              <span>CANCELADA</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onPayDebt(debt)}
              className="btn-neon-primary flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold tracking-tight"
            >
              <WalletCards className="h-4 w-4 shrink-0" />
              <span>Pagar deuda</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onIncreaseDebt(debt)}
            className="font-mono-num flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#ff2e55]/25 bg-[#ff2e55]/[0.07] px-3 py-1.5 text-[11px] font-medium text-[#ff6b85] transition hover:border-[#ff2e55]/60 hover:bg-[#ff2e55]/15 hover:text-[#ff8fa3]"
          >
            <TrendingUp className="h-3.5 w-3.5" />
            <span>+ Sumar cargo / gasto</span>
          </button>
        </div>
      </div>
    </article>
  )
}
