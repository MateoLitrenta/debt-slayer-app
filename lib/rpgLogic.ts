import type { ChichaState } from '@/components/chicha/types'
import type {
  AssetFundingSource,
  AssetRow,
  CurrencyCode,
  DashboardSnapshot,
  DebtCategory,
  DebtPaymentSource,
  DebtRow,
  ExpensePaymentSource,
  FinancialSnapshotRow,
  LiquidityAccount,
  ProfileRow,
  ProgressionPoint,
  TransactionRow,
} from '@/types/database'

export const DEMO_USER_ID = '11111111-1111-1111-1111-111111111111'
export const WEEKLY_WORKOUT_GOAL = 4
export const EXPANSION_NET_WORTH_USD = 5000
export const DEFAULT_USD_ARS_RATE = 1200

export interface IncomePreset {
  id: string
  category: 'fixed' | 'variable'
  label: string
  subtitle: string
  defaultAmountUsd: number
  xpReward: number
}

export const INCOME_PRESETS: IncomePreset[] = [
  {
    id: 'inc-stbrendans',
    category: 'fixed',
    label: "St. Brendan's College",
    subtitle: 'Sueldo mensual fijo',
    defaultAmountUsd: 1800,
    xpReward: 120,
  },
  {
    id: 'inc-msl',
    category: 'variable',
    label: 'MSL Factory',
    subtitle: 'Proyectos web y automatizaciones',
    defaultAmountUsd: 650,
    xpReward: 100,
  },
  {
    id: 'inc-taykay',
    category: 'variable',
    label: 'Taykay',
    subtitle: 'Suscripciones recurrentes',
    defaultAmountUsd: 300,
    xpReward: 85,
  },
  {
    id: 'inc-zeilo',
    category: 'variable',
    label: 'Zéilo',
    subtitle: 'Ingresos de emprendimiento',
    defaultAmountUsd: 250,
    xpReward: 75,
  },
]

export interface ExpensePreset {
  id: string
  label: string
  detail: string
  amountUsd: number
  healthImpact: number
}

export const EXPENSE_PRESETS: ExpensePreset[] = [
  {
    id: 'exp-burger-couple',
    label: 'Delivery: Burger Couple',
    detail: 'Hamburguesas dobles',
    amountUsd: 24,
    healthImpact: 8,
  },
  {
    id: 'exp-sushi-crunch',
    label: 'Delivery: Sushi Crunch',
    detail: 'Combo 30 piezas',
    amountUsd: 32,
    healthImpact: 10,
  },
  {
    id: 'exp-mi-gusto',
    label: 'Delivery: Mi Gusto',
    detail: 'Empanadas',
    amountUsd: 18,
    healthImpact: 6,
  },
  {
    id: 'exp-rappi-fernet',
    label: 'Antojo nocturno: Fernet con Coca-Cola vía Rappi',
    detail: 'Gasto nocturno Rappi',
    amountUsd: 16,
    healthImpact: 9,
  },
]

export interface HabitPreset {
  id: string
  label: string
  shortLabel: string
  detail: string
  xpReward: number
  energyBoost: number
  healthBoost: number
  countsAsSportClub: boolean
  icon: 'dumbbell' | 'football' | 'padel' | 'running' | 'cooking'
}

export const HABIT_PRESETS: HabitPreset[] = [
  {
    id: 'habit-sportclub',
    label: 'Sesión de musculación en SportClub',
    shortLabel: 'SportClub Musculación',
    detail: '+1 sesión semanal',
    xpReward: 60,
    energyBoost: 10,
    healthBoost: 5,
    countsAsSportClub: true,
    icon: 'dumbbell',
  },
  {
    id: 'habit-altonono',
    label: 'Partido de fútbol en Alto Nono (Pilar)',
    shortLabel: 'Fútbol Alto Nono (Pilar)',
    detail: 'Cardio en equipo',
    xpReward: 75,
    energyBoost: 12,
    healthBoost: 6,
    countsAsSportClub: false,
    icon: 'football',
  },
  {
    id: 'habit-champagnat',
    label: 'Pádel / Tenis en Club Champagnat',
    shortLabel: 'Pádel / Tenis Champagnat',
    detail: 'Agilidad y foco',
    xpReward: 65,
    energyBoost: 10,
    healthBoost: 6,
    countsAsSportClub: false,
    icon: 'padel',
  },
  {
    id: 'habit-running',
    label: 'Running (5km - 10km)',
    shortLabel: 'Running 5km - 10km',
    detail: 'Resistencia',
    xpReward: 70,
    energyBoost: 12,
    healthBoost: 6,
    countsAsSportClub: false,
    icon: 'running',
  },
  {
    id: 'habit-home-cook',
    label: 'Comida sana / Ahorro: Cocinar pasta o asado en casa',
    shortLabel: 'Cocinar pasta / asado en casa',
    detail: 'Ahorro y salud financiera',
    xpReward: 50,
    energyBoost: 8,
    healthBoost: 10,
    countsAsSportClub: false,
    icon: 'cooking',
  },
]

