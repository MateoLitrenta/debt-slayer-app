'use client'

import { useState } from 'react'
import {
  Activity,
  BatteryCharging,
  Check,
  Dumbbell,
  Pencil,
  Plus,
  RotateCcw,
  Scale,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { WEEKLY_WORKOUT_GOAL } from '@/lib/rpgLogic'
import type { CustomHabitRow, PhysicalStatsRow } from '@/types/database'

interface PhysicalStatusPanelProps {
  physical: PhysicalStatsRow
  energyPct: number | null
  customHabits: CustomHabitRow[]
  onSaveCustomHabit: (payload: {
    id?: string
    name: string
    counts_as_workout: boolean
    xp_reward: number
  }) => void
  onDeleteCustomHabit: (id: string) => void
  onTriggerCustomHabit: (habit: CustomHabitRow) => void
  onResetWeek: () => void
  onUpdateWeight: (currentKg: number, targetKg: number) => void
}

/**
 * Bloque secundario ubicado al final del dashboard (prioridad visual reducida respecto a finanzas).
 * Sin hábitos ni valores físicos precargados: el usuario define sus propios datos y hábitos.
 */
export default function PhysicalStatusPanel({
  physical,
  energyPct,
  customHabits,
  onSaveCustomHabit,
  onDeleteCustomHabit,
  onTriggerCustomHabit,
  onResetWeek,
  onUpdateWeight,
}: PhysicalStatusPanelProps) {
  const hasWeight =
    physical.weight_kg !== null &&
    physical.target_weight_kg !== null &&
    Number(physical.weight_kg) > 0 &&
    Number(physical.target_weight_kg) > 0
  const hasSessions = physical.sportclub_sessions_week !== null
  const hasEnergy = energyPct !== null

  const [editingWeight, setEditingWeight] = useState(false)
  const [draftCurrent, setDraftCurrent] = useState(
    physical.weight_kg !== null ? String(physical.weight_kg) : '',
  )
  const [draftTarget, setDraftTarget] = useState(
    physical.target_weight_kg !== null ? String(physical.target_weight_kg) : '',
  )

  const [habitFormOpen, setHabitFormOpen] = useState(false)
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null)
  const [habitName, setHabitName] = useState('')
  const [habitWorkout, setHabitWorkout] = useState(true)
  const [habitXp, setHabitXp] = useState('50')

  const currentKg = hasWeight ? Number(physical.weight_kg) : 0
  const targetKg = hasWeight ? Number(physical.target_weight_kg) : 0
  const weightDiff = hasWeight ? Number((currentKg - targetKg).toFixed(1)) : 0
  const weightReached = hasWeight && currentKg <= targetKg
  const weightProgressPct = hasWeight
    ? weightReached
      ? 100
      : Math.max(0, Math.min(99, Math.round((targetKg / Math.max(0.1, currentKg)) * 100)))
    : 0

  const sessionsCount = hasSessions ? Math.max(0, Number(physical.sportclub_sessions_week) || 0) : 0
  const weeklyGoalReached = hasSessions && sessionsCount >= WEEKLY_WORKOUT_GOAL
  const sessionSlots = Array.from({ length: WEEKLY_WORKOUT_GOAL }, (_, idx) => idx + 1)

  const handleOpenEditWeight = () => {
    setDraftCurrent(physical.weight_kg !== null ? String(physical.weight_kg) : '')
    setDraftTarget(physical.target_weight_kg !== null ? String(physical.target_weight_kg) : '')
    setEditingWeight(true)
  }

  const handleSaveWeight = (e: React.FormEvent) => {
    e.preventDefault()
    const nextCurrent = Number(draftCurrent)
    const nextTarget = Number(draftTarget)
    if (
      Number.isFinite(nextCurrent) &&
      Number.isFinite(nextTarget) &&
      nextCurrent > 0 &&
      nextTarget > 0
    ) {
      onUpdateWeight(nextCurrent, nextTarget)
      setEditingWeight(false)
    }
  }

  const openNewHabitForm = () => {
    setEditingHabitId(null)
    setHabitName('')
    setHabitWorkout(true)
    setHabitXp('50')
    setHabitFormOpen(true)
  }

  const openEditHabitForm = (habit: CustomHabitRow) => {
    setEditingHabitId(habit.id)
    setHabitName(habit.name)
    setHabitWorkout(habit.counts_as_workout)
    setHabitXp(String(habit.xp_reward))
    setHabitFormOpen(true)
  }

  const handleSubmitHabit = (e: React.FormEvent) => {
    e.preventDefault()
    const xpNum = Math.max(10, Math.min(200, Number(habitXp.replace(/[^\d]/g, '')) || 50))
    if (!habitName.trim()) return
    onSaveCustomHabit({
      id: editingHabitId ?? undefined,
      name: habitName.trim(),
      counts_as_workout: habitWorkout,
      xp_reward: xpNum,
    })
    setHabitFormOpen(false)
    setEditingHabitId(null)
  }

  return (
    <section className="neu-panel relative overflow-hidden rounded-2xl border-sky-500/15 p-4 opacity-95 sm:p-5">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-blue-500/60 via-sky-400/60 to-transparent" />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-400/30 bg-sky-400/10 text-sky-300">
            <Dumbbell className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base font-bold tracking-tight text-slate-100">
                Estado físico y hábitos
              </h2>
              <span className="font-mono-num rounded border border-sky-400/25 bg-sky-400/10 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                Complemento personal
              </span>
            </div>
            <p className="font-mono-num text-[11px] text-slate-400">
              Seguimiento físico y hábitos propios · Suman experiencia sin alterar tus saldos
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openNewHabitForm}
          className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-400/10 px-2.5 py-1.5 text-[11px] font-semibold text-sky-300 transition hover:border-sky-300 hover:bg-sky-400/20"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Nuevo hábito</span>
        </button>
      </div>

      {/* Resumen compacto de 3 métricas */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Peso */}
        <div className="neu-inset rounded-xl p-3.5 lg:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-num flex items-center gap-1.5 text-[11px] font-semibold text-sky-300">
              <Scale className="h-3.5 w-3.5" />
              Peso corporal
            </span>
            {!editingWeight && (
              <button
                type="button"
                onClick={handleOpenEditWeight}
                className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[10px] text-slate-400 transition hover:border-sky-400/40 hover:text-sky-300"
              >
                <Pencil className="h-2.5 w-2.5" />
                {hasWeight ? 'Editar' : 'Registrar'}
              </button>
            )}
          </div>

          {editingWeight ? (
            <form onSubmit={handleSaveWeight} className="mt-2.5 space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-mono-num mb-1 block text-[10px] text-slate-400">
                    Actual (kg)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="20"
                    placeholder="kg"
                    value={draftCurrent}
                    onChange={(e) => setDraftCurrent(e.target.value)}
                    className="font-mono-num w-full rounded-lg border border-sky-400/50 bg-[#0b0e14] px-2.5 py-1 text-sm font-bold text-white placeholder:text-slate-600 outline-none"
                  />
                </div>
                <div>
                  <label className="font-mono-num mb-1 block text-[10px] text-slate-400">
                    Objetivo (kg)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="20"
                    placeholder="kg"
                    value={draftTarget}
                    onChange={(e) => setDraftTarget(e.target.value)}
                    className="font-mono-num w-full rounded-lg border border-white/15 bg-[#0b0e14] px-2.5 py-1 text-sm font-bold text-white placeholder:text-slate-600 outline-none"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingWeight(false)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-white/5 px-2 py-1 text-xs text-slate-400 hover:text-white"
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
          ) : hasWeight ? (
            <div className="mt-2.5 space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="font-mono-num text-2xl font-bold text-white">
                  {currentKg.toFixed(1)} <span className="text-xs text-sky-300">kg</span>
                </span>
                <span className="font-mono-num text-xs text-slate-400">
                  Meta: <strong className="text-sky-300">{targetKg.toFixed(1)} kg</strong>
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#090c12]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-600 via-sky-400 to-cyan-300 transition-all duration-500"
                  style={{ width: `${weightProgressPct}%` }}
                />
              </div>
              <div className="flex justify-between font-mono-num text-[10px] text-slate-400">
                <span>Relación meta: {weightProgressPct}%</span>
                <span>
                  {weightDiff > 0 ? `Faltan ${weightDiff.toFixed(1)} kg` : 'Objetivo cumplido'}
                </span>
              </div>
            </div>
          ) : (
            <div className="mt-2.5 space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="font-mono-num text-lg font-bold text-slate-400">
                  Sin registrar
                </span>
                <span className="font-mono-num text-[11px] text-slate-500">
                  Meta: Sin registrar
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#090c12]" />
              <p className="font-mono-num text-[10px] text-slate-500">
                Cargá tu peso actual y objetivo cuando quieras empezar a medirlo.
              </p>
            </div>
          )}
        </div>

        {/* Sesiones semanales */}
        <div className="neu-inset rounded-xl p-3.5 lg:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-num flex items-center gap-1.5 text-[11px] font-semibold text-sky-300">
              <Activity className="h-3.5 w-3.5" />
              Entrenamientos semanales
            </span>
            {hasSessions && (
              <button
                type="button"
                onClick={onResetWeek}
                title="Reiniciar contador semanal"
                className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[10px] text-slate-400 transition hover:border-sky-400/40 hover:text-sky-300"
              >
                <RotateCcw className="h-2.5 w-2.5" />
                Nueva sem.
              </button>
            )}
          </div>

          <div className="mt-2.5 flex items-baseline justify-between">
            {hasSessions ? (
              <div className="font-mono-num flex items-baseline gap-1">
                <span className="text-2xl font-bold text-white">{sessionsCount}</span>
                <span className="text-sm text-slate-500">/ {WEEKLY_WORKOUT_GOAL}</span>
                <span className="ml-1 text-xs text-slate-400">sesiones</span>
              </div>
            ) : (
              <span className="font-mono-num text-lg font-bold text-slate-400">
                Sin registrar
              </span>
            )}
            <span
              className={`font-mono-num text-[10px] font-semibold ${
                hasSessions ? 'text-sky-300' : 'text-slate-500'
              }`}
            >
              {!hasSessions ? 'Pendiente' : weeklyGoalReached ? 'Meta semanal OK' : 'En curso'}
            </span>
          </div>

          <div className="mt-2.5 grid grid-cols-4 gap-1.5">
            {sessionSlots.map((slot) => {
              const done = hasSessions && sessionsCount >= slot
              return (
                <div
                  key={slot}
                  className={`flex h-7 items-center justify-center rounded-md border font-mono-num text-[11px] font-bold ${
                    done
                      ? 'border-sky-400/55 bg-sky-400/18 text-sky-200'
                      : 'border-white/[0.07] bg-[#0b0e14] text-slate-600'
                  }`}
                >
                  {done ? <Check className="h-3.5 w-3.5 text-cyan-300" /> : `S${slot}`}
                </div>
              )
            })}
          </div>
        </div>

        {/* Energía */}
        <div className="neu-inset rounded-xl p-3.5 lg:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-num flex items-center gap-1.5 text-[11px] font-semibold text-sky-300">
              <BatteryCharging className="h-3.5 w-3.5" />
              Energía y constancia
            </span>
            <span
              className={`font-mono-num text-xs font-bold ${
                hasEnergy ? 'text-sky-300' : 'text-slate-500'
              }`}
            >
              {hasEnergy ? `${energyPct}%` : 'Sin registrar'}
            </span>
          </div>

          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#090c12] ring-1 ring-sky-400/15">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-600 via-sky-400 to-cyan-300 transition-all duration-500"
              style={{ width: `${hasEnergy ? Math.max(4, energyPct) : 0}%` }}
            />
          </div>
          <p className="mt-2.5 text-[11px] leading-snug text-slate-400">
            {hasEnergy
              ? 'Tus hábitos registrados suman experiencia sin alterar tus saldos.'
              : 'Todavía no registraste hábitos ni entrenamientos. Creá tus propios hábitos cuando quieras.'}
          </p>
        </div>
      </div>

      {/* Formulario inline para crear/editar hábito personalizado */}
      {habitFormOpen && (
        <form
          onSubmit={handleSubmitHabit}
          className="neu-inset mt-4 space-y-3 rounded-xl border border-sky-400/25 p-3.5"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-sky-300">
              {editingHabitId ? 'Editar hábito' : 'Nuevo hábito personalizado'}
            </span>
            <button
              type="button"
              onClick={() => setHabitFormOpen(false)}
              aria-label="Cerrar formulario de hábito"
              className="cursor-pointer rounded p-1 text-slate-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <input
              type="text"
              value={habitName}
              onChange={(e) => setHabitName(e.target.value)}
              placeholder="Nombre del hábito (ej: Entrenamiento, caminata, lectura)"
              aria-label="Nombre del hábito"
              className="rounded-lg border border-white/10 bg-[#0b0e14] px-3 py-2 text-xs text-white placeholder:text-slate-600 outline-none focus:border-sky-400/60 sm:col-span-2"
            />
            <div className="relative">
              <span className="font-mono-num pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">
                XP
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={habitXp}
                onChange={(e) => setHabitXp(e.target.value.replace(/[^\d]/g, '').slice(0, 3))}
                aria-label="Experiencia del hábito"
                className="font-mono-num w-full rounded-lg border border-white/10 bg-[#0b0e14] py-2 pl-9 pr-3 text-right text-xs font-bold text-[#00ff9d] outline-none focus:border-sky-400/60"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={habitWorkout}
                onChange={(e) => setHabitWorkout(e.target.checked)}
                className="accent-sky-400"
              />
              <span>Cuenta como entrenamiento semanal</span>
            </label>
            <button
              type="submit"
              disabled={!habitName.trim()}
              className="font-mono-num inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-sky-400/50 bg-sky-400/20 px-3 py-1.5 text-xs font-bold text-sky-200 transition hover:bg-sky-400/30 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Guardar hábito</span>
            </button>
          </div>
        </form>
      )}

      {/* Lista de hábitos personalizados (vacía al inicio) */}
      <div className="mt-4">
        {customHabits.length === 0 ? (
          <div className="neu-inset rounded-xl px-4 py-4 text-center font-mono-num text-[11px] text-slate-400">
            Sin hábitos registrados · Tocá «+ Nuevo hábito» para definir tus propias rutinas o
            entrenamientos.
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {customHabits.map((habit) => (
              <div
                key={habit.id}
                className="inline-flex items-center gap-2 rounded-xl border border-sky-400/25 bg-[#0e1520] px-3 py-2 text-xs text-slate-100"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                <span className="font-medium">{habit.name}</span>
                <span className="font-mono-num rounded bg-[#00ff9d]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#00ff9d]">
                  +{habit.xp_reward} exp.
                </span>
                <button
                  type="button"
                  onClick={() => openEditHabitForm(habit)}
                  title="Editar hábito"
                  aria-label={`Editar hábito ${habit.name}`}
                  className="cursor-pointer rounded p-0.5 text-slate-400 hover:text-white"
                >
                  <Pencil className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteCustomHabit(habit.id)}
                  title="Eliminar hábito"
                  aria-label={`Eliminar hábito ${habit.name}`}
                  className="cursor-pointer rounded p-0.5 text-slate-400 hover:text-[#ff4d6d]"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onTriggerCustomHabit(habit)}
                  className="font-mono-num ml-1 cursor-pointer rounded-md border border-sky-400/45 bg-sky-400/15 px-2 py-0.5 text-[10px] font-bold text-sky-200 transition hover:bg-sky-400/25 hover:text-white"
                >
                  Registrar
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
