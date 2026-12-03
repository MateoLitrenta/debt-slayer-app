import type { SupabaseClient } from '@supabase/supabase-js'
import { isStrictSupabaseAuthEnabled, validateOwnerSession } from '@/lib/authGuard'
import {
  getSupabaseClient,
  hydrateBrowserSupabaseSession,
  isIsolatedPreviewMode,
} from '@/utils/supabase/client'

export { hydrateBrowserSupabaseSession }
import type {
  AssetRow,
  CurrencyCode,
  CustomHabitRow,
  DashboardSnapshot,
  DebtCategory,
  DebtRow,
  ExpenseTemplateRow,
  FinancialSnapshotRow,
  IncomeSourceRow,
  JobEmploymentType,
  JobStatus,
  PhysicalStatsRow,
  ProfileRow,
  RecurrenceFrequency,
  TransactionRow,
  TransactionType,
  UserJobRow,
  UserProjectRow,
} from '@/types/database'
import {
  buildRealProgression,
  computeLifeMetrics,
  getBuenosAiresDateIso,
  getBuenosAiresYearMonth,
  isDebtActive,
  sortActiveDebtsByPriority,
} from '@/lib/rpgLogic'

function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

export class AuthSessionExpiredError extends Error {
  readonly code = 'AUTH_SESSION_EXPIRED'

  constructor(message = 'Sesión privada expirada o no autorizada. Volvé a autenticarte en la terminal.') {
    super(message)
    this.name = 'AuthSessionExpiredError'
  }
}

export function isAuthSessionExpiredError(err: unknown): boolean {
  if (err instanceof AuthSessionExpiredError) return true
  if (typeof err === 'object' && err !== null && 'code' in err) {
    return (err as { code?: unknown }).code === 'AUTH_SESSION_EXPIRED'
  }
  return false
}

const SESSION_REFRESH_BUFFER_SECONDS = 120
let inFlightSessionRefresh: Promise<string | null> | null = null

async function refreshStrictSessionFromServer(client: SupabaseClient): Promise<string | null> {
  if (typeof fetch !== 'function') return null
  if (inFlightSessionRefresh) return inFlightSessionRefresh

  inFlightSessionRefresh = (async () => {
    try {
      const res = await fetch('/api/auth/session', {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
      })
      if (!res.ok) return null
      const json = (await res.json().catch(() => ({}))) as {
        authenticated?: boolean
        userId?: string
        accessToken?: string
        refreshToken?: string
      }
      if (!json.authenticated || !json.accessToken || !json.refreshToken) {
        return null
      }
      const { data, error } = await client.auth.setSession({
        access_token: json.accessToken,
        refresh_token: json.refreshToken,
      })
      if (error || !data.user) return null
      const check = validateOwnerSession(data.user, { isSandbox: false })
      return check.authorized ? check.userId : null
    } catch {
      return null
    } finally {
      inFlightSessionRefresh = null
    }
  })()

  return inFlightSessionRefresh
}

/**
 * Devuelve un cliente Supabase autorizado para producción.
 * - En Preview/Sandbox devuelve `null` (bloqueo total de escrituras/lecturas a producción).
 * - Cuando `NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH=true`, garantiza que TODA operación financiera
 *   ejecute con un JWT vigente del propietario autenticado (`auth.uid()` + `debt_slayer_owner`),
 *   renovándolo automáticamente vía `/api/auth/session` (cookie HttpOnly) si está por vencer,
 *   o lanzando `AuthSessionExpiredError` si la sesión fue revocada. Jamás cae en `anon`.
 */
export async function getAuthorizedProductionClient(): Promise<SupabaseClient | null> {
  if (isIsolatedPreviewMode()) return null
  const supabaseClient = getSupabaseClient()
  if (!supabaseClient) return null

  if (!isStrictSupabaseAuthEnabled()) {
    return supabaseClient
  }

  const {
    data: { session },
  } = await supabaseClient.auth.getSession()

  const nowSeconds = Math.floor(Date.now() / 1000)
  const expiresAt = session?.expires_at ?? 0
  const hasFreshToken =
    Boolean(session?.access_token) &&
    (expiresAt === 0 || expiresAt - nowSeconds > SESSION_REFRESH_BUFFER_SECONDS)

  if (hasFreshToken && session?.user) {
    const check = validateOwnerSession(session.user, { isSandbox: false })
    if (check.authorized) {
      return supabaseClient
    }
  }

  const refreshedOwnerId = await refreshStrictSessionFromServer(supabaseClient)
  if (refreshedOwnerId) {
    return supabaseClient
  }

  await supabaseClient.auth.signOut().catch(() => {})
  throw new AuthSessionExpiredError()
}

