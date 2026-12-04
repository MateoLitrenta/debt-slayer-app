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

export interface UpcomingExpenseCommitment {
  templateId: string
  name: string
  amount: number
  currency: CurrencyCode
  dueDay: number
  daysUntil: number
  category: string | null
}

/**
 * Calcula los próximos compromisos conocidos a partir de gastos fijos registrados con día de vencimiento.
 * Jamás inventa vencimientos ni modifica saldos.
 */
export function computeUpcomingExpenseCommitments(
  expenseTemplates: ExpenseTemplateRow[],
  referenceDate: Date = new Date(),
): UpcomingExpenseCommitment[] {
  const todayDay = referenceDate.getDate()
  const daysInMonth = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth() + 1,
    0,
  ).getDate()

  return expenseTemplates
    .filter((t) => t.kind === 'fixed' && typeof t.due_day === 'number' && t.due_day >= 1 && t.due_day <= 31)
    .map((t) => {
      const dueDay = Number(t.due_day)
      const clampedCurrent = Math.min(dueDay, daysInMonth)
      const daysUntil =
        clampedCurrent >= todayDay
          ? clampedCurrent - todayDay
          : daysInMonth - todayDay + dueDay
      return {
        templateId: t.id,
        name: t.name,
        amount: Number(t.amount) || 0,
        currency: (t.currency === 'ARS' ? 'ARS' : 'USD') as CurrencyCode,
        dueDay,
        daysUntil,
        category: t.category ?? null,
      }
    })
    .sort((a, b) => a.daysUntil - b.daysUntil)
}

export type MovementTypeFilter = 'all' | 'income' | 'expense' | 'debt' | 'initial' | 'physical'
export type MovementCurrencyFilter = 'all' | 'ARS' | 'USD'
export type MovementPeriodFilter = 'all' | 'month' | '7d'

/**
 * Filtro EXCLUSIVO de visualización para el historial de movimientos.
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
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000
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
          item.type === 'extra_income' ||
          item.type === 'asset_added' ||
          item.type === 'asset_updated'
        )
      ) {
        return false
      }
      if (
        filters.type === 'expense' &&
        !(
          item.type === 'ant_expense' ||
          item.type === 'extra_expense' ||
          item.type === 'card_expense' ||
          item.type === 'debt_increase' ||
          item.type === 'asset_removed'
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

    // 2. Moneda
    if (filters.currency !== 'all') {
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
