'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  AlertTriangle,
  Dumbbell,
  ShieldCheck,
  Skull,
  Sparkles,
  Swords,
  Trophy,
} from 'lucide-react'
import AssetsPanel from '@/components/AssetsPanel'
import AttackModal from '@/components/AttackModal'
import AuthModal from '@/components/AuthModal'
import BattleLog from '@/components/BattleLog'
import BossCard from '@/components/BossCard'
import CashFlowDeck from '@/components/CashFlowDeck'
import HeroSection from '@/components/HeroSection'
import PhysicalStatusPanel from '@/components/PhysicalStatusPanel'
import ProgressionChart from '@/components/ProgressionChart'
import QuickEventModal, { type QuickModalMode } from '@/components/QuickEventModal'
import TopBar from '@/components/TopBar'
import {
  deleteAssetRow,
  fetchSupabaseDashboard,
  insertAssetRow,
  insertDebtRow,
  insertTransactionRow,
  syncProfileProgress,
  updateAssetRow,
  updateDebtRow,
  updatePhysicalStatsRow,
} from '@/lib/lifeRpgService'
import {
  WEEKLY_WORKOUT_GOAL,
  applyXpProgression,
  calculateAttackXp,
  computeLifeMetrics,
  createInitialDemoSnapshot,
  formatUsd,
  getDebtRemaining,
  type AntExpensePreset,
  type HabitPreset,
  type IncomePreset,
} from '@/lib/rpgLogic'
import type { DashboardSnapshot, DebtRow, TransactionRow, TransactionType } from '@/types/database'
import { getSupabaseClient, isSupabaseConfigured } from '@/utils/supabase/client'

interface ToastState {
  id: number
  tone: 'victory' | 'level' | 'physical' | 'expense' | 'attack' | 'income'
  title: string
  subtitle: string
}

