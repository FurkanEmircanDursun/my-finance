import { describe, expect, it } from 'vitest'
import { buildFeeLeakage, classifyFeeLeakage } from './feeLeakage'
import type { Transaction } from '../domain/types'

function tx(partial: Partial<Transaction>): Transaction {
  return {
    id: partial.id ?? 't1',
    date: partial.date ?? '2026-10-10',
    description: partial.description ?? 'ORNEK',
    merchant: partial.merchant ?? 'ORNEK',
    amount: partial.amount ?? 10000,
    kind: partial.kind ?? 'expense',
    category: partial.category ?? 'fees',
    categoryLocked: false,
    bank: partial.bank ?? 'Akbank',
    accountLabel: partial.accountLabel ?? 'Axess',
    installment: null,
    source: 'statement',
  }
}

describe('fee leakage detector', () => {
  it('classifies auto-bill interest, revolving interest, KKDF/BSMV, and membership fees while excluding rent and transit', () => {
    expect(classifyFeeLeakage(tx({ description: 'OTOM FATURA ISLEM FAIZI', merchant: 'OTOM FATURA ISLEM FAIZI' }))).toBe(
      'auto-bill-interest',
    )
    expect(classifyFeeLeakage(tx({ description: 'TOPLAM DONEM FAIZI', merchant: 'TOPLAM DONEM FAIZI' }))).toBe(
      'revolving-interest',
    )
    expect(classifyFeeLeakage(tx({ description: 'KKDF BSMV', merchant: 'KKDF BSMV' }))).toBe('tax-surcharge')
    expect(classifyFeeLeakage(tx({ description: 'UYELIK UCRETI', merchant: 'UYELIK UCRETI' }))).toBe('card-membership')
    expect(
      classifyFeeLeakage(tx({ description: 'Kira & Aidat', merchant: 'KIRA AIDAT', category: 'rent' })),
    ).toBeNull()
    expect(
      classifyFeeLeakage(tx({ description: 'TOPLU TASIMA UCRETI', merchant: 'TOPLU TASIMA UCRETI', category: 'transport' })),
    ).toBeNull()
  })

  it('aggregates total, monthly average, annualized cost, and tailored tip', () => {
    const report = buildFeeLeakage([
      tx({ id: '1', date: '2026-09-12', description: 'OTOM FATURA ISLEM FAIZI', amount: 4500 }),
      tx({ id: '2', date: '2026-10-12', description: 'OTOMATIK FATURA ODEME FAIZI', amount: 5500 }),
      tx({ id: '3', date: '2026-10-20', description: 'KKDF', amount: 1500 }),
      tx({ id: '4', date: '2026-10-21', description: 'MIGROS', category: 'market', amount: 200000 }),
    ])

    expect(report.count).toBe(3)
    expect(report.total).toBe(11500)
    expect(report.monthCount).toBe(2)
    expect(report.monthlyAverage).toBe(5750)
    expect(report.annualized).toBe(69000)
    expect(report.buckets[0].kind).toBe('auto-bill-interest')
    expect(report.primaryTip).toContain('vadesiz')
  })
})
