'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Dumbbell,
  FlaskConical,
  Loader2,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import AssetsPanel from '@/components/AssetsPanel'
import AuthGatePanel from '@/components/AuthGatePanel'
import CashFlowDeck from '@/components/CashFlowDeck'
import DebtCard from '@/components/DebtCard'
import HeroSection from '@/components/HeroSection'
import InitialSetupModal from '@/components/InitialSetupModal'
import MovementLog from '@/components/MovementLog'
import PayDebtModal from '@/components/PayDebtModal'
import PhysicalStatusPanel from '@/components/PhysicalStatusPanel'
import ProgressionChart from '@/components/ProgressionChart'
import QuickEventModal, {
  type QuickEventPayload,
  type QuickModalMode,
} from '@/components/QuickEventModal'
import TopBar from '@/components/TopBar'
import type { ChichaState } from '@/components/chicha/types'
import {
  canPersistFinancialChange,
  isStrictSupabaseAuthEnabled,
  validateOwnerSession,
} from '@/lib/authGuard'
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
  upsertDailyFinancialSnapshot,
} from '@/lib/lifeRpgService'
import {
  DEFAULT_USD_ARS_RATE,
  DEMO_USER_ID,
  WEEKLY_WORKOUT_GOAL,
  applyAssetAdditionAccounting,
  applyDebtPaymentAccounting,
  applyExpenseAccounting,
  applyLiquidityDelta,
  applyXpProgression,
  buildRealProgression,
  calculatePaymentXp,
  computeLifeMetrics,
  createSyntheticSandboxSnapshot,
  deriveChichaState,
  formatCurrencyAmount,
  formatUsd,
  getDebtRemaining,
  getEffectiveUsdArsRate,
  type ExpensePreset,
  type HabitPreset,
  type IncomePreset,
} from '@/lib/rpgLogic'
import type {
  CurrencyCode,
  DashboardSnapshot,
  DebtPaymentSource,
  DebtRow,
  TransactionRow,
  TransactionType,
} from '@/types/database'
import {
  getSupabaseClient,
  isIsolatedPreviewMode,
  isSupabaseConfigured,
} from '@/utils/supabase/client'

const LEGACY_FALLBACK_USER_ID = DEMO_USER_ID

interface ToastState {
  id: number
  tone: 'positive' | 'levelUp' | 'habit' | 'warning' | 'income'
  title: string
  subtitle: string
}

