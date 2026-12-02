export interface ProfileRow {
  id: string
  username: string
  current_level: number
  current_xp: number
  net_worth: number
}

export interface DebtRow {
  id: string
  user_id: string
  name: string
  total_amount: number
  paid_amount: number
  is_active: boolean
}

export interface AssetRow {
  id: string
  user_id: string
  name: string
  value_amount: number
  asset_category: string
}

export interface PhysicalStatsRow {
  id: string
  user_id: string
  weight_kg: number
  target_weight_kg: number
  sportclub_sessions_week: number
}

export type TransactionType =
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
}

export interface ProgressionPoint {
  label: string
  deudaTotal: number
  activosTotales: number
  netWorth: number
}

export interface DashboardSnapshot {
  profile: ProfileRow
  debts: DebtRow[]
  assets: AssetRow[]
  physical: PhysicalStatsRow
  transactions: TransactionRow[]
  progression: ProgressionPoint[]
}
