import { monthOf } from '../core/date'
import type { Money } from '../core/money'
import { categoryLabel, type CategoryId } from '../domain/categories'
import { effectiveDate, spendAmount, type Profile, type Transaction } from '../domain/types'

export interface SmartBudgetSuggestion {
  category: CategoryId
  label: string
  monthlyAverage: Money
  suggestedLimit: Money
  monthsObserved: number
  /** How much monthly headroom vs average (positive means savings target). */
  targetReductionPct: number
}

export interface SmartBudgetPlan {
  suggestions: SmartBudgetSuggestion[]
  suggestedSpendingLimit: Money | null
  monthsAnalyzed: number
}

const BUDGETABLE_CATEGORIES: ReadonlySet<CategoryId> = new Set([
  'market',
  'dining',
  'ecommerce',
  'transport',
  'clothing',
  'entertainment',
  'subscription',
  'home',
  'bills',
])

const STEP = 25_000 // ₺250 in kuruş

function roundToStep(value: Money, step = STEP): Money {
  if (value <= 0) return step
  return Math.max(step, Math.round(value / step) * step)
}

/**
 * Generates zero-effort category budget suggestions directly from imported
 * statement & expense history so users do not face a blank budget setup form.
 *
 * Uses observed active months and applies a realistic 10% gentle reduction
 * target rounded to the nearest ₺250 step.
 */
export function buildSmartBudgetSuggestions(
  transactions: readonly Transaction[],
  existingBudgets: readonly Profile['budgets'][number][] = [],
  maxSuggestions = 4,
): SmartBudgetPlan {
  const existing = new Set(existingBudgets.map((b) => b.category))
  const allMonths = new Set<string>()
  const byCategory = new Map<CategoryId, { total: Money; months: Set<string> }>()
  let totalExpense = 0

  for (const tx of transactions) {
    if (tx.kind !== 'expense' && tx.kind !== 'refund') continue
    const amount = spendAmount(tx)
    const month = monthOf(effectiveDate(tx))
    allMonths.add(month)
    totalExpense += amount

    if (!BUDGETABLE_CATEGORIES.has(tx.category) || existing.has(tx.category)) continue
    const acc = byCategory.get(tx.category) ?? { total: 0, months: new Set<string>() }
    acc.total += amount
    acc.months.add(month)
    byCategory.set(tx.category, acc)
  }

  const monthsAnalyzed = allMonths.size
  if (monthsAnalyzed === 0) {
    return { suggestions: [], suggestedSpendingLimit: null, monthsAnalyzed: 0 }
  }

  const suggestions: SmartBudgetSuggestion[] = [...byCategory.entries()]
    .map(([category, stats]) => {
      const denom = Math.max(1, monthsAnalyzed)
      const monthlyAverage = Math.round(stats.total / denom)
      // Gentle 10% reduction target for compressible spending, rounded cleanly to ₺250.
      const suggestedLimit = roundToStep(Math.round(monthlyAverage * 0.9))
      const targetReductionPct =
        monthlyAverage > 0 ? Math.max(0, Math.round(((monthlyAverage - suggestedLimit) / monthlyAverage) * 100)) : 0
      return {
        category,
        label: categoryLabel(category),
        monthlyAverage,
        suggestedLimit,
        monthsObserved: stats.months.size,
        targetReductionPct,
      }
    })
    .filter((item) => item.monthlyAverage >= 50_000) // At least ₺500/month average
    .sort((a, b) => b.monthlyAverage - a.monthlyAverage)
    .slice(0, maxSuggestions)

  const avgTotalSpend = Math.round(totalExpense / monthsAnalyzed)
  const suggestedSpendingLimit =
    avgTotalSpend >= 100_000 ? roundToStep(Math.round(avgTotalSpend * 0.92), 50_000) : null

  return {
    suggestions,
    suggestedSpendingLimit,
    monthsAnalyzed,
  }
}
