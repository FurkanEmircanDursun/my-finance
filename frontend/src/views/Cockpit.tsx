import { useMemo } from 'react'
import {
  ArrowRight,
  CalendarClock,
  ChevronRight,
  Coins,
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
import { useDerivedAnalytics, useFinancialData } from '../store/AppStore'
import { effectiveDate } from '../domain/types'
import { categoryColor, categoryLabel } from '../domain/categories'
import { portfolioValue, type AssetQuotes } from '../domain/assets'
import { cachedAssetRates, isQuoteAvailable } from '../platform/rates'
import { money, money2, percent } from '../core/money'
import { daysInMonth, fullDayLabel, monthOf } from '../core/date'
import { hapticTap } from '../platform/haptics'
import { MoneyValue } from '../ui/MoneyValue'
import { Meter } from '../ui/primitives'
import { TransactionItem } from '../ui/TransactionItem'
import { MerchantBadge } from '../ui/MerchantBadge'
import { CashflowSankey, buildMonthlySankeySeries } from '../ui/CashflowSankey'
import { ProGate } from '../ui/ProGate'
import { useBilling } from '../billing/BillingContext'
import { useOverviewModel } from './useOverviewModel'
import './cockpit.css'

export function Cockpit({
  onNavigate,
  privateMode,
}: {
  onNavigate: (view: ViewId, id?: string) => void
  privateMode: boolean
}) {
  const { openEntry, openIncomeEntry, openImport, openTransactions, openPaywall } = useSheets()
  const { isFeatureUnlocked } = useBilling()
  const { profile } = useFinancialData()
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
    today,
  } = useOverviewModel()
  const sankeyLocked = !demo && !isFeatureUnlocked('sankey')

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

  const portfolioSummary = useMemo(() => {
    const holdings = profile.assets ?? []
    if (!holdings.length) return null
    const snapshot = cachedAssetRates()
    const quotes: AssetQuotes = snapshot
      ? Object.fromEntries(
          Object.entries(snapshot.quotes).filter((entry) => isQuoteAvailable(entry[1])),
        )
      : {}
    const valuation = portfolioValue(holdings, quotes)
    const hasValuedHoldings = valuation.missing < holdings.length
    const totalValue = valuation.total ?? (hasValuedHoldings ? valuation.knownValue : null)
    return {
      count: holdings.length,
      total: totalValue,
    }
  }, [profile.assets])

  const nextDue = upcoming[0] ?? null
  const hasData = recent.length > 0 || spend > 0 || income > 0
  const residual = income - spend

  // Honest ratio: when a monthly limit is set, show actual spend/limit %; otherwise spend/income %.
  const hasLimit = limit > 0
  const ratioRaw = hasLimit
    ? Math.round((spend / limit) * 100)
    : income > 0
      ? Math.round((spend / income) * 100)
      : 0
  const ratioBarWidth = Math.min(100, Math.max(0, ratioRaw))
  const ratioTone =
    ratioRaw > 100
      ? 'negative'
      : ratioRaw >= 80
        ? 'warning'
        : hasLimit
          ? 'positive'
          : 'neutral'
  const savingsPct = income > 0 ? Math.max(0, ((income - spend) / income) * 100) : null
  const paceSummary = useMemo(() => {
    if (limit <= 0 || month === 'all' || !/^\d{4}-\d{2}$/.test(month)) return null
    const total = daysInMonth(month)
    const todayMonth = monthOf(today)
    const elapsed =
      month === todayMonth
        ? Math.max(1, Math.min(total, Number(today.slice(8, 10)) || 1))
        : total
    const idealNow = Math.round((limit * elapsed) / total)
    const projected = Math.round((spend / elapsed) * total)
    return { idealNow, projected, elapsed, total }
  }, [limit, month, spend, today])

  const addTransaction = () => {
    hapticTap()
    openEntry()
  }

  const uploadStatement = () => {
    hapticTap()
    openImport()
  }

  const nextDueIso = nextDue
    ? `${nextDue.date.getFullYear()}-${String(nextDue.date.getMonth() + 1).padStart(2, '0')}-${String(nextDue.date.getDate()).padStart(2, '0')}`
    : null

  return (
    <div className="cockpit">
      {/* Desktop & Tablet Header — Mobile hides chrome heading and puts balance immediately at top */}
      <header className="cockpit-heading">
        <div className="cockpit-heading__copy">
          <h1>Kokpit</h1>
          <span className="cockpit-heading__period">{period}</span>
        </div>
        {/* Shown only on tablet (768–1099) where desktop rail is hidden */}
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
        <div className="cockpit-demo" role="region" aria-label="Örnek bütçe görünümü">
          <div className="cockpit-demo__copy">
            <strong>Örnek bütçe</strong>
            <p>Gerçek verilerine hazır olduğunda ilk PDF ekstreni aktarabilirsin; örnek kayıtlar hesabına yazılmaz.</p>
          </div>
          <div className="cockpit-demo__actions">
            <button
              type="button"
              className="primary-button cockpit-demo__cta"
              onClick={uploadStatement}
            >
              <Upload size={15} aria-hidden="true" /> Kendi ekstreni yükle
            </button>
            <button
              type="button"
              className="cockpit-demo__close"
              aria-label="Örnek bütçeyi kapat"
              onClick={() => {
                hapticTap()
                setDemo(false)
              }}
            >
              Kapat <X size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Primary Net Balance & 3-Metric Hairline Strip */}
      <section className="cockpit-strip" aria-label="Dönem özeti">
        <div className="cockpit-strip__lead">
          <span className="cockpit-strip__label">
            {income > 0 ? 'Gelirden kalan' : 'Net harcama'}
          </span>
          <Figure
            value={income > 0 ? residual : spend}
            privateMode={privateMode}
            prominent
            tone={income > 0 ? (residual >= 0 ? 'positive' : 'negative') : undefined}
          />
          <p className="cockpit-strip__sub">
            {income > 0 && savingsPct !== null
              ? privateMode
                ? `•• tasarruf · ${spendCount} harcama`
                : `${percent(savingsPct)} tasarruf · ${spendCount} harcama`
              : spendCount > 0
                ? `${spendCount} harcama kaydı`
                : 'İlk kaydını veya PDF ekstreni ekle'}
          </p>
        </div>

        <dl className="cockpit-strip__metrics">
          <div className="cockpit-strip__cell">
            <dt>Gelir</dt>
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
            <dt>{hasLimit ? 'Limit kullanımı' : 'Harcama oranı'}</dt>
            <dd className="cockpit-strip__ratio">
              <div className="cockpit-strip__bar" aria-hidden="true">
                <span
                  style={{
                    width: '100%',
                    transform: `scaleX(${privateMode ? 0 : ratioBarWidth / 100})`,
                    background:
                      ratioTone === 'negative'
                        ? 'var(--negative)'
                        : ratioTone === 'warning'
                          ? 'var(--warning)'
                          : ratioTone === 'positive'
                            ? 'var(--positive)'
                            : 'var(--text)',
                  }}
                />
              </div>
              <span
                data-masked={privateMode ? 'true' : undefined}
                className={`num cockpit-strip__pct ${
                  ratioTone === 'negative'
                    ? 'is-negative'
                    : ratioTone === 'warning'
                      ? 'is-warning'
                      : ''
                }`.trim()}
              >
                {privateMode ? '••' : hasLimit || income > 0 ? `%${ratioRaw}` : '—'}
              </span>
            </dd>
          </div>
        </dl>
      </section>

      {/* Mobile Primary Quick Actions (thumb-reachable) */}
      <div className="cockpit-mobile-actions">
        <button type="button" className="primary-button" onClick={addTransaction}>
          <Plus size={16} aria-hidden="true" /> İşlem ekle
        </button>
        <button type="button" className="quiet-button" onClick={uploadStatement}>
          <Upload size={15} aria-hidden="true" /> Ekstre yükle
        </button>
      </div>

      {/* Compact Critical Pulse Bar: Next card date + 1-tap Assets summary */}
      {(!demo && (nextDueIso || portfolioSummary)) && (
        <div className="cockpit-pulse-row">
          {nextDue && nextDueIso && (
            <RouteLink
              view="card-detail"
              routeId={nextDue.card.id}
              onNavigate={onNavigate}
              className="cockpit-pulse-link"
            >
              <span className="cockpit-pulse-link__icon" aria-hidden="true">
                <CalendarClock size={16} />
              </span>
              <span className="cockpit-pulse-link__copy">
                <strong>{nextDue.card.name}</strong>
                <small>Yaklaşan kesim · {fullDayLabel(nextDueIso)}</small>
              </span>
              <ChevronRight size={16} className="cockpit-pulse-link__chevron" aria-hidden="true" />
            </RouteLink>
          )}

          {portfolioSummary && (
            <RouteLink
              view="assets"
              onNavigate={onNavigate}
              className="cockpit-pulse-link"
            >
              <span className="cockpit-pulse-link__icon cockpit-pulse-link__icon--gold" aria-hidden="true">
                <Coins size={16} />
              </span>
              <span className="cockpit-pulse-link__copy">
                <strong>Varlıklar</strong>
                <small>{portfolioSummary.count} birikim kalemi</small>
              </span>
              <span className="cockpit-pulse-link__value num" data-masked={privateMode ? 'true' : undefined}>
                {privateMode
                  ? '••••'
                  : portfolioSummary.total !== null
                    ? money(portfolioSummary.total)
                    : 'Görüntüle'}
              </span>
              <ChevronRight size={16} className="cockpit-pulse-link__chevron" aria-hidden="true" />
            </RouteLink>
          )}
        </div>
      )}

      {/* Main 12-Col Command Grid: Interactive Sankey (7) + Budget & Top Categories (5) */}
      <div className="cockpit-main">
        <section className="cockpit-panel cockpit-flow" aria-label="Nakit akışı">
          <div className="cockpit-panel__head">
            <div>
              <h2>Nakit akışı</h2>
              <p className="cockpit-panel__desc">
                {hasData
                  ? 'Kategoriye dokunup işlemlere geç.'
                  : 'İlk kaydınla akış diyagramın burada oluşur.'}
              </p>
            </div>
            <RouteLink view="spending" onNavigate={onNavigate} className="text-button">
              Detay <ArrowRight size={15} aria-hidden="true" />
            </RouteLink>
          </div>

          {sankeySeries.inflows.length > 0 && sankeySeries.outflows.length > 0 ? (
            <ProGate
              locked={sankeyLocked}
              title="Etkileşimli nakit akışı"
              summary="Gelirden kira, abonelik ve harcamalara giden tüm akışı tek bakışta izle."
              trigger="sankey"
              onUnlock={openPaywall}
            >
              <CashflowSankey
                inflows={sankeySeries.inflows}
                outflows={sankeySeries.outflows}
                totalLabel={income > 0 ? 'Toplam gelir akışı' : 'Toplam harcama akışı'}
                privateMode={privateMode}
                compact={mobile}
                sample={demo}
                onSelectOutflow={(item) => {
                  if (item.categoryId && !demo) {
                    openTransactions({ category: item.categoryId })
                  }
                }}
              />
            </ProGate>
          ) : (
            <div className="cockpit-onboard-empty">
              <div className="cockpit-onboard-empty__steps">
                <div>
                  <span className="cockpit-step-badge" aria-hidden="true">
                    <FileText size={15} />
                  </span>
                  <span>10 Türk bankası PDF ekstresini indir veya banka uygulamasından Paylaş → Neta ile gönder</span>
                </div>
                <div>
                  <span className="cockpit-step-badge" aria-hidden="true">
                    <LockKeyhole size={15} />
                  </span>
                  <span>İşlemler %100 cihazında kuruşuna kadar doğrulanır; banka şifresi gerekmez</span>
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
                  tone={spend > limit ? 'negative' : 'positive'}
                />
                <p className="cockpit-budget__caption">
                  {privateMode
                    ? spend > limit
                      ? 'Aylık limitin üzerindesin'
                      : 'Aylık limitten kalan pay gizli'
                    : spend > limit
                      ? `${money(limit)} aylık limitin üzerindesin`
                      : `${money(limit)} limitten kalan pay`}
                </p>
                {!privateMode && (
                  <Meter
                    value={spend}
                    max={limit}
                    tone={spend > limit ? 'negative' : spend > limit * 0.8 ? 'warning' : 'positive'}
                  />
                )}
                {paceSummary && (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-micro text-muted">
                    <span>
                      İdeal ({paceSummary.elapsed}/{paceSummary.total}. gün):{' '}
                      <strong className="num text-ink" data-masked={privateMode ? 'true' : undefined}>
                        {privateMode ? '••••' : money(paceSummary.idealNow)}
                      </strong>
                    </span>
                    <span>
                      Tahmin:{' '}
                      <strong
                        className={`num ${paceSummary.projected > limit ? 'text-negative' : 'text-positive'}`}
                        data-masked={privateMode ? 'true' : undefined}
                      >
                        {privateMode ? '••••' : money(paceSummary.projected)}
                      </strong>
                    </span>
                  </div>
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
                  Tümü <ArrowRight size={14} aria-hidden="true" />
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
                        <span className="cockpit-cat-row__share num" data-masked={privateMode ? 'true' : undefined}>
                          {privateMode ? '••' : percent(share)}
                        </span>
                        <strong className="cockpit-cat-row__amount num" data-masked={privateMode ? 'true' : undefined}>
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

      {/* Lower 12-Col Grid: Recent Ledger (7) + Recurring Subscriptions / Card Cutoffs (5) */}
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
                      <strong>{formatRecurringLabel(item.label)}</strong>
                      <small>{item.cadenceLabel} · {item.occurrences} kez</small>
                    </span>
                    <strong className="cockpit-sub-row__amount num" data-masked={privateMode ? 'true' : undefined}>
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

function formatRecurringLabel(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed || trimmed !== trimmed.toLocaleLowerCase('tr-TR')) return trimmed
  return trimmed
    .split(/\s+/)
    .map((word) => word.charAt(0).toLocaleUpperCase('tr-TR') + word.slice(1))
    .join(' ')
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
      ? 'cockpit-amount--positive'
      : tone === 'negative'
        ? 'cockpit-amount--negative'
        : ''
  const className = `cockpit-amount ${prominent ? 'cockpit-amount--lead' : ''} ${toneClass}`.trim()
  return (
    <MoneyValue
      className={className}
      value={value}
      duration={prominent ? 340 : 0}
      privateMode={privateMode}
    />
  )
}
