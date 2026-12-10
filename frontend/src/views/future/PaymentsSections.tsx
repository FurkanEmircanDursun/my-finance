import { useId, useState, type ReactNode } from 'react'
import { CalendarClock, ChevronDown, ChevronRight, Receipt } from 'lucide-react'
import { clsx } from 'clsx'
import { Badge, Button, Section } from '../../ui/primitives'
import { MoneyValue } from '../../ui/MoneyValue'
import type { UpcomingPayment } from '../../analytics/upcoming'
import type { RecurringPayment } from '../../analytics/types'
import { count, money, signedPercent } from '../../core/money'
import { fullDayLabel } from '../../core/date'
import { categoryLabel } from '../../domain/categories'
import { MerchantBadge } from '../../ui/MerchantBadge'

function formatMerchantDisplay(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return raw
  // Only normalize all-lowercase merchant slugs like "ev kirasi aidat" or "apple"
  if (trimmed === trimmed.toLocaleLowerCase('tr')) {
    return trimmed
      .split(/\s+/)
      .map((word) => word.charAt(0).toLocaleUpperCase('tr') + word.slice(1))
      .join(' ')
  }
  return trimmed
}

export function FutureDisclosure({ title, description, children }: {
  title: string
  description?: string
  children: ReactNode
}) {
  const [opened, setOpened] = useState(false)
  return (
    <details
      className="neta-surface group p-5"
      onToggle={(event) => {
        if (event.currentTarget.open) setOpened(true)
      }}
    >
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 text-left">
        <h2 className="text-title font-semibold text-ink">
          {title}
          {description && (
            <span className="mt-0.5 block text-label font-normal text-muted">{description}</span>
          )}
        </h2>
        <ChevronDown
          size={18}
          className="shrink-0 text-muted transition-transform duration-200 group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      {opened && <div className="mt-4 border-t border-line pt-4">{children}</div>}
    </details>
  )
}

export function RecurringPayments({ active, stopped, privateMode = false, onOpen }: {
  active: RecurringPayment[]
  stopped: RecurringPayment[]
  privateMode?: boolean
  onOpen: (payment: RecurringPayment) => void
}) {
  const [showStopped, setShowStopped] = useState(false)
  const listId = useId()
  const monthly = active.reduce((total, payment) => total + payment.monthlyEquivalent, 0)
  const annual = active.reduce((total, payment) => total + payment.annualCost, 0)
  const visible = showStopped ? [...active, ...stopped] : active

  return (
    <section className="neta-surface p-5">
      <Section
        title="Düzenli ödemeler"
        description={
          active.length > 0
            ? `${count(active.length)} aktif · ayda ${privateMode ? '••••' : money(monthly)} · yılda ${privateMode ? '••••' : money(annual)}`
            : 'Tekrarlayan abonelik ve sabit ödemeler'
        }
        actions={stopped.length > 0 && (
          <Button
            size="sm"
            variant="ghost"
            aria-controls={listId}
            aria-pressed={showStopped}
            onClick={() => setShowStopped((value) => !value)}
          >
            Durmuş ({count(stopped.length)})
          </Button>
        )}
      >
        <div id={listId}>
          {visible.length > 0 ? (
            <ul className="-mx-2 divide-y divide-line border-t border-line">
              {visible.map((payment) => {
                const increase = payment.priceChangePct
                const activePayment = payment.status === 'active'
                const label = formatMerchantDisplay(payment.label)
                return (
                  <li key={payment.merchant}>
                    <button
                      type="button"
                      onClick={() => onOpen(payment)}
                      className="flex min-h-[60px] w-full items-center gap-3 rounded-[var(--radius)] px-2 py-3 text-left transition-colors hover:bg-hover"
                    >
                      <MerchantBadge
                        name={label}
                        category={payment.category}
                        round
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-1.5">
                          <span className="min-w-0 truncate text-body font-medium text-ink">{label}</span>
                          {!activePayment && <Badge tone="neutral">Durmuş</Badge>}
                          {increase !== null && increase > 2 && (
                            <Badge className="num" tone={increase >= 10 ? 'negative' : 'warning'}>{signedPercent(increase)}</Badge>
                          )}
                        </span>
                        <span className="mt-0.5 block truncate text-label text-muted">
                          {categoryLabel(payment.category)} · {payment.cadenceLabel}
                          {activePayment && ` · ${fullDayLabel(payment.nextExpected)}`}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5 font-semibold text-ink">
                        <MoneyValue value={payment.lastAmount} duration={0} privateMode={privateMode} />
                        <ChevronRight size={15} className="text-faint" aria-hidden="true" />
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="text-body text-muted">
              {stopped.length ? 'Aktif düzenli ödeme bulunamadı.' : 'Düzenli ödeme henüz görünmüyor.'}
            </p>
          )}
        </div>
      </Section>
    </section>
  )
}

export function UpcomingSection({
  payments,
  privateMode = false,
}: {
  payments: UpcomingPayment[]
  privateMode?: boolean
}) {
  const [showAll, setShowAll] = useState(false)
  const shown = showAll ? payments : payments.slice(0, 4)
  return (
    <section className="neta-surface p-5">
      <Section title="Yaklaşan ödemeler" description="Önümüzdeki 45 gün">
        <ul className="-mx-2 divide-y divide-line border-t border-line">
          {shown.map((payment, index) => {
            const label = formatMerchantDisplay(payment.label)
            return (
              <li
                key={`${payment.kind}-${payment.date}-${index}`}
                className="flex min-h-[60px] items-center gap-3 px-2 py-3"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-sunken text-accent-text">
                  {payment.kind === 'recurring' ? <CalendarClock size={16} /> : <Receipt size={16} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body font-medium text-ink">{label}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-label text-muted">
                    <span>{fullDayLabel(payment.date)}</span>
                    <Badge tone={payment.daysUntil <= 3 ? 'warning' : 'neutral'}>
                      {payment.daysUntil === 1 ? 'yarın' : `${count(payment.daysUntil)} gün`}
                    </Badge>
                    {payment.minimum !== null && (
                      <span className="num text-faint" data-masked={privateMode ? 'true' : undefined}>
                        asgari {privateMode ? '••••' : money(payment.minimum)}
                      </span>
                    )}
                  </span>
                </span>
                {payment.amount !== null ? (
                  <span className="num shrink-0 text-body font-semibold text-ink" data-masked={privateMode ? 'true' : undefined}>
                    {privateMode ? '••••' : money(payment.amount, { decimals: payment.kind === 'statement' })}
                  </span>
                ) : (
                  <span className="shrink-0 text-label text-faint">—</span>
                )}
              </li>
            )
          })}
        </ul>
        {payments.length > 4 && (
          <Button
            variant="ghost"
            className="mt-2 w-full"
            onClick={() => setShowAll((value) => !value)}
            aria-expanded={showAll}
          >
            {showAll ? 'İlk 4 ödemeyi göster' : `${count(payments.length)} ödemenin tümünü gör`}
            <ChevronDown size={16} className={clsx('transition-transform duration-200', showAll && 'rotate-180')} />
          </Button>
        )}
      </Section>
    </section>
  )
}
