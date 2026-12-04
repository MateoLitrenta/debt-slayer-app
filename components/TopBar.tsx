'use client'

import {
  Activity,
  Cloud,
  FlaskConical,
  LogOut,
  Plus,
  SlidersHorizontal,
  Wallet,
} from 'lucide-react'
import type { AppSection } from '@/lib/navigation'
import { formatArs, formatSignedUsd, formatUsd } from '@/lib/rpgLogic'

interface TopBarProps {
  activeSection?: AppSection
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
  onOpenRegister: () => void
}

const SECTION_BADGE: Record<AppSection, { label: string; className: string }> = {
  inicio: {
    label: 'INICIO',
    className: 'border-[#00e5ff]/35 bg-[#00e5ff]/10 text-[#00e5ff]',
  },
  finanzas: {
    label: 'MICRO · FINANZAS',
    className: 'border-[#00ff9d]/35 bg-[#00ff9d]/10 text-[#00ff9d]',
  },
  'mi-mundo': {
    label: 'MACRO · MI MUNDO',
    className: 'border-[#ff2e55]/40 bg-[#ff2e55]/12 text-[#ff6b85]',
  },
}

export default function TopBar({
  activeSection = 'inicio',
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
  onOpenRegister,
}: TopBarProps) {
  const sectionMeta = SECTION_BADGE[activeSection]

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#0f1115]/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-3 py-3 sm:px-6">
        {/* Identidad del producto */}
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#00ff9d]/35 bg-[#00ff9d]/10 shadow-[0_0_20px_rgba(0,255,157,0.16)] sm:h-10 sm:w-10">
            <Wallet className="h-4 w-4 text-[#00ff9d] sm:h-5 sm:w-5" />
            <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5">
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#00ff9d]" />
            </span>
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h1 className="font-display whitespace-nowrap text-base font-bold tracking-tight text-white sm:text-xl">
                DEBT SLAYER
              </h1>
              <span
                data-testid="topbar-section-badge"
                className={`font-mono-num rounded border px-1.5 py-0.5 text-[10px] font-bold tracking-wider ${sectionMeta.className}`}
              >
                {sectionMeta.label}
              </span>
              {isSandbox ? (
                <span className="font-mono-num hidden items-center gap-1 rounded border border-amber-400/40 bg-amber-400/12 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-amber-300 sm:inline-flex">
                  <FlaskConical className="h-2.5 w-2.5 shrink-0" />
                  PREVIEW AISLADA
                </span>
              ) : (
                dbConnected && (
                  <span className="font-mono-num hidden items-center gap-1 rounded border border-[#00ff9d]/35 bg-[#00ff9d]/10 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-[#00ff9d] sm:inline-flex">
                    <Cloud className="h-2.5 w-2.5 shrink-0" />
                    {syncing ? 'GUARDANDO...' : 'SINCRONIZADO'}
                  </span>
                )
              )}
            </div>
            <p className="font-mono-num mt-0.5 hidden min-w-0 items-center gap-1.5 text-[10px] text-slate-400 sm:flex sm:text-[11px]">
              <Activity className="h-3 w-3 shrink-0 text-[#00ff9d]" />
              <span className="truncate">MOTOR ÚNICO · FINANZAS DIARIAS Y EVOLUCIÓN PATRIMONIAL</span>
            </p>
          </div>
        </div>

        {/* Resumen rápido financiero (escritorio ancho) */}
        <div className="hidden items-center gap-4 rounded-xl border border-white/[0.05] bg-[#14171e] px-4 py-2 2xl:flex">
          <div className="flex items-center gap-2">
            <span className="font-mono-num text-[10px] uppercase tracking-wider text-slate-400">
              PATRIMONIO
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

        {/* Acciones rápidas compactas */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            data-testid="topbar-register-btn"
            onClick={onOpenRegister}
            className="hidden cursor-pointer items-center gap-1.5 rounded-lg border border-[#00ff9d]/45 bg-[#00ff9d]/12 px-3 py-1.5 font-mono-num text-xs font-bold text-[#00ff9d] transition hover:border-[#00ff9d] hover:bg-[#00ff9d]/22 sm:inline-flex lg:hidden"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Registrar</span>
          </button>

          <button
            type="button"
            onClick={onOpenInitialSetup}
            title="Cargar o ajustar saldos (Banco, Efectivo y cotización)"
            aria-label="Cargar o ajustar saldos disponibles y cotización"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-[#14171e] px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-[#00e5ff]/50 hover:text-[#00e5ff] sm:px-3"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Saldos</span>
          </button>

          {canSignOut && onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              title="Cerrar sesión privada"
              aria-label="Cerrar sesión privada"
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
