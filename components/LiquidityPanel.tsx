'use client'

import { SlidersHorizontal, Wallet } from 'lucide-react'
import {
  formatArs,
  formatSignedArs,
  formatSignedUsd,
  formatUsd,
  hasRegisteredUsdArsRate,
} from '@/lib/rpgLogic'

interface LiquidityPanelProps {
  bankBalanceArs: number
  cashBalanceArs: number
  totalLiquidityArs: number
  bankBalanceUsd: number
  cashBalanceUsd: number
  totalLiquidityUsd: number
  hasBankArsRegistered: boolean
  hasCashArsRegistered: boolean
  hasArsLiquidityRegistered: boolean
  hasBankUsdRegistered: boolean
  hasCashUsdRegistered: boolean
  hasUsdLiquidityRegistered: boolean
  hasLiquidityRegistered: boolean
  usdArsRate: number | null | undefined
  pendingRateForConsolidation: boolean
  consolidatedLiquidityUsd: number | null
  onOpenInitialSetup: () => void
  compact?: boolean
}

export default function LiquidityPanel({
  bankBalanceArs,
  cashBalanceArs,
  totalLiquidityArs,
  bankBalanceUsd,
  cashBalanceUsd,
  totalLiquidityUsd,
  hasBankArsRegistered,
  hasCashArsRegistered,
  hasArsLiquidityRegistered,
  hasBankUsdRegistered,
  hasCashUsdRegistered,
  hasUsdLiquidityRegistered,
  hasLiquidityRegistered,
  usdArsRate,
  pendingRateForConsolidation,
  consolidatedLiquidityUsd,
  onOpenInitialSetup,
  compact = false,
}: LiquidityPanelProps) {
  const hasRateRegistered = hasRegisteredUsdArsRate(usdArsRate)

  return (
    <section
      data-testid="liquidity-multicurrency-panel"
      className={`neu-panel relative overflow-hidden rounded-2xl ${compact ? 'p-4' : 'p-5'}`}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#00e5ff] via-[#00ff9d] to-transparent opacity-80" />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#00e5ff]/35 bg-[#00e5ff]/10 text-[#00e5ff]">
            <Wallet className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight text-white">
              Dinero disponible
            </h2>
            <p className="font-mono-num text-[11px] text-slate-400">
              Saldos nominales independientes en Pesos (ARS) y Dólares (USD)
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="open-initial-setup-btn"
          onClick={onOpenInitialSetup}
          className="font-mono-num inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#00e5ff]/40 bg-[#00e5ff]/12 px-3 py-2 text-xs font-semibold text-[#00e5ff] transition hover:border-[#00e5ff] hover:bg-[#00e5ff]/20"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>{hasLiquidityRegistered || hasRateRegistered ? 'Ajustar saldos' : 'Cargar saldos'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {/* Bloque ARS */}
        <div
          data-testid="liquidity-ars-block"
          className="min-w-0 rounded-xl border border-sky-400/25 bg-sky-400/[0.04] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-sky-300">
              Pesos argentinos · ARS
            </span>
            <span
              data-testid="liquidity-ars-total"
              className={`font-mono-num text-lg font-bold ${
                !hasArsLiquidityRegistered
                  ? 'text-slate-500'
                  : totalLiquidityArs >= 0
                    ? 'text-sky-300'
                    : 'text-orange-400'
              }`}
            >
              {hasArsLiquidityRegistered ? formatSignedArs(totalLiquidityArs) : 'Sin registrar'}
            </span>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="neu-inset min-w-0 rounded-lg px-3 py-2">
              <div className="font-mono-num text-[10px] uppercase text-slate-400">Banco ARS</div>
              <div className="font-mono-num mt-0.5 truncate text-sm font-semibold text-slate-100">
                {hasBankArsRegistered ? formatArs(bankBalanceArs) : 'Sin registrar'}
              </div>
            </div>
            <div className="neu-inset min-w-0 rounded-lg px-3 py-2">
              <div className="font-mono-num text-[10px] uppercase text-slate-400">Efectivo ARS</div>
              <div className="font-mono-num mt-0.5 truncate text-sm font-semibold text-slate-100">
                {hasCashArsRegistered ? formatArs(cashBalanceArs) : 'Sin registrar'}
              </div>
            </div>
          </div>
        </div>

        {/* Bloque USD */}
        <div
          data-testid="liquidity-usd-block"
          className="min-w-0 rounded-xl border border-[#00ff9d]/25 bg-[#00ff9d]/[0.04] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#00ff9d]">
              Dólares · USD
            </span>
            <span
              data-testid="liquidity-usd-total"
              className={`font-mono-num text-lg font-bold ${
                !hasUsdLiquidityRegistered
                  ? 'text-slate-500'
                  : totalLiquidityUsd >= 0
                    ? 'text-[#00ff9d]'
                    : 'text-orange-400'
              }`}
            >
              {hasUsdLiquidityRegistered ? formatSignedUsd(totalLiquidityUsd) : 'Sin registrar'}
            </span>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="neu-inset min-w-0 rounded-lg px-3 py-2">
              <div className="font-mono-num text-[10px] uppercase text-slate-400">Banco USD</div>
              <div className="font-mono-num mt-0.5 truncate text-sm font-semibold text-slate-100">
                {hasBankUsdRegistered ? formatUsd(bankBalanceUsd) : 'Sin registrar'}
              </div>
            </div>
            <div className="neu-inset min-w-0 rounded-lg px-3 py-2">
              <div className="font-mono-num text-[10px] uppercase text-slate-400">Efectivo USD</div>
              <div className="font-mono-num mt-0.5 truncate text-sm font-semibold text-slate-100">
                {hasCashUsdRegistered ? formatUsd(cashBalanceUsd) : 'Sin registrar'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Cotización y equivalente consolidado */}
      <div className="mt-3.5 grid grid-cols-1 gap-2.5 rounded-xl border border-white/[0.06] bg-[#11141c] px-4 py-3 font-mono-num text-xs sm:grid-cols-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-400">Cotización manual USD/ARS</span>
          <span className={hasRateRegistered ? 'font-semibold text-slate-100' : 'text-slate-500'}>
            {hasRateRegistered
              ? `ARS ${Math.round(Number(usdArsRate)).toLocaleString('es-AR')}`
              : 'Sin registrar'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 sm:border-l sm:border-white/[0.08] sm:pl-4">
          <span className="text-slate-400">Equivalente consolidado</span>
          <span
            data-testid="liquidity-consolidated-usd"
            className={`font-bold ${
              pendingRateForConsolidation
                ? 'text-amber-300'
                : consolidatedLiquidityUsd !== null
                  ? 'text-[#00e5ff]'
                  : 'text-slate-500'
            }`}
          >
            {pendingRateForConsolidation
              ? 'Pendiente de cotización'
              : consolidatedLiquidityUsd !== null
                ? formatSignedUsd(consolidatedLiquidityUsd)
                : 'Sin registrar'}
          </span>
        </div>
      </div>
    </section>
  )
}
