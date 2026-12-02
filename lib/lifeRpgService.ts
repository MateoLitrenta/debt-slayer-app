import { getSupabaseClient, isIsolatedPreviewMode } from '@/utils/supabase/client'
import type {
  AssetRow,
  CurrencyCode,
  DashboardSnapshot,
  DebtCategory,
  DebtRow,
  FinancialSnapshotRow,
  PhysicalStatsRow,
  ProfileRow,
  TransactionRow,
  TransactionType,
} from '@/types/database'
import {
  DEFAULT_USD_ARS_RATE,
  buildRealProgression,
  computeLifeMetrics,
  getBuenosAiresDateIso,
  getBuenosAiresYearMonth,
} from '@/lib/rpgLogic'

function getAuthorizedProductionClient() {
  if (isIsolatedPreviewMode()) return null
  return getSupabaseClient()
}

export async function fetchSupabaseDashboard(userId: string): Promise<DashboardSnapshot> {
  const client = getAuthorizedProductionClient()
  if (!client) throw new Error('Supabase no configurado o modo Preview aislado')

  // Inicio del mes calendario actual en horario de Buenos Aires (UTC-3) para flujo mensual SIN límite de 80 filas
  const currentYearMonth = getBuenosAiresYearMonth(new Date())
  const monthStartIso = `${currentYearMonth}-01T00:00:00-03:00`

  const [profileRes, debtsRes, assetsRes, physRes, recentTxRes, monthTxRes, snapshotsRes] =
    await Promise.all([
      client.from('profiles').select('*').eq('id', userId).maybeSingle(),
      client
        .from('debts')
        .select('*')
        .eq('user_id', userId)
        .order('total_amount', { ascending: false }),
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
    ])

  let profile = profileRes.data as ProfileRow | null
  if (!profile) {
    const { data: createdProfile, error: createProfileErr } = await client
      .from('profiles')
      .insert({
        id: userId,
        username: 'Chicha',
        current_level: 1,
        current_xp: 250,
        net_worth: 0,
      })
      .select('*')
      .single()
    if (createProfileErr) throw createProfileErr
    profile = createdProfile as ProfileRow
  }

  const normalizedProfile: ProfileRow = {
    ...profile,
    bank_balance_usd: Number(profile.bank_balance_usd ?? 0),
    cash_balance_usd: Number(profile.cash_balance_usd ?? 0),
    usd_ars_rate: Number(profile.usd_ars_rate ?? DEFAULT_USD_ARS_RATE),
  }

  let physical = physRes.data as PhysicalStatsRow | null
  if (!physical) {
    const { data: createdPhys, error: createPhysErr } = await client
      .from('physical_stats')
      .insert({
        user_id: userId,
        weight_kg: 82.4,
        target_weight_kg: 76.0,
        sportclub_sessions_week: 3,
      })
      .select('*')
      .single()
    if (createPhysErr) throw createPhysErr
    physical = createdPhys as PhysicalStatsRow
  }

  const debts = (debtsRes.data ?? []) as DebtRow[]
  const assets = (assetsRes.data ?? []) as AssetRow[]
  const transactions = (recentTxRes.data ?? []) as TransactionRow[]
  const monthlyTransactions = (monthTxRes.data ?? transactions) as TransactionRow[]
  // Tolerante si la tabla financial_snapshots aún no se aplicó mediante migración 002
  const snapshots = snapshotsRes.error ? [] : ((snapshotsRes.data ?? []) as FinancialSnapshotRow[])

  const metrics = computeLifeMetrics(assets, debts, monthlyTransactions, {
    bankBalanceUsd: normalizedProfile.bank_balance_usd,
    cashBalanceUsd: normalizedProfile.cash_balance_usd,
  })

  return {
    profile: { ...normalizedProfile, net_worth: metrics.netWorth },
    debts,
    assets,
    physical,
    transactions,
    monthlyTransactions,
    snapshots,
    progression: buildRealProgression(snapshots, {
      liquidityUsd: metrics.totalLiquidity,
      assetsUsd: metrics.totalAssets,
      debtsUsd: metrics.totalDebt,
      netWorthUsd: metrics.netWorth,
    }),
  }
}

export async function syncProfileProgress(
  userId: string,
  patch: Partial<
    Pick<
      ProfileRow,
      'current_level' | 'current_xp' | 'net_worth' | 'bank_balance_usd' | 'cash_balance_usd' | 'usd_ars_rate'
    >
  >,
) {
  const client = getAuthorizedProductionClient()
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
  const client = getAuthorizedProductionClient()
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
  const client = getAuthorizedProductionClient()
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
  const client = getAuthorizedProductionClient()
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
  const client = getAuthorizedProductionClient()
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
  const client = getAuthorizedProductionClient()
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
  const client = getAuthorizedProductionClient()
  if (!client) return
  const { error } = await client
    .from('assets')
    .update({ value_amount: valueAmount })
    .eq('id', assetId)
  if (error) throw error
}

export async function deleteAssetRow(assetId: string) {
  const client = getAuthorizedProductionClient()
  if (!client) return
  const { error } = await client.from('assets').delete().eq('id', assetId)
  if (error) throw error
}

export async function updatePhysicalStatsRow(
  physicalId: string,
  patch: Partial<Pick<PhysicalStatsRow, 'weight_kg' | 'target_weight_kg' | 'sportclub_sessions_week'>>,
) {
  const client = getAuthorizedProductionClient()
  if (!client) return
  const { error } = await client.from('physical_stats').update(patch).eq('id', physicalId)
  if (error) throw error
}
