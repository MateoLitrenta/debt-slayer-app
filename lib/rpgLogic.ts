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
    subtitle: 'Proyectos web / automatizaciones',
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
    subtitle: 'Ingresos emprendimiento',
    defaultAmountUsd: 250,
    xpReward: 75,
  },
]

export interface AntExpensePreset {
  id: string
  label: string
  detail: string
  amountUsd: number
  hpDamage: number
}

export const ANT_EXPENSE_PRESETS: AntExpensePreset[] = [
  {
    id: 'exp-burger-couple',
    label: 'Delivery: Burger Couple',
    detail: 'Hamburguesas dobles',
    amountUsd: 24,
    hpDamage: 8,
  },
  {
    id: 'exp-sushi-crunch',
    label: 'Delivery: Sushi Crunch',
    detail: 'Combo 30 piezas',
    amountUsd: 32,
    hpDamage: 10,
  },
  {
    id: 'exp-mi-gusto',
    label: 'Delivery: Mi Gusto',
    detail: 'Empanadas',
    amountUsd: 18,
    hpDamage: 6,
  },
  {
    id: 'exp-rappi-fernet',
    label: 'Antojo nocturno: Fernet con Coca-Cola vía Rappi',
    detail: 'Daño nocturno Rappi',
    amountUsd: 16,
    hpDamage: 9,
  },
]

export interface HabitPreset {
  id: string
  label: string
  shortLabel: string
  detail: string
  xpReward: number
  energyBoost: number
  hpHeal: number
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
    hpHeal: 5,
    countsAsSportClub: true,
    icon: 'dumbbell',
  },
  {
    id: 'habit-altonono',
    label: 'Partido de fútbol en Alto Nono (Pilar)',
    shortLabel: 'Fútbol Alto Nono (Pilar)',
    detail: 'Cardio + equipo',
    xpReward: 75,
    energyBoost: 12,
    hpHeal: 6,
    countsAsSportClub: false,
    icon: 'football',
  },
  {
    id: 'habit-champagnat',
    label: 'Pádel / Tenis en Club Champagnat',
    shortLabel: 'Pádel / Tenis Champagnat',
    detail: 'Agilidad y reflejos',
    xpReward: 65,
    energyBoost: 10,
    hpHeal: 6,
    countsAsSportClub: false,
    icon: 'padel',
  },
  {
    id: 'habit-running',
    label: 'Running (5km - 10km)',
    shortLabel: 'Running 5km - 10km',
    detail: 'Resistencia pura',
    xpReward: 70,
    energyBoost: 12,
    hpHeal: 6,
    countsAsSportClub: false,
    icon: 'running',
  },
  {
    id: 'habit-home-cook',
    label: 'Comida sana / Ahorro: Cocinar pasta o asado en casa',
    shortLabel: 'Cocinar pasta / asado en casa',
    detail: 'Ahorro + recuperación HP',
    xpReward: 50,
    energyBoost: 8,
    hpHeal: 10,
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
  clockTag: string
  headline: string
  description: string
  accentHex: string
  avatarBg: string
  badgeClass: string
  glowBg: string
}

export const LIFE_PHASES: Record<'survival' | 'rowing' | 'expansion', LifePhaseMeta> = {
  survival: {
    id: 'survival',
    phaseNumber: 1,
    name: 'Modo Supervivencia',
    shortName: 'Supervivencia',
    thresholdLabel: 'Net Worth < US$ 0',
    clockTag: '03:42 AM // HABITACIÓN',
    headline: 'Patrimonio negativo · Resistencia nocturna',
    description:
      'Chicha recorta deliverys hormiga, empuja proyectos en MSL Factory y reduce pasivos para cruzar cuanto antes a patrimonio positivo.',
    accentHex: '#ff2e55',
    avatarBg: 'from-[#ff2e55]/30 via-[#3b121d] to-[#140c10]',
    badgeClass: 'border-[#ff2e55]/45 bg-[#ff2e55]/15 text-[#ff5c7c]',
    glowBg: 'from-[#ff2e55]/16 via-[#ff6b2b]/6 to-transparent',
  },
  rowing: {
    id: 'rowing',
    phaseNumber: 2,
    name: 'Modo Remando',
    shortName: 'Remando',
    thresholdLabel: 'US$ 0 – US$ 5.000',
    clockTag: '07:30 AM // SPORTCLUB & BUILD',
    headline: 'Patrimonio positivo · Entrenando y escalando cash flow',
    description:
      'Chicha cruzó a verde: entrena en SportClub y Alto Nono, suma ingresos de St. Brendan’s + MSL/Taykay/Zéilo y domina sus deudas.',
    accentHex: '#00e5ff',
    avatarBg: 'from-[#00e5ff]/30 via-[#0d2d3d] to-[#0a141c]',
    badgeClass: 'border-[#00e5ff]/45 bg-[#00e5ff]/15 text-[#00e5ff]',
    glowBg: 'from-[#00e5ff]/16 via-blue-500/6 to-transparent',
  },
  expansion: {
    id: 'expansion',
    phaseNumber: 3,
    name: 'Modo Expansión',
    shortName: 'Expansión',
    thresholdLabel: 'Net Worth ≥ US$ 5.000',
    clockTag: '18:15 PM // CLUB CHAMPAGNAT & ASADO',
    headline: 'Patrimonio en expansión · Asado, pádel y mudanza',
    description:
      'Chicha consolidó un Net Worth sólido en USD: pádel en Champagnat, asado en casa y proyectos propios escalando en libertad.',
    accentHex: '#00ff9d',
    avatarBg: 'from-[#00ff9d]/32 via-[#0d3326] to-[#091612]',
    badgeClass: 'border-[#00ff9d]/45 bg-[#00ff9d]/15 text-[#00ff9d]',
    glowBg: 'from-[#00ff9d]/18 via-[#00e5ff]/8 to-transparent',
  },
}

