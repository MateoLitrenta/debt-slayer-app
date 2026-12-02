import { getSupabaseClient, isIsolatedPreviewMode } from '@/utils/supabase/client'

function getAuthorizedProductionClient() {
  if (isIsolatedPreviewMode()) return null
  return getSupabaseClient()
}
import type {
  AssetRow,
  DashboardSnapshot,
  DebtRow,
  PhysicalStatsRow,
  ProfileRow,
  TransactionRow,
  TransactionType,
} from '@/types/database'
import { buildBaselineProgression, computeLifeMetrics } from '@/lib/rpgLogic'

export async function fetchSupabaseDashboard(userId: string): Promise<DashboardSnapshot> {
  const client = getAuthorizedProductionClient()
  if (!client) throw new Error('Supabase no configurado')

  const [profileRes, debtsRes, assetsRes, physRes, txRes] = await Promise.all([
    client.from('profiles').select('*').eq('id', userId).maybeSingle(),
    client.from('debts').select('*').eq('user_id', userId).order('total_amount', { ascending: false }),
    client.from('assets').select('*').eq('user_id', userId).order('value_amount', { ascending: false }),
    client.from('physical_stats').select('*').eq('user_id', userId).maybeSingle(),
    client
      .from('transactions')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(80),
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
  const transactions = (txRes.data ?? []) as TransactionRow[]
  const metrics = computeLifeMetrics(assets, debts, transactions)

  return {
    profile: { ...profile, net_worth: metrics.netWorth },
    debts,
    assets,
    physical,
    transactions,
    progression: buildBaselineProgression(metrics.grossPositive, metrics.grossNegative),
  }
}

export async function syncProfileProgress(
  userId: string,
  patch: Pick<ProfileRow, 'current_level' | 'current_xp' | 'net_worth'>,
) {
  const client = getAuthorizedProductionClient()
  if (!client) return
  const { error } = await client.from('profiles').update(patch).eq('id', userId)
  if (error) throw error
}

export async function insertTransactionRow(
  userId: string,
  payload: { type: TransactionType; amount: number; description: string },
): Promise<TransactionRow | null> {
  const client = getAuthorizedProductionClient()
  if (!client) return null
  const { data, error } = await client
    .from('transactions')
    .insert({
      user_id: userId,
      type: payload.type,
      amount: payload.amount,
      description: payload.description,
    })
    .select('*')
    .single()
  if (error) throw error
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
  payload: { name: string; total_amount: number },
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
    })
    .select('*')
    .single()
  if (error) throw error
  return data as DebtRow
}

export async function insertAssetRow(
  userId: string,
  payload: { name: string; value_amount: number; asset_category: string },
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
    })
    .select('*')
    .single()
  if (error) throw error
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
