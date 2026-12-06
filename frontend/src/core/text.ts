/**
 * Merchant text normalisation.
 *
 * Statement descriptions carry branch names, city codes, terminal ids and
 * payment-processor prefixes. Grouping on the raw string splits one merchant
 * across a dozen buckets, which is what made the old "top merchants" panel and
 * the subscription detector unreliable. Normalisation collapses those variants
 * onto a single key; the original description is kept on the transaction.
 */

import { repairAkbankTurkishGlyphs } from './ebcdic'

const DIACRITICS: Record<string, string> = {
  Ç: 'C', Ğ: 'G', İ: 'I', I: 'I', Ö: 'O', Ş: 'S', Ü: 'U',
  ç: 'C', ğ: 'G', ı: 'I', ö: 'O', ş: 'S', ü: 'U',
  Â: 'A', â: 'A', Î: 'I', î: 'I', Û: 'U', û: 'U',
}

/** Payment processors and wallets that prefix the real merchant name. */
const PROCESSOR_PREFIXES = [
  'IYZICO', 'IYZI', 'PAYTR', 'PAY TR', 'PAYU', 'PARAM', 'MOKA U', 'MOKA', 'SIPAY', 'CRAFTGATE',
  'LIDIO ODEME', 'LIDIO', 'HALKODE OD', 'HALKODE', 'RUBIKPARA', 'HEPSIP', 'TKPAY', 'VODAFONEPY',
  'GOOGLE *', 'GOOGLE*', 'APPLE.COM/BILL', 'PAYPAL *', 'PAYPAL*', 'SQ *', 'FS *', 'FS*', 'SUMUP',
  'MP*', 'MP/', 'E/', 'O/', 'S/', 'PAYCELL', 'MONEYPAY',
]

/**
 * Location, legal-form and domain noise that varies between two visits to the
 * same shop. Everything here was observed in real Turkish bank statements,
 * where the merchant column carries city, branch and country code.
 */
const NOISE_TOKENS = new Set([
  // Cities and districts
  'ISTANBUL', 'ANKARA', 'IZMIR', 'BURSA', 'ANTALYA', 'ADANA', 'KONYA', 'MERSIN',
  'KAYSERI', 'ESKISEHIR', 'GAZIANTEP', 'SAMSUN', 'DENIZLI', 'KOCAELI', 'SAKARYA',
  'BALIKESIR', 'CANKIRI', 'ILGAZ', 'KASTAMONU', 'BINGOL', 'ELAZIG', 'CORUM', 'DUZCE',
  'KIGI', 'KURSUNLU', 'DIYARBAKIR', 'TRABZON', 'MALATYA', 'ERZURUM', 'AYDIN',
  'MUGLA', 'TEKIRDAG', 'MANISA', 'HATAY', 'ORDU', 'RIZE', 'VAN', 'SIVAS',
  'CORLU', 'EDREMIT', 'MAMAK', 'KIRKLARELI', 'IZMIT', 'KARAKOY', 'USKUDAR',
  'BEYLERBEYI', 'SALACAK',
  'BAHCELIEVL', 'BAHCELIEVLER', 'KADIKOY', 'BESIKTAS', 'SISLI', 'UMRANIYE',
  'ZIVERBEY', 'AKARETLER', 'LEVENT', 'MASLAK', 'ATASEHIR', 'BAKIRKOY',
  // Country codes printed after the merchant
  'TUR', 'TR', 'TU', 'TRTR', 'TURKIYE', 'TURKEY', 'GBR', 'GB', 'USA', 'DEU', 'NLD', 'IRL', 'LONDON',
  // Foreign cities foreign-currency rows end with ("GITHUB, INC. SAN FRANCISCO USA")
  'FRANCISCO', 'BELLEVUE', 'DUBLIN', 'AMSTERDAM', 'SEATTLE',
  // A refund is a `kind`, not a different shop: "IADE - TRENDYOL" and
  // "IYZICO/storytel.com-iade" belong to the merchant they reverse. Left in, the
  // refund split every merchant in two and no purchase ever met its return.
  'IADE',
  // Branch and address words
  'SUBE', 'SUBESI', 'MAGAZA', 'MAGAZASI', 'MAH', 'MAHALLESI', 'CAD', 'CADDESI',
  'SOK', 'SOKAK', 'AVM', 'PLAZA', 'MERKEZ', 'IST', 'ISTAN', 'EXP', 'EXPR',
  // Legal forms
  'SAN', 'TIC', 'LTD', 'STI', 'AS', 'ANONIM', 'SIRKETI', 'LIMITED', 'INC', 'ISLETMECILIGI',
  // Domain suffixes — "TRENDYOL.COM" and "TRENDYOL" are one merchant
  'COM', 'NET', 'ORG', 'WWW',
])

