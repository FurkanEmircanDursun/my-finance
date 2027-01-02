import { describe, expect, it } from 'vitest'
import { buildMaskedStatementStructure, maskStatementLine, MAX_STRUCTURE_BYTES } from './structureMask'

describe('on-device PII masker for failed statement structure reports', () => {
  it('strips personal names, emails, addresses, card numbers, merchant names, and exact lira amounts while keeping statement syntax', () => {
    const sample = `
AKBANK AXESS HESAP ÖZETİ
AHMET YILMAZ
ATALAY MAH. CUMHURİYET CAD. NO:14 D:5 ÇANKAYA ANKARA
ahmet.yilmaz99@example.com
Müşteri No 98765432
Kart Numarası 5209 32** **** 9876
Dönem Borcu 23,236.88 TL
Son Ödeme Tarihi 05/01/2027
Ekstre Dönemi 28/11/2026-26/12/2026
Önceki Dönem Hesap Özeti Bakiyesi 3,353.21
07/12/2026 İNTERNET ŞB-Ödemeniz için Teşekkürler ⟨3,353.21(-)⟩
11/12/2026 İstanbulkart Yükleme-Fatura Otomatik Ödeme Talimatınız ⟨50.00⟩
16/12/2026 Chip-Para ile Ödeme ⟨347.40(-)⟩ ⟦347.40(-)⟧
16/12/2026 ÖZEL KLİNİK ECZANESİ (212.96 TL +Vade Farkı) 3/1.taksit ⟨70.99⟩ 70.98x2
    `.trim()

    const structure = buildMaskedStatementStructure({
      rawText: sample,
      engine: 'pdf-ebcdic',
    })
    const json = JSON.stringify(structure)

    // Zero personal data or exact financial amounts may survive
    expect(json).not.toMatch(/AHMET|YILMAZ|ATALAY|CUMHUR|ANKARA|ahmet\.yilmaz|98765432|5209|9876|23,236\.88|3,353\.21|347\.40|212\.96|70\.99|70\.98|KLİNİK|ECZANESİ|İstanbulkart/i)

    // Structural & banking keywords + formatting shapes MUST survive for parser debugging
    expect(json).toContain('AKBANK')
    expect(json).toContain('AXESS')
    expect(json).toContain('Dönem Borcu')
    expect(json).toContain('##,###.##')
    expect(json).toContain('DD/MM/YYYY')
    expect(json).toContain('Otomatik Ödeme Talimatınız')
    expect(json).toContain('Chip-Para')
    expect(json).toContain('N/M.taksit')
    expect(json).toContain('⟨###.##(-)⟩')
    expect(json).toContain('⟦###.##(-)⟧')
    expect(structure.hasColumnTags).toEqual({ billed: true, reward: true })
    expect(new TextEncoder().encode(json).byteLength).toBeLessThanOrEqual(MAX_STRUCTURE_BYTES)
  })

  it('masks IBANs and mobile phone numbers', () => {
    const line = maskStatementLine('TR33 0006 1005 1978 6457 8413 26 +90 532 123 45 67')
    expect(line).not.toMatch(/0006|1978|532|123/)
    expect(line).toContain('<IBAN>')
    expect(line).toContain('<PHONE>')
  })
})
