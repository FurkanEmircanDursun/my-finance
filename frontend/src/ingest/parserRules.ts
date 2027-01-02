import { parseEnAmount, parseTrAmount, type Money } from '../core/money'
import { setEbcdicRuntimeOverrides } from '../core/ebcdic'
import { parseAnyDate, type DayKey } from '../core/date'
import { fold } from '../core/text'
import { emptySummary, type IgnoredRow, type TxKind } from '../domain/types'
import { splitBilledTag, splitRewardTags, stripBilledTag } from './columns'
import { hasUnrecognisedRowDate, parseStatementRowDate, STATEMENT_ROW } from './rowDate'
import { PAYMENT_PATTERNS, REWARD_ONLY_PATTERNS, resolvePeriodStart, type AdapterOutput, type BankAdapter, type RawRow } from './banks/types'

/**
 * Pure, data-only declarative parser rules loaded from Firestore (`appConfig/parserRules`)
 * when Remote Config `parser_rules_version` advances.
 *
 * Security & App Review (Guideline 2.5.2) guarantees:
 * - Zero executable code / eval / dynamic Function.
 * - Strict bounded JSON validation and safe RegExp compilation (length capped,
 *   nested quantifier patterns rejected to avoid ReDoS).
 * - Built-in 10 Turkish bank adapters always remain authoritative; declarative
 *   rules can add pattern hotfixes, EBCDIC byte overrides, or template-based
 *   support for new banks without an App Store / Play Store binary release.
 */

export const MAX_REGEX_LEN = 200
export const MAX_PATTERNS = 24
export const MAX_TEMPLATES = 12

export interface DeclarativeBankTemplate {
  id: string
  bank: string
  accountLabel: string
  /** Cover/header regexes (at least one must match folded non-row cover text). */
  detectPatterns: string[]
  numberFormat: 'tr' | 'en'
  creditSign: 'trailing-minus' | 'trailing-plus' | 'leading-minus' | 'leading-plus' | 'paren-minus'
  debtPattern?: string
  previousBalancePattern?: string
  cutDatePattern?: string
  dueDatePattern?: string
  ignoreLinePatterns?: string[]
  paymentPatterns?: string[]
}

export interface LiveParserRules {
  version: number
  updatedAt?: string
  /** Optional single-byte EBCDIC hex overrides, e.g. { "0xb0": "ı" }. */
  ebcdicByteOverrides: Record<number, string>
  extraPaymentPatterns: RegExp[]
  extraRewardOnlyPatterns: RegExp[]
  extraIgnoreLinePatterns: RegExp[]
  templateAdapters: BankAdapter[]
  templateDetectRules: Array<{ id: string; patterns: RegExp[] }>
}

export const EMPTY_LIVE_PARSER_RULES: LiveParserRules = {
  version: 0,
  ebcdicByteOverrides: {},
  extraPaymentPatterns: [],
  extraRewardOnlyPatterns: [],
  extraIgnoreLinePatterns: [],
  templateAdapters: [],
  templateDetectRules: [],
}

/** Rejects obviously catastrophic nested-quantifier patterns before compiling RegExp. */
const UNSAFE_QUANTIFIER_RE = /\([^)]*[+*][^)]*\)[+*?]|\(\?[<!=]/

export function compileSafeRegex(source: unknown, flags = 'i'): RegExp | null {
  if (typeof source !== 'string') return null
  const trimmed = source.trim()
  if (!trimmed || trimmed.length > MAX_REGEX_LEN) return null
  if (UNSAFE_QUANTIFIER_RE.test(trimmed)) return null
  try {
    return new RegExp(trimmed, flags)
  } catch {
    return null
  }
}

function compilePatternList(raw: unknown): RegExp[] {
  if (!Array.isArray(raw)) return []
  const out: RegExp[] = []
  for (const item of raw.slice(0, MAX_PATTERNS)) {
    const re = compileSafeRegex(item, 'i')
    if (re) out.push(re)
  }
  return out
}

function parseEbcdicOverrides(raw: unknown): Record<number, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: Record<number, string> = {}
  let count = 0
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= 32) break
    if (typeof v !== 'string' || v.length !== 1) continue
    const code = /^0x[0-9a-f]{2}$/i.test(k) ? Number.parseInt(k, 16) : Number.parseInt(k, 10)
    if (Number.isInteger(code) && code >= 0x40 && code <= 0xff) {
      out[code] = v
      count++
    }
  }
  return out
}

function parseAmountByFormat(token: string, format: 'tr' | 'en', creditSign: DeclarativeBankTemplate['creditSign']): { value: Money; credit: boolean } | null {
  const cleaned = token.trim()
  let credit = false
  let body = cleaned
  switch (creditSign) {
    case 'trailing-minus':
      credit = cleaned.endsWith('-')
      body = cleaned.replace(/[+-]$/, '')
      break
    case 'trailing-plus':
      credit = cleaned.endsWith('+')
      body = cleaned.replace(/[+-]$/, '')
      break
    case 'leading-minus':
      credit = cleaned.startsWith('-')
      body = cleaned.replace(/^[+-]/, '')
      break
    case 'leading-plus':
      credit = cleaned.startsWith('+')
      body = cleaned.replace(/^[+-]/, '')
      break
    case 'paren-minus':
      credit = cleaned.includes('(-)')
      body = cleaned.replace(/\(-\)/g, '')
      break
  }
  const value = format === 'tr' ? parseTrAmount(body) : parseEnAmount(body)
  if (!Number.isFinite(value) || value === 0) return null
  return { value: Math.abs(value), credit }
}

