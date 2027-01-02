import { fold } from '../core/text'
import type { ParseResult } from '../domain/types'

/**
 * Produces a strictly PII-free structural skeleton of a failed statement so a
 * developer/AI can diagnose bank layout changes without ever seeing a real
 * person's name, address, card number, merchant details, or lira amounts.
 *
 * Output is capped at 24 KiB UTF-8 so it always fits inside the 32 KiB Storage
 * rule ceiling for `structure.json`.
 */

export const MAX_STRUCTURE_BYTES = 24 * 1024

export interface MaskedStatementStructure {
  schemaVersion: 3
  engine: string
  detectedBank: string | null
  lineCount: number
  hasColumnTags: { billed: boolean; reward: boolean }
  reconciliationShape?: {
    status: 'match' | 'mismatch' | 'unverified'
    hasPrintedDebt: boolean
    hasPreviousBalance: boolean
    deltaSign: 'zero' | 'positive' | 'negative' | 'unknown'
    parsedRowCount: number
    skippedCount: number
  }
  /** First ~50 header/cover line shapes + sample transaction/footer line shapes. */
  coverLines: string[]
  sampleLines: string[]
  footerLines: string[]
}

const BANK_AND_DOMAIN_KEYWORDS = new Set([
  // Turkish banks & card brands
  'AKBANK', 'AXESS', 'WINGS', 'FREE', 'NEO', 'GARANTI', 'BBVA', 'BONUS', 'FLEXI',
  'IS', 'BANKASI', 'ISBANK', 'MAXIMUM', 'MAXIPUAN', 'QNB', 'FINANSBANK', 'CARDFINANS',
  'HALKBANK', 'HALK', 'PARAF', 'PARAFPARA', 'VAKIFBANK', 'VAKIFLAR', 'WORLD', 'WORLDPUAN',
  'ENPARA', 'ALBARAKA', 'TURK', 'DUNYA', 'KATILIM', 'TOM', 'TOMBANK', 'HADI',
  'YAPI', 'KREDI', 'ZIRAAT', 'BANKKART', 'DENIZBANK', 'TEB', 'KUVEYT', 'ING', 'HSBC',
  'ODEABANK', 'SEKERBANK', 'FIBABANKA', 'PTT', 'TROY', 'VISA', 'MASTERCARD',
  // Statement structure & accounting terms
  'HESAP', 'OZETI', 'OZET', 'EKSTRE', 'DONEM', 'DONEMI', 'DONEMINDE', 'DONEMDE',
  'BORCU', 'BORC', 'BORCUNUZ', 'TUTAR', 'TUTARI', 'TUTARINIZ', 'TL', 'TRY', 'USD', 'EUR', 'GBP',
  'SON', 'ODEME', 'TARIHI', 'TARIH', 'TARIHLI', 'KESIM', 'BIR', 'SONRAKI', 'ONCEKI',
  'BAKIYE', 'BAKIYESI', 'DEVREDEN', 'EN', 'AZ', 'ASGARI', 'MIN', 'KART', 'LIMIT', 'LIMITI',
  'KULLANILABILIR', 'NAKIT', 'AVANS', 'TOPLAM', 'GENEL', 'ARA', 'DETAY', 'DETAYLARI',
  'ISLEM', 'ISLEMLER', 'ISLEMLERI', 'HARCAMA', 'HARCAMALAR', 'HARCAMALARI', 'HARCAMALARINIZ',
  'HAREKET', 'HAREKETLER', 'HAREKETLERI', 'ACIKLAMA', 'KALAN', 'TAKSIT', 'TAKSITI',
  'VADE', 'FARKI', 'ORJINAL', 'ORIJINAL', 'CHIP', 'PARA', 'CHIP-PARA', 'CHIPPARA',
  'PUAN', 'MIL', 'KAMPANYA', 'KAMPANYASI', 'KAZANILAN', 'HARCANAN', 'BEDAVA', 'IND', 'INDIRIM',
  'IADE', 'IADESI', 'IPTAL', 'ODEMENIZ', 'ICIN', 'TESEKKUR', 'TESEKKURLER', 'TAHSILAT',
  'OTOMATIK', 'TALIMAT', 'TALIMATI', 'TALIMATINIZ', 'FATURA', 'INTERNET', 'SUBE', 'SB',
  'MOBIL', 'HESAPTAN', 'AKTARIM', 'TRANSFER', 'EFT', 'HAVALE', 'FAIZ', 'AKDI', 'GECIKME',
  'ORANI', 'YILLIK', 'AYLIK', 'KKDF', 'BSMV', 'AIDAT', 'UCRETI', 'KOMISYON', 'MASRAF',
  'SAYFA', 'BULUNMAMAKTADIR', 'YOKTUR', 'MUSTERI', 'NO', 'NUMARASI', 'BOSLUK',
  'ILE', 'ODEDINIZ', 'TAKSITLENDIRME', 'TAKSITLENDIRILDI', 'KISISEL', 'VERI', 'ICERIR',
  // Turkish month names
  'OCAK', 'SUBAT', 'MART', 'NISAN', 'MAYIS', 'HAZIRAN',
  'TEMMUZ', 'AGUSTOS', 'EYLUL', 'EKIM', 'KASIM', 'ARALIK',
])