export default function LifeRpgDashboard() {
  const [data, setData] = useState<DashboardSnapshot>(() => createInitialDemoSnapshot())
  const [characterHp, setCharacterHp] = useState(86)
  const [energyPct, setEnergyPct] = useState(74)
  const [syncMode, setSyncMode] = useState<'supabase' | 'demo'>('demo')
  const [syncing, setSyncing] = useState(false)
  const [authUserId, setAuthUserId] = useState<string | null>(null)
  const [userEmail, setUserEmail] = useState<string | null>(null)
  const [authModalOpen, setAuthModalOpen] = useState(false)

  const [selectedDebt, setSelectedDebt] = useState<DebtRow | null>(null)
  const [quickModal, setQuickModal] = useState<{
    mode: QuickModalMode
    targetDebt: DebtRow | null
  }>({ mode: null, targetDebt: null })

  const [hitEffect, setHitEffect] = useState<{
    id: number
    debtId: string
    damage: number
    isCrit?: boolean
    kind: 'hit' | 'regen'
  } | null>(null)

  const [avatarFx, setAvatarFx] = useState<{
    id: number
    kind: 'damage' | 'xp'
    label: string
    detail?: string
  } | null>(null)

  const [toast, setToast] = useState<ToastState | null>(null)

  const supabaseEnabled = isSupabaseConfigured()

  const showToast = useCallback((next: Omit<ToastState, 'id'>) => {
    const id = Date.now()
    setToast({ id, ...next })
    setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr))
    }, 4200)
  }, [])

  const triggerAvatarFx = useCallback(
    (kind: 'damage' | 'xp', label: string, detail?: string) => {
      const id = Date.now()
      setAvatarFx({ id, kind, label, detail })
      setTimeout(() => {
        setAvatarFx((curr) => (curr?.id === id ? null : curr))
      }, 2600)
    },
    [],
  )

  const loadFromSupabase = useCallback(async () => {
    const client = getSupabaseClient()
    if (!client) return
    setSyncing(true)
    try {
      const {
        data: { user },
      } = await client.auth.getUser()

      if (!user) {
        setAuthUserId(null)
        setUserEmail(null)
        setSyncMode('demo')
        return
      }

      setAuthUserId(user.id)
      setUserEmail(user.email ?? null)
      const snapshot = await fetchSupabaseDashboard(user.id)
      setData(snapshot)
      setEnergyPct(Math.min(100, 50 + snapshot.physical.sportclub_sessions_week * 10))
      setSyncMode('supabase')
    } catch (err) {
      console.error('Supabase fetch fallback -> demo mode:', err)
      setSyncMode('demo')
    } finally {
      setSyncing(false)
    }
  }, [])

  useEffect(() => {
    if (!supabaseEnabled) return
    loadFromSupabase()
    const client = getSupabaseClient()
    if (!client) return
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange(() => {
      loadFromSupabase()
    })
    return () => subscription.unsubscribe()
  }, [supabaseEnabled, loadFromSupabase])

  const metrics = computeLifeMetrics(data.assets, data.debts, data.transactions)
  const activeBosses = data.debts.filter((d) => getDebtRemaining(d) > 0 && d.is_active)
  const defeatedBosses = data.debts.filter((d) => getDebtRemaining(d) <= 0 || !d.is_active)
  const orderedBosses = [...activeBosses, ...defeatedBosses]

  const appendLocalTx = (
    type: TransactionType,
    amount: number,
    description: string,
  ): TransactionRow => ({
    id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    user_id: authUserId ?? data.profile.id,
    type,
    amount,
    description,
    created_at: new Date().toISOString(),
  })

  // 1. INGRESOS MENSUALES (St. Brendan's, MSL Factory, Taykay, Zéilo)
  const handleTriggerIncomePreset = async (preset: IncomePreset, customAmount?: number) => {
    const amountUsd = Math.max(1, Math.round(customAmount ?? preset.defaultAmountUsd))
    const txType: TransactionType =
      preset.category === 'fixed' ? 'income_fixed' : 'income_variable'
    const xpGain = preset.xpReward
    const { level: nextLevel, xp: nextXp, leveledUp } = applyXpProgression(
      data.profile.current_level,
      data.profile.current_xp,
      xpGain,
    )

    const txDesc = `+${formatUsd(amountUsd)} Cash Flow · ${preset.label} (${preset.subtitle}) +${xpGain} XP`
    const newTx = appendLocalTx(txType, amountUsd, txDesc)
    const nextTransactions = [newTx, ...data.transactions].slice(0, 80)
    const nextMetrics = computeLifeMetrics(data.assets, data.debts, nextTransactions)

    setCharacterHp((hp) => Math.min(100, hp + 4))
    setData((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        current_level: nextLevel,
        current_xp: nextXp,
        net_worth: nextMetrics.netWorth,
      },
      transactions: nextTransactions,
      progression: [
        ...prev.progression,
        {
          label: preset.category === 'fixed' ? 'Sueldo' : preset.label.split(' ')[0],
          deudaTotal: nextMetrics.grossNegative,
          activosTotales: nextMetrics.grossPositive,
          netWorth: nextMetrics.netWorth,
        },
      ],
    }))

    triggerAvatarFx('xp', `+${xpGain} XP (${preset.label})`, `+${formatUsd(amountUsd)} al Net Worth`)
    showToast({
      tone: leveledUp ? 'level' : 'income',
      title: leveledUp
        ? `¡LEVEL UP! NIVEL ${nextLevel} (${preset.label})`
        : `Ingreso registrado: +${formatUsd(amountUsd)}`,
      subtitle: `${preset.label} · +${xpGain} XP · Net Worth actualizado`,
    })

    if (syncMode === 'supabase' && authUserId) {
      setSyncing(true)
      try {
        await Promise.all([
          insertTransactionRow(authUserId, {
            type: txType,
            amount: amountUsd,
            description: txDesc,
          }),
          syncProfileProgress(authUserId, {
            current_level: nextLevel,
            current_xp: nextXp,
            net_worth: nextMetrics.netWorth,
          }),
        ])
      } catch (err) {
        console.error('Supabase sync error on income preset:', err)
      } finally {
        setSyncing(false)
      }
    }
  }

  // 2. GASTOS HORMIGA (Burger Couple, Sushi Crunch, Mi Gusto, Fernet Rappi) -> Daño al HP + Glitch Rojo
  const handleTriggerAntExpense = async (preset: AntExpensePreset) => {
    const txDesc = `-${formatUsd(preset.amountUsd)} Daño HP (-${preset.hpDamage} HP) · ${preset.label} (${preset.detail})`
    const newTx = appendLocalTx('ant_expense', preset.amountUsd, txDesc)
    const nextTransactions = [newTx, ...data.transactions].slice(0, 80)
    const nextMetrics = computeLifeMetrics(data.assets, data.debts, nextTransactions)

    setCharacterHp((hp) => Math.max(5, hp - preset.hpDamage))
    setData((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        net_worth: nextMetrics.netWorth,
      },
      transactions: nextTransactions,
      progression: [
        ...prev.progression,
        {
          label: '-Gasto',
          deudaTotal: nextMetrics.grossNegative,
          activosTotales: nextMetrics.grossPositive,
          netWorth: nextMetrics.netWorth,
        },
      ],
    }))

    triggerAvatarFx('damage', `-${formatUsd(preset.amountUsd)} / -${preset.hpDamage} HP`, preset.label)
    showToast({
      tone: 'expense',
      title: `¡Daño recibido! -${formatUsd(preset.amountUsd)} (-${preset.hpDamage} HP)`,
      subtitle: `${preset.label} · ${preset.detail}`,
    })

    if (syncMode === 'supabase' && authUserId) {
      setSyncing(true)
      try {
        await Promise.all([
          insertTransactionRow(authUserId, {
            type: 'ant_expense',
            amount: preset.amountUsd,
            description: txDesc,
          }),
          syncProfileProgress(authUserId, {
            current_level: data.profile.current_level,
            current_xp: data.profile.current_xp,
            net_worth: nextMetrics.netWorth,
          }),
        ])
      } catch (err) {
        console.error('Supabase sync error on ant expense:', err)
      } finally {
        setSyncing(false)
      }
    }
  }

  // 3. MOTOR DE HÁBITOS (+XP: SportClub, Alto Nono, Club Champagnat, Running, Cocina en casa)
  const handleTriggerHabit = async (habit: HabitPreset) => {
    const nextSessions = habit.countsAsSportClub
      ? data.physical.sportclub_sessions_week + 1
      : data.physical.sportclub_sessions_week
    const hitWeeklyGoal = habit.countsAsSportClub && nextSessions === WEEKLY_WORKOUT_GOAL
    const totalXp = habit.xpReward + (hitWeeklyGoal ? 150 : 0)

    const { level: nextLevel, xp: nextXp, leveledUp } = applyXpProgression(
      data.profile.current_level,
      data.profile.current_xp,
      totalXp,
    )
    const nextEnergy = Math.min(100, energyPct + habit.energyBoost)
    const txType: TransactionType = habit.countsAsSportClub ? 'workout_checkin' : 'habit_xp'
    const txDesc = hitWeeklyGoal
      ? `+${totalXp} XP · ${habit.label} (${nextSessions}/${WEEKLY_WORKOUT_GOAL} ¡OBJETIVO SEMANAL!)`
      : `+${totalXp} XP · ${habit.label} (+${habit.hpHeal} HP)`

    const newTx = appendLocalTx(txType, totalXp, txDesc)

    setEnergyPct(nextEnergy)
    setCharacterHp((hp) => Math.min(100, hp + habit.hpHeal))
    setData((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        current_level: nextLevel,
        current_xp: nextXp,
      },
      physical: {
        ...prev.physical,
        sportclub_sessions_week: nextSessions,
      },
      transactions: [newTx, ...prev.transactions].slice(0, 80),
    }))

    triggerAvatarFx('xp', `+${totalXp} XP · ${habit.shortLabel}`, `+${habit.hpHeal} HP · Fuerza ${nextEnergy}%`)
    showToast({
      tone: leveledUp ? 'level' : 'physical',
      title: leveledUp
        ? `¡LEVEL UP! NIVEL ${nextLevel}`
        : `${habit.shortLabel} (+${totalXp} XP)`,
      subtitle: `+${habit.hpHeal} HP recuperados · Energía al ${nextEnergy}%`,
    })

    if (syncMode === 'supabase' && authUserId) {
      setSyncing(true)
      try {
        const ops: Array<Promise<unknown>> = [
          insertTransactionRow(authUserId, {
            type: txType,
            amount: totalXp,
            description: txDesc,
          }),
          syncProfileProgress(authUserId, {
            current_level: nextLevel,
            current_xp: nextXp,
            net_worth: metrics.netWorth,
          }),
        ]
        if (habit.countsAsSportClub) {
          ops.push(updatePhysicalStatsRow(data.physical.id, { sportclub_sessions_week: nextSessions }))
        }
        await Promise.all(ops)
      } catch (err) {
        console.error('Supabase sync error on habit:', err)
      } finally {
        setSyncing(false)
      }
    }
  }

  // 4. ATTACK DEBT (Registrar Pago)
  const handleConfirmAttack = async ({
    debtId,
    amount,
    note,
  }: {
    debtId: string
    amount: number
    note: string
  }) => {
    const target = data.debts.find((d) => d.id === debtId)
    if (!target) return

    const remaining = getDebtRemaining(target)
    const effectiveDamage = Math.min(Math.max(1, Math.round(amount)), remaining)
    const nextPaid = Number(target.paid_amount) + effectiveDamage
    const bossSlain = nextPaid >= Number(target.total_amount)
    const isCrit = effectiveDamage >= Number(target.total_amount) * 0.25 || bossSlain
    const xpGain = calculateAttackXp(effectiveDamage) + (bossSlain ? 250 : 0)

    const { level: nextLevel, xp: nextXp, leveledUp } = applyXpProgression(
      data.profile.current_level,
      data.profile.current_xp,
      xpGain,
    )

    const updatedDebts = data.debts.map((d) =>
      d.id === debtId ? { ...d, paid_amount: nextPaid, is_active: !bossSlain } : d,
    )
    const noteSuffix = note.trim() ? ` [${note.trim()}]` : ''
    const txDescription = `-${formatUsd(effectiveDamage)} HP a ${target.name} (+${xpGain} XP)${noteSuffix}`
    const localTx = appendLocalTx('debt_attack', effectiveDamage, txDescription)
    const nextTransactions = [localTx, ...data.transactions].slice(0, 80)
    const nextMetrics = computeLifeMetrics(data.assets, updatedDebts, nextTransactions)

    setCharacterHp((hp) => Math.min(100, hp + 5))
    setData((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        current_level: nextLevel,
        current_xp: nextXp,
        net_worth: nextMetrics.netWorth,
      },
      debts: updatedDebts,
      transactions: nextTransactions,
      progression: [
        ...prev.progression,
        {
          label: 'ATK',
          deudaTotal: nextMetrics.grossNegative,
          activosTotales: nextMetrics.grossPositive,
          netWorth: nextMetrics.netWorth,
        },
      ],
    }))

    setSelectedDebt(null)
    setHitEffect({ id: Date.now(), debtId, damage: effectiveDamage, isCrit, kind: 'hit' })
    setTimeout(() => setHitEffect(null), 1200)
    triggerAvatarFx('xp', `+${xpGain} XP · Golpe a ${target.name}`, `-${formatUsd(effectiveDamage)} deuda`)

    showToast({
      tone: bossSlain ? 'victory' : leveledUp ? 'level' : 'attack',
      title: bossSlain
        ? `¡JEFE DERROTADO! ${target.name}`
        : leveledUp
          ? `¡LEVEL UP! NIVEL ${nextLevel}`
          : `Golpe ejecutado: -${formatUsd(effectiveDamage)} HP`,
      subtitle: `${target.name} · +${xpGain} XP`,
    })

    if (syncMode === 'supabase' && authUserId) {
      setSyncing(true)
      try {
        await Promise.all([
          updateDebtRow(debtId, { paid_amount: nextPaid, is_active: !bossSlain }),
          syncProfileProgress(authUserId, {
            current_level: nextLevel,
            current_xp: nextXp,
            net_worth: nextMetrics.netWorth,
          }),
          insertTransactionRow(authUserId, {
            type: 'debt_attack',
            amount: effectiveDamage,
            description: txDescription,
          }),
        ])
      } catch (err) {
        console.error('Supabase sync error on attack:', err)
      } finally {
        setSyncing(false)
      }
    }
  }

  // 5. QUICK MODAL ACTIONS
  const handleQuickSubmit = async (
    mode: Exclude<QuickModalMode, null>,
    payload: { debtId?: string; amount: number; label: string; category: string },
  ) => {
    setQuickModal({ mode: null, targetDebt: null })

    if (mode === 'asset') {
      const xpGain = Math.min(200, Math.max(30, Math.round(payload.amount * 0.1)))
      const { level: nextLevel, xp: nextXp } = applyXpProgression(
        data.profile.current_level,
        data.profile.current_xp,
        xpGain,
      )
      const tempAsset = {
        id: `asset-${Date.now()}`,
        user_id: authUserId ?? data.profile.id,
        name: payload.label.trim(),
        value_amount: payload.amount,
        asset_category: payload.category,
      }
      const updatedAssets = [tempAsset, ...data.assets]
      const txDesc = `+${formatUsd(payload.amount)} Loot adquirido: ${tempAsset.name} (+${xpGain} XP)`
      const nextTransactions = [appendLocalTx('asset_added', payload.amount, txDesc), ...data.transactions].slice(0, 80)
      const nextMetrics = computeLifeMetrics(updatedAssets, data.debts, nextTransactions)

      setData((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          current_level: nextLevel,
          current_xp: nextXp,
          net_worth: nextMetrics.netWorth,
        },
        assets: updatedAssets,
        transactions: nextTransactions,
        progression: [
          ...prev.progression,
          {
            label: '+Loot',
            deudaTotal: nextMetrics.grossNegative,
            activosTotales: nextMetrics.grossPositive,
            netWorth: nextMetrics.netWorth,
          },
        ],
      }))

      triggerAvatarFx('xp', `+${xpGain} XP · Nuevo Loot`, `${tempAsset.name} (${formatUsd(payload.amount)})`)
      showToast({
        tone: 'victory',
        title: `Loot agregado: ${tempAsset.name}`,
        subtitle: `+${formatUsd(payload.amount)} al Net Worth · +${xpGain} XP`,
      })

      if (syncMode === 'supabase' && authUserId) {
        setSyncing(true)
        try {
          const inserted = await insertAssetRow(authUserId, {
            name: tempAsset.name,
            value_amount: tempAsset.value_amount,
            asset_category: tempAsset.asset_category,
          })
          if (inserted) {
            setData((prev) => ({
              ...prev,
              assets: prev.assets.map((a) => (a.id === tempAsset.id ? inserted : a)),
            }))
          }
          await Promise.all([
            syncProfileProgress(authUserId, {
              current_level: nextLevel,
              current_xp: nextXp,
              net_worth: nextMetrics.netWorth,
            }),
            insertTransactionRow(authUserId, {
              type: 'asset_added',
              amount: payload.amount,
              description: txDesc,
            }),
          ])
        } catch (err) {
          console.error('Supabase sync error on add asset:', err)
        } finally {
          setSyncing(false)
        }
      }
      return
    }

    if (mode === 'boss') {
      const tempDebt: DebtRow = {
        id: `debt-${Date.now()}`,
        user_id: authUserId ?? data.profile.id,
        name: payload.label.trim(),
        total_amount: payload.amount,
        paid_amount: 0,
        is_active: true,
      }
      const updatedDebts = [tempDebt, ...data.debts]
      const txDesc = `NUEVO JEFE INVOCADO: ${tempDebt.name} (${formatUsd(payload.amount)} HP)`
      const nextTransactions = [appendLocalTx('debt_increase', payload.amount, txDesc), ...data.transactions].slice(0, 80)
      const nextMetrics = computeLifeMetrics(data.assets, updatedDebts, nextTransactions)

      setCharacterHp((hp) => Math.max(5, hp - 10))
      setData((prev) => ({
        ...prev,
        profile: { ...prev.profile, net_worth: nextMetrics.netWorth },
        debts: updatedDebts,
        transactions: nextTransactions,
        progression: [
          ...prev.progression,
          {
            label: '+Jefe',
            deudaTotal: nextMetrics.grossNegative,
            activosTotales: nextMetrics.grossPositive,
            netWorth: nextMetrics.netWorth,
          },
        ],
      }))

      triggerAvatarFx('damage', `-${formatUsd(payload.amount)}`, `Nuevo Jefe: ${tempDebt.name}`)
      showToast({
        tone: 'expense',
        title: `¡Nuevo Jefe! ${tempDebt.name}`,
        subtitle: `-${formatUsd(payload.amount)} al Net Worth`,
      })

      if (syncMode === 'supabase' && authUserId) {
        setSyncing(true)
        try {
          const inserted = await insertDebtRow(authUserId, {
            name: tempDebt.name,
            total_amount: tempDebt.total_amount,
          })
          if (inserted) {
            setData((prev) => ({
              ...prev,
              debts: prev.debts.map((d) => (d.id === tempDebt.id ? inserted : d)),
            }))
          }
          await Promise.all([
            syncProfileProgress(authUserId, {
              current_level: data.profile.current_level,
              current_xp: data.profile.current_xp,
              net_worth: nextMetrics.netWorth,
            }),
            insertTransactionRow(authUserId, {
              type: 'debt_increase',
              amount: payload.amount,
              description: txDesc,
            }),
          ])
        } catch (err) {
          console.error('Supabase sync error on add boss:', err)
        } finally {
          setSyncing(false)
        }
      }
      return
    }

    if (mode === 'boss-regen' && payload.debtId) {
      const target = data.debts.find((d) => d.id === payload.debtId)
      if (!target) return
      const nextTotal = Number(target.total_amount) + payload.amount
      const updatedDebts = data.debts.map((d) =>
        d.id === target.id ? { ...d, total_amount: nextTotal, is_active: true } : d,
      )
      const reason = payload.label.trim() || 'Nuevo consumo'
      const txDesc = `-${formatUsd(payload.amount)} Daño recibido (${reason} en ${target.name})`
      const nextTransactions = [appendLocalTx('debt_increase', payload.amount, txDesc), ...data.transactions].slice(0, 80)
      const nextMetrics = computeLifeMetrics(data.assets, updatedDebts, nextTransactions)

      setCharacterHp((hp) => Math.max(5, hp - 10))
      setData((prev) => ({
        ...prev,
        profile: { ...prev.profile, net_worth: nextMetrics.netWorth },
        debts: updatedDebts,
        transactions: nextTransactions,
        progression: [
          ...prev.progression,
          {
            label: '+HP',
            deudaTotal: nextMetrics.grossNegative,
            activosTotales: nextMetrics.grossPositive,
            netWorth: nextMetrics.netWorth,
          },
        ],
      }))

      setHitEffect({ id: Date.now(), debtId: target.id, damage: payload.amount, kind: 'regen' })
      setTimeout(() => setHitEffect(null), 1200)
      triggerAvatarFx('damage', `-${formatUsd(payload.amount)} / -10 HP`, `${target.name} (${reason})`)
      showToast({
        tone: 'expense',
        title: `¡Daño recibido! +${formatUsd(payload.amount)} HP`,
        subtitle: `${target.name} (${reason})`,
      })

      if (syncMode === 'supabase' && authUserId) {
        setSyncing(true)
        try {
          await Promise.all([
            updateDebtRow(target.id, { total_amount: nextTotal, is_active: true }),
            syncProfileProgress(authUserId, {
              current_level: data.profile.current_level,
              current_xp: data.profile.current_xp,
              net_worth: nextMetrics.netWorth,
            }),
            insertTransactionRow(authUserId, {
              type: 'debt_increase',
              amount: payload.amount,
              description: txDesc,
            }),
          ])
        } catch (err) {
          console.error('Supabase sync error on boss regen:', err)
        } finally {
          setSyncing(false)
        }
      }
      return
    }

    if (mode === 'income') {
      const xpGain = Math.max(25, Math.round(payload.amount * 0.2))
      const { level: nextLevel, xp: nextXp } = applyXpProgression(
        data.profile.current_level,
        data.profile.current_xp,
        xpGain,
      )
      const source = payload.label.trim() || 'Ingreso extra'
      const txDesc = `+${formatUsd(payload.amount)} Cash Flow · ${source} (+${xpGain} XP)`
      const nextTransactions = [appendLocalTx('extra_income', payload.amount, txDesc), ...data.transactions].slice(0, 80)
      const nextMetrics = computeLifeMetrics(data.assets, data.debts, nextTransactions)

      setData((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          current_level: nextLevel,
          current_xp: nextXp,
          net_worth: nextMetrics.netWorth,
        },
        transactions: nextTransactions,
        progression: [
          ...prev.progression,
          {
            label: '+Ing',
            deudaTotal: nextMetrics.grossNegative,
            activosTotales: nextMetrics.grossPositive,
            netWorth: nextMetrics.netWorth,
          },
        ],
      }))

      triggerAvatarFx('xp', `+${xpGain} XP (${source})`, `+${formatUsd(payload.amount)}`)
      showToast({
        tone: 'income',
        title: `Ingreso acreditado: +${formatUsd(payload.amount)}`,
        subtitle: `${source} · +${xpGain} XP`,
      })

      if (syncMode === 'supabase' && authUserId) {
        setSyncing(true)
        try {
          await Promise.all([
            insertTransactionRow(authUserId, {
              type: 'extra_income',
              amount: payload.amount,
              description: txDesc,
            }),
            syncProfileProgress(authUserId, {
              current_level: nextLevel,
              current_xp: nextXp,
              net_worth: nextMetrics.netWorth,
            }),
          ])
        } catch (err) {
          console.error('Supabase sync error on custom income:', err)
        } finally {
          setSyncing(false)
        }
      }
      return
    }

    if (mode === 'expense') {
      const reason = payload.label.trim() || 'Gasto hormiga'
      const hpDmg = Math.min(18, Math.max(5, Math.round(payload.amount / 3)))
      const txDesc = `-${formatUsd(payload.amount)} Daño HP (-${hpDmg} HP) · ${reason}`
      const nextTransactions = [appendLocalTx('ant_expense', payload.amount, txDesc), ...data.transactions].slice(0, 80)
      const nextMetrics = computeLifeMetrics(data.assets, data.debts, nextTransactions)

      setCharacterHp((hp) => Math.max(5, hp - hpDmg))
      setData((prev) => ({
        ...prev,
        profile: { ...prev.profile, net_worth: nextMetrics.netWorth },
        transactions: nextTransactions,
        progression: [
          ...prev.progression,
          {
            label: '-Gasto',
            deudaTotal: nextMetrics.grossNegative,
            activosTotales: nextMetrics.grossPositive,
            netWorth: nextMetrics.netWorth,
          },
        ],
      }))

      triggerAvatarFx('damage', `-${formatUsd(payload.amount)} / -${hpDmg} HP`, reason)
      showToast({
        tone: 'expense',
        title: `¡Daño recibido! -${formatUsd(payload.amount)} (-${hpDmg} HP)`,
        subtitle: reason,
      })

      if (syncMode === 'supabase' && authUserId) {
        setSyncing(true)
        try {
          await Promise.all([
            insertTransactionRow(authUserId, {
              type: 'ant_expense',
              amount: payload.amount,
              description: txDesc,
            }),
            syncProfileProgress(authUserId, {
              current_level: data.profile.current_level,
              current_xp: data.profile.current_xp,
              net_worth: nextMetrics.netWorth,
            }),
          ])
        } catch (err) {
          console.error('Supabase sync error on custom expense:', err)
        } finally {
          setSyncing(false)
        }
      }
    }
  }

  // 6. INLINE ASSET UPDATE / DELETE
  const handleUpdateAssetValue = async (assetId: string, newValue: number) => {
    const target = data.assets.find((a) => a.id === assetId)
    if (!target) return
    const updatedAssets = data.assets.map((a) =>
      a.id === assetId ? { ...a, value_amount: newValue } : a,
    )
    const txDesc = `Valuación actualizada: ${target.name} → ${formatUsd(newValue)}`
    const nextTransactions = [appendLocalTx('asset_updated', newValue, txDesc), ...data.transactions].slice(0, 80)
    const nextMetrics = computeLifeMetrics(updatedAssets, data.debts, nextTransactions)

    setData((prev) => ({
      ...prev,
      profile: { ...prev.profile, net_worth: nextMetrics.netWorth },
      assets: updatedAssets,
      transactions: nextTransactions,
      progression: [
        ...prev.progression,
        {
          label: 'Val.',
          deudaTotal: nextMetrics.grossNegative,
          activosTotales: nextMetrics.grossPositive,
          netWorth: nextMetrics.netWorth,
        },
      ],
    }))

    if (syncMode === 'supabase' && authUserId) {
      setSyncing(true)
      try {
        await Promise.all([
          updateAssetRow(assetId, newValue),
          syncProfileProgress(authUserId, {
            current_level: data.profile.current_level,
            current_xp: data.profile.current_xp,
            net_worth: nextMetrics.netWorth,
          }),
          insertTransactionRow(authUserId, {
            type: 'asset_updated',
            amount: newValue,
            description: txDesc,
          }),
        ])
      } catch (err) {
        console.error('Supabase update asset error:', err)
      } finally {
        setSyncing(false)
      }
    }
  }

  const handleDeleteAsset = async (assetId: string) => {
    const target = data.assets.find((a) => a.id === assetId)
    if (!target) return
    const updatedAssets = data.assets.filter((a) => a.id !== assetId)
    const txDesc = `Loot removido: ${target.name} (-${formatUsd(target.value_amount)})`
    const nextTransactions = [appendLocalTx('asset_removed', target.value_amount, txDesc), ...data.transactions].slice(0, 80)
    const nextMetrics = computeLifeMetrics(updatedAssets, data.debts, nextTransactions)

    setData((prev) => ({
      ...prev,
      profile: { ...prev.profile, net_worth: nextMetrics.netWorth },
      assets: updatedAssets,
      transactions: nextTransactions,
      progression: [
        ...prev.progression,
        {
          label: '-Loot',
          deudaTotal: nextMetrics.grossNegative,
          activosTotales: nextMetrics.grossPositive,
          netWorth: nextMetrics.netWorth,
        },
      ],
    }))

    if (syncMode === 'supabase' && authUserId) {
      setSyncing(true)
      try {
        await Promise.all([
          deleteAssetRow(assetId),
          syncProfileProgress(authUserId, {
            current_level: data.profile.current_level,
            current_xp: data.profile.current_xp,
            net_worth: nextMetrics.netWorth,
          }),
          insertTransactionRow(authUserId, {
            type: 'asset_removed',
            amount: target.value_amount,
            description: txDesc,
          }),
        ])
      } catch (err) {
        console.error('Supabase delete asset error:', err)
      } finally {
        setSyncing(false)
      }
    }
  }

  const handleResetWeek = async () => {
    setEnergyPct((prev) => Math.max(50, prev - 15))
    const txDesc = `Nueva semana SportClub iniciada (0/${WEEKLY_WORKOUT_GOAL} sesiones)`
    setData((prev) => ({
      ...prev,
      physical: { ...prev.physical, sportclub_sessions_week: 0 },
      transactions: [appendLocalTx('workout_checkin', 0, txDesc), ...prev.transactions],
    }))

    if (syncMode === 'supabase' && authUserId) {
      try {
        await updatePhysicalStatsRow(data.physical.id, { sportclub_sessions_week: 0 })
      } catch (err) {
        console.error('Supabase reset week error:', err)
      }
    }
  }

  const handleUpdateWeight = async (currentKg: number, targetKg: number) => {
    const txDesc = `Peso actualizado: ${currentKg.toFixed(1)} kg (Objetivo: ${targetKg.toFixed(1)} kg)`
    setData((prev) => ({
      ...prev,
      physical: { ...prev.physical, weight_kg: currentKg, target_weight_kg: targetKg },
      transactions: [appendLocalTx('weight_update', currentKg, txDesc), ...prev.transactions],
    }))
    showToast({
      tone: 'physical',
      title: `Peso actualizado: ${currentKg.toFixed(1)} kg`,
      subtitle: `Objetivo en ${targetKg.toFixed(1)} kg`,
    })

    if (syncMode === 'supabase' && authUserId) {
      setSyncing(true)
      try {
        await Promise.all([
          updatePhysicalStatsRow(data.physical.id, {
            weight_kg: currentKg,
            target_weight_kg: targetKg,
          }),
          insertTransactionRow(authUserId, {
            type: 'weight_update',
            amount: currentKg,
            description: txDesc,
          }),
        ])
      } catch (err) {
        console.error('Supabase weight update error:', err)
      } finally {
        setSyncing(false)
      }
    }
  }

  const handleSignOut = async () => {
    const client = getSupabaseClient()
    if (!client) return
    await client.auth.signOut()
    setData(createInitialDemoSnapshot())
    setSyncMode('demo')
    setAuthUserId(null)
    setUserEmail(null)
  }

  const handleResetDemo = () => {
    setData(createInitialDemoSnapshot())
    setCharacterHp(86)
    setEnergyPct(74)
    showToast({
      tone: 'income',
      title: 'Demo local restaurada',
      subtitle: 'Chicha · Nivel 1 · Activos + Ingresos − Deudas + Gastos',
    })
  }

  return (
    <div className="min-h-screen bg-[#0f1115] text-slate-100">
      <TopBar
        totalAssets={metrics.grossPositive}
        totalDebt={metrics.grossNegative}
        netWorth={metrics.netWorth}
        syncMode={syncMode}
        syncing={syncing}
        userEmail={userEmail}
        supabaseEnabled={supabaseEnabled}
        onOpenIncome={() => setQuickModal({ mode: 'income', targetDebt: null })}
        onOpenExpense={() => setQuickModal({ mode: 'expense', targetDebt: null })}
        onOpenAddBoss={() => setQuickModal({ mode: 'boss', targetDebt: null })}
        onOpenAuth={() => setAuthModalOpen(true)}
        onSignOut={handleSignOut}
        onResetDemo={handleResetDemo}
      />

      {toast && (
        <div className="animate-toast-in fixed bottom-5 right-5 z-40 max-w-sm">
          <div
            className={`flex items-start gap-3 rounded-xl border px-4 py-3 shadow-[0_14px_40px_rgba(0,0,0,0.85)] backdrop-blur-md ${
              toast.tone === 'expense'
                ? 'border-[#ff2e55]/65 bg-[#1b0e13]/95 text-[#ff6b85]'
                : toast.tone === 'physical'
                  ? 'border-sky-400/60 bg-[#0d1722]/95 text-sky-300'
                  : toast.tone === 'victory' || toast.tone === 'level'
                    ? 'border-[#00ff9d]/60 bg-[#0d1917]/95 text-[#00ff9d]'
                    : 'border-[#00e5ff]/45 bg-[#0f1720]/95 text-[#00e5ff]'
            }`}
          >
            <div className="mt-0.5 shrink-0">
              {toast.tone === 'victory' ? (
                <Trophy className="h-4 w-4" />
              ) : toast.tone === 'level' ? (
                <Sparkles className="h-4 w-4" />
              ) : toast.tone === 'physical' ? (
                <Dumbbell className="h-4 w-4" />
              ) : toast.tone === 'expense' ? (
                <AlertTriangle className="h-4 w-4 text-[#ff2e55]" />
              ) : (
                <Swords className="h-4 w-4" />
              )}
            </div>
            <div>
              <p className="font-mono-num text-xs font-bold">{toast.title}</p>
              <p className="mt-0.5 text-[11px] text-slate-300">{toast.subtitle}</p>
            </div>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6 lg:py-7">
        {/* 1. HERO SECTION: Nivel/XP + Render 3D Chicha + Net Worth Exacto */}
        <HeroSection
          profile={data.profile}
          physical={data.physical}
          metrics={metrics}
          characterHp={characterHp}
          energyPct={energyPct}
          avatarFx={avatarFx}
        />

        {/* 2 & 3. CASH FLOW REAL: INGRESOS MENSUALES + GASTOS HORMIGA (DAÑO HP) */}
        <CashFlowDeck
          totalIncome={metrics.totalIncome}
          totalExpenses={metrics.totalExpenses}
          onTriggerIncomePreset={handleTriggerIncomePreset}
          onTriggerAntExpense={handleTriggerAntExpense}
          onOpenCustomIncome={() => setQuickModal({ mode: 'income', targetDebt: null })}
          onOpenCustomExpense={() => setQuickModal({ mode: 'expense', targetDebt: null })}
        />

        {/* 4. ESTADO FÍSICO & MOTOR DE HÁBITOS (+XP) */}
        <PhysicalStatusPanel
          physical={data.physical}
          energyPct={energyPct}
          onTriggerHabit={handleTriggerHabit}
          onResetWeek={handleResetWeek}
          onUpdateWeight={handleUpdateWeight}
        />

        {/* 5. BALANCE RPG: JEFES ACTIVOS (DEUDAS) + MIS ACTIVOS (LOOT) */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start">
          <section className="space-y-4 xl:col-span-7">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#ff2e55]/35 bg-[#ff2e55]/10 text-[#ff4d6d]">
                  <Skull className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-lg font-bold tracking-tight text-white sm:text-xl">
                      Jefes Activos (Deudas)
                    </h2>
                    <span className="font-mono-num rounded-md border border-[#ff2e55]/35 bg-[#ff2e55]/10 px-2 py-0.5 text-[11px] font-bold text-[#ff5c7c]">
                      {activeBosses.length} EN COMBATE
                    </span>
                  </div>
                  <p className="font-mono-num text-[11px] text-slate-400">
                    PASIVOS EN USD // CADA GOLPE REDUCE HP, SUBE XP Y MEJORA TU NET WORTH
                  </p>
                </div>
              </div>

              {activeBosses.length === 0 && (
                <div className="flex items-center gap-2 rounded-xl border border-[#00ff9d]/40 bg-[#00ff9d]/10 px-3 py-1.5 font-mono-num text-xs font-semibold text-[#00ff9d]">
                  <ShieldCheck className="h-4 w-4" />
                  <span>DEUDA CERO ALCANZADA</span>
                </div>
              )}
            </div>

            <div className="space-y-3.5">
              {orderedBosses.map((debt) => (
                <BossCard
                  key={debt.id}
                  debt={debt}
                  onAttack={(target) => setSelectedDebt(target)}
                  onRegenHp={(target) => setQuickModal({ mode: 'boss-regen', targetDebt: target })}
                  hitEffect={hitEffect}
                />
              ))}
            </div>
          </section>

          <div className="xl:col-span-5">
            <AssetsPanel
              assets={data.assets}
              totalAssets={metrics.totalAssets}
              onOpenAddAsset={() => setQuickModal({ mode: 'asset', targetDebt: null })}
              onUpdateAssetValue={handleUpdateAssetValue}
              onDeleteAsset={handleDeleteAsset}
            />
          </div>
        </div>

        {/* 6. GRÁFICO DE 3 LÍNEAS + HISTORIAL DE BATALLA */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <ProgressionChart data={data.progression} />
          </div>
          <div className="lg:col-span-5">
            <BattleLog entries={data.transactions} />
          </div>
        </div>
      </main>

      <AttackModal
        debt={selectedDebt}
        onClose={() => setSelectedDebt(null)}
        onConfirm={handleConfirmAttack}
      />

      <QuickEventModal
        mode={quickModal.mode}
        targetDebt={quickModal.targetDebt}
        onClose={() => setQuickModal({ mode: null, targetDebt: null })}
        onSubmit={handleQuickSubmit}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={loadFromSupabase}
      />
    </div>
  )
}
