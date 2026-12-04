import type { CurrencyCode, ExpenseTemplateRow, TransactionRow } from '../types/database.ts'

export type AppSection = 'inicio' | 'finanzas' | 'mi-mundo'

export const APP_ROUTES: Record<AppSection, string> = {
  inicio: '/',
  finanzas: '/finanzas',
  'mi-mundo': '/mi-mundo',
}

export function resolveAppSection(pathname: string | null | undefined): AppSection {
  if (!pathname) return 'inicio'
  const clean = pathname.split('?')[0].replace(/\/+$/, '') || '/'
  if (clean === '/finanzas' || clean.startsWith('/finanzas/')) return 'finanzas'
  if (clean === '/mi-mundo' || clean.startsWith('/mi-mundo/')) return 'mi-mundo'
  return 'inicio'
}

/**
 * Construye una URL interna preservando parámetros de aislamiento (?sandbox=1, ?demo=1)
 * sin perder estado ni exponer producción durante pruebas en Preview.
 */
export function buildAppRouteHref(
  target: AppSection,
  currentSearch = '',
  hash?: string,
): string {
  const basePath = APP_ROUTES[target]
  const incoming = new URLSearchParams(currentSearch.replace(/^\?/, ''))
  const preserved = new URLSearchParams()

  for (const key of ['sandbox', 'demo']) {
    const val = incoming.get(key)
    if (val) preserved.set(key, val)
  }

  const query = preserved.toString()
  const hashSuffix = hash ? (hash.startsWith('#') ? hash : `#${hash}`) : ''
  return `${basePath}${query ? `?${query}` : ''}${hashSuffix}`
}

const MS_PER_DAY = 86_400_000

export function getDaysInCalendarMonth(year: number, monthIndexZeroBased: number): number {
  return new Date(Date.UTC(year, monthIndexZeroBased + 1, 0)).getUTCDate()
}

/**
 * Calcula la próxima ocurrencia calendario de un día mensual (1..31),
 * contemplando meses de 28, 29, 30 y 31 días, febrero, años bisiestos y cambio de año.
 * Usa aritmética UTC por fecha calendario para evitar desfasajes por horario de verano (DST).
 */
export function computeNextOccurrenceOfDayOfMonth(
  targetDay: number,
  referenceDate: Date = new Date(),
): { daysUntil: number; effectiveDay: number; nextDateIso: string } {
  const year = referenceDate.getFullYear()
  const month = referenceDate.getMonth()
  const day = referenceDate.getDate()
  const todayUtc = Date.UTC(year, month, day)

  const clampedDay = Math.max(1, Math.min(31, Math.floor(targetDay)))
  const daysInCurrent = getDaysInCalendarMonth(year, month)
  const currentMonthDay = Math.min(clampedDay, daysInCurrent)

  let nextYear = year
  let nextMonth = month
  let effectiveDay = currentMonthDay

  if (currentMonthDay < day) {
    nextYear = month === 11 ? year + 1 : year
    nextMonth = month === 11 ? 0 : month + 1
    const daysInNext = getDaysInCalendarMonth(nextYear, nextMonth)
    effectiveDay = Math.min(clampedDay, daysInNext)
  }

  const nextUtc = Date.UTC(nextYear, nextMonth, effectiveDay)
  const daysUntil = Math.max(0, Math.round((nextUtc - todayUtc) / MS_PER_DAY))
  const nextDateIso = `${nextYear}-${String(nextMonth + 1).padStart(2, '0')}-${String(effectiveDay).padStart(2, '0')}`

  return { daysUntil, effectiveDay, nextDateIso }
}

export interface UpcomingExpenseCommitment {
  templateId: string
  name: string
  amount: number
  currency: CurrencyCode
  dueDay: number
  effectiveDay: number
  nextDateIso: string
  daysUntil: number
  category: string | null
  /** En V1.3 los gastos fijos con día de vencimiento representan compromisos previstos (sin estado pagado/impago individual). */
  status: 'previsto'
}

/**
 * Calcula los próximos compromisos PREVISTOS a partir de gastos fijos registrados con día de vencimiento.
 * Contempla meses de distinta duración, febrero y años bisiestos. Jamás inventa vencimientos ni modifica saldos.
 */