const ADDRESS_LINE_RE =
  /\b(?:MAH\.?|MAHALLESI|CAD\.?|CADDESI|SOK\.?|SOKAGI|SK\.?|BULV\.?|BULVARI|APT\.?|DAIRE|KAT:|BLOK|PK\b|POSTA\s+KODU)\b/i

/** Normalizes any monetary number while preserving separators, decimals, sign, and installment multiplier. */
function maskAmountShape(token: string): string {
  return token.replace(/\d/g, '#')
}

const AMOUNT_SHAPE_RE =
  /(?:[+-])?\d{1,3}(?:[.,]\d{3})*[.,]\d{2}(?:\(-\)|[+-])?(?:x\d{1,3})?/g

const DATE_NUMERIC_RE = /\b\d{1,2}([./-])\d{1,2}\1\d{2,4}\b/g
const INSTALLMENT_FRAC_RE = /\b(\d{1,2})\/(\d{1,2})(\s*\.?\s*taksit)\b/gi
const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g
const IBAN_RE = /\bTR\d{2}(?:[\s-]?\d{4}){5}[\s-]?\d{2}\b/gi
const CARD_RE = /(?:\d{4}|[*X#•●]{4})(?:[\s-]?(?:\d{4}|[*X#•●]{4}|[\d*X#•●]{4})){3}/g
const PHONE_RE = /(?:\+?90[\s-]?)?0?\s*\(?5\d{2}\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}\b/g
const LONG_DIGITS_RE = /\b\d{5,}\b/g
const PERCENT_RE = /%\s*\d{1,2}[.,]\d{1,2}/g

/** Masks a single line of extracted statement text into a PII-free structural shape. */
export function maskStatementLine(rawLine: string): string {
  const trimmed = rawLine.replace(/\r/g, '').trim()
  if (!trimmed) return ''

  // Preserve column tags `⟨…⟩` and `⟦…⟧` so layout debugging can verify column detection.
  if (ADDRESS_LINE_RE.test(fold(trimmed))) {
    return '<ADDRESS_LINE>'
  }

  let out = trimmed
    .replace(EMAIL_RE, '<EMAIL>')
    .replace(IBAN_RE, '<IBAN>')
    .replace(CARD_RE, '<CARD_NO>')
    .replace(PHONE_RE, '<PHONE>')
    .replace(PERCENT_RE, '%#.##')
    .replace(DATE_NUMERIC_RE, (_m, sep: string) => `DD${sep}MM${sep}YYYY`)
    .replace(INSTALLMENT_FRAC_RE, (_m, _a, _b, suffix: string) => `N/M${suffix}`)
    .replace(AMOUNT_SHAPE_RE, (match) => maskAmountShape(match))
    .replace(LONG_DIGITS_RE, '<NUM>')

  // Replace non-keyword words with `<w>` (or `<MERCH>` for ALL-CAPS) while
  // leaving `<PLACEHOLDER>` tags and structural date/installment tokens intact.
  out = out.replace(/<[^>]+>|[A-Za-zÇĞİÖŞÜçğıöşü]+/g, (word) => {
    if (word.startsWith('<')) return word
    if (word === 'DD' || word === 'MM' || word === 'YYYY' || word === 'N' || word === 'M' || word === 'x') {
      return word
    }
    if (BANK_AND_DOMAIN_KEYWORDS.has(fold(word))) return word
    return word === word.toUpperCase() && word.length >= 2 ? '<MERCH>' : '<w>'
  })

  // Collapse repeated masked placeholders (`<MERCH> <MERCH> <MERCH>` -> `<MERCH*3>`)
  out = out
    .replace(/(?:<MERCH>(?:\s+<MERCH>)+)/g, (run) => `<MERCH*${run.split(/\s+/).length}>`)
    .replace(/(?:<w>(?:\s+<w>)+)/g, (run) => `<w*${run.split(/\s+/).length}>`)
    .replace(/\s{2,}/g, ' ')
    .trim()

  return out.slice(0, 220)
}

export function buildMaskedStatementStructure(input: {
  rawText: string
  engine: string
  parsed?: ParseResult
}): MaskedStatementStructure {
  const rawLines = input.rawText
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

  const masked = rawLines.map(maskStatementLine).filter(Boolean)

  const coverLines = masked.slice(0, 45)
  const middle = masked.slice(45, Math.max(45, masked.length - 20))
  // Pick a representative bounded sample from the transaction body (deduplicated shapes + first 40)
  const sampleLines: string[] = []
  const seenShapes = new Set<string>()
  for (const line of middle) {
    if (sampleLines.length >= 60) break
    if (!seenShapes.has(line) || sampleLines.length < 20) {
      seenShapes.add(line)
      sampleLines.push(line)
    }
  }
  const footerLines = masked.length > 45 ? masked.slice(-20) : []

  const parsed = input.parsed
  const rec = parsed?.reconciliation
  const reconciliationShape = parsed && rec
    ? {
        status: rec.status,
        hasPrintedDebt: rec.printedDebt !== null,
        hasPreviousBalance: rec.previousBalance !== null,
        deltaSign: rec.delta === null
          ? 'unknown' as const
          : rec.delta === 0
            ? 'zero' as const
            : rec.delta > 0
              ? 'positive' as const
              : 'negative' as const,
        parsedRowCount: parsed.transactions.length,
        skippedCount: parsed.skipped,
      }
    : undefined

  const structure: MaskedStatementStructure = {
    schemaVersion: 3,
    engine: input.engine || 'unknown',
    detectedBank: parsed?.bank ?? null,
    lineCount: rawLines.length,
    hasColumnTags: {
      billed: input.rawText.includes('⟨') && input.rawText.includes('⟩'),
      reward: input.rawText.includes('⟦') && input.rawText.includes('⟧'),
    },
    ...(reconciliationShape ? { reconciliationShape } : {}),
    coverLines,
    sampleLines,
    footerLines,
  }

  // Enforce strict UTF-8 byte ceiling by trimming sampleLines if needed.
  const encoder = new TextEncoder()
  while (encoder.encode(JSON.stringify(structure)).byteLength > MAX_STRUCTURE_BYTES && structure.sampleLines.length > 0) {
    structure.sampleLines.pop()
  }
  while (encoder.encode(JSON.stringify(structure)).byteLength > MAX_STRUCTURE_BYTES && structure.coverLines.length > 10) {
    structure.coverLines.pop()
  }
  while (encoder.encode(JSON.stringify(structure)).byteLength > MAX_STRUCTURE_BYTES && structure.footerLines.length > 0) {
    structure.footerLines.pop()
  }

  return structure
}
