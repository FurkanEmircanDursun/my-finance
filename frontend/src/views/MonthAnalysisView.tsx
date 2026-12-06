import { useCallback, useId, useRef, useState } from 'react'
import { ArrowRight, ChevronRight, ShieldCheck, Upload, Wallet } from 'lucide-react'
import { useSheets } from '../app/sheets'
import { RouteLink } from '../app/RouteLink'
import { useStore } from '../store/AppStore'
import { fullDayLabel, monthOf } from '../core/date'
import { money2 } from '../core/money'
import { categoryLabel } from '../domain/categories'
import type { AssetHolding } from '../domain/assets'
import type { Statement } from '../domain/types'
import { hapticTap } from '../platform/haptics'
import { Segmented } from '../ui/primitives'
import { FindingsSheet } from './FindingsSheet'
import { OverviewDaily } from './OverviewDaily'
import { OverviewCategories, OverviewReview, type PeriodAdvice } from './OverviewReview'
import { ForYouStories } from './ForYouStories'
import { useOverviewModel } from './useOverviewModel'
import { AnalysisSegmentSwitch } from './analysis/analysisHelpers'
import type { ViewId } from '../app/navigation'
import './overview.css'
import './analysis.css'

interface OverviewProps {
  onNavigate: (view: ViewId) => void
  privateMode: boolean
}

type ReportSection = 'insights' | 'daily' | 'sources'
const reportSections: Array<{ value: ReportSection; label: string }> = [
  { value: 'insights', label: 'İçgörüler & Puan' },
  { value: 'daily', label: 'Günlük & Dağılım' },
  { value: 'sources', label: 'Kaynaklar' },
]

const noAssets: AssetHolding[] = []
const noStatements: Statement[] = []

