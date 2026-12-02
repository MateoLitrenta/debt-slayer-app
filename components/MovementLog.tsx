'use client'

import { useState } from 'react'
import { Terminal } from 'lucide-react'
import { formatLogTime } from '@/lib/rpgLogic'
import type { TransactionRow } from '@/types/database'

const FILTERS = [
  { id: 'all', label: 'Todos' },
  { id: 'debt', label: 'Pagos' },
  { id: 'income', label: 'Ingresos' },
  { id: 'expense', label: 'Gastos' },
  { id: 'physical', label: 'Hábitos' },
]

export default function MovementLog({ entries }: { entries: TransactionRow[] }) {
  const [filter, setFilter] = useState('all')

  const filtered = entries.filter((item) => {
    if (filter === 'all') return true
    if (filter === 'debt') return item.type === 'debt_attack'
    if (filter === 'income')
      return (
        item.type === 'income_fixed' ||
        item.type === 'income_variable' ||
        item.type === 'extra_income' ||
        item.type === 'asset_added' ||
        item.type === 'asset_updated'
      )
    if (filter === 'expense')
      return (
        item.type === 'ant_expense' ||
        item.type === 'extra_expense' ||
        item.type === 'card_expense' ||
        item.type === 'debt_increase' ||
        item.type === 'asset_removed'
      )
    if (filter === 'physical')
      return (
        item.type === 'workout_checkin' ||
        item.type === 'habit_xp' ||
        item.type === 'weight_update'
      )
    return true
  })

  const getStyle = (type: string) => {
    switch (type) {
      case 'debt_attack':
        return { prefix: '[PAG]', text: 'text-[#00ff9d]' }
      case 'income_fixed':
      case 'income_variable':
      case 'extra_income':
      case 'asset_added':
      case 'asset_updated':
        return { prefix: '[ING]', text: 'text-[#00e5ff]' }
      case 'ant_expense':
      case 'extra_expense':
      case 'card_expense':
      case 'debt_increase':
      case 'asset_removed':
        return { prefix: '[GAS]', text: 'text-[#ff4d6d]' }
      case 'initial_balance':
      case 'debt_initial':
        return { prefix: '[INI]', text: 'text-amber-300' }
      case 'workout_checkin':
      case 'habit_xp':
      case 'weight_update':
        return { prefix: '[HAB]', text: 'text-sky-300' }
      default:
        return { prefix: '[SYS]', text: 'text-emerald-400/80' }
    }
  }

  return (
    <section className="neu-panel flex h-full flex-col rounded-2xl p-5">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#00ff9d]/30 bg-[#00ff9d]/10 text-[#00ff9d]">
            <Terminal className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-white">
              Historial de movimientos
            </h2>
            <p className="font-mono-num text-[11px] text-slate-400">
              Registro cronológico de pagos, ingresos, gastos y hábitos
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#0d1015] p-1 ring-1 ring-white/[0.06]">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`font-mono-num cursor-pointer rounded-md px-2 py-1 text-[10px] font-semibold transition ${
                filter === f.id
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

      <div className="terminal-screen flex flex-1 flex-col overflow-hidden rounded-xl">
        <div className="flex items-center justify-between border-b border-[#00ff9d]/15 bg-[#0a0d12] px-3.5 py-2">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#ff2e55]/80" />
            <span className="h-2 w-2 rounded-full bg-amber-400/80" />
            <span className="h-2 w-2 rounded-full bg-[#00ff9d]/80" />
            <span className="font-mono-num ml-2 text-[10px] text-emerald-500/75">
              registro://movimientos
            </span>
          </div>
          <span className="font-mono-num text-[10px] text-emerald-500/70">
            {filtered.length} registros
          </span>
        </div>

        <div className="max-h-[320px] flex-1 space-y-2 overflow-y-auto px-3.5 py-3 font-mono-num text-xs leading-relaxed">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-emerald-500/60">
              {entries.length === 0
                ? '> Partida nueva · Todavía no hay movimientos registrados.'
                : '> Todavía no hay movimientos para este filtro.'}
            </div>
          ) : (
            filtered.map((entry) => {
              const style = getStyle(entry.type)
              return (
                <div
                  key={entry.id}
                  className="flex items-start justify-between gap-2.5 rounded-md border border-transparent px-2 py-1.5 transition hover:border-white/[0.05] hover:bg-white/[0.02]"
                >
                  <div className="min-w-0 flex-1">
                    <span className="mr-2 text-[10px] text-slate-500">
                      {formatLogTime(entry.created_at)}
                    </span>
                    <span className={`mr-2 text-[10px] font-bold ${style.text}`}>
                      {style.prefix}
                    </span>
                    <span className={`${style.text} break-words`}>{entry.description}</span>
                  </div>
                </div>
              )
            })
          )}
        </div>

        <div className="border-t border-[#00ff9d]/10 bg-[#050709] px-3.5 py-2 font-mono-num text-[11px] text-[#00ff9d]/75">
          <span className="text-emerald-500/55">chicha@finanzas:~$</span>{' '}
          <span>esperando_proximo_movimiento</span>
          <span className="animate-cursor ml-0.5 inline-block h-3.5 w-1.5 translate-y-0.5 bg-[#00ff9d]" />
        </div>
      </div>
    </section>
  )
}
