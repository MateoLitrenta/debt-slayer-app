'use client'

import { useState } from 'react'
import { Terminal } from 'lucide-react'
import {
  filterTransactionsForDisplay,
  type MovementCurrencyFilter,
  type MovementPeriodFilter,
  type MovementTypeFilter,
} from '@/lib/navigation'
import { formatArs, formatLogDateTime, formatUsd } from '@/lib/rpgLogic'
import type { TransactionRow } from '@/types/database'

const TYPE_FILTERS: Array<{ id: MovementTypeFilter; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'income', label: 'Ingresos' },
  { id: 'expense', label: 'Gastos' },
  { id: 'debt', label: 'Pagos' },
  { id: 'assets', label: 'Activos' },
  { id: 'initial', label: 'Iniciales' },
  { id: 'physical', label: 'Hábitos' },
]

const CURRENCY_FILTERS: Array<{ id: MovementCurrencyFilter; label: string }> = [
  { id: 'all', label: 'Moneda: Todas' },
  { id: 'ARS', label: 'ARS' },
  { id: 'USD', label: 'USD' },
]

const PERIOD_FILTERS: Array<{ id: MovementPeriodFilter; label: string }> = [
  { id: 'all', label: 'Período: Todo' },
  { id: 'month', label: 'Este mes' },
  { id: '7d', label: 'Últimos 7 días' },
]

function formatAccountBadge(source?: string | null): string | null {
  switch (source) {
    case 'bank':
      return 'Banco'
    case 'cash':
      return 'Efectivo'
    case 'card':
      return 'Tarjeta'
    case 'initial':
      return 'Saldo inicial'
    case 'external':
      return 'Externo'
    default:
      return null
  }
}

function getMovementMeta(type: string) {
  switch (type) {
    case 'debt_attack':
      return { prefix: '[PAG]', label: 'Pago deuda', text: 'text-[#00ff9d]', badge: 'border-[#00ff9d]/30 bg-[#00ff9d]/10 text-[#00ff9d]' }
    case 'income_fixed':
    case 'income_variable':
    case 'extra_income':
      return { prefix: '[ING]', label: 'Ingreso', text: 'text-[#00e5ff]', badge: 'border-[#00e5ff]/30 bg-[#00e5ff]/10 text-[#00e5ff]' }
    case 'asset_added':
    case 'asset_updated':
    case 'asset_removed':
      return { prefix: '[ACT]', label: 'Activo', text: 'text-purple-300', badge: 'border-purple-400/30 bg-purple-400/10 text-purple-300' }
    case 'ant_expense':
    case 'extra_expense':
    case 'card_expense':
      return { prefix: '[GAS]', label: 'Gasto', text: 'text-[#ff4d6d]', badge: 'border-[#ff2e55]/30 bg-[#ff2e55]/10 text-[#ff6b85]' }
    case 'debt_increase':
      return { prefix: '[DEU]', label: 'Ajuste deuda', text: 'text-orange-300', badge: 'border-orange-400/30 bg-orange-400/10 text-orange-300' }
    case 'initial_balance':
    case 'debt_initial':
      return { prefix: '[INI]', label: 'Inicial', text: 'text-amber-300', badge: 'border-amber-400/30 bg-amber-400/10 text-amber-300' }
    case 'workout_checkin':
    case 'habit_xp':
    case 'weight_update':
      return { prefix: '[HAB]', label: 'Hábito', text: 'text-sky-300', badge: 'border-sky-400/30 bg-sky-400/10 text-sky-300' }
    default:
      return { prefix: '[SYS]', label: 'Sistema', text: 'text-emerald-400/80', badge: 'border-white/10 bg-white/5 text-slate-300' }
  }
}

function formatEntryAmount(entry: TransactionRow): string | null {
  if (entry.type === 'workout_checkin' || entry.type === 'habit_xp') return null
  if (entry.type === 'weight_update') return `${Number(entry.amount).toFixed(1)} kg`
  const cur = entry.currency === 'ARS' ? 'ARS' : 'USD'
  if (cur === 'ARS' && entry.original_amount !== null && entry.original_amount !== undefined) {
    return formatArs(Number(entry.original_amount))
  }
  return formatUsd(Number(entry.amount) || 0)
}