export default function LifeRpgDashboard() {
  const [data, setData] = useState<DashboardSnapshot>(() => createSyntheticSandboxSnapshot())
  const [financialHealth, setFinancialHealth] = useState(84)
  const [energyPct, setEnergyPct] = useState(74)
  const [isSandbox, setIsSandbox] = useState(false)
  const [dbConnected, setDbConnected] = useState(false)
  const [authenticatedOwnerId, setAuthenticatedOwnerId] = useState<string | null>(null)
  const [authBlockReason, setAuthBlockReason] = useState<
    'unauthenticated' | 'not_owner' | 'legacy_fixed_id_forbidden' | null
  >(null)
  const [authRefreshNonce, setAuthRefreshNonce] = useState(0)
  const [initialLoading, setInitialLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [syncError, setSyncError] = useState<string | null>(null)

  const [initialSetupOpen, setInitialSetupOpen] = useState(false)
  const [selectedDebt, setSelectedDebt] = useState<DebtRow | null>(null)
  const [quickModal, setQuickModal] = useState<{
    mode: QuickModalMode
    targetDebt: DebtRow | null
  }>({ mode: null, targetDebt: null })

  const [paymentEffect, setPaymentEffect] = useState<{
    id: number
    debtId: string
    amount: number
    kind: 'payment' | 'increase'
  } | null>(null)

  const [eventFeedback, setEventFeedback] = useState<{
    id: number
    kind: 'positive' | 'warning' | 'levelUp'
    label: string
  } | null>(null)

  const [previewStateOverride, setPreviewStateOverride] = useState<ChichaState | null>(null)
  const [toast, setToast] = useState<ToastState | null>(null)

  const showToast = useCallback((next: Omit<ToastState, 'id'>) => {
    const id = Date.now()
    setToast({ id, ...next })
    setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr))
    }, 4200)
  }, [])

  const triggerEventFeedback = useCallback(
    (kind: 'positive' | 'warning' | 'levelUp', label: string) => {
      const id = Date.now()
      setEventFeedback({ id, kind, label })
      setTimeout(() => {
        setEventFeedback((curr) => (curr?.id === id ? null : curr))
      }, 2500)
    },
    [],
  )

  const strictAuthEnabled = isStrictSupabaseAuthEnabled()
  const activeUserId = strictAuthEnabled
    ? (authenticatedOwnerId ?? '')
    : LEGACY_FALLBACK_USER_ID

  // Hidratación segura: en Preview / Sandbox usa datos sintéticos aislados sin tocar producción.
  // Si NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH=true, exige sesión persistente válida del propietario (auth.uid()).
  useEffect(() => {
    const isolated = isIsolatedPreviewMode()
    setIsSandbox(isolated)

    if (isolated || !isSupabaseConfigured()) {
      setDbConnected(false)
      setAuthBlockReason(null)
      setInitialLoading(false)
      return
    }

    let active = true
    const client = getSupabaseClient()

    async function hydrateChicha() {
      setSyncing(true)
      setSyncError(null)
      try {
        let targetUserId = LEGACY_FALLBACK_USER_ID

        if (strictAuthEnabled) {
          if (!client) {
            if (active) setAuthBlockReason('unauthenticated')
            return
          }
          const {
            data: { session },
          } = await client.auth.getSession()
          const check = validateOwnerSession(session?.user, { isSandbox: isolated })
          if (!check.authorized || !check.userId) {
            if (active) {
              setAuthenticatedOwnerId(null)
              setDbConnected(false)
              if (check.reason !== 'sandbox_isolated' && check.reason !== 'ok') {
                setAuthBlockReason(check.reason)
              }
            }
            return
          }
          targetUserId = check.userId
          if (active) {
            setAuthenticatedOwnerId(check.userId)
            setAuthBlockReason(null)
          }
        }

        const snapshot = await fetchSupabaseDashboard(targetUserId)
        if (!active) return
        setData(snapshot)
        setEnergyPct(Math.min(100, 50 + snapshot.physical.sportclub_sessions_week * 10))
        setDbConnected(true)
      } catch (err) {
        console.error('Error al cargar datos de Supabase:', err)
        if (active) {
          setDbConnected(false)
          setSyncError(
            'No se pudo sincronizar con Supabase en este momento. Mostrando vista local de respaldo sin modificar tus datos.',
          )
        }
      } finally {
        if (active) {
          setSyncing(false)
          setInitialLoading(false)
        }
      }
    }

    hydrateChicha()

    const authSubscription =
      strictAuthEnabled && client
        ? client.auth.onAuthStateChange(() => {
            if (active) setAuthRefreshNonce((n) => n + 1)
          }).data.subscription
        : null

    return () => {
      active = false
      authSubscription?.unsubscribe()
    }
  }, [strictAuthEnabled, authRefreshNonce])

  const canPersistToDb = canPersistFinancialChange({
    isSandbox,
    dbConnected,
    strictAuthEnabled,
    authenticatedOwnerId,
  })
  const showStatePreviewControls =
    isSandbox || process.env.NODE_ENV === 'development'

  const bankBalanceUsd = Number(data.profile.bank_balance_usd ?? 0)
  const cashBalanceUsd = Number(data.profile.cash_balance_usd ?? 0)
  const usdArsRate = getEffectiveUsdArsRate(data.profile.usd_ars_rate ?? DEFAULT_USD_ARS_RATE)

  const metrics = computeLifeMetrics(
    data.assets,
    data.debts,
    data.monthlyTransactions,
    { bankBalanceUsd, cashBalanceUsd },
  )
  const activeDebts = data.debts.filter((d) => getDebtRemaining(d) > 0 && d.is_active)
  const paidDebts = data.debts.filter((d) => getDebtRemaining(d) <= 0 || !d.is_active)
  const orderedDebts = [...activeDebts, ...paidDebts]

  const derivedChichaState = deriveChichaState({
    netWorth: metrics.netWorth,
    financialHealth,
    recentEvent: eventFeedback?.kind ?? null,
  })

  const appendLocalTx = (
    type: TransactionType,
    amount: number,
    description: string,
    extra?: { currency?: CurrencyCode; original_amount?: number; payment_source?: string },
  ): TransactionRow => ({
    id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    user_id: activeUserId || DEMO_USER_ID,
    type,
    amount,
    description,
    created_at: new Date().toISOString(),
    ...extra,
  })

  const handleSignOut = async () => {
    const client = getSupabaseClient()
    if (!client) return
    await client.auth.signOut()
    setAuthenticatedOwnerId(null)
    setDbConnected(false)
    setAuthBlockReason('unauthenticated')
  }

  // 0. SALDOS INICIALES (Banco, Efectivo y Cotización — sin contar como ingresos del mes)
  const handleSaveInitialBalances = async (payload: {
    bankBalanceUsd: number
    cashBalanceUsd: number
    usdArsRate: number
    note: string
  }) => {
    setInitialSetupOpen(false)
    const nextProfile = {
      ...data.profile,
      bank_balance_usd: payload.bankBalanceUsd,
      cash_balance_usd: payload.cashBalanceUsd,
      usd_ars_rate: payload.usdArsRate,
    }
    const newTx = appendLocalTx(
      'initial_balance',
      Math.round((payload.bankBalanceUsd + payload.cashBalanceUsd) * 100) / 100,
      payload.note,
    )
    const nextMonthly = [newTx, ...data.monthlyTransactions]
    const nextTransactions = [newTx, ...data.transactions].slice(0, 80)
    const nextMetrics = computeLifeMetrics(data.assets, data.debts, nextMonthly, {
      bankBalanceUsd: payload.bankBalanceUsd,
      cashBalanceUsd: payload.cashBalanceUsd,
    })

    setData((prev) => ({
      ...prev,
      profile: { ...nextProfile, net_worth: nextMetrics.netWorth },
      transactions: nextTransactions,
      monthlyTransactions: nextMonthly,
      progression: buildRealProgression(prev.snapshots, {
        liquidityUsd: nextMetrics.totalLiquidity,
        assetsUsd: nextMetrics.totalAssets,
        debtsUsd: nextMetrics.totalDebt,
        netWorthUsd: nextMetrics.netWorth,
      }),
    }))

    showToast({
      tone: 'income',
      title: `Liquidez actualizada: ${formatUsd(nextMetrics.totalLiquidity)}`,
      subtitle: 'Saldos iniciales registrados sin sumarse como ingresos del mes',
    })

    if (canPersistToDb) {
      setSyncing(true)
      try {
        await Promise.all([
          syncProfileProgress(activeUserId, {
            bank_balance_usd: payload.bankBalanceUsd,
            cash_balance_usd: payload.cashBalanceUsd,
            usd_ars_rate: payload.usdArsRate,
            net_worth: nextMetrics.netWorth,
          }),
          insertTransactionRow(activeUserId, {
            type: 'initial_balance',
            amount: nextMetrics.totalLiquidity,
            description: payload.note,
            currency: 'USD',
          }),
          upsertDailyFinancialSnapshot(activeUserId, {
            liquidityUsd: nextMetrics.totalLiquidity,
            assetsUsd: nextMetrics.totalAssets,
            debtsUsd: nextMetrics.totalDebt,
            netWorthUsd: nextMetrics.netWorth,
          }),
        ])
      } catch (err) {
        console.error('Error sincronizando saldos iniciales:', err)
      } finally {
        setSyncing(false)
      }
    }
  }

  // 1. INGRESOS MENSUALES (suma a liquidez en Banco y al flujo mensual)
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

    const updatedProfile = applyLiquidityDelta(data.profile, 'bank', amountUsd)
    const txDesc = `+${formatUsd(amountUsd)} Ingreso (Banco) · ${preset.label} (${preset.subtitle}) +${xpGain} experiencia`
    const newTx = appendLocalTx(txType, amountUsd, txDesc, {
      currency: 'USD',
      original_amount: amountUsd,
      payment_source: 'bank',
    })
    const nextMonthly = [newTx, ...data.monthlyTransactions]
    const nextTransactions = [newTx, ...data.transactions].slice(0, 80)
    const nextMetrics = computeLifeMetrics(data.assets, data.debts, nextMonthly, {
      bankBalanceUsd: updatedProfile.bank_balance_usd,
      cashBalanceUsd: updatedProfile.cash_balance_usd,
    })

    setFinancialHealth((h) => Math.min(100, h + 4))
    setData((prev) => ({
      ...prev,
      profile: {
        ...updatedProfile,
        current_level: nextLevel,
        current_xp: nextXp,
        net_worth: nextMetrics.netWorth,
      },
      transactions: nextTransactions,
      monthlyTransactions: nextMonthly,
      progression: buildRealProgression(prev.snapshots, {
        liquidityUsd: nextMetrics.totalLiquidity,
        assetsUsd: nextMetrics.totalAssets,
        debtsUsd: nextMetrics.totalDebt,
        netWorthUsd: nextMetrics.netWorth,
      }),
    }))

    triggerEventFeedback(
      leveledUp ? 'levelUp' : 'positive',
      leveledUp
        ? `¡Nivel ${nextLevel}! +${formatUsd(amountUsd)}`
        : `+${formatUsd(amountUsd)} · +${xpGain} exp.`,
    )
    showToast({
      tone: leveledUp ? 'levelUp' : 'income',
      title: leveledUp
        ? `¡Subiste a Nivel ${nextLevel}!`
        : `Ingreso registrado: +${formatUsd(amountUsd)}`,
      subtitle: `${preset.label} · Acreditado en Banco · +${xpGain} experiencia`,
    })

    if (canPersistToDb) {
      setSyncing(true)
      try {
        await Promise.all([
          insertTransactionRow(activeUserId, {
            type: txType,
            amount: amountUsd,
            description: txDesc,
            currency: 'USD',
            original_amount: amountUsd,
            payment_source: 'bank',
          }),
          syncProfileProgress(activeUserId, {
            current_level: nextLevel,
            current_xp: nextXp,
            bank_balance_usd: updatedProfile.bank_balance_usd,
            cash_balance_usd: updatedProfile.cash_balance_usd,
            net_worth: nextMetrics.netWorth,
          }),
          upsertDailyFinancialSnapshot(activeUserId, {
            liquidityUsd: nextMetrics.totalLiquidity,
            assetsUsd: nextMetrics.totalAssets,
            debtsUsd: nextMetrics.totalDebt,
            netWorthUsd: nextMetrics.netWorth,
          }),
        ])
      } catch (err) {
        console.error('Error sincronizando ingreso en Supabase:', err)
      } finally {
        setSyncing(false)
      }
    }
  }

  // 2. GASTOS COTIDIANOS (descuenta de liquidez en Banco una sola vez)
  const handleTriggerExpensePreset = async (preset: ExpensePreset) => {
    const acc = applyExpenseAccounting({
      profile: data.profile,
      debts: data.debts,
      amountUsd: preset.amountUsd,
      source: 'bank',
    })
    const txDesc = `-${formatUsd(preset.amountUsd)} Gasto (Banco) · ${preset.label} (${preset.detail})`
    const newTx = appendLocalTx('ant_expense', preset.amountUsd, txDesc, {
      currency: 'USD',
      original_amount: preset.amountUsd,
      payment_source: 'bank',
    })
    const nextMonthly = [newTx, ...data.monthlyTransactions]
    const nextTransactions = [newTx, ...data.transactions].slice(0, 80)
    const nextMetrics = computeLifeMetrics(data.assets, acc.debts, nextMonthly, {
      bankBalanceUsd: acc.profile.bank_balance_usd,
      cashBalanceUsd: acc.profile.cash_balance_usd,
    })

    setFinancialHealth((h) => Math.max(5, h - preset.healthImpact))
    setData((prev) => ({
      ...prev,
      profile: {
        ...acc.profile,
        net_worth: nextMetrics.netWorth,
      },
      transactions: nextTransactions,
      monthlyTransactions: nextMonthly,
      progression: buildRealProgression(prev.snapshots, {
        liquidityUsd: nextMetrics.totalLiquidity,
        assetsUsd: nextMetrics.totalAssets,
        debtsUsd: nextMetrics.totalDebt,
        netWorthUsd: nextMetrics.netWorth,
      }),
    }))

    triggerEventFeedback(
      'warning',
      `-${formatUsd(preset.amountUsd)} · -${preset.healthImpact} salud financiera`,
    )
    showToast({
      tone: 'warning',
      title: `Gasto registrado: -${formatUsd(preset.amountUsd)}`,
      subtitle: `${preset.label} · Descontado de Banco`,
    })

    if (canPersistToDb) {
      setSyncing(true)
      try {
        await Promise.all([
          insertTransactionRow(activeUserId, {
            type: 'ant_expense',
            amount: preset.amountUsd,
            description: txDesc,
            currency: 'USD',
            original_amount: preset.amountUsd,
            payment_source: 'bank',
          }),
          syncProfileProgress(activeUserId, {
            bank_balance_usd: acc.profile.bank_balance_usd,
            cash_balance_usd: acc.profile.cash_balance_usd,
            net_worth: nextMetrics.netWorth,
          }),
          upsertDailyFinancialSnapshot(activeUserId, {
            liquidityUsd: nextMetrics.totalLiquidity,
            assetsUsd: nextMetrics.totalAssets,
            debtsUsd: nextMetrics.totalDebt,
            netWorthUsd: nextMetrics.netWorth,
          }),
        ])
      } catch (err) {
        console.error('Error sincronizando gasto en Supabase:', err)
      } finally {
        setSyncing(false)
      }
    }
  }

  // 3. PAGO DE DEUDA (partida doble: reduce deuda Y descuenta liquidez si sale de Banco/Efectivo)
  const handleConfirmDebtPayment = async ({
    debtId,
    amount,
    source,
    note,
  }: {
    debtId: string
    amount: number
    source: DebtPaymentSource
    note: string
  }) => {
    const acc = applyDebtPaymentAccounting({
      profile: data.profile,
      debts: data.debts,
      debtId,
      amountUsd: amount,
      source,
    })
    if (!acc.target || acc.effectivePayment <= 0) return

    const xpGain = calculatePaymentXp(acc.effectivePayment) + (acc.debtCancelled ? 250 : 0)
    const { level: nextLevel, xp: nextXp, leveledUp } = applyXpProgression(
      data.profile.current_level,
      data.profile.current_xp,
      xpGain,
    )

    const sourceLabel =
      source === 'bank' ? 'desde Banco' : source === 'cash' ? 'desde Efectivo' : 'con fondos externos'
    const noteSuffix = note.trim() ? ` (${note.trim()})` : ''
    const txDescription = `Importe pagado ${formatUsd(acc.effectivePayment)} en ${acc.target.name} ${sourceLabel} (+${xpGain} experiencia)${noteSuffix}`
    const localTx = appendLocalTx('debt_attack', acc.effectivePayment, txDescription, {
      currency: 'USD',
      original_amount: acc.effectivePayment,
      payment_source: source,
    })
    const nextMonthly = [localTx, ...data.monthlyTransactions]
    const nextTransactions = [localTx, ...data.transactions].slice(0, 80)
    const nextMetrics = computeLifeMetrics(data.assets, acc.debts, nextMonthly, {
      bankBalanceUsd: acc.profile.bank_balance_usd,
      cashBalanceUsd: acc.profile.cash_balance_usd,
    })

    const updatedDebt = acc.debts.find((d) => d.id === debtId)

    setFinancialHealth((h) => Math.min(100, h + 5))
    setData((prev) => ({
      ...prev,
      profile: {
        ...acc.profile,
        current_level: nextLevel,
        current_xp: nextXp,
        net_worth: nextMetrics.netWorth,
      },
      debts: acc.debts,
      transactions: nextTransactions,
      monthlyTransactions: nextMonthly,
      progression: buildRealProgression(prev.snapshots, {
        liquidityUsd: nextMetrics.totalLiquidity,
        assetsUsd: nextMetrics.totalAssets,
        debtsUsd: nextMetrics.totalDebt,
        netWorthUsd: nextMetrics.netWorth,
      }),
    }))

    setSelectedDebt(null)
    setPaymentEffect({ id: Date.now(), debtId, amount: acc.effectivePayment, kind: 'payment' })
    setTimeout(() => setPaymentEffect(null), 1200)
    triggerEventFeedback(
      leveledUp ? 'levelUp' : 'positive',
      acc.debtCancelled
        ? `¡Deuda cancelada! +${xpGain} exp.`
        : `Pago ${formatUsd(acc.effectivePayment)} · +${xpGain} exp.`,
    )

    showToast({
      tone: leveledUp ? 'levelUp' : 'positive',
      title: acc.debtCancelled
        ? `¡Deuda saldada! ${acc.target.name}`
        : leveledUp
          ? `¡Subiste a Nivel ${nextLevel}!`
          : `Importe pagado: ${formatUsd(acc.effectivePayment)}`,
      subtitle: `${acc.target.name} ${sourceLabel} · +${xpGain} experiencia`,
    })

    if (canPersistToDb && updatedDebt) {
      setSyncing(true)
      try {
        await Promise.all([
          updateDebtRow(debtId, {
            paid_amount: updatedDebt.paid_amount,
            is_active: updatedDebt.is_active,
          }),
          syncProfileProgress(activeUserId, {
            current_level: nextLevel,
            current_xp: nextXp,
            bank_balance_usd: acc.profile.bank_balance_usd,
            cash_balance_usd: acc.profile.cash_balance_usd,
            net_worth: nextMetrics.netWorth,
          }),
          insertTransactionRow(activeUserId, {
            type: 'debt_attack',
            amount: acc.effectivePayment,
            description: txDescription,
            currency: 'USD',
            original_amount: acc.effectivePayment,
            payment_source: source,
          }),
          upsertDailyFinancialSnapshot(activeUserId, {
            liquidityUsd: nextMetrics.totalLiquidity,
            assetsUsd: nextMetrics.totalAssets,
            debtsUsd: nextMetrics.totalDebt,
            netWorthUsd: nextMetrics.netWorth,
          }),
        ])
      } catch (err) {
        console.error('Error sincronizando pago de deuda:', err)
      } finally {
        setSyncing(false)
      }
    }
  }

  // 4. HÁBITOS POSITIVOS (ESTADO FÍSICO)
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
      ? `+${totalXp} experiencia · ${habit.label} (${nextSessions}/${WEEKLY_WORKOUT_GOAL} meta semanal cumplida)`
      : `+${totalXp} experiencia · ${habit.label}`

    const newTx = appendLocalTx(txType, totalXp, txDesc)

    setEnergyPct(nextEnergy)
    setFinancialHealth((h) => Math.min(100, h + habit.healthBoost))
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
      monthlyTransactions: [newTx, ...prev.monthlyTransactions],
    }))

    triggerEventFeedback(
      leveledUp ? 'levelUp' : 'positive',
      leveledUp ? `¡Nivel ${nextLevel}! +${totalXp} exp.` : `${habit.shortLabel} (+${totalXp} exp.)`,
    )
    showToast({
      tone: leveledUp ? 'levelUp' : 'habit',
      title: leveledUp ? `¡Subiste a Nivel ${nextLevel}!` : `${habit.shortLabel} (+${totalXp} exp.)`,
      subtitle: `Energía al ${nextEnergy}% · Salud financiera +${habit.healthBoost}`,
    })

    if (canPersistToDb) {
      setSyncing(true)
      try {
        const ops: Array<Promise<unknown>> = [
          insertTransactionRow(activeUserId, {
            type: txType,
            amount: totalXp,
            description: txDesc,
          }),
          syncProfileProgress(activeUserId, {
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
        console.error('Error sincronizando hábito en Supabase:', err)
      } finally {
        setSyncing(false)
      }
    }
  }

  // 5. ACCIONES DE MODAL RÁPIDO (USD/ARS + partida doble real)
  const handleQuickSubmit = async (
    mode: Exclude<QuickModalMode, null>,
    payload: QuickEventPayload,
  ) => {
    setQuickModal({ mode: null, targetDebt: null })
    const currencyNote =
      payload.currency === 'ARS'
        ? ` (${formatCurrencyAmount(payload.originalAmount, 'ARS')})`
        : ''

    if (mode === 'asset') {
      const funding = payload.assetFunding ?? 'initial'
      const xpGain = Math.min(200, Math.max(30, Math.round(payload.amountUsd * 0.1)))
      const { level: nextLevel, xp: nextXp, leveledUp } = applyXpProgression(
        data.profile.current_level,
        data.profile.current_xp,
        xpGain,
      )
      const tempAsset = {
        id: `asset-${Date.now()}`,
        user_id: activeUserId || DEMO_USER_ID,
        name: payload.label.trim(),
        value_amount: payload.amountUsd,
        asset_category: payload.category,
        currency: payload.currency,
        original_amount: payload.originalAmount,
      }
      const acc = applyAssetAdditionAccounting({
        profile: data.profile,
        assets: data.assets,
        newAsset: tempAsset,
        funding,
      })
      const originLabel =
        funding === 'initial'
          ? 'saldo inicial'
          : funding === 'bank'
            ? 'comprado desde Banco'
            : 'comprado desde Efectivo'
      const txDesc = `+${formatUsd(payload.amountUsd)}${currencyNote} Activo (${originLabel}): ${tempAsset.name} (+${xpGain} experiencia)`
      const newTx = appendLocalTx('asset_added', payload.amountUsd, txDesc, {
        currency: payload.currency,
        original_amount: payload.originalAmount,
        payment_source: funding,
      })
      const nextMonthly = [newTx, ...data.monthlyTransactions]
      const nextTransactions = [newTx, ...data.transactions].slice(0, 80)
      const nextMetrics = computeLifeMetrics(acc.assets, data.debts, nextMonthly, {
        bankBalanceUsd: acc.profile.bank_balance_usd,
        cashBalanceUsd: acc.profile.cash_balance_usd,
      })

      setData((prev) => ({
        ...prev,
        profile: {
          ...acc.profile,
          current_level: nextLevel,
          current_xp: nextXp,
          net_worth: nextMetrics.netWorth,
        },
        assets: acc.assets,
        transactions: nextTransactions,
        monthlyTransactions: nextMonthly,
        progression: buildRealProgression(prev.snapshots, {
          liquidityUsd: nextMetrics.totalLiquidity,
          assetsUsd: nextMetrics.totalAssets,
          debtsUsd: nextMetrics.totalDebt,
          netWorthUsd: nextMetrics.netWorth,
        }),
      }))

      triggerEventFeedback(
        leveledUp ? 'levelUp' : 'positive',
        `Activo +${formatUsd(payload.amountUsd)} · +${xpGain} exp.`,
      )
      showToast({
        tone: leveledUp ? 'levelUp' : 'positive',
        title: `Activo agregado: ${tempAsset.name}`,
        subtitle: `${formatUsd(payload.amountUsd)} (${originLabel}) · +${xpGain} exp.`,
      })

      if (canPersistToDb) {
        setSyncing(true)
        try {
          const inserted = await insertAssetRow(activeUserId, {
            name: tempAsset.name,
            value_amount: tempAsset.value_amount,
            asset_category: tempAsset.asset_category,
            currency: payload.currency,
            original_amount: payload.originalAmount,
          })
          if (inserted) {
            setData((prev) => ({
              ...prev,
              assets: prev.assets.map((a) => (a.id === tempAsset.id ? inserted : a)),
            }))
          }
          await Promise.all([
            syncProfileProgress(activeUserId, {
              current_level: nextLevel,
              current_xp: nextXp,
              bank_balance_usd: acc.profile.bank_balance_usd,
              cash_balance_usd: acc.profile.cash_balance_usd,
              net_worth: nextMetrics.netWorth,
            }),
            insertTransactionRow(activeUserId, {
              type: 'asset_added',
              amount: payload.amountUsd,
              description: txDesc,
              currency: payload.currency,
              original_amount: payload.originalAmount,
              payment_source: funding,
            }),
            upsertDailyFinancialSnapshot(activeUserId, {
              liquidityUsd: nextMetrics.totalLiquidity,
              assetsUsd: nextMetrics.totalAssets,
              debtsUsd: nextMetrics.totalDebt,
              netWorthUsd: nextMetrics.netWorth,
            }),
          ])
        } catch (err) {
          console.error('Error sincronizando activo en Supabase:', err)
        } finally {
          setSyncing(false)
        }
      }
      return
    }

    if (mode === 'debt') {
      const debtCategory = payload.debtCategory ?? 'personal'
      const tempDebt: DebtRow = {
        id: `debt-${Date.now()}`,
        user_id: activeUserId || DEMO_USER_ID,
        name: payload.label.trim(),
        total_amount: payload.amountUsd,
        paid_amount: 0,
        is_active: true,
        debt_category: debtCategory,
        currency: payload.currency,
        original_amount: payload.originalAmount,
      }
      const updatedDebts = [tempDebt, ...data.debts]
      const txType: TransactionType = payload.isInitialDebt ? 'debt_initial' : 'debt_increase'
      const txDesc = payload.isInitialDebt
        ? `Deuda preexistente registrada: ${tempDebt.name} (${formatUsd(payload.amountUsd)}${currencyNote})`
        : `Nueva deuda registrada: ${tempDebt.name} (${formatUsd(payload.amountUsd)}${currencyNote})`
      const newTx = appendLocalTx(txType, payload.amountUsd, txDesc, {
        currency: payload.currency,
        original_amount: payload.originalAmount,
      })
      const nextMonthly = [newTx, ...data.monthlyTransactions]
      const nextTransactions = [newTx, ...data.transactions].slice(0, 80)
      const nextMetrics = computeLifeMetrics(data.assets, updatedDebts, nextMonthly, {
        bankBalanceUsd,
        cashBalanceUsd,
      })

      if (!payload.isInitialDebt) {
        setFinancialHealth((h) => Math.max(5, h - 10))
      }
      setData((prev) => ({
        ...prev,
        profile: { ...prev.profile, net_worth: nextMetrics.netWorth },
        debts: updatedDebts,
        transactions: nextTransactions,
        monthlyTransactions: nextMonthly,
        progression: buildRealProgression(prev.snapshots, {
          liquidityUsd: nextMetrics.totalLiquidity,
          assetsUsd: nextMetrics.totalAssets,
          debtsUsd: nextMetrics.totalDebt,
          netWorthUsd: nextMetrics.netWorth,
        }),
      }))

      triggerEventFeedback('warning', `Deuda: ${formatUsd(payload.amountUsd)}`)
      showToast({
        tone: 'warning',
        title: `Deuda registrada: ${tempDebt.name}`,
        subtitle: `Saldo pendiente ${formatUsd(payload.amountUsd)}${currencyNote}`,
      })

      if (canPersistToDb) {
        setSyncing(true)
        try {
          const inserted = await insertDebtRow(activeUserId, {
            name: tempDebt.name,
            total_amount: tempDebt.total_amount,
            debt_category: debtCategory,
            currency: payload.currency,
            original_amount: payload.originalAmount,
          })
          if (inserted) {
            setData((prev) => ({
              ...prev,
              debts: prev.debts.map((d) => (d.id === tempDebt.id ? inserted : d)),
            }))
          }
          await Promise.all([
            syncProfileProgress(activeUserId, {
              net_worth: nextMetrics.netWorth,
            }),
            insertTransactionRow(activeUserId, {
              type: txType,
              amount: payload.amountUsd,
              description: txDesc,
              currency: payload.currency,
              original_amount: payload.originalAmount,
            }),
            upsertDailyFinancialSnapshot(activeUserId, {
              liquidityUsd: nextMetrics.totalLiquidity,
              assetsUsd: nextMetrics.totalAssets,
              debtsUsd: nextMetrics.totalDebt,
              netWorthUsd: nextMetrics.netWorth,
            }),
          ])
        } catch (err) {
          console.error('Error sincronizando nueva deuda:', err)
        } finally {
          setSyncing(false)
        }
      }
      return
    }

    if (mode === 'debt-increase' && payload.debtId) {
      const target = data.debts.find((d) => d.id === payload.debtId)
      if (!target) return
      const nextTotal = Math.round((Number(target.total_amount) + payload.amountUsd) * 100) / 100
      const updatedDebts = data.debts.map((d) =>
        d.id === target.id ? { ...d, total_amount: nextTotal, is_active: true } : d,
      )
      const reason = payload.label.trim() || 'Nuevo cargo'
      const txDesc = `+${formatUsd(payload.amountUsd)}${currencyNote} Cargo sumado a ${target.name} (${reason})`
      const newTx = appendLocalTx('debt_increase', payload.amountUsd, txDesc, {
        currency: payload.currency,
        original_amount: payload.originalAmount,
        payment_source: 'card',
      })
      const nextMonthly = [newTx, ...data.monthlyTransactions]
      const nextTransactions = [newTx, ...data.transactions].slice(0, 80)
      const nextMetrics = computeLifeMetrics(data.assets, updatedDebts, nextMonthly, {
        bankBalanceUsd,
        cashBalanceUsd,
      })

      setFinancialHealth((h) => Math.max(5, h - 10))
      setData((prev) => ({
        ...prev,
        profile: { ...prev.profile, net_worth: nextMetrics.netWorth },
        debts: updatedDebts,
        transactions: nextTransactions,
        monthlyTransactions: nextMonthly,
        progression: buildRealProgression(prev.snapshots, {
          liquidityUsd: nextMetrics.totalLiquidity,
          assetsUsd: nextMetrics.totalAssets,
          debtsUsd: nextMetrics.totalDebt,
          netWorthUsd: nextMetrics.netWorth,
        }),
      }))

      setPaymentEffect({
        id: Date.now(),
        debtId: target.id,
        amount: payload.amountUsd,
        kind: 'increase',
      })
      setTimeout(() => setPaymentEffect(null), 1200)
      triggerEventFeedback('warning', `+${formatUsd(payload.amountUsd)} en ${target.name}`)
      showToast({
        tone: 'warning',
        title: `Cargo sumado: +${formatUsd(payload.amountUsd)}`,
        subtitle: `${target.name} (${reason}) · Sin descontar tu caja`,
      })

      if (canPersistToDb) {
        setSyncing(true)
        try {
          await Promise.all([
            updateDebtRow(target.id, { total_amount: nextTotal, is_active: true }),
            syncProfileProgress(activeUserId, { net_worth: nextMetrics.netWorth }),
            insertTransactionRow(activeUserId, {
              type: 'debt_increase',
              amount: payload.amountUsd,
              description: txDesc,
              currency: payload.currency,
              original_amount: payload.originalAmount,
              payment_source: 'card',
            }),
            upsertDailyFinancialSnapshot(activeUserId, {
              liquidityUsd: nextMetrics.totalLiquidity,
              assetsUsd: nextMetrics.totalAssets,
              debtsUsd: nextMetrics.totalDebt,
              netWorthUsd: nextMetrics.netWorth,
            }),
          ])
        } catch (err) {
          console.error('Error sincronizando cargo en deuda:', err)
        } finally {
          setSyncing(false)
        }
      }
      return
    }

    if (mode === 'income') {
      const account = payload.liquidityAccount ?? 'bank'
      const xpGain = Math.max(25, Math.round(payload.amountUsd * 0.2))
      const { level: nextLevel, xp: nextXp, leveledUp } = applyXpProgression(
        data.profile.current_level,
        data.profile.current_xp,
        xpGain,
      )
      const updatedProfile = applyLiquidityDelta(data.profile, account, payload.amountUsd)
      const source = payload.label.trim() || 'Ingreso extra'
      const accLabel = account === 'bank' ? 'Banco' : 'Efectivo'
      const txDesc = `+${formatUsd(payload.amountUsd)}${currencyNote} Ingreso (${accLabel}) · ${source} (+${xpGain} experiencia)`
      const newTx = appendLocalTx('extra_income', payload.amountUsd, txDesc, {
        currency: payload.currency,
        original_amount: payload.originalAmount,
        payment_source: account,
      })
      const nextMonthly = [newTx, ...data.monthlyTransactions]
      const nextTransactions = [newTx, ...data.transactions].slice(0, 80)
      const nextMetrics = computeLifeMetrics(data.assets, data.debts, nextMonthly, {
        bankBalanceUsd: updatedProfile.bank_balance_usd,
        cashBalanceUsd: updatedProfile.cash_balance_usd,
      })

      setData((prev) => ({
        ...prev,
        profile: {
          ...updatedProfile,
          current_level: nextLevel,
          current_xp: nextXp,
          net_worth: nextMetrics.netWorth,
        },
        transactions: nextTransactions,
        monthlyTransactions: nextMonthly,
        progression: buildRealProgression(prev.snapshots, {
          liquidityUsd: nextMetrics.totalLiquidity,
          assetsUsd: nextMetrics.totalAssets,
          debtsUsd: nextMetrics.totalDebt,
          netWorthUsd: nextMetrics.netWorth,
        }),
      }))

      triggerEventFeedback(
        leveledUp ? 'levelUp' : 'positive',
        `+${formatUsd(payload.amountUsd)} · +${xpGain} exp.`,
      )
      showToast({
        tone: leveledUp ? 'levelUp' : 'income',
        title: `Ingreso registrado: +${formatUsd(payload.amountUsd)}`,
        subtitle: `${source} (${accLabel}) · +${xpGain} experiencia`,
      })

      if (canPersistToDb) {
        setSyncing(true)
        try {
          await Promise.all([
            insertTransactionRow(activeUserId, {
              type: 'extra_income',
              amount: payload.amountUsd,
              description: txDesc,
              currency: payload.currency,
              original_amount: payload.originalAmount,
              payment_source: account,
            }),
            syncProfileProgress(activeUserId, {
              current_level: nextLevel,
              current_xp: nextXp,
              bank_balance_usd: updatedProfile.bank_balance_usd,
              cash_balance_usd: updatedProfile.cash_balance_usd,
              net_worth: nextMetrics.netWorth,
            }),
            upsertDailyFinancialSnapshot(activeUserId, {
              liquidityUsd: nextMetrics.totalLiquidity,
              assetsUsd: nextMetrics.totalAssets,
              debtsUsd: nextMetrics.totalDebt,
              netWorthUsd: nextMetrics.netWorth,
            }),
          ])
        } catch (err) {
          console.error('Error sincronizando ingreso:', err)
        } finally {
          setSyncing(false)
        }
      }
      return
    }

    if (mode === 'expense') {
      const source = payload.expenseSource ?? 'bank'
      const reason = payload.label.trim() || 'Gasto cotidiano'
      const impact = Math.min(18, Math.max(5, Math.round(payload.amountUsd / 3)))
      const acc = applyExpenseAccounting({
        profile: data.profile,
        debts: data.debts,
        amountUsd: payload.amountUsd,
        source,
        cardDebtId: payload.cardDebtId,
      })
      const targetCard = acc.usedCard
        ? acc.debts.find((d) => d.id === payload.cardDebtId)
        : undefined
      const sourceLabel = acc.usedCard
        ? `Tarjeta: ${targetCard?.name ?? 'Crédito'}`
        : source === 'cash'
          ? 'Efectivo'
          : 'Banco'
      const txType: TransactionType = acc.usedCard ? 'card_expense' : 'ant_expense'
      const txDesc = `-${formatUsd(payload.amountUsd)}${currencyNote} Gasto (${sourceLabel}) · ${reason}`
      const newTx = appendLocalTx(txType, payload.amountUsd, txDesc, {
        currency: payload.currency,
        original_amount: payload.originalAmount,
        payment_source: source,
      })
      const nextMonthly = [newTx, ...data.monthlyTransactions]
      const nextTransactions = [newTx, ...data.transactions].slice(0, 80)
      const nextMetrics = computeLifeMetrics(data.assets, acc.debts, nextMonthly, {
        bankBalanceUsd: acc.profile.bank_balance_usd,
        cashBalanceUsd: acc.profile.cash_balance_usd,
      })

      setFinancialHealth((h) => Math.max(5, h - impact))
      setData((prev) => ({
        ...prev,
        profile: { ...acc.profile, net_worth: nextMetrics.netWorth },
        debts: acc.debts,
        transactions: nextTransactions,
        monthlyTransactions: nextMonthly,
        progression: buildRealProgression(prev.snapshots, {
          liquidityUsd: nextMetrics.totalLiquidity,
          assetsUsd: nextMetrics.totalAssets,
          debtsUsd: nextMetrics.totalDebt,
          netWorthUsd: nextMetrics.netWorth,
        }),
      }))

      triggerEventFeedback('warning', `-${formatUsd(payload.amountUsd)} · -${impact} salud`)
      showToast({
        tone: 'warning',
        title: `Gasto registrado: -${formatUsd(payload.amountUsd)}`,
        subtitle: `${reason} (${sourceLabel})`,
      })

      if (canPersistToDb) {
        setSyncing(true)
        try {
          const ops: Array<Promise<unknown>> = [
            insertTransactionRow(activeUserId, {
              type: txType,
              amount: payload.amountUsd,
              description: txDesc,
              currency: payload.currency,
              original_amount: payload.originalAmount,
              payment_source: source,
            }),
            syncProfileProgress(activeUserId, {
              bank_balance_usd: acc.profile.bank_balance_usd,
              cash_balance_usd: acc.profile.cash_balance_usd,
              net_worth: nextMetrics.netWorth,
            }),
            upsertDailyFinancialSnapshot(activeUserId, {
              liquidityUsd: nextMetrics.totalLiquidity,
              assetsUsd: nextMetrics.totalAssets,
              debtsUsd: nextMetrics.totalDebt,
              netWorthUsd: nextMetrics.netWorth,
            }),
          ]
          if (acc.usedCard && targetCard) {
            ops.push(
              updateDebtRow(targetCard.id, {
                total_amount: targetCard.total_amount,
                is_active: true,
              }),
            )
          }
          await Promise.all(ops)
        } catch (err) {
          console.error('Error sincronizando gasto:', err)
        } finally {
          setSyncing(false)
        }
      }
    }
  }

  // 6. EDICIÓN Y BAJA DE ACTIVOS
  const handleUpdateAssetValue = async (assetId: string, newValue: number) => {
    const target = data.assets.find((a) => a.id === assetId)
    if (!target) return
    const updatedAssets = data.assets.map((a) =>
      a.id === assetId ? { ...a, value_amount: newValue } : a,
    )
    const txDesc = `Valuación actualizada: ${target.name} → ${formatUsd(newValue)}`
    const newTx = appendLocalTx('asset_updated', newValue, txDesc)
    const nextMonthly = [newTx, ...data.monthlyTransactions]
    const nextTransactions = [newTx, ...data.transactions].slice(0, 80)
    const nextMetrics = computeLifeMetrics(updatedAssets, data.debts, nextMonthly, {
      bankBalanceUsd,
      cashBalanceUsd,
    })

    setData((prev) => ({
      ...prev,
      profile: { ...prev.profile, net_worth: nextMetrics.netWorth },
      assets: updatedAssets,
      transactions: nextTransactions,
      monthlyTransactions: nextMonthly,
      progression: buildRealProgression(prev.snapshots, {
        liquidityUsd: nextMetrics.totalLiquidity,
        assetsUsd: nextMetrics.totalAssets,
        debtsUsd: nextMetrics.totalDebt,
        netWorthUsd: nextMetrics.netWorth,
      }),
    }))

    if (canPersistToDb) {
      setSyncing(true)
      try {
        await Promise.all([
          updateAssetRow(assetId, newValue),
          syncProfileProgress(activeUserId, { net_worth: nextMetrics.netWorth }),
          insertTransactionRow(activeUserId, {
            type: 'asset_updated',
            amount: newValue,
            description: txDesc,
          }),
          upsertDailyFinancialSnapshot(activeUserId, {
            liquidityUsd: nextMetrics.totalLiquidity,
            assetsUsd: nextMetrics.totalAssets,
            debtsUsd: nextMetrics.totalDebt,
            netWorthUsd: nextMetrics.netWorth,
          }),
        ])
      } catch (err) {
        console.error('Error actualizando activo:', err)
      } finally {
        setSyncing(false)
      }
    }
  }

  const handleDeleteAsset = async (assetId: string) => {
    const target = data.assets.find((a) => a.id === assetId)
    if (!target) return
    const updatedAssets = data.assets.filter((a) => a.id !== assetId)
    const txDesc = `Activo quitado: ${target.name} (-${formatUsd(target.value_amount)})`
    const newTx = appendLocalTx('asset_removed', target.value_amount, txDesc)
    const nextMonthly = [newTx, ...data.monthlyTransactions]
    const nextTransactions = [newTx, ...data.transactions].slice(0, 80)
    const nextMetrics = computeLifeMetrics(updatedAssets, data.debts, nextMonthly, {
      bankBalanceUsd,
      cashBalanceUsd,
    })

    setData((prev) => ({
      ...prev,
      profile: { ...prev.profile, net_worth: nextMetrics.netWorth },
      assets: updatedAssets,
      transactions: nextTransactions,
      monthlyTransactions: nextMonthly,
      progression: buildRealProgression(prev.snapshots, {
        liquidityUsd: nextMetrics.totalLiquidity,
        assetsUsd: nextMetrics.totalAssets,
        debtsUsd: nextMetrics.totalDebt,
        netWorthUsd: nextMetrics.netWorth,
      }),
    }))

    if (canPersistToDb) {
      setSyncing(true)
      try {
        await Promise.all([
          deleteAssetRow(assetId),
          syncProfileProgress(activeUserId, { net_worth: nextMetrics.netWorth }),
          insertTransactionRow(activeUserId, {
            type: 'asset_removed',
            amount: target.value_amount,
            description: txDesc,
          }),
          upsertDailyFinancialSnapshot(activeUserId, {
            liquidityUsd: nextMetrics.totalLiquidity,
            assetsUsd: nextMetrics.totalAssets,
            debtsUsd: nextMetrics.totalDebt,
            netWorthUsd: nextMetrics.netWorth,
          }),
        ])
      } catch (err) {
        console.error('Error eliminando activo:', err)
      } finally {
        setSyncing(false)
      }
    }
  }

  const handleResetWeek = async () => {
    setEnergyPct((prev) => Math.max(50, prev - 15))
    const txDesc = `Nueva semana SportClub iniciada (0/${WEEKLY_WORKOUT_GOAL} sesiones)`
    const newTx = appendLocalTx('workout_checkin', 0, txDesc)
    setData((prev) => ({
      ...prev,
      physical: { ...prev.physical, sportclub_sessions_week: 0 },
      transactions: [newTx, ...prev.transactions].slice(0, 80),
      monthlyTransactions: [newTx, ...prev.monthlyTransactions],
    }))

    if (canPersistToDb) {
      try {
        await updatePhysicalStatsRow(data.physical.id, { sportclub_sessions_week: 0 })
      } catch (err) {
        console.error('Error reiniciando semana física:', err)
      }
    }
  }

  const handleUpdateWeight = async (currentKg: number, targetKg: number) => {
    const txDesc = `Peso actualizado: ${currentKg.toFixed(1)} kg (Objetivo: ${targetKg.toFixed(1)} kg)`
    const newTx = appendLocalTx('weight_update', currentKg, txDesc)
    setData((prev) => ({
      ...prev,
      physical: { ...prev.physical, weight_kg: currentKg, target_weight_kg: targetKg },
      transactions: [newTx, ...prev.transactions].slice(0, 80),
      monthlyTransactions: [newTx, ...prev.monthlyTransactions],
    }))
    showToast({
      tone: 'habit',
      title: `Peso actualizado: ${currentKg.toFixed(1)} kg`,
      subtitle: `Objetivo en ${targetKg.toFixed(1)} kg`,
    })

    if (canPersistToDb) {
      setSyncing(true)
      try {
        await Promise.all([
          updatePhysicalStatsRow(data.physical.id, {
            weight_kg: currentKg,
            target_weight_kg: targetKg,
          }),
          insertTransactionRow(activeUserId, {
            type: 'weight_update',
            amount: currentKg,
            description: txDesc,
          }),
        ])
      } catch (err) {
        console.error('Error actualizando peso:', err)
      } finally {
        setSyncing(false)
      }
    }
  }

  if (strictAuthEnabled && !isSandbox && authBlockReason) {
    return (
      <AuthGatePanel
        reason={authBlockReason}
        onSignedIn={() => setAuthRefreshNonce((n) => n + 1)}
      />
    )
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#0f1115] text-slate-100">
      <TopBar
        availableMoney={metrics.availableMoney}
        totalDebt={metrics.totalDebt}
        netWorth={metrics.netWorth}
        syncing={syncing}
        dbConnected={dbConnected}
        isSandbox={isSandbox}
        canSignOut={Boolean(strictAuthEnabled && authenticatedOwnerId && !isSandbox)}
        onSignOut={handleSignOut}
        onOpenInitialSetup={() => setInitialSetupOpen(true)}
        onOpenIncome={() => setQuickModal({ mode: 'income', targetDebt: null })}
        onOpenExpense={() => setQuickModal({ mode: 'expense', targetDebt: null })}
        onOpenAddDebt={() => setQuickModal({ mode: 'debt', targetDebt: null })}
      />

      {/* Aviso de Preview aislada (cero escrituras en producción) */}
      {isSandbox && (
        <div className="border-b border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-center font-mono-num text-[11px] leading-snug text-amber-200 sm:px-4">
          <span className="inline-flex flex-wrap items-center justify-center gap-1.5">
            <FlaskConical className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span>
              Entorno de Preview aislado con datos sintéticos · Ninguna acción modifica tu base de producción.
            </span>
          </span>
        </div>
      )}

      {/* Aviso de carga inicial / error de sincronización */}
      {initialLoading && (
        <div className="border-b border-white/[0.06] bg-[#14171e] px-4 py-2 text-center font-mono-num text-[11px] text-slate-300">
          <span className="inline-flex items-center gap-2">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#00e5ff]" />
            Cargando estado financiero...
          </span>
        </div>
      )}

      {syncError && (
        <div className="border-b border-[#ff2e55]/30 bg-[#ff2e55]/10 px-4 py-2 text-center font-mono-num text-[11px] text-[#ff8aa0]">
          {syncError}
        </div>
      )}

      {/* Notificación flotante */}
      {toast && (
        <div className="animate-toast-in fixed bottom-5 left-4 right-4 z-40 sm:left-auto sm:right-5 sm:max-w-sm">
          <div
            className={`flex items-start gap-3 rounded-xl border px-4 py-3 shadow-[0_14px_40px_rgba(0,0,0,0.85)] backdrop-blur-md ${
              toast.tone === 'warning'
                ? 'border-[#ff2e55]/65 bg-[#1b0e13]/95 text-[#ff6b85]'
                : toast.tone === 'habit'
                  ? 'border-sky-400/60 bg-[#0d1722]/95 text-sky-300'
                  : toast.tone === 'positive' || toast.tone === 'levelUp'
                    ? 'border-[#00ff9d]/60 bg-[#0d1917]/95 text-[#00ff9d]'
                    : 'border-[#00e5ff]/45 bg-[#0f1720]/95 text-[#00e5ff]'
            }`}
          >
            <div className="mt-0.5 shrink-0">
              {toast.tone === 'levelUp' ? (
                <Sparkles className="h-4 w-4" />
              ) : toast.tone === 'habit' ? (
                <Dumbbell className="h-4 w-4" />
              ) : toast.tone === 'warning' ? (
                <AlertTriangle className="h-4 w-4 text-[#ff2e55]" />
              ) : toast.tone === 'income' ? (
                <TrendingUp className="h-4 w-4" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
            </div>
            <div>
              <p className="font-mono-num text-xs font-bold">{toast.title}</p>
              <p className="mt-0.5 text-[11px] text-slate-300">{toast.subtitle}</p>
            </div>
          </div>
        </div>
      )}

      {/* JERARQUÍA DEL DASHBOARD (ESCRITORIO Y MÓVIL):
          1. CHICHA y progresión financiera
          2. Dinero disponible y patrimonio neto
          3. Ingresos y gastos
          4. Deudas
          5. Activos
          6. Evolución financiera (snapshots reales)
          7. Historial de movimientos
          8. Estado físico y hábitos (siempre al final)
      */}
      <main className="mx-auto max-w-[1440px] space-y-6 px-3 py-5 sm:px-6 lg:py-7">
        {/* 1 & 2. PERSONAJE CHICHA, PROGRESIÓN FINANCIERA, DINERO DISPONIBLE Y PATRIMONIO NETO */}
        <HeroSection
          profile={data.profile}
          chichaState={derivedChichaState}
          previewStateOverride={previewStateOverride}
          onPreviewStateChange={setPreviewStateOverride}
          showStatePreviewControls={showStatePreviewControls}
          onOpenInitialSetup={() => setInitialSetupOpen(true)}
          metrics={metrics}
          financialHealth={financialHealth}
          eventFeedback={eventFeedback}
        />

        {/* 3. INGRESOS Y GASTOS (FLUJO DE DINERO DEL MES) */}
        <CashFlowDeck
          totalIncome={metrics.monthlyIncome}
          totalExpenses={metrics.monthlyExpenses}
          onTriggerIncomePreset={handleTriggerIncomePreset}
          onTriggerExpensePreset={handleTriggerExpensePreset}
          onOpenCustomIncome={() => setQuickModal({ mode: 'income', targetDebt: null })}
          onOpenCustomExpense={() => setQuickModal({ mode: 'expense', targetDebt: null })}
        />

        {/* 4 & 5. DEUDAS Y ACTIVOS */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start">
          {/* 4. Deudas */}
          <section className="space-y-4 xl:col-span-7">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#ff2e55]/35 bg-[#ff2e55]/10 text-[#ff4d6d]">
                  <CreditCard className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-bold tracking-tight text-white sm:text-xl">
                      Deudas
                    </h2>
                    <span className="font-mono-num rounded-md border border-[#ff2e55]/35 bg-[#ff2e55]/10 px-2 py-0.5 text-[11px] font-bold text-[#ff5c7c]">
                      {activeDebts.length} {activeDebts.length === 1 ? 'activa' : 'activas'}
                    </span>
                  </div>
                  <p className="font-mono-num text-[11px] text-slate-400">
                    Deudas personales, tarjetas y préstamos · Cada pago descuenta caja y reduce saldo
                  </p>
                </div>
              </div>

              {activeDebts.length === 0 && data.debts.length > 0 && (
                <div className="flex items-center gap-2 rounded-xl border border-[#00ff9d]/40 bg-[#00ff9d]/10 px-3 py-1.5 font-mono-num text-xs font-semibold text-[#00ff9d]">
                  <ShieldCheck className="h-4 w-4" />
                  <span>Todas las deudas saldadas</span>
                </div>
              )}
            </div>

            {orderedDebts.length === 0 ? (
              <div className="neu-panel rounded-2xl p-6 text-center text-sm text-slate-400">
                No tenés deudas registradas. Podés sumar una desde el botón{' '}
                <strong className="text-slate-200">&quot;Nueva deuda&quot;</strong> en la barra superior.
              </div>
            ) : (
              <div className="space-y-3.5">
                {orderedDebts.map((debt) => (
                  <DebtCard
                    key={debt.id}
                    debt={debt}
                    onPayDebt={(target) => setSelectedDebt(target)}
                    onIncreaseDebt={(target) =>
                      setQuickModal({ mode: 'debt-increase', targetDebt: target })
                    }
                    paymentEffect={paymentEffect}
                  />
                ))}
              </div>
            )}
          </section>

          {/* 5. Activos */}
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

        {/* 6 & 7. EVOLUCIÓN FINANCIERA E HISTORIAL DE MOVIMIENTOS */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <ProgressionChart data={data.progression} />
          </div>
          <div className="lg:col-span-5">
            <MovementLog entries={data.transactions} />
          </div>
        </div>

        {/* 8. ESTADO FÍSICO Y HÁBITOS (SIEMPRE AL FINAL) */}
        <PhysicalStatusPanel
          physical={data.physical}
          energyPct={energyPct}
          onTriggerHabit={handleTriggerHabit}
          onResetWeek={handleResetWeek}
          onUpdateWeight={handleUpdateWeight}
        />
      </main>

      <InitialSetupModal
        open={initialSetupOpen}
        initialBankUsd={bankBalanceUsd}
        initialCashUsd={cashBalanceUsd}
        initialRate={usdArsRate}
        onClose={() => setInitialSetupOpen(false)}
        onSave={handleSaveInitialBalances}
      />

      <PayDebtModal
        debt={selectedDebt}
        bankBalanceUsd={bankBalanceUsd}
        cashBalanceUsd={cashBalanceUsd}
        onClose={() => setSelectedDebt(null)}
        onConfirm={handleConfirmDebtPayment}
      />

      <QuickEventModal
        mode={quickModal.mode}
        targetDebt={quickModal.targetDebt}
        activeDebts={activeDebts}
        usdArsRate={usdArsRate}
        onClose={() => setQuickModal({ mode: null, targetDebt: null })}
        onSubmit={handleQuickSubmit}
      />
    </div>
  )
}
