'use client'

import { useState } from 'react'
import {
  Activity,
  BatteryCharging,
  Check,
  CheckCircle2,
  Dumbbell,
  Pencil,
  RotateCcw,
  Scale,
  X,
  Zap,
} from 'lucide-react'
import { WEEKLY_WORKOUT_GOAL } from '@/lib/rpgLogic'
import type { PhysicalStatsRow } from '@/types/database'

interface PhysicalStatusPanelProps {
  physical: PhysicalStatsRow
  energyPct: number
  onCheckIn: () => void
  onResetWeek: () => void
  onUpdateWeight: (currentKg: number, targetKg: number) => void
}

export default function PhysicalStatusPanel({
  physical,
  energyPct,
  onCheckIn,
  onResetWeek,
  onUpdateWeight,
}: PhysicalStatusPanelProps) {
  const [editingWeight, setEditingWeight] = useState(false)
  const [draftCurrent, setDraftCurrent] = useState(String(physical.weight_kg))
  const [draftTarget, setDraftTarget] = useState(String(physical.target_weight_kg))

  const startWeightRef = Math.max(Number(physical.weight_kg) + 2.6, 85.0)
  const currentKg = Number(physical.weight_kg)
  const targetKg = Number(physical.target_weight_kg)
  const weightDiff = Number((currentKg - targetKg).toFixed(1))
  const totalSpan = Math.max(0.1, Math.abs(startWeightRef - targetKg))
  const achieved = Math.max(0, Math.min(totalSpan, Math.abs(startWeightRef - currentKg)))
  const weightProgressPct = Math.round((achieved / totalSpan) * 100)

  const weeklyGoalReached = physical.sportclub_sessions_week >= WEEKLY_WORKOUT_GOAL
  const sessionSlots = Array.from({ length: WEEKLY_WORKOUT_GOAL }, (_, idx) => idx + 1)

  const handleOpenEdit = () => {
    setDraftCurrent(String(currentKg))
    setDraftTarget(String(targetKg))
    setEditingWeight(true)
  }

  const handleSaveWeight = (e: React.FormEvent) => {
    e.preventDefault()
    const nextCurrent = Number(draftCurrent)
    const nextTarget = Number(draftTarget)
    if (nextCurrent > 0 && nextTarget > 0) {
      onUpdateWeight(nextCurrent, nextTarget)
    }
    setEditingWeight(false)
  }

  return (
    <section className="neu-panel relative overflow-hidden rounded-2xl p-5 sm:p-6">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-blue-500 via-sky-400 to-cyan-300 opacity-90" />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/40 bg-sky-400/12 text-sky-300 shadow-[0_0_20px_rgba(56,189,248,0.18)]">
            <Dumbbell className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-bold tracking-tight text-white sm:text-xl">
                Estado Físico
              </h2>
              <span className="font-mono-num rounded-md border border-sky-400/35 bg-sky-400/12 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-300">
                FUERZA Y VITALIDAD
              </span>
            </div>
            <p className="font-mono-num text-[11px] text-slate-400">
              SPORTCLUB // MUSCULACIÓN · CADA CHECK-IN SUBE XP Y ENERGÍA DE CHICHA
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onCheckIn}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-sky-400/75 bg-gradient-to-r from-blue-500/25 via-sky-400/20 to-cyan-400/20 px-4 py-2.5 text-sm font-semibold text-sky-200 shadow-[0_0_22px_rgba(56,189,248,0.24)] transition hover:border-sky-300 hover:bg-sky-400/30 hover:text-white hover:shadow-[0_0_28px_rgba(56,189,248,0.42)] active:scale-[0.985]"
        >
          <CheckCircle2 className="h-4 w-4 text-sky-300" />
          <span>Check-in Entrenamiento</span>
          <span className="font-mono-num rounded bg-sky-400/20 px-1.5 py-0.5 text-[10px] font-bold text-cyan-200">
            +50 XP
          </span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* 1. Peso Actual vs Peso Objetivo */}
        <div className="neu-inset flex flex-col justify-between rounded-xl p-4 lg:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-num flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
              <Scale className="h-3.5 w-3.5" />
              PESO CORPORAL
            </span>
            {!editingWeight && (
              <button
                type="button"
                onClick={handleOpenEdit}
                className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[10px] text-slate-400 transition hover:border-sky-400/40 hover:text-sky-300"
              >
                <Pencil className="h-2.5 w-2.5" />
                Editar
              </button>
            )}
          </div>

          {editingWeight ? (
            <form onSubmit={handleSaveWeight} className="mt-3 space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="font-mono-num mb-1 block text-[10px] uppercase text-slate-400">
                    Actual (kg)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={draftCurrent}
                    onChange={(e) => setDraftCurrent(e.target.value)}
                    className="font-mono-num w-full rounded-lg border border-sky-400/50 bg-[#0b0e14] px-2.5 py-1.5 text-sm font-bold text-white outline-none"
                  />
                </div>
                <div>
                  <label className="font-mono-num mb-1 block text-[10px] uppercase text-slate-400">
                    Objetivo (kg)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={draftTarget}
                    onChange={(e) => setDraftTarget(e.target.value)}
                    className="font-mono-num w-full rounded-lg border border-white/15 bg-[#0b0e14] px-2.5 py-1.5 text-sm font-bold text-white outline-none"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingWeight(false)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-white/5 px-2.5 py-1 text-xs text-slate-400 hover:text-white"
                >
                  <X className="h-3 w-3" />
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-sky-400/50 bg-sky-400/20 px-2.5 py-1 text-xs font-semibold text-sky-200 hover:bg-sky-400/30"
                >
                  <Check className="h-3 w-3" />
                  Guardar
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="my-3 flex items-baseline justify-between gap-3">
                <div>
                  <div className="font-mono-num text-[10px] uppercase text-slate-500">
                    PESO ACTUAL
                  </div>
                  <div className="font-mono-num text-3xl font-bold text-white">
                    {currentKg.toFixed(1)}{' '}
                    <span className="text-sm font-medium text-sky-300">kg</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono-num text-[10px] uppercase text-slate-500">
                    OBJETIVO
                  </div>
                  <div className="font-mono-num text-xl font-bold text-sky-300">
                    {targetKg.toFixed(1)}{' '}
                    <span className="text-xs font-medium text-slate-400">kg</span>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between font-mono-num text-[10px] text-slate-400">
                  <span>PROGRESO A META: {weightProgressPct}%</span>
                  <span className="text-sky-300">
                    {weightDiff > 0
                      ? `-${weightDiff.toFixed(1)} kg restantes`
                      : weightDiff < 0
                        ? `+${Math.abs(weightDiff).toFixed(1)} kg a meta`
                        : '¡META ALCANZADA!'}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#090c12] ring-1 ring-white/[0.06]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-600 via-sky-400 to-cyan-300 transition-all duration-500"
                    style={{
                      width: `${Math.max(5, weightProgressPct)}%`,
                      boxShadow: '0 0 12px rgba(56, 189, 248, 0.5)',
                    }}
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {/* 2. Entrenamientos Semanales */}
        <div className="neu-inset flex flex-col justify-between rounded-xl p-4 lg:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-num flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
              <Activity className="h-3.5 w-3.5" />
              ENTRENAMIENTOS SEMANALES
            </span>
            <button
              type="button"
              onClick={onResetWeek}
              title="Reiniciar semana"
              className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[10px] text-slate-400 transition hover:border-sky-400/40 hover:text-sky-300"
            >
              <RotateCcw className="h-2.5 w-2.5" />
              Nueva sem.
            </button>
          </div>

          <div className="my-3 flex items-baseline justify-between">
            <div className="font-mono-num flex items-baseline gap-1.5">
              <span className="text-3xl font-bold text-white">
                {physical.sportclub_sessions_week}
              </span>
              <span className="text-lg text-slate-500">/ {WEEKLY_WORKOUT_GOAL}</span>
              <span className="ml-1 text-xs text-slate-400">SportClub</span>
            </div>
            <span
              className={`font-mono-num rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                weeklyGoalReached
                  ? 'border-cyan-400/50 bg-cyan-400/15 text-cyan-200'
                  : 'border-sky-400/30 bg-sky-400/10 text-sky-300'
              }`}
            >
              {weeklyGoalReached ? 'OBJETIVO OK ★' : 'EN PROGRESO'}
            </span>
          </div>

          <div className="space-y-2">
            <div className="grid grid-cols-4 gap-2">
              {sessionSlots.map((slot) => {
                const done = physical.sportclub_sessions_week >= slot
                return (
                  <div
                    key={slot}
                    className={`flex h-9 items-center justify-center rounded-lg border font-mono-num text-xs font-bold transition-all duration-300 ${
                      done
                        ? 'border-sky-400/65 bg-sky-400/20 text-sky-200 shadow-[0_0_14px_rgba(56,189,248,0.3)]'
                        : 'border-white/[0.07] bg-[#0b0e14] text-slate-600'
                    }`}
                  >
                    {done ? <Check className="h-4 w-4 text-cyan-300" /> : `S${slot}`}
                  </div>
                )
              })}
            </div>
            <div className="font-mono-num flex items-center justify-between text-[10px] text-slate-400">
              <span>SportClub // Musculación</span>
              <span className="text-sky-300">Bonus +150 XP al 4/4</span>
            </div>
          </div>
        </div>

        {/* 3. Barra de Energía / Fuerza */}
        <div className="neu-inset flex flex-col justify-between rounded-xl p-4 lg:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-num flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
              <BatteryCharging className="h-3.5 w-3.5" />
              ENERGÍA / FUERZA
            </span>
            <span className="font-mono-num rounded bg-sky-400/15 px-2 py-0.5 text-[10px] font-bold text-sky-300">
              {energyPct >= 90 ? 'OVERDRIVE' : energyPct >= 70 ? 'POTENCIA ALTA' : 'ACTIVO'}
            </span>
          </div>

          <div className="my-3 flex items-baseline justify-between">
            <div className="font-mono-num text-3xl font-bold text-sky-300 drop-shadow-[0_0_14px_rgba(56,189,248,0.35)]">
              {energyPct}%
            </div>
            <span className="font-mono-num flex items-center gap-1 text-[11px] text-slate-400">
              <Zap className="h-3.5 w-3.5 text-cyan-300" />
              +50 XP por check-in
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="relative h-4 w-full overflow-hidden rounded-lg bg-[#090c12] p-0.5 ring-1 ring-sky-400/20">
              <div
                className="pointer-events-none absolute inset-0 z-10 opacity-30"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(90deg, transparent, transparent 10%, rgba(9,12,18,0.9) 10%, rgba(9,12,18,0.9) calc(10% + 1px))',
                }}
              />
              <div
                className="h-full rounded-[6px] bg-gradient-to-r from-blue-600 via-sky-400 to-cyan-300 transition-all duration-500"
                style={{
                  width: `${Math.max(4, energyPct)}%`,
                  boxShadow: '0 0 18px rgba(56, 189, 248, 0.55)',
                }}
              />
            </div>
            <p className="font-mono-num text-[10px] text-slate-400">
              Cada entrenamiento sube <strong className="text-sky-300">+10% Fuerza</strong> y{' '}
              <strong className="text-[#00ff9d]">XP global</strong> en Supabase.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
