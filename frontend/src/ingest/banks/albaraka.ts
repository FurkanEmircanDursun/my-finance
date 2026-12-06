import { parseTrAmount, type Money } from '../../core/money'
import { parseAnyDate, type DayKey } from '../../core/date'
import { fold } from '../../core/text'
import { splitBilledTag, splitRewardTags, stripBilledTag } from '../columns'
import { hasUnrecognisedRowDate, parseStatementRowDate, STATEMENT_ROW } from '../rowDate'
import type { AdapterOutput, BankAdapter, RawRow } from './types'
import { PAYMENT_PATTERNS, REWARD_ONLY_PATTERNS, resolvePeriodStart } from './types'
import { emptySummary, type IgnoredRow, type Installment, type StatementSummary, type TxKind } from '../../domain/types'

/**
 * Albaraka Türk Katılım Bankası A.Ş. World Kredi Kartı Ekstresi lines:
 *
 *   30 Ekim 2026 ÖDEME İÇİN TEŞEKKÜR EDERİZ +19.104,25
 *   10 Kasım 2026 ASIL GURME GIDA ISTANBUL TR 80,00
 *   24 Kasım 2026 PAYTR. /EMINEVIM ISTANBUL TU
 *   52500,00 TL'LİK İŞLEMİN 6/6 TAKSİTİ
 *   8.750,00 0/0,00
 *
 * Notes:
 * - Cover and row dates use Turkish long month names (`25 Kasım 2026`).
 * - Credits (payments and refunds) carry a leading `+` (or `-`).
 * - Instalment rows may place the `<principal> TL'LİK İŞLEMİN c/t TAKSİTİ` note
 *   and the `<amount> <remCount>/<remAmount>` columns on lines immediately below
 *   the dated merchant line, or inline on a single line.
 */

const TR_AMOUNT_RE = /^[+-]?(?:\d{1,3}(?:\.\d{3})*|\d+),\d{2}$/
const REMAINING_PAIR_RE = /^\d{1,2}\/(?:\d{1,3}(?:\.\d{3})*|\d+),\d{2}$/
const INST_SUBLINE_RE = /([\d.]+,\d{2})\s*TL'?L[İI]K\s+[İI][ŞS]LEM[İI]N\s+(\d{1,2})\/(\d{1,2})\s*TAKS[İI]T[İI]/i
const DATE_VALUE = String.raw`(\d{1,2}\s+(?:OCAK|SUBAT|MART|NISAN|MAYIS|HAZIRAN|TEMMUZ|AGUSTOS|EYLUL|EKIM|KASIM|ARALIK)\s+\d{4}|\d{2}[./]\d{2}[./]\d{4})`

const CUT_DATE_RE = new RegExp(String.raw`(?<!BIR\s+SONRAKI\s+)HESAP\s+KESIM\s+TARIHI\s*:?\s*${DATE_VALUE}`)
const DUE_DATE_RE = new RegExp(String.raw`(?<!BIR\s+SONRAKI\s+)SON\s+ODEME\s+TARIHI\s*:?\s*${DATE_VALUE}`)

const STOP_BUFFER_RE =
  /^(?:HARCAMA\s+TOPLAMI|DEVREDEN\s+BAKIYE|WORLDPUAN\b|EK\s+KARTLARINIZA|ALBARAKA\s+TURK|KREDI\s+KARTI\s+EKSTRENIZ|HESAP\s+OZETI\s+VE|DIGER\s+ACIKLAMALAR|BUYUK\s+MUKELLEFLER|ISLEM\s+TARIHI)/

function readAmount(token: string): { value: Money; credit: boolean } {
  const credit = token.startsWith('+') || token.startsWith('-')
  return { value: Math.abs(parseTrAmount(token)), credit }
}

