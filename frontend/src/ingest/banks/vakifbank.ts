import { parseTrAmount, type Money } from '../../core/money'
import { parseSlashDate, type DayKey } from '../../core/date'
import { fold } from '../../core/text'
import { splitBilledTag, splitRewardTags, stripBilledTag } from '../columns'
import { hasUnrecognisedRowDate, parseStatementRowDate, STATEMENT_ROW } from '../rowDate'
import type { AdapterOutput, BankAdapter, RawRow } from './types'
import { PAYMENT_PATTERNS, REWARD_ONLY_PATTERNS, resolvePeriodStart } from './types'
import {
  emptySummary, type IgnoredReason, type IgnoredRow, type Installment, type StatementSummary, type TxKind,
} from '../../domain/types'

/**
 * VakıfBank World Kredi Kartı Hesap Özeti (TL) lines:
 *
 *   25.10.2026 ÖNCEKİ DÖNEM HESAP ÖZETİ BAKİYENİZ 7.270,90
 *   04.10.2026 MINAR MOBILYA 2. Taksit 1.069,50 3x1.069,50
 *   30.10.2026 ÖDEMENİZ İÇİN TEŞEKKÜRLER +7.270,90
 *   01.11.2026 GÜZ KİTAPÇILIK 2. Taksit 6.000,00 1x6.000,00
 *
 * Notes:
 * - The carry-over balance line carries the prior cut date; it must be skipped
 *   so it is not double-counted as a current-cycle expense.
 * - Credits (payments and refunds) carry a leading `+` (or `-`).
 * - Instalments show `<current>. Taksit` in the description and `<remaining>x<amount>`
 *   in the KALAN TAKSİT column, so total instalments = `current + remaining`.
 */

const AMOUNT_TOKEN_RE = /^[+-]?(?:\d{1,3}(?:\.\d{3})*|\d+),\d{2}$/
const REMAINING_INST_RE = /^(\d{1,2})x(?:\d{1,3}(?:\.\d{3})*|\d+),\d{2}$/i
const CURRENT_TAKSIT_RE = /(?:^|\s)(\d{1,2})\.\s*taksit(?:\s|$)/i
const SLASH_TAKSIT_RE = /(?:^|\s)(\d{1,2})\/(\d{1,2})\s*\.?\s*taksit(?:\s|$)/i
const PRIOR_BALANCE_ROW_RE = /^ONCEKI\s+DONEM\s+HESAP\s+OZETI\s+BAKIYENIZ\b/

const CUT_DATE_RE = /(?<!BIR\s+SONRAKI\s+)HESAP\s+KESIM\s+TARIHI\s*:?\s*(\d{2}[./]\d{2}[./]\d{4})/
const DUE_DATE_RE = /(?<!BIR\s+SONRAKI\s+)SON\s+ODEME\s+TARIHI\s*:?\s*(\d{2}[./]\d{2}[./]\d{4})/

function readAmount(token: string): { value: Money; credit: boolean } {
  const credit = token.startsWith('+') || token.startsWith('-')
  return { value: Math.abs(parseTrAmount(token)), credit }
}

