import { repairAkbankTurkishGlyphs } from '../core/ebcdic'
import { normalizeMerchant } from '../core/text'
import type { CategoryId } from '../domain/categories'
import type { CategoryRule, Transaction } from '../domain/types'
import { createCategorizer } from '../ingest/categorize'

export interface ReclassificationPatch {
  id: string
  description: string
  merchant: string
  category: CategoryId
  previousCategory: CategoryId
  textRepaired: boolean
  recategorized: boolean
}

export interface ReclassificationPlan {
  patches: ReclassificationPatch[]
  recategorizedCount: number
  repairedTextCount: number
  resolvedOtherCount: number
}

/**
 * Inspects unlocked transactions (categoryLocked !== true) and computes safe
 * retroactive improvements from upgraded Turkish EBCDIC glyph repair,
 * merchant normalisation, and expanded category dictionaries.
 *
 * - Never touches rows the user explicitly locked (categoryLocked: true).
 * - Never alters category on income or card-repayment rows (only cleans text if needed).
 * - Preserves existing non-'other' categories unless a user rule explicitly maps the merchant.
 */
export function planReclassification(
  transactions: readonly Transaction[],
  rules: readonly CategoryRule[] = [],
): ReclassificationPlan {
  const classify = createCategorizer(rules)
  const ruleMerchants = new Set(rules.map((r) => r.merchant))
  const patches: ReclassificationPatch[] = []
  let recategorizedCount = 0
  let repairedTextCount = 0
  let resolvedOtherCount = 0

  for (const tx of transactions) {
    if (tx.categoryLocked) continue

    const nextDescription = repairAkbankTurkishGlyphs(tx.description)
    const nextMerchant = normalizeMerchant(nextDescription)
    const textRepaired = nextDescription !== tx.description || nextMerchant !== tx.merchant

    let nextCategory = tx.category
    if (tx.kind === 'expense' || tx.kind === 'refund') {
      const candidate = classify(nextDescription, nextMerchant)
      if (tx.category === 'other' && candidate !== 'other') {
        nextCategory = candidate
      } else if (ruleMerchants.has(nextMerchant) && candidate !== tx.category) {
        nextCategory = candidate
      }
    }

    const recategorized = nextCategory !== tx.category
    if (!textRepaired && !recategorized) continue

    if (textRepaired) repairedTextCount++
    if (recategorized) {
      recategorizedCount++
      if (tx.category === 'other' && nextCategory !== 'other') resolvedOtherCount++
    }

    patches.push({
      id: tx.id,
      description: nextDescription,
      merchant: nextMerchant,
      category: nextCategory,
      previousCategory: tx.category,
      textRepaired,
      recategorized,
    })
  }

  return {
    patches,
    recategorizedCount,
    repairedTextCount,
    resolvedOtherCount,
  }
}

export function applyReclassification(
  transactions: readonly Transaction[],
  rules: readonly CategoryRule[] = [],
): { transactions: Transaction[]; plan: ReclassificationPlan } {
  const plan = planReclassification(transactions, rules)
  if (!plan.patches.length) {
    return { transactions: transactions as Transaction[], plan }
  }
  const byId = new Map(plan.patches.map((p) => [p.id, p]))
  const updated = transactions.map((tx) => {
    const patch = byId.get(tx.id)
    if (!patch) return tx
    return {
      ...tx,
      description: patch.description,
      merchant: patch.merchant,
      category: patch.category,
    }
  })
  return { transactions: updated, plan }
}
