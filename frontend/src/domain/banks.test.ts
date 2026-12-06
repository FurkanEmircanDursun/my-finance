import { expect, it } from 'vitest'
import { identifyBank } from './banks'

it.each([
  ['AKBANK AXESS', 'akbank'], ['T. GARANTİ BANKASI A.Ş.', 'garanti'], ['TÜRKİYE İŞ BANKASI A.Ş.', 'isbank'],
  ['yapı ve kredi bankası', 'yapikredi'], ['T.C. Ziraat Bankası', 'ziraat'], ['vakıf bank', 'vakifbank'],
  ['QNB Türkiye', 'qnb'], ['QNB Enpara.com', 'enpara'], ['Türk Ekonomi Bankası', 'teb'],
  ['Deniz Bank', 'denizbank'], ['DÜNYA KATILIM', 'dunyakatilim'],
  ['Albaraka Türk Katılım Bankası', 'albaraka'], ['T.O.M. Katılım Bankası', 'tombank'], ['TOM Bank', 'tombank'], ['Enpara Bank A.Ş.', 'enpara'],
  ['T.C. Ziraat Katılım', null], ['Bir özel kart', null],
])('matches the bank %s to %s', (name, expected) => {
  expect(identifyBank(name as string)).toBe(expected)
})
