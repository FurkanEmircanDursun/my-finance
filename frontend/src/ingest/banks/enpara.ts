import { parseTrAmount, type Money } from '../../core/money'
import { parseSlashDate, type DayKey } from '../../core/date'
import { fold } from '../../core/text'
import { splitBilledTag, splitRewardTags, stripBilledTag } from '../columns'
import { hasUnrecognisedRowDate, parseStatementRowDate, STATEMENT_ROW } from '../rowDate'
import type { AdapterOutput, BankAdapter, RawRow } from './types'
import { PAYMENT_PATTERNS, readForeignAmount, resolvePeriodStart, stripForeignNote } from './types'
import { emptySummary, type IgnoredRow, type Installment, type StatementSummary, type TxKind } from '../../domain/types'

/**
 * Enpara Bank A.Ş. Kredi Kartı Ekstresi lines:
 *
 *   07/11/2026 Ödeme - Enpara.com Cep Şubesi - 25.248,83 TL
 *   23/10/2026 COINFLOW*MERCHANT- kapanan kart (83,95 USD) - 4.246,82 TL
 *   29/11/2026 Vadesiz TL hesaba artı bakiye transferi 3.197,90 TL
 *   04/09/2026 TRENDYOL.COM ISTANBUL TR (2.236,10 TL) 3/3 745,35 TL
 *   05/09/2026 TRENDYOL.COM ISTANBUL (iade) 3/3 - 805,30 TL
 *
 * Notes:
 * - Credits (card payments and refunds) print a leading minus, typically with a
 *   space before the figure (`- 25.248,83 TL`).
 * - Statement debt (`Ekstre borcu`) may be negative when overpaid/refunded.
 * - Virtual-card sub-sections carry a heading ("5269 11** **** 5489 numaralı
 *   sanal kredi kartınızla yapılan işlemler") that is ignored as non-dated text.
 */

const TR_NUM = String.raw`(?:\d{1,3}(?:\.\d{3})*|\d+),\d{2}`
const TRAILING_AMOUNT_RE = new RegExp(String.raw`^(.*?)\s+(?:(-\s*)?(${TR_NUM}))(?:\s*TL)?$`, 'i')
const INSTALLMENT_TAIL_RE = /(?:^|\s)(\d{1,2})\/(\d{1,2})$/
const PRINCIPAL_PAREN_RE = new RegExp(String.raw`\(\s*(${TR_NUM})\s*TL\s*\)\s*$`, 'i')
const SURPLUS_TRANSFER_RE = /\bARTI\s+BAKIYE\s+TRANSFERI\b/

const CUT_DATE_RE = /(?<!SONRAKI\s+)EKSTRE\s+TARIHI\s*:?\s*(\d{2}[./]\d{2}[./]\d{4})/
const DUE_DATE_RE = /(?<!SONRAKI\s+)SON\s+ODEME\s+TARIHI\s*:?\s*(\d{2}[./]\d{2}[./]\d{4})/

function detect(text: string): number {
  const folded = fold(text)
  const dates = text.match(/\b\d{2}[./]\d{2}[./]\d{4}\b/g)?.length ?? 0
  if (dates < 2) return 0

  let score = Math.min(0.3, dates / 30)
  if (/\bENPARA\s+BANK\b|\bENPARA\.COM\b/.test(folded)) score += 0.55
  if (/\bEKSTRE\s+BORCU\b/.test(folded) && /\bEKSTRE\s+TARIHI\b/.test(folded)) score += 0.15
  if (/\bBIR\s+ONCEKI\s+EKSTRE\s+BAKIYENIZ\b/.test(folded)) score += 0.1
  return Math.min(1, score)
}

