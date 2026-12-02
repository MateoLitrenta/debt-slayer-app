export type CurrencyCode = 'USD' | 'ARS'

export type DebtCategory = 'personal' | 'card' | 'loan'

export type LiquidityAccount = 'bank' | 'cash'

export type ExpensePaymentSource = 'bank' | 'cash' | 'card'

export type DebtPaymentSource = 'bank' | 'cash' | 'external'

export type AssetFundingSource = 'initial' | 'bank' | 'cash'

export interface ProfileRow {
  id: string
  username: string
  current_level: number
  current_xp: number
  net_worth: number | null
  bank_balance_usd?: number | null
  cash_balance_usd?: number | null
  usd_ars_rate?: number | null
}

export interface DebtRow {
  id: string
  user_id: string
  name: string
  total_amount: number
  paid_amount: number
  is_active: boolean
  debt_category?: DebtCategory
  currency?: CurrencyCode
  original_amount?: number
}

export interface AssetRow {
  id: string
  user_id: string
  name: string
  value_amount: number
  asset_category: string
  currency?: CurrencyCode
  original_amount?: number
}

export interface PhysicalStatsRow {
  id: string
  user_id: string
  weight_kg: number | null
  target_weight_kg: number | null
  sportclub_sessions_week: number | null
}

export type TransactionType =
  | 'initial_balance'
  | 'debt_initial'
  | 'debt_attack'
  | 'debt_increase'
  | 'asset_added'
  | 'asset_updated'
  | 'asset_removed'
  | 'income_fixed'
  | 'income_variable'
  | 'extra_income'
  | 'ant_expense'
  | 'extra_expense'
  | 'card_expense'
  | 'workout_checkin'
  | 'habit_xp'
  | 'weight_update'
  | 'system'

export interface TransactionRow {
  id: string
  user_id: string
  type: TransactionType | string
  amount: number
  description: string
  created_at: string
  currency?: CurrencyCode
  original_amount?: number
  payment_source?: string
}

export interface FinancialSnapshotRow {
  id: string
  user_id: string
  snapshot_date: string
  liquidity_usd: number
  assets_usd: number
  debts_usd: number
  net_worth_usd: number
  created_at: string
}

export interface ProgressionPoint {
  label: string
  deudaTotal: number
  activosTotales: number
  liquidez: number
  netWorth: number
}

export interface DashboardSnapshot {
  profile: ProfileRow
  debts: DebtRow[]
  assets: AssetRow[]
  physical: PhysicalStatsRow
  transactions: TransactionRow[]
  monthlyTransactions: TransactionRow[]
  snapshots: FinancialSnapshotRow[]
  progression: ProgressionPoint[]
}
