import { afterEach, describe, expect, it } from 'vitest'
import {
  compileSafeRegex,
  EMPTY_LIVE_PARSER_RULES,
  parseLiveParserRules,
  setLiveParserRules,
} from './parserRules'
import { parseStatementText } from './pipeline'

afterEach(() => {
  setLiveParserRules(EMPTY_LIVE_PARSER_RULES)
})

describe('declarative live parser rules engine', () => {
  it('rejects unsafe ReDoS nested quantifier regexes safely', () => {
    expect(compileSafeRegex('(a+)+b')).toBeNull()
    expect(compileSafeRegex('(?<=foo)bar')).toBeNull()
    expect(compileSafeRegex('YAPI\\s+KREDI')).not.toBeNull()
  })

  it('enables a brand-new bank statement format via pure JSON rules with zero-delta reconciliation', () => {
    const rules = parseLiveParserRules({
      version: 1,
      updatedAt: '2027-01-02T00:00:00Z',
      templateAdapters: [
        {
          id: 'yapikredi',
          bank: 'Yapı Kredi',
          accountLabel: 'Yapı Kredi World',
          detectPatterns: ['\\bYAPI\\s+KREDI\\b'],
          numberFormat: 'tr',
          creditSign: 'trailing-plus',
          debtPattern: 'DONEM\\s+BORCU\\s*:?\\s*([\\d.,]+)',
          previousBalancePattern: 'ONCEKI\\s+DONEM\\s+BAKIYESI\\s*:?\\s*([\\d.,]+)',
          cutDatePattern: 'HESAP\\s+KESIM\\s+TARIHI\\s*:?\\s*(\\d{2}\\.\\d{2}\\.\\d{4})',
          dueDatePattern: 'SON\\s+ODEME\\s+TARIHI\\s*:?\\s*(\\d{2}\\.\\d{2}\\.\\d{4})',
        },
      ],
    })

    setLiveParserRules(rules)

    const sample = `
YAPI KREDİ WORLD KREDİ KARTI EKSTRESİ
Hesap Kesim Tarihi: 20.12.2026
Son Ödeme Tarihi: 30.12.2026
Önceki Dönem Bakiyesi: 1.000,00 TL
Dönem Borcu: 1.450,00 TL
İşlem Tarihi Dönem İçi İşlemler Tutar (TL)
05.12.2026 ÖDEMENİZ İÇİN TEŞEKKÜRLER 1.000,00+
10.12.2026 ÖRNEK MARKET İSTANBUL 1.200,00
15.12.2026 ÖRNEK KAFE İSTANBUL 250,00
    `.trim()

    const result = parseStatementText(sample, {
      rules: [],
      engine: 'pdf-text',
      fileName: 'yk-test.pdf',
    })

    expect(result.bank).toBe('Yapı Kredi')
    expect(result.accountLabel).toBe('Yapı Kredi World')
    expect(result.skipped).toBe(0)
    expect(result.reconciliation).toMatchObject({
      status: 'match',
      delta: 0,
      printedDebt: 145_000,
      parsedCharges: 145_000,
      payments: 100_000,
    })
  })
})
