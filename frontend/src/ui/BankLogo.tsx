import { Banknote, CreditCard, Landmark } from 'lucide-react'
import { cardOf, type TxSource } from '../domain/types'

/** Identifies the account with the user's label and a generic payment-method icon. */
export function BankLogoBadge({
  bank,
  accountLabel,
  source,
}: {
  bank: string
  accountLabel?: string
  source?: TxSource
}) {
  const label = cardOf({ bank, accountLabel })

  const isManual = source === 'manual' || bank === 'Manuel'
  const isTransfer = label.toLowerCase().includes('banka') || label.toLowerCase().includes('eft')

  return (
    <span className="tx-card-badge tx-card-badge--fallback" title={label}>
      {isManual ? (
        isTransfer ? (
          <Landmark size={11} aria-hidden="true" />
        ) : (
          <Banknote size={11} aria-hidden="true" />
        )
      ) : (
        <CreditCard size={11} aria-hidden="true" />
      )}
      <span className="tx-card-badge__label">{label}</span>
    </span>
  )
}
