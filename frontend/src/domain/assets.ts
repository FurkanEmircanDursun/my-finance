export type AssetInstrument = 'gold-gram' | 'gold-quarter' | 'silver-gram' | 'usd' | 'eur'

export interface AssetHolding {
  id: string
  instrument: AssetInstrument
  /** Six decimal places; holdings never enter the income/expense ledger. */
  quantityMicros: number
  /** User-entered TRY unit price in kuruş for precious metal holdings. */
  manualUnitPriceMinor?: number
  updatedAt: number
}

export interface AssetQuote {
  instrument: AssetInstrument
  tryPerUnit: number
  asOf: number
  source: 'ecb' | 'truncgil' | 'frankfurter' | 'exchangerate-api'
  kind: 'market' | 'reference'
  cached: boolean
}

export type AssetQuotes = Partial<Record<AssetInstrument, AssetQuote>>

export const QUANTITY_SCALE = 1_000_000
const MAX_UNIT_PRICE_MINOR = 100_000_000_000
export const ASSET_INSTRUMENTS: { id: AssetInstrument; label: string; unit: string; color: string; note: string }[] = [
  { id: 'gold-gram', label: 'Gram altın', unit: 'gram', color: '#ae853a', note: 'Gram başına elle girilen fiyat' },
  { id: 'gold-quarter', label: 'Çeyrek altın', unit: 'adet', color: '#c39849', note: 'Adet başına elle girilen fiyat' },
  { id: 'silver-gram', label: 'Gram gümüş', unit: 'gram', color: '#77889b', note: 'Gram başına elle girilen fiyat' },
  { id: 'usd', label: 'Amerikan doları', unit: 'USD', color: '#34866d', note: 'USD / TRY referans kuru' },
  { id: 'eur', label: 'Euro', unit: 'EUR', color: '#7161d8', note: 'EUR / TRY referans kuru' },
]

export function isManualAsset(instrument: AssetInstrument): boolean {
  return instrument === 'gold-gram' || instrument === 'gold-quarter' || instrument === 'silver-gram'
}

export function manualAssetPriceMinor(holding: AssetHolding): number | null {
  const price = holding.manualUnitPriceMinor
  return isManualAsset(holding.instrument) && typeof price === 'number' && Number.isSafeInteger(price) && price > 0 && price < MAX_UNIT_PRICE_MINOR
    ? price : null
}

export function isEcbCurrencyQuote(quote: AssetQuote): boolean {
  return (quote.instrument === 'usd' || quote.instrument === 'eur') && quote.source === 'ecb' && quote.kind === 'reference'
}

export function isAssetHolding(value: unknown): value is AssetHolding {
  if (!value || typeof value !== 'object') return false
  const row = value as Record<string, unknown>
  return typeof row.id === 'string' && row.id.length > 0 && row.id.length <= 128 &&
    ASSET_INSTRUMENTS.some(item => item.id === row.instrument) &&
    Number.isSafeInteger(row.quantityMicros) && Number(row.quantityMicros) > 0 &&
    Number.isSafeInteger(row.updatedAt) && Number(row.updatedAt) >= 0
}

export function normalizeAssetHoldings(value: unknown): AssetHolding[] {
  if (!Array.isArray(value)) return []
  const unique = new Map<string, AssetHolding>()
  for (const row of value) {
    if (!isAssetHolding(row)) continue
    const previous = unique.get(row.id)
    if (!previous || row.updatedAt >= previous.updatedAt) {
      const manualUnitPriceMinor = manualAssetPriceMinor(row)
      unique.set(row.id, {
        id: row.id, instrument: row.instrument, quantityMicros: row.quantityMicros, updatedAt: row.updatedAt,
        ...(manualUnitPriceMinor === null ? {} : { manualUnitPriceMinor }),
      })
    }
  }
  return [...unique.values()]
}

/** Strict Turkish quantities, converted without floating-point parsing. */
export function parseAssetQuantity(input: string): number | null {
  const value = input.trim()
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,6})?$/.test(value)) return null
  const [whole, fraction = ''] = value.replace(/\./g, '').split(',')
  const micros = BigInt(whole) * BigInt(QUANTITY_SCALE) + BigInt(fraction.padEnd(6, '0'))
  return micros > 0 && micros <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(micros) : null
}

export function quantityInput(micros: number): string {
  const whole = Math.floor(micros / QUANTITY_SCALE)
  const fraction = String(micros % QUANTITY_SCALE).padStart(6, '0').replace(/0+$/, '')
  return `${whole}${fraction ? `,${fraction}` : ''}`
}

export function formatAssetQuantity(micros: number): string {
  return new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 6 }).format(micros / QUANTITY_SCALE)
}

/** Read user-entered metal prices and ECB currency quotes without substituting a missing price. */
export function holdingValueMinor(holding: AssetHolding, quote: AssetQuote | undefined): number | null {
  if (!Number.isSafeInteger(holding.quantityMicros) || holding.quantityMicros <= 0) return null
  if (isManualAsset(holding.instrument)) {
    const price = manualAssetPriceMinor(holding)
    if (price === null) return null
    const scaledValue = BigInt(holding.quantityMicros) * BigInt(price)
    const roundedValue = (scaledValue + BigInt(QUANTITY_SCALE / 2)) / BigInt(QUANTITY_SCALE)
    return roundedValue <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(roundedValue) : null
  }
  if (!quote || quote.instrument !== holding.instrument || !isEcbCurrencyQuote(quote) || !Number.isFinite(quote.tryPerUnit) || quote.tryPerUnit <= 0 || quote.tryPerUnit >= MAX_UNIT_PRICE_MINOR / 100) return null
  const result = Math.round(holding.quantityMicros / QUANTITY_SCALE * quote.tryPerUnit * 100)
  return Number.isSafeInteger(result) && result >= 0 ? result : null
}

export function portfolioValue(holdings: readonly AssetHolding[], quotes: AssetQuotes) {
  const rows = holdings.map(holding => ({ holding, value: holdingValueMinor(holding, quotes[holding.instrument]) }))
  const missing = rows.filter(row => row.value === null).length
  const knownValue = rows.reduce((sum, row) => sum + (row.value ?? 0), 0)
  const safe = Number.isSafeInteger(knownValue)
  return { rows, missing, knownValue: safe ? knownValue : null, total: missing === 0 && safe ? knownValue : null }
}
