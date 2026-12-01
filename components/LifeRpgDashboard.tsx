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
  const [avatarDamage, setAvatarDamage] = useState<{
    id: number
    amount: number
    reason: string
  } | null>(null)
  const [justEvolved, setJustEvolved] = useState(false)
  const [toast, setToast] = useState<ToastState | null>(null)

  const supabaseEnabled = isSupabaseConfigured()

  const showToast = useCallback((next: Omit<ToastState, 'id'>) => {
    const id = Date.now()
    setToast({ id, ...next })
    setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr))
    }, 4200)
  }, [])

  const triggerDamageVisual = useCallback((amount: number, reason: string) => {
    const id = Date.now()
    setAvatarDamage({ id, amount, reason })
    setTimeout(() => {
      setAvatarDamage((curr) => (curr?.id === id ? null : curr))
    }, 2600)
  }, [])

  const triggerEvolutionVisual = useCallback(() => {
    setJustEvolved(true)
    setTimeout(() => setJustEvolved(false), 3800)
  }, [])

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

  const metrics = computeLifeMetrics(data.assets, data.debts)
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

  // 1. ATTACK DEBT (Registrar Pago)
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

    const prevMetrics = computeLifeMetrics(data.assets, data.debts)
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
    const nextMetrics = computeLifeMetrics(data.assets, updatedDebts)
    const evolvedUp = nextMetrics.phase.phaseNumber > prevMetrics.phase.phaseNumber
    const noteSuffix = note.trim() ? ` [${note.trim()}]` : ''
    const txDescription = `-${formatUsd(effectiveDamage)} HP a ${target.name} (+${xpGain} XP)${noteSuffix}`

    const localTx = appendLocalTx('debt_attack', effectiveDamage, txDescription)

    setData((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        current_level: nextLevel,
        current_xp: nextXp,
        net_worth: nextMetrics.netWorth,
      },
      debts: updatedDebts,
      transactions: [localTx, ...prev.transactions].slice(0, 60),
      progression: [
        ...prev.progression,
        {
          label: `ATK`,
          deudaTotal: nextMetrics.totalDebt,
          activosTotales: nextMetrics.totalAssets,
          netWorth: nextMetrics.netWorth,
        },
      ],
    }))

    setSelectedDebt(null)
    setHitEffect({ id: Date.now(), debtId, damage: effectiveDamage, isCrit, kind: 'hit' })
    setTimeout(() => setHitEffect(null), 1200)

    if (evolvedUp) {
      triggerEvolutionVisual()
      showToast({
        tone: 'victory',
        title: `¡EVOLUCIÓN! ${nextMetrics.phase.name.toUpperCase()}`,
        subtitle: `-${formatUsd(effectiveDamage)} HP · +${xpGain} XP`,
      })
    } else if (bossSlain) {
      showToast({
        tone: 'victory',
        title: `¡JEFE DERROTADO! ${target.name}`,
        subtitle: `Golpe letal de ${formatUsd(effectiveDamage)} · +${xpGain} XP`,
      })
    } else if (leveledUp) {
      showToast({
        tone: 'level',
        title: `¡LEVEL UP! NIVEL ${nextLevel}`,
        subtitle: `-${formatUsd(effectiveDamage)} HP a ${target.name} · +${xpGain} XP`,
      })
    } else {
      showToast({
        tone: 'attack',
        title: `Golpe ejecutado: -${formatUsd(effectiveDamage)} HP`,
        subtitle: `${target.name} · +${xpGain} XP`,
      })
    }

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

  // 2. QUICK MODAL ACTIONS (Loot, Boss, Boss +HP, Income, Expense)
  const handleQuickSubmit = async (
    mode: Exclude<QuickModalMode, null>,
    payload: { debtId?: string; amount: number; label: string; category: string },
  ) => {
    setQuickModal({ mode: null, targetDebt: null })
    const prevMetrics = computeLifeMetrics(data.assets, data.debts)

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
      const nextMetrics = computeLifeMetrics(updatedAssets, data.debts)
      const txDesc = `+${formatUsd(payload.amount)} Loot adquirido: ${tempAsset.name} (+${xpGain} XP)`

      setData((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          current_level: nextLevel,
          current_xp: nextXp,
          net_worth: nextMetrics.netWorth,
        },
        assets: updatedAssets,
        transactions: [appendLocalTx('asset_added', payload.amount, txDesc), ...prev.transactions],
        progression: [
          ...prev.progression,
          {
            label: '+Loot',
            deudaTotal: nextMetrics.totalDebt,
            activosTotales: nextMetrics.totalAssets,
            netWorth: nextMetrics.netWorth,
          },
        ],
      }))

      if (nextMetrics.phase.phaseNumber > prevMetrics.phase.phaseNumber) {
        triggerEvolutionVisual()
      }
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
      const nextMetrics = computeLifeMetrics(data.assets, updatedDebts)
      const txDesc = `NUEVO JEFE INVOCADO: ${tempDebt.name} (${formatUsd(payload.amount)} HP)`

      setData((prev) => ({
        ...prev,
        profile: { ...prev.profile, net_worth: nextMetrics.netWorth },
        debts: updatedDebts,
        transactions: [appendLocalTx('debt_increase', payload.amount, txDesc), ...prev.transactions],
        progression: [
          ...prev.progression,
          {
            label: '+Jefe',
            deudaTotal: nextMetrics.totalDebt,
            activosTotales: nextMetrics.totalAssets,
            netWorth: nextMetrics.netWorth,
          },
        ],
      }))

      triggerDamageVisual(payload.amount, tempDebt.name)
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
      const nextMetrics = computeLifeMetrics(data.assets, updatedDebts)
      const reason = payload.label.trim() || 'Nuevo consumo'
      const txDesc = `-${formatUsd(payload.amount)} Daño recibido (${reason} en ${target.name})`

      setData((prev) => ({
        ...prev,
        profile: { ...prev.profile, net_worth: nextMetrics.netWorth },
        debts: updatedDebts,
        transactions: [appendLocalTx('debt_increase', payload.amount, txDesc), ...prev.transactions],
        progression: [
          ...prev.progression,
          {
            label: '+HP',
            deudaTotal: nextMetrics.totalDebt,
            activosTotales: nextMetrics.totalAssets,
            netWorth: nextMetrics.netWorth,
          },
        ],
      }))

      setHitEffect({ id: Date.now(), debtId: target.id, damage: payload.amount, kind: 'regen' })
      setTimeout(() => setHitEffect(null), 1200)
      triggerDamageVisual(payload.amount, reason)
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
      const xpGain = Math.max(20, Math.round(payload.amount * 0.4))
      const { level: nextLevel, xp: nextXp } = applyXpProgression(
        data.profile.current_level,
        data.profile.current_xp,
        xpGain,
      )
      const liqAsset = data.assets.find((a) => a.asset_category.toLowerCase().includes('liquidez'))
      const updatedAssets = liqAsset
        ? data.assets.map((a) =>
            a.id === liqAsset.id
              ? { ...a, value_amount: Number(a.value_amount) + payload.amount }
              : a,
          )
        : [
            {
              id: `asset-liq-${Date.now()}`,
              user_id: authUserId ?? data.profile.id,
              name: 'Liquidez / Fondo USD',
              value_amount: payload.amount,
              asset_category: 'Liquidez',
            },
            ...data.assets,
          ]

      const nextMetrics = computeLifeMetrics(updatedAssets, data.debts)
      const source = payload.label.trim() || 'Trabajo extra'
      const txDesc = `+${formatUsd(payload.amount)} XP ganada (${source}) · +${xpGain} XP`

      setData((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          current_level: nextLevel,
          current_xp: nextXp,
          net_worth: nextMetrics.netWorth,
        },
        assets: updatedAssets,
        transactions: [appendLocalTx('extra_income', payload.amount, txDesc), ...prev.transactions],
        progression: [
          ...prev.progression,
          {
            label: '+Ing',
            deudaTotal: nextMetrics.totalDebt,
            activosTotales: nextMetrics.totalAssets,
            netWorth: nextMetrics.netWorth,
          },
        ],
      }))

      if (nextMetrics.phase.phaseNumber > prevMetrics.phase.phaseNumber) {
        triggerEvolutionVisual()
      }
      showToast({
        tone: 'income',
        title: `Ingreso acreditado: +${formatUsd(payload.amount)}`,
        subtitle: `+${xpGain} XP · Sumado a Liquidez USD`,
      })

      if (syncMode === 'supabase' && authUserId) {
        setSyncing(true)
        try {
          if (liqAsset) {
            await updateAssetRow(liqAsset.id, Number(liqAsset.value_amount) + payload.amount)
          } else {
            await insertAssetRow(authUserId, {
              name: 'Liquidez / Fondo USD',
              value_amount: payload.amount,
              asset_category: 'Liquidez',
            })
          }
          await Promise.all([
            syncProfileProgress(authUserId, {
              current_level: nextLevel,
              current_xp: nextXp,
              net_worth: nextMetrics.netWorth,
            }),
            insertTransactionRow(authUserId, {
              type: 'extra_income',
              amount: payload.amount,
              description: txDesc,
            }),
          ])
        } catch (err) {
          console.error('Supabase sync error on income:', err)
        } finally {
          setSyncing(false)
        }
      }
      return
    }

    if (mode === 'expense') {
      const liqAsset = data.assets.find((a) => a.asset_category.toLowerCase().includes('liquidez'))
      const updatedAssets = liqAsset
        ? data.assets.map((a) =>
            a.id === liqAsset.id
              ? { ...a, value_amount: Math.max(0, Number(a.value_amount) - payload.amount) }
              : a,
          )
        : data.assets

      const nextMetrics = computeLifeMetrics(updatedAssets, data.debts)
      const reason = payload.label.trim() || 'Gasto hormiga'
      const txDesc = `-${formatUsd(payload.amount)} Daño recibido (${reason})`

      setData((prev) => ({
        ...prev,
        profile: { ...prev.profile, net_worth: nextMetrics.netWorth },
        assets: updatedAssets,
        transactions: [appendLocalTx('extra_expense', payload.amount, txDesc), ...prev.transactions],
        progression: [
          ...prev.progression,
          {
            label: '-Gasto',
            deudaTotal: nextMetrics.totalDebt,
            activosTotales: nextMetrics.totalAssets,
            netWorth: nextMetrics.netWorth,
          },
        ],
      }))

      triggerDamageVisual(payload.amount, reason)
      showToast({
        tone: 'expense',
        title: `¡Daño recibido! -${formatUsd(payload.amount)}`,
        subtitle: `${reason} impactó a Chicha`,
      })

      if (syncMode === 'supabase' && authUserId) {
        setSyncing(true)
        try {
          if (liqAsset) {
            await updateAssetRow(liqAsset.id, Math.max(0, Number(liqAsset.value_amount) - payload.amount))
          }
          await Promise.all([
            syncProfileProgress(authUserId, {
              current_level: data.profile.current_level,
              current_xp: data.profile.current_xp,
              net_worth: nextMetrics.netWorth,
            }),
            insertTransactionRow(authUserId, {
              type: 'extra_expense',
              amount: payload.amount,
              description: txDesc,
            }),
          ])
        } catch (err) {
          console.error('Supabase sync error on expense:', err)
        } finally {
          setSyncing(false)
        }
      }
    }
  }

  // 3. INLINE ASSET UPDATE / DELETE
  const handleUpdateAssetValue = async (assetId: string, newValue: number) => {
    const target = data.assets.find((a) => a.id === assetId)
    if (!target) return
    const updatedAssets = data.assets.map((a) =>
      a.id === assetId ? { ...a, value_amount: newValue } : a,
    )
    const nextMetrics = computeLifeMetrics(updatedAssets, data.debts)
    const txDesc = `Valuación actualizada: ${target.name} → ${formatUsd(newValue)}`

    setData((prev) => ({
      ...prev,
      profile: { ...prev.profile, net_worth: nextMetrics.netWorth },
      assets: updatedAssets,
      transactions: [appendLocalTx('asset_updated', newValue, txDesc), ...prev.transactions],
      progression: [
        ...prev.progression,
        {
          label: 'Val.',
          deudaTotal: nextMetrics.totalDebt,
          activosTotales: nextMetrics.totalAssets,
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
    const nextMetrics = computeLifeMetrics(updatedAssets, data.debts)
    const txDesc = `Loot removido: ${target.name} (-${formatUsd(target.value_amount)})`

    setData((prev) => ({
      ...prev,
      profile: { ...prev.profile, net_worth: nextMetrics.netWorth },
      assets: updatedAssets,
      transactions: [appendLocalTx('asset_removed', target.value_amount, txDesc), ...prev.transactions],
      progression: [
        ...prev.progression,
        {
          label: '-Loot',
          deudaTotal: nextMetrics.totalDebt,
          activosTotales: nextMetrics.totalAssets,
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

  // 4. PHYSICAL CHECK-IN & WEIGHT UPDATE
  const handleWorkoutCheckIn = async () => {
    const nextSessions = data.physical.sportclub_sessions_week + 1
    const hitGoal = nextSessions === WEEKLY_WORKOUT_GOAL
    const xpGain = 50 + (hitGoal ? 150 : 0)
    const { level: nextLevel, xp: nextXp, leveledUp } = applyXpProgression(
      data.profile.current_level,
      data.profile.current_xp,
      xpGain,
    )
    const nextEnergy = Math.min(100, energyPct + 10)
    const txDesc = hitGoal
      ? `+${xpGain} XP por SportClub (${nextSessions}/${WEEKLY_WORKOUT_GOAL} ¡OBJETIVO SEMANAL!)`
      : `+50 XP por SportClub (${nextSessions}/${WEEKLY_WORKOUT_GOAL} sesiones)`

    setEnergyPct(nextEnergy)
    setData((prev) => ({
      ...prev,
      profile: { ...prev.profile, current_level: nextLevel, current_xp: nextXp },
      physical: { ...prev.physical, sportclub_sessions_week: nextSessions },
      transactions: [appendLocalTx('workout_checkin', xpGain, txDesc), ...prev.transactions],
    }))

    showToast({
      tone: leveledUp ? 'level' : 'physical',
      title: leveledUp
        ? `¡LEVEL UP! NIVEL ${nextLevel} (SPORTCLUB)`
        : hitGoal
          ? `¡Meta semanal cumplida! (${nextSessions}/${WEEKLY_WORKOUT_GOAL})`
          : `Check-in SportClub (${nextSessions}/${WEEKLY_WORKOUT_GOAL})`,
      subtitle: `+${xpGain} XP · Energía/Fuerza al ${nextEnergy}%`,
    })

    if (syncMode === 'supabase' && authUserId) {
      setSyncing(true)
      try {
        await Promise.all([
          updatePhysicalStatsRow(data.physical.id, { sportclub_sessions_week: nextSessions }),
          syncProfileProgress(authUserId, {
            current_level: nextLevel,
            current_xp: nextXp,
            net_worth: metrics.netWorth,
          }),
          insertTransactionRow(authUserId, {
            type: 'workout_checkin',
            amount: xpGain,
            description: txDesc,
          }),
        ])
      } catch (err) {
        console.error('Supabase workout sync error:', err)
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
    setEnergyPct(74)
    showToast({
      tone: 'income',
      title: 'Demo local restaurada',
      subtitle: 'Chicha · Nivel 1 · Net Worth -US$ 450',
    })
  }

  return (
    <div className="min-h-screen bg-[#0f1115] text-slate-100">
      <TopBar
        totalAssets={metrics.totalAssets}
        totalDebt={metrics.totalDebt}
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

      {/* Toast Notification */}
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
        {/* 1. HERO SECTION */}
        <HeroSection
          profile={data.profile}
          physical={data.physical}
          metrics={metrics}
          energyPct={energyPct}
          slainCount={defeatedBosses.length}
          totalBossesCount={data.debts.length}
          avatarDamage={avatarDamage}
          justEvolved={justEvolved}
        />

        {/* 2 & 3. BALANCE RPG: JEFES ACTIVOS (DEUDAS) + ACTIVOS (LOOT) */}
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

        {/* 4. ESTADO FÍSICO (FUERZA Y VITALIDAD) */}
        <PhysicalStatusPanel
          physical={data.physical}
          energyPct={energyPct}
          onCheckIn={handleWorkoutCheckIn}
          onResetWeek={handleResetWeek}
          onUpdateWeight={handleUpdateWeight}
        />

        {/* 5. GRÁFICO DE 3 LÍNEAS + HISTORIAL DE BATALLA */}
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