function detect(text: string): number {
  const folded = fold(text)
  const dates = text.match(/\b\d{2}[./]\d{2}[./]\d{4}\b/g)?.length ?? 0
  if (dates < 2) return 0

  let score = Math.min(0.3, dates / 30)
  if (/\bVAKIFBANK\b|\bTURKIYE\s+VAKIFLAR\s+BANKASI\b|\bVAKIFKART\.COM\.TR\b/.test(folded)) score += 0.55
  if (/\bWORLDPUAN\b/.test(folded) && /\bDONEM\s+BORCUNUZ\b/.test(folded)) score += 0.15
  if (/\bVB\s+MUSTERI\s+NO\b/.test(folded)) score += 0.1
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
    return m ? parseSlashDate(m[1]) : null
  }

  summary.totalDebt = money(new RegExp(String.raw`DONEM\s+BORCUNUZ\s*:?\s*${AMOUNT}`))
  summary.previousBalance =
    money(new RegExp(String.raw`ONCEKI\s+HESAP\s+BAKIYESI\s*:?\s*${AMOUNT}`)) ??
    money(new RegExp(String.raw`ONCEKI\s+DONEM\s+HESAP\s+OZETI\s+BAKIYENIZ\s*:?\s*${AMOUNT}`))
  summary.minPayment = money(new RegExp(String.raw`ASGARI\s+ODEME\s+TUTARI\s*:?\s*${AMOUNT}`))
  summary.creditLimit = money(new RegExp(String.raw`LIMITINIZ\s*:?\s*${AMOUNT}`))

  const rate = /AKDI\s+FAIZ\s+ORANI\s*:?\s*%\s*(\d{1,2}[.,]\d{1,2})/.exec(folded)
  if (rate) summary.interestMonthly = Number.parseFloat(rate[1].replace(',', '.'))

  summary.nextCutDate = date(/BIR\s+SONRAKI\s+HESAP\s+KESIM\s+TARIHI\s*:?\s*(\d{2}[./]\d{2}[./]\d{4})/)
  summary.nextDueDate = date(/BIR\s+SONRAKI\s+SON\s+ODEME\s+TARIHI\s*:?\s*(\d{2}[./]\d{2}[./]\d{4})/)

  // ÖDÜL BİLGİLERİNİZ table: Devreden | Bu Dönem Kazanılan | Bu Dönem Kullanılan | Worldpuan(TL)
  const rewardTable = new RegExp(
    String.raw`WORLDPUAN\s*\(TL\)\s*\n\s*${AMOUNT}\s+${AMOUNT}\s+${AMOUNT}\s+${AMOUNT}`,
  ).exec(folded)
  if (rewardTable) {
    summary.loyalty = {
      programme: 'Worldpuan',
      earned: parseTrAmount(rewardTable[2]),
      spent: parseTrAmount(rewardTable[3]),
      balance: parseTrAmount(rewardTable[4]),
    }
  }

  const cycleSpend = money(new RegExp(String.raw`DONEM\s+ICI\s+ISLEMLER\s*:?\s*${AMOUNT}`))
  const cycleFees = money(new RegExp(String.raw`TOPLAM\s+FAIZ\s+VE\s+UCRETLER\s*:?\s*${AMOUNT}`))
  const cyclePaymentsRaw = new RegExp(String.raw`(?<!ASGARI\s+)ODEMELER\s*:?\s*${AMOUNT}`).exec(folded)
  const printedCharges = cycleSpend !== null ? cycleSpend + (cycleFees ?? 0) : null
  const printedPayments = cyclePaymentsRaw ? Math.abs(parseTrAmount(cyclePaymentsRaw[1])) : null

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

    const { line, rewards } = splitRewardTags(trimmed)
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

    if (PRIOR_BALANCE_ROW_RE.test(fold(body))) continue

    const billed = splitBilledTag(body)
    let description = ''
    let amountToken = ''
    let remainingInstallments: number | null = null

    if (billed && AMOUNT_TOKEN_RE.test(billed.token)) {
      description = billed.before
      amountToken = billed.token
      for (const tok of billed.after.split(/\s+/).filter(Boolean)) {
        const rem = REMAINING_INST_RE.exec(tok)
        if (rem) remainingInstallments = Number(rem[1])
      }
    } else if (!billed) {
      const parts = body.split(/\s+/).filter(Boolean)
      // Peel optional trailing Worldpuan and KALAN TAKSİT (`3x1.069,50`) tokens from the right.
      while (parts.length >= 2) {
        const tail = parts[parts.length - 1]
        const rem = REMAINING_INST_RE.exec(tail)
        if (rem) {
          remainingInstallments = Number(rem[1])
          parts.pop()
          continue
        }
        // If two amounts remain at the end (TUTAR + WORLDPUAN), peel the rightmost as reward.
        if (
          !rewards.length &&
          parts.length >= 3 &&
          AMOUNT_TOKEN_RE.test(tail) &&
          AMOUNT_TOKEN_RE.test(parts[parts.length - 2])
        ) {
          rewards.push(parts.pop()!)
          continue
        }
        break
      }

      const last = parts[parts.length - 1]
      if (parts.length >= 2 && AMOUNT_TOKEN_RE.test(last)) {
        amountToken = last
        description = parts.slice(0, -1).join(' ')
      } else if (rewards.length && body) {
        const rewardToken = rewards[0]
        const reason: IgnoredReason = rewardToken.startsWith('-') ? 'reward-spent' : 'reward-earned'
        ignored.push({
          date,
          description: body,
          amount: Math.abs(parseTrAmount(rewardToken)),
          reason,
          raw: line,
        })
        continue
      } else {
        skipped++
        continue
      }
    } else {
      skipped++
      continue
    }

    let installment: Installment | null = null
    const slashInst = SLASH_TAKSIT_RE.exec(description)
    if (slashInst) {
      const current = Number(slashInst[1])
      const total = Number(slashInst[2])
      if (current > 0 && total > 0 && current <= total) {
        installment = { current, total }
        description = description.replace(slashInst[0], ' ')
      }
    } else {
      const curInst = CURRENT_TAKSIT_RE.exec(description)
      if (curInst) {
        const current = Number(curInst[1])
        const total = remainingInstallments !== null ? current + remainingInstallments : current
        if (current > 0 && total >= current) {
          installment = { current, total }
          description = description.replace(curInst[0], ' ')
        }
      }
    }

    description = description.replace(/\s{2,}/g, ' ').trim()
    if (!description) {
      skipped++
      continue
    }

    const { value: amount, credit } = readAmount(amountToken)

    if (!billed && REWARD_ONLY_PATTERNS.test(description)) {
      ignored.push({
        date,
        description,
        amount,
        reason: credit ? 'reward-spent' : 'campaign',
        raw: line,
      })
      continue
    }
    if (amount === 0) continue

    let kind: TxKind = credit ? 'refund' : 'expense'
    if (credit && PAYMENT_PATTERNS.test(fold(description))) kind = 'payment'

    if (!minDate || date < minDate) minDate = date
    if ((!installment || installment.current <= 1) && (!minCurrentCycleDate || date < minCurrentCycleDate)) {
      minCurrentCycleDate = date
    }
    if (!maxDate || date > maxDate) maxDate = date

    const reward = rewards.length && !rewards[0].startsWith('-') ? Math.abs(parseTrAmount(rewards[0])) : 0

    rows.push({
      date,
      description,
      amount,
      kind,
      installment,
      raw: stripBilledTag(line),
      ...(reward > 0 ? { reward } : {}),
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
    dueDate: dueMatch ? parseSlashDate(dueMatch[1]) : null,
    accountLabel: isWorld ? 'VakıfBank World' : 'VakıfBank',
    summary,
    ...(printedTotals ? { printedTotals } : {}),
  }
}

export const vakifbankAdapter: BankAdapter = {
  id: 'vakifbank',
  bank: 'VakıfBank',
  detect,
  parse,
}