export interface LifePhaseMeta {
  id: 'survival' | 'rowing' | 'expansion'
  phaseNumber: 1 | 2 | 3
  name: string
  shortName: string
  thresholdLabel: string
  headline: string
  description: string
  accentHex: string
  badgeClass: string
}

export const LIFE_PHASES: Record<'survival' | 'rowing' | 'expansion', LifePhaseMeta> = {
  survival: {
    id: 'survival',
    phaseNumber: 1,
    name: 'Modo Supervivencia',
    shortName: 'Supervivencia',
    thresholdLabel: 'Patrimonio < US$ 0',
    headline: 'Patrimonio negativo · Ordenando prioridades',
    description:
      'Foco en controlar gastos cotidianos, potenciar ingresos y reducir deudas para cruzar a patrimonio positivo.',
    accentHex: '#ff2e55',
    badgeClass: 'border-[#ff2e55]/45 bg-[#ff2e55]/15 text-[#ff5c7c]',
  },
  rowing: {
    id: 'rowing',
    phaseNumber: 2,
    name: 'Modo Remando',
    shortName: 'Remando',
    thresholdLabel: 'US$ 0 – US$ 5.000',
    headline: 'Patrimonio positivo · Constancia y crecimiento',
    description:
      'Patrimonio en verde: flujo de dinero en ascenso, deudas bajo control y activos consolidándose.',
    accentHex: '#00e5ff',
    badgeClass: 'border-[#00e5ff]/45 bg-[#00e5ff]/15 text-[#00e5ff]',
  },
  expansion: {
    id: 'expansion',
    phaseNumber: 3,
    name: 'Modo Expansión',
    shortName: 'Expansión',
    thresholdLabel: 'Patrimonio ≥ US$ 5.000',
    headline: 'Patrimonio en expansión · Próximos objetivos financieros',
    description:
      'Base financiera sólida en USD para proyectar nuevas metas, inversiones y calidad de vida.',
    accentHex: '#00ff9d',
    badgeClass: 'border-[#00ff9d]/45 bg-[#00ff9d]/15 text-[#00ff9d]',
  },
}

export const PLAYER_RANKS = [
  { minLevel: 1, title: 'ETAPA INICIAL', code: 'NIVEL 01' },
  { minLevel: 2, title: 'ORDEN FINANCIERO', code: 'NIVEL 02' },
  { minLevel: 3, title: 'IMPULSO CONSTANTE', code: 'NIVEL 03' },
  { minLevel: 4, title: 'CONTROL SÓLIDO', code: 'NIVEL 04' },
  { minLevel: 5, title: 'CRECIMIENTO ACTIVO', code: 'NIVEL 05' },
  { minLevel: 7, title: 'SOLVENCIA PLENA', code: 'TOP' },
]

export function getPlayerRank(level: number) {
  let current = PLAYER_RANKS[0]
  for (const rank of PLAYER_RANKS) {
    if (level >= rank.minLevel) current = rank
  }
  return current
}

export function getXpToNextLevel(level: number): number {
  return Math.round(1000 * Math.pow(1.2, Math.max(0, level - 1)))
}

export function applyXpProgression(currentLevel: number, currentXp: number, xpGain: number) {
  let level = currentLevel
  let xp = currentXp + xpGain
  let leveledUp = false

  while (xp >= getXpToNextLevel(level)) {
    xp -= getXpToNextLevel(level)
    level += 1
    leveledUp = true
  }

  return { level, xp, leveledUp }
}