function detect(text: string): number {
  const folded = fold(text)
  const trDates = folded.match(/\b\d{1,2}\s+(?:OCAK|SUBAT|MART|NISAN|MAYIS|HAZIRAN|TEMMUZ|AGUSTOS|EYLUL|EKIM|KASIM|ARALIK)\s+\d{4}\b/g)?.length ?? 0
  const slashDates = text.match(/\b\d{2}[./]\d{2}[./]\d{4}\b/g)?.length ?? 0
  if (trDates + slashDates < 2) return 0

  let score = Math.min(0.3, (trDates + slashDates) / 25)
  if (/\bALBARAKA\s+TURK\b|\bALBARAKA\.COM\.TR\b|\bALO\s+ALBARAKA\b/.test(folded)) score += 0.55
  if (/\bALBARAKA\b/.test(folded)) score += 0.1
  if (/\bWORLDPUAN\s+BILGILERINIZ\b|\bHARCAMA\s+TOPLAMI\b/.test(folded)) score += 0.1
  return Math.min(1, score)
}

function readSummary(text: string): {
  summary: StatementSummary
  printedCharges: Money | null
  printedPayments: Money | null
} {
  const folded = fold(text).replace(/\r/g, '')
  const summary = emptySummary()
  const AMOUNT = String.raw`([+-]?(?:\d{1,3}(?:\.\d{3})*|\d+),\d{2})`

  const money = (re: RegExp): Money | null => {
    const m = re.exec(folded)
    return m ? parseTrAmount(m[1]) : null
  }
  const date = (re: RegExp): DayKey | null => {
    const m = re.exec(folded)
    return m ? parseAnyDate(m[1]) : null
  }

  summary.totalDebt = money(new RegExp(String.raw`DONEM\s+BORCU(?:\s*\(TL\))?\s*:?\s*${AMOUNT}`))
  summary.previousBalance =
    money(new RegExp(String.raw`DEVIR\s+BAKIYESI\s*:?\s*${AMOUNT}`)) ??
    money(new RegExp(String.raw`DEVREDEN\s+BAKIYE[\s\S]{0,80}?${AMOUNT}`))
  summary.minPayment = money(new RegExp(String.raw`ASGARI\s+ODEME\s+TUTARI(?:\s*\(TL\))?\s*:?\s*${AMOUNT}`))
  summary.creditLimit =
    money(new RegExp(String.raw`KART\s+LIMITI(?:\s*\(TL\))?\s*:?\s*${AMOUNT}`)) ??
    money(new RegExp(String.raw`MUSTERI\s+LIMITI(?:\s*\(TL\))?\s*:?\s*${AMOUNT}`))

  const rate = /GECIKME\s+CEZASI\s+ORANI\s*:?\s*%?\s*(\d{1,2}[.,]\d{1,2})/.exec(folded)
  if (rate) summary.interestMonthly = Number.parseFloat(rate[1].replace(',', '.'))

  summary.nextCutDate = date(new RegExp(String.raw`BIR\s+SONRAKI\s+HESAP\s+KESIM\s+TARIHI\s*:?\s*${DATE_VALUE}`))
  summary.nextDueDate = date(new RegExp(String.raw`BIR\s+SONRAKI\s+SON\s+ODEME\s+TARIHI\s*:?\s*${DATE_VALUE}`))

  // Worldpuan equation: "3.096(15,48) + 0(0,00) - 0(0,00) = 3.096(15,48)"
  const wpEq = new RegExp(
    String.raw`[\d.]+\(\s*${AMOUNT}\s*\)\s*\+\s*[\d.]+\(\s*${AMOUNT}\s*\)\s*-\s*[\d.]+\(\s*${AMOUNT}\s*\)\s*=\s*[\d.]+\(\s*${AMOUNT}\s*\)`,
  ).exec(folded)
  if (wpEq) {
    summary.loyalty = {
      programme: 'Worldpuan',
      earned: parseTrAmount(wpEq[2]),
      spent: parseTrAmount(wpEq[3]),
      balance: parseTrAmount(wpEq[4]),
    }
  } else {
    const wpBalance = money(new RegExp(String.raw`KULLANILABILIR\s+WORLDPUAN(?:\s*\(TL\))?\s*:?\s*${AMOUNT}`))
    if (wpBalance !== null) {
      summary.loyalty = { programme: 'Worldpuan', earned: null, spent: null, balance: wpBalance }
    }
  }

  let printedCharges: Money | null = null
  let printedPayments: Money | null = null
  const eq = new RegExp(
    String.raw`DEVREDEN\s+BAKIYE[\s\S]{0,80}?DONEM\s+BORCUNUZ\s*\n\s*${AMOUNT}\s*\+\s*${AMOUNT}\s*-\s*${AMOUNT}\s*=\s*${AMOUNT}`,
  ).exec(folded)
  if (eq) {
    if (summary.previousBalance === null) summary.previousBalance = parseTrAmount(eq[1])
    printedCharges = parseTrAmount(eq[2])
    printedPayments = parseTrAmount(eq[3])
  }

  return { summary, printedCharges, printedPayments }
}

