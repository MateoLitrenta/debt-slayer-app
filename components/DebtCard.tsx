'use client'

import { motion, useReducedMotion } from 'framer-motion'
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  GripVertical,
  Landmark,
  Receipt,
  Star,
  TrendingUp,
  WalletCards,
} from 'lucide-react'
import {
  formatCurrencyAmount,
  formatDebtCategoryLabel,
  formatUsd,
  getDebtRemaining,
} from '@/lib/rpgLogic'
import type { DebtRow } from '@/types/database'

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
  priorityIndex?: number
  totalActiveCount?: number
  isDragging?: boolean
  isDragTarget?: boolean
  onMoveUp?: (debtId: string) => void
  onMoveDown?: (debtId: string) => void
  onDragStartDebt?: (debtId: string) => void
  onDragOverDebt?: (debtId: string) => void
  onDropDebt?: (targetDebtId: string) => void
  onDragEndDebt?: () => void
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
  priorityIndex,
  totalActiveCount = 0,
  isDragging = false,
  isDragTarget = false,
  onMoveUp,
  onMoveDown,
  onDragStartDebt,
  onDragOverDebt,
  onDropDebt,
  onDragEndDebt,
  onPayDebt,
  onIncreaseDebt,
  paymentEffect,
}: DebtCardProps) {
  const prefersReducedMotion = useReducedMotion()
  const Icon = getDebtIcon(debt.name)
  const remaining = getDebtRemaining(debt)
  const total = Math.max(1, Number(debt.total_amount))
  const paid = Math.max(0, Number(debt.paid_amount))
  const isPaidOff = remaining <= 0 || !debt.is_active
  const remainingPct = Math.max(0, Math.min(100, (remaining / total) * 100))

  const priorityRank = !isPaidOff && typeof priorityIndex === 'number' ? priorityIndex + 1 : null
  const isTopPriority = priorityRank === 1
  const canReorder = !isPaidOff && totalActiveCount > 1
  const canMoveUp = canReorder && typeof priorityIndex === 'number' && priorityIndex > 0
  const canMoveDown =
    canReorder && typeof priorityIndex === 'number' && priorityIndex < totalActiveCount - 1

  const hasEffect = paymentEffect && paymentEffect.debtId === debt.id

  const handleReorderKeyDown = (e: React.KeyboardEvent) => {
    if (!canReorder) return
    if (e.key === 'ArrowUp' && canMoveUp) {
      e.preventDefault()
      onMoveUp?.(debt.id)
    } else if (e.key === 'ArrowDown' && canMoveDown) {
      e.preventDefault()
      onMoveDown?.(debt.id)
    }
  }

  return (
    <motion.div
      layout={!prefersReducedMotion}
      transition={{ duration: prefersReducedMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
    >
      <article
        data-testid="debt-card"
        data-debt-id={debt.id}
        data-priority-rank={priorityRank ?? 'paid'}
        draggable={canReorder}
        onDragStart={(e) => {
          if (!canReorder) return
          e.dataTransfer.effectAllowed = 'move'
          e.dataTransfer.setData('text/plain', debt.id)
          onDragStartDebt?.(debt.id)
        }}
        onDragOver={(e) => {
          if (!canReorder) return
          e.preventDefault()
          e.dataTransfer.dropEffect = 'move'
          onDragOverDebt?.(debt.id)
        }}
        onDrop={(e) => {
          if (!canReorder) return
          e.preventDefault()
          onDropDebt?.(debt.id)
        }}
        onDragEnd={() => onDragEndDebt?.()}
        className={`neu-panel relative overflow-hidden rounded-2xl p-4 transition-all duration-200 sm:p-5 ${
          isPaidOff
            ? 'border-[#00ff9d]/25 opacity-85'
            : isDragTarget
              ? 'border-[#00e5ff]/80 ring-2 ring-[#00e5ff]/40'
              : isTopPriority
                ? 'border-[#00e5ff]/35 shadow-[0_0_24px_rgba(0,229,255,0.08)] hover:border-[#00e5ff]/55'
                : 'hover:border-white/[0.11]'
        } ${isDragging ? 'scale-[0.99] opacity-55' : ''}`}
      >
      <div
        className={`pointer-events-none absolute inset-y-0 left-0 w-1 ${
          isPaidOff
            ? 'bg-gradient-to-b from-[#00ff9d] to-[#00e5ff]'
            : isTopPriority
              ? 'bg-gradient-to-b from-[#00e5ff] via-[#ff2e55] to-orange-500'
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
            <div className="flex min-w-0 flex-1 items-start gap-2.5 sm:gap-3">
              {/* Controles de orden manual (arrastre + teclado + subir/bajar) */}
              {!isPaidOff && (
                <div className="flex shrink-0 flex-col items-center gap-0.5 rounded-xl border border-white/[0.06] bg-[#11141c] p-1">
                  <button
                    type="button"
                    data-testid={`debt-move-up-${debt.id}`}
                    disabled={!canMoveUp}
                    onClick={() => onMoveUp?.(debt.id)}
                    onKeyDown={handleReorderKeyDown}
                    aria-label={`Subir prioridad de ${debt.name}`}
                    title="Subir prioridad"
                    className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-slate-400 transition hover:bg-white/10 hover:text-[#00e5ff] disabled:cursor-not-allowed disabled:opacity-25"
                  >
                    <ChevronUp className="h-3.5 w-3.5" />
                  </button>

                  <div
                    role="button"
                    tabIndex={canReorder ? 0 : -1}
                    onKeyDown={handleReorderKeyDown}
                    aria-label={`Arrastrá o usá las flechas arriba/abajo para reordenar ${debt.name} (posición #${priorityRank})`}
                    title="Arrastrá o usá flechas ↑/↓ para cambiar la prioridad"
                    className={`flex h-6 w-6 items-center justify-center rounded-md text-slate-500 outline-none focus:ring-1 focus:ring-[#00e5ff] ${
                      canReorder ? 'cursor-grab hover:text-slate-200 active:cursor-grabbing' : 'opacity-40'
                    }`}
                  >
                    <GripVertical className="h-3.5 w-3.5" />
                  </div>

                  <button
                    type="button"
                    data-testid={`debt-move-down-${debt.id}`}
                    disabled={!canMoveDown}
                    onClick={() => onMoveDown?.(debt.id)}
                    onKeyDown={handleReorderKeyDown}
                    aria-label={`Bajar prioridad de ${debt.name}`}
                    title="Bajar prioridad"
                    className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-slate-400 transition hover:bg-white/10 hover:text-[#00e5ff] disabled:cursor-not-allowed disabled:opacity-25"
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              <div
                className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border sm:h-11 sm:w-11 ${
                  isPaidOff
                    ? 'border-[#00ff9d]/35 bg-[#00ff9d]/10 text-[#00ff9d]'
                    : isTopPriority
                      ? 'border-[#00e5ff]/45 bg-[#00e5ff]/10 text-[#00e5ff]'
                      : 'border-[#ff2e55]/30 bg-[#ff2e55]/10 text-[#ff4d6d]'
                }`}
              >
                {isPaidOff ? <CheckCircle2 className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  {isPaidOff ? (
                    <span className="font-mono-num rounded border border-[#00ff9d]/40 bg-[#00ff9d]/15 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-[#00ff9d]">
                      SALDADA
                    </span>
                  ) : (
                    <span
                      data-testid={`debt-priority-badge-${debt.id}`}
                      className={`font-mono-num inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-bold tracking-wider ${
                        isTopPriority
                          ? 'border-[#00e5ff]/55 bg-[#00e5ff]/15 text-[#00e5ff]'
                          : 'border-[#ff2e55]/35 bg-[#ff2e55]/12 text-[#ff708c]'
                      }`}
                    >
                      {isTopPriority && <Star className="h-2.5 w-2.5 fill-current" />}
                      <span>{isTopPriority ? 'PRIORIDAD #1' : `#${priorityRank}`}</span>
                    </span>
                  )}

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
                    isPaidOff ? 'bg-[#00ff9d]' : isTopPriority ? 'bg-[#00e5ff]' : 'bg-[#ff2e55]'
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
    </motion.div>
  )
}