export function calculatePaymentXp(amountUsd: number): number {
  return Math.max(25, Math.round(amountUsd * 0.6))
}

export function getDebtRemaining(debt: DebtRow): number {
  return Math.max(0, Number(debt.total_amount) - Number(debt.paid_amount))
}

export function getDebtPriority(totalAmount: number): 'ALTA' | 'MEDIA' | 'BAJA' {
  if (totalAmount >= 4000) return 'ALTA'
  if (totalAmount >= 1500) return 'MEDIA'
  return 'BAJA'
}

export function isRegisteredNumber(value: number | null | undefined): value is number {
  return value !== null && value !== undefined && Number.isFinite(Number(value))
}

export function hasRegisteredUsdArsRate(rate?: number | null): boolean {
  return isRegisteredNumber(rate) && Number(rate) > 0
}

export function getEffectiveUsdArsRate(rate?: number | null): number {
  const numeric = Number(rate)
  return isRegisteredNumber(rate) && numeric > 0 ? numeric : DEFAULT_USD_ARS_RATE
}

export function convertToUsd(
  amount: number,
  currency: CurrencyCode,
  usdArsRate?: number | null,
): number {
  const safe = Math.max(0, Number(amount) || 0)
  if (!Number.isFinite(safe)) return 0
  if (currency === 'USD') return Math.round(safe * 100) / 100
  const rate = getEffectiveUsdArsRate(usdArsRate)
  if (rate <= 0) return 0
  return Math.round((safe / rate) * 100) / 100
}

export function formatCurrencyAmount(amount: number, currency: CurrencyCode): string {
  const safe = Math.round(Number(amount) || 0)
  const sign = safe < 0 ? '-' : ''
  const prefix = currency === 'ARS' ? 'ARS ' : 'US$ '
  return `${sign}${prefix}${Math.abs(safe).toLocaleString('es-AR')}`
}

export function isIncomeTx(type: string): boolean {
  return type === 'income_fixed' || type === 'income_variable' || type === 'extra_income'
}

export function isExpenseTx(type: string): boolean {
  return type === 'ant_expense' || type === 'extra_expense' || type === 'card_expense'
}

export function getBuenosAiresYearMonth(dateInput: Date | string = new Date()): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput
  if (Number.isNaN(date.getTime())) return '1970-01'
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Buenos_Aires',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(date)
  const year = parts.find((p) => p.type === 'year')?.value ?? '1970'
  const month = parts.find((p) => p.type === 'month')?.value ?? '01'
  return `${year}-${month}`
}

export function getBuenosAiresDateIso(dateInput: Date | string = new Date()): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput
  if (Number.isNaN(date.getTime())) return '1970-01-01'
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Buenos_Aires',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

export interface LiquidityBreakdown {
  bankBalanceUsd?: number | null
  cashBalanceUsd?: number | null
}

/**
 * Motor financiero mínimo viable (contabilidad sin doble conteo):
 *
 * - Liquidez (Dinero disponible) = saldos bancarios + efectivo (en USD).
 * - Activos = suma de bienes e inversiones valuados en USD (distintos de liquidez).
 * - Deudas pendientes = suma de saldos impagos de deudas personales, tarjetas y préstamos.
 * - Patrimonio neto = Liquidez + Activos − Deudas pendientes.
 * - Flujo de dinero (período mensual) = Ingresos del mes − Gastos del mes
 *   (calculado sobre TODOS los movimientos del mes calendario, sin tope de 80 filas,
 *   excluyendo saldos iniciales para evitar doble contabilización).
 * - Diferencia explícitamente campos sin registrar (`null`/`undefined`) de saldos en `US$ 0`.
 */