export async function fetchSupabaseDashboard(userId: string): Promise<DashboardSnapshot> {
  const client = await getAuthorizedProductionClient()
  if (!client) throw new Error('Supabase no configurado o modo Preview aislado')

  // Inicio del mes calendario actual en horario de Buenos Aires (UTC-3) para flujo mensual SIN límite de 80 filas
  const currentYearMonth = getBuenosAiresYearMonth(new Date())
  const monthStartIso = `${currentYearMonth}-01T00:00:00-03:00`

  const [
    profileRes,
    debtsRes,
    assetsRes,
    physRes,
    recentTxRes,
    monthTxRes,
    snapshotsRes,
    incomeSourcesRes,
    projectsRes,
    jobsRes,
    expenseTemplatesRes,
    customHabitsRes,
  ] = await Promise.all([
    client.from('profiles').select('*').eq('id', userId).maybeSingle(),
    client
      .from('debts')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true }),
    client
      .from('assets')
      .select('*')
      .eq('user_id', userId)
      .order('value_amount', { ascending: false }),
    client.from('physical_stats').select('*').eq('user_id', userId).maybeSingle(),
    client
      .from('transactions')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(80),
    client
      .from('transactions')
      .select('*')
      .eq('user_id', userId)
      .gte('created_at', monthStartIso)
      .order('created_at', { ascending: false }),
    client
      .from('financial_snapshots')
      .select('*')
      .eq('user_id', userId)
      .order('snapshot_date', { ascending: true }),
    client
      .from('income_sources')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    client
      .from('user_projects')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    client
      .from('user_jobs')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    client
      .from('expense_templates')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    client
      .from('custom_habits')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
  ])

  let profile = profileRes.data as ProfileRow | null
  if (!profile) {
    const { data: createdProfile, error: createProfileErr } = await client
      .from('profiles')
      .insert({
        id: userId,
        username: 'CHICHA',
        current_level: 1,
        current_xp: 0,
        net_worth: null,
        bank_balance_usd: null,
        cash_balance_usd: null,
        usd_ars_rate: null,
      })
      .select('*')
      .single()
    if (createProfileErr) {
      // Fallback si el esquema remoto aún tiene NOT NULL antes de aplicar 003
      const { data: fallbackProfile, error: fallbackErr } = await client
        .from('profiles')
        .insert({
          id: userId,
          username: 'CHICHA',
          current_level: 1,
          current_xp: 0,
          net_worth: 0,
        })
        .select('*')
        .single()
      if (fallbackErr) throw fallbackErr
      profile = fallbackProfile as ProfileRow
    } else {
      profile = createdProfile as ProfileRow
    }
  }

  const normalizedProfile: ProfileRow = {
    ...profile,
    username: profile.username || 'CHICHA',
    current_level: Number(profile.current_level ?? 1) || 1,
    current_xp: Number(profile.current_xp ?? 0) || 0,
    net_worth: toNullableNumber(profile.net_worth),
    bank_balance_usd: toNullableNumber(profile.bank_balance_usd),
    cash_balance_usd: toNullableNumber(profile.cash_balance_usd),
    bank_balance_ars: toNullableNumber(profile.bank_balance_ars),
    cash_balance_ars: toNullableNumber(profile.cash_balance_ars),
    usd_ars_rate: toNullableNumber(profile.usd_ars_rate),
  }

  const rawPhys = physRes.data as PhysicalStatsRow | null
  const physical: PhysicalStatsRow = rawPhys
    ? {
        id: rawPhys.id,
        user_id: rawPhys.user_id,
        weight_kg: toNullableNumber(rawPhys.weight_kg),
        target_weight_kg: toNullableNumber(rawPhys.target_weight_kg),
        sportclub_sessions_week: toNullableNumber(rawPhys.sportclub_sessions_week),
      }
    : {
        id: '',
        user_id: userId,
        weight_kg: null,
        target_weight_kg: null,
        sportclub_sessions_week: null,
      }

  const rawDebts = (debtsRes.data ?? []) as DebtRow[]
  const sortedActiveDebts = sortActiveDebtsByPriority(rawDebts)
  const paidDebts = rawDebts.filter((d) => !isDebtActive(d))
  const debts = [...sortedActiveDebts, ...paidDebts]
  const assets = (assetsRes.data ?? []) as AssetRow[]
  const transactions = (recentTxRes.data ?? []) as TransactionRow[]
  const monthlyTransactions = (monthTxRes.data ?? transactions) as TransactionRow[]
  // Tolerante si las tablas de 002/004 aún no fueron aplicadas en la base remota
  const snapshots = snapshotsRes.error ? [] : ((snapshotsRes.data ?? []) as FinancialSnapshotRow[])
  const incomeSources = incomeSourcesRes.error
    ? []
    : ((incomeSourcesRes.data ?? []) as IncomeSourceRow[])
  const projects = projectsRes.error ? [] : ((projectsRes.data ?? []) as UserProjectRow[])
  const jobs = jobsRes.error ? [] : ((jobsRes.data ?? []) as UserJobRow[])
  const expenseTemplates = expenseTemplatesRes.error
    ? []
    : ((expenseTemplatesRes.data ?? []) as ExpenseTemplateRow[])
  const customHabits = customHabitsRes.error
    ? []
    : ((customHabitsRes.data ?? []) as CustomHabitRow[])

  const metrics = computeLifeMetrics(assets, debts, monthlyTransactions, {
    bankBalanceArs: normalizedProfile.bank_balance_ars,
    cashBalanceArs: normalizedProfile.cash_balance_ars,
    bankBalanceUsd: normalizedProfile.bank_balance_usd,
    cashBalanceUsd: normalizedProfile.cash_balance_usd,
    usdArsRate: normalizedProfile.usd_ars_rate,
  })

  return {
    profile: {
      ...normalizedProfile,
      net_worth: metrics.hasFinancialData ? metrics.netWorth : null,
    },
    debts,
    assets,
    physical,
    transactions,
    monthlyTransactions,
    snapshots,
    progression: buildRealProgression(
      snapshots,
      {
        liquidityUsd: metrics.totalLiquidity,
        assetsUsd: metrics.totalAssets,
        debtsUsd: metrics.totalDebt,
        netWorthUsd: metrics.netWorth,
      },
      metrics.hasFinancialData,
    ),
    incomeSources,
    projects,
    jobs,
    expenseTemplates,
    customHabits,
  }
}

export async function syncProfileProgress(
  userId: string,
  patch: Partial<
    Pick<
      ProfileRow,
      | 'current_level'
      | 'current_xp'
      | 'net_worth'
      | 'bank_balance_usd'
      | 'cash_balance_usd'
      | 'bank_balance_ars'
      | 'cash_balance_ars'
      | 'usd_ars_rate'
    >
  >,
) {
  const client = await getAuthorizedProductionClient()
  if (!client) return
  const { error } = await client.from('profiles').update(patch).eq('id', userId)
  if (error) {
    // Fallback limpio si las columnas de migración 002 aún no existen en el esquema remoto
    const basePatch = {
      ...(patch.current_level !== undefined ? { current_level: patch.current_level } : {}),
      ...(patch.current_xp !== undefined ? { current_xp: patch.current_xp } : {}),
      ...(patch.net_worth !== undefined ? { net_worth: patch.net_worth } : {}),
    }
    const { error: fallbackErr } = await client.from('profiles').update(basePatch).eq('id', userId)
    if (fallbackErr) throw fallbackErr
  }
}

