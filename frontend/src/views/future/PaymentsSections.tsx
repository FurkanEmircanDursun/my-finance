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

export function FutureDisclosure({ title, description, children }: {
  title: string
  description?: string
  children: ReactNode
}) {
  const [opened, setOpened] = useState(false)
  return (
    <details
      className="bento-card group"
      onToggle={(event) => {
        if (event.currentTarget.open) setOpened(true)
      }}
    >
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 text-left">
        <h2 className="text-title font-semibold text-ink">
          {title}
          {description && (
            <span className="mt-1 block text-label font-normal text-muted">{description}</span>
          )}
        </h2>
        <ChevronDown
          size={18}
          className="shrink-0 text-muted transition-transform duration-200 group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      {opened && <div className="mt-5 border-t border-line pt-5">{children}</div>}
    </details>
  )
}

export function RecurringPayments({ active, stopped, onOpen }: {
  active: RecurringPayment[]
  stopped: RecurringPayment[]
  onOpen: (payment: RecurringPayment) => void
}) {
  const [showStopped, setShowStopped] = useState(false)
  const listId = useId()
  const monthly = active.reduce((total, payment) => total + payment.monthlyEquivalent, 0)
  const annual = active.reduce((total, payment) => total + payment.annualCost, 0)
  const visible = showStopped ? [...active, ...stopped] : active

  return (
    <div className="bento-card">
      <Section
        title="Düzenli ödemeler"
        description="Tüm kayıtlarındaki tekrarlar üzerinden tahmin edilir."
        actions={stopped.length > 0 && (
          <Button
            size="sm"
            variant="ghost"
            aria-controls={listId}
            aria-pressed={showStopped}
            onClick={() => setShowStopped((value) => !value)}
          >
            Durmuş ödemeler ({count(stopped.length)})
          </Button>
        )}
      >
        {active.length > 0 && (
          <p className="mb-3 text-label text-muted">
            {count(active.length)} aktif · ayda <span className="num">{money(monthly)}</span> · yılda <span className="num">{money(annual)}</span>
          </p>
        )}
        <div id={listId}>
          {visible.length > 0 ? (
            <ul className="divide-y divide-line border-t border-line">
              {visible.map((payment) => {
                const increase = payment.priceChangePct
                const activePayment = payment.status === 'active'
                return (
                  <li key={payment.merchant}>
                    <button
                      type="button"
                      onClick={() => onOpen(payment)}
                      className="flex min-h-[64px] w-full flex-wrap items-center gap-x-3.5 gap-y-2 rounded-[var(--radius)] px-2 py-3 text-left transition-colors hover:bg-hover"
                    >
                      <MerchantBadge
                        name={payment.label}
                        category={payment.category}
                        round
                      />
                      <span className="min-w-[min(100%,11rem)] flex-1">
                        <span className="flex flex-wrap items-center gap-1.5">
                          <span className="min-w-0 break-words text-body font-medium text-ink">{payment.label}</span>
                          {!activePayment && <Badge tone="neutral">Durmuş</Badge>}
                          {increase !== null && increase > 2 && (
                            <Badge className="num" tone={increase >= 10 ? 'negative' : 'warning'}>{signedPercent(increase)} zam</Badge>
                          )}
                        </span>
                        <span className="mt-0.5 block text-label text-muted">
                          {categoryLabel(payment.category)} · {payment.cadenceLabel} ({count(payment.occurrences)} kez)
                        </span>
                        <span className="mt-0.5 block text-label text-muted">
                          Yılda <span className="num">{money(payment.annualCost)}</span>
                          {activePayment && ` · Sıradaki ${fullDayLabel(payment.nextExpected)}`}
                        </span>
                      </span>
                      <span className="ml-auto flex min-w-0 items-center gap-2 break-all font-medium text-ink">
                        <MoneyValue value={payment.lastAmount} duration={0} />
                        <ChevronRight size={16} className="shrink-0 text-muted" aria-hidden="true" />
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
    </div>
  )
}

export function UpcomingSection({ payments }: { payments: UpcomingPayment[] }) {
  const [showAll, setShowAll] = useState(false)
  const shown = showAll ? payments : payments.slice(0, 4)
  return (
    <div className="bento-card">
      <Section title="Yaklaşan ödemeler" description="Önümüzdeki 45 gün">
        <ul className="-mx-2 divide-y divide-line">
          {shown.map((payment, index) => (
            <li
              key={`${payment.kind}-${payment.date}-${index}`}
              className="flex min-h-[60px] items-center gap-3.5 px-2 py-3"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-sunken text-accent-text">
                {payment.kind === 'recurring' ? <CalendarClock size={17} /> : <Receipt size={17} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-body font-medium text-ink">{payment.label}</span>
                  <Badge tone={payment.daysUntil <= 3 ? 'warning' : 'neutral'}>
                    {payment.daysUntil === 1 ? 'yarın' : `${count(payment.daysUntil)} gün`}
                  </Badge>
                </span>
                <span className="mt-0.5 block text-label text-faint">
                  {fullDayLabel(payment.date)}
                  {payment.minimum !== null && ` · asgari ${money(payment.minimum)}`}
                </span>
              </span>
              {payment.amount !== null ? (
                <span className="num shrink-0 text-body font-semibold text-ink">
                  {money(payment.amount, { decimals: payment.kind === 'statement' })}
                </span>
              ) : (
                <span className="shrink-0 text-label text-faint">Tutar bilinmiyor</span>
              )}
            </li>
          ))}
        </ul>
        {payments.length > 4 && (
          <Button
            variant="ghost"
            className="mt-3 w-full"
            onClick={() => setShowAll((value) => !value)}
            aria-expanded={showAll}
          >
            {showAll ? 'İlk 4 ödemeyi göster' : `${count(payments.length)} ödemenin tümünü gör`}
            <ChevronDown size={16} className={clsx('transition-transform duration-200', showAll && 'rotate-180')} />
          </Button>
        )}
      </Section>
    </div>
  )
}
