import { describe, expect, it } from 'vitest'
import { resolveBankTone, resolveMerchantBrand } from './merchantBrand'

describe('resolveMerchantBrand', () => {
  it('matches Turkish POS descriptions with payment processor prefixes', () => {
    expect(resolveMerchantBrand('IYIZICO *NETFLIX.COM ISTANBUL')?.id).toBe('netflix')
    expect(resolveMerchantBrand('PAYTR*SPOTIFY ABONELIK')?.id).toBe('spotify')
    expect(resolveMerchantBrand('MIGROS TICARET A.S. KADIKOY')?.id).toBe('migros')
    expect(resolveMerchantBrand('TRENDYOL GO YEMEK ISTANBUL')?.id).toBe('trendyolgo')
    expect(resolveMerchantBrand('TRENDYOL.COM E-TICARET')?.id).toBe('trendyol')
    expect(resolveMerchantBrand('APPLE.COM/BILL ITUNES')?.id).toBe('apple')
    expect(resolveMerchantBrand('GETİR BÜYÜK ATAŞEHİR')?.id).toBe('getir')
    expect(resolveMerchantBrand('ŞOK MARKETLER TİC A.Ş.')?.id).toBe('sok')
    expect(resolveMerchantBrand('BİM BİRLEŞİK MAĞAZALAR')?.id).toBe('bim')
    expect(resolveMerchantBrand('THY TÜRK HAVA YOLLARI')?.id).toBe('thy')
    expect(resolveMerchantBrand('TURKCELL İLETİŞİM FATURA')?.id).toBe('turkcell')
  })

  it('returns null for unknown local shops so category icons are used cleanly', () => {
    expect(resolveMerchantBrand('MAHALLENIN FIRINI')).toBeNull()
    expect(resolveMerchantBrand('AHMET BERBER SALONU')).toBeNull()
    expect(resolveMerchantBrand('')).toBeNull()
  })

  it('does not false-match short tokens inside unrelated Turkish words', () => {
    expect(resolveMerchantBrand('FLOATING CAFE')).toBeNull()
    expect(resolveMerchantBrand('DRAMA TİYATROSU')).toBeNull()
  })
})

describe('resolveBankTone', () => {
  it('resolves distinct color dots for supported Turkish banks without copying logos', () => {
    expect(resolveBankTone('Akbank', 'Axess')).toBe('#DC2626')
    expect(resolveBankTone('Garanti BBVA', 'Bonus')).toBe('#16A34A')
    expect(resolveBankTone('İş Bankası', 'Maximum')).toBe('#1D4ED8')
    expect(resolveBankTone('QNB', 'CardFinans')).toBe('#6D28D9')
    expect(resolveBankTone('Dünya Katılım')).toBe('#059669')
    expect(resolveBankTone('Manuel')).toBeNull()
  })
})
