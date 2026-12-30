import { isEcbCurrencyQuote, type AssetQuote, type AssetQuotes } from '../domain/assets'
import { measureOperation } from './diagnostics'
import { getRemoteRuntimeFlags } from './remoteConfig'

const MAX_QUOTE_AGE = 7 * 24 * 60 * 60 * 1000
const CACHE_TTL = 5 * 60 * 1000
const REQUEST_COOLDOWN = 60 * 1000
export const RATES_STORAGE_KEY = 'mizan:asset-rates.v2'
const ECB_ENDPOINT = 'https://data-api.ecb.europa.eu/service/data/EXR/D.USD+TRY.EUR.SP00.A?lastNObservations=2&format=csvdata&detail=dataonly'
const ECB_HEADER = 'KEY,FREQ,CURRENCY,CURRENCY_DENOM,EXR_TYPE,EXR_SUFFIX,TIME_PERIOD,OBS_VALUE'

export interface RateSnapshot {
  quotes: AssetQuotes
  fetchedAt: number
  warning: string | null
}

type JsonObject = Record<string, unknown>
const record = (value: unknown): JsonObject | null => value !== null && typeof value === 'object' && !Array.isArray(value) ? value as JsonObject : null
const price = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0 && value < 1_000_000_000
const usableTime = (value: number, now: number) => Number.isFinite(value) && value > 0 && value <= now + 5 * 60 * 1000 && now - value <= MAX_QUOTE_AGE

function quote(instrument: 'usd' | 'eur', tryPerUnit: number, asOf: number, cached = false): AssetQuote {
  return { instrument, tryPerUnit, asOf, source: 'ecb', kind: 'reference', cached }
}

/** Data-only ECB EXR observations quote TRY and USD against EUR. */
export function parseEcbRates(csv: string, now = Date.now()): AssetQuotes {
  const [header, ...rows] = csv.trim().split(/\r?\n/)
  if (header !== ECB_HEADER && !header.startsWith(ECB_HEADER + ',')) return {}
  const byDate = new Map<number, Partial<Record<'USD' | 'TRY', number>>>()
  for (const row of rows) {
    const fields = /^EXR\.D\.(USD|TRY)\.EUR\.SP00\.A,D,\1,EUR,SP00,A,(\d{4}-\d{2}-\d{2}),(\d+(?:\.\d+)?)(?:,|$)/.exec(row)
    if (!fields) continue
    const [, currency, date, rawRate] = fields
    const asOf = Date.parse(date + 'T00:00:00Z')
    const rate = Number(rawRate)
    if (!usableTime(asOf, now) || new Date(asOf).toISOString().slice(0, 10) !== date || !price(rate)) continue
    const pair = byDate.get(asOf) ?? {}
    pair[currency as 'USD' | 'TRY'] = rate
    byDate.set(asOf, pair)
  }
  for (const [asOf, pair] of [...byDate].sort(([a], [b]) => b - a)) {
    const { USD, TRY } = pair
    if (USD === undefined || TRY === undefined || !price(TRY / USD)) continue
    return { usd: quote('usd', TRY / USD, asOf), eur: quote('eur', TRY, asOf) }
  }
  return {}
}

export function isQuoteStale(value: AssetQuote, now = Date.now()): boolean {
  return now - value.asOf > (value.kind === 'market' ? 60 * 60 * 1000 : 36 * 60 * 60 * 1000)
}

export function isQuoteAvailable(value: AssetQuote, now = Date.now()): boolean {
  return isEcbCurrencyQuote(value) && price(value.tryPerUnit) && usableTime(value.asOf, now)
}

function validatedQuotes(value: unknown, now: number): AssetQuotes | null {
  const data = record(value)
  const usd = record(data?.usd)
  const eur = record(data?.eur)
  if (!usd || !eur || usd.instrument !== 'usd' || eur.instrument !== 'eur' ||
      usd.source !== 'ecb' || eur.source !== 'ecb' || usd.kind !== 'reference' || eur.kind !== 'reference' ||
      !price(usd.tryPerUnit) || !price(eur.tryPerUnit) || typeof usd.asOf !== 'number' ||
      usd.asOf !== eur.asOf || !usableTime(usd.asOf, now)) return null
  return { usd: quote('usd', usd.tryPerUnit, usd.asOf, true), eur: quote('eur', eur.tryPerUnit, usd.asOf, true) }
}

