import { describe, expect, it } from 'vitest'
import { akbankAdapter } from './akbank'
import { garantiAdapter } from './garanti'
import { isbankAdapter } from './isbank'
import { dunyaKatilimAdapter } from './dunyakatilim'
import { qnbAdapter } from './qnb'
import { halkbankAdapter } from './halkbank'
import { enparaAdapter } from './enpara'
import { vakifbankAdapter } from './vakifbank'
import { albarakaAdapter } from './albaraka'
import { tombankAdapter } from './tombank'
import { parseStatementText, statementImportProblem } from '../pipeline'
import { buildInstallmentPlans } from '../../analytics/commitments'
import { buildFeeLeakage } from '../../analytics/feeLeakage'
import { createEbcdicDecoder, decodeEbcdic } from '../../core/ebcdic'
import { toMinor } from '../../core/money'

const parse = (text: string, engine = 'pdf-text') =>
  parseStatementText(text, { rules: [], engine, fileName: 'synthetic.pdf' })

describe('Türkiye İş Bankası adapter', () => {
  const modern = [
    'KREDİ KARTI HESAP ÖZETİ',
    'Kart Numarası: 6000********1234',
    'TROY KLASİK DİJİTAL Hesap Özetiniz',
    'SN. DENİZ KAYA Hesap Kesim Tarihi: 23.11.2026',
    'Son Ödeme Tarihi: 03.12.2026',
    'Hesap Özeti Borcu: 1.500,00 TL',
    'Ödenmesi Gereken Asgari Tutar: 300,00 TL',
    'Bir Sonraki Hesap Kesim Tarihi: 23.12.2026',
    'Bir Sonraki Son Ödeme Tarihi: 04.01.2027',
    'Toplam MaxiPuan: 1,50 TL',
    'Alışveriş Nakit Çekme',
    'Aylık %3,25 %4,25',
    'İŞLEM TARİHİ AÇIKLAMA TUTAR TAKSİT BİLGİSİ MAXIPUAN',
    '******** BİR ÖNCEKİ HESAP ÖZETİ BAKİYENİZ *** 2.000,00',
    '24/10/2026 WWW.TRENDYOL.COM ISTANBUL TR ⟦-250,00⟧',
    '25/10/2026 WWW.TRENDYOL.COM ISTANBUL TR ⟨400,00⟩ 2/3 taksidi (1.200,00) ⟦0,40⟧',
    '01/11/2026 2122-111111 HESAPTAN AKTARIM 2122 İNTERAKTİF ⟨-2.000,00⟩',
    '05/11/2026 ORNEK MARKET ISTANBUL TR ⟨1.100,00⟩ ⟦1,10⟧',
    'Müşteri Limiti: 50.000,00 TL',
    'Kullanılabilir Müşteri Limiti: 48.500,00 TL Nakit Çekme Limiti: 10.000,00 TL',
    'www.isbank.com.tr',
  ].join('\n')

  it('reconciles exact TL debt while keeping MaxiPuan-only redemptions out of TL spend', () => {
    const res = parse(modern)
    expect(res.bank).toBe('Türkiye İş Bankası')
    expect(res.accountLabel).toBe('İş Bankası Troy Klasik Dijital')
    expect(res.cardholderName).toBe('Deniz Kaya')
    expect(res.reportedCardLast4).toBe('1234')
    expect(res.reconciliation).toMatchObject({ status: 'match', delta: 0 })
    expect(statementImportProblem(res, true)).toBeNull()

    expect(res.transactions).toHaveLength(3)
    expect(res.transactions[0]).toMatchObject({
      merchant: 'TRENDYOL',
      amount: toMinor(400),
      kind: 'expense',
      installment: { current: 2, total: 3, principal: toMinor(1200) },
      reward: toMinor(0.4),
    })
    expect(res.transactions[1]).toMatchObject({ kind: 'payment', amount: toMinor(2000) })
    expect(res.ignored).toHaveLength(1)
    expect(res.ignored[0]).toMatchObject({ reason: 'reward-spent', amount: toMinor(250) })
    expect(res.summary).toMatchObject({
      totalDebt: toMinor(1500),
      previousBalance: toMinor(2000),
      minPayment: toMinor(300),
      creditLimit: toMinor(50000),
      availableLimit: toMinor(48500),
      cashAdvanceLimit: toMinor(10000),
      interestMonthly: 3.25,
      loyalty: { programme: 'MaxiPuan', balance: toMinor(1.5) },
    })
  })

  it('handles glued date+description rows and zero closing balance on older Genç layouts', () => {
    const genc = [
      'KREDİ KARTI HESAP ÖZETİ',
      'Kart Numarası: 4000********9999',
      'ÖĞRENCİ MAXIMUM GENÇ VİSA Hesap Özetiniz',
      'SN. CAN DEMİR Hesap Kesim Tarihi: 15.12.2021',
      'Son Ödeme Tarihi: 27.12.2021',
      'Hesap Özeti Borcu: 0,00 TL',
      'Ödenmesi Gereken Asgari Tutar: 0,00 TL',
      'İŞLEM TARİHİ AÇIKLAMA TUTAR TAKSİT BİLGİSİ MAXIPUAN',
      '******** BİR ÖNCEKİ HESAP ÖZETİ BAKİYENİZ *** 200,00',
      '16/11/20211400-1111449 HESAPTAN AKTARIM 1400 İNTERAKTİF ⟨-200,00⟩',
      '22/11/2021BIM A.S. ORNEK SUBE TR ⟨120,50⟩ ⟦0,05⟧',
      '28/11/20211400-1111449 HESAPTAN AKTARIM 1400 İNTERAKTİF ⟨-120,50⟩',
      'Alışveriş Faiz Oranı: %1,8',
      'www.maximumgenc.com.tr',
    ].join('\n')

    const res = parse(genc)
    expect(res.accountLabel).toBe('İş Bankası Öğrenci Maximum Genç Visa')
    expect(res.reconciliation).toMatchObject({ status: 'match', delta: 0, parsedCharges: toMinor(120.5) })
    expect(res.summary.interestMonthly).toBe(1.8)
    expect(res.transactions.filter((t) => t.kind === 'payment')).toHaveLength(2)
    expect(isbankAdapter.detect(genc)).toBeGreaterThan(0.5)
  })
})

