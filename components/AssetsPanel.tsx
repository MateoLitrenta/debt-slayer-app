'use client'

import { useState } from 'react'
import {
  Building2,
  Check,
  Laptop,
  Monitor,
  Package,
  Pencil,
  Plus,
  Printer,
  Smartphone,
  Trash2,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react'
import { formatCurrencyAmount, formatUsd } from '@/lib/rpgLogic'
import type { AssetRow } from '@/types/database'

function getAssetIcon(category: string, name: string) {
  const lower = `${category} ${name}`.toLowerCase()
  if (lower.includes('epson') || lower.includes('ecotank') || lower.includes('impresora')) return Printer
  if (lower.includes('macbook') || lower.includes('laptop') || lower.includes('notebook')) return Laptop
  if (lower.includes('pc') || lower.includes('windows') || lower.includes('monitor')) return Monitor
  if (lower.includes('phone') || lower.includes('celular') || lower.includes('iphone')) return Smartphone
  if (lower.includes('liquidez') || lower.includes('usd') || lower.includes('cash')) return Wallet
  if (lower.includes('propiedad') || lower.includes('depto') || lower.includes('casa')) return Building2
  if (lower.includes('invers') || lower.includes('etf') || lower.includes('cripto')) return TrendingUp
  return Package
}

interface AssetsPanelProps {
  assets: AssetRow[]
  totalAssets: number
  onOpenAddAsset: () => void
  onUpdateAssetValue: (assetId: string, newValue: number) => void
  onDeleteAsset: (assetId: string) => void
}

export default function AssetsPanel({
  assets,
  totalAssets,
  onOpenAddAsset,
  onUpdateAssetValue,
  onDeleteAsset,
}: AssetsPanelProps) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editValue, setEditValue] = useState('')

  const startEdit = (asset: AssetRow) => {
    setEditingId(asset.id)
    setEditValue(String(Math.round(Number(asset.value_amount))))
  }

  const commitEdit = (assetId: string) => {
    const parsed = Number(String(editValue).replace(/[^\d]/g, '')) || 0
    onUpdateAssetValue(assetId, parsed)
    setEditingId(null)
    setEditValue('')
  }

  return (
    <section className="neu-panel flex h-full flex-col rounded-2xl p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#00ff9d]/35 bg-[#00ff9d]/10 text-[#00ff9d]">
            <Package className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-bold tracking-tight text-white">Activos</h2>
              <span
                className={`font-mono-num rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                  assets.length > 0
                    ? 'border-[#00ff9d]/30 bg-[#00ff9d]/10 text-[#00ff9d]'
                    : 'border-white/10 bg-white/[0.04] text-slate-400'
                }`}
              >
                {assets.length > 0
                  ? `${assets.length} ${assets.length === 1 ? 'bien' : 'bienes'}`
                  : 'Sin registrar'}
              </span>
            </div>
            <p className="font-mono-num text-[11px] text-slate-400">
              Bienes y ahorros en USD que suman a tu patrimonio neto
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenAddAsset}
          className="btn-neon-primary inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Agregar activo</span>
        </button>
      </div>

      <div className="neu-inset mb-4 flex items-center justify-between rounded-xl px-4 py-3">
        <span className="font-mono-num text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Total activos (USD)
        </span>
        <span
          className={`font-mono-num text-xl font-bold ${
            assets.length > 0 ? 'text-[#00ff9d]' : 'text-slate-500'
          }`}
        >
          {assets.length > 0 ? formatUsd(totalAssets) : 'Sin registrar'}
        </span>
      </div>

      <div className="flex-1 space-y-2.5">
        {assets.length === 0 ? (
          <div className="neu-inset rounded-xl px-4 py-8 text-center text-xs text-slate-400">
            Todavía no cargaste activos. Tocá &quot;Agregar activo&quot; para registrar tus bienes o ahorros en USD.
          </div>
        ) : (
          assets.map((asset) => {
            const Icon = getAssetIcon(asset.asset_category, asset.name)
            const isEditing = editingId === asset.id
            const valueNum = Number(asset.value_amount) || 0
            const sharePct = totalAssets > 0 ? Math.round((valueNum / totalAssets) * 100) : 0

            return (
              <div
                key={asset.id}
                className="group rounded-xl border border-white/[0.05] bg-[#14171f] px-3.5 py-3 transition hover:border-[#00ff9d]/25 hover:bg-[#171b24]"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#00ff9d]/25 bg-[#00ff9d]/[0.08] text-[#00ff9d]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-white">{asset.name}</div>
                      <div className="font-mono-num flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
                        <span>{asset.asset_category}</span>
                        <span className="text-slate-600">·</span>
                        <span className="text-[#00e5ff]">{sharePct}% del total</span>
                        {asset.currency === 'ARS' && asset.original_amount ? (
                          <>
                            <span className="text-slate-600">·</span>
                            <span className="text-slate-300">
                              {formatCurrencyAmount(asset.original_amount, 'ARS')}
                            </span>
                          </>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {isEditing ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        inputMode="numeric"
                        autoFocus
                        value={
                          editValue
                            ? Number(editValue.replace(/[^\d]/g, '') || 0).toLocaleString('es-AR')
                            : ''
                        }
                        onChange={(e) => setEditValue(e.target.value.replace(/[^\d]/g, ''))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitEdit(asset.id)
                          if (e.key === 'Escape') setEditingId(null)
                        }}
                        aria-label={`Editar valor de ${asset.name}`}
                        className="font-mono-num w-24 rounded-lg border border-[#00ff9d]/50 bg-[#0b0d12] px-2 py-1 text-right text-xs font-bold text-white outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => commitEdit(asset.id)}
                        className="cursor-pointer rounded-md bg-[#00ff9d]/20 p-1 text-[#00ff9d] hover:bg-[#00ff9d]/30"
                        title="Guardar"
                        aria-label={`Guardar valuación de ${asset.name}`}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="cursor-pointer rounded-md bg-white/5 p-1 text-slate-400 hover:text-white"
                        title="Cancelar"
                        aria-label={`Cancelar edición de ${asset.name}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-sm font-bold text-[#00ff9d]">
                        {formatUsd(valueNum)}
                      </span>
                      <div className="flex items-center gap-1 opacity-75 transition group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => startEdit(asset)}
                          title="Editar valuación"
                          aria-label={`Editar valuación de ${asset.name}`}
                          className="cursor-pointer rounded-md p-1 text-slate-400 transition hover:bg-white/10 hover:text-[#00e5ff]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteAsset(asset.id)}
                          title="Quitar activo"
                          aria-label={`Quitar activo ${asset.name}`}
                          className="cursor-pointer rounded-md p-1 text-slate-400 transition hover:bg-[#ff2e55]/15 hover:text-[#ff4d6d]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )
          })
        )}
      </div>
    </section>
  )
}
