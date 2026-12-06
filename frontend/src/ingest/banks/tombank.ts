import { parseAmountAuto, type Money } from '../../core/money'
import { parseSlashDate, type DayKey } from '../../core/date'
import { fold } from '../../core/text'
import { splitBilledTag, splitRewardTags, stripBilledTag } from '../columns'
import { hasUnrecognisedRowDate, parseStatementRowDate, STATEMENT_ROW } from '../rowDate'
import type { AdapterOutput, BankAdapter, RawRow } from './types'
import { PAYMENT_PATTERNS, resolvePeriodStart } from './types'
import { emptySummary, type IgnoredRow, type Installment, type StatementSummary, type TxKind } from '../../domain/types'

/**
 * T.O.M. Katılım Bankası A.Ş. (TOM Bank / Hadi Black) Kredi Kartı Ekstresi lines:
 *
 *   04/10/2026 YAGMUR GIDA ISTANBUL TU 623.00
 *   09/10/2026 Market Kampanyasi Yükleme Eylül +500.00
 *   09/10/2026 GALEN ECZANESI ECZ. NURISTANBUL
 *   TR
 *   438.00
 *   12/10/2026 ODEME ICIN TESEKKURLER +15,000.00
 *   05/11/2026 AKDI KAR PAYI 1,673.52
 *
 * Notes:
 * - Uses Anglo number grouping (`82,291.16`, `+15,000.00`).
 * - Credits (card payments and real TL campaign cashback credits) carry a
 *   leading `+` (or `-`) and reduce the printed statement debt.
 * - Long merchant lines frequently wrap onto a second line (e.g. `TR`, `TU`,
 *   `ODEME`) with the amount printed on the line immediately after.
 */

const AMOUNT_TOKEN_RE = /^[+-]?(?:\d{1,3}(?:,\d{3})+|\d{1,3}(?:\.\d{3})+|\d+)[.,]\d{2}$/
const INSTALLMENT_RE = /(?:^|\s)(\d{1,2})\/(\d{1,2})\s*\.?\s*taksit(?:\s|$)/i

const CUT_DATE_RE = /(?<!BIR\s+SONRAKI\s+)EKSTRE\s+KESIM\s+TARIHI\s*:?\s*(\d{2}[./]\d{2}[./]\d{4})/
const DUE_DATE_RE = /(?<!BIR\s+SONRAKI\s+)SON\s+ODEME\s+TARIHI\s*:?\s*(\d{2}[./]\d{2}[./]\d{4})/

const STOP_BUFFER_RE =
  /^(?:TOPLAM\b|TICARET\s+UNVANI|INTERNET\s+SITESI|SAYFA\s+NO|BIR\s+ONCEKI|KART\s+NUMARASI|EKSTRE\s+BORCU|ASGARI\s+ODEME|NAKIT\s+AVANS\s+ENFLASYON\s+FARKI\s+ORANI|HADI\s+BLACK\s+KREDI|ISLEM\s+TARIHI)/

function readAmount(token: string): { value: Money; credit: boolean } {
  const credit = token.startsWith('+') || token.startsWith('-')
  return { value: Math.abs(parseAmountAuto(token)), credit }
}

function detect(text: string): number {
  const folded = fold(text)
  const dates = text.match(/\b\d{2}[./]\d{2}[./]\d{4}\b/g)?.length ?? 0
  if (dates < 2) return 0

  let score = Math.min(0.3, dates / 30)
  if (/\bT\.?O\.?M\.?\s+KATILIM\s+BANKASI\b|\bHADITOMBANK\.COM\b|\bHADI\s+BLACK\s+KREDI\s+KARTI\b/.test(folded)) {
    score += 0.6
  } else if (/\bTOM\s*[•·-]?\s*BANK\b/.test(folded)) {
    score += 0.45
  }
  if (/\bEKSTRE\s+KESIM\s+TARIHI\b/.test(folded) && /\bEKSTRE\s+BORCU\b/.test(folded)) score += 0.15
  if (/\bAKDI\s+KAR\s+PAYI\b/.test(folded)) score += 0.05
  return Math.min(1, score)
}