const TR_AMOUNT_TOKEN = /^[+-]?\d{1,3}(?:\.\d{3})*,\d{2}(?:[+-])?$/
const EN_AMOUNT_TOKEN = /^[+-]?\d{1,3}(?:,\d{3})*\.\d{2}(?:\(-\)|[+-])?$/

function buildTemplateAdapter(tpl: DeclarativeBankTemplate, detectPatterns: RegExp[]): BankAdapter {
  const amountTokenRe = tpl.numberFormat === 'tr' ? TR_AMOUNT_TOKEN : EN_AMOUNT_TOKEN
  const parseMoney = tpl.numberFormat === 'tr' ? parseTrAmount : parseEnAmount
  const debtRe = compileSafeRegex(tpl.debtPattern) ??
    /DONEM\s+BORCU(?:NUZ)?(?:\s*\(TL\))?\s*:?\s*(-?[\d.,]+)/i
  const prevRe = compileSafeRegex(tpl.previousBalancePattern) ??
    /(?:ONCEKI\s+DONEM(?:\s+HESAP\s+OZETI)?\s+BAKIYESI|DEVREDEN\s+BAKIYE)(?:\s*\(TL\))?\s*:?\s*(-?[\d.,]+)/i
  const cutRe = compileSafeRegex(tpl.cutDatePattern) ??
    /(?:HESAP\s+KESIM|EKSTRE)\s+TARIHI\s*:?\s*(\d{1,2}[./-]\d{1,2}[./-]\d{4})/i
  const dueRe = compileSafeRegex(tpl.dueDatePattern) ??
    /SON\s+ODEME\s+TARIHI\s*:?\s*(\d{1,2}[./-]\d{1,2}[./-]\d{4})/i
  const ignorePatterns = compilePatternList(tpl.ignoreLinePatterns)
  const extraPayments = compilePatternList(tpl.paymentPatterns)

  return {
    id: tpl.id,
    bank: tpl.bank,
    detect(text: string): number {
      const folded = fold(text)
      const matched = detectPatterns.some((re) => re.test(folded))
      if (!matched) return 0
      const lines = text.split('\n').filter((line) => STATEMENT_ROW.test(line.trim())).length
      return lines >= 1 ? 0.65 : 0.4
    },
    parse(text: string): AdapterOutput {
      const rows: RawRow[] = []
      const ignored: IgnoredRow[] = []
      let skipped = 0
      let minDate: DayKey | null = null
      let maxDate: DayKey | null = null

      const lines = text.split('\n')
      for (const rawLine of lines) {
        const { line, rewards } = splitRewardTags(rawLine.trim())
        if (!line) continue
        const foldedLine = fold(line)
        if (ignorePatterns.some((re) => re.test(foldedLine))) continue

        const match = STATEMENT_ROW.exec(line)
        if (!match) {
          if (hasUnrecognisedRowDate(line)) skipped++
          continue
        }
        const date = parseStatementRowDate(match[1])
        if (!date) {
          skipped++
          continue
        }
        const body = match[2] ?? ''
        const billed = splitBilledTag(body)
        const parts = (billed?.before ?? body).trim().split(/\s+/).filter(Boolean)
        let amountToken: string | undefined = billed?.token
        if (!amountToken) {
          while (parts.length && amountTokenRe.test(parts[parts.length - 1])) {
            amountToken = parts.pop()!
            break
          }
        }
        if (!amountToken || !amountTokenRe.test(amountToken)) {
          if (rewards.length && parts.length) {
            ignored.push({ date, description: parts.join(' '), amount: Math.abs(parseMoney(rewards[0])), reason: 'reward-earned', raw: line })
          } else {
            skipped++
          }
          continue
        }
        const parsedAmount = parseAmountByFormat(amountToken, tpl.numberFormat, tpl.creditSign)
        const description = parts.join(' ').trim()
        if (!parsedAmount || !description) {
          skipped++
          continue
        }
        const foldedDesc = fold(description)
        let kind: TxKind = parsedAmount.credit ? 'refund' : 'expense'
        if (parsedAmount.credit && (PAYMENT_PATTERNS.test(foldedDesc) || extraPayments.some((re) => re.test(foldedDesc)))) {
          kind = 'payment'
        }
        if (!billed && !parsedAmount.credit && REWARD_ONLY_PATTERNS.test(description)) {
          ignored.push({ date, description, amount: parsedAmount.value, reason: 'campaign', raw: line })
          continue
        }
        if (!minDate || date < minDate) minDate = date
        if (!maxDate || date > maxDate) maxDate = date
        rows.push({
          date,
          description,
          amount: parsedAmount.value,
          kind,
          installment: null,
          raw: stripBilledTag(line),
        })
      }

      const foldedAll = fold(text)
      const summary = emptySummary()
      const debtMatch = debtRe.exec(foldedAll)
      if (debtMatch?.[1]) summary.totalDebt = Math.abs(parseMoney(debtMatch[1]))
      const prevMatch = prevRe.exec(foldedAll)
      if (prevMatch?.[1]) summary.previousBalance = parseMoney(prevMatch[1])

      const cutMatch = cutRe.exec(foldedAll)
      const dueMatch = dueRe.exec(foldedAll)
      const periodEnd = (cutMatch?.[1] ? parseAnyDate(cutMatch[1]) : null) ?? maxDate
      const periodStart = resolvePeriodStart({ printed: null, earliestRow: minDate, periodEnd })

      return {
        rows,
        skipped,
        ignored,
        periodStart,
        periodEnd,
        dueDate: dueMatch?.[1] ? parseAnyDate(dueMatch[1]) : null,
        accountLabel: tpl.accountLabel || tpl.bank,
        summary,
      }
    },
  }
}