function readSummary(text: string): {
  summary: StatementSummary
  printedCharges: Money | null
  printedPayments: Money | null
} {
  const folded = fold(text).replace(/\r/g, '')
  const summary = emptySummary()
  const SIGNED_AMOUNT = String.raw`(?:-\s*${TR_NUM}|${TR_NUM})`

  const parseSigned = (raw: string): Money => {
    const neg = raw.trim().startsWith('-')
    const mag = Math.abs(parseTrAmount(raw))
    return neg ? -mag : mag
  }

  const money = (re: RegExp): Money | null => {
    const m = re.exec(folded)
    return m ? parseSigned(m[1]) : null
  }

  summary.totalDebt = money(new RegExp(String.raw`\bEKSTRE\s+BORCU\s*:?\s*(${SIGNED_AMOUNT})`))
  summary.previousBalance = money(new RegExp(String.raw`BIR\s+ONCEKI\s+EKSTRE\s+BAKIYENIZ\s*:?\s*(${SIGNED_AMOUNT})`))
  summary.minPayment = money(new RegExp(String.raw`MINIMUM\s+ODEME\s+TUTARI\s*:?\s*(${SIGNED_AMOUNT})`))
  summary.creditLimit = money(new RegExp(String.raw`(?<!KULLANILABILIR\s+)KART\s+LIMITI\s*:?\s*(${SIGNED_AMOUNT})`))
  summary.availableLimit = money(new RegExp(String.raw`KULLANILABILIR\s+KART\s+LIMITI\s*:?\s*(${SIGNED_AMOUNT})`))

  const rate = /ALISVERIS[\s\S]{0,160}?\bAYLIK\s+%\s*(\d{1,2}[.,]\d{1,2})/.exec(folded)
  if (rate) summary.interestMonthly = Number.parseFloat(rate[1].replace(',', '.'))

  const nextDates = /BIR\s+SONRAKI\s+EKSTRENIZIN\s+TARIHI\s*(\d{2}[./]\d{2}[./]\d{4})[^\n]*?SON\s+ODEME\s+TARIHI\s+ISE\s*(\d{2}[./]\d{2}[./]\d{4})/.exec(
    folded,
  )
  if (nextDates) {
    summary.nextCutDate = parseSlashDate(nextDates[1])
    summary.nextDueDate = parseSlashDate(nextDates[2])
  }

  // Enpara prints a 6-figure equation row right under the cover equation:
  //   prev  payments  spending+installments  cashAdvance/surplusTransfer  fees  totalDebt
  let printedCharges: Money | null = null
  let printedPayments: Money | null = null
  const eqMatch = new RegExp(
    String.raw`FAIZ,\s*VERGILER,[\s\S]{0,80}?EKSTRE\s+BORCU\s*\n\s*(${SIGNED_AMOUNT})\s*TL\s+(${SIGNED_AMOUNT})\s*TL\s+(${SIGNED_AMOUNT})\s*TL\s+(${SIGNED_AMOUNT})\s*TL\s+(${SIGNED_AMOUNT})\s*TL\s+(${SIGNED_AMOUNT})\s*TL`,
  ).exec(folded)
  if (eqMatch) {
    const prevVal = parseSigned(eqMatch[1])
    const payVal = parseSigned(eqMatch[2])
    const spendVal = parseSigned(eqMatch[3])
    const cashVal = parseSigned(eqMatch[4])
    const feeVal = parseSigned(eqMatch[5])
    if (summary.previousBalance === null) summary.previousBalance = prevVal
    printedPayments = payVal
    printedCharges = spendVal + cashVal + feeVal
  }

  return { summary, printedCharges, printedPayments }
}

function parse(text: string): AdapterOutput {
  const rows: RawRow[] = []
  const ignored: IgnoredRow[] = []
  let skipped = 0
  let minDate: DayKey | null = null
  let minCurrentCycleDate: DayKey | null = null
  let maxDate: DayKey | null = null

  for (const rawLine of text.replace(/\r/g, '').split('\n')) {
    const trimmed = rawLine.trim()
    if (!trimmed) continue

    const { line } = splitRewardTags(trimmed)
    if (!line) continue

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

    const body = match[2]?.trim() ?? ''
    if (!body) continue

    let beforeAmount = ''
    let amountRaw = ''
    let credit = false

    const billed = splitBilledTag(body)
    if (billed) {
      beforeAmount = billed.before
      amountRaw = billed.token.replace(/\s*TL$/i, '').trim()
      if (amountRaw.startsWith('-')) {
        credit = true
        amountRaw = amountRaw.slice(1).trim()
      } else if (/(?:^|\s)-$/.test(beforeAmount)) {
        credit = true
        beforeAmount = beforeAmount.replace(/\s*-$/, '').trim()
      }
    } else {
      const m = TRAILING_AMOUNT_RE.exec(body)
      if (!m) {
        skipped++
        continue
      }
      beforeAmount = m[1].trim()
      credit = Boolean(m[2])
      amountRaw = m[3]
    }

    const amount = Math.abs(parseTrAmount(amountRaw))
    if (amount === 0) continue

    let description = beforeAmount
    let installment: Installment | null = null

    const instMatch = INSTALLMENT_TAIL_RE.exec(description)
    if (instMatch) {
      const current = Number(instMatch[1])
      const total = Number(instMatch[2])
      if (current > 0 && total > 0 && current <= total) {
        description = description.slice(0, instMatch.index).trim()
        let principal = 0
        const principalMatch = PRINCIPAL_PAREN_RE.exec(description)
        if (principalMatch) {
          principal = parseTrAmount(principalMatch[1])
          description = description.slice(0, principalMatch.index).trim()
        }
        installment = {
          current,
          total,
          ...(principal > 0 ? { principal } : {}),
        }
      }
    }

    const foreign = readForeignAmount(description)
    if (foreign) description = stripForeignNote(description)

    description = description.replace(/\s{2,}/g, ' ').trim()
    if (!description) {
      skipped++
      continue
    }

    const foldedDesc = fold(description)
    let kind: TxKind = credit ? 'refund' : 'expense'
    if (credit && PAYMENT_PATTERNS.test(foldedDesc)) kind = 'payment'

    const category = !credit && SURPLUS_TRANSFER_RE.test(foldedDesc) ? 'cash' : undefined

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
      raw: stripBilledTag(line),
      ...(foreign ? { foreign } : {}),
      ...(category ? { category } : {}),
    })
  }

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
    accountLabel: 'Enpara Kredi Kartı',
    summary,
    ...(printedTotals ? { printedTotals } : {}),
  }
}

export const enparaAdapter: BankAdapter = {
  id: 'enpara',
  bank: 'Enpara',
  detect,
  parse,
}
