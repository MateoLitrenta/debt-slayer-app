import type { ChichaState } from '@/components/chicha/types'
import type {
  AssetRow,
  DashboardSnapshot,
  DebtRow,
  ProgressionPoint,
  TransactionRow,
} from '@/types/database'

export const DEMO_USER_ID = '11111111-1111-1111-1111-111111111111'
export const WEEKLY_WORKOUT_GOAL = 4
export const EXPANSION_NET_WORTH_USD = 5000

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

export function isIncomeTx(type: string): boolean {
  return type === 'income_fixed' || type === 'income_variable' || type === 'extra_income'
}

export function isExpenseTx(type: string): boolean {
  return type === 'ant_expense' || type === 'extra_expense'
}

/**
 * Fórmula financiera vigente (sin modificar):
 * Patrimonio neto = (Suma de todos los Activos + Ingresos) - (Suma de las Deudas actuales + Gastos registrados)
 */
export function computeLifeMetrics(
  assets: AssetRow[],
  debts: DebtRow[],
  transactions: TransactionRow[] = [],
) {
  const totalAssets = assets.reduce((sum, a) => sum + (Number(a.value_amount) || 0), 0)
  const totalIncome = transactions
    .filter((tx) => isIncomeTx(tx.type))
    .reduce((sum, tx) => sum + Math.max(0, Number(tx.amount) || 0), 0)

  const totalDebt = debts.reduce((sum, d) => sum + getDebtRemaining(d), 0)
  const totalInitialDebt = debts.reduce((sum, d) => sum + (Number(d.total_amount) || 0), 0)
  const totalExpenses = transactions
    .filter((tx) => isExpenseTx(tx.type))
    .reduce((sum, tx) => sum + Math.max(0, Number(tx.amount) || 0), 0)

  const availableMoney = Math.round((totalIncome - totalExpenses) * 100) / 100
  const grossPositive = totalAssets + totalIncome
  const grossNegative = totalDebt + totalExpenses
  const netWorth = Math.round((grossPositive - grossNegative) * 100) / 100

  const debtPaidPct =
    totalInitialDebt > 0
      ? Math.max(0, Math.min(100, Math.round(((totalInitialDebt - totalDebt) / totalInitialDebt) * 100)))
      : 100

  let phase: LifePhaseMeta
  let amountToNextPhase = 0
  let nextPhaseName: string | null = null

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

  return {
    totalAssets,
    totalIncome,
    totalDebt,
    totalExpenses,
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
 * Deriva el estado visual actual de CHICHA a partir del estado financiero vigente y eventos recientes,
 * sin alterar reglas financieras.
 */
export function deriveChichaState(params: {
  netWorth: number
  financialHealth: number
  recentEvent?: 'positive' | 'warning' | 'levelUp' | null
}): ChichaState {
  const { netWorth, financialHealth, recentEvent } = params
  if (recentEvent === 'levelUp') return 'levelUp'
  if (recentEvent === 'positive') return 'celebrating'
  if (recentEvent === 'warning') return 'worried'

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

export function buildBaselineProgression(
  grossPositive: number,
  grossNegative: number,
): ProgressionPoint[] {
  const currentNw = grossPositive - grossNegative
  return [
    {
      label: 'Jul',
      deudaTotal: Math.round(grossNegative * 1.28),
      activosTotales: Math.round(grossPositive * 0.8),
      netWorth: Math.round(grossPositive * 0.8 - grossNegative * 1.28),
    },
    {
      label: 'Ago',
      deudaTotal: Math.round(grossNegative * 1.2),
      activosTotales: Math.round(grossPositive * 0.85),
      netWorth: Math.round(grossPositive * 0.85 - grossNegative * 1.2),
    },
    {
      label: 'Sep',
      deudaTotal: Math.round(grossNegative * 1.14),
      activosTotales: Math.round(grossPositive * 0.9),
      netWorth: Math.round(grossPositive * 0.9 - grossNegative * 1.14),
    },
    {
      label: 'Oct',
      deudaTotal: Math.round(grossNegative * 1.09),
      activosTotales: Math.round(grossPositive * 0.94),
      netWorth: Math.round(grossPositive * 0.94 - grossNegative * 1.09),
    },
    {
      label: 'Nov',
      deudaTotal: Math.round(grossNegative * 1.04),
      activosTotales: Math.round(grossPositive * 0.98),
      netWorth: Math.round(grossPositive * 0.98 - grossNegative * 1.04),
    },
    {
      label: 'Hoy',
      deudaTotal: Math.round(grossNegative),
      activosTotales: Math.round(grossPositive),
      netWorth: Math.round(currentNw),
    },
  ]
}

/**
 * Datos sintéticos aislados para desarrollo y despliegues Preview (nunca se escriben en producción).
 * Usa timestamps deterministas para garantizar hidratación SSR/CSR sin discrepancias.
 */
export function createSyntheticSandboxSnapshot(): DashboardSnapshot {
  const assets: AssetRow[] = [
    {
      id: 'syn-macbook',
      user_id: DEMO_USER_ID,
      name: 'MacBook Pro M5 Pro',
      value_amount: 3200,
      asset_category: 'Tecnología',
    },
    {
      id: 'syn-pc',
      user_id: DEMO_USER_ID,
      name: 'PC Windows',
      value_amount: 1650,
      asset_category: 'Tecnología',
    },
    {
      id: 'syn-epson',
      user_id: DEMO_USER_ID,
      name: 'Epson EcoTank',
      value_amount: 320,
      asset_category: 'Hardware',
    },
    {
      id: 'syn-phone',
      user_id: DEMO_USER_ID,
      name: 'Smartphone Flagship',
      value_amount: 850,
      asset_category: 'Hardware',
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
    },
    {
      id: 'syn-loan',
      user_id: DEMO_USER_ID,
      name: 'Préstamo Personal Banco',
      total_amount: 5300,
      paid_amount: 800,
      is_active: true,
    },
  ]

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
      description: 'Importe pagado US$ 350 en Tarjeta de Crédito Visa (+210 Experiencia)',
      created_at: '2026-12-01T20:15:00.000-03:00',
    },
    {
      id: 'syn-tx-3',
      user_id: DEMO_USER_ID,
      type: 'ant_expense',
      amount: 24,
      description: '-US$ 24 Gasto · Delivery: Burger Couple (Hamburguesas dobles)',
      created_at: '2026-12-01T19:05:00.000-03:00',
    },
    {
      id: 'syn-tx-4',
      user_id: DEMO_USER_ID,
      type: 'income_variable',
      amount: 300,
      description: '+US$ 300 Ingreso · Taykay (Suscripciones recurrentes) +85 Experiencia',
      created_at: '2026-12-01T16:30:00.000-03:00',
    },
    {
      id: 'syn-tx-5',
      user_id: DEMO_USER_ID,
      type: 'system',
      amount: 0,
      description: 'Entorno sintético activo · Los movimientos de prueba no modifican producción',
      created_at: '2026-12-01T15:00:00.000-03:00',
    },
  ]

  const metrics = computeLifeMetrics(assets, debts, transactions)

  return {
    profile: {
      id: DEMO_USER_ID,
      username: 'CHICHA',
      current_level: 1,
      current_xp: 250,
      net_worth: metrics.netWorth,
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
    progression: buildBaselineProgression(metrics.grossPositive, metrics.grossNegative),
  }
}