export async function upsertDailyFinancialSnapshot(
  userId: string,
  snapshot: {
    liquidityUsd: number
    assetsUsd: number
    debtsUsd: number
    netWorthUsd: number
  },
) {
  const client = await getAuthorizedProductionClient()
  if (!client) return
  const snapshotDate = getBuenosAiresDateIso(new Date())
  const { error } = await client.from('financial_snapshots').upsert(
    {
      user_id: userId,
      snapshot_date: snapshotDate,
      liquidity_usd: snapshot.liquidityUsd,
      assets_usd: snapshot.assetsUsd,
      debts_usd: snapshot.debtsUsd,
      net_worth_usd: snapshot.netWorthUsd,
    },
    { onConflict: 'user_id,snapshot_date' },
  )
  // No interrumpir el flujo si la tabla financial_snapshots aún no fue migrada
  if (error && !error.message.includes('financial_snapshots')) {
    console.error('Error guardando snapshot diario:', error)
  }
}

export async function insertTransactionRow(
  userId: string,
  payload: {
    type: TransactionType
    amount: number
    description: string
    currency?: CurrencyCode
    original_amount?: number
    payment_source?: string
  },
): Promise<TransactionRow | null> {
  const client = await getAuthorizedProductionClient()
  if (!client) return null
  const fullRow = {
    user_id: userId,
    type: payload.type,
    amount: payload.amount,
    description: payload.description,
    ...(payload.currency ? { currency: payload.currency } : {}),
    ...(payload.original_amount !== undefined ? { original_amount: payload.original_amount } : {}),
    ...(payload.payment_source ? { payment_source: payload.payment_source } : {}),
  }
  const { data, error } = await client.from('transactions').insert(fullRow).select('*').single()
  if (error) {
    const { data: fallbackData, error: fallbackErr } = await client
      .from('transactions')
      .insert({
        user_id: userId,
        type: payload.type,
        amount: payload.amount,
        description: payload.description,
      })
      .select('*')
      .single()
    if (fallbackErr) throw fallbackErr
    return fallbackData as TransactionRow
  }
  return data as TransactionRow
}

export async function updateDebtRow(
  debtId: string,
  patch: Partial<Pick<DebtRow, 'paid_amount' | 'total_amount' | 'is_active'>>,
) {
  const client = await getAuthorizedProductionClient()
  if (!client) return
  const { error } = await client.from('debts').update(patch).eq('id', debtId)
  if (error) throw error
}

export async function insertDebtRow(
  userId: string,
  payload: {
    name: string
    total_amount: number
    debt_category?: DebtCategory
    currency?: CurrencyCode
    original_amount?: number
  },
): Promise<DebtRow | null> {
  const client = await getAuthorizedProductionClient()
  if (!client) return null
  const { data, error } = await client
    .from('debts')
    .insert({
      user_id: userId,
      name: payload.name,
      total_amount: payload.total_amount,
      paid_amount: 0,
      is_active: true,
      ...(payload.debt_category ? { debt_category: payload.debt_category } : {}),
      ...(payload.currency ? { currency: payload.currency } : {}),
      ...(payload.original_amount !== undefined ? { original_amount: payload.original_amount } : {}),
    })
    .select('*')
    .single()
  if (error) {
    const { data: fallbackData, error: fallbackErr } = await client
      .from('debts')
      .insert({
        user_id: userId,
        name: payload.name,
        total_amount: payload.total_amount,
        paid_amount: 0,
        is_active: true,
      })
      .select('*')
      .single()
    if (fallbackErr) throw fallbackErr
    return fallbackData as DebtRow
  }
  return data as DebtRow
}

export async function insertAssetRow(
  userId: string,
  payload: {
    name: string
    value_amount: number
    asset_category: string
    currency?: CurrencyCode
    original_amount?: number
  },
): Promise<AssetRow | null> {
  const client = await getAuthorizedProductionClient()
  if (!client) return null
  const { data, error } = await client
    .from('assets')
    .insert({
      user_id: userId,
      name: payload.name,
      value_amount: payload.value_amount,
      asset_category: payload.asset_category,
      ...(payload.currency ? { currency: payload.currency } : {}),
      ...(payload.original_amount !== undefined ? { original_amount: payload.original_amount } : {}),
    })
    .select('*')
    .single()
  if (error) {
    const { data: fallbackData, error: fallbackErr } = await client
      .from('assets')
      .insert({
        user_id: userId,
        name: payload.name,
        value_amount: payload.value_amount,
        asset_category: payload.asset_category,
      })
      .select('*')
      .single()
    if (fallbackErr) throw fallbackErr
    return fallbackData as AssetRow
  }
  return data as AssetRow
}

export async function updateAssetRow(assetId: string, valueAmount: number) {
  const client = await getAuthorizedProductionClient()
  if (!client) return
  const { error } = await client
    .from('assets')
    .update({ value_amount: valueAmount })
    .eq('id', assetId)
  if (error) throw error
}

export async function deleteAssetRow(assetId: string) {
  const client = await getAuthorizedProductionClient()
  if (!client) return
  const { error } = await client.from('assets').delete().eq('id', assetId)
  if (error) throw error
}

export function createClientTxId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  return `${prefix}-${rand}`
}

function isMissingRpcError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false
  return (
    error.code === 'PGRST202' ||
    error.code === '42883' ||
    Boolean(error.message?.includes('Could not find the function'))
  )
}