describe('Dünya Katılım Paraf adapter', () => {
  const secondMonth = [
    'Dünya Katılım Paraf Kredi Kartı',
    'Hesap Kesim Tarihi : 24.11.2026 Sayın SELİN YILMAZ',
    'Son Ödeme Tarihi : 04.12.2026',
    'Dönem Borcu : 500,00 TL',
    'Asgâri Ödeme Tutarı : 500,00 TL',
    'Bir Sonraki Hesap Kesim Tarihi : 24.12.2026',
    'Bir Sonraki Son Ödeme Tarihi : 04.01.2027',
    'Kart Limiti : 100.000,00 TL',
    'Kart Numarası : 900000******4321',
    'Akdi Kâr Payı Oranı : %0.00 dunyakatilim.com.tr/kampanyalar',
    'Devir Bakiyesi : 0,00 TL',
    'Toplam ParafPara : 0,00 TL',
    'İşlem Tarihi Açıklama Tutar (TL) ParafPara',
    '13/10/2026 A101 MARKET İSTANBUL TR 2/6 Taksit ⟨500,00⟩ ⟦0.00⟧',
    '25/10/2026 Ödeme için teşekkür ederiz ⟨+500,00⟩ ⟦0.00⟧',
    'TOPLAM 500,00 ⟦0.00⟧',
  ].join('\n')

  it('reconstructs gross previous balance from unpaid Devir Bakiyesi + payments and sets billedOn on carried instalments', () => {
    const res = parse(secondMonth)
    expect(res.bank).toBe('Dünya Katılım')
    expect(res.accountLabel).toBe('Dünya Katılım Paraf')
    expect(res.cardholderName).toBe('Selin Yılmaz')
    expect(res.reportedCardLast4).toBe('4321')
    expect(res.reconciliation).toMatchObject({
      status: 'match',
      delta: 0,
      previousBalance: toMinor(500),
      payments: toMinor(500),
      parsedCharges: toMinor(500),
      printedDebt: toMinor(500),
    })
    expect(statementImportProblem(res, true)).toBeNull()
    expect(res.periodStart).toBe('2026-10-25')
    expect(res.periodEnd).toBe('2026-11-24')
    expect(res.transactions[0]).toMatchObject({
      date: '2026-10-13',
      billedOn: '2026-11-24',
      installment: { current: 2, total: 6 },
      category: 'market',
    })
    expect(res.transactions[1]).toMatchObject({ kind: 'payment', amount: toMinor(500) })
    expect(dunyaKatilimAdapter.detect(secondMonth)).toBeGreaterThan(0.5)
  })
})

describe('QNB adapter', () => {
  const qnb = [
    'QNB Trendyol',
    'Kredi Kartı Numarası : 5100 00** **** 5678 Son Ödeme Tarihi: 23 Kasım 2026, Pazartesi',
    'Hesap Kesim Tarihi : 12/11/2026',
    'Dönem Borcu : 1,210.00 TL',
    'Asgari Ödeme Tutarı : 484.00 TL',
    'Asgari Ödeme Oranı : TL %40.00 Sn. CAN ÖZTÜRK',
    'Kredi Kartı Limiti : 150,000.00 TL',
    'Nakit Avans Limiti : 25,000.00 TL',
    'Kullanılabilir Limit : 140,000.00 TL',
    'Kazanılan ParaPuan : 0',
    'Kullanılan ParaPuan : 0',
    'Toplam ParaPuan/TL Karşılığı : 0 / 0.00',
    'İşlem Tarihi İşlem Açıklaması Tutar Taksit ParaPuan',
    'Önceki Dönem Bakiyeniz 1,000.00',
    'ASIL KART: 5100 00** **** 5678 - CAN ÖZTÜRK',
    '21/10/2026 Ödeme - Tesekkür Ederiz - ⟨-1,000.00⟩',
    '16/10/2026 STEAMGAMES.COM 4259522 (USD 5.00) ⟨255.00⟩',
    '24/10/2026 ORNEK CORBA EVI 405.00 alşv ind ⟨-45.00⟩',
    '24/10/2026 ORNEK CORBA EVI ⟨450.00⟩',
    '26/02/2026 TRENDYOL PEŞİN ⟨550.00⟩ 9/12',
    'Hesap Özetiniz',
    'Önceki Dönem Harcamalar ve Ücretler Faiz Vergi ve Fon Ödemeler ve Dönem Borcu',
    '1,000.00 1,255.00 0.00 0.00 0.00 -1,045.00 1,210.00 TL',
    '* Bir sonraki hesap kesim tarihiniz 12/12/2026, bir sonraki son ödeme tarihiniz 22/12/2026',
    'Aylık TL %3.25',
    'www.qnbcard.com.tr',
  ].join('\n')

  it('reconciles 7-column Hesap Özetiniz bar with paymentLikeRefunds, USD foreign note, and weekday due date', () => {
    const res = parse(qnb)
    expect(res.bank).toBe('QNB')
    expect(res.accountLabel).toBe('QNB Trendyol')
    expect(res.cardholderName).toBe('Can Öztürk')
    expect(res.reportedCardLast4).toBe('5678')
    expect(res.dueDate).toBe('2026-11-23')
    expect(res.reconciliation).toMatchObject({ status: 'match', delta: 0, parsedCharges: toMinor(1210) })
    expect(res.printedTotalsMismatch).toBeUndefined()
    expect(statementImportProblem(res, true)).toBeNull()

    const steam = res.transactions.find((t) => t.merchant === 'STEAMGAMES')!
    expect(steam).toMatchObject({
      category: 'subscription',
      foreign: { amount: 500, currency: 'USD' },
    })
    const inst = res.transactions.find((t) => t.installment)!
    expect(inst).toMatchObject({
      date: '2026-02-26',
      billedOn: '2026-11-12',
      installment: { current: 9, total: 12 },
    })
    expect(qnbAdapter.detect(qnb)).toBeGreaterThan(0.5)
  })
})

