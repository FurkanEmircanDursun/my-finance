import { describe, expect, it } from 'vitest'
import { repairAkbankTurkishGlyphs } from '../core/ebcdic'
import { normalizeMerchant } from '../core/text'
import { createCategorizer } from '../ingest/categorize'
import { applyReclassification, planReclassification } from './reclassify'
import type { Transaction } from './types'

function makeTx(partial: Partial<Transaction>): Transaction {
  return {
    id: partial.id ?? 'tx-1',
    date: partial.date ?? '2026-06-15',
    description: partial.description ?? 'ORNEK',
    merchant: partial.merchant ?? 'ORNEK',
    amount: partial.amount ?? 10000,
    kind: partial.kind ?? 'expense',
    category: partial.category ?? 'other',
    categoryLocked: partial.categoryLocked ?? false,
    bank: partial.bank ?? 'Akbank',
    accountLabel: partial.accountLabel ?? 'Axess',
    installment: partial.installment ?? null,
    source: partial.source ?? 'statement',
  }
}

describe('Akbank Turkish glyph repair and merchant normalization', () => {
  it('repairs uppercase İ garbled as ğ without touching ordinary lowercase Turkish words', () => {
    expect(repairAkbankTurkishGlyphs('MONEYPAY/MğGROSONE ğSTANBUL TR')).toBe(
      'MONEYPAY/MİGROSONE İSTANBUL TR',
    )
    expect(repairAkbankTurkishGlyphs('OBğLET BğLğŞğM SğSTEMLERğ')).toBe(
      'OBİLET BİLİŞİM SİSTEMLERİ',
    )
    expect(repairAkbankTurkishGlyphs('MARMARAY OTOMAT ğSTANBUL TR')).toBe(
      'MARMARAY OTOMAT İSTANBUL TR',
    )
    expect(repairAkbankTurkishGlyphs('Fatura Otomatik Ödeme Talimatİnİz')).toBe(
      'Fatura Otomatik Ödeme Talimatınız',
    )
    expect(repairAkbankTurkishGlyphs('Doğalgaz ve sağlık ödemesi değil')).toBe(
      'Doğalgaz ve sağlık ödemesi değil',
    )
  })

  it('normalizes glued cities and classifies repaired Turkish merchants accurately', () => {
    const classify = createCategorizer()
    expect(normalizeMerchant('MONEYPAY/MğGROSONE ğSTANBUL TR')).toBe('MIGROSONE')
    expect(classify('MONEYPAY/MğGROSONE ğSTANBUL TR')).toBe('market')
    expect(classify('OBğLET BğLğŞğM SğSTEMLERğ')).toBe('travel')
    expect(classify('MARMARAY OTOMAT ğSTANBUL TR')).toBe('transport')
    expect(classify('ECZ GOKBERK SARACOGLU')).toBe('health')
    expect(classify('SOMUNCU BABA EKMEK FIRINISTANBUL')).toBe('market')
    expect(classify('ENERJISA KENT')).toBe('bills')
    expect(classify('UBER TRIP ISTANBUL')).toBe('transport')
    expect(classify('UBER EATS YEMEK ISTANBUL')).toBe('dining')
    expect(normalizeMerchant('CARREFOURSA EXPISTANBUL')).toBe('CARREFOURSA')
  })
})

describe('safe retroactive reclassification', () => {
  it('upgrades unlocked garbled and other rows while leaving locked and income rows untouched', () => {
    const txs: Transaction[] = [
      makeTx({
        id: 't1',
        description: 'MONEYPAY/MğGROSONE ğSTANBUL TR',
        merchant: 'MGGROSONE GSTANBUL',
        category: 'other',
      }),
      makeTx({
        id: 't2',
        description: 'MARMARAY OTOMAT ğSTANBUL TR',
        merchant: 'MARMARAY OTOMAT GSTANBUL',
        category: 'other',
        categoryLocked: true,
      }),
      makeTx({
        id: 't3',
        description: 'Maaş',
        merchant: 'MAAS',
        kind: 'income',
        category: 'other',
      }),
    ]

    const plan = planReclassification(txs)
    expect(plan.patches).toHaveLength(1)
    expect(plan.resolvedOtherCount).toBe(1)
    expect(plan.repairedTextCount).toBe(1)

    const { transactions } = applyReclassification(txs)
    expect(transactions[0].description).toBe('MONEYPAY/MİGROSONE İSTANBUL TR')
    expect(transactions[0].merchant).toBe('MIGROSONE')
    expect(transactions[0].category).toBe('market')
    expect(transactions[1].category).toBe('other')
    expect(transactions[1].merchant).toBe('MARMARAY OTOMAT GSTANBUL')
    expect(transactions[2].category).toBe('other')
  })
})