export async function persistInitialBalancesAtomic(
  userId: string,
  payload: {
    bankBalanceArs: number | null
    cashBalanceArs: number | null
    bankBalanceUsd: number | null
    cashBalanceUsd: number | null
    usdArsRate: number | null
    totalAssets: number
    totalDebt: number
    netWorth: number
    description: string
    clientTxId: string
  },
): Promise<{ atomic: boolean; duplicate: boolean }> {
  const client = await getAuthorizedProductionClient()
  if (!client) return { atomic: false, duplicate: false }

  const snapshotDate = getBuenosAiresDateIso(new Date())

  // Intentar RPC multimoneda v2 (propuesta 005)
  const v2 = await client.rpc('mvp_set_initial_balances_v2', {
    p_user_id: userId,
    p_bank_ars: payload.bankBalanceArs,
    p_cash_ars: payload.cashBalanceArs,
    p_bank_usd: payload.bankBalanceUsd,
    p_cash_usd: payload.cashBalanceUsd,
    p_usd_ars_rate: payload.usdArsRate,
    p_total_assets: payload.totalAssets,
    p_total_debt: payload.totalDebt,
    p_snapshot_date: snapshotDate,
    p_description: payload.description,
    p_client_tx_id: payload.clientTxId,
  })
  if (!v2.error) {
    const res = v2.data as { duplicate?: boolean } | null
    return { atomic: true, duplicate: Boolean(res?.duplicate) }
  }
  if (!isMissingRpcError(v2.error)) throw v2.error

  // Fallback a RPC v1 (002a) si 005 aún no fue aplicada en la base remota
  const { data, error } = await client.rpc('mvp_set_initial_balances', {
    p_user_id: userId,
    p_bank_usd: payload.bankBalanceUsd,
    p_cash_usd: payload.cashBalanceUsd,
    p_usd_ars_rate: payload.usdArsRate,
    p_total_assets: payload.totalAssets,
    p_total_debt: payload.totalDebt,
    p_snapshot_date: snapshotDate,
    p_description: payload.description,
    p_client_tx_id: payload.clientTxId,
  })

  if (!error) {
    const res = data as { duplicate?: boolean } | null
    return { atomic: true, duplicate: Boolean(res?.duplicate) }
  }
  if (!isMissingRpcError(error)) throw error

  const liquidityTotal =
    Math.round(((payload.bankBalanceUsd ?? 0) + (payload.cashBalanceUsd ?? 0)) * 100) / 100

  await Promise.all([
    syncProfileProgress(userId, {
      bank_balance_ars: payload.bankBalanceArs,
      cash_balance_ars: payload.cashBalanceArs,
      bank_balance_usd: payload.bankBalanceUsd,
      cash_balance_usd: payload.cashBalanceUsd,
      usd_ars_rate: payload.usdArsRate,
      net_worth: payload.netWorth,
    }),
    insertTransactionRow(userId, {
      type: 'initial_balance',
      amount: liquidityTotal,
      description: payload.description,
      currency: 'USD',
    }),
    upsertDailyFinancialSnapshot(userId, {
      liquidityUsd: liquidityTotal,
      assetsUsd: payload.totalAssets,
      debtsUsd: payload.totalDebt,
      netWorthUsd: payload.netWorth,
    }),
  ])
  return { atomic: false, duplicate: false }
}

export async function persistIncomeAtomic(
  userId: string,
  payload: {
    account: 'bank' | 'cash'
    amountUsd: number
    txType: TransactionType
    nextLevel: number
    nextXp: number
    bankBalanceArs: number | null
    cashBalanceArs: number | null
    bankBalanceUsd: number | null
    cashBalanceUsd: number | null
    totalAssets: number
    totalDebt: number
    netWorth: number
    description: string
    currency: CurrencyCode
    originalAmount: number
    projectId?: string | null
    jobId?: string | null
    clientTxId: string
  },
): Promise<{ atomic: boolean; duplicate: boolean }> {
  const client = await getAuthorizedProductionClient()
  if (!client) return { atomic: false, duplicate: false }

  const snapshotDate = getBuenosAiresDateIso(new Date())

  // Intentar RPC multimoneda v2 (propuesta 005)
  const v2 = await client.rpc('mvp_record_income_v2', {
    p_user_id: userId,
    p_account: payload.account,
    p_currency: payload.currency,
    p_original_amount: payload.originalAmount,
    p_amount_usd: payload.amountUsd,
    p_tx_type: payload.txType,
    p_next_level: payload.nextLevel,
    p_next_xp: payload.nextXp,
    p_total_assets: payload.totalAssets,
    p_total_debt: payload.totalDebt,
    p_snapshot_date: snapshotDate,
    p_description: payload.description,
    p_project_id: payload.projectId ?? null,
    p_job_id: payload.jobId ?? null,
    p_client_tx_id: payload.clientTxId,
  })
  if (!v2.error) {
    const res = v2.data as { duplicate?: boolean } | null
    return { atomic: true, duplicate: Boolean(res?.duplicate) }
  }
  if (!isMissingRpcError(v2.error)) throw v2.error

  const { data, error } = await client.rpc('mvp_record_income', {
    p_user_id: userId,
    p_account: payload.account,
    p_amount_usd: payload.amountUsd,
    p_tx_type: payload.txType,
    p_next_level: payload.nextLevel,
    p_next_xp: payload.nextXp,
    p_total_assets: payload.totalAssets,
    p_total_debt: payload.totalDebt,
    p_snapshot_date: snapshotDate,
    p_description: payload.description,
    p_currency: payload.currency,
    p_original_amount: payload.originalAmount,
    p_client_tx_id: payload.clientTxId,
  })

  if (!error) {
    const res = data as { duplicate?: boolean; transaction_id?: string } | null
    if (!res?.duplicate && res?.transaction_id && payload.projectId) {
      await client
        .from('transactions')
        .update({ project_id: payload.projectId })
        .eq('id', res.transaction_id)
    }
    return { atomic: true, duplicate: Boolean(res?.duplicate) }
  }
  if (!isMissingRpcError(error)) throw error

  const liquidityTotal =
    Math.round(((payload.bankBalanceUsd ?? 0) + (payload.cashBalanceUsd ?? 0)) * 100) / 100

  await Promise.all([
    insertTransactionRow(userId, {
      type: payload.txType,
      amount: payload.amountUsd,
      description: payload.description,
      currency: payload.currency,
      original_amount: payload.originalAmount,
      payment_source: payload.account,
    }),
    syncProfileProgress(userId, {
      current_level: payload.nextLevel,
      current_xp: payload.nextXp,
      bank_balance_ars: payload.bankBalanceArs,
      cash_balance_ars: payload.cashBalanceArs,
      bank_balance_usd: payload.bankBalanceUsd,
      cash_balance_usd: payload.cashBalanceUsd,
      net_worth: payload.netWorth,
    }),
    upsertDailyFinancialSnapshot(userId, {
      liquidityUsd: liquidityTotal,
      assetsUsd: payload.totalAssets,
      debtsUsd: payload.totalDebt,
      netWorthUsd: payload.netWorth,
    }),
  ])
  return { atomic: false, duplicate: false }
}

