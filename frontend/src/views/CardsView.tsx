import { useMemo, useState } from 'react'
import {
  CalendarDays,
  ChevronDown,
  ChevronRight,
  CreditCard as CreditCardIcon,
  FileWarning,
  Gift,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react'
import { useStore } from '../store/AppStore'
import { useSheets } from '../app/sheets'
import { useBilling } from '../billing/BillingContext'
import { useNow } from '../app/useNow'
import { CardEditor } from '../app/CardEditor'
import { RouteLink } from '../app/RouteLink'
import { buildCardPeriods, type CardPeriod } from '../domain/cardLifecycle'
import { cardDisplayName } from '../domain/cards'
import { buildRewards } from '../analytics/rewards'
import { fullDayLabel, monthLabel } from '../core/date'
import { count, money2 } from '../core/money'
import type { CreditCard } from '../domain/types'
import { Button, Empty } from '../ui/primitives'
import { FlowScreen } from '../ui/Modal'
import { useFeedback } from '../ui/Feedback'
import { PhysicalCard } from '../ui/PhysicalCard'
import { MoneyValue } from '../ui/MoneyValue'
import { AnimatedProgress } from '../ui/motion'
import { hapticTap } from '../platform/haptics'
import '../styles/cards.css'

export function useCardPeriods(): CardPeriod[] {
  const { state } = useStore()
  const now = useNow()
  const today = new Date(now)
  const day = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  return useMemo(
    () =>
      buildCardPeriods({
        cards: state.profile.cards ?? [],
        archivedCards: state.profile.archivedCards ?? [],
        statements: state.statements,
        transactions: state.transactions,
        month: state.filters.month,
        today: day,
      }),
    [state.profile.cards, state.profile.archivedCards, state.statements, state.transactions, state.filters.month, day],
  )
}

export function CardStatementStatus({ period }: { period: CardPeriod }) {
  const labels = {
    ready: 'Ekstre yüklü',
    missing: 'Ekstre eksik',
    upcoming: 'Kesim bekleniyor',
    untracked: period.archived ? 'Arşivli kart' : 'Takip kapalı',
  }
  return (
    <span className={`card-statement-status card-statement-status--${period.status}`}>
      {period.status === 'missing' ? <FileWarning size={13} aria-hidden="true" /> : <CalendarDays size={13} aria-hidden="true" />}
      {labels[period.status]}
    </span>
  )
}

function latestStatement(statements: CardPeriod['statements']) {
  return statements.reduce<(typeof statements)[number] | undefined>(
    (latest, statement) => !latest || (statement.periodEnd ?? '') > (latest.periodEnd ?? '') ? statement : latest,
    undefined,
  )
}

export function CardsView({
  onOpenCard,
  privateMode = false,
}: {
  onOpenCard: (cardId: string) => void
  privateMode?: boolean
}) {
  const { state, dispatch } = useStore()
  const { openImport, openRewards, openPaywall } = useSheets()
  const { canAddCard } = useBilling()
  const handleAddCard = () => {
    const activeCount = (state.profile.cards ?? []).length
    if (!canAddCard(activeCount)) {
      openPaywall('cards_limit')
      return
    }
    setEditing('new')
  }
  const feedback = useFeedback()
  const periods = useCardPeriods()
  const [editing, setEditing] = useState<CreditCard | 'new' | null>(null)
  const archivedCards = state.profile.archivedCards ?? []
  const restoringCard = Boolean(editing && editing !== 'new' && archivedCards.some((card) => card.id === editing.id))
  const selected = state.filters.month
  const periodLabel = selected === 'all' ? 'Tüm dönemler' : monthLabel(selected)

  const walletStats = useMemo(() => {
    let totalDebt = 0
    let totalSpend = 0
    let totalCreditLimit = 0
    let totalMinPayment = 0
    let nextDue: { card: string; date: string } | null = null

    for (const p of periods) {
      totalSpend += p.netSpend
      const latest = latestStatement(p.statements)
      const debt = latest?.summary?.totalDebt ?? latest?.reconciliation?.printedDebt ?? null
      totalDebt += debt ?? p.netSpend
      if (latest?.summary?.creditLimit) totalCreditLimit += latest.summary.creditLimit
      if (latest?.summary?.minPayment) totalMinPayment += latest.summary.minPayment
      if (latest?.dueDate) {
        if (!nextDue || latest.dueDate < nextDue.date) {
          nextDue = { card: p.name, date: latest.dueDate }
        }
      }
    }

    const rewards = buildRewards({ statements: state.statements, transactions: state.transactions })
    const rewardTotal = rewards.programmes.reduce((s, r) => s + (r.balance ?? r.earned), 0)

    return {
      totalDebt,
      totalSpend,
      totalCreditLimit,
      totalMinPayment,
      nextDue,
      rewardTotal,
      rewardProgrammes: rewards.programmes.length,
    }
  }, [periods, state.statements, state.transactions])

  const remove = (card: CreditCard) => {
    dispatch({ type: 'removeCard', cardId: card.id })
    feedback({
      message: `${cardDisplayName(card)} kaldırıldı. İşlemlerin ve ekstrelerin korundu.`,
      undo: () => dispatch({ type: 'upsertCard', card }),
    })
  }

  const limitPct =
    walletStats.totalCreditLimit > 0
      ? Math.round((walletStats.totalDebt / walletStats.totalCreditLimit) * 100)
      : null

  return (
    <div className="cards-page">
      <header className="cards-page-head">
        <div className="cards-page-head__copy">
          <h1>Kartlar</h1>
          {periods.length > 0 && (
            <span className="cards-page-head__meta num">{count(periods.length)} kart</span>
          )}
        </div>
        {periods.length > 0 && (
          <div className="cards-page-head__actions">
            <button
              type="button"
              className="primary-button"
              onClick={() => {
                hapticTap()
                handleAddCard()
              }}
            >
              <Plus size={16} aria-hidden="true" /> Kart ekle
            </button>
            <button
              type="button"
              className="quiet-button cards-page-head__upload"
              onClick={() => {
                hapticTap()
                openImport()
              }}
            >
              <Upload size={15} aria-hidden="true" /> Ekstre
            </button>
          </div>
        )}
      </header>

      {/* Compact Flat Wallet Summary Strip (zero bento-hero, zero nested metric boxes) */}
      {periods.length > 0 && (
        <section className="cards-wallet-strip" aria-label="Cüzdan özeti">
          <div className="cards-wallet-strip__lead">
            <div className="cards-wallet-strip__head">
              <span className="cards-wallet-label">Toplam kart borcu</span>
              {limitPct !== null && (
                <span className="cards-wallet-limit-tag num" data-masked={privateMode ? 'true' : undefined}>
                  {privateMode ? 'Limit ••%' : `Limit %${limitPct}`}
                </span>
              )}
            </div>
            <div className="cards-wallet-total num">
              <MoneyValue value={walletStats.totalDebt} duration={0} privateMode={privateMode} />
            </div>
            <p className="cards-wallet-note">
              {walletStats.totalMinPayment > 0
                ? <>Asgari ödeme <MoneyValue value={walletStats.totalMinPayment} duration={0} privateMode={privateMode} /></>
                : periodLabel}
              {walletStats.totalCreditLimit > 0 && (
                <> · Limit <MoneyValue value={walletStats.totalCreditLimit} decimals={false} duration={0} privateMode={privateMode} /></>
              )}
            </p>
            {walletStats.totalCreditLimit > 0 && !privateMode && (
              <div className="mt-2.5">
                <AnimatedProgress
                  value={walletStats.totalDebt}
                  max={walletStats.totalCreditLimit}
                  height={5}
                />
              </div>
            )}
          </div>

          <dl className="cards-wallet-strip__cells">
            <div className="cards-wallet-cell">
              <dt>Dönem harcaması</dt>
              <dd className="num">
                <MoneyValue value={walletStats.totalSpend} duration={0} privateMode={privateMode} />
              </dd>
              <span className="cards-wallet-cell__sub">{periodLabel}</span>
            </div>

            <div className="cards-wallet-cell">
              <dt>En yakın ödeme</dt>
              <dd>{walletStats.nextDue ? fullDayLabel(walletStats.nextDue.date) : '—'}</dd>
              <span className="cards-wallet-cell__sub">
                {walletStats.nextDue?.card ?? 'Ekstre bekleniyor'}
              </span>
            </div>

            <button
              type="button"
              className="cards-wallet-cell cards-wallet-cell--action"
              onClick={() => {
                hapticTap()
                openRewards()
              }}
            >
              <dt>
                Puan & ödüller <Gift size={13} className="text-gold" aria-hidden="true" />
              </dt>
              <dd className="num">
                <MoneyValue value={walletStats.rewardTotal} duration={0} privateMode={privateMode} />
              </dd>
              <span className="cards-wallet-cell__sub">
                {walletStats.rewardProgrammes > 0
                  ? `${walletStats.rewardProgrammes} program`
                  : 'Detay'}
                <ChevronRight size={13} aria-hidden="true" />
              </span>
            </button>
          </dl>
        </section>
      )}

      {selected === 'all' && periods.length > 0 && (
        <p className="cards-period-note">
          Eksik ekstre durumunu görmek için üstten tek bir ay seç.
        </p>
      )}

      {periods.length ? (
        <section aria-labelledby="card-list-title" className="cards-wallet-section">
          <div className="neta-section-head">
            <h2 id="card-list-title">Cüzdan</h2>
            <span className="neta-section-head__meta">
              {periods.filter((p) => p.status === 'missing').length > 0
                ? `${periods.filter((p) => p.status === 'missing').length} eksik ekstre`
                : 'Tüm ekstreler güncel'}
            </span>
          </div>

          {/* Horizontal Snap Wallet on Mobile (< 768px) · Clean Multi-Col Grid on Tablet/Desktop */}
          <ul className="cards-wallet-deck">
            {periods.map((period) => {
              const latest = latestStatement(period.statements)
              const debt = latest?.summary?.totalDebt ?? latest?.reconciliation?.printedDebt ?? null
              return (
                <li key={period.id} className="cards-wallet-slot">
                  <RouteLink
                    view="card-detail"
                    routeId={period.id}
                    onNavigate={() => onOpenCard(period.id)}
                    className="card-period-open"
                  >
                    <PhysicalCard
                      bank={period.card?.bank ?? period.bank}
                      bankLabel={period.bank}
                      name={period.name}
                      last4={period.card?.last4}
                      color={period.card?.color}
                      amount={debt ?? period.netSpend}
                      amountLabel={
                        debt === null
                          ? 'Net harcama'
                          : selected === 'all'
                            ? 'Son ekstre borcu'
                            : 'Dönem borcu'
                      }
                      badge={<CardStatementStatus period={period} />}
                      animatedAmount={false}
                      privateMode={privateMode}
                      interactive
                    />
                  </RouteLink>

                  <div className="cards-slot-bar">
                    <span className="cards-slot-bar__meta">
                      {period.card
                        ? `Kesim: ayın ${period.card.statementDay}. günü`
                        : `${period.transactions.filter((tx) => tx.kind === 'expense').length} harcama`}
                    </span>

                    <div className="cards-slot-bar__actions">
                      {period.status === 'missing' && (
                        <button
                          type="button"
                          className="card-inline-action card-inline-action--warning"
                          onClick={() => {
                            hapticTap()
                            openImport(period.card?.id)
                          }}
                        >
                          <Upload size={14} aria-hidden="true" /> Ekstre yükle
                        </button>
                      )}
                      {period.card && !period.archived && (
                        <details className="card-management">
                          <summary aria-label={`${period.name} ayarları`}>
                            Yönet <ChevronDown size={14} aria-hidden="true" />
                          </summary>
                          <div className="card-management__menu">
                            <button
                              type="button"
                              className="card-inline-action"
                              onClick={() => setEditing(period.card!)}
                              aria-label={`${period.name} kartını düzenle`}
                            >
                              <Pencil size={14} aria-hidden="true" /> Düzenle
                            </button>
                            <button
                              type="button"
                              className="card-inline-action card-inline-action--danger"
                              onClick={() => remove(period.card!)}
                              aria-label={`${period.name} kartını kaldır`}
                            >
                              <Trash2 size={14} aria-hidden="true" /> Kaldır
                            </button>
                          </div>
                        </details>
                      )}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>

          {/* Mobile Quick Scan List below Wallet Carousel */}
          <div className="cards-mobile-directory">
            <div className="neta-section-head">
              <h2>Tüm kartlar</h2>
              <span className="neta-section-head__meta num">{count(periods.length)} kart</span>
            </div>
            <ul className="neta-list cards-directory-list">
              {periods.map((period) => {
                const latest = latestStatement(period.statements)
                const debt = latest?.summary?.totalDebt ?? latest?.reconciliation?.printedDebt ?? null
                return (
                  <li key={`dir-${period.id}`} className="cards-directory-row">
                    <RouteLink
                      view="card-detail"
                      routeId={period.id}
                      onNavigate={() => onOpenCard(period.id)}
                      className="cards-directory-row__link"
                    >
                      <span className="cards-directory-row__copy">
                        <strong>{period.name}</strong>
                        <small>
                          {period.bank}
                          {period.status === 'missing'
                            ? ' · Ekstre bekleniyor'
                            : period.card
                              ? ` · Kesim ayın ${period.card.statementDay}. günü`
                              : ''}
                        </small>
                      </span>
                      <strong className="cards-directory-row__amount num" data-masked={privateMode ? 'true' : undefined}>
                        {privateMode ? '••••' : money2(debt ?? period.netSpend)}
                      </strong>
                      <ChevronRight size={16} className="text-faint shrink-0" aria-hidden="true" />
                    </RouteLink>
                    {period.status === 'missing' && (
                      <button
                        type="button"
                        className="cards-directory-row__cta"
                        onClick={() => {
                          hapticTap()
                          openImport(period.card?.id)
                        }}
                      >
                        <Upload size={14} aria-hidden="true" /> Yükle
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        </section>
      ) : (
        <Empty
          icon={<CreditCardIcon size={24} />}
          title="İlk kartınla başla"
          description="Kartını ekle veya bir ekstre yükle. Harcamaların ve borçların kart bazında burada görünsün."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Button variant="primary" onClick={handleAddCard}>
                <Plus size={16} aria-hidden="true" /> Kart ekle
              </Button>
              <Button onClick={() => openImport()}>
                <Upload size={16} aria-hidden="true" /> Ekstre yükle
              </Button>
            </div>
          }
        />
      )}

      {archivedCards.length > 0 && (
        <details className="cards-archived">
          <summary>Kaldırılan kartlar</summary>
          <p>Kartı geri eklemek önceki ekstreleri ve kayıtlarıyla aynı kimliği korur.</p>
          <ul>
            {archivedCards.map((card) => (
              <li key={card.id}>
                <span>{cardDisplayName(card)}</span>
                <Button size="sm" onClick={() => setEditing(card)}>
                  <Plus size={15} aria-hidden="true" /> Geri ekle
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}

      <FlowScreen
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Kart ekle' : restoringCard ? 'Kartı geri ekle' : 'Kartı düzenle'}
        description="Neta, kartını ekstreler ve hatırlatmalar için kullanır."
      >
        {editing && (
          <CardEditor
            key={editing === 'new' ? 'new' : editing.id}
            initial={editing === 'new' ? undefined : editing}
            submitLabel={restoringCard ? 'Kartı geri ekle' : undefined}
            existingCards={state.profile.cards ?? []}
            onSave={(card) => {
              dispatch({ type: 'upsertCard', card })
              setEditing(null)
              feedback({ message: restoringCard ? 'Kart geri eklendi.' : 'Kart kaydedildi.' })
            }}
            onCancel={() => setEditing(null)}
          />
        )}
      </FlowScreen>
    </div>
  )
}