interface PendingBuffered {
  date: DayKey
  description: string
  installment: Installment | null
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
  let lastEmitted: RawRow | null = null

  const emitRow = (
    date: DayKey,
    rawDesc: string,
    amountToken: string,
    installment: Installment | null,
    rawLine: string,
    rewards: string[],
    billedTagged: boolean,
  ): RawRow | null => {
    const description = rawDesc.replace(/\s{2,}/g, ' ').trim()
    if (!description) {
      skipped++
      return null
    }
    const { value: amount, credit } = readAmount(amountToken)
    if (!billedTagged && REWARD_ONLY_PATTERNS.test(description)) {
      ignored.push({
        date,
        description,
        amount,
        reason: credit ? 'reward-spent' : 'campaign',
        raw: rawLine,
      })
      return null
    }
    if (amount === 0) return null

    let kind: TxKind = credit ? 'refund' : 'expense'
    if (credit && PAYMENT_PATTERNS.test(fold(description))) kind = 'payment'

    if (!minDate || date < minDate) minDate = date
    if ((!installment || installment.current <= 1) && (!minCurrentCycleDate || date < minCurrentCycleDate)) {
      minCurrentCycleDate = date
    }
    if (!maxDate || date > maxDate) maxDate = date

    const reward = rewards.length && !rewards[0].startsWith('-') ? Math.abs(parseTrAmount(rewards[0])) : 0
    const row: RawRow = {
      date,
      description,
      amount,
      kind,
      installment,
      raw: stripBilledTag(rawLine),
      ...(reward > 0 ? { reward } : {}),
    }
    rows.push(row)
    return row
  }

  const flushIncompletePending = () => {
    if (pending) {
      skipped++
      pending = null
    }
  }

  const peelTrailingColumns = (parts: string[], rewards: string[]): string | null => {
    const copy = [...parts]
    // Peel optional trailing `remainingCount/remainingAmount` (`0/0,00`) and optional Worldpuan integer/decimal.
    while (copy.length >= 2) {
      const tail = copy[copy.length - 1]
      if (REMAINING_PAIR_RE.test(tail)) {
        copy.pop()
        continue
      }
      if (!rewards.length && copy.length >= 3 && TR_AMOUNT_RE.test(tail) && TR_AMOUNT_RE.test(copy[copy.length - 2])) {
        rewards.push(copy.pop()!)
        continue
      }
      break
    }
    return copy.length >= 1 && TR_AMOUNT_RE.test(copy[copy.length - 1]) ? copy[copy.length - 1] : null
  }