export function computeLifeMetrics(
  assets: AssetRow[],
  debts: DebtRow[],
  transactions: TransactionRow[] = [],
  liquidity?: LiquidityBreakdown,
  referenceDate?: Date | string,
) {
  const hasBankRegistered = isRegisteredNumber(liquidity?.bankBalanceUsd)
  const hasCashRegistered = isRegisteredNumber(liquidity?.cashBalanceUsd)
  const hasLiquidityRegistered = hasBankRegistered || hasCashRegistered

  const bankBalanceUsd = hasBankRegistered
    ? Math.round(Number(liquidity!.bankBalanceUsd) * 100) / 100
    : 0
  const cashBalanceUsd = hasCashRegistered
    ? Math.round(Number(liquidity!.cashBalanceUsd) * 100) / 100
    : 0
  const totalLiquidity = Math.round((bankBalanceUsd + cashBalanceUsd) * 100) / 100

  const hasAssetsRegistered = assets.length > 0
  const totalAssets =
    Math.round(assets.reduce((sum, a) => sum + (Number(a.value_amount) || 0), 0) * 100) / 100

  const hasDebtsRegistered = debts.length > 0
  const totalDebt =
    Math.round(debts.reduce((sum, d) => sum + getDebtRemaining(d), 0) * 100) / 100
  const totalInitialDebt =
    Math.round(debts.reduce((sum, d) => sum + (Number(d.total_amount) || 0), 0) * 100) / 100

  const activeMonthKey = referenceDate
    ? getBuenosAiresYearMonth(referenceDate)
    : getBuenosAiresYearMonth(new Date())

  const monthTxs = transactions.filter(
    (tx) => getBuenosAiresYearMonth(tx.created_at) === activeMonthKey,
  )

  const monthIncomeTxs = monthTxs.filter((tx) => isIncomeTx(tx.type))
  const monthExpenseTxs = monthTxs.filter((tx) => isExpenseTx(tx.type))
  const hasIncomeRegistered = monthIncomeTxs.length > 0
  const hasExpenseRegistered = monthExpenseTxs.length > 0
  const hasMonthlyFlowRegistered = hasIncomeRegistered || hasExpenseRegistered

  const monthlyIncome =
    Math.round(
      monthIncomeTxs.reduce((sum, tx) => sum + Math.max(0, Number(tx.amount) || 0), 0) * 100,
    ) / 100

  const monthlyExpenses =
    Math.round(
      monthExpenseTxs.reduce((sum, tx) => sum + Math.max(0, Number(tx.amount) || 0), 0) * 100,
    ) / 100

  const monthlyNetFlow = Math.round((monthlyIncome - monthlyExpenses) * 100) / 100

  const hasFinancialData =
    hasLiquidityRegistered ||
    hasAssetsRegistered ||
    hasDebtsRegistered ||
    hasMonthlyFlowRegistered

  const availableMoney = totalLiquidity
  const grossPositive = Math.round((totalLiquidity + totalAssets) * 100) / 100
  const grossNegative = totalDebt
  const netWorth = Math.round((totalLiquidity + totalAssets - totalDebt) * 100) / 100

  // Sin deudas registradas -> null (nunca mostrar "100%" ficticio)
  const debtPaidPct: number | null =
    totalInitialDebt > 0
      ? Math.max(0, Math.min(100, Math.round(((totalInitialDebt - totalDebt) / totalInitialDebt) * 100)))
      : null

  let phase: LifePhaseMeta | null = null
  let amountToNextPhase: number | null = null
  let nextPhaseName: string | null = null

  if (hasFinancialData) {
    if (netWorth < 0) {
      phase = LIFE_PHASES.survival
      amountToNextPhase = Math.abs(netWorth)
      nextPhaseName = LIFE_PHASES.rowing.name
    } else if (netWorth < EXPANSION_NET_WORTH_USD) {
      phase = LIFE_PHASES.rowing
      amountToNextPhase = EXPANSION_NET_WORTH_USD - netWorth
      nextPhaseName = LIFE_PHASES.expansion.name
    } else {
      phase = LIFE_PHASES.expansion
      amountToNextPhase = 0
      nextPhaseName = null
    }
  }

  return {
    hasBankRegistered,
    hasCashRegistered,
    hasLiquidityRegistered,
    hasAssetsRegistered,
    hasDebtsRegistered,
    hasIncomeRegistered,
    hasExpenseRegistered,
    hasMonthlyFlowRegistered,
    hasFinancialData,
    bankBalanceUsd,
    cashBalanceUsd,
    totalLiquidity,
    totalAssets,
    totalIncome: monthlyIncome,
    totalExpenses: monthlyExpenses,
    monthlyIncome,
    monthlyExpenses,
    monthlyNetFlow,
    totalDebt,
    availableMoney,
    totalInitialDebt,
    grossPositive,
    grossNegative,
    netWorth,
    debtPaidPct,
    phase,
    amountToNextPhase,
    nextPhaseName,
  }
}

