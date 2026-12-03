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
  bank_balance_ars?: number | null
  cash_balance_ars?: number | null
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
  priority_order?: number | null
  created_at?: string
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

export type RecurrenceFrequency = 'mensual' | 'quincenal' | 'semanal' | 'bimestral' | 'anual' | 'eventual'

export interface IncomeSourceRow {
  id: string
  user_id: string
  name: string
  amount: number
  currency: CurrencyCode
  frequency: RecurrenceFrequency
  notes?: string | null
  created_at?: string
}

export interface UserProjectRow {
  id: string
  user_id: string
  name: string
  description?: string | null
  status: 'active' | 'archived'
  created_at?: string
}

export interface ExpenseTemplateRow {
  id: string
  user_id: string
  kind: 'variable' | 'fixed'
  name: string
  amount: number
  currency: CurrencyCode
  frequency?: RecurrenceFrequency | null
  due_day?: number | null
  category?: string | null
  created_at?: string
}

export interface CustomHabitRow {
  id: string
  user_id: string
  name: string
  counts_as_workout: boolean
  xp_reward: number
  created_at?: string
}

export type JobEmploymentType =
  | 'dependencia'
  | 'freelance'
  | 'medio_tiempo'
  | 'contrato'
  | 'otro'

export type JobStatus = 'active' | 'ended'

export interface UserJobRow {
  id: string
  user_id: string
  employer: string
  role_title: string
  job_type: JobEmploymentType
  expected_salary: number
  currency: CurrencyCode
  frequency: RecurrenceFrequency
  pay_day?: number | null
  start_date?: string | null
  notes?: string | null
  status: JobStatus
  created_at?: string
}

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
  project_id?: string | null
  job_id?: string | null
}

export interface FinancialSnapshotRow {
  id: string
  user_id: string
  snapshot_date: string
  liquidity_usd: number
  liquidity_ars?: number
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
  incomeSources: IncomeSourceRow[]
  projects: UserProjectRow[]
  jobs: UserJobRow[]
  expenseTemplates: ExpenseTemplateRow[]
  customHabits: CustomHabitRow[]
}