export const PLAYER_RANKS = [
  { minLevel: 1, title: 'CAZADOR NOVATO', code: 'CLASS-I' },
  { minLevel: 2, title: 'OPERADOR TÁCTICO', code: 'CLASS-II' },
  { minLevel: 3, title: 'ROMPEDOR DE INTERÉS', code: 'CLASS-III' },
  { minLevel: 4, title: 'ASESINO DE PASIVOS', code: 'CLASS-IV' },
  { minLevel: 5, title: 'SEÑOR DE LIQUIDEZ', code: 'CLASS-V' },
  { minLevel: 7, title: 'LEYENDA SOLVENTE', code: 'APEX' },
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

export function calculateAttackXp(amountUsd: number): number {
  return Math.max(25, Math.round(amountUsd * 0.6))
}

export function getDebtRemaining(debt: DebtRow): number {
  return Math.max(0, Number(debt.total_amount) - Number(debt.paid_amount))
}

export function getDebtTier(totalAmount: number): 'RAID BOSS' | 'ELITE' | 'MINIBOSS' {
  if (totalAmount >= 4000) return 'RAID BOSS'
  if (totalAmount >= 1500) return 'ELITE'
  return 'MINIBOSS'
}

export function isIncomeTx(type: string): boolean {
  return type === 'income_fixed' || type === 'income_variable' || type === 'extra_income'
}

export function isExpenseTx(type: string): boolean {
  return type === 'ant_expense' || type === 'extra_expense'
}

/**
 * Fórmula exacta de Net Worth:
 * (Suma de todos los Activos + Ingresos registrados) - (Suma de las Deudas actuales + Gastos registrados)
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

export function createInitialDemoSnapshot(): DashboardSnapshot {
  const now = Date.now()
  const assets: AssetRow[] = [
    {
      id: 'asset-macbook',
      user_id: DEMO_USER_ID,
      name: 'MacBook Pro M5 Pro',
      value_amount: 3200,
      asset_category: 'Tecnología',
    },
    {
      id: 'asset-pc',
      user_id: DEMO_USER_ID,
      name: 'PC Windows',
      value_amount: 1650,
      asset_category: 'Tecnología',
    },
    {
      id: 'asset-epson',
      user_id: DEMO_USER_ID,
      name: 'Epson EcoTank',
      value_amount: 320,
      asset_category: 'Hardware',
    },
    {
      id: 'asset-phone',
      user_id: DEMO_USER_ID,
      name: 'Smartphone Flagship',
      value_amount: 850,
      asset_category: 'Hardware',
    },
  ]

  const debts: DebtRow[] = [
    {
      id: 'debt-visa',
      user_id: DEMO_USER_ID,
      name: 'Tarjeta de Crédito Visa',
      total_amount: 3200,
      paid_amount: 1100,
      is_active: true,
    },
    {
      id: 'debt-loan',
      user_id: DEMO_USER_ID,
      name: 'Préstamo Personal Banco',
      total_amount: 5300,
      paid_amount: 800,
      is_active: true,
    },
  ]

  const transactions: TransactionRow[] = [
    {
      id: 'tx-1',
      user_id: DEMO_USER_ID,
      type: 'workout_checkin',
      amount: 60,
      description: '+60 XP · Sesión de musculación en SportClub (3/4)',
      created_at: new Date(now - 1000 * 60 * 18).toISOString(),
    },
    {
      id: 'tx-2',
      user_id: DEMO_USER_ID,
      type: 'debt_attack',
      amount: 350,
      description: '-US$ 350 HP a Tarjeta de Crédito Visa (+210 XP)',
      created_at: new Date(now - 1000 * 60 * 75).toISOString(),
    },
    {
      id: 'tx-3',
      user_id: DEMO_USER_ID,
      type: 'ant_expense',
      amount: 24,
      description: '-US$ 24 Daño HP · Delivery: Burger Couple (Hamburguesas dobles)',
      created_at: new Date(now - 1000 * 60 * 140).toISOString(),
    },
    {
      id: 'tx-4',
      user_id: DEMO_USER_ID,
      type: 'income_variable',
      amount: 300,
      description: '+US$ 300 Cash Flow · Taykay (Suscripciones) +85 XP',
      created_at: new Date(now - 1000 * 60 * 260).toISOString(),
    },
    {
      id: 'tx-5',
      user_id: DEMO_USER_ID,
      type: 'system',
      amount: 0,
      description: 'LIFE RPG PERSONALIZADO // CHICHA ONLINE',
      created_at: new Date(now - 1000 * 60 * 360).toISOString(),
    },
  ]

  const metrics = computeLifeMetrics(assets, debts, transactions)

  return {
    profile: {
      id: DEMO_USER_ID,
      username: 'Chicha',
      current_level: 1,
      current_xp: 250,
      net_worth: metrics.netWorth,
    },
    assets,
    debts,
    physical: {
      id: 'phys-chicha',
      user_id: DEMO_USER_ID,
      weight_kg: 82.4,
      target_weight_kg: 76.0,
      sportclub_sessions_week: 3,
    },
    transactions,
    progression: buildBaselineProgression(metrics.grossPositive, metrics.grossNegative),
  }
}