/**
 * Evalúa la salud financiera únicamente cuando existen datos financieros cargados.
 * En una partida nueva sin datos devuelve `null` (pendiente de evaluación).
 */
export function computeFinancialHealthScore(
  metrics: {
    hasFinancialData: boolean
    hasDebtsRegistered: boolean
    hasMonthlyFlowRegistered: boolean
    netWorth: number
    grossPositive: number
    totalDebt: number
    monthlyNetFlow: number
  },
  sessionDelta = 0,
): number | null {
  if (!metrics.hasFinancialData) return null
  let score = 60
  if (metrics.netWorth >= EXPANSION_NET_WORTH_USD) score += 25
  else if (metrics.netWorth > 0) score += 15
  else if (metrics.netWorth < 0) {
    score -= metrics.totalDebt > metrics.grossPositive * 2 ? 25 : 15
  }

  if (metrics.hasMonthlyFlowRegistered) {
    if (metrics.monthlyNetFlow > 0) score += 10
    else if (metrics.monthlyNetFlow < 0) score -= 10
  }

  if (metrics.hasDebtsRegistered && metrics.totalDebt === 0) {
    score += 10
  }

  const safeDelta = Number.isFinite(sessionDelta) ? sessionDelta : 0
  return Math.max(5, Math.min(100, Math.round(score + safeDelta)))
}

/**
 * Reglas puras de partida doble para operaciones financieras reales.
 * Evitan doble contabilización en pagos de deuda, compras de activos, gastos con tarjeta y saldos iniciales.
 * Preserva `null` en la cuenta que no fue modificada para no asumir saldos en cero sin registrar.
 */
export function applyLiquidityDelta(
  profile: ProfileRow,
  account: LiquidityAccount,
  deltaUsd: number,
): ProfileRow {
  const safeDelta = Number.isFinite(deltaUsd) ? deltaUsd : 0
  if (account === 'bank') {
    const currentBank = isRegisteredNumber(profile.bank_balance_usd)
      ? Number(profile.bank_balance_usd)
      : 0
    return { ...profile, bank_balance_usd: Math.round((currentBank + safeDelta) * 100) / 100 }
  }
  const currentCash = isRegisteredNumber(profile.cash_balance_usd)
    ? Number(profile.cash_balance_usd)
    : 0
  return { ...profile, cash_balance_usd: Math.round((currentCash + safeDelta) * 100) / 100 }
}

export function applyDebtPaymentAccounting(params: {
  profile: ProfileRow
  debts: DebtRow[]
  debtId: string
  amountUsd: number
  source: DebtPaymentSource
}) {
  const target = params.debts.find((d) => d.id === params.debtId)
  if (!target) {
    return {
      profile: params.profile,
      debts: params.debts,
      effectivePayment: 0,
      debtCancelled: false,
      target: null as DebtRow | null,
    }
  }

  const remaining = getDebtRemaining(target)
  const effectivePayment = Math.min(Math.max(0, Math.round(params.amountUsd * 100) / 100), remaining)
  const nextPaid = Math.round((Number(target.paid_amount) + effectivePayment) * 100) / 100
  const debtCancelled = nextPaid >= Number(target.total_amount)

  const nextDebts = params.debts.map((d) =>
    d.id === params.debtId ? { ...d, paid_amount: nextPaid, is_active: !debtCancelled } : d,
  )

  const nextProfile =
    params.source === 'bank' || params.source === 'cash'
      ? applyLiquidityDelta(params.profile, params.source, -effectivePayment)
      : params.profile

  return {
    profile: nextProfile,
    debts: nextDebts,
    effectivePayment,
    debtCancelled,
    target,
  }
}