let memory: RateSnapshot | null = null
let inFlight: Promise<RateSnapshot> | null = null
let lastRequest = 0

function readPersistedRates(now: number): RateSnapshot | null {
  try {
    const raw = globalThis.localStorage?.getItem(RATES_STORAGE_KEY)
    if (!raw) return null
    const parsed = record(JSON.parse(raw))
    if (!parsed || parsed.schema !== 2 || typeof parsed.fetchedAt !== 'number' || !usableTime(parsed.fetchedAt, now)) return null
    const quotes = validatedQuotes(parsed.quotes, now)
    return quotes ? { quotes, fetchedAt: parsed.fetchedAt, warning: null } : null
  } catch {
    return null
  }
}

function persistRates(snapshot: RateSnapshot): void {
  try {
    globalThis.localStorage?.setItem(
      RATES_STORAGE_KEY,
      JSON.stringify({ schema: 2, fetchedAt: snapshot.fetchedAt, quotes: snapshot.quotes }),
    )
  } catch {
    // Restricted storage modes still retain in-memory caching.
  }
}

/** Public ECB currency observations are cached across reloads for offline use. */
export function cachedAssetRates(now = Date.now()): RateSnapshot | null {
  if (memory) {
    const quotes = validatedQuotes(memory.quotes, now)
    if (quotes) return { ...memory, quotes }
  }
  const persisted = readPersistedRates(now)
  if (persisted) memory = persisted
  return persisted
}

export function clearCachedAssetRates(): void {
  memory = null
  lastRequest = 0
  try {
    globalThis.localStorage?.removeItem(RATES_STORAGE_KEY)
  } catch {
    // Ignore restricted storage modes.
  }
}

async function requestEcbRates(): Promise<AssetQuotes> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 7000)
  try {
    const response = await fetch(ECB_ENDPOINT, { signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return parseEcbRates(await response.text())
  } finally { clearTimeout(timeout) }
}

/** One refresh at a time, with public currency observations as the only network data. */
export function refreshAssetRates(force = false): Promise<RateSnapshot> {
  if (inFlight) return inFlight
  const now = Date.now()
  const cached = cachedAssetRates(now)
  if (!getRemoteRuntimeFlags().ecbRatesEnabled) {
    if (cached) {
      return Promise.resolve({
        ...cached,
        warning: 'Otomatik kur güncellemesi geçici olarak duraklatıldı. Son kaydedilen kurlar gösteriliyor.',
      })
    }
    return Promise.resolve({
      quotes: {},
      fetchedAt: now,
      warning: 'Otomatik kur güncellemesi geçici olarak duraklatıldı.',
    })
  }
  if (cached && now - cached.fetchedAt < (force ? REQUEST_COOLDOWN : CACHE_TTL)) return Promise.resolve(cached)
  if (now - lastRequest < REQUEST_COOLDOWN) return Promise.resolve(cached ?? { quotes: {}, fetchedAt: now, warning: 'ECB kur kaynağına ulaşılamadı. Bir dakika sonra yeniden dene.' })
  lastRequest = now
  inFlight = measureOperation('quote_refresh', async () => {
    let quotes: AssetQuotes = {}
    try { quotes = await requestEcbRates() } catch { /* Use the last dated ECB observations during an outage. */ }
    if (quotes.usd && quotes.eur) {
      const snapshot = { quotes, fetchedAt: Date.now(), warning: null }
      memory = snapshot
      persistRates(snapshot)
      return snapshot
    }
    if (cached) {
      memory = { ...cached, warning: 'ECB kur kaynağına ulaşılamadı. Son kaydedilen kurlar gösteriliyor.' }
      return memory
    }
    return { quotes: {}, fetchedAt: Date.now(), warning: 'ECB kur kaynağına ulaşılamadı. Döviz değerleri bağlantı gelince hesaplanır.' }
  }).finally(() => { inFlight = null })
  return inFlight
}
