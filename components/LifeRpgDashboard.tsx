'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Dumbbell,
  FlaskConical,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import AssetsPanel from '@/components/AssetsPanel'
import SecretAccessTerminal, {
  type TerminalSessionTokens,
} from '@/components/SecretAccessTerminal'
import CashFlowDeck from '@/components/CashFlowDeck'
import DebtCard from '@/components/DebtCard'
import HeroSection from '@/components/HeroSection'
import InitialSetupModal from '@/components/InitialSetupModal'
import JobsPanel, { type SaveJobPayload } from '@/components/JobsPanel'
import MovementLog from '@/components/MovementLog'
import PayDebtModal from '@/components/PayDebtModal'
import PhysicalStatusPanel from '@/components/PhysicalStatusPanel'
import ProgressionChart from '@/components/ProgressionChart'
import QuickEventModal, {
  type QuickEventPayload,
  type QuickEventPrefill,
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
  createClientTxId,
  deleteAssetRow,
  deleteCustomHabitRow,
  deleteExpenseTemplateRow,
  deleteIncomeSourceRow,
  deleteUserJobRow,
  deleteUserProjectRow,
  fetchSupabaseDashboard,
  hydrateBrowserSupabaseSession,
  insertCustomHabitRow,
  insertExpenseTemplateRow,
  insertIncomeSourceRow,
  insertTransactionRow,
  insertUserJobRow,
  insertUserProjectRow,
  isAuthSessionExpiredError,
  persistAssetAdditionAtomic,
  persistDebtCreationAtomic,
  persistDebtPaymentAtomic,
  persistDebtPriorityOrder,
  persistExpenseAtomic,
  persistIncomeAtomic,
  persistInitialBalancesAtomic,
  syncProfileProgress,
  updateAssetRow,
  updateCustomHabitRow,
  updateDebtRow,
  updateExpenseTemplateRow,
  updateIncomeSourceRow,
  updatePhysicalStatsRow,
  updateUserJobRow,
  updateUserProjectRow,
  upsertDailyFinancialSnapshot,
} from '@/lib/lifeRpgService'
import {
  DEMO_USER_ID,
  WEEKLY_WORKOUT_GOAL,
  applyAssetAdditionAccounting,
  applyDebtPaymentAccounting,
  applyExpenseAccounting,
  applyLiquidityDelta,
  applyXpProgression,
  buildRealProgression,
  calculatePaymentXp,
  computeFinancialHealthScore,
  computeLifeMetrics,
  createEmptyDashboardSnapshot,
  deriveChichaState,
  formatArs,
  formatCurrencyAmount,
  formatUsd,
  getNextDebtPriorityOrder,
  hasSimilarIncomeSource,
  isDebtActive,
  isRegisteredNumber,
  moveActiveDebtByOffset,
  reorderActiveDebts,
  sortActiveDebtsByPriority,
} from '@/lib/rpgLogic'
import type {
  CurrencyCode,
  CustomHabitRow,
  DashboardSnapshot,
  DebtPaymentSource,
  DebtRow,
  ExpenseTemplateRow,
  IncomeSourceRow,
  RecurrenceFrequency,
  TransactionRow,
  TransactionType,
  UserJobRow,
  UserProjectRow,
} from '@/types/database'
import {
  getSupabaseClient,
  isIsolatedPreviewMode,
  isSupabaseConfigured,
} from '@/utils/supabase/client'

const LEGACY_FALLBACK_USER_ID = DEMO_USER_ID
const SANDBOX_STORAGE_KEY = 'debt_slayer_sandbox_v1'

interface ToastState {
  id: number
  tone: 'positive' | 'levelUp' | 'habit' | 'warning' | 'income'
  title: string
  subtitle: string
}