export function applyExpenseAccounting(params: {
  profile: ProfileRow
  debts: DebtRow[]
  amountUsd: number
  source: ExpensePaymentSource
  cardDebtId?: string
}) {
  const cleanAmount = Math.max(0, Math.round(params.amountUsd * 100) / 100)
  if (params.source === 'card' && params.cardDebtId) {
    // Gasto con tarjeta: sube el saldo de la tarjeta, NO descuenta efectivo/banco (evita doble conteo)
    const nextDebts = params.debts.map((d) =>
      d.id === params.cardDebtId
        ? {
            ...d,
            total_amount: Math.round((Number(d.total_amount) + cleanAmount) * 100) / 100,
            is_active: true,
          }
        : d,
    )
    return {
      profile: params.profile,
      debts: nextDebts,
      usedCard: true,
    }
  }

  const account: LiquidityAccount = params.source === 'cash' ? 'cash' : 'bank'
  return {
    profile: applyLiquidityDelta(params.profile, account, -cleanAmount),
    debts: params.debts,
    usedCard: false,
  }
}

export function applyAssetAdditionAccounting(params: {
  profile: ProfileRow
  assets: AssetRow[]
  newAsset: AssetRow
  funding: AssetFundingSource
}) {
  const nextAssets = [params.newAsset, ...params.assets]
  const nextProfile =
    params.funding === 'bank' || params.funding === 'cash'
      ? applyLiquidityDelta(params.profile, params.funding, -Number(params.newAsset.value_amount))
      : params.profile

  return {
    profile: nextProfile,
    assets: nextAssets,
  }
}

export function formatDebtCategoryLabel(category?: DebtCategory): string {
  if (category === 'card') return 'Tarjeta'
  if (category === 'loan') return 'Préstamo'
  return 'Personal'
}

/**
 * Deriva el estado visual actual de CHICHA a partir del estado financiero vigente y eventos recientes.
 */
export function deriveChichaState(params: {
  netWorth: number
  financialHealth: number | null
  hasFinancialData?: boolean
  recentEvent?: 'positive' | 'warning' | 'levelUp' | null
}): ChichaState {
  const { netWorth, financialHealth, hasFinancialData = true, recentEvent } = params
  if (recentEvent === 'levelUp') return 'levelUp'
  if (recentEvent === 'positive') return 'celebrating'
  if (recentEvent === 'warning') return 'worried'

  if (!hasFinancialData || financialHealth === null) return 'idle'
  if (financialHealth <= 45) return 'worried'
  if (netWorth >= EXPANSION_NET_WORTH_USD) return 'happy'
  if (netWorth < 0) return 'focused'
  return 'idle'
}

export function formatUsd(amount: number): string {
  const safe = Math.round(Number(amount) || 0)
  const sign = safe < 0 ? '-' : ''
  return `${sign}US$ ${Math.abs(safe).toLocaleString('es-AR')}`
}

export function formatSignedUsd(amount: number): string {
  const safe = Math.round(Number(amount) || 0)
  if (safe > 0) return `+US$ ${safe.toLocaleString('es-AR')}`
  if (safe < 0) return `-US$ ${Math.abs(safe).toLocaleString('es-AR')}`
  return 'US$ 0'
}

export function formatCompactUsd(amount: number): string {
  const num = Number(amount) || 0
  const sign = num < 0 ? '-' : ''
  const abs = Math.abs(num)
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(1)}M`
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(1).replace(/\.0$/, '')}k`
  return `${sign}$${Math.round(abs)}`
}

export function formatLogTime(isoString: string): string {
  try {
    const date = new Date(isoString)
    if (Number.isNaN(date.getTime())) return 'SYS'
    return date.toLocaleTimeString('es-AR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
      timeZone: 'America/Argentina/Buenos_Aires',
    })
  } catch {
    return 'SYS'
  }
}

export function formatSnapshotDateLabel(isoDate: string): string {
  const [y, m, d] = isoDate.split('-')
  if (!y || !m || !d) return isoDate
  return `${d}/${m}`
}

/**
 * Construye la serie del gráfico EXCLUSIVAMENTE con snapshots reales (cero valores históricos inventados).
 * En una partida sin datos financieros ni snapshots devuelve `[]` para mostrar estado vacío.
 */