describe('Garanti & Akbank real-layout regressions', () => {
  it('parses Garanti AxN=P M.Taksit format and undated interest/tax rows', () => {
    const text = [
      'Bonus Classic Troy Bilgileriniz Son Ödeme Tarihi: 03 Aralık 2026',
      'Müşteri Numarası 12345678 Sayın MERT ARSLAN',
      'Kart Numarası 9000 00** **** 1111',
      'Hesap Kesim Tarihi 23 Kasım 2026',
      'Son Ödeme Tarihi 03 Aralık 2026',
      'Dönem Borcunuz 1.346,57 TL',
      'İşlem Tarihi Dönem İçi İşlemler Kalan Borç / Taksit Bonus (TL) Tutar (TL)',
      'ÖNCEKİ DÖNEMDEN DEVİR EDİLEN TUTAR 2.000,00',
      'DÖNEM FAİZİ 72,82',
      'GEÇ ÖDEME FAİZİ 1,47',
      'KKDF + BSMV 22,28',
      '04 Kasım 2026 ÖDEMENİZ İÇİN TEŞEKKÜR EDERİZ ⟨2.000,00+⟩',
      '22 Kasım 2026 DESA-ORNEK 1.250,00x2=2.500,00 1.Taksit ⟨1.250,00⟩',
      'Toplam 1.346,57',
    ].join('\n')

    const res = parse(text)
    expect(res.accountLabel).toBe('Garanti Bonus Classic Troy')
    expect(res.reconciliation).toMatchObject({ status: 'match', delta: 0 })
    expect(res.transactions.filter((t) => t.category === 'fees')).toHaveLength(3)
    const desa = res.transactions.find((t) => t.merchant === 'DESA ORNEK')!
    expect(desa).toMatchObject({
      category: 'clothing',
      installment: { current: 1, total: 2, principal: toMinor(2500) },
    })
    expect(garantiAdapter.detect(text)).toBeGreaterThanOrEqual(0.25)
  })

  it('infers zero previousBalance on an Akbank first statement and handles EBCDIC 0xaf/0xb0 shift', () => {
    const firstStatement = [
      'Axess Platinum Hesap Özeti',
      'Kart Numarası 4000 00** **** 2222',
      'Dönem Borcu 1,250.00 TL',
      'Son Ödeme Tarihi 09/11/2026',
      'Ekstre Dönemi 07/10/2026-30/10/2026',
      'Hesap Kesim Tarihi 30/10/2026',
      'Hesap Özeti Detayları',
      'İşlem Tarihi Dönem İçi İşlemler Borç Tutarı (TL)',
      '**** **** **** 2222 MERT ARSLAN Harcamaları',
      '27/10/2026 ŞOK-5665 İSTANBUL 500.00',
      '29/10/2026 CARREFOURSA İSTANBUL 750.00',
      'Genel Toplam 1,250.00',
    ].join('\n')

    const res = parse(firstStatement)
    expect(res.reconciliation).toMatchObject({ status: 'match', delta: 0, previousBalance: 0 })
    expect(statementImportProblem(res, true)).toBeNull()
    expect(akbankAdapter.detect(firstStatement)).toBeGreaterThanOrEqual(0.4)

    // Shifted Akbank subset font where 0xaf='ı' and 0xb0='Ş' ("Borç Tutar\xaf", "\xb0OK-5665").
    const inverse = new Map<string, string>()
    for (let code = 0; code < 256; code++) {
      const ch = String.fromCharCode(code)
      const decoded = decodeEbcdic(ch)
      if (decoded.length === 1 && !inverse.has(decoded)) inverse.set(decoded, ch)
    }
    const enc = (s: string) => [...s].map((c) => (c === 'ı' ? '\xaf' : c === 'Ş' ? '\xb0' : inverse.get(c) ?? c)).join('')
    const shiftedSample = enc('Borç Tutarı (TL)\nŞOK-5665 Kampanyası')
    const decode = createEbcdicDecoder(shiftedSample)
    expect(decode(enc('ŞOK-5665 Kampanyası'))).toBe('ŞOK-5665 Kampanyası')
  })
})

