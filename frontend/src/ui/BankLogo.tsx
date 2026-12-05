import { Banknote, CreditCard, Landmark } from 'lucide-react'
import { cardOf, type TxSource } from '../domain/types'
import { resolveBankTone } from './merchantBrand'

/**
 * Identifies the account with the user's label and either a subtle semantic bank
 * color dot or a generic payment-method icon (zero bundled third-party bank logos).
 */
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
  const bankColor = isManual ? null : resolveBankTone(bank, accountLabel)

  return (
    <span className="tx-card-badge tx-card-badge--fallback" title={label}>
      {bankColor ? (
        <i className="tx-card-badge__dot" style={{ backgroundColor: bankColor }} aria-hidden="true" />
      ) : isManual ? (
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