export async function persistExpenseAtomic(
  userId: string,
  payload: {
    source: 'bank' | 'cash' | 'card'
    cardDebtId?: string
    cardNextTotal?: number
    amountUsd: number
    txType: TransactionType
    bankBalanceArs: number | null
    cashBalanceArs: number | null
    bankBalanceUsd: number | null
    cashBalanceUsd: number | null
    totalAssets: number
    totalDebt: number
    netWorth: number
    description: string
    currency: CurrencyCode
    originalAmount: number
    clientTxId: string
  },
): Promise<{ atomic: boolean; duplicate: boolean }> {
  const client = await getAuthorizedProductionClient()
  if (!client) return { atomic: false, duplicate: false }

  const snapshotDate = getBuenosAiresDateIso(new Date())

  // Intentar RPC multimoneda v2 (propuesta 005)
  const v2 = await client.rpc('mvp_record_expense_v2', {
    p_user_id: userId,
    p_source: payload.source,
    p_card_debt_id: payload.cardDebtId ?? null,
    p_currency: payload.currency,
    p_original_amount: payload.originalAmount,
    p_amount_usd: payload.amountUsd,
    p_tx_type: payload.txType,
    p_total_assets: payload.totalAssets,
    p_snapshot_date: snapshotDate,
    p_description: payload.description,
    p_client_tx_id: payload.clientTxId,
  })
  if (!v2.error) {
    const res = v2.data as { duplicate?: boolean } | null
    return { atomic: true, duplicate: Boolean(res?.duplicate) }
  }
  if (!isMissingRpcError(v2.error)) throw v2.error

  const { data, error } = await client.rpc('mvp_record_expense', {
    p_user_id: userId,
    p_source: payload.source,
    p_card_debt_id: payload.cardDebtId ?? null,
    p_amount_usd: payload.amountUsd,
    p_tx_type: payload.txType,
    p_total_assets: payload.totalAssets,
    p_snapshot_date: snapshotDate,
    p_description: payload.description,
    p_currency: payload.currency,
    p_original_amount: payload.originalAmount,
    p_client_tx_id: payload.clientTxId,
  })

  if (!error) {
    const res = data as { duplicate?: boolean } | null
    return { atomic: true, duplicate: Boolean(res?.duplicate) }
  }
  if (!isMissingRpcError(error)) throw error

  const liquidityTotal =
    Math.round(((payload.bankBalanceUsd ?? 0) + (payload.cashBalanceUsd ?? 0)) * 100) / 100

  const ops: Array<Promise<unknown>> = [
    insertTransactionRow(userId, {
      type: payload.txType,
      amount: payload.amountUsd,
      description: payload.description,
      currency: payload.currency,
      original_amount: payload.originalAmount,
      payment_source: payload.source,
    }),
    syncProfileProgress(userId, {
      bank_balance_ars: payload.bankBalanceArs,
      cash_balance_ars: payload.cashBalanceArs,
      bank_balance_usd: payload.bankBalanceUsd,
      cash_balance_usd: payload.cashBalanceUsd,
      net_worth: payload.netWorth,
    }),
    upsertDailyFinancialSnapshot(userId, {
      liquidityUsd: liquidityTotal,
      assetsUsd: payload.totalAssets,
      debtsUsd: payload.totalDebt,
      netWorthUsd: payload.netWorth,
    }),
  ]
  if (payload.source === 'card' && payload.cardDebtId && payload.cardNextTotal !== undefined) {
    ops.push(updateDebtRow(payload.cardDebtId, { total_amount: payload.cardNextTotal, is_active: true }))
  }
  await Promise.all(ops)
  return { atomic: false, duplicate: false }
}

