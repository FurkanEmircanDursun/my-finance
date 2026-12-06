import { describe, expect, it } from 'vitest'
import { buildCardScorecard, simulateMinimumPayment } from './cardScorecard'
import type { Statement, Transaction } from '../domain/types'

describe('card scorecard and minimum payment simulator', () => {
  it('calculates net card value (rewards minus fees) and credit utilization health', () => {
    const statements: Statement[] = [
      {
        id: 'st-1',
        label: 'Ekim Ekstresi',
        fileName: 'ekim.pdf',
        bank: 'Garanti BBVA',
        transactionCount: 10,
        skippedCount: 0,
        periodStart: '2026-09-15',
        periodEnd: '2026-10-15',
        dueDate: '2026-10-25',
        importedAt: 1000,
        engine: 'pdf-text',
        summary: {
          totalDebt: 3600000, // ₺36.000
          previousBalance: 1000000,
          minPayment: 720000, // ₺7.200
          creditLimit: 5000000, // ₺50.000 -> 72% utilization (high)
          availableLimit: 1400000,
          cashAdvanceLimit: 1000000,
          interestMonthly: 3.75,
          previousCutDate: '2026-09-15',
          nextCutDate: '2026-11-15',
          nextDueDate: '2026-11-25',
          loyalty: {
            programme: 'Bonus',
            earned: 45000, // ₺450
            spent: 10000,
            balance: 35000,
          },
        },
      },
    ]

    const transactions: Transaction[] = [
      {
        id: 'tx-fee',
        date: '2026-10-15',
        description: 'TOPLAM DONEM FAIZI',
        merchant: 'TOPLAM DONEM FAIZI',
        amount: 60000, // ₺600
        kind: 'expense',
        category: 'fees',
        categoryLocked: false,
        bank: 'Garanti BBVA',
        accountLabel: 'Bonus',
        installment: null,
        source: 'statement',
      },
    ]

    const card = buildCardScorecard(statements, transactions)
    expect(card.rewardsEarned).toBe(45000)
    expect(card.feesPaid).toBe(60000)
    expect(card.netCardValue).toBe(-15000)
    expect(card.utilizationPct).toBe(72)
    expect(card.utilizationStatus).toBe('high')
    expect(card.programme).toBe('Bonus')
  })

  it('estimates 1-month revolving interest plus 30% KKDF/BSMV accurately', () => {
    const sim = simulateMinimumPayment({
      totalDebt: 5000000, // ₺50.000
      paymentAmount: 1000000, // ₺10.000 paid -> ₺40.000 unpaid
      interestMonthly: 3.75,
    })
    expect(sim.unpaidBalance).toBe(4000000)
    expect(sim.estimatedInterest).toBe(150000) // ₺1.500
    expect(sim.estimatedTax).toBe(45000) // ₺450 (30% of interest)
    expect(sim.totalExtraCost).toBe(195000) // ₺1.950
    expect(sim.nextMonthCarryover).toBe(4195000)

    const fullPay = simulateMinimumPayment({
      totalDebt: 5000000,
      paymentAmount: 5000000,
      interestMonthly: 3.75,
    })
    expect(fullPay.totalExtraCost).toBe(0)
  })
})