export default function MovementLog({
  entries,
  showExtendedFilters = true,
}: {
  entries: TransactionRow[]
  showExtendedFilters?: boolean
}) {
  const [typeFilter, setTypeFilter] = useState<MovementTypeFilter>('all')
  const [currencyFilter, setCurrencyFilter] = useState<MovementCurrencyFilter>('all')
  const [periodFilter, setPeriodFilter] = useState<MovementPeriodFilter>('all')

  const filtered = filterTransactionsForDisplay(entries, {
    type: typeFilter,
    currency: currencyFilter,
    period: periodFilter,
  })

  return (
    <section
      id="movimientos"
      data-testid="movement-log-section"
      className="neu-panel scroll-mt-20 flex h-full flex-col rounded-2xl p-4 sm:p-5"
    >
      <div className="mb-3.5 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#00ff9d]/30 bg-[#00ff9d]/10 text-[#00ff9d]">
            <Terminal className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-white">
              Historial de movimientos
            </h2>
            <p className="font-mono-num text-[11px] text-slate-400">
              Fecha, tipo, concepto, importe, moneda y cuenta · Filtros solo de visualización (no alteran saldos)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#0d1015] p-1 ring-1 ring-white/[0.06]">
          {TYPE_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              data-testid={`movement-filter-type-${f.id}`}
              onClick={() => setTypeFilter(f.id)}
              className={`font-mono-num cursor-pointer rounded-md px-2 py-1 text-[10px] font-semibold transition ${
                typeFilter === f.id
                  ? f.id === 'physical'
                    ? 'bg-sky-400/20 text-sky-300'
                    : f.id === 'expense'
                      ? 'bg-[#ff2e55]/20 text-[#ff6b85]'
                      : 'bg-[#00ff9d]/15 text-[#00ff9d]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {showExtendedFilters && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#0d1015] p-1 ring-1 ring-white/[0.06]">
            {CURRENCY_FILTERS.map((c) => (
              <button
                key={c.id}
                type="button"
                data-testid={`movement-filter-currency-${c.id}`}
                onClick={() => setCurrencyFilter(c.id)}
                className={`font-mono-num cursor-pointer rounded-md px-2 py-1 text-[10px] font-semibold transition ${
                  currencyFilter === c.id
                    ? 'bg-[#00e5ff]/18 text-[#00e5ff]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#0d1015] p-1 ring-1 ring-white/[0.06]">
            {PERIOD_FILTERS.map((p) => (
              <button
                key={p.id}
                type="button"
                data-testid={`movement-filter-period-${p.id}`}
                onClick={() => setPeriodFilter(p.id)}
                className={`font-mono-num cursor-pointer rounded-md px-2 py-1 text-[10px] font-semibold transition ${
                  periodFilter === p.id
                    ? 'bg-white/12 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="terminal-screen flex flex-1 flex-col overflow-hidden rounded-xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#00ff9d]/15 bg-[#0a0d12] px-3.5 py-2">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#ff2e55]/80" />
            <span className="h-2 w-2 rounded-full bg-amber-400/80" />
            <span className="h-2 w-2 rounded-full bg-[#00ff9d]/80" />
            <span className="font-mono-num ml-2 text-[10px] text-emerald-500/75">
              registro://movimientos
            </span>
          </div>
          <span className="font-mono-num text-[10px] text-emerald-500/70">
            {filtered.length} de {entries.length} registros
          </span>
        </div>

        <div className="max-h-[380px] flex-1 space-y-1.5 overflow-y-auto px-3 py-3 font-mono-num text-xs leading-relaxed">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-emerald-500/60">
              {entries.length === 0
                ? '> Partida nueva · Todavía no hay movimientos registrados.'
                : '> Todavía no hay movimientos para los filtros seleccionados.'}
            </div>
          ) : (
            filtered.map((entry) => {
              const meta = getMovementMeta(entry.type)
              const amountLabel = formatEntryAmount(entry)
              const accountLabel = formatAccountBadge(entry.payment_source)
              const currencyCode = entry.currency === 'ARS' ? 'ARS' : 'USD'
              return (
                <div
                  key={entry.id}
                  className="flex flex-col gap-1.5 rounded-lg border border-white/[0.04] bg-white/[0.015] px-2.5 py-2 transition hover:border-white/[0.08] hover:bg-white/[0.03] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] text-slate-400">
                        {formatLogDateTime(entry.created_at)}
                      </span>
                      <span className={`rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase ${meta.badge}`}>
                        {meta.label}
                      </span>
                      {accountLabel && (
                        <span className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[9px] text-slate-300">
                          {accountLabel}
                        </span>
                      )}
                    </div>
                    <p className={`mt-1 break-words text-xs ${meta.text}`}>{entry.description}</p>
                  </div>

                  {amountLabel && (
                    <div className="flex shrink-0 items-center gap-1.5 sm:flex-col sm:items-end sm:gap-0.5">
                      <span className={`text-xs font-bold ${meta.text}`}>{amountLabel}</span>
                      <span className="rounded bg-white/[0.05] px-1.5 py-0.5 text-[9px] text-slate-400">
                        {currencyCode}
                      </span>
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>

        <div className="break-all border-t border-[#00ff9d]/10 bg-[#050709] px-3.5 py-2 font-mono-num text-[11px] text-[#00ff9d]/75">
          <span className="text-emerald-500/55">chicha@finanzas:~$</span>{' '}
          <span>esperando_proximo_movimiento</span>
          <span className="animate-cursor ml-0.5 inline-block h-3.5 w-1.5 translate-y-0.5 bg-[#00ff9d]" />
        </div>
      </div>
    </section>
  )
}
