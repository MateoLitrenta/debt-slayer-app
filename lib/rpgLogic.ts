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
  IncomeSourceRow,
  JobEmploymentType,
  LiquidityAccount,
  ProfileRow,
  ProgressionPoint,
  RecurrenceFrequency,
  TransactionRow,
  UserJobRow,
} from '@/types/database'

export const DEMO_USER_ID = '11111111-1111-1111-1111-111111111111'
export const WEEKLY_WORKOUT_GOAL = 4
export const EXPANSION_NET_WORTH_USD = 5000
export const DEFAULT_USD_ARS_RATE = 1200

export function formatFrequencyLabel(frequency?: RecurrenceFrequency | null): string {
  switch (frequency) {
    case 'mensual':
      return 'Mensual'
    case 'quincenal':
      return 'Quincenal'
    case 'semanal':
      return 'Semanal'
    case 'bimestral':
      return 'Bimestral'
    case 'anual':
      return 'Anual'
    case 'eventual':
      return 'Eventual'
    default:
      return 'Sin frecuencia'
  }
}

export function calculateProjectIncomeUsd(
  projectId: string,
  transactions: TransactionRow[],
): number {
  const total = transactions
    .filter((tx) => tx.project_id === projectId && isIncomeTx(tx.type))
    .reduce((sum, tx) => sum + Math.max(0, Number(tx.amount) || 0), 0)
  return Math.round(total * 100) / 100
}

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

export function getDebtRemaining(debt: Pick<DebtRow, 'total_amount' | 'paid_amount'>): number {
  return Math.max(0, Number(debt.total_amount) - Number(debt.paid_amount))
}

export function isDebtActive(debt: Pick<DebtRow, 'total_amount' | 'paid_amount' | 'is_active'>): boolean {
  return Boolean(debt.is_active) && getDebtRemaining(debt) > 0
}

/**
 * Ordena las deudas activas estrictamente según la prioridad manual definida por el usuario
 * (`priority_order` ascendente: #1 es la máxima prioridad). Jamás ordena automáticamente por monto.
 */
export function sortActiveDebtsByPriority(debts: DebtRow[]): DebtRow[] {
  const indexed = debts
    .map((debt, idx) => ({ debt, idx }))
    .filter(({ debt }) => isDebtActive(debt))

  indexed.sort((a, b) => {
    const aHas =
      typeof a.debt.priority_order === 'number' &&
      Number.isFinite(a.debt.priority_order) &&
      a.debt.priority_order > 0
    const bHas =
      typeof b.debt.priority_order === 'number' &&
      Number.isFinite(b.debt.priority_order) &&
      b.debt.priority_order > 0

    if (aHas && bHas && a.debt.priority_order !== b.debt.priority_order) {
      return Number(a.debt.priority_order) - Number(b.debt.priority_order)
    }
    if (aHas && !bHas) return -1
    if (!aHas && bHas) return 1

    const aCreated = a.debt.created_at ?? ''
    const bCreated = b.debt.created_at ?? ''
    if (aCreated && bCreated && aCreated !== bCreated) {
      return aCreated.localeCompare(bCreated)
    }

    return a.idx - b.idx
  })

  return indexed.map(({ debt }) => debt)
}

/**
 * Calcula la siguiente posición manual al final de las deudas activas para nuevas deudas.
 */
export function getNextDebtPriorityOrder(debts: DebtRow[]): number {
  const active = sortActiveDebtsByPriority(debts)
  const maxExisting = active.reduce((max, d) => {
    const val =
      typeof d.priority_order === 'number' && Number.isFinite(d.priority_order)
        ? d.priority_order
        : 0
    return Math.max(max, val)
  }, 0)
  return Math.max(active.length, maxExisting) + 1
}

function applyNormalizedActiveOrder(debts: DebtRow[], orderedActive: DebtRow[]): DebtRow[] {
  const paidDebts = debts.filter((d) => !isDebtActive(d))
  const updatedActive = orderedActive.map((debt, index) => ({
    ...debt,
    priority_order: index + 1,
  }))
  return [...updatedActive, ...paidDebts]
}

/**
 * Reordena manualmente una deuda activa hacia la posición de otra deuda activa.
 * Asigna prioridades contiguas 1..N sin duplicados ni huecos y no altera montos ni saldos.
 */