export function buildRealProgression(
  snapshots: FinancialSnapshotRow[],
  current: {
    liquidityUsd: number
    assetsUsd: number
    debtsUsd: number
    netWorthUsd: number
  },
  hasFinancialData = true,
): ProgressionPoint[] {
  const sorted = [...snapshots].sort((a, b) => a.snapshot_date.localeCompare(b.snapshot_date))
  if (sorted.length === 0 && !hasFinancialData) {
    return []
  }

  const todayIso = getBuenosAiresDateIso(new Date())

  const points: ProgressionPoint[] = sorted.map((s) => ({
    label: s.snapshot_date === todayIso ? 'Hoy' : formatSnapshotDateLabel(s.snapshot_date),
    deudaTotal: Math.round(Number(s.debts_usd) || 0),
    activosTotales: Math.round((Number(s.assets_usd) || 0) + (Number(s.liquidity_usd) || 0)),
    liquidez: Math.round(Number(s.liquidity_usd) || 0),
    netWorth: Math.round(Number(s.net_worth_usd) || 0),
  }))

  const livePoint: ProgressionPoint = {
    label: 'Hoy',
    deudaTotal: Math.round(Number(current.debtsUsd) || 0),
    activosTotales: Math.round((Number(current.assetsUsd) || 0) + (Number(current.liquidityUsd) || 0)),
    liquidez: Math.round(Number(current.liquidityUsd) || 0),
    netWorth: Math.round(Number(current.netWorthUsd) || 0),
  }

  if (points.length === 0) {
    return [livePoint]
  }

  const last = points[points.length - 1]
  if (last.label === 'Hoy') {
    points[points.length - 1] = livePoint
  } else {
    points.push(livePoint)
  }
  return points
}

/**
 * Estado limpio de partida nueva desde cero (cero datos ficticios, campos sin registrar en `null`).
 * Se utiliza como base en Preview aislada y como estado inicial de carga en producción.
 */
export function createEmptyDashboardSnapshot(userId = DEMO_USER_ID): DashboardSnapshot {
  return {
    profile: {
      id: userId,
      username: 'CHICHA',
      current_level: 1,
      current_xp: 0,
      net_worth: null,
      bank_balance_usd: null,
      cash_balance_usd: null,
      usd_ars_rate: null,
    },
    assets: [],
    debts: [],
    physical: {
      id: '',
      user_id: userId,
      weight_kg: null,
      target_weight_kg: null,
      sportclub_sessions_week: null,
    },
    transactions: [],
    monthlyTransactions: [],
    snapshots: [],
    progression: [],
  }
}

/**
 * Datos sintéticos aislados para desarrollo y despliegues Preview (nunca se escriben en producción).
 * Usa timestamps deterministas del mes actual para validar flujo mensual y evitar mismatch SSR/CSR.
 */