describe('Halkbank Paraf adapter', () => {
  const halkbank = [
    'Müşteri Bilgileriniz',
    'Sayın BURAK ŞAHİN',
    'Kart Numarası : 4900-00##- 34000 İSTANBUL SUBE KODU: 0100',
    '####-7788',
    'Hesap Kesim Tarihi : 10/09/2026',
    'Son Ödeme Tarihi : 21/09/2026',
    'Hesap Bakiyesi : 1,299.33 TL',
    'Asgari Ödeme Tutarı : 519.73 TL',
    'Toplam Kredi Limiti : 100,000.00 TL',
    'Nakit Avans Limiti : 20,000.00 TL',
    'Kullanılabilir Limit : 98,700.67 TL',
    'ParafPara Bilgileriniz',
    'Bir Önceki Dönem : 1,000.00 TL Devreden : 10.00',
    'Ekstre Borcu ParafPara',
    'Dönem İçi Borç Tutarı : 1,349.33 TL Kazanılan : 100.50',
    'Toplam Faiz, Ücret, ParafPara',
    'Vergiler : 100.00 TL Özel Kazanımlar : 0.00',
    'Dönemsel Alacak : 1,150.00 TL Harcama : 5.00',
    'Kayıtları Düzeltme : 0.00',
    'Hesap Bakiyesi : 1,299.33 TL Toplam ParafPara : 105.50',
    'Türkiye Halk Bankası A.Ş. www.paraf.com.tr',
    'Alışveriş Faiz Oranı % 3.75 % 45.00',
    'İşlem Tarihi Açıklama TUTAR(TL) KALAN BORÇ(TL) / TAKSİT ParafPara',
    'KART NO :4900-00##-',
    '####-7788/ BURAK SAHIN',
    '15/08/2026 Hesaptan Ödeme - Teşekkür Ederiz - + 1,000.00 ⟦0.00⟧',
    '20/08/2026 E/TRENDYOL Puan Kullanım ⟨0.00⟩ ⟦-5.00⟧',
    '21/08/2026 Seyahat Kamp. ParafPara ⟨0.00⟩ ⟦100.00⟧',
    '22/08/2026 O BİLET İSTANBUL ⟨1,000.00⟩ ⟦0.50⟧',
    '23/08/2026 PARAF’TAN HAFTA SONU RESTORAN + 150.00 ⟦0.00⟧',
    'İNDİRİMİ',
    '10/09/2026 E/ATASUN İSTANBUL ⟨349.33⟩ 698.67/3- ⟦0.00⟧',
    '01.Taksit',
    '10/09/2026 Kredi faizi ⟨80.00⟩ ⟦0.00⟧',
    '10/09/2026 KKDF ⟨10.00⟩ ⟦0.00⟧',
    '10/09/2026 BSMV (Faiz) ⟨10.00⟩ ⟦0.00⟧',
    'Bir Sonraki',
    'Hesap : 10/10/2026 - 1,299.33 698.67 100.50',
    'Kesim Cumartesi',
    'Bir Sonraki 20/10/2026 -',
    'Son Ödeme :',
  ].join('\n')

  it('reconciles Anglo totals, multi-line instalments, space-signed credits, wrapped # card suffix, and ParafPara', () => {
    const res = parse(halkbank)
    expect(res.bank).toBe('Halkbank')
    expect(res.accountLabel).toBe('Halkbank Paraf')
    expect(res.cardholderName).toBe('Burak Şahin')
    expect(res.reportedCardLast4).toBe('7788')
    expect(res.periodEnd).toBe('2026-09-10')
    expect(res.dueDate).toBe('2026-09-21')
    expect(res.reconciliation).toMatchObject({ status: 'match', delta: 0 })
    expect(res.printedTotalsMismatch).toBeUndefined()
    expect(statementImportProblem(res, true)).toBeNull()

    expect(res.summary).toMatchObject({
      totalDebt: toMinor(1299.33),
      previousBalance: toMinor(1000),
      minPayment: toMinor(519.73),
      creditLimit: toMinor(100000),
      availableLimit: toMinor(98700.67),
      cashAdvanceLimit: toMinor(20000),
      interestMonthly: 3.75,
      nextCutDate: '2026-10-10',
      nextDueDate: '2026-10-20',
      loyalty: {
        programme: 'ParafPara',
        earned: toMinor(100.5),
        spent: toMinor(5),
        balance: toMinor(105.5),
      },
    })

    const atasun = res.transactions.find((t) => t.merchant === 'ATASUN')!
    expect(atasun).toMatchObject({
      category: 'health',
      installment: { current: 1, total: 3 },
      amount: toMinor(349.33),
    })
    const discount = res.transactions.find((t) => t.kind === 'refund')!
    expect(discount.description).toContain('İNDİRİMİ')
    expect(discount.category).toBe('rewards')
    expect(res.ignored).toHaveLength(2)
    expect(res.ignored.map((i) => i.reason).sort()).toEqual(['reward-earned', 'reward-spent'])
    expect(halkbankAdapter.detect(halkbank)).toBeGreaterThan(0.5)

    // Final-instalment ±1 kuruş rounding merges into one plan rather than duplicating.
    const step3 = { ...atasun, id: 'step-3', billedOn: '2026-11-10', amount: toMinor(349.34), installment: { current: 3, total: 3 } }
    const plans = buildInstallmentPlans([atasun, step3], '2026-11')
    expect(plans).toHaveLength(1)
    expect(plans[0]).toMatchObject({ paidCount: 3, totalCount: 3, remainingCount: 0 })
  })
})

describe('Türkiye İş Bankası collapsed-space & masked min-payment regressions', () => {
  it('parses asterisk-prefixed min payment, dot-decimal prior balance, and collapsed annual fee/BSMV rows', () => {
    const collapsed = [
      'isbank.com.tr/0 850 724 0 724 Hesap Özetiniz ile ilgili açıklamalar maximum.com.tr',
      'SN. AYŞE YILDIZ',
      'Kart Numarası: 6501********2051',
      'TROY KLASİK Hesap Özetiniz',
      'Hesap Kesim Tarihi: 05.11.2026',
      'Son Ödeme Tarihi: 16.11.2026',
      'Hesap Özeti Borcu: 1.169,70 TL',
      'Ödenmesi Gereken Asgari Tutar: *.467,88 TL',
      'Bir Sonraki Hesap Kesim Tarihi: 05.12.2026',
      'Bir Sonraki Son Ödeme Tarihi: 15.12.2026',
      'Toplam MaxiPuan: 4,15 TL',
      'Alışveriş Faiz Oranı',
      'Aylık %3,25 %4,25 %3,55 %4,55',
      'İŞLEM TARİHİ AÇIKLAMA TUTAR TAKSİT BİLGİSİ MAXIPUAN',
      '******** BİRÖNCEKİHESAPÖZETİBAKİYENİZ*** 0.00',
      '05/11/2026 KREDİKARTIYILLIKÜCRETİ 1.114,00',
      "05/11/2026 KREDİKARTIYILLIKÜCRETİBSMV'Sİ 55,70",
      'TOPLAM 1.169,70 TL 0,00 TL',
      'KREDİ KARTI HESAP ÖZETİ',
    ].join('\n')

    const res = parse(collapsed)
    expect(res.bank).toBe('Türkiye İş Bankası')
    expect(res.reconciliation).toMatchObject({ status: 'match', delta: 0, previousBalance: 0 })
    expect(res.summary.minPayment).toBe(toMinor(467.88))
    expect(statementImportProblem(res, true)).toBeNull()
    expect(res.transactions).toHaveLength(2)
    expect(res.transactions.every((tx) => tx.category === 'fees')).toBe(true)

    const leakage = buildFeeLeakage(res.transactions)
    expect(leakage.total).toBe(toMinor(1169.7))
    expect(leakage.buckets.map((b) => b.kind).sort()).toEqual(['card-membership', 'tax-surcharge'])
  })
})