export function computeUpcomingExpenseCommitments(
  expenseTemplates: ExpenseTemplateRow[],
  referenceDate: Date = new Date(),
): UpcomingExpenseCommitment[] {
  return expenseTemplates
    .filter(
      (t) =>
        t.kind === 'fixed' &&
        typeof t.due_day === 'number' &&
        Number.isInteger(t.due_day) &&
        t.due_day >= 1 &&
        t.due_day <= 31,
    )
    .map((t) => {
      const dueDay = Number(t.due_day)
      const next = computeNextOccurrenceOfDayOfMonth(dueDay, referenceDate)
      return {
        templateId: t.id,
        name: t.name,
        amount: Number(t.amount) || 0,
        currency: (t.currency === 'ARS' ? 'ARS' : 'USD') as CurrencyCode,
        dueDay,
        effectiveDay: next.effectiveDay,
        nextDateIso: next.nextDateIso,
        daysUntil: next.daysUntil,
        category: t.category ?? null,
        status: 'previsto' as const,
      }
    })
    .sort((a, b) => a.daysUntil - b.daysUntil || a.effectiveDay - b.effectiveDay)
}

export type MovementTypeFilter =
  | 'all'
  | 'income'
  | 'expense'
  | 'debt'
  | 'assets'
  | 'initial'
  | 'physical'
export type MovementCurrencyFilter = 'all' | 'ARS' | 'USD'
export type MovementPeriodFilter = 'all' | 'month' | '7d'

/**
 * Filtro EXCLUSIVO de visualización para el historial de movimientos.
 * - `income`: incluye únicamente ingresos reales (`income_fixed`, `income_variable`, `extra_income`).
 * - `expense`: incluye únicamente gastos reales (`ant_expense`, `extra_expense`, `card_expense`).
 * - `assets`: agrupa altas, revaluaciones, bajas de activos y aumentos de deuda patrimoniales.
 * Nunca se utiliza para calcular saldos, liquidez ni patrimonio neto.
 */
export function filterTransactionsForDisplay(
  entries: TransactionRow[],
  filters: {
    type: MovementTypeFilter
    currency: MovementCurrencyFilter
    period: MovementPeriodFilter
  },
  referenceDate: Date = new Date(),
): TransactionRow[] {
  const refMs = referenceDate.getTime()
  const sevenDaysMs = 7 * MS_PER_DAY
  const refYear = referenceDate.getFullYear()
  const refMonth = referenceDate.getMonth()

  return entries.filter((item) => {
    // 1. Tipo
    if (filters.type !== 'all') {
      if (filters.type === 'debt' && item.type !== 'debt_attack') return false
      if (
        filters.type === 'income' &&
        !(
          item.type === 'income_fixed' ||
          item.type === 'income_variable' ||
          item.type === 'extra_income'
        )
      ) {
        return false
      }
      if (
        filters.type === 'expense' &&
        !(
          item.type === 'ant_expense' ||
          item.type === 'extra_expense' ||
          item.type === 'card_expense'
        )
      ) {
        return false
      }
      if (
        filters.type === 'assets' &&
        !(
          item.type === 'asset_added' ||
          item.type === 'asset_updated' ||
          item.type === 'asset_removed' ||
          item.type === 'debt_increase'
        )
      ) {
        return false
      }
      if (
        filters.type === 'initial' &&
        !(item.type === 'initial_balance' || item.type === 'debt_initial')
      ) {
        return false
      }
      if (
        filters.type === 'physical' &&
        !(
          item.type === 'workout_checkin' ||
          item.type === 'habit_xp' ||
          item.type === 'weight_update'
        )
      ) {
        return false
      }
    }

    // 2. Moneda (excluye registros no monetarios como hábitos y peso cuando se filtra por ARS o USD)
    if (filters.currency !== 'all') {
      if (
        item.type === 'workout_checkin' ||
        item.type === 'habit_xp' ||
        item.type === 'weight_update'
      ) {
        return false
      }
      const itemCurrency = item.currency === 'ARS' ? 'ARS' : 'USD'
      if (itemCurrency !== filters.currency) return false
    }

    // 3. Período
    if (filters.period !== 'all') {
      const ts = new Date(item.created_at).getTime()
      if (!Number.isFinite(ts)) return false
      if (filters.period === '7d') {
        if (refMs - ts > sevenDaysMs) return false
      } else if (filters.period === 'month') {
        const dt = new Date(ts)
        if (dt.getFullYear() !== refYear || dt.getMonth() !== refMonth) return false
      }
    }

    return true
  })
}