export function reorderActiveDebts(
  debts: DebtRow[],
  sourceDebtId: string,
  targetDebtId: string,
): { nextDebts: DebtRow[]; orderedActiveIds: string[]; moved: boolean } {
  const active = sortActiveDebtsByPriority(debts)
  const fromIndex = active.findIndex((d) => d.id === sourceDebtId)
  const toIndex = active.findIndex((d) => d.id === targetDebtId)

  if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) {
    return {
      nextDebts: debts,
      orderedActiveIds: active.map((d) => d.id),
      moved: false,
    }
  }

  const nextActive = [...active]
  const [movedItem] = nextActive.splice(fromIndex, 1)
  nextActive.splice(toIndex, 0, movedItem)

  return {
    nextDebts: applyNormalizedActiveOrder(debts, nextActive),
    orderedActiveIds: nextActive.map((d) => d.id),
    moved: true,
  }
}

/**
 * Mueve una deuda activa una posición arriba (-1) o abajo (+1) de manera segura y accesible.
 */
export function moveActiveDebtByOffset(
  debts: DebtRow[],
  debtId: string,
  delta: -1 | 1,
): { nextDebts: DebtRow[]; orderedActiveIds: string[]; moved: boolean } {
  const active = sortActiveDebtsByPriority(debts)
  const fromIndex = active.findIndex((d) => d.id === debtId)
  const toIndex = fromIndex + delta

  if (fromIndex < 0 || toIndex < 0 || toIndex >= active.length) {
    return {
      nextDebts: debts,
      orderedActiveIds: active.map((d) => d.id),
      moved: false,
    }
  }

  return reorderActiveDebts(debts, debtId, active[toIndex].id)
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

export function formatArs(amount: number): string {
  const safe = Math.round(Number(amount) || 0)
  const sign = safe < 0 ? '-' : ''
  return `${sign}$ ${Math.abs(safe).toLocaleString('es-AR')}`
}

export function formatSignedArs(amount: number): string {
  const safe = Math.round(Number(amount) || 0)
  if (safe > 0) return `+$ ${safe.toLocaleString('es-AR')}`
  if (safe < 0) return `-$ ${Math.abs(safe).toLocaleString('es-AR')}`
  return '$ 0'
}

export function formatCurrencyAmount(amount: number, currency: CurrencyCode): string {
  const safe = Math.round(Number(amount) || 0)
  const sign = safe < 0 ? '-' : ''
  const prefix = currency === 'ARS' ? 'ARS $ ' : 'US$ '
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
  bankBalanceArs?: number | null
  cashBalanceArs?: number | null
  bankBalanceUsd?: number | null
  cashBalanceUsd?: number | null
  usdArsRate?: number | null
}

/**
 * Motor financiero multimoneda (contabilidad independiente ARS y USD sin doble conteo):
 *
 * - Liquidez ARS (nominal) = Banco ARS + Efectivo ARS (jamás se altera al cambiar la cotización).
 * - Liquidez USD (nominal) = Banco USD + Efectivo USD (jamás se altera al cambiar la cotización).
 * - Equivalente consolidado en USD = Liquidez USD + (Liquidez ARS / cotización) SOLO si existe cotización válida.
 *   Si hay saldo ARS ≠ 0 y NO hay cotización válida, el equivalente consolidado queda en `null` (Pendiente de cotización).
 * - Activos = suma de bienes e inversiones valuados en USD (distintos de liquidez).
 * - Deudas pendientes = suma de saldos impagos de deudas personales, tarjetas y préstamos.
 * - Patrimonio neto = Liquidez consolidada + Activos − Deudas pendientes.
 * - Flujo de dinero (período mensual) = Ingresos del mes − Gastos del mes
 *   (calculado sobre TODOS los movimientos del mes calendario, sin tope de 80 filas,
 *   excluyendo saldos iniciales para evitar doble contabilización).
 * - Diferencia explícitamente campos sin registrar (`null`/`undefined`) de saldos en `0`.
 */
export function computeLifeMetrics(
  assets: AssetRow[],
  debts: DebtRow[],
  transactions: TransactionRow[] = [],
  liquidity?: LiquidityBreakdown,
  referenceDate?: Date | string,
) {
  const hasBankArsRegistered = isRegisteredNumber(liquidity?.bankBalanceArs)
  const hasCashArsRegistered = isRegisteredNumber(liquidity?.cashBalanceArs)
  const hasArsLiquidityRegistered = hasBankArsRegistered || hasCashArsRegistered

  const bankBalanceArs = hasBankArsRegistered
    ? Math.round(Number(liquidity!.bankBalanceArs) * 100) / 100
    : 0
  const cashBalanceArs = hasCashArsRegistered
    ? Math.round(Number(liquidity!.cashBalanceArs) * 100) / 100
    : 0
  const totalLiquidityArs = Math.round((bankBalanceArs + cashBalanceArs) * 100) / 100

  const hasBankUsdRegistered = isRegisteredNumber(liquidity?.bankBalanceUsd)
  const hasCashUsdRegistered = isRegisteredNumber(liquidity?.cashBalanceUsd)
  const hasUsdLiquidityRegistered = hasBankUsdRegistered || hasCashUsdRegistered

  const bankBalanceUsd = hasBankUsdRegistered
    ? Math.round(Number(liquidity!.bankBalanceUsd) * 100) / 100
    : 0
  const cashBalanceUsd = hasCashUsdRegistered
    ? Math.round(Number(liquidity!.cashBalanceUsd) * 100) / 100
    : 0
  const totalLiquidityUsd = Math.round((bankBalanceUsd + cashBalanceUsd) * 100) / 100

  // Alias de compatibilidad hacia atrás
  const hasBankRegistered = hasBankUsdRegistered
  const hasCashRegistered = hasCashUsdRegistered
  const hasLiquidityRegistered = hasArsLiquidityRegistered || hasUsdLiquidityRegistered

  const hasValidRate = hasRegisteredUsdArsRate(liquidity?.usdArsRate)
  const effectiveRate = hasValidRate ? Number(liquidity!.usdArsRate) : null
  const pendingRateForConsolidation =
    hasArsLiquidityRegistered && totalLiquidityArs !== 0 && !hasValidRate

  const arsLiquidityInUsd: number | null =
    !hasArsLiquidityRegistered || totalLiquidityArs === 0
      ? 0
      : effectiveRate !== null
        ? Math.round((totalLiquidityArs / effectiveRate) * 100) / 100
        : null

  const consolidatedLiquidityUsd: number | null = !hasLiquidityRegistered
    ? null
    : arsLiquidityInUsd === null
      ? null
      : Math.round((totalLiquidityUsd + arsLiquidityInUsd) * 100) / 100

  const totalLiquidity = consolidatedLiquidityUsd ?? totalLiquidityUsd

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

  let monthlyIncomeRaw = 0
  let monthlyIncomeArsUnconvertedRaw = 0
  for (const tx of monthIncomeTxs) {
    const amountUsd = Math.max(0, Number(tx.amount) || 0)
    const origArs =
      tx.currency === 'ARS' && isRegisteredNumber(tx.original_amount)
        ? Math.max(0, Number(tx.original_amount))
        : 0
    if (amountUsd > 0) {
      monthlyIncomeRaw += amountUsd
    } else if (origArs > 0) {
      if (effectiveRate !== null) {
        monthlyIncomeRaw += origArs / effectiveRate
      } else {
        monthlyIncomeArsUnconvertedRaw += origArs
      }
    }
  }
  const monthlyIncome = Math.round(monthlyIncomeRaw * 100) / 100
  const monthlyIncomeArsUnconverted = Math.round(monthlyIncomeArsUnconvertedRaw * 100) / 100

  let monthlyExpensesRaw = 0
  let monthlyExpensesArsUnconvertedRaw = 0
  for (const tx of monthExpenseTxs) {
    const amountUsd = Math.max(0, Number(tx.amount) || 0)
    const origArs =
      tx.currency === 'ARS' && isRegisteredNumber(tx.original_amount)
        ? Math.max(0, Number(tx.original_amount))
        : 0
    if (amountUsd > 0) {
      monthlyExpensesRaw += amountUsd
    } else if (origArs > 0) {
      if (effectiveRate !== null) {
        monthlyExpensesRaw += origArs / effectiveRate
      } else {
        monthlyExpensesArsUnconvertedRaw += origArs
      }
    }
  }
  const monthlyExpenses = Math.round(monthlyExpensesRaw * 100) / 100
  const monthlyExpensesArsUnconverted = Math.round(monthlyExpensesArsUnconvertedRaw * 100) / 100
  const monthlyIncomePendingRate = monthlyIncomeArsUnconverted > 0
  const monthlyExpensesPendingRate = monthlyExpensesArsUnconverted > 0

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
    hasBankArsRegistered,
    hasCashArsRegistered,
    hasArsLiquidityRegistered,
    hasBankUsdRegistered,
    hasCashUsdRegistered,
    hasUsdLiquidityRegistered,
    hasLiquidityRegistered,
    hasValidRate,
    pendingRateForConsolidation,
    arsLiquidityInUsd,
    consolidatedLiquidityUsd,
    hasAssetsRegistered,
    hasDebtsRegistered,
    hasIncomeRegistered,
    hasExpenseRegistered,
    hasMonthlyFlowRegistered,
    hasFinancialData,
    bankBalanceArs,
    cashBalanceArs,
    totalLiquidityArs,
    bankBalanceUsd,
    cashBalanceUsd,
    totalLiquidityUsd,
    totalLiquidity,
    totalAssets,
    totalIncome: monthlyIncome,
    totalExpenses: monthlyExpenses,
    monthlyIncome,
    monthlyExpenses,
    monthlyIncomeArsUnconverted,
    monthlyExpensesArsUnconverted,
    monthlyIncomePendingRate,
    monthlyExpensesPendingRate,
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
 * Reglas puras de partida doble multimoneda (ARS y USD independientes).
 * - Un movimiento en ARS afecta EXCLUSIVAMENTE cuentas en ARS (jamás modifica USD).
 * - Un movimiento en USD afecta EXCLUSIVAMENTE cuentas en USD (jamás modifica ARS).
 * - Preserva `null` en cualquier cuenta que no haya sido modificada.
 */
export function applyLiquidityDelta(
  profile: ProfileRow,
  account: LiquidityAccount,
  deltaAmount: number,
  currency: CurrencyCode = 'USD',
): ProfileRow {
  const safeDelta = Number.isFinite(deltaAmount) ? deltaAmount : 0
  if (currency === 'ARS') {
    if (account === 'bank') {
      const currentBankArs = isRegisteredNumber(profile.bank_balance_ars)
        ? Number(profile.bank_balance_ars)
        : 0
      return {
        ...profile,
        bank_balance_ars: Math.round((currentBankArs + safeDelta) * 100) / 100,
      }
    }
    const currentCashArs = isRegisteredNumber(profile.cash_balance_ars)
      ? Number(profile.cash_balance_ars)
      : 0
    return {
      ...profile,
      cash_balance_ars: Math.round((currentCashArs + safeDelta) * 100) / 100,
    }
  }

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
  paymentCurrency?: CurrencyCode
  sourceDebitAmount?: number
}) {
  const target = params.debts.find((d) => d.id === params.debtId)
  if (!target) {
    return {
      profile: params.profile,
      debts: params.debts,
      effectivePayment: 0,
      sourceDebitAmount: 0,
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

  const paymentCurrency: CurrencyCode = params.paymentCurrency ?? 'USD'
  const ratio =
    params.amountUsd > 0 ? Math.min(1, effectivePayment / params.amountUsd) : 0
  const debitAmount =
    paymentCurrency === 'ARS' && isRegisteredNumber(params.sourceDebitAmount)
      ? Math.round(Number(params.sourceDebitAmount) * ratio * 100) / 100
      : effectivePayment

  const nextProfile =
    params.source === 'bank' || params.source === 'cash'
      ? applyLiquidityDelta(params.profile, params.source, -debitAmount, paymentCurrency)
      : params.profile

  return {
    profile: nextProfile,
    debts: nextDebts,
    effectivePayment,
    sourceDebitAmount: debitAmount,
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
  currency?: CurrencyCode
  originalAmount?: number
}) {
  const cleanUsd = Math.max(0, Math.round(params.amountUsd * 100) / 100)
  if (params.source === 'card' && params.cardDebtId) {
    // Gasto con tarjeta: sube el saldo de la tarjeta, NO descuenta efectivo/banco (evita doble conteo)
    const nextDebts = params.debts.map((d) =>
      d.id === params.cardDebtId
        ? {
            ...d,
            total_amount: Math.round((Number(d.total_amount) + cleanUsd) * 100) / 100,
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

  const currency: CurrencyCode = params.currency ?? 'USD'
  const debitAmount =
    currency === 'ARS' && isRegisteredNumber(params.originalAmount)
      ? Math.max(0, Math.round(Number(params.originalAmount) * 100) / 100)
      : cleanUsd
  const account: LiquidityAccount = params.source === 'cash' ? 'cash' : 'bank'
  return {
    profile: applyLiquidityDelta(params.profile, account, -debitAmount, currency),
    debts: params.debts,
    usedCard: false,
  }
}

export function applyAssetAdditionAccounting(params: {
  profile: ProfileRow
  assets: AssetRow[]
  newAsset: AssetRow
  funding: AssetFundingSource
  currency?: CurrencyCode
  originalAmount?: number
}) {
  const nextAssets = [params.newAsset, ...params.assets]
  const currency: CurrencyCode = params.currency ?? 'USD'
  const debitAmount =
    currency === 'ARS' && isRegisteredNumber(params.originalAmount ?? params.newAsset.original_amount)
      ? Math.max(0, Math.round(Number(params.originalAmount ?? params.newAsset.original_amount) * 100) / 100)
      : Number(params.newAsset.value_amount)
  const nextProfile =
    params.funding === 'bank' || params.funding === 'cash'
      ? applyLiquidityDelta(params.profile, params.funding, -debitAmount, currency)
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

export function formatLogDateTime(isoString: string): string {
  try {
    const date = new Date(isoString)
    if (Number.isNaN(date.getTime())) return 'SYS'
    const datePart = date.toLocaleDateString('es-AR', {
      day: '2-digit',
      month: '2-digit',
      timeZone: 'America/Argentina/Buenos_Aires',
    })
    const timePart = date.toLocaleTimeString('es-AR', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'America/Argentina/Buenos_Aires',
    })
    return `${datePart} ${timePart}`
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

export function formatJobTypeLabel(jobType?: JobEmploymentType | null): string {
  switch (jobType) {
    case 'dependencia':
      return 'Relación de dependencia'
    case 'freelance':
      return 'Freelance / Independiente'
    case 'medio_tiempo':
      return 'Medio tiempo'
    case 'contrato':
      return 'Por contrato'
    default:
      return 'Otro'
  }
}

export function estimateMonthlyJobAmount(
  expectedSalary: number,
  frequency: RecurrenceFrequency,
): number {
  const safe = Math.max(0, Number(expectedSalary) || 0)
  if (!Number.isFinite(safe) || safe <= 0) return 0
  switch (frequency) {
    case 'mensual':
      return Math.round(safe * 100) / 100
    case 'quincenal':
      return Math.round(safe * 2 * 100) / 100
    case 'semanal':
      return Math.round(safe * 4 * 100) / 100
    case 'bimestral':
      return Math.round((safe / 2) * 100) / 100
    case 'anual':
      return Math.round((safe / 12) * 100) / 100
    case 'eventual':
    default:
      return 0
  }
}

export interface UpcomingJobPayDate {
  jobId: string
  employer: string
  roleTitle: string
  payDay: number
  effectiveDay: number
  nextDateIso: string
  daysUntil: number
  amount: number
  currency: CurrencyCode
  status: 'previsto'
}

export function computeJobsSummary(jobs: UserJobRow[], referenceDate: Date = new Date()) {
  const activeJobs = jobs.filter((j) => j.status === 'active')
  const endedJobs = jobs.filter((j) => j.status === 'ended')

  let monthlyEstimatedArs = 0
  let monthlyEstimatedUsd = 0
  let hasArsEstimate = false
  let hasUsdEstimate = false

  for (const job of activeJobs) {
    const monthly = estimateMonthlyJobAmount(job.expected_salary, job.frequency)
    if (job.currency === 'ARS') {
      if (monthly > 0) hasArsEstimate = true
      monthlyEstimatedArs += monthly
    } else {
      if (monthly > 0) hasUsdEstimate = true
      monthlyEstimatedUsd += monthly
    }
  }

  monthlyEstimatedArs = Math.round(monthlyEstimatedArs * 100) / 100
  monthlyEstimatedUsd = Math.round(monthlyEstimatedUsd * 100) / 100

  const refYear = referenceDate.getFullYear()
  const refMonth = referenceDate.getMonth()
  const refDay = referenceDate.getDate()
  const todayUtc = Date.UTC(refYear, refMonth, refDay)
  const upcomingPayDates: UpcomingJobPayDate[] = []

  for (const job of activeJobs) {
    const rawDay = Number(job.pay_day)
    if (!Number.isInteger(rawDay) || rawDay < 1 || rawDay > 31) continue
    const daysInCurrent = new Date(Date.UTC(refYear, refMonth + 1, 0)).getUTCDate()
    let nextYear = refYear
    let nextMonth = refMonth
    let effectiveDay = Math.min(rawDay, daysInCurrent)

    if (effectiveDay < refDay) {
      nextYear = refMonth === 11 ? refYear + 1 : refYear
      nextMonth = refMonth === 11 ? 0 : refMonth + 1
      const daysInNext = new Date(Date.UTC(nextYear, nextMonth + 1, 0)).getUTCDate()
      effectiveDay = Math.min(rawDay, daysInNext)
    }

    const nextUtc = Date.UTC(nextYear, nextMonth, effectiveDay)
    const daysUntil = Math.max(0, Math.round((nextUtc - todayUtc) / 86_400_000))
    const nextDateIso = `${nextYear}-${String(nextMonth + 1).padStart(2, '0')}-${String(effectiveDay).padStart(2, '0')}`

    upcomingPayDates.push({
      jobId: job.id,
      employer: job.employer,
      roleTitle: job.role_title,
      payDay: rawDay,
      effectiveDay,
      nextDateIso,
      daysUntil,
      amount: Number(job.expected_salary) || 0,
      currency: job.currency,
      status: 'previsto',
    })
  }

  upcomingPayDates.sort((a, b) => a.daysUntil - b.daysUntil || a.payDay - b.payDay)

  return {
    activeCount: activeJobs.length,
    endedCount: endedJobs.length,
    hasArsEstimate,
    hasUsdEstimate,
    monthlyEstimatedArs,
    monthlyEstimatedUsd,
    upcomingPayDates,
  }
}

export function calculateJobReceivedTotals(
  jobId: string,
  transactions: TransactionRow[],
): { totalArs: number; totalUsd: number; paymentCount: number } {
  let totalArs = 0
  let totalUsd = 0
  let paymentCount = 0

  for (const tx of transactions) {
    if (tx.job_id !== jobId || !isIncomeTx(tx.type)) continue
    paymentCount += 1
    if (tx.currency === 'ARS' && isRegisteredNumber(tx.original_amount)) {
      totalArs += Math.max(0, Number(tx.original_amount))
    } else {
      totalUsd += Math.max(0, Number(tx.amount) || 0)
    }
  }

  return {
    totalArs: Math.round(totalArs * 100) / 100,
    totalUsd: Math.round(totalUsd * 100) / 100,
    paymentCount,
  }
}

export function hasSimilarIncomeSource(
  job: Pick<UserJobRow, 'employer' | 'role_title'>,
  incomeSources: IncomeSourceRow[],
): IncomeSourceRow | null {
  const emp = job.employer.trim().toLowerCase()
  const role = job.role_title.trim().toLowerCase()
  if (!emp && !role) return null
  return (
    incomeSources.find((src) => {
      const name = src.name.trim().toLowerCase()
      if (!name) return false
      return (emp && (name.includes(emp) || emp.includes(name))) || (role && name.includes(role))
    }) ?? null
  )
}

/**
 * Estado limpio de partida nueva desde cero (cero datos ficticios, campos sin registrar en `null`).
 * Se utiliza como base tanto en Preview aislada como en producción.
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
      bank_balance_ars: null,
      cash_balance_ars: null,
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
    incomeSources: [],
    projects: [],
    jobs: [],
    expenseTemplates: [],
    customHabits: [],
  }
}