describe('Enpara Bank adapter', () => {
  const negativeBalance = [
    'Ekstre tarihi 01/12/2026',
    'Ekstre borcu -38,60 TL',
    'Minimum ödeme tutarı 0,00 TL',
    'Son ödeme tarihi 11/12/2026',
    'Ad soyad Zeynep Arslan',
    'Kart numarası 5269 11** **** 0933',
    'Kart limiti 2.000,00 TL',
    'Kullanılabilir kart limiti 2.038,60 TL',
    'Bir önceki ekstre borcu - Ödemeler + Harcamalar ve yansıyan taksitler + Nakit avans / Artı bakiye transferi + Faiz, vergiler, ücretler ve diğer = Ekstre borcu',
    '25.248,83 TL 32.693,55 TL 4.208,22 TL 3.197,90 TL 0,00 TL -38,60 TL',
    'İşlem tarihi Açıklama Taksit Tutar',
    'Bir önceki ekstre bakiyeniz 25.248,83 TL',
    '07/11/2026 Ödeme - Enpara.com Cep Şubesi - 25.248,83 TL',
    '23/10/2026 COINFLOW*MERCHANT- kapanan kart (83,95 USD) - 4.246,82 TL',
    '16/11/2026 PAYTR ODEME /SHOP- kapanan kart - 1.999,90 TL',
    '18/11/2026 IYZICO/STORE.COM- kapanan kart - 1.198,00 TL',
    '29/11/2026 Vadesiz TL hesaba artı bakiye transferi 3.197,90 TL',
    '29/11/2026 IYZICO/amazon.com.tr ISTANBUL TR 332,80 TL',
    '29/11/2026 TRENDYOL.COM ISTANBUL TR 1.243,49 TL',
    '29/11/2026 Trendyol Milla ISTANBUL TR 1.075,97 TL',
    '30/11/2026 Trendyol Milla ISTANBUL TR 1.555,96 TL',
    "Bir sonraki ekstrenizin tarihi 01/01/2027, son ödeme tarihi ise 11/01/2027'dır.",
    'Alışveriş faiz oranı',
    'Aylık %3,08 %4,08 %4,08 %3,38 %4,38',
    'Enpara Bank A.Ş. Kredi Kartı Ekstresi',
  ].join('\n')

  const virtualCardAndInstallments = [
    'Ekstre tarihi 01/12/2026',
    'Ekstre borcu 5.780,33 TL',
    'Minimum ödeme tutarı 1.735,00 TL',
    'Son ödeme tarihi 11/12/2026',
    'Ad soyad Elif Kaya',
    'Kart numarası 5269 11** **** 6286',
    'Kart limiti 180.000,00 TL',
    'Kullanılabilir kart limiti 174.030,67 TL',
    'Bir önceki ekstre borcu - Ödemeler + Harcamalar ve yansıyan taksitler + Nakit avans / Artı bakiye transferi + Faiz, vergiler, ücretler ve diğer = Ekstre borcu',
    '4.981,83 TL 4.981,83 TL 5.780,33 TL 0,00 TL 0,00 TL 5.780,33 TL',
    'İşlem tarihi Açıklama Taksit Tutar',
    'Bir önceki ekstre bakiyeniz 4.981,83 TL',
    '11/11/2026 Ödeme - Enpara.com Cep Şubesi - 4.981,83 TL',
    '12/11/2026 0005369431 - TURKNET - ODEME 99,90 TL',
    '16/11/2026 71570982 - ISKI - ODEME 267,00 TL',
    '16/11/2026 500106462290 - IGDAS - ISTANBUL GAZ DAG 1.673,00 TL',
    '30/11/2026 4365896422 - CK BOGAZICI ELEKTRIK - ODE 270,00 TL',
    '30/11/2026 5455143454 - VODAFONE - ODEME 707,00 TL',
    '5269 11** **** 5489 numaralı sanal kredi kartınızla yapılan işlemler',
    '01/11/2026 APPLE.COM/BILL 189,00 TL',
    '04/11/2026 GAZILER V.D. SAMSUN TR 797,83 TL',
    '04/09/2026 TRENDYOL.COM ISTANBUL TR (2.236,10 TL) 3/3 745,35 TL',
    '05/09/2026 TRENDYOL.COM ISTANBUL (iade) 3/3 - 805,30 TL',
    '04/09/2026 TRENDYOL.COM ISTANBUL TR (2.416,00 TL) 3/3 805,30 TL',
    '06/11/2026 TRENDYOL PLUS ISTANBUL TR 75,00 TL',
    '09/11/2026 APPLE.COM/BILL 159,00 TL',
    '21/11/2026 IYZICO/sakasu.com.tr ISTANBUL TR 180,00 TL',
    '24/09/2026 TRENDYOL.COM ISTANBUL TR (1.851,86 TL) 3/3 617,25 TL',
    "Bir sonraki ekstrenizin tarihi 01/01/2027, son ödeme tarihi ise 11/01/2027'dır.",
    'Enpara Bank A.Ş. Kredi Kartı Ekstresi',
  ].join('\n')

  it('reconciles negative credit-balance statements, closed-card USD refunds, and surplus transfers', () => {
    const res = parse(negativeBalance)
    expect(res.bank).toBe('Enpara')
    expect(res.cardholderName).toBe('Zeynep Arslan')
    expect(res.reportedCardLast4).toBe('0933')
    expect(res.periodEnd).toBe('2026-12-01')
    expect(res.dueDate).toBe('2026-12-11')
    expect(res.reconciliation).toMatchObject({ status: 'match', delta: 0, printedDebt: toMinor(-38.6) })
    expect(res.printedTotalsMismatch).toBeUndefined()
    expect(statementImportProblem(res, true)).toBeNull()

    expect(res.summary).toMatchObject({
      totalDebt: toMinor(-38.6),
      previousBalance: toMinor(25248.83),
      minPayment: 0,
      creditLimit: toMinor(2000),
      availableLimit: toMinor(2038.6),
      interestMonthly: 3.08,
      nextCutDate: '2027-01-01',
      nextDueDate: '2027-01-11',
    })

    const usdRefund = res.transactions.find((t) => t.foreign)!
    expect(usdRefund).toMatchObject({ kind: 'refund', foreign: { amount: 8395, currency: 'USD' } })
    const surplusTransfer = res.transactions.find((t) => t.amount === toMinor(3197.9))!
    expect(surplusTransfer).toMatchObject({ kind: 'expense', category: 'cash' })
    const milla = res.transactions.find((t) => t.description.includes('Trendyol Milla'))!
    expect(milla.category).toBe('clothing')
    expect(enparaAdapter.detect(negativeBalance)).toBeGreaterThan(0.5)
  })

  it('reconciles virtual card sub-sections, utility bills, tax offices, and principal-bearing instalments', () => {
    const res = parse(virtualCardAndInstallments)
    expect(res.bank).toBe('Enpara')
    expect(res.cardholderName).toBe('Elif Kaya')
    expect(res.reportedCardLast4).toBe('6286')
    expect(res.reconciliation).toMatchObject({ status: 'match', delta: 0, printedDebt: toMinor(5780.33) })
    expect(res.printedTotalsMismatch).toBeUndefined()
    expect(statementImportProblem(res, true)).toBeNull()
    expect(res.transactions).toHaveLength(15)

    const inst = res.transactions.find((t) => t.amount === toMinor(745.35))!
    expect(inst).toMatchObject({
      installment: { current: 3, total: 3, principal: toMinor(2236.1) },
      billedOn: '2026-12-01',
    })
    const instRefund = res.transactions.find((t) => t.kind === 'refund')!
    expect(instRefund).toMatchObject({ amount: toMinor(805.3), installment: { current: 3, total: 3 } })
    const taxRow = res.transactions.find((t) => t.description.includes('GAZILER'))!
    expect(taxRow.category).toBe('tax')
    const utilityCount = res.transactions.filter((t) => t.category === 'bills').length
    expect(utilityCount).toBe(5)
  })
})