export async function persistDebtPaymentAtomic(
  userId: string,
  payload: {
    debtId: string
    source: 'bank' | 'cash' | 'external'
    paymentCurrency: CurrencyCode
    sourceDebitAmount: number
    amountUsd: number
    nextPaidAmount: number
    debtIsActive: boolean
    nextLevel: number
    nextXp: number
    bankBalanceArs: number | null
    cashBalanceArs: number | null
    bankBalanceUsd: number | null
    cashBalanceUsd: number | null
    totalAssets: number
    totalDebt: number
    netWorth: number
    description: string
    clientTxId: string
  },
): Promise<{ atomic: boolean; duplicate: boolean }> {
  const client = await getAuthorizedProductionClient()
  if (!client) return { atomic: false, duplicate: false }

  const snapshotDate = getBuenosAiresDateIso(new Date())

  // Intentar RPC multimoneda v2 (propuesta 005)
  const v2 = await client.rpc('mvp_record_debt_payment_v2', {
    p_user_id: userId,
    p_debt_id: payload.debtId,
    p_source: payload.source,
    p_payment_currency: payload.paymentCurrency,
    p_source_debit_amount: payload.sourceDebitAmount,
    p_amount_usd: payload.amountUsd,
    p_next_level: payload.nextLevel,
    p_next_xp: payload.nextXp,
    p_total_assets: payload.totalAssets,
    p_snapshot_date: snapshotDate,
    p_description: payload.description,
    p_client_tx_id: payload.clientTxId,
  })
  if (!v2.error) {
    const res = v2.data as { duplicate?: boolean } | null
    return { atomic: true, duplicate: Boolean(res?.duplicate) }
  }
  if (!isMissingRpcError(v2.error)) throw v2.error

  const { data, error } = await client.rpc('mvp_record_debt_payment', {
    p_user_id: userId,
    p_debt_id: payload.debtId,
    p_source: payload.source,
    p_amount_usd: payload.amountUsd,
    p_next_level: payload.nextLevel,
    p_next_xp: payload.nextXp,
    p_total_assets: payload.totalAssets,
    p_snapshot_date: snapshotDate,
    p_description: payload.description,
    p_client_tx_id: payload.clientTxId,
  })

  if (!error) {
    const res = data as { duplicate?: boolean } | null
    return { atomic: true, duplicate: Boolean(res?.duplicate) }
  }
  if (!isMissingRpcError(error)) throw error

  const liquidityTotal =
    Math.round(((payload.bankBalanceUsd ?? 0) + (payload.cashBalanceUsd ?? 0)) * 100) / 100

  await Promise.all([
    updateDebtRow(payload.debtId, {
      paid_amount: payload.nextPaidAmount,
      is_active: payload.debtIsActive,
    }),
    syncProfileProgress(userId, {
      current_level: payload.nextLevel,
      current_xp: payload.nextXp,
      bank_balance_ars: payload.bankBalanceArs,
      cash_balance_ars: payload.cashBalanceArs,
      bank_balance_usd: payload.bankBalanceUsd,
      cash_balance_usd: payload.cashBalanceUsd,
      net_worth: payload.netWorth,
    }),
    insertTransactionRow(userId, {
      type: 'debt_attack',
      amount: payload.amountUsd,
      description: payload.description,
      currency: payload.paymentCurrency,
      original_amount: payload.sourceDebitAmount,
      payment_source: payload.source,
    }),
    upsertDailyFinancialSnapshot(userId, {
      liquidityUsd: liquidityTotal,
      assetsUsd: payload.totalAssets,
      debtsUsd: payload.totalDebt,
      netWorthUsd: payload.netWorth,
    }),
  ])
  return { atomic: false, duplicate: false }
}

export async function persistAssetAdditionAtomic(
  userId: string,
  payload: {
    name: string
    valueUsd: number
    category: string
    currency: CurrencyCode
    originalAmount: number
    funding: 'initial' | 'bank' | 'cash'
    nextLevel: number
    nextXp: number
    bankBalanceArs: number | null
    cashBalanceArs: number | null
    bankBalanceUsd: number | null
    cashBalanceUsd: number | null
    totalAssets: number
    totalDebt: number
    netWorth: number
    description: string
    clientTxId: string
  },
): Promise<{ atomic: boolean; duplicate: boolean; assetId?: string }> {
  const client = await getAuthorizedProductionClient()
  if (!client) return { atomic: false, duplicate: false }

  const snapshotDate = getBuenosAiresDateIso(new Date())

  const v2 = await client.rpc('mvp_record_asset_addition_v2', {
    p_user_id: userId,
    p_name: payload.name,
    p_value_usd: payload.valueUsd,
    p_category: payload.category,
    p_currency: payload.currency,
    p_original_amount: payload.originalAmount,
    p_funding: payload.funding,
    p_next_level: payload.nextLevel,
    p_next_xp: payload.nextXp,
    p_snapshot_date: snapshotDate,
    p_description: payload.description,
    p_client_tx_id: payload.clientTxId,
  })
  if (!v2.error) {
    const res = v2.data as { duplicate?: boolean; asset_id?: string } | null
    return { atomic: true, duplicate: Boolean(res?.duplicate), assetId: res?.asset_id }
  }
  if (!isMissingRpcError(v2.error)) throw v2.error

  const { data, error } = await client.rpc('mvp_record_asset_addition', {
    p_user_id: userId,
    p_name: payload.name,
    p_value_usd: payload.valueUsd,
    p_category: payload.category,
    p_currency: payload.currency,
    p_original_amount: payload.originalAmount,
    p_funding: payload.funding,
    p_next_level: payload.nextLevel,
    p_next_xp: payload.nextXp,
    p_snapshot_date: snapshotDate,
    p_description: payload.description,
    p_client_tx_id: payload.clientTxId,
  })

  if (!error) {
    const res = data as { duplicate?: boolean; asset_id?: string } | null
    return { atomic: true, duplicate: Boolean(res?.duplicate), assetId: res?.asset_id }
  }
  if (!isMissingRpcError(error)) throw error

  const liquidityTotal =
    Math.round(((payload.bankBalanceUsd ?? 0) + (payload.cashBalanceUsd ?? 0)) * 100) / 100

  const inserted = await insertAssetRow(userId, {
    name: payload.name,
    value_amount: payload.valueUsd,
    asset_category: payload.category,
    currency: payload.currency,
    original_amount: payload.originalAmount,
  })
  await Promise.all([
    syncProfileProgress(userId, {
      current_level: payload.nextLevel,
      current_xp: payload.nextXp,
      bank_balance_ars: payload.bankBalanceArs,
      cash_balance_ars: payload.cashBalanceArs,
      bank_balance_usd: payload.bankBalanceUsd,
      cash_balance_usd: payload.cashBalanceUsd,
      net_worth: payload.netWorth,
    }),
    insertTransactionRow(userId, {
      type: 'asset_added',
      amount: payload.valueUsd,
      description: payload.description,
      currency: payload.currency,
      original_amount: payload.originalAmount,
      payment_source: payload.funding,
    }),
    upsertDailyFinancialSnapshot(userId, {
      liquidityUsd: liquidityTotal,
      assetsUsd: payload.totalAssets,
      debtsUsd: payload.totalDebt,
      netWorthUsd: payload.netWorth,
    }),
  ])
  return { atomic: false, duplicate: false, assetId: inserted?.id }
}

