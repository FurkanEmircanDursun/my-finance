import { describe, expect, it } from 'vitest'
import { buildSmartBudgetSuggestions } from './smartBudgets'
import type { Transaction } from '../domain/types'

function expense(id: string, date: string, category: Transaction['category'], amount: number): Transaction {
  return {
    id,
    date,
    description: category,
    merchant: category.toUpperCase(),
    amount,
    kind: 'expense',
    category,
    categoryLocked: false,
    bank: 'Akbank',
    accountLabel: 'Axess',
    installment: null,
    source: 'statement',
  }
}

describe('smart budget suggestions', () => {
  it('suggests top compressible categories rounded to ₺250 and excludes already-budgeted ones', () => {
    const txs: Transaction[] = [
      expense('1', '2026-09-10', 'market', 1200000), // ₺12.000
      expense('2', '2026-10-10', 'market', 1000000), // ₺10.000 -> avg ₺11.000 -> 90% = ₺9.900 -> ₺10.000
      expense('3', '2026-09-12', 'dining', 600000), // ₺6.000
      expense('4', '2026-10-12', 'dining', 600000), // ₺6.000 -> avg ₺6.000 -> 90% = ₺5.400 -> ₺5.500
      expense('5', '2026-09-15', 'ecommerce', 400000),
      expense('6', '2026-10-15', 'ecommerce', 400000),
      expense('7', '2026-10-18', 'other', 800000), // excluded from suggestions
    ]

    const plan = buildSmartBudgetSuggestions(txs, [{ category: 'market', limit: 900000 }])
    expect(plan.monthsAnalyzed).toBe(2)
    expect(plan.suggestions.map((s) => s.category)).toEqual(['dining', 'ecommerce'])
    expect(plan.suggestions[0].suggestedLimit).toBe(550000)
    expect(plan.suggestedSpendingLimit).toBeGreaterThan(0)
  })
})