export function MonthAnalysisView({ onNavigate, privateMode }: OverviewProps) {
  const sheets = useSheets()
  const { overall } = useStore()
  const categoriesRef = useRef<HTMLElement>(null)
  const statementHeadingId = useId()
  const [section, setSection] = useState<ReportSection>('insights')
  const [detail, setDetail] = useState<'findings' | null>(null)

  const {
    state,
    demo,
    setDemo,
    sampleRows,
    rows,
    current,
    spend,
    income,
    scopedBudget,
    limit,
    period,
    unknown,
    statementLedgers,
    methods,
    historyReady,
    today,
    month,
    spending,
    habit,
    budgetOverrun,
  } = useOverviewModel()

  const showFindings = useCallback(() => setDetail('findings'), [])
  const showTransactions = useCallback(() => onNavigate('transactions'), [onNavigate])
  const showPlan = useCallback(() => onNavigate('future'), [onNavigate])
  const showAssets = useCallback(() => onNavigate('assets'), [onNavigate])

  const cardStatements = statementLedgers.ledgers.filter((ledger) => ledger.statement.bank !== 'CSV')
  const assets = demo ? noAssets : (state.profile.assets ?? noAssets)

  const advice: PeriodAdvice[] = []
  const addAdvice = (title: string, description: string, label?: string, run?: () => void) =>
    advice.push({ title, description, action: label && run ? { label, run } : undefined })
  const action = (run: () => void) => (demo ? undefined : run)

  if (spending.gross <= 0) {
    addAdvice(
      'Kayıtlarını tamamla',
      'Bir gider veya ekstre ekleyerek harcama puanını ve önerilerini oluştur.',
      'İşlem ekle',
      action(sheets.openEntry),
    )
  } else {
    if (scopedBudget && limit > 0 && spend > limit) {
      addAdvice(
        'Aylık limit aşıldı',
        `Net harcaman aylık limitini ${money2(spend - limit)} aştı. Esnek giderlerden birini seçip sınır koy.`,
        'Bütçeyi aç',
        action(showPlan),
      )
    }
    if (scopedBudget && budgetOverrun) {
      addAdvice(
        `${categoryLabel(budgetOverrun.category)} limitini gözden geçir`,
        `Bu kategoride limitin ${money2(budgetOverrun.difference)} üzerinde harcama var.`,
        'İşlemleri aç',
        action(() => sheets.openTransactions({ category: budgetOverrun.category })),
      )
    }
    if (scopedBudget && income > 0 && spend > income) {
      addAdvice(
        'Giderler kayıtlı geliri aştı',
        `Fark ${money2(spend - income)}. Gelir kayıtlarını kontrol et.`,
        'Gelir ekle',
        action(sheets.openIncomeEntry),
      )
    }
    if (unknown.length > 0) {
      addAdvice(
        'Diğer kategorisini düzenle',
        `${unknown.length} gider Diğer kategorisinde. Sınıflandırarak raporunu netleştir.`,
        'Kayıtları incele',
        action(() => sheets.openTransactions({ category: 'other' })),
      )
    }
  }
  if (!advice.length) {
    addAdvice(
      'Harcama dengen yolunda',
      'Düzenli ekstre yükleyerek aylık trendlerini ve kategori limitlerini takip edebilirsin.',
    )
  }

  return (
    <div className="analysis-page">
      <header className="analysis-page-head">
        <div className="flex flex-wrap items-baseline gap-2.5 max-md:sr-only">
          <h1>Ay analizi</h1>
          <span className="text-label text-muted">{period}</span>
        </div>
        <AnalysisSegmentSwitch active="spending" onNavigate={onNavigate} />
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          options={reportSections}
          value={section}
          onChange={(next) => {
            hapticTap()
            setSection(next)
          }}
          className="w-full md:w-auto"
        />

        {!demo && spending.gross > 0 && !privateMode && (
          <button type="button" className="quiet-button" onClick={showFindings}>
            <ShieldCheck size={15} className="text-accent-text" aria-hidden="true" />
            Bütçe bulguları
          </button>
        )}
      </div>

      {demo && (
        <div className="demo-banner" role="status">
          <p>
            <strong>Örnek bütçe</strong> · Bu kayıtlar hesabına yazılmaz.
          </p>
          <button type="button" onClick={() => setDemo(false)}>
            Kapat
          </button>
        </div>
      )}

      {section === 'insights' && (
        <div className="space-y-4">
          <OverviewReview
            habit={habit}
            advice={advice.slice(0, 3)}
            unavailable={
              month === 'all'
                ? 'Alışkanlık puanını görmek için tek bir ay seç.'
                : 'Alışkanlık puanı, dönem harcaması ve bütçe hedefi ile hesaplanır.'
            }
            privateMode={privateMode}
          />

          <ForYouStories
            period={period}
            month={month}
            today={today}
            spend={spend}
            income={income}
            analysis={current}
            overall={demo ? current : overall}
            statements={demo ? noStatements : state.statements}
            assets={assets}
            privateMode={privateMode}
            onOpenIncome={sheets.openIncomeEntry}
            onOpenFindings={showFindings}
            onNavigatePlan={showPlan}
            onNavigateAssets={showAssets}
            onNavigateTransactions={showTransactions}
          />
        </div>
      )}

      {section === 'daily' && (
        <div className="analysis-main-grid">
          <OverviewDaily
            key={`${demo ? 'demo' : 'account'}:${month}`}
            days={spending.days}
            peak={spending.peak}
            transactions={demo ? sampleRows : rows}
            privateMode={privateMode}
            unavailable={
              month === 'all'
                ? 'Günlük harcamaları görmek için üstten bir ay seç.'
                : month > monthOf(today)
                  ? 'Bu ay henüz başlamadı.'
                  : 'Bu ay için harcama veya iade kaydı yok.'
            }
            onDay={(day) =>
              sheets.openTransactions({
                day,
                title: fullDayLabel(day),
                kinds: ['expense', 'refund'],
              })
            }
          />

          <OverviewCategories
            sectionRef={categoriesRef}
            spending={spending}
            privateMode={privateMode}
            onCategory={(category) =>
              sheets.openTransactions({ category, kinds: ['expense'] })
            }
          />
        </div>
      )}

      {section === 'sources' && (
        <div className="grid gap-4 lg:grid-cols-12">
          <section className="neta-surface p-5 lg:col-span-6" aria-label="Harcama kaynakları">
            <div className="neta-section-head">
              <h2>Harcama kaynakları</h2>
              <span className="neta-section-head__meta">{period}</span>
            </div>
            {methods.length ? (
              <ul className="divide-y divide-line border-t border-line">
                {methods.map((method) => (
                  <li key={method.label} className="flex min-h-[48px] items-center justify-between gap-3 py-2.5">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Wallet size={15} className="shrink-0 text-muted" aria-hidden="true" />
                      <span className="truncate text-body font-medium text-ink">{method.label}</span>
                    </span>
                    <strong className="num shrink-0 text-body font-semibold text-ink">
                      {privateMode ? '••••' : money2(method.value)}
                    </strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-body text-muted">Bu dönemde kaynak kırılımı bulunmuyor.</p>
            )}
          </section>

          <section className="neta-surface p-5 lg:col-span-6" aria-labelledby={statementHeadingId}>
            <div className="neta-section-head">
              <h2 id={statementHeadingId}>Dönem ekstreleri</h2>
              <RouteLink view="cards" onNavigate={onNavigate} className="text-button">
                Kartlar <ArrowRight size={14} aria-hidden="true" />
              </RouteLink>
            </div>
            {cardStatements.length ? (
              <ul className="divide-y divide-line border-t border-line">
                {cardStatements.map((ledger) => {
                  const status = historyReady ? ledger.status : ledger.statement.reconciliation?.status
                  return (
                    <li key={ledger.statement.id}>
                      <button
                        type="button"
                        onClick={() => sheets.openStatement(ledger.statement.id)}
                        className="flex min-h-[54px] w-full items-center justify-between gap-3 rounded-[var(--radius-sm)] px-2 py-2.5 text-left transition-colors hover:bg-hover"
                      >
                        <span className="min-w-0">
                          <strong className="block truncate text-body font-medium text-ink">
                            {ledger.card}
                          </strong>
                          <small className="text-label text-muted">
                            {ledger.statement.periodEnd ? fullDayLabel(ledger.statement.periodEnd) : ledger.statement.label}
                            {status === 'mismatch' ? ' · Kontrol gerek' : ''}
                          </small>
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5">
                          <strong className="num text-body font-semibold text-ink">
                            {privateMode || ledger.printedDebt === null ? '—' : money2(ledger.printedDebt)}
                          </strong>
                          <ChevronRight size={15} className="text-faint" aria-hidden="true" />
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <div className="space-y-3">
                <p className="text-body text-muted">Bu dönem için yüklenmiş kart ekstresi yok.</p>
                <button type="button" className="quiet-button" onClick={() => sheets.openImport()}>
                  <Upload size={15} aria-hidden="true" /> Ekstre yükle
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      <FindingsSheet
        open={detail === 'findings'}
        onClose={() => setDetail(null)}
        analysis={current}
      />
    </div>
  )
}