export async function persistDebtCreationAtomic(
  userId: string,
  payload: {
    name: string
    totalUsd: number
    debtCategory: DebtCategory
    currency: CurrencyCode
    originalAmount: number
    txType: TransactionType
    bankBalanceUsd: number | null
    cashBalanceUsd: number | null
    totalAssets: number
    totalDebt: number
    netWorth: number
    description: string
    clientTxId: string
  },
): Promise<{ atomic: boolean; duplicate: boolean; debtId?: string }> {
  const client = await getAuthorizedProductionClient()
  if (!client) return { atomic: false, duplicate: false }

  const snapshotDate = getBuenosAiresDateIso(new Date())
  const { data, error } = await client.rpc('mvp_record_debt_creation', {
    p_user_id: userId,
    p_name: payload.name,
    p_total_usd: payload.totalUsd,
    p_debt_category: payload.debtCategory,
    p_currency: payload.currency,
    p_original_amount: payload.originalAmount,
    p_tx_type: payload.txType,
    p_snapshot_date: snapshotDate,
    p_description: payload.description,
    p_client_tx_id: payload.clientTxId,
  })

  if (!error) {
    const res = data as { duplicate?: boolean; debt_id?: string } | null
    return { atomic: true, duplicate: Boolean(res?.duplicate), debtId: res?.debt_id }
  }
  if (!isMissingRpcError(error)) throw error

  const liquidityTotal =
    Math.round(((payload.bankBalanceUsd ?? 0) + (payload.cashBalanceUsd ?? 0)) * 100) / 100

  const inserted = await insertDebtRow(userId, {
    name: payload.name,
    total_amount: payload.totalUsd,
    debt_category: payload.debtCategory,
    currency: payload.currency,
    original_amount: payload.originalAmount,
  })
  await Promise.all([
    syncProfileProgress(userId, { net_worth: payload.netWorth }),
    insertTransactionRow(userId, {
      type: payload.txType,
      amount: payload.totalUsd,
      description: payload.description,
      currency: payload.currency,
      original_amount: payload.originalAmount,
    }),
    upsertDailyFinancialSnapshot(userId, {
      liquidityUsd: liquidityTotal,
      assetsUsd: payload.totalAssets,
      debtsUsd: payload.totalDebt,
      netWorthUsd: payload.netWorth,
    }),
  ])
  return { atomic: false, duplicate: false, debtId: inserted?.id }
}

/**
 * Persiste el orden manual de prioridad de deudas activas de forma atómica (sin duplicados ni huecos).
 * Jamás modifica montos, saldos de caja, patrimonio ni transacciones.
 */
export async function persistDebtPriorityOrder(
  userId: string,
  orderedActiveIds: string[],
): Promise<{ atomic: boolean }> {
  const client = await getAuthorizedProductionClient()
  if (!client || orderedActiveIds.length === 0) return { atomic: false }

  const { error } = await client.rpc('mvp_reorder_debts', {
    p_user_id: userId,
    p_debt_ids: orderedActiveIds,
  })

  if (!error) return { atomic: true }
  if (!isMissingRpcError(error)) throw error

  // Fallback si la migración 005 todavía no fue aplicada en la base remota
  const updates = orderedActiveIds.map((debtId, idx) =>
    client
      .from('debts')
      .update({ priority_order: idx + 1 })
      .eq('id', debtId)
      .eq('user_id', userId),
  )
  const results = await Promise.all(updates)
  const firstErr = results.find((r) => r.error)?.error
  if (firstErr) {
    const code = (firstErr as { code?: string }).code ?? ''
    if (code === '42703' || code === 'PGRST204') {
      // Columna priority_order aún no creada en producción (propuesta 005 pendiente de autorización)
      return { atomic: false }
    }
    throw firstErr
  }
  return { atomic: false }
}

export async function updatePhysicalStatsRow(
  physicalId: string,
  patch: Partial<Pick<PhysicalStatsRow, 'weight_kg' | 'target_weight_kg' | 'sportclub_sessions_week'>>,
  userId?: string,
): Promise<string | null> {
  const client = await getAuthorizedProductionClient()
  if (!client) return physicalId || null

  if (physicalId) {
    const { error } = await client.from('physical_stats').update(patch).eq('id', physicalId)
    if (error) throw error
    return physicalId
  }

  if (!userId) return null
  const { data, error } = await client
    .from('physical_stats')
    .insert({
      user_id: userId,
      weight_kg: patch.weight_kg ?? null,
      target_weight_kg: patch.target_weight_kg ?? null,
      sportclub_sessions_week: patch.sportclub_sessions_week ?? null,
    })
    .select('id')
    .single()
  if (error) throw error
  return (data as { id?: string } | null)?.id ?? null
}

// =============================================================================
// CATÁLOGOS 100% PERSONALIZADOS DEL USUARIO (Propuesta 004)
// =============================================================================

