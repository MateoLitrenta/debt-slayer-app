'use client'

import { Activity } from 'lucide-react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatCompactUsd, formatSignedUsd, formatUsd } from '@/lib/rpgLogic'
import type { ProgressionPoint } from '@/types/database'

interface CustomTooltipProps {
  active?: boolean
  payload?: Array<{ dataKey: string; value: number }>
  label?: string
}

function FinancialTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null

  const debtPoint = payload.find((p) => p.dataKey === 'deudaTotal')
  const assetsPoint = payload.find((p) => p.dataKey === 'activosTotales')
  const netWorthPoint = payload.find((p) => p.dataKey === 'netWorth')

  return (
    <div className="rounded-xl border border-white/10 bg-[#090b10]/95 p-3 shadow-[0_12px_36px_rgba(0,0,0,0.8)] backdrop-blur-md">
      <div className="font-mono-num mb-2 border-b border-white/[0.08] pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        Período · {label}
      </div>
      <div className="space-y-1.5 font-mono-num text-xs">
        {assetsPoint && (
          <div className="flex items-center justify-between gap-5">
            <span className="flex items-center gap-1.5 text-slate-300">
              <span className="h-2 w-2 rounded-full bg-[#00ff9d]" />
              Activos + liquidez
            </span>
            <span className="font-bold text-[#00ff9d]">{formatUsd(assetsPoint.value)}</span>
          </div>
        )}
        {debtPoint && (
          <div className="flex items-center justify-between gap-5">
            <span className="flex items-center gap-1.5 text-slate-300">
              <span className="h-2 w-2 rounded-full bg-[#ff2e55]" />
              Deudas pendientes
            </span>
            <span className="font-bold text-[#ff4d6d]">{formatUsd(debtPoint.value)}</span>
          </div>
        )}
        {netWorthPoint && (
          <div className="flex items-center justify-between gap-5 border-t border-white/[0.08] pt-1.5">
            <span className="flex items-center gap-1.5 text-slate-200">
              <span className="h-2 w-2 rounded-full bg-[#fde047]" />
              Patrimonio neto
            </span>
            <span
              className={`font-bold ${
                netWorthPoint.value >= 0 ? 'text-[#fef08a]' : 'text-[#ff5c7c]'
              }`}
            >
              {formatSignedUsd(netWorthPoint.value)}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

export default function ProgressionChart({ data }: { data: ProgressionPoint[] }) {
  const latest = data[data.length - 1] ?? { deudaTotal: 0, activosTotales: 0, netWorth: 0 }
  const first = data[0] ?? { netWorth: 0 }
  const netWorthDelta = latest.netWorth - first.netWorth

  return (
    <section className="neu-panel flex h-full flex-col rounded-2xl p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#fde047]/35 bg-[#fde047]/10 text-[#fde047]">
            <Activity className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-white">
              Evolución financiera (USD)
            </h2>
            <p className="font-mono-num text-[11px] text-slate-400">
              Snapshots reales registrados · Sin valores históricos ficticios
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono-num text-[11px]">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#ff2e55]" />
            <span className="text-slate-300">Deudas</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#00ff9d]" />
            <span className="text-slate-300">Activos</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#fde047]" />
            <span className="text-slate-100">Patrimonio neto</span>
          </div>
        </div>
      </div>

      <div className="neu-inset flex-1 rounded-xl p-3 pt-4">
        <div className="h-[260px] w-full sm:h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 10, right: 14, left: 0, bottom: 4 }}>
              <CartesianGrid
                stroke="rgba(255,255,255,0.05)"
                strokeDasharray="3 4"
                vertical={false}
              />
              <XAxis
                dataKey="label"
                stroke="#64748b"
                tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'monospace' }}
                tickLine={false}
                axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
              />
              <YAxis
                stroke="#64748b"
                tickFormatter={formatCompactUsd}
                tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'monospace' }}
                tickLine={false}
                axisLine={false}
                width={58}
              />
              <ReferenceLine y={0} stroke="rgba(255,255,255,0.22)" strokeDasharray="4 4" />
              <Tooltip
                content={<FinancialTooltip />}
                cursor={{ stroke: 'rgba(255,255,255,0.14)', strokeDasharray: '4 4' }}
              />
              <Line
                type="monotone"
                dataKey="deudaTotal"
                name="Deudas"
                stroke="#ff2e55"
                strokeWidth={2.5}
                dot={{ r: 3, fill: '#0f1115', stroke: '#ff2e55', strokeWidth: 2 }}
                activeDot={{ r: 5.5, fill: '#ff2e55', stroke: '#ffd0d9', strokeWidth: 2 }}
                animationDuration={500}
              />
              <Line
                type="monotone"
                dataKey="activosTotales"
                name="Activos"
                stroke="#00ff9d"
                strokeWidth={2.5}
                dot={{ r: 3, fill: '#0f1115', stroke: '#00ff9d', strokeWidth: 2 }}
                activeDot={{ r: 5.5, fill: '#00ff9d', stroke: '#d4ffee', strokeWidth: 2 }}
                animationDuration={500}
              />
              <Line
                type="monotone"
                dataKey="netWorth"
                name="Patrimonio neto"
                stroke="#fde047"
                strokeWidth={3}
                dot={{ r: 3.5, fill: '#0f1115', stroke: '#fef9c3', strokeWidth: 2 }}
                activeDot={{ r: 6, fill: '#fde047', stroke: '#ffffff', strokeWidth: 2 }}
                animationDuration={500}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 font-mono-num text-[11px] text-slate-400">
        <span>
          Variación patrimonio:{' '}
          <strong className={netWorthDelta >= 0 ? 'text-[#fde047]' : 'text-[#ff4d6d]'}>
            {formatSignedUsd(netWorthDelta)}
          </strong>
        </span>
        <span>
          Patrimonio actual:{' '}
          <strong className={latest.netWorth >= 0 ? 'text-[#00ff9d]' : 'text-[#ff4d6d]'}>
            {formatSignedUsd(latest.netWorth)}
          </strong>
        </span>
      </div>
    </section>
  )
}
