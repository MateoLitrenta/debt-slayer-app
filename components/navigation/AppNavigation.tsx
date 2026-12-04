'use client'

import Link from 'next/link'
import {
  Compass,
  Home,
  Plus,
  Sparkles,
  Wallet,
} from 'lucide-react'
import { buildAppRouteHref, type AppSection } from '@/lib/navigation'
import { formatArs, formatSignedUsd, formatUsd } from '@/lib/rpgLogic'

interface AppNavigationProps {
  activeSection: AppSection
  currentSearch: string
  hideMobileBar?: boolean
  netWorth: number
  hasNetWorth: boolean
  availableArs: number
  hasArsLiquidity: boolean
  availableUsd: number
  hasUsdLiquidity: boolean
  level: number
  onOpenRegister: () => void
}

const NAV_ITEMS: Array<{
  id: AppSection
  label: string
  tag: string
  shortLabel: string
  icon: typeof Home
  accent: string
}> = [
  {
    id: 'inicio',
    label: 'Inicio',
    shortLabel: 'Inicio',
    tag: 'RESUMEN',
    icon: Home,
    accent: 'text-[#00e5ff]',
  },
  {
    id: 'finanzas',
    label: 'Finanzas',
    shortLabel: 'Finanzas',
    tag: 'MICRO',
    icon: Wallet,
    accent: 'text-[#00ff9d]',
  },
  {
    id: 'mi-mundo',
    label: 'Mi mundo',
    shortLabel: 'Mi mundo',
    tag: 'MACRO',
    icon: Compass,
    accent: 'text-[#ff5c7c]',
  },
]