export async function insertIncomeSourceRow(
  userId: string,
  payload: {
    name: string
    amount: number
    currency: CurrencyCode
    frequency: RecurrenceFrequency
    notes?: string | null
  },
): Promise<IncomeSourceRow | null> {
  const client = await getAuthorizedProductionClient()
  if (!client) return null
  const { data, error } = await client
    .from('income_sources')
    .insert({ user_id: userId, ...payload })
    .select('*')
    .single()
  if (error) throw error
  return data as IncomeSourceRow
}

export async function updateIncomeSourceRow(
  id: string,
  patch: Partial<Pick<IncomeSourceRow, 'name' | 'amount' | 'currency' | 'frequency' | 'notes'>>,
) {
  const client = await getAuthorizedProductionClient()
  if (!client) return
  const { error } = await client.from('income_sources').update(patch).eq('id', id)
  if (error) throw error
}

export async function deleteIncomeSourceRow(id: string) {
  const client = await getAuthorizedProductionClient()
  if (!client) return
  const { error } = await client.from('income_sources').delete().eq('id', id)
  if (error) throw error
}

export async function insertUserProjectRow(
  userId: string,
  payload: { name: string; description?: string | null },
): Promise<UserProjectRow | null> {
  const client = await getAuthorizedProductionClient()
  if (!client) return null
  const { data, error } = await client
    .from('user_projects')
    .insert({ user_id: userId, name: payload.name, description: payload.description ?? null, status: 'active' })
    .select('*')
    .single()
  if (error) throw error
  return data as UserProjectRow
}

export async function updateUserProjectRow(
  id: string,
  patch: Partial<Pick<UserProjectRow, 'name' | 'description' | 'status'>>,
) {
  const client = await getAuthorizedProductionClient()
  if (!client) return
  const { error } = await client.from('user_projects').update(patch).eq('id', id)
  if (error) throw error
}

export async function deleteUserProjectRow(id: string) {
  const client = await getAuthorizedProductionClient()
  if (!client) return
  const { error } = await client.from('user_projects').delete().eq('id', id)
  if (error) throw error
}

export async function insertExpenseTemplateRow(
  userId: string,
  payload: {
    kind: 'variable' | 'fixed'
    name: string
    amount: number
    currency: CurrencyCode
    frequency?: RecurrenceFrequency | null
    due_day?: number | null
    category?: string | null
  },
): Promise<ExpenseTemplateRow | null> {
  const client = await getAuthorizedProductionClient()
  if (!client) return null
  const { data, error } = await client
    .from('expense_templates')
    .insert({ user_id: userId, ...payload })
    .select('*')
    .single()
  if (error) throw error
  return data as ExpenseTemplateRow
}

export async function updateExpenseTemplateRow(
  id: string,
  patch: Partial<
    Pick<ExpenseTemplateRow, 'name' | 'amount' | 'currency' | 'frequency' | 'due_day' | 'category'>
  >,
) {
  const client = await getAuthorizedProductionClient()
  if (!client) return
  const { error } = await client.from('expense_templates').update(patch).eq('id', id)
  if (error) throw error
}

export async function deleteExpenseTemplateRow(id: string) {
  const client = await getAuthorizedProductionClient()
  if (!client) return
  const { error } = await client.from('expense_templates').delete().eq('id', id)
  if (error) throw error
}

export async function insertCustomHabitRow(
  userId: string,
  payload: { name: string; counts_as_workout: boolean; xp_reward: number },
): Promise<CustomHabitRow | null> {
  const client = await getAuthorizedProductionClient()
  if (!client) return null
  const { data, error } = await client
    .from('custom_habits')
    .insert({ user_id: userId, ...payload })
    .select('*')
    .single()
  if (error) throw error
  return data as CustomHabitRow
}

export async function updateCustomHabitRow(
  id: string,
  patch: Partial<Pick<CustomHabitRow, 'name' | 'counts_as_workout' | 'xp_reward'>>,
) {
  const client = await getAuthorizedProductionClient()
  if (!client) return
  const { error } = await client.from('custom_habits').update(patch).eq('id', id)
  if (error) throw error
}

export async function deleteCustomHabitRow(id: string) {
  const client = await getAuthorizedProductionClient()
  if (!client) return
  const { error } = await client.from('custom_habits').delete().eq('id', id)
  if (error) throw error
}

export async function insertUserJobRow(
  userId: string,
  payload: {
    employer: string
    role_title: string
    job_type: JobEmploymentType
    expected_salary: number
    currency: CurrencyCode
    frequency: RecurrenceFrequency
    pay_day?: number | null
    start_date?: string | null
    notes?: string | null
    status?: JobStatus
  },
): Promise<UserJobRow | null> {
  const client = await getAuthorizedProductionClient()
  if (!client) return null
  const { data, error } = await client
    .from('user_jobs')
    .insert({
      user_id: userId,
      employer: payload.employer,
      role_title: payload.role_title,
      job_type: payload.job_type,
      expected_salary: payload.expected_salary,
      currency: payload.currency,
      frequency: payload.frequency,
      pay_day: payload.pay_day ?? null,
      start_date: payload.start_date ?? null,
      notes: payload.notes ?? null,
      status: payload.status ?? 'active',
    })
    .select('*')
    .single()
  if (error) throw error
  return data as UserJobRow
}

export async function updateUserJobRow(
  id: string,
  patch: Partial<
    Pick<
      UserJobRow,
      | 'employer'
      | 'role_title'
      | 'job_type'
      | 'expected_salary'
      | 'currency'
      | 'frequency'
      | 'pay_day'
      | 'start_date'
      | 'notes'
      | 'status'
    >
  >,
) {
  const client = await getAuthorizedProductionClient()
  if (!client) return
  const { error } = await client.from('user_jobs').update(patch).eq('id', id)
  if (error) throw error
}

export async function deleteUserJobRow(id: string) {
  const client = await getAuthorizedProductionClient()
  if (!client) return
  const { error } = await client.from('user_jobs').delete().eq('id', id)
  if (error) throw error
}