describe('VakıfBank World adapter', () => {
  const vakif = [
    'Kredi Kartı Hesap Özeti (TL)',
    'VakıfBank WORLD',
    'HESAP BİLGİLERİNİZ',
    'Dönem Borcunuz : 7.069,50 TL',
    'Asgari Ödeme Tutarı : 1.414,00 TL',
    'Son Ödeme Tarihi : 07.12.2026',
    'VB Müşteri No : 445000000000',
    'Kart No : 5400********8134',
    'Limitiniz : 25.000,00 TL',
    'Hesap Kesim Tarihi : 27.11.2026',
    'Bir Sonraki Hesap Kesim Tarihi : 25.12.2026',
    'Bir Sonraki Son Ödeme Tarihi : 04.01.2027',
    'Sayın AHMET YILMAZ',
    'İŞLEM TARİHİ AÇIKLAMA TUTAR (TL) KALAN TAKSİT WORLDPUAN (TL)',
    '25.10.2026 ÖNCEKİ DÖNEM HESAP ÖZETİ BAKİYENİZ 7.270,90',
    '04.10.2026 MINAR MOBILYA 2. Taksit 1.069,50 3x1.069,50',
    '30.10.2026 ÖDEMENİZ İÇİN TEŞEKKÜRLER +7.270,90',
    '01.11.2026 GÜZ KİTAPÇILIK 2. Taksit 6.000,00 1x6.000,00',
    'HESAP ÖZETİ',
    'Önceki Hesap Bakiyesi 7.270,90',
    'Dönem Içi Islemler 7.069,50',
    'Toplam Faiz ve Ücretler 0,00',
    'Ödemeler +7.270,90',
    'Dönem Borcunuz 7.069,50',
    'ÖDÜL BİLGİLERİNİZ',
    'Devreden Bu Dönem Kazanılan Bu Dönem Kullanılan Worldpuan(TL)',
    '1,82 0,00 0,00 1,82',
    'Akdi Faiz Oranı %3,25 / %39,00 %2,99 / %35,88',
    'Türkiye Vakıflar Bankası T.A.O. www.vakifkart.com.tr',
  ].join('\n')

  it('skips dated prior-balance rows, computes total instalments from remaining NxAmount, and reconciles to 0 delta', () => {
    const res = parse(vakif)
    expect(res.bank).toBe('VakıfBank')
    expect(res.accountLabel).toBe('VakıfBank World')
    expect(res.cardholderName).toBe('Ahmet Yılmaz')
    expect(res.reportedCardLast4).toBe('8134')
    expect(res.periodEnd).toBe('2026-11-27')
    expect(res.dueDate).toBe('2026-12-07')
    expect(res.reconciliation).toMatchObject({ status: 'match', delta: 0, printedDebt: toMinor(7069.5) })
    expect(res.printedTotalsMismatch).toBeUndefined()
    expect(statementImportProblem(res, true)).toBeNull()

    expect(res.transactions).toHaveLength(3)
    expect(res.transactions[0]).toMatchObject({
      amount: toMinor(1069.5),
      installment: { current: 2, total: 5 },
      category: 'home',
      billedOn: '2026-11-27',
    })
    expect(res.transactions[1]).toMatchObject({ kind: 'payment', amount: toMinor(7270.9) })
    expect(res.transactions[2]).toMatchObject({
      amount: toMinor(6000),
      installment: { current: 2, total: 3 },
      category: 'education',
    })
    expect(res.summary).toMatchObject({
      totalDebt: toMinor(7069.5),
      previousBalance: toMinor(7270.9),
      minPayment: toMinor(1414),
      creditLimit: toMinor(25000),
      interestMonthly: 3.25,
      nextCutDate: '2026-12-25',
      nextDueDate: '2027-01-04',
      loyalty: { programme: 'Worldpuan', earned: 0, spent: 0, balance: toMinor(1.82) },
    })
    expect(vakifbankAdapter.detect(vakif)).toBeGreaterThan(0.5)
  })
})