export function createSyntheticSandboxSnapshot(): DashboardSnapshot {
  const assets: AssetRow[] = [
    {
      id: 'syn-macbook',
      user_id: DEMO_USER_ID,
      name: 'MacBook Pro M5 Pro',
      value_amount: 3200,
      asset_category: 'Tecnología',
      currency: 'USD',
      original_amount: 3200,
    },
    {
      id: 'syn-pc',
      user_id: DEMO_USER_ID,
      name: 'PC Windows',
      value_amount: 1650,
      asset_category: 'Tecnología',
      currency: 'USD',
      original_amount: 1650,
    },
    {
      id: 'syn-epson',
      user_id: DEMO_USER_ID,
      name: 'Epson EcoTank',
      value_amount: 320,
      asset_category: 'Hardware',
      currency: 'ARS',
      original_amount: 384000,
    },
    {
      id: 'syn-phone',
      user_id: DEMO_USER_ID,
      name: 'Smartphone Flagship',
      value_amount: 850,
      asset_category: 'Hardware',
      currency: 'USD',
      original_amount: 850,
    },
  ]

  const debts: DebtRow[] = [
    {
      id: 'syn-visa',
      user_id: DEMO_USER_ID,
      name: 'Tarjeta de Crédito Visa',
      total_amount: 3200,
      paid_amount: 1100,
      is_active: true,
      debt_category: 'card',
      currency: 'USD',
      original_amount: 3200,
    },
    {
      id: 'syn-loan',
      user_id: DEMO_USER_ID,
      name: 'Préstamo Personal Banco',
      total_amount: 5300,
      paid_amount: 800,
      is_active: true,
      debt_category: 'loan',
      currency: 'USD',
      original_amount: 5300,
    },
  ]

  const bankBalanceUsd = 196
  const cashBalanceUsd = 80

  const transactions: TransactionRow[] = [
    {
      id: 'syn-tx-1',
      user_id: DEMO_USER_ID,
      type: 'workout_checkin',
      amount: 60,
      description: '+60 Experiencia · Sesión de musculación en SportClub (3/4)',
      created_at: '2026-12-01T21:40:00.000-03:00',
    },
    {
      id: 'syn-tx-2',
      user_id: DEMO_USER_ID,
      type: 'debt_attack',
      amount: 350,
      description:
        'Importe pagado US$ 350 en Tarjeta de Crédito Visa desde Banco (+210 Experiencia)',
      created_at: '2026-12-01T20:15:00.000-03:00',
      payment_source: 'bank',
    },
    {
      id: 'syn-tx-3',
      user_id: DEMO_USER_ID,
      type: 'ant_expense',
      amount: 24,
      description: '-US$ 24 Gasto (Banco) · Delivery: Burger Couple (Hamburguesas dobles)',
      created_at: '2026-12-01T19:05:00.000-03:00',
      payment_source: 'bank',
    },
    {
      id: 'syn-tx-4',
      user_id: DEMO_USER_ID,
      type: 'income_variable',
      amount: 300,
      description: '+US$ 300 Ingreso (Banco) · Taykay (Suscripciones recurrentes) +85 Experiencia',
      created_at: '2026-12-01T16:30:00.000-03:00',
      payment_source: 'bank',
    },
    {
      id: 'syn-tx-5',
      user_id: DEMO_USER_ID,
      type: 'initial_balance',
      amount: 350,
      description: 'Saldo inicial cargado: Banco US$ 270 · Efectivo US$ 80 (no cuenta como ingreso)',
      created_at: '2026-12-01T15:00:00.000-03:00',
    },
  ]

  const metrics = computeLifeMetrics(
    assets,
    debts,
    transactions,
    { bankBalanceUsd, cashBalanceUsd },
    '2026-12-01T21:40:00.000-03:00',
  )

  const snapshots: FinancialSnapshotRow[] = [
    {
      id: 'syn-snap-1',
      user_id: DEMO_USER_ID,
      snapshot_date: '2026-12-01',
      liquidity_usd: 350,
      assets_usd: 6020,
      debts_usd: 6950,
      net_worth_usd: -580,
      created_at: '2026-12-01T15:00:00.000-03:00',
    },
    {
      id: 'syn-snap-2',
      user_id: DEMO_USER_ID,
      snapshot_date: '2026-12-02',
      liquidity_usd: metrics.totalLiquidity,
      assets_usd: metrics.totalAssets,
      debts_usd: metrics.totalDebt,
      net_worth_usd: metrics.netWorth,
      created_at: '2026-12-02T00:10:00.000-03:00',
    },
  ]

  return {
    profile: {
      id: DEMO_USER_ID,
      username: 'CHICHA',
      current_level: 1,
      current_xp: 250,
      net_worth: metrics.netWorth,
      bank_balance_usd: bankBalanceUsd,
      cash_balance_usd: cashBalanceUsd,
      usd_ars_rate: DEFAULT_USD_ARS_RATE,
    },
    assets,
    debts,
    physical: {
      id: 'syn-phys',
      user_id: DEMO_USER_ID,
      weight_kg: 82.4,
      target_weight_kg: 76.0,
      sportclub_sessions_week: 3,
    },
    transactions,
    monthlyTransactions: transactions,
    snapshots,
    progression: buildRealProgression(snapshots, {
      liquidityUsd: metrics.totalLiquidity,
      assetsUsd: metrics.totalAssets,
      debtsUsd: metrics.totalDebt,
      netWorthUsd: metrics.netWorth,
    }),
  }
}