export default function AppNavigation({
  activeSection,
  currentSearch,
  hideMobileBar = false,
  netWorth,
  hasNetWorth,
  availableArs,
  hasArsLiquidity,
  availableUsd,
  hasUsdLiquidity,
  level,
  onOpenRegister,
}: AppNavigationProps) {
  return (
    <>
      {/* NAVEGACIÓN LATERAL COMPACTA DE ESCRITORIO */}
      <aside
        aria-label="Navegación principal"
        data-testid="desktop-sidebar-nav"
        className="hidden lg:sticky lg:top-[69px] lg:flex lg:max-h-[calc(100vh-108px)] lg:min-h-[540px] lg:w-[224px] lg:shrink-0 lg:flex-col lg:justify-between lg:overflow-y-auto lg:border-r lg:border-white/[0.06] lg:bg-[#0b0e14]/92 lg:px-3.5 lg:py-4"
      >
        <div className="space-y-5">
          {/* Botón global Registrar (+) */}
          <button
            type="button"
            data-testid="desktop-register-btn"
            onClick={onOpenRegister}
            className="group relative flex w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-xl border border-[#00ff9d]/55 bg-gradient-to-r from-[#00ff9d]/18 via-[#00e5ff]/14 to-[#00ff9d]/18 px-3.5 py-2.5 font-mono-num text-xs font-bold tracking-wider text-[#00ff9d] shadow-[0_0_24px_rgba(0,255,157,0.14)] transition hover:border-[#00ff9d] hover:bg-[#00ff9d]/25 hover:text-white"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#00ff9d]/20 text-[#00ff9d] transition group-hover:scale-105 group-hover:bg-[#00ff9d] group-hover:text-[#07110d]">
              <Plus className="h-3.5 w-3.5 stroke-[2.6]" />
            </span>
            <span>REGISTRAR</span>
          </button>

          {/* Accesos principales */}
          <nav className="space-y-1.5">
            <div className="px-2 pb-1 font-mono-num text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
              Navegación
            </div>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const isActive = activeSection === item.id
              const href = buildAppRouteHref(item.id, currentSearch)
              return (
                <Link
                  key={item.id}
                  href={href}
                  data-testid={`nav-desktop-${item.id}`}
                  aria-current={isActive ? 'page' : undefined}
                  className={`group relative flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 transition ${
                    isActive
                      ? 'border-[#00e5ff]/45 bg-[#121824] text-white shadow-[0_0_22px_rgba(0,229,255,0.1)]'
                      : 'border-transparent bg-transparent text-slate-400 hover:border-white/[0.08] hover:bg-white/[0.03] hover:text-slate-100'
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-2 left-0 top-2 w-[3px] rounded-r-full bg-gradient-to-b from-[#00e5ff] via-[#00ff9d] to-[#ff2e55]"
                    />
                  )}
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? item.accent : 'text-slate-500 group-hover:text-slate-300'
                      }`}
                    />
                    <span className="truncate text-sm font-semibold">{item.label}</span>
                  </span>
                  <span
                    className={`font-mono-num rounded px-1.5 py-0.5 text-[9px] font-bold tracking-wider ${
                      isActive
                        ? 'bg-white/10 text-slate-100'
                        : 'bg-white/[0.04] text-slate-500 group-hover:text-slate-300'
                    }`}
                  >
                    {item.tag}
                  </span>
                </Link>
              )
            })}
          </nav>
        </div>

        {/* Telemetría rápida del motor único */}
        <div className="space-y-2 rounded-xl border border-white/[0.06] bg-[#10141d] p-3">
          <div className="flex items-center justify-between font-mono-num text-[10px]">
            <span className="flex items-center gap-1 text-slate-400">
              <Sparkles className="h-3 w-3 text-[#00e5ff]" />
              CHICHA · NV.{String(level).padStart(2, '0')}
            </span>
            <span className="text-[#00ff9d]">V1.3</span>
          </div>
          <div className="space-y-1 border-t border-white/[0.06] pt-2 font-mono-num text-[10px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Patrimonio</span>
              <span
                className={`font-bold ${
                  !hasNetWorth
                    ? 'text-slate-500'
                    : netWorth >= 0
                      ? 'text-[#00ff9d]'
                      : 'text-[#ff5c7c]'
                }`}
              >
                {hasNetWorth ? formatSignedUsd(netWorth) : 'Sin reg.'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">ARS</span>
              <span className={hasArsLiquidity ? 'font-semibold text-sky-300' : 'text-slate-500'}>
                {hasArsLiquidity ? formatArs(availableArs) : 'Sin reg.'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">USD</span>
              <span className={hasUsdLiquidity ? 'font-semibold text-[#00ff9d]' : 'text-slate-500'}>
                {hasUsdLiquidity ? formatUsd(availableUsd) : 'Sin reg.'}
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* BARRA INFERIOR PERSISTENTE EN MÓVIL (OCULTA AL ABRIR MODALES/FORMULARIOS) */}
      {!hideMobileBar && (
        <nav
          aria-label="Navegación móvil"
          data-testid="mobile-bottom-nav"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.08] bg-[#0a0d14]/95 px-2 pt-1.5 backdrop-blur-xl lg:hidden"
          style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
        >
          <div className="mx-auto grid max-w-md grid-cols-4 items-center gap-1">
            {/* Inicio */}
            <Link
              href={buildAppRouteHref('inicio', currentSearch)}
              data-testid="nav-mobile-inicio"
              aria-current={activeSection === 'inicio' ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 font-mono-num text-[10px] font-semibold transition ${
                activeSection === 'inicio'
                  ? 'bg-[#00e5ff]/12 text-[#00e5ff]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Home className="h-4 w-4" />
              <span>Inicio</span>
            </Link>

            {/* Finanzas */}
            <Link
              href={buildAppRouteHref('finanzas', currentSearch)}
              data-testid="nav-mobile-finanzas"
              aria-current={activeSection === 'finanzas' ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 font-mono-num text-[10px] font-semibold transition ${
                activeSection === 'finanzas'
                  ? 'bg-[#00ff9d]/12 text-[#00ff9d]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Wallet className="h-4 w-4" />
              <span>Finanzas</span>
            </Link>

            {/* Registrar (+) destacado */}
            <button
              type="button"
              data-testid="mobile-register-btn"
              onClick={onOpenRegister}
              className="flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border border-[#00ff9d]/55 bg-gradient-to-b from-[#00ff9d]/22 to-[#00e5ff]/12 py-1.5 font-mono-num text-[10px] font-bold text-[#00ff9d] shadow-[0_0_16px_rgba(0,255,157,0.2)] transition active:scale-95"
            >
              <Plus className="h-4 w-4 stroke-[2.8]" />
              <span>Registrar</span>
            </button>

            {/* Mi mundo */}
            <Link
              href={buildAppRouteHref('mi-mundo', currentSearch)}
              data-testid="nav-mobile-mi-mundo"
              aria-current={activeSection === 'mi-mundo' ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 font-mono-num text-[10px] font-semibold transition ${
                activeSection === 'mi-mundo'
                  ? 'bg-[#ff2e55]/14 text-[#ff6b85]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Compass className="h-4 w-4" />
              <span>Mi mundo</span>
            </Link>
          </div>
        </nav>
      )}
    </>
  )
}
