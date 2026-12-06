import type { Money } from '../core/money'
import type { DayKey } from '../core/date'
import type { Statement, Transaction } from '../domain/types'
import { buildFeeLeakage } from './feeLeakage'

export type UtilizationStatus = 'healthy' | 'elevated' | 'high' | 'unknown'

export interface CardScorecard {
  /** Total earned loyalty points / campaign rewards across this card's statements (kuruş). */
  rewardsEarned: Money
  /** Latest reported loyalty balance if available (kuruş). */
  rewardsBalance: Money | null
  /** Programme name (Bonus, Chip-para, ParafPara, etc.). */
  programme: string | null
  /** Total hidden bank fees, interest, KKDF/BSMV, and membership charges on this card (kuruş). */
  feesPaid: Money
  feeCount: number
  /** Rewards earned minus bank fees paid (kuruş). Positive means net value gain. */
  netCardValue: Money
  /** Latest statement debt / limit / minimum payment / monthly interest rate. */
  totalDebt: Money | null
  minPayment: Money | null
  creditLimit: Money | null
  availableLimit: Money | null
  interestMonthly: number | null
  nextDueDate: DayKey | null
  nextCutDate: DayKey | null
  /** Credit utilization percentage (0–100+). */
  utilizationPct: number | null
  /** <=30% healthy, 31–60% elevated, >60% high. */
  utilizationStatus: UtilizationStatus
  statementCount: number
}

export interface MinimumPaymentSimulation {
  totalDebt: Money
  paymentAmount: Money
  unpaidBalance: Money
  interestRatePct: number
  estimatedInterest: Money
  /** Statutory KKDF (15%) + BSMV (15%) = 30% on credit card interest in Turkey. */
  estimatedTax: Money
  totalExtraCost: Money
  nextMonthCarryover: Money
}

/**
 * Estimates the 1-month financing cost of paying less than the full statement
 * balance on a Turkish credit card using the card's printed monthly interest
 * rate plus 30% statutory tax (15% KKDF + 15% BSMV). Informational only.
 */
export function simulateMinimumPayment(input: {
  totalDebt: Money
  paymentAmount: Money
  interestMonthly: number
}): MinimumPaymentSimulation {
  const totalDebt = Math.max(0, Math.round(input.totalDebt))
  const paymentAmount = Math.max(0, Math.min(totalDebt, Math.round(input.paymentAmount)))
  const unpaidBalance = Math.max(0, totalDebt - paymentAmount)
  const interestRatePct = Math.max(0, Number.isFinite(input.interestMonthly) ? input.interestMonthly : 0)

  const estimatedInterest =
    unpaidBalance > 0 && interestRatePct > 0
      ? Math.round(unpaidBalance * (interestRatePct / 100))
      : 0
  const estimatedTax = Math.round(estimatedInterest * 0.3)
  const totalExtraCost = estimatedInterest + estimatedTax

  return {
    totalDebt,
    paymentAmount,
    unpaidBalance,
    interestRatePct,
    estimatedInterest,
    estimatedTax,
    totalExtraCost,
    nextMonthCarryover: unpaidBalance + totalExtraCost,
  }
}

function statementOrder(a: Statement, b: Statement): number {
  const aKey = a.periodEnd ?? a.dueDate ?? ''
  const bKey = b.periodEnd ?? b.dueDate ?? ''
  if (aKey !== bKey) return bKey.localeCompare(aKey)
  return b.importedAt - a.importedAt
}

/**
 * Builds a single card's financial scorecard from its statements and transactions:
 * rewards earned vs. bank fees/interest paid, credit limit utilization, and
 * latest printed debt/minimum-payment/interest terms.
 */
export function buildCardScorecard(
  statements: readonly Statement[],
  transactions: readonly Transaction[],
): CardScorecard {
  const sorted = [...statements].sort(statementOrder)
  const latestWithSummary = sorted.find((s) => s.summary != null)
  const summary = latestWithSummary?.summary

  let rewardsEarned = 0
  let programme: string | null = null
  let rewardsBalance: Money | null = null

  for (const st of sorted) {
    const loyalty = st.summary?.loyalty
    if (loyalty?.programme && !programme) programme = loyalty.programme
    if (loyalty?.balance != null && rewardsBalance === null) rewardsBalance = loyalty.balance

    const fromIgnored = (st.ignored ?? [])
      .filter((row) => row.reason === 'reward-earned')
      .reduce((sum, row) => sum + Math.max(0, row.amount), 0)

    if (loyalty?.earned != null && loyalty.earned > 0) {
      rewardsEarned += Math.max(loyalty.earned, fromIgnored)
    } else if (fromIgnored > 0) {
      rewardsEarned += fromIgnored
    }
  }

  // Fallback to per-transaction reward tags if statements carried no summary/ignored rewards.
  if (rewardsEarned === 0) {
    for (const tx of transactions) {
      if (tx.reward && tx.reward > 0) rewardsEarned += tx.reward
    }
  }

  const leakage = buildFeeLeakage(transactions)

  const totalDebt = summary?.totalDebt ?? latestWithSummary?.reconciliation?.printedDebt ?? null
  const minPayment = summary?.minPayment ?? null
  const creditLimit = summary?.creditLimit ?? null
  const availableLimit = summary?.availableLimit ?? null
  const interestMonthly = summary?.interestMonthly ?? null
  const nextDueDate = summary?.nextDueDate ?? latestWithSummary?.dueDate ?? null
  const nextCutDate = summary?.nextCutDate ?? null

  const utilizationPct =
    creditLimit != null && creditLimit > 0 && totalDebt != null && totalDebt >= 0
      ? Math.round((totalDebt / creditLimit) * 100)
      : null

  const utilizationStatus: UtilizationStatus =
    utilizationPct === null
      ? 'unknown'
      : utilizationPct <= 30
        ? 'healthy'
        : utilizationPct <= 60
          ? 'elevated'
          : 'high'

  return {
    rewardsEarned,
    rewardsBalance,
    programme,
    feesPaid: leakage.total,
    feeCount: leakage.count,
    netCardValue: rewardsEarned - leakage.total,
    totalDebt,
    minPayment,
    creditLimit,
    availableLimit,
    interestMonthly,
    nextDueDate,
    nextCutDate,
    utilizationPct,
    utilizationStatus,
    statementCount: sorted.length,
  }
}