function readSummary(text: string): {
  summary: StatementSummary
  printedCharges: Money | null
  printedPayments: Money | null
} {
  const folded = fold(text).replace(/\r/g, '')
  const summary = emptySummary()
  const NUM = String.raw`(-?(?:\d{1,3}(?:,\d{3})+|\d{1,3}(?:\.\d{3})+|\d+)[.,]\d{2})`

  const money = (re: RegExp): Money | null => {
    const m = re.exec(folded)
    return m ? parseAmountAuto(m[1]) : null
  }
  const date = (re: RegExp): DayKey | null => {
    const m = re.exec(folded)
    return m ? parseSlashDate(m[1]) : null
  }

  summary.totalDebt = money(new RegExp(String.raw`\bEKSTRE\s+BORCU\s*:?\s*${NUM}`))
  summary.previousBalance = money(new RegExp(String.raw`ONCEKI\s+DONEMDEN\s+DEVREDEN\s+TUTAR\s*:?\s*${NUM}`))
  summary.minPayment = money(new RegExp(String.raw`ASGARI\s+ODEME\s+TUTARI\s*:?\s*${NUM}`))
  summary.creditLimit = money(new RegExp(String.raw`KART\s+LIMITI\s*:?\s*${NUM}`))
  summary.cashAdvanceLimit = money(new RegExp(String.raw`NAKIT\s+AVANS\s+LIMITI\s*:?\s*${NUM}`))

  const rate = /AKDI\s+KAR\s+PAYI\s+ORANI[^%\n]*%\s*(\d{1,2}[.,]\d{1,2})/.exec(folded)
  if (rate) summary.interestMonthly = Number.parseFloat(rate[1].replace(',', '.'))

  summary.nextCutDate = date(/BIR\s+SONRAKI\s+EKSTRE\s+KESIM\s+TARIHI\s*:?\s*(\d{2}[./]\d{2}[./]\d{4})/)
  summary.nextDueDate = date(/BIR\s+SONRAKI\s+SON\s+ODEME\s+TARIHI\s*:?\s*(\d{2}[./]\d{2}[./]\d{4})/)

  // Page-2 summary equation:
  //   prev TL  payments TL  spending+installments TL  profitAndFees TL  totalDebt TL  minPayment TL
  let printedCharges: Money | null = null
  let printedPayments: Money | null = null
  const eq = new RegExp(
    String.raw`KAR\s+PAYI\s+VE[\s\S]{0,80}?ASGARI\s+ODEME[\s\S]{0,40}?TUTARI\s*\n\s*${NUM}\s*TL\s+${NUM}\s*TL\s+${NUM}\s*TL\s+${NUM}\s*TL\s+${NUM}\s*TL`,
  ).exec(folded)
  if (eq) {
    if (summary.previousBalance === null) summary.previousBalance = parseAmountAuto(eq[1])
    printedPayments = parseAmountAuto(eq[2])
    printedCharges = parseAmountAuto(eq[3]) + parseAmountAuto(eq[4])
  }

  return { summary, printedCharges, printedPayments }
}

interface PendingBuffered {
  date: DayKey
  description: string
  rawLines: string[]
}

