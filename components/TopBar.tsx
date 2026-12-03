'use client'

import {
  Activity,
  Cloud,
  FlaskConical,
  LogOut,
  Plus,
  ShieldAlert,
  SlidersHorizontal,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { formatArs, formatSignedUsd, formatUsd } from '@/lib/rpgLogic'

interface TopBarProps {
  availableMoneyArs: number
  availableMoneyUsd: number
  hasArsLiquidity: boolean
  hasUsdLiquidity: boolean
  totalDebt: number
  netWorth: number
  hasDebts: boolean
  hasNetWorth: boolean
  syncing: boolean
  dbConnected: boolean
  isSandbox: boolean
  canSignOut?: boolean
  onSignOut?: () => void
  onOpenInitialSetup: () => void
  onOpenIncome: () => void
  onOpenExpense: () => void
  onOpenAddDebt: () => void
}

export default function TopBar({
  availableMoneyArs,
  availableMoneyUsd,
  hasArsLiquidity,
  hasUsdLiquidity,
  totalDebt,
  netWorth,
  hasDebts,
  hasNetWorth,
  syncing,
  dbConnected,
  isSandbox,
  canSignOut = false,
  onSignOut,
  onOpenInitialSetup,
  onOpenIncome,
  onOpenExpense,
  onOpenAddDebt,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#0f1115]/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-3 py-3 sm:px-6">
        {/* Identidad del producto */}
        <div className="flex w-full min-w-0 items-center gap-2.5 sm:w-auto sm:flex-1 sm:gap-3 xl:flex-initial">
          <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#00ff9d]/35 bg-[#00ff9d]/10 shadow-[0_0_20px_rgba(0,255,157,0.16)] sm:h-10 sm:w-10">
            <Wallet className="h-4 w-4 text-[#00ff9d] sm:h-5 sm:w-5" />
            <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5">
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#00ff9d]" />
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h1 className="font-display whitespace-nowrap text-base font-bold tracking-tight text-white sm:text-xl">
                DEBT SLAYER
              </h1>
              <span className="font-mono-num rounded border border-[#00e5ff]/30 bg-[#00e5ff]/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-[#00e5ff]">
                CHICHA
              </span>
              {isSandbox ? (
                <span className="font-mono-num inline-flex items-center gap-1 rounded border border-amber-400/40 bg-amber-400/12 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-amber-300">
                  <FlaskConical className="h-2.5 w-2.5 shrink-0" />
                  PREVIEW AISLADA
                </span>
              ) : (
                dbConnected && (
                  <span className="font-mono-num inline-flex items-center gap-1 rounded border border-[#00ff9d]/35 bg-[#00ff9d]/10 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-[#00ff9d]">
                    <Cloud className="h-2.5 w-2.5 shrink-0" />
                    {syncing ? 'GUARDANDO...' : 'SINCRONIZADO'}
                  </span>
                )
              )}
            </div>
            <p className="font-mono-num mt-0.5 flex min-w-0 items-center gap-1.5 text-[10px] text-slate-400 sm:text-[11px]">
              <Activity className="h-3 w-3 shrink-0 text-[#00ff9d]" />
              <span className="truncate">PATRIMONIO NETO, DEUDAS Y PROGRESO FINANCIERO</span>
            </p>
          </div>
        </div>

        {/* Resumen rápido financiero (escritorio) */}
        <div className="hidden items-center gap-5 rounded-xl border border-white/[0.05] bg-[#14171e] px-4 py-2 xl:flex">
          <div className="flex items-center gap-2">
            <span className="font-mono-num text-[10px] uppercase tracking-wider text-slate-400">
              PATRIMONIO NETO
            </span>
            <span
              className={`font-mono-num text-sm font-bold ${
                !hasNetWorth
                  ? 'text-slate-500'
                  : netWorth >= 0
                    ? 'text-[#00ff9d]'
                    : 'text-[#ff2e55]'
              }`}
            >
              {hasNetWorth ? formatSignedUsd(netWorth) : 'Sin registrar'}
            </span>
          </div>
          <div className="h-4 w-px bg-white/10" />
          <div className="flex items-center gap-2">
            <span className="font-mono-num text-[10px] uppercase tracking-wider text-slate-400">
              ARS
            </span>
            <span
              className={`font-mono-num text-sm font-semibold ${
                !hasArsLiquidity
                  ? 'text-slate-500'
                  : availableMoneyArs >= 0
                    ? 'text-sky-300'
                    : 'text-orange-400'
              }`}
            >
              {hasArsLiquidity ? formatArs(availableMoneyArs) : 'Sin reg.'}
            </span>
          </div>
          <div className="h-4 w-px bg-white/10" />
          <div className="flex items-center gap-2">
            <span className="font-mono-num text-[10px] uppercase tracking-wider text-slate-400">
              USD
            </span>
            <span
              className={`font-mono-num text-sm font-semibold ${
                !hasUsdLiquidity
                  ? 'text-slate-500'
                  : availableMoneyUsd >= 0
                    ? 'text-[#00ff9d]'
                    : 'text-orange-400'
              }`}
            >
              {hasUsdLiquidity ? formatUsd(availableMoneyUsd) : 'Sin reg.'}
            </span>
          </div>
          <div className="h-4 w-px bg-white/10" />
          <div className="flex items-center gap-2">
            <span className="font-mono-num text-[10px] uppercase tracking-wider text-slate-400">
              DEUDAS
            </span>
            <span
              className={`font-mono-num text-sm font-semibold ${
                hasDebts ? 'text-[#ff2e55]' : 'text-slate-500'
              }`}
            >
              {hasDebts ? formatUsd(totalDebt) : 'Sin registrar'}
            </span>
          </div>
        </div>

        {/* Acciones rápidas financieras */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenIncome}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#00e5ff]/35 bg-[#00e5ff]/10 px-2.5 py-1.5 text-xs font-medium text-[#00e5ff] transition hover:border-[#00e5ff]/75 hover:bg-[#00e5ff]/20 sm:px-3"
          >
            <TrendingUp className="h-3.5 w-3.5" />
            <span>+ Ingreso</span>
          </button>

          <button
            type="button"
            onClick={onOpenExpense}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#ff2e55]/35 bg-[#ff2e55]/10 px-2.5 py-1.5 text-xs font-medium text-[#ff5c7c] transition hover:border-[#ff2e55]/75 hover:bg-[#ff2e55]/20 sm:px-3"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>- Gasto</span>
          </button>

          <button
            type="button"
            onClick={onOpenAddDebt}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-[#1a1d24] px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-white/25 hover:bg-[#222631] sm:px-3"
          >
            <Plus className="h-3.5 w-3.5 text-slate-400" />
            <span>Nueva deuda</span>
          </button>

          <button
            type="button"
            onClick={onOpenInitialSetup}
            title="Cargar o ajustar saldos iniciales (Banco, Efectivo y cotización)"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-[#14171e] px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-[#00e5ff]/50 hover:text-[#00e5ff] sm:px-3"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Saldos</span>
          </button>

          {canSignOut && onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              title="Cerrar sesión privada"
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/10 bg-[#14171e] px-2.5 py-1.5 text-xs font-medium text-slate-400 transition hover:border-[#ff2e55]/50 hover:text-[#ff6b85]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Salir</span>
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
