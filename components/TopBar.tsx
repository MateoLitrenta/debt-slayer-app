'use client'

import {
  Activity,
  Cloud,
  Plus,
  ShieldAlert,
  Swords,
  TrendingUp,
} from 'lucide-react'
import { formatSignedUsd, formatUsd } from '@/lib/rpgLogic'

interface TopBarProps {
  totalAssets: number
  totalDebt: number
  netWorth: number
  syncing: boolean
  dbConnected: boolean
  onOpenIncome: () => void
  onOpenExpense: () => void
  onOpenAddBoss: () => void
}

export default function TopBar({
  totalAssets,
  totalDebt,
  netWorth,
  syncing,
  dbConnected,
  onOpenIncome,
  onOpenExpense,
  onOpenAddBoss,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#0f1115]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand — zero auth UI, direct Chicha personal dashboard */}
        <div className="flex items-center gap-3">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#00ff9d]/35 bg-[#00ff9d]/10 shadow-[0_0_20px_rgba(0,255,157,0.16)]">
            <Swords className="h-5 w-5 text-[#00ff9d]" />
            <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#00ff9d] opacity-60" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#00ff9d]" />
            </span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-lg font-bold tracking-tight text-white sm:text-xl">
                LIFE RPG
              </h1>
              <span className="font-mono-num rounded border border-[#00e5ff]/30 bg-[#00e5ff]/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-[#00e5ff]">
                CHICHA EDITION
              </span>
              {dbConnected && (
                <span className="font-mono-num inline-flex items-center gap-1 rounded border border-[#00ff9d]/35 bg-[#00ff9d]/10 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-[#00ff9d]">
                  <Cloud className="h-2.5 w-2.5" />
                  {syncing ? 'GUARDANDO...' : 'DB SYNC'}
                </span>
              )}
            </div>
            <p className="font-mono-num flex items-center gap-1.5 text-[11px] text-slate-400">
              <Activity className="h-3 w-3 text-[#00ff9d]" />
              <span>DEBT SLAYER // NET WORTH, LOOT &amp; VITALIDAD</span>
            </p>
          </div>
        </div>

        {/* Financial Ticker */}
        <div className="hidden items-center gap-5 rounded-xl border border-white/[0.05] bg-[#14171e] px-4 py-2 xl:flex">
          <div className="flex items-center gap-2">
            <span className="font-mono-num text-[10px] uppercase tracking-wider text-slate-500">
              NET_WORTH
            </span>
            <span
              className={`font-mono-num text-sm font-bold ${
                netWorth >= 0 ? 'text-[#00ff9d]' : 'text-[#ff2e55]'
              }`}
            >
              {formatSignedUsd(netWorth)}
            </span>
          </div>
          <div className="h-4 w-px bg-white/10" />
          <div className="flex items-center gap-2">
            <span className="font-mono-num text-[10px] uppercase tracking-wider text-slate-500">
              ACT+ING
            </span>
            <span className="font-mono-num text-sm font-semibold text-[#00ff9d]">
              {formatUsd(totalAssets)}
            </span>
          </div>
          <div className="h-4 w-px bg-white/10" />
          <div className="flex items-center gap-2">
            <span className="font-mono-num text-[10px] uppercase tracking-wider text-slate-500">
              DEU+GAS
            </span>
            <span className="font-mono-num text-sm font-semibold text-[#ff2e55]">
              {formatUsd(totalDebt)}
            </span>
          </div>
        </div>

        {/* Tactical Quick Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenIncome}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#00e5ff]/30 bg-[#00e5ff]/10 px-3 py-1.5 text-xs font-medium text-[#00e5ff] transition hover:border-[#00e5ff]/70 hover:bg-[#00e5ff]/20"
          >
            <TrendingUp className="h-3.5 w-3.5" />
            <span>+ Ingreso</span>
          </button>

          <button
            type="button"
            onClick={onOpenExpense}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#ff2e55]/35 bg-[#ff2e55]/10 px-3 py-1.5 text-xs font-medium text-[#ff5c7c] transition hover:border-[#ff2e55]/70 hover:bg-[#ff2e55]/20"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>- Gasto</span>
          </button>

          <button
            type="button"
            onClick={onOpenAddBoss}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-[#1a1d24] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-white/25 hover:bg-[#222631]"
          >
            <Plus className="h-3.5 w-3.5 text-slate-400" />
            <span className="hidden sm:inline">Nuevo Jefe</span>
          </button>
        </div>
      </div>
    </header>
  )
}