describe('Albaraka Türk World adapter', () => {
  const albaraka = [
    'Albaraka WORLD',
    'Kredi Kartı Ekstreniz',
    'AHMET YILMAZ',
    'Müşteri Numarası :10000000',
    'Kart Numarası :5342********0449',
    'Müşteri Limiti (TL) :100.000,00',
    'Kart Limiti (TL) :100.000,00',
    'Hesap Kesim Tarihi :25 Kasım 2026',
    'Son Ödeme Tarihi :07 Aralık 2026',
    'Dönem Borcu (TL) :9.539,00',
    'Asgari Ödeme Tutarı (TL) :9.539,00',
    'Gecikme Cezası Oranı :3,55',
    'Kullanılabilir WorldPuan (TL) :15,48',
    'Bir Sonraki Hesap Kesim Tarihi :25 Aralık 2026',
    'Bir Sonraki Son Ödeme Tarihi :04 Ocak 2027',
    'İşlem Tarihi Açıklama Tutar(TL) Kalan Taksit/Tutar Worldpuan',
    'Devir Bakiyesi 19.104,25',
    '30 Ekim 2026 ÖDEME İÇİN TEŞEKKÜR EDERİZ +19.104,25',
    '10 Kasım 2026 ASIL GURME GIDA ISTANBUL TR 80,00',
    '11 Kasım 2026 N KOLAY 2/DIRK ROSSM ISTANBUL TR 319,00',
    '23 Kasım 2026 SARDUNYA ISTANBUL TR 390,00',
    '24 Kasım 2026 PAYTR. /EMINEVIM ISTANBUL TU',
    "52500,00 TL'LİK İŞLEMİN 6/6 TAKSİTİ",
    '8.750,00 0/0,00',
    'HARCAMA TOPLAMI 9.539,00 0',
    'Devreden Bakiye Dönem Hareketleri Ödemeler Dönem Borcunuz',
    '19.104,25 + 9.539,00 - 19104,25 = 9.539,00',
    'Worldpuan Bilgileriniz',
    '3.096(15,48) + 0(0,00) - 0(0,00) = 3.096(15,48)',
    'Albaraka Türk Katılım Bankası A.Ş. www.albaraka.com.tr',
  ].join('\n')

  it('reconciles Turkish long dates, multi-line instalment sub-rows, and Worldpuan equations', () => {
    const res = parse(albaraka)
    expect(res.bank).toBe('Albaraka Türk')
    expect(res.accountLabel).toBe('Albaraka World')
    expect(res.cardholderName).toBe('Ahmet Yılmaz')
    expect(res.reportedCardLast4).toBe('0449')
    expect(res.periodEnd).toBe('2026-11-25')
    expect(res.dueDate).toBe('2026-12-07')
    expect(res.reconciliation).toMatchObject({ status: 'match', delta: 0, printedDebt: toMinor(9539) })
    expect(res.printedTotalsMismatch).toBeUndefined()
    expect(statementImportProblem(res, true)).toBeNull()

    expect(res.transactions).toHaveLength(5)
    expect(res.transactions[0]).toMatchObject({ kind: 'payment', amount: toMinor(19104.25), date: '2026-10-30' })
    expect(res.transactions[2].category).toBe('clothing')
    const inst = res.transactions[4]
    expect(inst).toMatchObject({
      date: '2026-11-24',
      amount: toMinor(8750),
      installment: { current: 6, total: 6, principal: toMinor(52500) },
    })
    expect(res.summary).toMatchObject({
      totalDebt: toMinor(9539),
      previousBalance: toMinor(19104.25),
      minPayment: toMinor(9539),
      creditLimit: toMinor(100000),
      interestMonthly: 3.55,
      nextCutDate: '2026-12-25',
      nextDueDate: '2027-01-04',
      loyalty: { programme: 'Worldpuan', earned: 0, spent: 0, balance: toMinor(15.48) },
    })
    expect(albarakaAdapter.detect(albaraka)).toBeGreaterThan(0.5)
  })
})