/** Uppercase, strip Turkish diacritics, drop punctuation. */
export function fold(input: string): string {
  let out = ''
  for (const ch of input) {
    const mapped = DIACRITICS[ch]
    out += mapped ?? ch
  }
  return out.toUpperCase()
}

const normalCache = new Map<string, string>()
export function clearMerchantCache(): void { normalCache.clear() }
const MAX_CACHE = 4000

/** Short alphanumeric brand names that resemble store/terminal codes and must survive filtering. */
const SHORT_BRANDS = new Set(['A101', 'N11'])

/** Pure terminal/branch codes such as "G040" or "I353" that should not hijack the brand anchor. */
const STORE_CODE_RE = /^[A-Z]\d{3,}$/

/** Glued Turkish city suffixes printed with no space at the end of long POS names. */
const GLUED_CITY_RE = /^([A-Z]{3,}?)(ISTANBUL|ANKARA|IZMIR|KOCAELI|BALIKESIR|BURSA|ANTALYA|MUGLA)$/

/**
 * "GOOGLE *YOUTUBEPREMIUM g.co/helppay# 12345 ISTANBUL TR"
 *   -> "YOUTUBEPREMIUM"
 */
export function normalizeMerchant(description: string): string {
  const cached = normalCache.get(description)
  if (cached !== undefined) return cached

  let s = fold(repairAkbankTurkishGlyphs(description))

  // Drop URLs, e-mails and help strings the processors append, but preserve
  // merchant domains like "WWW.TRENDYOL.COM" or "WWW.SAATVESAAT.COM. TR" by
  // stripping only the "WWW." prefix rather than wiping the host name itself.
  s = s.replace(/\bHTTPS?:\/\/\S+/g, ' ')
  s = s.replace(/\bWWW\./g, '')
  s = s.replace(/\b[\w.-]+@[\w.-]+\b/g, ' ')
  s = s.replace(/\bG\.CO\/\S*/g, ' ')

  // Strip chained processor prefixes such as "IYZICO/IYZICO/AMAZONPRI".
  let strippedPrefix = true
  while (strippedPrefix) {
    strippedPrefix = false
    const trimmed = s.replace(/^[\s/*.:-]+/, '')
    for (const prefix of PROCESSOR_PREFIXES) {
      if (trimmed.startsWith(prefix)) {
        const rest = trimmed.slice(prefix.length)
        // Guard against stripping a prefix that is actually the start of a
        // longer word (e.g. "PARAM" vs "PARAMEDIC").
        if (!rest || /^[\s/*.:-]/.test(rest) || prefix.endsWith('*') || prefix.endsWith('/')) {
          s = rest
          strippedPrefix = true
          break
        }
      }
    }
  }

  // Punctuation to spaces, then token filtering.
  s = s.replace(/[^A-Z0-9]+/g, ' ').trim()

  // Utilities glue the subscriber or invoice number straight onto their name
  // ("TTNET5551234567020260889", "ISKIFO998877665544332211"), and the number
  // changes every month. Left on, each bill was a brand-new merchant, and the one
  // kind of payment that is guaranteed to recur could never be recognised as
  // recurring. Six digits is past any store or terminal code.
  const tokens = s
    .split(' ')
    .map((token) => {
      const strippedDigits = token.replace(/\d{6,}[A-Z0-9]*$/, '')
      const glued = strippedDigits.match(GLUED_CITY_RE)
      return glued ? glued[1] : strippedDigits
    })
    .filter(Boolean)
  const kept: string[] = []

  for (const token of tokens) {
    // "SOK" is street noise ("BELEN SOK.") after a name, but when leading it is
    // the ŞOK supermarket chain ("ŞOK-5665 İSTANBUL").
    if (NOISE_TOKENS.has(token) && !(token === 'SOK' && !kept.length)) continue
    // Pure digits are terminal ids or store numbers, never a brand.
    if (/^\d+$/.test(token)) continue
    // Branch codes like "G040" before "A101" must not displace the real brand.
    if (!SHORT_BRANDS.has(token) && STORE_CODE_RE.test(token)) continue

    if (!kept.length) {
      // The first surviving token is the brand anchor and is kept whatever its
      // shape: chains like A101 and N11 look exactly like a store code, and the
      // same shop is printed both as "A101 9923 I353 …" and "9923-A101-I353-…".
      kept.push(token)
      continue
    }

    // After the anchor, keep only tokens that read as words (or known short brands).
    // This drops terminal ids ("I353"), branch codes and single letters that follow.
    if (!SHORT_BRANDS.has(token) && token.replace(/[^A-Z]/g, '').length < 3) continue

    kept.push(token)
    if (kept.length === 4) break // Merchant identity never needs more.
  }

  // A bank truncates long names, and what survives the noise filter can be a lone
  // fragment — "1022 İSTANBUL ZİVERBEY MA" leaves "MA", or a dropped glyph leaves
  // a single letter ("E/ÖL ME SE ME VE Y" -> "E"). Rescue either case from the
  // non-digit words so the label stays readable, while leaving real two-letter
  // brands at the start of the line ("BP ISTANBUL") intact.
  const loneTrailingFragment =
    kept.length === 1 && kept[0].length < 3 && !/\d/.test(kept[0]) && tokens[tokens.length - 1] === kept[0]
  const loneSingleLetter = kept.length === 1 && kept[0].length === 1 && !/\d/.test(kept[0])
  const allTinyFragments =
    kept.length === 1 && kept[0].length <= 2 && !/\d/.test(kept[0]) && tokens.length >= 3 && tokens.every((w) => w.length <= 2)
  if (loneTrailingFragment || loneSingleLetter || allTinyFragments) {
    const words = s.split(' ').filter((w) => w && !/^\d+$/.test(w))
    if (words.length > 1) kept.splice(0, kept.length, ...words.slice(0, loneSingleLetter || allTinyFragments ? 4 : 3))
  }

  const result = (kept.length ? kept.join(' ') : s || fold(description).trim()) || 'BILINMEYEN'

  if (normalCache.size >= MAX_CACHE) normalCache.clear()
  normalCache.set(description, result)
  return result
}

/** Title-cased merchant name for display: "YOUTUBEPREMIUM" -> "Youtubepremium". */
export function displayMerchant(normalized: string): string {
  return normalized
    .split(' ')
    .map((w) => (w.length <= 3 ? w : w[0] + w.slice(1).toLowerCase()))
    .join(' ')
}

export function tokens(normalized: string): string[] {
  return normalized.split(' ').filter(Boolean)
}

/** Case- and diacritic-insensitive substring test, for the search box. */
export function matchesQuery(haystack: string, foldedQuery: string): boolean {
  if (!foldedQuery) return true
  return fold(haystack).includes(foldedQuery)
}

/** Keep printed payment credentials out of structured imported records. */
export function redactStatementSecrets(value: string): string {
  return value
    .replace(/\bTR\d{2}(?:[ \u00a0-]?\d){22}\b/gi, '[IBAN gizlendi]')
    .replace(/(?<!\d)\d(?:[ \u00a0-]?\d){12,18}(?!\d|[ \u00a0-]\d)/g, match =>
      '•••• ' + match.replace(/\D/g, '').slice(-4))
    .replace(/(CVV2?|CVC2?|güvenlik[ \t]+kodu|kart[ \t]+şifresi|banka[ \t]+şifresi|parola|şifre|PIN)([ \t]*[:=][ \t]*)([^\s,;]+)/giu,
      '$1$2[gizlendi]')
}
