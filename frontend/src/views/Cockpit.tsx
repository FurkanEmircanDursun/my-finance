import { useMemo } from 'react'
import {
  ArrowRight,
  CalendarClock,
  CreditCard,
  FileText,
  LockKeyhole,
  Plus,
  Upload,
  X,
} from 'lucide-react'
import { RouteLink } from '../app/RouteLink'
import { useMobileWorkspace } from '../app/ResponsiveFlowHost'
import type { ViewId } from '../app/navigation'
import { useSheets } from '../app/sheets'
import { useDerivedAnalytics } from '../store/AppStore'
import { effectiveDate } from '../domain/types'
import { categoryColor, categoryLabel } from '../domain/categories'
import { money, money2, percent } from '../core/money'
import { fullDayLabel } from '../core/date'
import { hapticTap } from '../platform/haptics'
import { MoneyValue } from '../ui/MoneyValue'
import { Meter } from '../ui/primitives'
import { TransactionItem } from '../ui/TransactionItem'
import { MerchantBadge } from '../ui/MerchantBadge'
import { CashflowSankey, buildMonthlySankeySeries } from '../ui/CashflowSankey'
import { useOverviewModel } from './useOverviewModel'
import './cockpit.css'

export function Cockpit({
  onNavigate,
  privateMode,
}: {
  onNavigate: (view: ViewId, id?: string) => void
  privateMode: boolean
}) {
  const { openEntry, openIncomeEntry, openImport, openTransactions } = useSheets()
  const { overall } = useDerivedAnalytics()
  const mobile = useMobileWorkspace()
  const {
    demo,
    setDemo,
    income,
    spend,
    period,
    rows,
    month,
    scopedBudget,
    limit,
    spending,
    upcoming,
  } = useOverviewModel()

  const recent = useMemo(
    () =>
      rows
        .filter((row) => row.kind !== 'payment')
        .sort((a, b) => effectiveDate(b).localeCompare(effectiveDate(a)))
        .slice(0, 5),
    [rows],
  )

  const sankeySeries = useMemo(
    () =>
      buildMonthlySankeySeries({
        income,
        netSpend: spend,
        categories: spending.categories.map((cat) => ({
          id: cat.id,
          label: categoryLabel(cat.id),
          total: cat.total,
          color: categoryColor(cat.id),
        })),
        maxCategories: mobile ? 4 : 5,
      }),
    [income, spend, spending.categories, mobile],
  )

  const activeRecurring = useMemo(
    () => overall.recurring.filter((item) => item.status === 'active').slice(0, 4),
    [overall.recurring],
  )

  const spendCount = useMemo(
    () => rows.filter((r) => r.kind === 'expense').length,
    [rows],
  )

  const hasData = recent.length > 0 || spend > 0 || income > 0
  const residual = income - spend
  const spendRatio =
    income > 0
      ? Math.min(100, Math.round((spend / income) * 100))
      : limit > 0
        ? Math.min(100, Math.round((spend / limit) * 100))
        : 0
  const savingsPct = income > 0 ? Math.max(0, ((income - spend) / income) * 100) : null

  const addTransaction = () => {
    hapticTap()
    openEntry()
  }

  const uploadStatement = () => {
    hapticTap()
    openImport()
  }

  return (
    <div className="cockpit">
      {/* Desktop Command Heading (Mobile relies on clean top header + direct hero) */}
      <header className="cockpit-heading">
        <div>
          <h1>Kokpit</h1>
          <p className="cockpit-heading__period">{period}</p>
        </div>
        <div className="cockpit-heading__actions">
          <button type="button" className="quiet-button" onClick={uploadStatement}>
            <Upload size={15} aria-hidden="true" /> Ekstre yükle
          </button>
          <button type="button" className="primary-button" onClick={addTransaction}>
            <Plus size={16} aria-hidden="true" /> İşlem ekle
          </button>
        </div>
      </header>

      {demo && (
        <div className="cockpit-demo">
          <p>Örnek bütçe görünümü. Bu kayıtlar hesabına yazılmaz.</p>
          <button
            type="button"
            className="cockpit-demo__close"
            aria-label="Örnek bütçeyi kapat"
            onClick={() => setDemo(false)}
          >
            Kapat <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Signature getquin-inspired 4-Metric Hairline Strip */}
      <section className="cockpit-strip" aria-label={`${period} finansal özeti`}>
        <div className="cockpit-strip__lead">
          <div className="cockpit-strip__lead-head">
            <span className="cockpit-strip__label">
              {income > 0 ? 'Gelirden kalan' : 'Net harcama'}
            </span>
            <span className="cockpit-strip__period-pill">{period}</span>
          </div>
          <Figure
            value={income > 0 ? residual : spend}
            privateMode={privateMode}
            prominent
            tone={income > 0 ? (residual < 0 ? 'negative' : 'positive') : undefined}
          />
          <div className="cockpit-strip__sub">
            {income > 0
              ? savingsPct !== null && residual >= 0
                ? `Tasarruf oranı %${savingsPct.toFixed(1).replace('.', ',')}`
                : 'Harcamalar kayıtlı gelirin üzerinde'
              : spendCount > 0
                ? `${spendCount} gider kaydı`
                : 'Gelir veya ekstre ekleyerek dengeni gör'}
          </div>
        </div>

        <dl className="cockpit-strip__metrics">
          <div className="cockpit-strip__cell">
            <dt>Kaydedilen gelir</dt>
            <dd>
              {income > 0 ? (
                <Figure value={income} privateMode={privateMode} tone="positive" />
              ) : (
                <button
                  type="button"
                  className="cockpit-inline-action"
                  onClick={() => {
                    hapticTap()
                    openIncomeEntry()
                  }}
                >
                  <Plus size={14} aria-hidden="true" /> Gelir ekle
                </button>
              )}
            </dd>
          </div>

          <div className="cockpit-strip__cell">
            <dt>Net harcama</dt>
            <dd>
              <Figure
                value={spend}
                privateMode={privateMode}
                tone={spend > 0 ? 'negative' : undefined}
              />
            </dd>
          </div>

          <div className="cockpit-strip__cell">
            <dt>{limit > 0 ? 'Limit kullanımı' : 'Harcama oranı'}</dt>
            <dd className="cockpit-strip__ratio">
              <div className="cockpit-strip__bar" aria-hidden="true">
                <span
                  style={{
                    width: `${spendRatio}%`,
                    background:
                      spendRatio > 95
                        ? 'var(--negative)'
                        : spendRatio >= 75
                          ? 'var(--warning)'
                          : 'var(--text)',
                  }}
                />
              </div>
              <span className="num">
                {privateMode ? '••' : income > 0 || limit > 0 ? `%${spendRatio}` : '—'}
              </span>
            </dd>
          </div>
        </dl>
      </section>

      {/* Mobile Primary Quick Actions (thumb-reachable without scrolling) */}
      <div className="cockpit-mobile-actions">
        <button type="button" className="primary-button" onClick={addTransaction}>
          <Plus size={16} aria-hidden="true" /> İşlem ekle
        </button>
        <button type="button" className="quiet-button" onClick={uploadStatement}>
          <Upload size={15} aria-hidden="true" /> Ekstre yükle
        </button>
      </div>

      {/* Main 12-Col Command Grid: Interactive Sankey + Budget & Top Categories */}
      <div className="cockpit-main">
        <section className="cockpit-panel cockpit-flow" aria-label="Nakit akışı">
          <div className="cockpit-panel__head">
            <div>
              <h2>Nakit akışı</h2>
              <p className="cockpit-panel__desc">
                {hasData
                  ? 'Bir kategoriye dokunarak ilgili harcamalara geç.'
                  : 'İlk kaydınla birlikte akış diyagramın burada oluşur.'}
              </p>
            </div>
            <RouteLink view="overview-detail" onNavigate={onNavigate} className="text-button">
              Ay analizi <ArrowRight size={15} aria-hidden="true" />
            </RouteLink>
          </div>

          {sankeySeries.inflows.length > 0 && sankeySeries.outflows.length > 0 ? (
            <CashflowSankey
              inflows={sankeySeries.inflows}
              outflows={sankeySeries.outflows}
              totalLabel={income > 0 ? `${period} toplam gelir` : `${period} toplam harcama`}
              privateMode={privateMode}
              compact={mobile}
              sample={demo}
              onSelectOutflow={(item) => {
                if (item.categoryId && !demo) {
                  openTransactions({ category: item.categoryId })
                }
              }}
            />
          ) : (
            <div className="cockpit-onboard-empty">
              <div className="cockpit-onboard-empty__steps">
                <div>
                  <span className="cockpit-step-badge" aria-hidden="true">
                    <FileText size={15} />
                  </span>
                  <span>Banka uygulamandan PDF ekstreni indir veya Neta’ya paylaş</span>
                </div>
                <div>
                  <span className="cockpit-step-badge" aria-hidden="true">
                    <LockKeyhole size={15} />
                  </span>
                  <span>İşlemler %100 cihazında ayrıştırılır; banka şifresi gerekmez</span>
                </div>
              </div>
              <div className="cockpit-onboard-empty__cta">
                <button type="button" className="primary-button" onClick={uploadStatement}>
                  <Upload size={15} aria-hidden="true" /> Ekstremi yükle
                </button>
                <button type="button" className="quiet-button" onClick={addTransaction}>
                  <Plus size={15} aria-hidden="true" /> Manuel ekle
                </button>
                {!demo && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => {
                      hapticTap()
                      setDemo(true)
                    }}
                  >
                    Örnek bütçeyi dene
                  </button>
                )}
              </div>
            </div>
          )}
        </section>

        <div className="cockpit-side-stack">
          {/* Spending Limit Module */}
          <section className="cockpit-panel cockpit-budget" aria-label="Harcama limiti">
            <div className="cockpit-panel__head">
              <h2>Harcama limiti</h2>
              {!demo && (
                <RouteLink view="future" routeId="budget" onNavigate={onNavigate} className="text-button">
                  Bütçe <ArrowRight size={14} aria-hidden="true" />
                </RouteLink>
              )}
            </div>
            {limit > 0 ? (
              <div className="cockpit-budget__body">
                <Figure
                  value={Math.abs(limit - spend)}
                  privateMode={privateMode}
                  tone={spend > limit ? 'negative' : undefined}
                />
                <p className="cockpit-budget__caption">
                  {spend > limit
                    ? 'Aylık limitin üzerindesin'
                    : `${money(limit)} limitten kalan pay`}
                </p>
                {!privateMode && (
                  <Meter
                    value={spend}
                    max={limit}
                    tone={spend > limit ? 'negative' : spend > limit * 0.8 ? 'warning' : 'positive'}
                  />
                )}
              </div>
            ) : (
              <p className="cockpit-panel__muted">
                {scopedBudget
                  ? 'Aylık limitini Plan ekranından belirleyebilirsin.'
                  : month === 'all'
                    ? 'Limit durumunu görmek için tek bir ay seç.'
                    : 'Limit durumunu görmek için filtreleri temizle.'}
              </p>
            )}
          </section>

          {/* Top Categories Hairline Breakdown */}
          <section className="cockpit-panel" aria-label="Öne çıkan kategoriler">
            <div className="cockpit-panel__head">
              <h2>Kategoriler</h2>
              {!demo && spending.categories.length > 0 && (
                <RouteLink view="spending" onNavigate={onNavigate} className="text-button">
                  Detay <ArrowRight size={14} aria-hidden="true" />
                </RouteLink>
              )}
            </div>
            {spending.categories.length > 0 ? (
              <ul className="cockpit-cat-list">
                {spending.categories.slice(0, 4).map((cat) => {
                  const color = categoryColor(cat.id)
                  const share = spending.gross > 0 ? (cat.total / spending.gross) * 100 : 0
                  return (
                    <li key={cat.id}>
                      <button
                        type="button"
                        className="cockpit-cat-row"
                        onClick={() => {
                          if (!demo) {
                            hapticTap()
                            openTransactions({ category: cat.id })
                          }
                        }}
                        disabled={demo}
                      >
                        <span className="cockpit-cat-row__name">
                          <i style={{ background: color }} aria-hidden="true" />
                          <span>{categoryLabel(cat.id)}</span>
                        </span>
                        <span className="cockpit-cat-row__share num">{percent(share)}</span>
                        <strong className="cockpit-cat-row__amount num">
                          {privateMode ? '••••' : money(cat.total)}
                        </strong>
                      </button>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="cockpit-panel__muted">Henüz kategorize edilmiş harcama yok.</p>
            )}
          </section>
        </div>
      </div>

      {/* Lower 12-Col Grid: Recent Ledger + Recurring Subscriptions / Card Cutoffs */}
      <div className="cockpit-lower">
        <section className="cockpit-panel cockpit-activity" aria-label="Son işlemler">
          <div className="cockpit-panel__head">
            <h2>Son işlemler</h2>
            {recent.length > 0 && !demo && (
              <RouteLink view="transactions" onNavigate={onNavigate} className="text-button">
                Tüm işlemler <ArrowRight size={14} aria-hidden="true" />
              </RouteLink>
            )}
          </div>
          {recent.length > 0 ? (
            <ul className="cockpit-activity__list">
              {recent.map((transaction) => (
                <li key={transaction.id}>
                  <TransactionItem transaction={transaction} hideAmount={privateMode} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="cockpit-empty">
              <p>Bu dönem için henüz işlem kaydı yok.</p>
            </div>
          )}
        </section>

        <section className="cockpit-panel cockpit-recurring" aria-label="Düzenli ödemeler ve kart takvimi">
          <div className="cockpit-panel__head">
            <h2>{activeRecurring.length > 0 ? 'Düzenli ödemeler' : 'Kart takvimi'}</h2>
            {!demo && (
              <RouteLink
                view={activeRecurring.length > 0 ? 'future' : 'cards'}
                routeId={activeRecurring.length > 0 ? 'payments' : undefined}
                onNavigate={onNavigate}
                className="text-button"
              >
                {activeRecurring.length > 0 ? 'Ödemeler' : 'Kartlar'}{' '}
                <ArrowRight size={14} aria-hidden="true" />
              </RouteLink>
            )}
          </div>

          {activeRecurring.length > 0 ? (
            <ul className="cockpit-sub-list">
              {activeRecurring.map((item) => (
                <li key={item.merchant}>
                  <button
                    type="button"
                    className="cockpit-sub-row"
                    onClick={() => {
                      if (!demo) {
                        hapticTap()
                        openTransactions({
                          merchant: item.merchant,
                          title: item.label,
                          overall: true,
                        })
                      }
                    }}
                    disabled={demo}
                  >
                    <MerchantBadge name={item.label} category={item.category} compact round />
                    <span className="cockpit-sub-row__copy">
                      <strong>{item.label}</strong>
                      <small>{item.cadenceLabel} · {item.occurrences} kez</small>
                    </span>
                    <strong className="cockpit-sub-row__amount num">
                      {privateMode ? '••••' : money2(item.lastAmount)}
                    </strong>
                  </button>
                </li>
              ))}
            </ul>
          ) : upcoming.length > 0 ? (
            <ul className="cockpit-sub-list">
              {upcoming.map(({ card, date }) => {
                const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
                return (
                  <li key={card.id} className="cockpit-sub-row cockpit-sub-row--static">
                    <span className="cockpit-sub-row__badge" aria-hidden="true">
                      <CreditCard size={14} />
                    </span>
                    <span className="cockpit-sub-row__copy">
                      <strong>{card.name}</strong>
                      <small>Sonraki ekstre kesimi</small>
                    </span>
                    <strong className="cockpit-sub-row__amount num">{fullDayLabel(iso)}</strong>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="cockpit-empty-compact">
              <CalendarClock size={18} aria-hidden="true" />
              <p>
                Kartlarını veya ekstrelerini eklediğinde düzenli abonelikler ve kesim günleri burada
                sıralanır.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function Figure({
  value,
  privateMode,
  prominent,
  tone,
}: {
  value: number
  privateMode: boolean
  prominent?: boolean
  tone?: 'positive' | 'negative'
}) {
  const toneClass =
    tone === 'positive'
      ? 'text-positive'
      : tone === 'negative'
        ? 'text-negative'
        : ''
  const className = `cockpit-amount ${prominent ? 'cockpit-amount--lead' : ''} ${toneClass}`.trim()
  return privateMode ? (
    <span className={className}>
      <span aria-hidden="true">••••</span>
      <span className="sr-only">Tutar gizli</span>
    </span>
  ) : (
    <MoneyValue className={className} value={value} duration={prominent ? 380 : 0} />
  )
}