describe('TOM Bank / Hadi Black adapter', () => {
  const tom = [
    'TOM Bank hadi HADI BLACK KREDİ KARTI EKSTRESİ',
    'EKSTRE BİLGİLERİ',
    'Ekstre Borcu 82,291.16 TL',
    'Ekstre Kesim Tarihi 05/11/2026',
    'Son Ödeme Tarihi 16/11/2026',
    'Asgari Ödeme Tutarı 16,458.23 TL',
    'Bir Sonraki Ekstre Kesim Tarihi 05/12/2026',
    'Bir Sonraki Son Ödeme Tarihi 15/12/2026',
    'Kart Numarası 5418 76** **** 1199',
    'Kart Limiti 80,000.00 TL',
    'Nakit Avans Limiti 10,000.00 TL',
    'Akdi Kar Payı Oranı (Aylık/Yıllık) %3.75/%45.00',
    'MÜŞTERİ BİLGİLERİ',
    'KEREM ÖZTÜRK',
    'EKSTRE DETAYLARI',
    'İşlem Tarihi İşlemler Tutar (TL) Kalan Tutar/Taksit',
    'Önceki Dönemden Devreden Tutar 68,687.73',
    '04/10/2026 YAGMUR GIDA ISTANBUL TU 623.00',
    '05/10/2026 CELIKLER PETROL URUN ISTANBUL TR 1,480.00',
    '07/10/2026 YENI MAGAZACILIK A.S. KOCAELI TU 2,711.85',
    '07/10/2026 TRENDYOL.COM ISTANBUL TR 1,284.88',
    '09/10/2026 Market Kampanyasi Yükleme Eylül +500.00',
    '09/10/2026 GALEN ECZANESI ECZ. NURISTANBUL',
    'TR',
    '438.00',
    '09/10/2026 VODAFONE FATURA ODEME 407.00',
    '09/10/2026 IGDAS FATURA ODEME 209.00',
    '09/10/2026 VODAFONE FATURA ODEME 1,016.00',
    '12/10/2026 ODEME ICIN TESEKKURLER +15,000.00',
    '12/10/2026 BEYPA MUHENDISLIK ISTANBUL TR 140.00',
    '12/10/2026 BIZIM EVLER 10 ISTANBULISTANBUL TR 1,481.94',
    '12/10/2026 9934 J236 A101 ISTANBULISTANBUL TU 869.48',
    '13/10/2026 EKMEKCI GURME TEMA ISTANBUL TR 40.00',
    '14/10/2026 ODEAL//NAMLI SARIYER ISTANBUL TR 170.00',
    '15/10/2026 TURKER TEKEL ISTANBUL TR 170.00',
    '15/10/2026 GUZEL ENERJI AKARYAK ISTANBUL TR 280.00',
    '15/10/2026 LOKMA FIRIN ISTANBUL TR 40.00',
    '15/10/2026 ISPARTAKULE 2 ISTANBUL TR 2,520.00',
    '16/10/2026 EKMEKCI GURME TEMA ISTANBUL TR 40.00',
    '18/10/2026 KOFTECI YUSUF AS ISTISPISTANBUL',
    'TU',
    '2,170.00',
    '20/10/2026 BEYOGLU TATLICILIK ISTANBUL TR 1,810.00',
    '22/10/2026 EKMEKCI GURME TEMA ISTANBUL TR 40.00',
    '22/10/2026 BILGIN PETROL ISTANBUL TR 253.32',
    '23/10/2026 CK BOGAZICI ELEKTRIK FATURA',
    'ODEME',
    '760.00',
    '24/10/2026 TURKNET FATURA ODEME 949.90',
    '24/10/2026 UBER EATS YEMEK ISTANBUL TU 520.00',
    '27/10/2026 YENI MAGAZACILIK A.S. KOCAELI TU 4,951.70',
    '04/11/2026 TEKOGLU PETROL ISTANBUL TR 1,200.00',
    '05/11/2026 Nakit Avans Enflasyon Farki 270.60',
    '05/11/2026 BSMV 40.59',
    '05/11/2026 KKDF 40.59',
    '05/11/2026 AKDI KAR PAYI 1,673.52',
    '05/11/2026 BSMV 251.03',
    '05/11/2026 KKDF 251.03',
    'Toplam 82,291.16',
    'Bir Önceki Ekstre Borcu - Ödemeler + Harcamalar ve Yansıyan Taksitler + Kar Payı Ve Ücretler = Ekstre Borcu Asgari Ödeme Tutarı',
    '68,687.73 TL 15,500.00',
    'TL',
    '26,576.07 TL 2,527.36 TL 82,291.16 TL 16,458.23 TL',
    'Ticaret Unvanı: T.O.M. Katılım Bankası A.Ş. www.haditombank.com',
  ].join('\n')

  it('reconciles Anglo totals, wrapped lines, cashback refunds, and Islamic finance fees to 0 delta', () => {
    const res = parse(tom)
    expect(res.bank).toBe('TOM Bank')
    expect(res.accountLabel).toBe('TOM Bank Hadi Black')
    expect(res.cardholderName).toBe('Kerem Öztürk')
    expect(res.reportedCardLast4).toBe('1199')
    expect(res.periodEnd).toBe('2026-11-05')
    expect(res.dueDate).toBe('2026-11-16')
    expect(res.reconciliation).toMatchObject({ status: 'match', delta: 0, printedDebt: toMinor(82291.16) })
    expect(res.printedTotalsMismatch).toBeUndefined()
    expect(statementImportProblem(res, true)).toBeNull()

    expect(res.transactions).toHaveLength(35)
    expect(res.transactions.find((t) => t.kind === 'payment')).toMatchObject({ amount: toMinor(15000) })
    expect(res.transactions.find((t) => t.kind === 'refund')).toMatchObject({ amount: toMinor(500) })
    expect(res.transactions.find((t) => t.description.includes('GALEN ECZANESI'))).toMatchObject({
      amount: toMinor(438),
      category: 'health',
    })
    expect(res.transactions.find((t) => t.description.includes('KOFTECI YUSUF'))).toMatchObject({
      amount: toMinor(2170),
      category: 'dining',
    })
    expect(res.transactions.find((t) => t.description.includes('YENI MAGAZACILIK'))?.category).toBe('market')

    const leakage = buildFeeLeakage(res.transactions)
    expect(leakage.total).toBe(toMinor(2527.36))
    expect(leakage.count).toBe(6)
    expect(leakage.buckets.map((b) => b.kind).sort()).toEqual(['revolving-interest', 'tax-surcharge'])
    expect(tombankAdapter.detect(tom)).toBeGreaterThan(0.5)
  })
})
