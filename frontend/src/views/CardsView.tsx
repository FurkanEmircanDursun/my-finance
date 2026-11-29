import { useMemo, useState } from 'react'
import {
  CalendarDays,
  ChevronDown,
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
import { useNow } from '../app/useNow'
import { CardEditor } from '../app/CardEditor'
import { RouteLink } from '../app/RouteLink'
import { buildCardPeriods, type CardPeriod } from '../domain/cardLifecycle'
import { cardDisplayName } from '../domain/cards'
import { buildRewards } from '../analytics/rewards'
import { fullDayLabel, monthLabel } from '../core/date'
import { count } from '../core/money'
import type { CreditCard } from '../domain/types'
import { Button, Empty } from '../ui/primitives'
import { FlowScreen } from '../ui/Modal'
import { useFeedback } from '../ui/Feedback'
import { PhysicalCard } from '../ui/PhysicalCard'
import { MoneyValue } from '../ui/MoneyValue'
import { FinanceMetric } from '../ui/FinanceMetric'
import { AnimatedProgress, Stagger } from '../ui/motion'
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

export function CardsView({ onOpenCard }: { onOpenCard: (cardId: string) => void }) {
  const { state, dispatch } = useStore()
  const { openImport, openRewards } = useSheets()
  const feedback = useFeedback()
  const periods = useCardPeriods()
  const [editing, setEditing] = useState<CreditCard | 'new' | null>(null)
  const archivedCards = state.profile.archivedCards ?? []
  const restoringCard = Boolean(editing && editing !== 'new' && archivedCards.some((card) => card.id === editing.id))
  const selected = state.filters.month
  const periodLabel = selected === 'all' ? 'Tüm dönemler' : monthLabel(selected)
  const missing = periods.filter((period) => period.status === 'missing').length

  // Aggregate wallet debt, limit utilization, due dates & rewards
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

  return (
    <div className="cards-page space-y-5">
      <header className="dashboard-title">
        <div>
          <h1>Kartlar</h1>
        </div>
        {periods.length > 0 && (
          <div className="workspace-heading-actions">
            <Button variant="primary" onClick={() => setEditing('new')}>
              <Plus size={16} aria-hidden="true" /> Kart ekle
            </Button>
            <Button onClick={() => openImport()}>
              <Upload size={16} aria-hidden="true" /> Ekstre yükle
            </Button>
          </div>
        )}
      </header>

      {periods.length > 0 && (
        <Stagger index={0}>
          <section className="bento-hero cards-wallet-hero" aria-label="Cüzdan özeti">
            <div className="grid gap-4 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <h2 className="cards-wallet-label">Toplam kart borcu</h2>
                <div className="cards-wallet-total">
                  <MoneyValue value={walletStats.totalDebt} />
                </div>
                <p className="cards-wallet-note">
                  {walletStats.totalMinPayment > 0
                    ? <>Toplam asgari ödeme <MoneyValue value={walletStats.totalMinPayment} /></>
                    : `${periods.length} kart ve ekstre grubu`}
                </p>

                {walletStats.totalCreditLimit > 0 && (
                  <div className="mt-4 space-y-1.5">
                    <AnimatedProgress
                      value={walletStats.totalDebt}
                      max={walletStats.totalCreditLimit}
                      height={7}
                    />
                    <div className="num flex flex-wrap justify-between gap-x-2 text-xs text-[var(--hero-surface-muted)]">
                      <span>
                        Limit kullanımı %
                        {Math.round((walletStats.totalDebt / walletStats.totalCreditLimit) * 100)}
                      </span>
                      <span>Toplam limit <MoneyValue value={walletStats.totalCreditLimit} decimals={false} /></span>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:col-span-7">
                <FinanceMetric
                  label="Dönem net harcaması"
                  value={<MoneyValue value={walletStats.totalSpend} />}
                  detail={periodLabel}
                />
                <FinanceMetric
                  label="En yakın son ödeme"
                  value={walletStats.nextDue ? fullDayLabel(walletStats.nextDue.date) : '—'}
                  detail={walletStats.nextDue?.card ?? 'Ekstre bekleniyor'}
                />
                <FinanceMetric
                  className="cards-reward-metric col-span-2 sm:col-span-1"
                  label={<>Puan ve ödüller <Gift size={14} className="shrink-0 text-gold" aria-hidden="true" /></>}
                  value={<MoneyValue value={walletStats.rewardTotal} />}
                  detail={walletStats.rewardProgrammes > 0
                      ? `${walletStats.rewardProgrammes} sadakat programı`
                      : 'Puan detaylarını gör'}
                  onClick={openRewards}
                />
              </div>
            </div>
          </section>
        </Stagger>
      )}

      {missing > 0 && (
        <div className="cards-missing-notice" role="status">
          <FileWarning size={20} aria-hidden="true" />
          <p>
            <strong>{missing} kartın ekstresi bekleniyor.</strong>
            <span>Kesim günü geçmiş kartlarını aşağıdan tek dokunuşla tamamlayabilirsin.</span>
          </p>
        </div>
      )}

      {selected === 'all' && periods.length > 0 && (
        <p className="cards-period-note">
          Eksik ekstre durumunu görmek için üstteki dönem seçicisinden bir ay seç.
        </p>
      )}

      {periods.length ? (
        <section aria-labelledby="card-list-title">
          <div className="workspace-section-heading">
            <h2 id="card-list-title">Kartların</h2>
            <span>{count(periods.length)} kart ve ekstre grubu</span>
          </div>
          <ul className="cards-period-list">
            {periods.map((period, index) => {
              const latest = latestStatement(period.statements)
              const debt = latest?.summary?.totalDebt ?? latest?.reconciliation?.printedDebt ?? null
              return (
                <Stagger
                  as="li"
                  key={period.id}
                  index={index}
                  className={`card-period-item ${
                    period.status === 'missing' ? 'card-period-item--missing' : ''
                  }`}
                >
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
                            : 'Bankanın dönem borcu'
                      }
                      badge={<CardStatementStatus period={period} />}
                      interactive
                    />
                  </RouteLink>

                  <div className="card-period-footer">
                    <span>
                      {period.card
                        ? `Kesim: her ayın ${period.card.statementDay}. günü`
                        : `${period.transactions.filter((tx) => tx.kind === 'expense').length} harcama kaydı`}
                    </span>
                    {period.status === 'missing' && (
                      <button
                        type="button"
                        className="card-inline-action card-inline-action--primary"
                        onClick={() => openImport(period.card?.id)}
                      >
                        <Upload size={14} aria-hidden="true" /> Ekstre yükle
                      </button>
                    )}
                  </div>

                  {period.card && !period.archived && (
                    <details className="card-management">
                      <summary>
                        Kart ayarları <ChevronDown size={14} aria-hidden="true" />
                      </summary>
                      <div>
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
                          <Trash2 size={14} aria-hidden="true" /> Kartı kaldır
                        </button>
                      </div>
                    </details>
                  )}
                </Stagger>
              )
            })}
          </ul>
        </section>
      ) : (
        <Empty
          icon={<CreditCardIcon size={24} />}
          title="İlk kartınla başla"
          description="Kartını ekle veya bir ekstre yükle. Harcamaların ve borçların kart bazında burada görünsün."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Button variant="primary" onClick={() => setEditing('new')}>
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
        description="Mizan, kartını ekstreler ve hatırlatmalar için kullanır."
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