function parse(text: string): AdapterOutput {
  const rows: RawRow[] = []
  const ignored: IgnoredRow[] = []
  let skipped = 0
  let minDate: DayKey | null = null
  let minCurrentCycleDate: DayKey | null = null
  let maxDate: DayKey | null = null
  let pending: PendingBuffered | null = null

  const emitRow = (date: DayKey, rawDesc: string, amountToken: string, rawLine: string) => {
    let description = rawDesc
    let installment: Installment | null = null

    const instMatch = INSTALLMENT_RE.exec(description)
    if (instMatch) {
      const current = Number(instMatch[1])
      const total = Number(instMatch[2])
      if (current > 0 && total > 0 && current <= total) {
        installment = { current, total }
        description = description.replace(instMatch[0], ' ')
      }
    }

    description = description.replace(/\s{2,}/g, ' ').trim()
    if (!description) {
      skipped++
      return
    }

    const { value: amount, credit } = readAmount(amountToken)
    if (amount === 0) return

    let kind: TxKind = credit ? 'refund' : 'expense'
    if (credit && PAYMENT_PATTERNS.test(fold(description))) kind = 'payment'

    if (!minDate || date < minDate) minDate = date
    if ((!installment || installment.current <= 1) && (!minCurrentCycleDate || date < minCurrentCycleDate)) {
      minCurrentCycleDate = date
    }
    if (!maxDate || date > maxDate) maxDate = date

    rows.push({
      date,
      description,
      amount,
      kind,
      installment,
      raw: stripBilledTag(rawLine),
    })
  }

  const flushIncompletePending = () => {
    if (pending) {
      skipped++
      pending = null
    }
  }

  for (const rawLine of text.replace(/\r/g, '').split('\n')) {
    const trimmed = rawLine.trim()
    if (!trimmed) continue

    const { line } = splitRewardTags(trimmed)
    if (!line) continue

    const match = STATEMENT_ROW.exec(line)
    if (!match) {
      if (hasUnrecognisedRowDate(line)) {
        flushIncompletePending()
        skipped++
        continue
      }

      if (pending) {
        const foldedLine = fold(line)
        if (STOP_BUFFER_RE.test(foldedLine)) {
          flushIncompletePending()
          continue
        }
        const parts = line.split(/\s+/).filter(Boolean)
        const last = parts[parts.length - 1]
        if (parts.length === 1 && AMOUNT_TOKEN_RE.test(last)) {
          emitRow(pending.date, pending.description, last, [...pending.rawLines, line].join(' '))
          pending = null
          continue
        }
        if (parts.length >= 2 && AMOUNT_TOKEN_RE.test(last)) {
          const fullDesc = `${pending.description} ${parts.slice(0, -1).join(' ')}`
          emitRow(pending.date, fullDesc, last, [...pending.rawLines, line].join(' '))
          pending = null
          continue
        }
        if (line.length <= 50) {
          pending.description = `${pending.description} ${line}`
          pending.rawLines.push(line)
          continue
        }
        flushIncompletePending()
      }
      continue
    }

    flushIncompletePending()

    const date = parseStatementRowDate(match[1])
    if (!date) {
      skipped++
      continue
    }

    const body = match[2]?.trim() ?? ''
    if (!body) continue

    const billed = splitBilledTag(body)
    if (billed && AMOUNT_TOKEN_RE.test(billed.token)) {
      emitRow(date, billed.before, billed.token, line)
      continue
    }

    const parts = body.split(/\s+/).filter(Boolean)
    const last = parts[parts.length - 1]
    if (parts.length >= 2 && AMOUNT_TOKEN_RE.test(last)) {
      emitRow(date, parts.slice(0, -1).join(' '), last, line)
    } else {
      // Wrapped TOM Bank description: wait for continuation line(s) + amount line.
      pending = { date, description: body, rawLines: [line] }
    }
  }

  flushIncompletePending()

  const folded = fold(text)
  const cutMatch = CUT_DATE_RE.exec(folded)
  const dueMatch = DUE_DATE_RE.exec(folded)
  const { summary, printedCharges, printedPayments } = readSummary(text)

  const totalRefunds = rows
    .filter((row) => row.kind === 'refund')
    .reduce((sum, row) => sum + row.amount, 0)

  let printedTotals: AdapterOutput['printedTotals']
  if (printedCharges !== null && printedPayments !== null) {
    printedTotals = {
      charges: printedCharges,
      payments: printedPayments,
      ...(totalRefunds > 0 ? { paymentLikeRefunds: totalRefunds } : {}),
    }
  }

  const periodEnd = (cutMatch ? parseSlashDate(cutMatch[1]) : null) ?? maxDate
  const isHadiBlack = /\bHADI\s+BLACK\b/i.test(text)
  const isHadi = /\bHADI\b/i.test(text)

  return {
    rows,
    skipped,
    ignored,
    periodStart: resolvePeriodStart({
      printed: null,
      earliestRow: minCurrentCycleDate ?? minDate,
      periodEnd,
    }),
    periodEnd,
    dueDate: dueMatch ? parseSlashDate(dueMatch[1]) : null,
    accountLabel: isHadiBlack ? 'TOM Bank Hadi Black' : isHadi ? 'TOM Bank Hadi' : 'TOM Bank',
    summary,
    ...(printedTotals ? { printedTotals } : {}),
  }
}

export const tombankAdapter: BankAdapter = {
  id: 'tombank',
  bank: 'TOM Bank',
  detect,
  parse,
}