  for (const rawLine of text.replace(/\r/g, '').split('\n')) {
    const trimmed = rawLine.trim()
    if (!trimmed) continue

    const { line, rewards } = splitRewardTags(trimmed)
    if (!line) continue

    const match = STATEMENT_ROW.exec(line)
    if (!match) {
      if (hasUnrecognisedRowDate(line)) {
        flushIncompletePending()
        lastEmitted = null
        skipped++
        continue
      }

      const foldedLine = fold(line)

      // Check instalment sub-line: "52500,00 TL'LİK İŞLEMİN 6/6 TAKSİTİ"
      const instSub = INST_SUBLINE_RE.exec(line)
      if (instSub) {
        const principal = parseTrAmount(instSub[1])
        const current = Number(instSub[2])
        const total = Number(instSub[3])
        const inst: Installment | null =
          current > 0 && total > 0 && current <= total
            ? { current, total, ...(principal > 0 ? { principal } : {}) }
            : null
        if (pending && inst) {
          pending.installment = inst
          pending.rawLines.push(line)
          continue
        }
        if (lastEmitted && !lastEmitted.installment && inst) {
          lastEmitted.installment = inst
          continue
        }
      }

      if (pending) {
        if (STOP_BUFFER_RE.test(foldedLine)) {
          flushIncompletePending()
          continue
        }
        const parts = line.split(/\s+/).filter(Boolean)
        const amountTok = peelTrailingColumns(parts, rewards)
        if (amountTok && parts[0] === amountTok) {
          // Pure amount (+ optional kalan taksit/tutar) line completes the buffered row.
          lastEmitted = emitRow(
            pending.date,
            pending.description,
            amountTok,
            pending.installment,
            [...pending.rawLines, line].join(' '),
            rewards,
            false,
          )
          pending = null
          continue
        }
        if (line.length <= 60 && !TR_AMOUNT_RE.test(line)) {
          pending.description = `${pending.description} ${line}`
          pending.rawLines.push(line)
          continue
        }
        flushIncompletePending()
      }

      lastEmitted = null
      continue
    }

    flushIncompletePending()
    lastEmitted = null

    const date = parseStatementRowDate(match[1])
    if (!date) {
      skipped++
      continue
    }

    const body = match[2]?.trim() ?? ''
    if (!body) continue

    const billed = splitBilledTag(body)
    if (billed && TR_AMOUNT_RE.test(billed.token)) {
      lastEmitted = emitRow(date, billed.before, billed.token, null, line, rewards, true)
      continue
    }

    const parts = body.split(/\s+/).filter(Boolean)
    const localRewards = [...rewards]
    // Peel trailing `0/0,00` and optional reward column before locating amount.
    while (parts.length >= 2) {
      const tail = parts[parts.length - 1]
      if (REMAINING_PAIR_RE.test(tail)) {
        parts.pop()
        continue
      }
      if (
        !localRewards.length &&
        parts.length >= 3 &&
        TR_AMOUNT_RE.test(tail) &&
        TR_AMOUNT_RE.test(parts[parts.length - 2])
      ) {
        localRewards.push(parts.pop()!)
        continue
      }
      break
    }

    const last = parts[parts.length - 1]
    if (parts.length >= 2 && TR_AMOUNT_RE.test(last)) {
      lastEmitted = emitRow(date, parts.slice(0, -1).join(' '), last, null, line, localRewards, false)
    } else {
      // Multi-line Albaraka row: merchant is on this line; instalment/amount follows.
      pending = { date, description: body, installment: null, rawLines: [line] }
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

  const periodEnd = (cutMatch ? parseAnyDate(cutMatch[1]) : null) ?? maxDate
  const isWorld = /\bWORLD\b/i.test(text)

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
    dueDate: dueMatch ? parseAnyDate(dueMatch[1]) : null,
    accountLabel: isWorld ? 'Albaraka World' : 'Albaraka Türk',
    summary,
    ...(printedTotals ? { printedTotals } : {}),
  }
}

export const albarakaAdapter: BankAdapter = {
  id: 'albaraka',
  bank: 'Albaraka Türk',
  detect,
  parse,
}