/** Validates and compiles a raw JSON payload into `LiveParserRules`. */
export function parseLiveParserRules(raw: unknown): LiveParserRules {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return EMPTY_LIVE_PARSER_RULES
  const obj = raw as Record<string, unknown>
  const version = typeof obj.version === 'number' && Number.isSafeInteger(obj.version) && obj.version >= 0
    ? obj.version
    : 0
  if (version === 0) return EMPTY_LIVE_PARSER_RULES

  const templateAdapters: BankAdapter[] = []
  const templateDetectRules: Array<{ id: string; patterns: RegExp[] }> = []

  if (Array.isArray(obj.templateAdapters)) {
    const seenIds = new Set<string>()
    for (const item of obj.templateAdapters.slice(0, MAX_TEMPLATES)) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue
      const tpl = item as Partial<DeclarativeBankTemplate>
      const id = typeof tpl.id === 'string' && /^[a-z0-9_-]{2,32}$/.test(tpl.id) ? tpl.id : ''
      const bank = typeof tpl.bank === 'string' ? tpl.bank.trim().slice(0, 60) : ''
      const accountLabel = typeof tpl.accountLabel === 'string' ? tpl.accountLabel.trim().slice(0, 60) : bank
      const numberFormat = tpl.numberFormat === 'tr' || tpl.numberFormat === 'en' ? tpl.numberFormat : null
      const creditSign =
        tpl.creditSign === 'trailing-minus' ||
        tpl.creditSign === 'trailing-plus' ||
        tpl.creditSign === 'leading-minus' ||
        tpl.creditSign === 'leading-plus' ||
        tpl.creditSign === 'paren-minus'
          ? tpl.creditSign
          : null
      const detectPatterns = compilePatternList(tpl.detectPatterns)
      if (!id || seenIds.has(id) || !bank || !numberFormat || !creditSign || !detectPatterns.length) continue
      seenIds.add(id)
      const validated: DeclarativeBankTemplate = {
        id,
        bank,
        accountLabel,
        detectPatterns: tpl.detectPatterns as string[],
        numberFormat,
        creditSign,
        debtPattern: typeof tpl.debtPattern === 'string' ? tpl.debtPattern : undefined,
        previousBalancePattern: typeof tpl.previousBalancePattern === 'string' ? tpl.previousBalancePattern : undefined,
        cutDatePattern: typeof tpl.cutDatePattern === 'string' ? tpl.cutDatePattern : undefined,
        dueDatePattern: typeof tpl.dueDatePattern === 'string' ? tpl.dueDatePattern : undefined,
        ignoreLinePatterns: Array.isArray(tpl.ignoreLinePatterns) ? (tpl.ignoreLinePatterns as string[]) : undefined,
        paymentPatterns: Array.isArray(tpl.paymentPatterns) ? (tpl.paymentPatterns as string[]) : undefined,
      }
      templateAdapters.push(buildTemplateAdapter(validated, detectPatterns))
      templateDetectRules.push({ id, patterns: detectPatterns })
    }
  }

  return {
    version,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt.slice(0, 40) : undefined,
    ebcdicByteOverrides: parseEbcdicOverrides(obj.ebcdicByteOverrides),
    extraPaymentPatterns: compilePatternList(obj.extraPaymentPatterns),
    extraRewardOnlyPatterns: compilePatternList(obj.extraRewardOnlyPatterns),
    extraIgnoreLinePatterns: compilePatternList(obj.extraIgnoreLinePatterns),
    templateAdapters,
    templateDetectRules,
  }
}

let activeRules: LiveParserRules = EMPTY_LIVE_PARSER_RULES
const listeners = new Set<(rules: LiveParserRules) => void>()

export function getLiveParserRules(): LiveParserRules {
  return activeRules
}

export function setLiveParserRules(rules: LiveParserRules): void {
  activeRules = rules
  setEbcdicRuntimeOverrides(rules.ebcdicByteOverrides)
  for (const listener of listeners) listener(activeRules)
}

export function subscribeLiveParserRules(listener: (rules: LiveParserRules) => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
