import { monthOf } from '../core/date'
import type { Money } from '../core/money'
import { fold } from '../core/text'
import { effectiveDate, type Transaction } from '../domain/types'

export type FeeLeakageKind =
  | 'auto-bill-interest'
  | 'revolving-interest'
  | 'tax-surcharge'
  | 'card-membership'
  | 'other-fee'

export interface FeeLeakageBucket {
  kind: FeeLeakageKind
  label: string
  total: Money
  count: number
  tip: string
}

export interface FeeLeakageReport {
  total: Money
  monthlyAverage: Money
  annualized: Money
  count: number
  monthCount: number
  buckets: FeeLeakageBucket[]
  affectedCards: string[]
  transactions: Transaction[]
  primaryTip: string | null
}

const BUCKET_META: Record<FeeLeakageKind, { label: string; tip: string }> = {
  'auto-bill-interest': {
    label: 'Otomatik fatura faizi ve ücreti',
    tip: 'Otomatik fatura talimatlarını kredi kartı yerine vadesiz hesaptan vererek bu faiz ve işlem ücretlerinden kurtulabilirsin.',
  },
  'revolving-interest': {
    label: 'Dönem ve gecikme faizi',
    tip: 'Ekstre dönem borcunu son ödeme gününde tam kapatarak yüksek aylık akdi ve gecikme faizini önleyebilirsin.',
  },
  'tax-surcharge': {
    label: 'KKDF ve BSMV vergisi',
    tip: 'KKDF ve BSMV, kredi kartı faizlerinin %30 ek vergi yüküdür; faiz doğuran borcu azaltmak bu vergiyi de sıfırlar.',
  },
  'card-membership': {
    label: 'Kart aidatı ve üyelik ücreti',
    tip: 'Yıllık kart aidatı için bankanla puan iadesi veya aidat muafiyeti görüşmesi yapabilirsin.',
  },
  'other-fee': {
    label: 'Diğer banka işlem ücretleri',
    tip: 'Komisyon ve işlem ücreti doğuran ödeme kanallarını ücretsiz alternatiflerle değiştirmeyi değerlendirebilirsin.',
  },
}

const EXCLUDED_NON_BANK_RE = /\b(KIRA|TOPLU TASIMA|OTOPARK|KOPRU|OTOYOL|MUZE|GIRIS UCRETI)\b/
const AUTO_BILL_RE =
  /OTOM(ATIK)?\s*FATURA|FATURA\s*(ODEME|ISLEM)\s*(FAIZ|UCRET)|ISLEM\s*UCRETI/
const TAX_SURCHARGE_RE = /\b(KKDF|BSMV)\b|BSMV'?SI\b/
const MEMBERSHIP_RE = /\b(UYELIK\s*UCRETI|YILLIK\s*UCRET|YILLIK\s*KART\s*UCRETI|KART\s*UCRETI|KART\s*AIDAT)\b|KREDI\s*KARTI\s*YILLIK\s*UCRET|YILLIKUCRET/
const REVOLVING_RE =
  /\b(DONEM\s*FAIZI|GECIKME\s*FAIZI|GEC\s*ODEME\s*FAIZI|KREDI\s*FAIZI|AKDI\s*FAIZ|AKDI\s*KAR\s*PAYI|KAR\s*PAYI|ENFLASYON\s*FARKI|GECIKME\s*CEZASI|FAIZ|FAIZI)\b/
const GENERIC_FEE_RE = /\b(KOMISYON|NAKIT\s*AVANS\s*UCRETI|KAMPANYA(SI)?\s*UCRETI)\b/

export function classifyFeeLeakage(tx: Transaction): FeeLeakageKind | null {
  if (tx.kind !== 'expense' || tx.amount <= 0) return null
  // Rent & dues are household housing expenses, never hidden bank fees.
  if (tx.category === 'rent') return null

  const text = fold(`${tx.description} ${tx.merchant}`)
  if (EXCLUDED_NON_BANK_RE.test(text)) return null

  if (AUTO_BILL_RE.test(text)) return 'auto-bill-interest'
  if (TAX_SURCHARGE_RE.test(text)) return 'tax-surcharge'
  if (MEMBERSHIP_RE.test(text)) return 'card-membership'
  if (REVOLVING_RE.test(text)) return 'revolving-interest'
  if (GENERIC_FEE_RE.test(text) || tx.category === 'fees') return 'other-fee'

  return null
}

/**
 * Detects hidden bank interest, automatic-bill finance charges, KKDF/BSMV tax
 * surcharges, and card membership fees across the provided transaction scope.
 */
export function buildFeeLeakage(transactions: readonly Transaction[]): FeeLeakageReport {
  const matched: Transaction[] = []
  const byKind = new Map<FeeLeakageKind, { total: Money; count: number }>()
  const cards = new Set<string>()
  const months = new Set<string>()
  let total = 0

  for (const tx of transactions) {
    const kind = classifyFeeLeakage(tx)
    if (!kind) continue

    matched.push(tx)
    total += tx.amount
    const acc = byKind.get(kind) ?? { total: 0, count: 0 }
    acc.total += tx.amount
    acc.count += 1
    byKind.set(kind, acc)

    if (tx.accountLabel && tx.source === 'statement') {
      cards.add(tx.accountLabel)
    } else if (tx.bank && tx.bank !== 'Manuel') {
      cards.add(tx.bank)
    }
    months.add(monthOf(effectiveDate(tx)))
  }

  const buckets: FeeLeakageBucket[] = [...byKind.entries()]
    .map(([kind, stats]) => ({
      kind,
      label: BUCKET_META[kind].label,
      total: stats.total,
      count: stats.count,
      tip: BUCKET_META[kind].tip,
    }))
    .sort((a, b) => b.total - a.total)

  const monthCount = months.size
  const monthlyAverage = monthCount > 0 ? Math.round(total / monthCount) : 0
  const annualized = monthlyAverage * 12

  return {
    total,
    monthlyAverage,
    annualized,
    count: matched.length,
    monthCount,
    buckets,
    affectedCards: [...cards],
    transactions: matched.sort((a, b) => b.amount - a.amount),
    primaryTip: buckets[0]?.tip ?? null,
  }
}