export default function LifeRpgDashboard() {
  const [data, setData] = useState<DashboardSnapshot>(() => createEmptyDashboardSnapshot())
  const [healthSessionDelta, setHealthSessionDelta] = useState(0)
  const [energyPct, setEnergyPct] = useState<number | null>(null)
  const [isSandbox, setIsSandbox] = useState(false)
  const [dbConnected, setDbConnected] = useState(false)
  const [authenticatedOwnerId, setAuthenticatedOwnerId] = useState<string | null>(null)
  const [authBlockReason, setAuthBlockReason] = useState<
    'unauthenticated' | 'not_owner' | 'legacy_fixed_id_forbidden' | null
  >(() => (isStrictSupabaseAuthEnabled() ? 'unauthenticated' : null))
  const [authRefreshNonce, setAuthRefreshNonce] = useState(0)
  const [previewTerminalOpen, setPreviewTerminalOpen] = useState(false)
  const [initialLoading, setInitialLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [syncError, setSyncError] = useState<string | null>(null)

  const [initialSetupOpen, setInitialSetupOpen] = useState(false)
  const [selectedDebt, setSelectedDebt] = useState<DebtRow | null>(null)
  const [draggingDebtId, setDraggingDebtId] = useState<string | null>(null)
  const [dragOverDebtId, setDragOverDebtId] = useState<string | null>(null)
  const [quickModal, setQuickModal] = useState<{
    mode: QuickModalMode
    targetDebt: DebtRow | null
    prefill?: QuickEventPrefill | null
  }>({ mode: null, targetDebt: null, prefill: null })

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
  const opInFlightRef = useRef(false)
  const sandboxHydratedRef = useRef(false)
  const sandboxDirtyRef = useRef(false)

  const markSandboxDirty = useCallback(() => {
    if (isSandbox) sandboxDirtyRef.current = true
  }, [isSandbox])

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

  // Hidratación segura:
  // - En Preview / Sandbox inicia una partida completamente vacía y aislada (sin tocar producción).
  //   Si el usuario creó datos en la Preview, persisten tras recargar vía SANDBOX_STORAGE_KEY hasta pulsar "Reiniciar vacía".
  // - En Producción carga exclusivamente los datos persistidos en Supabase, sin recurrir a datos sintéticos ni localStorage.
  // - Si NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH=true, exige sesión persistente válida del propietario (auth.uid()).
  useEffect(() => {
    const isolated = isIsolatedPreviewMode()
    setIsSandbox(isolated)

    if (isolated) {
      let restored = false
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search)
        if (params.get('terminal') === '1') {
          setPreviewTerminalOpen(true)
        }
        try {
          const raw = window.localStorage.getItem(SANDBOX_STORAGE_KEY)
          if (raw) {
            const parsed = JSON.parse(raw) as {
              data?: Partial<DashboardSnapshot>
              energyPct?: number | null
              healthSessionDelta?: number
            }
            if (parsed && parsed.data) {
              const empty = createEmptyDashboardSnapshot()
              setData({
                ...empty,
                ...parsed.data,
                incomeSources: parsed.data.incomeSources ?? [],
                projects: parsed.data.projects ?? [],
                jobs: parsed.data.jobs ?? [],
                expenseTemplates: parsed.data.expenseTemplates ?? [],
                customHabits: parsed.data.customHabits ?? [],
              })
              setEnergyPct(parsed.energyPct ?? null)
              setHealthSessionDelta(Number(parsed.healthSessionDelta ?? 0) || 0)
              restored = true
            }
          }
        } catch {
          // Si localStorage está corrupto o bloqueado, arranca limpio
        }
      }
      if (!restored) {
        setData(createEmptyDashboardSnapshot())
        setEnergyPct(null)
        setHealthSessionDelta(0)
      }
      sandboxHydratedRef.current = true
      setDbConnected(false)
      setAuthBlockReason(null)
      setInitialLoading(false)
      return
    }

    if (!isSupabaseConfigured()) {
      setData(createEmptyDashboardSnapshot())
      setEnergyPct(null)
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
          if (
            typeof window !== 'undefined' &&
            window.location.hash.includes('type=recovery')
          ) {
            if (active) {
              setAuthenticatedOwnerId(null)
              setDbConnected(false)
              setAuthBlockReason('unauthenticated')
            }
            return
          }
          if (!client) {
            if (active) {
              setAuthenticatedOwnerId(null)
              setDbConnected(false)
              setAuthBlockReason('unauthenticated')
            }
            return
          }

          // Verificar sesión real del lado servidor mediante cookie HttpOnly (jamás localStorage)
          let verifiedUserId: string | null = null
          try {
            const sessionRes = await fetch('/api/auth/session', {
              method: 'GET',
              credentials: 'same-origin',
              cache: 'no-store',
            })
            const sessionJson = (await sessionRes.json().catch(() => ({}))) as {
              authenticated?: boolean
              userId?: string
              accessToken?: string
              refreshToken?: string
              reason?: 'unauthenticated' | 'not_owner' | 'legacy_fixed_id_forbidden'
            }

            if (
              sessionRes.ok &&
              sessionJson.authenticated &&
              sessionJson.userId &&
              sessionJson.accessToken &&
              sessionJson.refreshToken
            ) {
              const { data: setSessionData, error: setSessionError } =
                await client.auth.setSession({
                  access_token: sessionJson.accessToken,
                  refresh_token: sessionJson.refreshToken,
                })
              if (!setSessionError) {
                const check = validateOwnerSession(setSessionData.user, { isSandbox: isolated })
                if (check.authorized && check.userId) {
                  verifiedUserId = check.userId
                } else if (active && check.reason !== 'sandbox_isolated' && check.reason !== 'ok') {
                  setAuthenticatedOwnerId(null)
                  setDbConnected(false)
                  setAuthBlockReason(check.reason)
                  return
                }
              }
            } else if (active) {
              setAuthenticatedOwnerId(null)
              setDbConnected(false)
              setAuthBlockReason(sessionJson.reason ?? 'unauthenticated')
              return
            }
          } catch {
            if (active) {
              setAuthenticatedOwnerId(null)
              setDbConnected(false)
              setAuthBlockReason('unauthenticated')
            }
            return
          }

          if (!verifiedUserId) {
            if (active) {
              setAuthenticatedOwnerId(null)
              setDbConnected(false)
              setAuthBlockReason('unauthenticated')
            }
            return
          }

          targetUserId = verifiedUserId
          if (active) {
            setAuthenticatedOwnerId(verifiedUserId)
            setAuthBlockReason(null)
          }
        }

        const snapshot = await fetchSupabaseDashboard(targetUserId)
        if (!active) return
        setData(snapshot)
        const hasPhysicalActivity =
          snapshot.physical.sportclub_sessions_week !== null ||
          snapshot.transactions.some(
            (tx) => tx.type === 'workout_checkin' || tx.type === 'habit_xp',
          )
        setEnergyPct(
          hasPhysicalActivity
            ? Math.min(100, 35 + (snapshot.physical.sportclub_sessions_week ?? 0) * 15)
            : null,
        )
        setDbConnected(true)
      } catch (err) {
        console.error('Error al cargar datos de Supabase:', err)
        if (active) {
          setDbConnected(false)
          setSyncError(
            'No se pudo sincronizar con Supabase en este momento. Verificá tu conexión para cargar tus datos persistidos.',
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

  // Persistencia aislada en Preview/Sandbox SOLO tras acciones reales del usuario
  useEffect(() => {
    if (!isSandbox || !sandboxHydratedRef.current || !sandboxDirtyRef.current) return
    if (typeof window === 'undefined') return
    try {
      window.localStorage.setItem(
        SANDBOX_STORAGE_KEY,
        JSON.stringify({ data, energyPct, healthSessionDelta }),
      )
    } catch {
      // Ignorar cuota/privacidad de storage en preview
    }
  }, [isSandbox, data, energyPct, healthSessionDelta])

  const canPersistToDb = canPersistFinancialChange({
    isSandbox,
    dbConnected,
    strictAuthEnabled,
    authenticatedOwnerId,
  })
  const showStatePreviewControls =
    isSandbox || process.env.NODE_ENV === 'development'

  const rawBankArs = isRegisteredNumber(data.profile.bank_balance_ars)
    ? Number(data.profile.bank_balance_ars)
    : null
  const rawCashArs = isRegisteredNumber(data.profile.cash_balance_ars)
    ? Number(data.profile.cash_balance_ars)
    : null
  const rawBankUsd = isRegisteredNumber(data.profile.bank_balance_usd)
    ? Number(data.profile.bank_balance_usd)
    : null
  const rawCashUsd = isRegisteredNumber(data.profile.cash_balance_usd)
    ? Number(data.profile.cash_balance_usd)
    : null
  const rawUsdArsRate = isRegisteredNumber(data.profile.usd_ars_rate)
    ? Number(data.profile.usd_ars_rate)
    : null

  const metrics = computeLifeMetrics(data.assets, data.debts, data.monthlyTransactions, {
    bankBalanceArs: rawBankArs,
    cashBalanceArs: rawCashArs,
    bankBalanceUsd: rawBankUsd,
    cashBalanceUsd: rawCashUsd,
    usdArsRate: rawUsdArsRate,
  })
  const financialHealth = computeFinancialHealthScore(metrics, healthSessionDelta)
  const activeDebts = sortActiveDebtsByPriority(data.debts)
  const paidDebts = data.debts.filter((d) => !isDebtActive(d))
  const orderedDebts = [...activeDebts, ...paidDebts]

  const derivedChichaState = deriveChichaState({
    netWorth: metrics.netWorth,
    financialHealth,
    hasFinancialData: metrics.hasFinancialData,
    recentEvent: eventFeedback?.kind ?? null,
  })

  const appendLocalTx = (
    type: TransactionType,
    amount: number,
    description: string,
    extra?: {
      currency?: CurrencyCode
      original_amount?: number
      payment_source?: string
      project_id?: string | null
      job_id?: string | null
    },
  ): TransactionRow => ({
    id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    user_id: activeUserId || DEMO_USER_ID,
    type,
    amount,
    description,
    created_at: new Date().toISOString(),
    ...extra,
  })

  const handleTerminalAccessGranted = useCallback(async (tokens?: TerminalSessionTokens) => {
    if (tokens?.accessToken && tokens?.refreshToken) {
      const hydrated = await hydrateBrowserSupabaseSession({
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      })
      if (!hydrated.authorized || !hydrated.userId) {
        setAuthenticatedOwnerId(null)
        setDbConnected(false)
        setAuthBlockReason('unauthenticated')
        return
      }
      setAuthenticatedOwnerId(hydrated.userId)
      setAuthBlockReason(null)
      setAuthRefreshNonce((n) => n + 1)
      return
    }
    setAuthRefreshNonce((n) => n + 1)
  }, [])

  // Mantener vigente el JWT en memoria y bloquear inmediatamente si la sesión fue revocada
  useEffect(() => {
    if (!strictAuthEnabled || isSandbox || !authenticatedOwnerId) return
    let active = true

    const revalidateSession = async () => {
      try {
        const res = await fetch('/api/auth/session', {
          method: 'GET',
          credentials: 'same-origin',
          cache: 'no-store',
        })
        if (!active) return
        if (!res.ok) {
          setData(createEmptyDashboardSnapshot())
          setAuthenticatedOwnerId(null)
          setDbConnected(false)
          setAuthBlockReason('unauthenticated')
          return
        }
        const json = (await res.json().catch(() => ({}))) as {
          authenticated?: boolean
          accessToken?: string
          refreshToken?: string
        }
        if (json.authenticated && json.accessToken && json.refreshToken) {
          await hydrateBrowserSupabaseSession({
            accessToken: json.accessToken,
            refreshToken: json.refreshToken,
          })
        }
      } catch {
        // Error transitorio de red: la próxima operación validará nuevamente antes de escribir
      }
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void revalidateSession()
      }
    }

    const intervalId = window.setInterval(() => {
      void revalidateSession()
    }, 10 * 60 * 1000)

    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      active = false
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [strictAuthEnabled, isSandbox, authenticatedOwnerId])

  const handleSignOut = async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
      })
    } catch {
      // Continuar limpieza local de memoria aunque la red falle
    }
    const client = getSupabaseClient()
    if (client) {
      await client.auth.signOut().catch(() => {})
    }
    setData(createEmptyDashboardSnapshot())
    setAuthenticatedOwnerId(null)
    setDbConnected(false)
    setAuthBlockReason('unauthenticated')
  }

  const recoverSnapshotOnSyncError = async (contextLabel: string, err: unknown) => {
    console.error(`Error sincronizando ${contextLabel}:`, err)
    if (isAuthSessionExpiredError(err)) {
      setData(createEmptyDashboardSnapshot())
      setAuthenticatedOwnerId(null)
      setDbConnected(false)
      setAuthBlockReason('unauthenticated')
      return
    }
    setSyncError(
      `No se pudo guardar "${contextLabel}" en Supabase. Se recargó el estado consistente desde la base de datos.`,
    )
    if (canPersistToDb && activeUserId) {
      try {
        const fresh = await fetchSupabaseDashboard(activeUserId)
        setData(fresh)
      } catch (reloadErr) {
        console.error('Error recargando estado consistente:', reloadErr)
      }
    }
  }

  // 0. SALDOS INICIALES INDEPENDIENTES (ARS, USD y Cotización — sin contar como ingresos del mes)
  const handleSaveInitialBalances = async (payload: {
    bankBalanceArs: number | null
    cashBalanceArs: number | null
    bankBalanceUsd: number | null
    cashBalanceUsd: number | null
    usdArsRate: number | null
    note: string
  }) => {
    if (opInFlightRef.current) return
    markSandboxDirty()
    setInitialSetupOpen(false)
    const clientTxId = createClientTxId('init')
    const nextProfile = {
      ...data.profile,
      bank_balance_ars: payload.bankBalanceArs,
      cash_balance_ars: payload.cashBalanceArs,
      bank_balance_usd: payload.bankBalanceUsd,
      cash_balance_usd: payload.cashBalanceUsd,
      usd_ars_rate: payload.usdArsRate,
    }
    const nextMetrics = computeLifeMetrics(data.assets, data.debts, data.monthlyTransactions, {
      bankBalanceArs: payload.bankBalanceArs,
      cashBalanceArs: payload.cashBalanceArs,
      bankBalanceUsd: payload.bankBalanceUsd,
      cashBalanceUsd: payload.cashBalanceUsd,
      usdArsRate: payload.usdArsRate,
    })
    const newTx = appendLocalTx('initial_balance', nextMetrics.totalLiquidity, payload.note)
    const nextMonthly = [newTx, ...data.monthlyTransactions]
    const nextTransactions = [newTx, ...data.transactions].slice(0, 80)

    setData((prev) => ({
      ...prev,
      profile: {
        ...nextProfile,
        net_worth: nextMetrics.hasFinancialData ? nextMetrics.netWorth : null,
      },
      transactions: nextTransactions,
      monthlyTransactions: nextMonthly,
      progression: buildRealProgression(
        prev.snapshots,
        {
          liquidityUsd: nextMetrics.totalLiquidity,
          assetsUsd: nextMetrics.totalAssets,
          debtsUsd: nextMetrics.totalDebt,
          netWorthUsd: nextMetrics.netWorth,
        },
        nextMetrics.hasFinancialData,
      ),
    }))

    showToast({
      tone: 'income',
      title: 'Saldos disponibles actualizados',
      subtitle: 'Saldos ARS y USD independientes · Sin sumarse como ingresos del mes',
    })

    if (canPersistToDb) {
      opInFlightRef.current = true
      setSyncing(true)
      setSyncError(null)
      try {
        await persistInitialBalancesAtomic(activeUserId, {
          bankBalanceArs: payload.bankBalanceArs,
          cashBalanceArs: payload.cashBalanceArs,
          bankBalanceUsd: payload.bankBalanceUsd,
          cashBalanceUsd: payload.cashBalanceUsd,
          usdArsRate: payload.usdArsRate,
          totalAssets: nextMetrics.totalAssets,
          totalDebt: nextMetrics.totalDebt,
          netWorth: nextMetrics.netWorth,
          description: payload.note,
          clientTxId,
        })
      } catch (err) {
        await recoverSnapshotOnSyncError('saldos iniciales', err)
      } finally {
        setSyncing(false)
        opInFlightRef.current = false
      }
    }
  }

  // 1B. TRABAJOS ACTUALES (independiente de Proyectos; guardar/editar/finalizar/eliminar NUNCA genera ingresos)
  const handleSaveJob = async (payload: SaveJobPayload) => {
    markSandboxDirty()
    if (payload.id) {
      setData((prev) => ({
        ...prev,
        jobs: prev.jobs.map((j) =>
          j.id === payload.id
            ? {
                ...j,
                employer: payload.employer,
                role_title: payload.role_title,
                job_type: payload.job_type,
                expected_salary: payload.expected_salary,
                currency: payload.currency,
                frequency: payload.frequency,
                pay_day: payload.pay_day,
                start_date: payload.start_date,
                notes: payload.notes,
              }
            : j,
        ),
      }))
      showToast({
        tone: 'income',
        title: `Trabajo actualizado: ${payload.employer}`,
        subtitle: 'Guardado sin registrar cobro automático',
      })
      if (canPersistToDb) {
        try {
          await updateUserJobRow(payload.id, {
            employer: payload.employer,
            role_title: payload.role_title,
            job_type: payload.job_type,
            expected_salary: payload.expected_salary,
            currency: payload.currency,
            frequency: payload.frequency,
            pay_day: payload.pay_day,
            start_date: payload.start_date,
            notes: payload.notes,
          })
        } catch (err) {
          console.error('Error actualizando trabajo:', err)
        }
      }
      return
    }

    const tempJob: UserJobRow = {
      id: `job-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      user_id: activeUserId || DEMO_USER_ID,
      employer: payload.employer,
      role_title: payload.role_title,
      job_type: payload.job_type,
      expected_salary: payload.expected_salary,
      currency: payload.currency,
      frequency: payload.frequency,
      pay_day: payload.pay_day,
      start_date: payload.start_date,
      notes: payload.notes,
      status: 'active',
      created_at: new Date().toISOString(),
    }

    setData((prev) => ({ ...prev, jobs: [tempJob, ...prev.jobs] }))
    showToast({
      tone: 'income',
      title: `Trabajo agregado: ${payload.employer}`,
      subtitle: 'Usá "Registrar cobro" cuando percibas un sueldo real',
    })

    if (canPersistToDb) {
      try {
        const saved = await insertUserJobRow(activeUserId, {
          employer: payload.employer,
          role_title: payload.role_title,
          job_type: payload.job_type,
          expected_salary: payload.expected_salary,
          currency: payload.currency,
          frequency: payload.frequency,
          pay_day: payload.pay_day,
          start_date: payload.start_date,
          notes: payload.notes,
          status: 'active',
        })
        if (saved) {
          setData((prev) => ({
            ...prev,
            jobs: prev.jobs.map((j) => (j.id === tempJob.id ? saved : j)),
          }))
        }
      } catch (err) {
        console.error('Error guardando trabajo:', err)
      }
    }
  }

  const handleToggleJobStatus = async (job: UserJobRow) => {
    markSandboxDirty()
    const nextStatus = job.status === 'active' ? 'ended' : 'active'
    setData((prev) => ({
      ...prev,
      jobs: prev.jobs.map((j) => (j.id === job.id ? { ...j, status: nextStatus } : j)),
    }))
    showToast({
      tone: 'income',
      title:
        nextStatus === 'ended'
          ? `Trabajo finalizado: ${job.employer}`
          : `Trabajo reactivado: ${job.employer}`,
      subtitle: 'El historial de cobros registrados se conserva intacto',
    })
    if (canPersistToDb) {
      try {
        await updateUserJobRow(job.id, { status: nextStatus })
      } catch (err) {
        console.error('Error actualizando estado de trabajo:', err)
      }
    }
  }

  const handleDeleteJob = async (jobId: string) => {
    markSandboxDirty()
    setData((prev) => ({
      ...prev,
      jobs: prev.jobs.filter((j) => j.id !== jobId),
    }))
    showToast({
      tone: 'warning',
      title: 'Trabajo eliminado',
      subtitle: 'Los cobros ya confirmados permanecen en el historial',
    })
    if (canPersistToDb) {
      try {
        await deleteUserJobRow(jobId)
      } catch (err) {
        console.error('Error eliminando trabajo:', err)
      }
    }
  }

  const handleRecordJobPayment = (job: UserJobRow) => {
    const similar = hasSimilarIncomeSource(job, data.incomeSources)
    setQuickModal({
      mode: 'income',
      targetDebt: null,
      prefill: {
        label: `Sueldo · ${job.employer} (${job.role_title})`,
        amount: job.expected_salary,
        currency: job.currency,
        jobId: job.id,
        jobName: `${job.employer} — ${job.role_title}`,
        duplicateWarning: similar
          ? `Aviso anti-duplicado: ya tenés una fuente de ingreso frecuente similar ("${similar.name}"). Confirmá este cobro solo una vez.`
          : undefined,
        txCategory: 'fixed',
      },
    })
  }

  // 1. CATÁLOGOS PERSONALIZADOS DEL USUARIO (crear/editar/eliminar NUNCA genera cobros ni descuenta caja)
  const handleSaveIncomeSource = async (payload: {
    id?: string
    name: string
    amount: number
    currency: CurrencyCode
    frequency: RecurrenceFrequency
  }) => {
    markSandboxDirty()
    if (payload.id) {
      setData((prev) => ({
        ...prev,
        incomeSources: prev.incomeSources.map((s) =>
          s.id === payload.id
            ? {
                ...s,
                name: payload.name,
                amount: payload.amount,
                currency: payload.currency,
                frequency: payload.frequency,
              }
            : s,
        ),
      }))
      showToast({
        tone: 'income',
        title: `Fuente actualizada: ${payload.name}`,
        subtitle: 'Guardada sin registrar cobro automático',
      })
      if (canPersistToDb) {
        try {
          await updateIncomeSourceRow(payload.id, {
            name: payload.name,
            amount: payload.amount,
            currency: payload.currency,
            frequency: payload.frequency,
          })
        } catch (err) {
          console.error('Error actualizando fuente de ingreso:', err)
        }
      }
      return
    }

    const tempRow: IncomeSourceRow = {
      id: `incsrc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      user_id: activeUserId || DEMO_USER_ID,
      name: payload.name,
      amount: payload.amount,
      currency: payload.currency,
      frequency: payload.frequency,
      created_at: new Date().toISOString(),
    }
    setData((prev) => ({ ...prev, incomeSources: [tempRow, ...prev.incomeSources] }))
    showToast({
      tone: 'income',
      title: `Fuente creada: ${payload.name}`,
      subtitle: 'Usá «Registrar cobro» cuando efectivamente recibas el dinero',
    })

    if (canPersistToDb) {
      try {
        const saved = await insertIncomeSourceRow(activeUserId, {
          name: payload.name,
          amount: payload.amount,
          currency: payload.currency,
          frequency: payload.frequency,
        })
        if (saved) {
          setData((prev) => ({
            ...prev,
            incomeSources: prev.incomeSources.map((s) => (s.id === tempRow.id ? saved : s)),
          }))
        }
      } catch (err) {
        console.error('Error guardando fuente de ingreso:', err)
      }
    }
  }

  const handleDeleteIncomeSource = async (id: string) => {
    markSandboxDirty()
    setData((prev) => ({
      ...prev,
      incomeSources: prev.incomeSources.filter((s) => s.id !== id),
    }))
    if (canPersistToDb) {
      try {
        await deleteIncomeSourceRow(id)
      } catch (err) {
        console.error('Error eliminando fuente de ingreso:', err)
      }
    }
  }

  const handleSaveProject = async (payload: {
    id?: string
    name: string
    description: string
  }) => {
    markSandboxDirty()
    if (payload.id) {
      setData((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === payload.id
            ? { ...p, name: payload.name, description: payload.description || null }
            : p,
        ),
      }))
      showToast({
        tone: 'income',
        title: `Proyecto actualizado: ${payload.name}`,
        subtitle: 'Cambios guardados',
      })
      if (canPersistToDb) {
        try {
          await updateUserProjectRow(payload.id, {
            name: payload.name,
            description: payload.description || null,
          })
        } catch (err) {
          console.error('Error actualizando proyecto:', err)
        }
      }
      return
    }

    const tempProject: UserProjectRow = {
      id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      user_id: activeUserId || DEMO_USER_ID,
      name: payload.name,
      description: payload.description || null,
      status: 'active',
      created_at: new Date().toISOString(),
    }
    setData((prev) => ({ ...prev, projects: [tempProject, ...prev.projects] }))
    showToast({
      tone: 'income',
      title: `Proyecto creado: ${payload.name}`,
      subtitle: 'Registrá cobros reales desde la tarjeta del proyecto',
    })

    if (canPersistToDb) {
      try {
        const saved = await insertUserProjectRow(activeUserId, {
          name: payload.name,
          description: payload.description || null,
        })
        if (saved) {
          setData((prev) => ({
            ...prev,
            projects: prev.projects.map((p) => (p.id === tempProject.id ? saved : p)),
          }))
        }
      } catch (err) {
        console.error('Error guardando proyecto:', err)
      }
    }
  }

  const handleToggleArchiveProject = async (project: UserProjectRow) => {
    markSandboxDirty()
    const nextStatus = project.status === 'archived' ? 'active' : 'archived'
    setData((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === project.id ? { ...p, status: nextStatus } : p)),
    }))
    if (canPersistToDb) {
      try {
        await updateUserProjectRow(project.id, { status: nextStatus })
      } catch (err) {
        console.error('Error archivando proyecto:', err)
      }
    }
  }

  const handleDeleteProject = async (id: string) => {
    markSandboxDirty()
    setData((prev) => ({
      ...prev,
      projects: prev.projects.filter((p) => p.id !== id),
    }))
    if (canPersistToDb) {
      try {
        await deleteUserProjectRow(id)
      } catch (err) {
        console.error('Error eliminando proyecto:', err)
      }
    }
  }

  const handleSaveExpenseTemplate = async (payload: {
    id?: string
    kind: 'variable' | 'fixed'
    name: string
    amount: number
    currency: CurrencyCode
    frequency?: RecurrenceFrequency | null
    due_day?: number | null
    category?: string | null
  }) => {
    markSandboxDirty()
    if (payload.id) {
      setData((prev) => ({
        ...prev,
        expenseTemplates: prev.expenseTemplates.map((t) =>
          t.id === payload.id
            ? {
                ...t,
                name: payload.name,
                amount: payload.amount,
                currency: payload.currency,
                frequency: payload.frequency ?? null,
                due_day: payload.due_day ?? null,
                category: payload.category ?? null,
              }
            : t,
        ),
      }))
      showToast({
        tone: 'income',
        title: `${payload.kind === 'fixed' ? 'Gasto fijo' : 'Acceso rápido'} actualizado`,
        subtitle: `${payload.name} · Sin descuento automático de caja`,
      })
      if (canPersistToDb) {
        try {
          await updateExpenseTemplateRow(payload.id, {
            name: payload.name,
            amount: payload.amount,
            currency: payload.currency,
            frequency: payload.frequency ?? null,
            due_day: payload.due_day ?? null,
            category: payload.category ?? null,
          })
        } catch (err) {
          console.error('Error actualizando plantilla de gasto:', err)
        }
      }
      return
    }

    const tempTpl: ExpenseTemplateRow = {
      id: `exptpl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      user_id: activeUserId || DEMO_USER_ID,
      kind: payload.kind,
      name: payload.name,
      amount: payload.amount,
      currency: payload.currency,
      frequency: payload.frequency ?? null,
      due_day: payload.due_day ?? null,
      category: payload.category ?? null,
      created_at: new Date().toISOString(),
    }
    setData((prev) => ({
      ...prev,
      expenseTemplates: [tempTpl, ...prev.expenseTemplates],
    }))
    showToast({
      tone: 'income',
      title: `${payload.kind === 'fixed' ? 'Gasto fijo guardado' : 'Acceso rápido creado'}: ${payload.name}`,
      subtitle: 'No descuenta dinero hasta que confirmes el movimiento',
    })

    if (canPersistToDb) {
      try {
        const saved = await insertExpenseTemplateRow(activeUserId, {
          kind: payload.kind,
          name: payload.name,
          amount: payload.amount,
          currency: payload.currency,
          frequency: payload.frequency ?? null,
          due_day: payload.due_day ?? null,
          category: payload.category ?? null,
        })
        if (saved) {
          setData((prev) => ({
            ...prev,
            expenseTemplates: prev.expenseTemplates.map((t) => (t.id === tempTpl.id ? saved : t)),
          }))
        }
      } catch (err) {
        console.error('Error guardando plantilla de gasto:', err)
      }
    }
  }

  const handleDeleteExpenseTemplate = async (id: string) => {
    markSandboxDirty()
    setData((prev) => ({
      ...prev,
      expenseTemplates: prev.expenseTemplates.filter((t) => t.id !== id),
    }))
    if (canPersistToDb) {
      try {
        await deleteExpenseTemplateRow(id)
      } catch (err) {
        console.error('Error eliminando plantilla de gasto:', err)
      }
    }
  }

  const handleSaveCustomHabit = async (payload: {
    id?: string
    name: string
    counts_as_workout: boolean
    xp_reward: number
  }) => {
    markSandboxDirty()
    if (payload.id) {
      setData((prev) => ({
        ...prev,
        customHabits: prev.customHabits.map((h) =>
          h.id === payload.id
            ? {
                ...h,
                name: payload.name,
                counts_as_workout: payload.counts_as_workout,
                xp_reward: payload.xp_reward,
              }
            : h,
        ),
      }))
      if (canPersistToDb) {
        try {
          await updateCustomHabitRow(payload.id, {
            name: payload.name,
            counts_as_workout: payload.counts_as_workout,
            xp_reward: payload.xp_reward,
          })
        } catch (err) {
          console.error('Error actualizando hábito personalizado:', err)
        }
      }
      return
    }

    const tempHabit: CustomHabitRow = {
      id: `hab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      user_id: activeUserId || DEMO_USER_ID,
      name: payload.name,
      counts_as_workout: payload.counts_as_workout,
      xp_reward: payload.xp_reward,
      created_at: new Date().toISOString(),
    }
    setData((prev) => ({ ...prev, customHabits: [tempHabit, ...prev.customHabits] }))
    showToast({
      tone: 'habit',
      title: `Hábito guardado: ${payload.name}`,
      subtitle: 'Tocá «Registrar» cuando realices esta actividad',
    })

    if (canPersistToDb) {
      try {
        const saved = await insertCustomHabitRow(activeUserId, {
          name: payload.name,
          counts_as_workout: payload.counts_as_workout,
          xp_reward: payload.xp_reward,
        })
        if (saved) {
          setData((prev) => ({
            ...prev,
            customHabits: prev.customHabits.map((h) => (h.id === tempHabit.id ? saved : h)),
          }))
        }
      } catch (err) {
        console.error('Error guardando hábito personalizado:', err)
      }
    }
  }

  const handleDeleteCustomHabit = async (id: string) => {
    markSandboxDirty()
    setData((prev) => ({
      ...prev,
      customHabits: prev.customHabits.filter((h) => h.id !== id),
    }))
    if (canPersistToDb) {
      try {
        await deleteCustomHabitRow(id)
      } catch (err) {
        console.error('Error eliminando hábito personalizado:', err)
      }
    }
  }

  // 2. CONFIRMACIÓN INDEPENDIENTE DE COBROS / GASTOS DESDE CATÁLOGOS DEL USUARIO
  const handleRecordIncomeFromSource = (source: IncomeSourceRow) => {
    setQuickModal({
      mode: 'income',
      targetDebt: null,
      prefill: {
        label: source.name,
        amount: source.amount,
        currency: source.currency,
        txCategory: 'fixed',
      },
    })
  }

  const handleRecordIncomeForProject = (project: UserProjectRow) => {
    setQuickModal({
      mode: 'income',
      targetDebt: null,
      prefill: {
        label: project.name,
        projectId: project.id,
        projectName: project.name,
        txCategory: 'variable',
      },
    })
  }

  const handleRecordExpenseFromTemplate = (template: ExpenseTemplateRow) => {
    setQuickModal({
      mode: 'expense',
      targetDebt: null,
      prefill: {
        label: template.name,
        amount: template.amount,
        currency: template.currency,
        txCategory: template.kind,
      },
    })
  }

  // 3. PAGO DE DEUDA (partida doble: reduce deuda Y descuenta liquidez si sale de Banco/Efectivo)
  const handleConfirmDebtPayment = async ({
    debtId,
    amount,
    source,
    paymentCurrency,
    sourceDebitAmount,
    exchangeRateUsed,
    note,
  }: {
    debtId: string
    amount: number
    source: DebtPaymentSource
    paymentCurrency: CurrencyCode
    sourceDebitAmount: number
    exchangeRateUsed: number | null
    note: string
  }) => {
    if (opInFlightRef.current) return
    markSandboxDirty()
    const clientTxId = createClientTxId('pay')
    const acc = applyDebtPaymentAccounting({
      profile: data.profile,
      debts: data.debts,
      debtId,
      amountUsd: amount,
      source,
      paymentCurrency,
      sourceDebitAmount,
    })
    if (!acc.target || acc.effectivePayment <= 0) return

    const xpGain = calculatePaymentXp(acc.effectivePayment) + (acc.debtCancelled ? 250 : 0)
    const { level: nextLevel, xp: nextXp, leveledUp } = applyXpProgression(
      data.profile.current_level,
      data.profile.current_xp,
      xpGain,
    )

    const sourceLabel =
      source === 'bank'
        ? `desde Banco ${paymentCurrency}`
        : source === 'cash'
          ? `desde Efectivo ${paymentCurrency}`
          : 'con fondos externos'
    const conversionNote =
      source !== 'external' && paymentCurrency === 'ARS'
        ? ` (${formatArs(acc.sourceDebitAmount)}${exchangeRateUsed ? ` · TC ${exchangeRateUsed.toLocaleString('es-AR')}` : ''})`
        : ''
    const noteSuffix = note.trim() ? ` (${note.trim()})` : ''
    const txDescription = `Importe pagado ${formatUsd(acc.effectivePayment)}${conversionNote} en ${acc.target.name} ${sourceLabel} (+${xpGain} experiencia)${noteSuffix}`
    const localTx = appendLocalTx('debt_attack', acc.effectivePayment, txDescription, {
      currency: paymentCurrency,
      original_amount: acc.sourceDebitAmount,
      payment_source: source,
    })
    const nextMonthly = [localTx, ...data.monthlyTransactions]
    const nextTransactions = [localTx, ...data.transactions].slice(0, 80)
    const nextMetrics = computeLifeMetrics(data.assets, acc.debts, nextMonthly, {
      bankBalanceArs: acc.profile.bank_balance_ars,
      cashBalanceArs: acc.profile.cash_balance_ars,
      bankBalanceUsd: acc.profile.bank_balance_usd,
      cashBalanceUsd: acc.profile.cash_balance_usd,
      usdArsRate: acc.profile.usd_ars_rate,
    })

    const updatedDebt = acc.debts.find((d) => d.id === debtId)

    setHealthSessionDelta((d) => Math.min(25, d + 5))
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
      progression: buildRealProgression(
        prev.snapshots,
        {
          liquidityUsd: nextMetrics.totalLiquidity,
          assetsUsd: nextMetrics.totalAssets,
          debtsUsd: nextMetrics.totalDebt,
          netWorthUsd: nextMetrics.netWorth,
        },
        nextMetrics.hasFinancialData,
      ),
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
      opInFlightRef.current = true
      setSyncing(true)
      setSyncError(null)
      try {
        await persistDebtPaymentAtomic(activeUserId, {
          debtId,
          source,
          paymentCurrency,
          sourceDebitAmount: acc.sourceDebitAmount,
          amountUsd: acc.effectivePayment,
          nextPaidAmount: Number(updatedDebt.paid_amount),
          debtIsActive: updatedDebt.is_active,
          nextLevel,
          nextXp,
          bankBalanceArs: acc.profile.bank_balance_ars ?? null,
          cashBalanceArs: acc.profile.cash_balance_ars ?? null,
          bankBalanceUsd: acc.profile.bank_balance_usd ?? null,
          cashBalanceUsd: acc.profile.cash_balance_usd ?? null,
          totalAssets: nextMetrics.totalAssets,
          totalDebt: nextMetrics.totalDebt,
          netWorth: nextMetrics.netWorth,
          description: txDescription,
          clientTxId,
        })
      } catch (err) {
        await recoverSnapshotOnSyncError('pago de deuda', err)
      } finally {
        setSyncing(false)
        opInFlightRef.current = false
      }
    }
  }

  // 4. HÁBITOS PERSONALIZADOS (ESTADO FÍSICO)
  const handleTriggerCustomHabit = async (habit: CustomHabitRow) => {
    markSandboxDirty()
    const currentSessions = data.physical.sportclub_sessions_week ?? 0
    const nextSessions = habit.counts_as_workout
      ? currentSessions + 1
      : data.physical.sportclub_sessions_week
    const hitWeeklyGoal =
      habit.counts_as_workout && nextSessions !== null && nextSessions === WEEKLY_WORKOUT_GOAL
    const totalXp = habit.xp_reward + (hitWeeklyGoal ? 150 : 0)

    const { level: nextLevel, xp: nextXp, leveledUp } = applyXpProgression(
      data.profile.current_level,
      data.profile.current_xp,
      totalXp,
    )
    const nextEnergy = Math.min(100, (energyPct ?? 30) + 10)
    const txType: TransactionType = habit.counts_as_workout ? 'workout_checkin' : 'habit_xp'
    const txDesc = hitWeeklyGoal
      ? `+${totalXp} experiencia · ${habit.name} (${nextSessions}/${WEEKLY_WORKOUT_GOAL} meta semanal cumplida)`
      : `+${totalXp} experiencia · ${habit.name}`

    const newTx = appendLocalTx(txType, totalXp, txDesc)

    setEnergyPct(nextEnergy)
    if (metrics.hasFinancialData) {
      setHealthSessionDelta((d) => Math.min(25, d + 5))
    }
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
      leveledUp ? `¡Nivel ${nextLevel}! +${totalXp} exp.` : `${habit.name} (+${totalXp} exp.)`,
    )
    showToast({
      tone: leveledUp ? 'levelUp' : 'habit',
      title: leveledUp ? `¡Subiste a Nivel ${nextLevel}!` : `${habit.name} (+${totalXp} exp.)`,
      subtitle: metrics.hasFinancialData
        ? `Energía al ${nextEnergy}% · Salud financiera +5`
        : `Energía al ${nextEnergy}% · +${totalXp} experiencia`,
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
            net_worth: metrics.hasFinancialData ? metrics.netWorth : null,
          }),
        ]
        if (habit.counts_as_workout && nextSessions !== null) {
          ops.push(
            updatePhysicalStatsRow(
              data.physical.id,
              { sportclub_sessions_week: nextSessions },
              activeUserId,
            ).then((savedId) => {
              if (savedId && !data.physical.id) {
                setData((prev) => ({ ...prev, physical: { ...prev.physical, id: savedId } }))
              }
            }),
          )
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
    if (opInFlightRef.current) return
    markSandboxDirty()
    const clientTxId = createClientTxId(mode)
    setQuickModal({ mode: null, targetDebt: null, prefill: null })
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
        currency: payload.currency,
        originalAmount: payload.originalAmount,
      })
      const originLabel =
        funding === 'initial'
          ? 'saldo inicial'
          : funding === 'bank'
            ? `comprado desde Banco ${payload.currency}`
            : `comprado desde Efectivo ${payload.currency}`
      const txDesc = `+${formatUsd(payload.amountUsd)}${currencyNote} Activo (${originLabel}): ${tempAsset.name} (+${xpGain} experiencia)`
      const newTx = appendLocalTx('asset_added', payload.amountUsd, txDesc, {
        currency: payload.currency,
        original_amount: payload.originalAmount,
        payment_source: funding,
      })
      const nextMonthly = [newTx, ...data.monthlyTransactions]
      const nextTransactions = [newTx, ...data.transactions].slice(0, 80)
      const nextMetrics = computeLifeMetrics(acc.assets, data.debts, nextMonthly, {
        bankBalanceArs: acc.profile.bank_balance_ars,
        cashBalanceArs: acc.profile.cash_balance_ars,
        bankBalanceUsd: acc.profile.bank_balance_usd,
        cashBalanceUsd: acc.profile.cash_balance_usd,
        usdArsRate: acc.profile.usd_ars_rate,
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
        progression: buildRealProgression(
          prev.snapshots,
          {
            liquidityUsd: nextMetrics.totalLiquidity,
            assetsUsd: nextMetrics.totalAssets,
            debtsUsd: nextMetrics.totalDebt,
            netWorthUsd: nextMetrics.netWorth,
          },
          nextMetrics.hasFinancialData,
        ),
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
        opInFlightRef.current = true
        setSyncing(true)
        setSyncError(null)
        try {
          const res = await persistAssetAdditionAtomic(activeUserId, {
            name: tempAsset.name,
            valueUsd: tempAsset.value_amount,
            category: tempAsset.asset_category,
            currency: payload.currency,
            originalAmount: payload.originalAmount,
            funding,
            nextLevel,
            nextXp,
            bankBalanceArs: acc.profile.bank_balance_ars ?? null,
            cashBalanceArs: acc.profile.cash_balance_ars ?? null,
            bankBalanceUsd: acc.profile.bank_balance_usd ?? null,
            cashBalanceUsd: acc.profile.cash_balance_usd ?? null,
            totalAssets: nextMetrics.totalAssets,
            totalDebt: nextMetrics.totalDebt,
            netWorth: nextMetrics.netWorth,
            description: txDesc,
            clientTxId,
          })
          if (res.assetId) {
            setData((prev) => ({
              ...prev,
              assets: prev.assets.map((a) =>
                a.id === tempAsset.id ? { ...a, id: res.assetId! } : a,
              ),
            }))
          }
        } catch (err) {
          await recoverSnapshotOnSyncError('alta de activo', err)
        } finally {
          setSyncing(false)
          opInFlightRef.current = false
        }
      }
      return
    }

    if (mode === 'debt') {
      const debtCategory = payload.debtCategory ?? 'personal'
      const nextPriorityOrder = getNextDebtPriorityOrder(data.debts)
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
        priority_order: nextPriorityOrder,
        created_at: new Date().toISOString(),
      }
      const updatedDebts = [...data.debts, tempDebt]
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
        bankBalanceArs: rawBankArs,
        cashBalanceArs: rawCashArs,
        bankBalanceUsd: rawBankUsd,
        cashBalanceUsd: rawCashUsd,
        usdArsRate: rawUsdArsRate,
      })

      if (!payload.isInitialDebt) {
        setHealthSessionDelta((d) => Math.max(-40, d - 10))
      }
      setData((prev) => ({
        ...prev,
        profile: { ...prev.profile, net_worth: nextMetrics.netWorth },
        debts: updatedDebts,
        transactions: nextTransactions,
        monthlyTransactions: nextMonthly,
        progression: buildRealProgression(
          prev.snapshots,
          {
            liquidityUsd: nextMetrics.totalLiquidity,
            assetsUsd: nextMetrics.totalAssets,
            debtsUsd: nextMetrics.totalDebt,
            netWorthUsd: nextMetrics.netWorth,
          },
          nextMetrics.hasFinancialData,
        ),
      }))

      triggerEventFeedback('warning', `Deuda: ${formatUsd(payload.amountUsd)}`)
      showToast({
        tone: 'warning',
        title: `Deuda registrada: ${tempDebt.name}`,
        subtitle: `Saldo pendiente ${formatUsd(payload.amountUsd)}${currencyNote}`,
      })

      if (canPersistToDb) {
        opInFlightRef.current = true
        setSyncing(true)
        setSyncError(null)
        try {
          const res = await persistDebtCreationAtomic(activeUserId, {
            name: tempDebt.name,
            totalUsd: tempDebt.total_amount,
            debtCategory,
            currency: payload.currency,
            originalAmount: payload.originalAmount,
            txType,
            bankBalanceUsd: rawBankUsd,
            cashBalanceUsd: rawCashUsd,
            totalAssets: nextMetrics.totalAssets,
            totalDebt: nextMetrics.totalDebt,
            netWorth: nextMetrics.netWorth,
            description: txDesc,
            clientTxId,
          })
          if (res.debtId) {
            setData((prev) => ({
              ...prev,
              debts: prev.debts.map((d) =>
                d.id === tempDebt.id ? { ...d, id: res.debtId! } : d,
              ),
            }))
          }
        } catch (err) {
          await recoverSnapshotOnSyncError('nueva deuda', err)
        } finally {
          setSyncing(false)
          opInFlightRef.current = false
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
        bankBalanceArs: rawBankArs,
        cashBalanceArs: rawCashArs,
        bankBalanceUsd: rawBankUsd,
        cashBalanceUsd: rawCashUsd,
        usdArsRate: rawUsdArsRate,
      })

      setHealthSessionDelta((d) => Math.max(-40, d - 10))
      setData((prev) => ({
        ...prev,
        profile: { ...prev.profile, net_worth: nextMetrics.netWorth },
        debts: updatedDebts,
        transactions: nextTransactions,
        monthlyTransactions: nextMonthly,
        progression: buildRealProgression(
          prev.snapshots,
          {
            liquidityUsd: nextMetrics.totalLiquidity,
            assetsUsd: nextMetrics.totalAssets,
            debtsUsd: nextMetrics.totalDebt,
            netWorthUsd: nextMetrics.netWorth,
          },
          nextMetrics.hasFinancialData,
        ),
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
      const deltaLiquidity =
        payload.currency === 'ARS' ? payload.originalAmount : payload.amountUsd
      const updatedProfile = applyLiquidityDelta(
        data.profile,
        account,
        deltaLiquidity,
        payload.currency,
      )
      const source = payload.label.trim() || 'Ingreso registrado'
      const accLabel = `${account === 'bank' ? 'Banco' : 'Efectivo'} ${payload.currency}`
      const txType: TransactionType =
        payload.txCategory === 'fixed'
          ? 'income_fixed'
          : payload.txCategory === 'variable'
            ? 'income_variable'
            : 'extra_income'
      const displayAmount =
        payload.currency === 'ARS'
          ? formatCurrencyAmount(payload.originalAmount, 'ARS')
          : formatUsd(payload.amountUsd)
      const txDesc =
        payload.currency === 'ARS'
          ? `+${displayAmount}${payload.amountUsd > 0 ? ` (~${formatUsd(payload.amountUsd)})` : ''} Ingreso (${accLabel}) · ${source} (+${xpGain} experiencia)`
          : `+${formatUsd(payload.amountUsd)} Ingreso (${accLabel}) · ${source} (+${xpGain} experiencia)`
      const newTx = appendLocalTx(txType, payload.amountUsd, txDesc, {
        currency: payload.currency,
        original_amount: payload.originalAmount,
        payment_source: account,
        project_id: payload.projectId ?? null,
        job_id: payload.jobId ?? null,
      })
      const nextMonthly = [newTx, ...data.monthlyTransactions]
      const nextTransactions = [newTx, ...data.transactions].slice(0, 80)
      const nextMetrics = computeLifeMetrics(data.assets, data.debts, nextMonthly, {
        bankBalanceArs: updatedProfile.bank_balance_ars,
        cashBalanceArs: updatedProfile.cash_balance_ars,
        bankBalanceUsd: updatedProfile.bank_balance_usd,
        cashBalanceUsd: updatedProfile.cash_balance_usd,
        usdArsRate: updatedProfile.usd_ars_rate,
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
        progression: buildRealProgression(
          prev.snapshots,
          {
            liquidityUsd: nextMetrics.totalLiquidity,
            assetsUsd: nextMetrics.totalAssets,
            debtsUsd: nextMetrics.totalDebt,
            netWorthUsd: nextMetrics.netWorth,
          },
          nextMetrics.hasFinancialData,
        ),
      }))

      triggerEventFeedback(
        leveledUp ? 'levelUp' : 'positive',
        `+${displayAmount} · +${xpGain} exp.`,
      )
      showToast({
        tone: leveledUp ? 'levelUp' : 'income',
        title: `Ingreso registrado: +${displayAmount}`,
        subtitle: `${source} (${accLabel}) · +${xpGain} experiencia`,
      })

      if (canPersistToDb) {
        opInFlightRef.current = true
        setSyncing(true)
        setSyncError(null)
        try {
          await persistIncomeAtomic(activeUserId, {
            account,
            amountUsd: payload.amountUsd,
            txType,
            nextLevel,
            nextXp,
            bankBalanceArs: updatedProfile.bank_balance_ars ?? null,
            cashBalanceArs: updatedProfile.cash_balance_ars ?? null,
            bankBalanceUsd: updatedProfile.bank_balance_usd ?? null,
            cashBalanceUsd: updatedProfile.cash_balance_usd ?? null,
            totalAssets: nextMetrics.totalAssets,
            totalDebt: nextMetrics.totalDebt,
            netWorth: nextMetrics.netWorth,
            description: txDesc,
            currency: payload.currency,
            originalAmount: payload.originalAmount,
            projectId: payload.projectId ?? null,
            jobId: payload.jobId ?? null,
            clientTxId,
          })
        } catch (err) {
          await recoverSnapshotOnSyncError('ingreso', err)
        } finally {
          setSyncing(false)
          opInFlightRef.current = false
        }
      }
      return
    }

    if (mode === 'expense') {
      const source = payload.expenseSource ?? 'bank'
      const reason = payload.label.trim() || 'Gasto cotidiano'
      const impact = Math.min(18, Math.max(5, Math.round(Math.max(payload.amountUsd, 15) / 3)))
      const acc = applyExpenseAccounting({
        profile: data.profile,
        debts: data.debts,
        amountUsd: payload.amountUsd,
        source,
        cardDebtId: payload.cardDebtId,
        currency: payload.currency,
        originalAmount: payload.originalAmount,
      })
      const targetCard = acc.usedCard
        ? acc.debts.find((d) => d.id === payload.cardDebtId)
        : undefined
      const sourceLabel = acc.usedCard
        ? `Tarjeta: ${targetCard?.name ?? 'Crédito'}`
        : `${source === 'cash' ? 'Efectivo' : 'Banco'} ${payload.currency}`
      const txType: TransactionType = acc.usedCard ? 'card_expense' : 'ant_expense'
      const displayExpense =
        payload.currency === 'ARS'
          ? formatCurrencyAmount(payload.originalAmount, 'ARS')
          : formatUsd(payload.amountUsd)
      const txDesc =
        payload.currency === 'ARS'
          ? `-${displayExpense}${payload.amountUsd > 0 ? ` (~${formatUsd(payload.amountUsd)})` : ''} Gasto (${sourceLabel}) · ${reason}`
          : `-${formatUsd(payload.amountUsd)} Gasto (${sourceLabel}) · ${reason}`
      const newTx = appendLocalTx(txType, payload.amountUsd, txDesc, {
        currency: payload.currency,
        original_amount: payload.originalAmount,
        payment_source: source,
      })
      const nextMonthly = [newTx, ...data.monthlyTransactions]
      const nextTransactions = [newTx, ...data.transactions].slice(0, 80)
      const nextMetrics = computeLifeMetrics(data.assets, acc.debts, nextMonthly, {
        bankBalanceArs: acc.profile.bank_balance_ars,
        cashBalanceArs: acc.profile.cash_balance_ars,
        bankBalanceUsd: acc.profile.bank_balance_usd,
        cashBalanceUsd: acc.profile.cash_balance_usd,
        usdArsRate: acc.profile.usd_ars_rate,
      })

      setHealthSessionDelta((d) => Math.max(-40, d - impact))
      setData((prev) => ({
        ...prev,
        profile: { ...acc.profile, net_worth: nextMetrics.netWorth },
        debts: acc.debts,
        transactions: nextTransactions,
        monthlyTransactions: nextMonthly,
        progression: buildRealProgression(
          prev.snapshots,
          {
            liquidityUsd: nextMetrics.totalLiquidity,
            assetsUsd: nextMetrics.totalAssets,
            debtsUsd: nextMetrics.totalDebt,
            netWorthUsd: nextMetrics.netWorth,
          },
          nextMetrics.hasFinancialData,
        ),
      }))

      triggerEventFeedback('warning', `-${displayExpense} · -${impact} salud`)
      showToast({
        tone: 'warning',
        title: `Gasto registrado: -${displayExpense}`,
        subtitle: `${reason} (${sourceLabel})`,
      })

      if (canPersistToDb) {
        opInFlightRef.current = true
        setSyncing(true)
        setSyncError(null)
        try {
          await persistExpenseAtomic(activeUserId, {
            source,
            cardDebtId: acc.usedCard ? targetCard?.id : undefined,
            cardNextTotal: acc.usedCard ? targetCard?.total_amount : undefined,
            amountUsd: payload.amountUsd,
            txType,
            bankBalanceArs: acc.profile.bank_balance_ars ?? null,
            cashBalanceArs: acc.profile.cash_balance_ars ?? null,
            bankBalanceUsd: acc.profile.bank_balance_usd ?? null,
            cashBalanceUsd: acc.profile.cash_balance_usd ?? null,
            totalAssets: nextMetrics.totalAssets,
            totalDebt: nextMetrics.totalDebt,
            netWorth: nextMetrics.netWorth,
            description: txDesc,
            currency: payload.currency,
            originalAmount: payload.originalAmount,
            clientTxId,
          })
        } catch (err) {
          await recoverSnapshotOnSyncError('gasto', err)
        } finally {
          setSyncing(false)
          opInFlightRef.current = false
        }
      }
    }
  }

  // 5B. REORDENAMIENTO MANUAL DE PRIORIDAD DE DEUDAS (cero impacto en caja, patrimonio, XP o historial)
  const commitDebtPriorityChange = async (
    nextDebts: DebtRow[],
    orderedActiveIds: string[],
  ) => {
    markSandboxDirty()
    const previousDebts = data.debts
    setData((prev) => ({
      ...prev,
      debts: nextDebts,
    }))

    if (canPersistToDb) {
      setSyncing(true)
      setSyncError(null)
      try {
        await persistDebtPriorityOrder(activeUserId, orderedActiveIds)
      } catch (err) {
        console.error('Error guardando prioridad de deudas:', err)
        setData((prev) => ({ ...prev, debts: previousDebts }))
        setSyncError('No se pudo guardar el orden de prioridad de deudas. Se restauró el orden anterior.')
      } finally {
        setSyncing(false)
      }
    }
  }

  const handleMoveDebtPriority = (debtId: string, delta: -1 | 1) => {
    const result = moveActiveDebtByOffset(data.debts, debtId, delta)
    if (!result.moved) return
    void commitDebtPriorityChange(result.nextDebts, result.orderedActiveIds)
  }

  const handleDropDebtPriority = (targetDebtId: string) => {
    const sourceId = draggingDebtId
    setDraggingDebtId(null)
    setDragOverDebtId(null)
    if (!sourceId || sourceId === targetDebtId) return
    const result = reorderActiveDebts(data.debts, sourceId, targetDebtId)
    if (!result.moved) return
    void commitDebtPriorityChange(result.nextDebts, result.orderedActiveIds)
  }

  // 6. EDICIÓN Y BAJA DE ACTIVOS
  const handleUpdateAssetValue = async (assetId: string, newValue: number) => {
    markSandboxDirty()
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
      bankBalanceArs: rawBankArs,
      cashBalanceArs: rawCashArs,
      bankBalanceUsd: rawBankUsd,
      cashBalanceUsd: rawCashUsd,
      usdArsRate: rawUsdArsRate,
    })

    setData((prev) => ({
      ...prev,
      profile: { ...prev.profile, net_worth: nextMetrics.netWorth },
      assets: updatedAssets,
      transactions: nextTransactions,
      monthlyTransactions: nextMonthly,
      progression: buildRealProgression(
        prev.snapshots,
        {
          liquidityUsd: nextMetrics.totalLiquidity,
          assetsUsd: nextMetrics.totalAssets,
          debtsUsd: nextMetrics.totalDebt,
          netWorthUsd: nextMetrics.netWorth,
        },
        nextMetrics.hasFinancialData,
      ),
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
    markSandboxDirty()
    const target = data.assets.find((a) => a.id === assetId)
    if (!target) return
    const updatedAssets = data.assets.filter((a) => a.id !== assetId)
    const txDesc = `Activo quitado: ${target.name} (-${formatUsd(target.value_amount)})`
    const newTx = appendLocalTx('asset_removed', target.value_amount, txDesc)
    const nextMonthly = [newTx, ...data.monthlyTransactions]
    const nextTransactions = [newTx, ...data.transactions].slice(0, 80)
    const nextMetrics = computeLifeMetrics(updatedAssets, data.debts, nextMonthly, {
      bankBalanceArs: rawBankArs,
      cashBalanceArs: rawCashArs,
      bankBalanceUsd: rawBankUsd,
      cashBalanceUsd: rawCashUsd,
      usdArsRate: rawUsdArsRate,
    })

    setData((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        net_worth: nextMetrics.hasFinancialData ? nextMetrics.netWorth : null,
      },
      assets: updatedAssets,
      transactions: nextTransactions,
      monthlyTransactions: nextMonthly,
      progression: buildRealProgression(
        prev.snapshots,
        {
          liquidityUsd: nextMetrics.totalLiquidity,
          assetsUsd: nextMetrics.totalAssets,
          debtsUsd: nextMetrics.totalDebt,
          netWorthUsd: nextMetrics.netWorth,
        },
        nextMetrics.hasFinancialData,
      ),
    }))

    if (canPersistToDb) {
      setSyncing(true)
      try {
        await Promise.all([
          deleteAssetRow(assetId),
          syncProfileProgress(activeUserId, {
            net_worth: nextMetrics.hasFinancialData ? nextMetrics.netWorth : null,
          }),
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
    markSandboxDirty()
    setEnergyPct((prev) => (prev === null ? 0 : Math.max(20, prev - 15)))
    const txDesc = `Nueva semana de entrenamientos iniciada (0/${WEEKLY_WORKOUT_GOAL} sesiones)`
    const newTx = appendLocalTx('workout_checkin', 0, txDesc)
    setData((prev) => ({
      ...prev,
      physical: { ...prev.physical, sportclub_sessions_week: 0 },
      transactions: [newTx, ...prev.transactions].slice(0, 80),
      monthlyTransactions: [newTx, ...prev.monthlyTransactions],
    }))

    if (canPersistToDb) {
      try {
        const savedId = await updatePhysicalStatsRow(
          data.physical.id,
          { sportclub_sessions_week: 0 },
          activeUserId,
        )
        if (savedId && !data.physical.id) {
          setData((prev) => ({ ...prev, physical: { ...prev.physical, id: savedId } }))
        }
      } catch (err) {
        console.error('Error reiniciando semana física:', err)
      }
    }
  }

  const handleUpdateWeight = async (currentKg: number, targetKg: number) => {
    markSandboxDirty()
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
        const [savedId] = await Promise.all([
          updatePhysicalStatsRow(
            data.physical.id,
            {
              weight_kg: currentKg,
              target_weight_kg: targetKg,
            },
            activeUserId,
          ),
          insertTransactionRow(activeUserId, {
            type: 'weight_update',
            amount: currentKg,
            description: txDesc,
          }),
        ])
        if (savedId && !data.physical.id) {
          setData((prev) => ({ ...prev, physical: { ...prev.physical, id: savedId } }))
        }
      } catch (err) {
        console.error('Error actualizando peso:', err)
      } finally {
        setSyncing(false)
      }
    }
  }

  if (isSandbox && previewTerminalOpen) {
    return (
      <SecretAccessTerminal
        previewMode
        onAccessGranted={() => setPreviewTerminalOpen(false)}
        onExitPreview={() => setPreviewTerminalOpen(false)}
      />
    )
  }

  if (strictAuthEnabled && !isSandbox && initialLoading && !authenticatedOwnerId) {
    return (
      <div className="fixed inset-0 z-50 flex min-h-screen flex-col items-center justify-center bg-[#05070c] px-4 text-slate-100">
        <div className="flex items-center gap-3 rounded-xl border border-[#00e5ff]/30 bg-[#080c14]/90 px-5 py-3.5 font-mono-num text-xs tracking-[0.18em] text-[#00e5ff]">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>DEBT SLAYER // VERIFICANDO SESIÓN PRIVADA...</span>
        </div>
      </div>
    )
  }

  if (strictAuthEnabled && !isSandbox && (authBlockReason || !authenticatedOwnerId)) {
    return (
      <SecretAccessTerminal
        reason={authBlockReason ?? 'unauthenticated'}
        onAccessGranted={handleTerminalAccessGranted}
      />
    )
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#0f1115] text-slate-100">
      <TopBar
        availableMoneyArs={metrics.totalLiquidityArs}
        availableMoneyUsd={metrics.totalLiquidityUsd}
        hasArsLiquidity={metrics.hasArsLiquidityRegistered}
        hasUsdLiquidity={metrics.hasUsdLiquidityRegistered}
        totalDebt={metrics.totalDebt}
        netWorth={metrics.netWorth}
        hasDebts={metrics.hasDebtsRegistered}
        hasNetWorth={metrics.hasFinancialData}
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

      {/* Aviso de Preview aislada (partida vacía de prueba, cero escrituras en producción) */}
      {isSandbox && (
        <div className="border-b border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-center font-mono-num text-[11px] leading-snug text-amber-200 sm:px-4">
          <span className="inline-flex flex-wrap items-center justify-center gap-2">
            <FlaskConical className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span>
              Entorno de Preview aislado · Partida vacía de prueba · Ninguna acción modifica tu base
              de producción.
            </span>
            <button
              type="button"
              onClick={() => setPreviewTerminalOpen(true)}
              className="cursor-pointer rounded border border-[#00e5ff]/40 bg-[#00e5ff]/10 px-2 py-0.5 text-[10px] font-semibold text-[#00e5ff] transition hover:border-[#00e5ff]/80 hover:bg-[#00e5ff]/20"
            >
              Probar terminal de acceso
            </button>
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined') {
                  try {
                    window.localStorage.removeItem(SANDBOX_STORAGE_KEY)
                  } catch {
                    // noop
                  }
                }
                sandboxDirtyRef.current = false
                setData(createEmptyDashboardSnapshot())
                setHealthSessionDelta(0)
                setEnergyPct(null)
                setPreviewStateOverride(null)
              }}
              className="cursor-pointer rounded border border-amber-300/35 bg-amber-300/10 px-2 py-0.5 text-[10px] font-semibold text-amber-200 transition hover:border-amber-300/70 hover:bg-amber-300/20"
            >
              Reiniciar vacía
            </button>
          </span>
        </div>
      )}

      {/* Advertencia visible obligatoria mientras la autenticación privada esté diferida */}
      {!isSandbox && !strictAuthEnabled && (
        <div
          role="status"
          className="border-b border-[#ff2e55]/35 bg-[#ff2e55]/10 px-3 py-2 text-center font-mono-num text-[11px] leading-snug text-amber-100 sm:px-4"
        >
          <span className="inline-flex flex-wrap items-center justify-center gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[#ff5c7c]" />
            <span>
              Acceso temporal sin autenticación privada · Este entorno aún no es privado. Usá
              únicamente datos de prueba no sensibles hasta activar Supabase Auth + RLS.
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

        {/* 3A. TRABAJOS ACTUALES (INDEPENDIENTE Y UBICADO ANTES DE PROYECTOS) */}
        <JobsPanel
          jobs={data.jobs}
          transactions={data.transactions}
          onSaveJob={handleSaveJob}
          onToggleJobStatus={handleToggleJobStatus}
          onDeleteJob={handleDeleteJob}
          onRecordJobPayment={handleRecordJobPayment}
        />

        {/* 3B. INGRESOS FRECUENTES, PROYECTOS, GASTOS VARIABLES Y GASTOS FIJOS */}
        <CashFlowDeck
          totalIncome={metrics.monthlyIncome}
          totalExpenses={metrics.monthlyExpenses}
          hasIncomeRegistered={metrics.hasIncomeRegistered}
          hasExpenseRegistered={metrics.hasExpenseRegistered}
          incomeSources={data.incomeSources}
          projects={data.projects}
          expenseTemplates={data.expenseTemplates}
          transactions={data.transactions}
          onSaveIncomeSource={handleSaveIncomeSource}
          onDeleteIncomeSource={handleDeleteIncomeSource}
          onRecordIncomeFromSource={handleRecordIncomeFromSource}
          onSaveProject={handleSaveProject}
          onToggleArchiveProject={handleToggleArchiveProject}
          onDeleteProject={handleDeleteProject}
          onRecordIncomeForProject={handleRecordIncomeForProject}
          onSaveExpenseTemplate={handleSaveExpenseTemplate}
          onDeleteExpenseTemplate={handleDeleteExpenseTemplate}
          onRecordExpenseFromTemplate={handleRecordExpenseFromTemplate}
          onOpenCustomIncome={() =>
            setQuickModal({ mode: 'income', targetDebt: null, prefill: null })
          }
          onOpenCustomExpense={() =>
            setQuickModal({ mode: 'expense', targetDebt: null, prefill: null })
          }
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
                    <span
                      className={`font-mono-num rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                        orderedDebts.length > 0
                          ? 'border-[#ff2e55]/35 bg-[#ff2e55]/10 text-[#ff5c7c]'
                          : 'border-white/10 bg-white/[0.04] text-slate-400'
                      }`}
                    >
                      {orderedDebts.length === 0
                        ? 'Sin registrar'
                        : `${activeDebts.length} ${activeDebts.length === 1 ? 'activa' : 'activas'}`}
                    </span>
                  </div>
                  <p className="font-mono-num text-[11px] text-slate-400">
                    Ordená manualmente por prioridad (#1 primero) arrastrando o con las flechas ·
                    Cada pago descuenta caja y reduce saldo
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
              <div className="neu-panel rounded-2xl p-6 text-center">
                <p className="font-display text-sm font-semibold text-slate-200">
                  Sin deudas registradas
                </p>
                <p className="mt-1 font-mono-num text-xs text-slate-400">
                  Deudas personales, tarjetas de crédito y préstamos comienzan vacíos. Sumalos en el
                  orden que prefieras.
                </p>
                <button
                  type="button"
                  onClick={() => setQuickModal({ mode: 'debt', targetDebt: null })}
                  className="font-mono-num mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#ff2e55]/40 bg-[#ff2e55]/12 px-4 py-2 text-xs font-semibold text-[#ff6b85] transition hover:border-[#ff2e55] hover:bg-[#ff2e55]/20 hover:text-white"
                >
                  + Registrar deuda
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {activeDebts.length > 0 && (
                  <div data-testid="active-debts-list" className="space-y-3.5">
                    {activeDebts.map((debt, index) => (
                      <DebtCard
                        key={debt.id}
                        debt={debt}
                        priorityIndex={index}
                        totalActiveCount={activeDebts.length}
                        isDragging={draggingDebtId === debt.id}
                        isDragTarget={dragOverDebtId === debt.id && draggingDebtId !== debt.id}
                        onMoveUp={(id) => handleMoveDebtPriority(id, -1)}
                        onMoveDown={(id) => handleMoveDebtPriority(id, 1)}
                        onDragStartDebt={(id) => setDraggingDebtId(id)}
                        onDragOverDebt={(id) => setDragOverDebtId(id)}
                        onDropDebt={handleDropDebtPriority}
                        onDragEndDebt={() => {
                          setDraggingDebtId(null)
                          setDragOverDebtId(null)
                        }}
                        onPayDebt={(target) => setSelectedDebt(target)}
                        onIncreaseDebt={(target) =>
                          setQuickModal({ mode: 'debt-increase', targetDebt: target })
                        }
                        paymentEffect={paymentEffect}
                      />
                    ))}
                  </div>
                )}

                {paidDebts.length > 0 && (
                  <div data-testid="paid-debts-list" className="space-y-3 pt-1">
                    <div className="flex items-center gap-2 font-mono-num text-[11px] uppercase tracking-wider text-slate-500">
                      <span>Deudas canceladas ({paidDebts.length})</span>
                      <span className="h-px flex-1 bg-white/[0.06]" />
                    </div>
                    {paidDebts.map((debt) => (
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
          customHabits={data.customHabits}
          onSaveCustomHabit={handleSaveCustomHabit}
          onDeleteCustomHabit={handleDeleteCustomHabit}
          onTriggerCustomHabit={handleTriggerCustomHabit}
          onResetWeek={handleResetWeek}
          onUpdateWeight={handleUpdateWeight}
        />
      </main>

      <InitialSetupModal
        open={initialSetupOpen}
        initialBankArs={rawBankArs}
        initialCashArs={rawCashArs}
        initialBankUsd={rawBankUsd}
        initialCashUsd={rawCashUsd}
        initialRate={rawUsdArsRate}
        onClose={() => setInitialSetupOpen(false)}
        onSave={handleSaveInitialBalances}
      />

      <PayDebtModal
        debt={selectedDebt}
        bankBalanceArs={rawBankArs}
        cashBalanceArs={rawCashArs}
        bankBalanceUsd={rawBankUsd}
        cashBalanceUsd={rawCashUsd}
        usdArsRate={rawUsdArsRate}
        onClose={() => setSelectedDebt(null)}
        onConfirm={handleConfirmDebtPayment}
      />

      <QuickEventModal
        mode={quickModal.mode}
        targetDebt={quickModal.targetDebt}
        prefill={quickModal.prefill}
        activeDebts={activeDebts}
        usdArsRate={rawUsdArsRate}
        onClose={() => setQuickModal({ mode: null, targetDebt: null, prefill: null })}
        onSubmit={handleQuickSubmit}
      />
    </div>
  )
}
