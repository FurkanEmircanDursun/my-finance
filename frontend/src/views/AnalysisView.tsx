import { useEffect, useId, useMemo, useState } from 'react'
import { BarChart3, CalendarRange, Coins, RotateCcw, Store } from 'lucide-react'
import { clsx } from 'clsx'
import { Area, CartesianGrid, ComposedChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useFinancialData } from '../store/AppStore'
import { useSheets } from '../app/sheets'
import { RouteLink } from '../app/RouteLink'
import { useNow } from '../app/useNow'
import type { ViewId } from '../app/navigation'
import { buildLongitudinalAnalysis } from '../analytics/longitudinal'
import { addMonths, monthLabel } from '../core/date'
import { count, moneyCompact } from '../core/money'
import { assetValuationDay } from '../domain/assetsHistory'
import type { CategoryId } from '../domain/categories'
import { useAssetValuationCapture } from '../hooks/useAssetValuationCapture'
import { cachedAssetRates, isQuoteAvailable, refreshAssetRates, type RateSnapshot } from '../platform/rates'
import { hapticTap } from '../platform/haptics'
import { Badge, Button, Empty } from '../ui/primitives'
import { CategoryIcon } from '../ui/CategoryIcon'
import { HorizontalScrollStrip } from '../ui/HorizontalScrollStrip'
import { InteractiveDonutChart } from '../ui/charts'
import { MoneyValue } from '../ui/MoneyValue'
import { Stagger } from '../ui/motion'
import { FinanceNotice } from '../ui/FinanceNotice'
import { MoneyTooltip, Panel, Summary, amount, axis, percentNumber, shortMonth } from './analysis/analysisHelpers'
import { CategoryExplorerPanel, MonthlyCategoryTrendPanel } from './analysis/CategoryExplorerSection'
import { DailySpending } from './analysis/DailySpendingPanel'
import { AnalysisTablesTab, AssetHistoryEditor } from './analysis/AssetHistorySection'
import { MonthOverMonthCategoryRadar } from './analysis/MonthOverMonthRadar'
import './analysis.css'

export function AnalysisView({ onNavigate }: { onNavigate: (view: ViewId) => void }) {
  const { transactions, statements, profile } = useFinancialData()
  const { openImport, openEntry, openTransactions } = useSheets()
  const now = useNow(60_000)
  const asOf = assetValuationDay(now)
  const thisMonth = asOf.slice(0, 7)
  const [deepTab, setDeepTab] = useState<'daily' | 'mom' | 'tables'>('daily')
  const [windowRange, setWindowRange] = useState('all')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const [category, setCategory] = useState<CategoryId | 'all'>('all')
  const [explorerCategory, setExplorerCategory] = useState<CategoryId | null>(null)
  const [rates, setRates] = useState<RateSnapshot | null>(() => cachedAssetRates())
  const [historyEditor, setHistoryEditor] = useState(false)
  const gradSpendId = useId().replace(/:/g, '')
  const gradIncomeId = useId().replace(/:/g, '')
  const hasHoldings = Boolean(profile.assets?.length)

  useEffect(() => {
    if (!hasHoldings) return
    let active = true
    void refreshAssetRates().then((result) => {
      if (active) setRates(result)
    }, () => {
      // Keep the last cached snapshot. The portfolio screen offers manual refresh.
    })
    return () => {
      active = false
    }
  }, [hasHoldings])

  const quotes = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(rates?.quotes ?? {}).filter(([, quote]) => quote && isQuoteAvailable(quote, now)),
      ),
    [rates, now],
  )
  useAssetValuationCapture(quotes)

  const result = useMemo(() => {
    try {
      const fromMonth =
        windowRange === 'custom' && customFrom
          ? customFrom
          : windowRange === '3m'
            ? addMonths(thisMonth, -2)
            : windowRange === '6m'
              ? addMonths(thisMonth, -5)
              : windowRange === '12m'
                ? addMonths(thisMonth, -11)
                : /^\d{4}$/.test(windowRange)
                  ? windowRange + '-01'
                  : undefined
      const toMonth =
        windowRange === 'custom' && customTo
          ? customTo
          : /^\d{4}$/.test(windowRange)
            ? windowRange + '-12'
            : windowRange === 'all'
              ? undefined
              : thisMonth
      return {
        report: buildLongitudinalAnalysis({
          transactions,
          statements,
          asOf,
          fromMonth,
          toMonth,
          holdings: profile.assets,
          quotes,
          assetValuations: profile.assetValuations,
        }),
        error: '',
      }
    } catch {
      return {
        report: null,
        error: 'Tutarlar güvenli biçimde hesaplanamadı. Kayıtlarını ve varlık miktarlarını kontrol et.',
      }
    }
  }, [
    transactions,
    statements,
    profile.assets,
    profile.assetValuations,
    asOf,
    thisMonth,
    windowRange,
    customFrom,
    customTo,
    quotes,
  ])

  const years = useMemo(
    () =>
      [
        ...new Set(
          [
            ...transactions.map((row) => (row.billedOn ?? row.date).slice(0, 4)),
            ...statements.map((row) => (row.periodEnd ?? row.periodStart ?? '').slice(0, 4)),
            ...(profile.assetValuations ?? []).map((row) => row.day.slice(0, 4)),
          ].filter((year) => /^\d{4}$/.test(year) && year <= asOf.slice(0, 4)),
        ),
      ]
        .sort()
        .reverse(),
    [transactions, statements, profile.assetValuations, asOf],
  )

  useEffect(() => {
    if (/^\d{4}$/.test(windowRange) && !years.includes(windowRange)) setWindowRange('all')
  }, [windowRange, years])

  const report = result.report
  const activeCategory = report?.categories.some((row) => row.id === category) ? category : 'all'
  const distributions = report?.categories.filter((row) => row.pieValue > 0) ?? []
  const donutSlices = useMemo(
    () =>
      distributions.map((row) => ({
        id: row.id,
        label: row.label,
        value: row.pieValue,
        color: row.color,
      })),
    [distributions],
  )

  const selectedExplorerCategory: CategoryId | null = useMemo(() => {
    if (explorerCategory && report?.categories.some((row) => row.id === explorerCategory)) {
      return explorerCategory
    }
    return distributions[0]?.id ?? report?.categories[0]?.id ?? null
  }, [explorerCategory, report?.categories, distributions])

  const explorerTransactions = useMemo(() => {
    if (!selectedExplorerCategory || !report) return []
    const { fromMonth, toMonth } = report.range
    return transactions
      .filter((tx) => {
        if (tx.kind !== 'expense' && tx.kind !== 'refund') return false
        if (tx.category !== selectedExplorerCategory) return false
        const month = (tx.billedOn ?? tx.date).slice(0, 7)
        if (fromMonth && month < fromMonth) return false
        if (toMonth && month > toMonth) return false
        return true
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.amount - a.amount)
  }, [selectedExplorerCategory, report, transactions])

  function openCategory(id: CategoryId) {
    setCategory(id)
    setExplorerCategory(id)
  }

  return (
    <div className="analysis-page">
      <header className="dashboard-title">
        <div>
          <h1>Analiz</h1>
          <p>Gelir, harcama ve varlıkların zaman içinde nasıl değiştiğini gör.</p>
        </div>
      </header>
      <nav className="analysis-destinations" aria-label="Analiz ayrıntıları">
        <RouteLink view="overview-detail" onNavigate={onNavigate} className="analysis-dest-card">
          <CalendarRange size={17} aria-hidden="true" /> Ay analizi
        </RouteLink>
        <RouteLink view="spending" onNavigate={onNavigate} className="analysis-dest-card">
          <Store size={17} aria-hidden="true" /> Harcama detayları
        </RouteLink>
        <RouteLink view="assets" onNavigate={onNavigate} className="analysis-dest-card">
          <Coins size={17} aria-hidden="true" /> Varlıklar
        </RouteLink>
      </nav>
      <FinanceNotice />

      <section className="analysis-period-card" aria-label="Dinamik analiz dönemi seçimi">
        <div className="analysis-period-top">
          <div className="analysis-period-presets" role="group" aria-label="Hızlı dönem seçenekleri">
            {(
              [
                ['all', 'Tüm geçmiş'],
                ['3m', 'Son 3 ay'],
                ['6m', 'Son 6 ay'],
                ['12m', 'Son 12 ay'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={windowRange === value}
                className={clsx('analysis-period-pill', windowRange === value && 'is-active')}
                onClick={() => {
                  hapticTap()
                  setWindowRange(value)
                  setCategory('all')
                }}
              >
                {label}
              </button>
            ))}
            {years.map((year) => (
              <button
                key={year}
                type="button"
                aria-pressed={windowRange === year}
                className={clsx('analysis-period-pill num', windowRange === year && 'is-active')}
                onClick={() => {
                  hapticTap()
                  setWindowRange(year)
                  setCategory('all')
                }}
              >
                {year}
              </button>
            ))}
            {windowRange !== 'all' && (
              <button
                type="button"
                className="analysis-period-pill"
                onClick={() => {
                  hapticTap()
                  setWindowRange('all')
                  setCustomFrom('')
                  setCustomTo('')
                  setCategory('all')
                }}
                title="Tüm geçmişe dön"
              >
                <RotateCcw size={13} /> Sıfırla
              </button>
            )}
          </div>

          <div className="analysis-period-meta">
            <span className="analysis-period-dot" aria-hidden="true" />
            <span>
              {report?.range.fromMonth && report.range.toMonth
                ? report.range.fromMonth === report.range.toMonth
                  ? monthLabel(report.range.fromMonth)
                  : `${monthLabel(report.range.fromMonth)} – ${monthLabel(report.range.toMonth)}`
                : 'Geçmişin ilk kaydınla başlar'}
            </span>
            {report && report.totals.spendingMonths > 0 && (
              <Badge tone="accent">{count(report.totals.spendingMonths)} harcama ayı</Badge>
            )}
          </div>
        </div>

        {report && report.availableMonths.length > 1 && (
          <HorizontalScrollStrip
            className="analysis-month-strip-wrap"
            scrollerClassName="analysis-month-strip"
            role="group"
            ariaLabel="Aylara dokunarak özel aralık seç"
          >
            <span className="mr-1 inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-faint">
              <CalendarRange size={13} />
              {windowRange === 'custom' && customFrom && customFrom === customTo
                ? 'Bitiş ayı seç:'
                : 'Özel aralık:'}
            </span>
            {report.availableMonths.map((m) => {
              const activeFrom = report.range.fromMonth
              const activeTo = report.range.toMonth
              const inRange = Boolean(activeFrom && activeTo && m >= activeFrom && m <= activeTo)
              const isEdge = windowRange === 'custom' && (m === customFrom || m === customTo)
              return (
                <button
                  key={m}
                  type="button"
                  aria-pressed={inRange}
                  className={clsx(
                    'analysis-month-chip num',
                    inRange && 'is-in-range',
                    isEdge && 'is-edge',
                  )}
                  onClick={() => {
                    hapticTap()
                    setCategory('all')
                    if (windowRange !== 'custom' || (customFrom && customTo && customFrom !== customTo)) {
                      setWindowRange('custom')
                      setCustomFrom(m)
                      setCustomTo(m)
                    } else if (customFrom) {
                      const start = m < customFrom ? m : customFrom
                      const end = m < customFrom ? customFrom : m
                      setCustomFrom(start)
                      setCustomTo(end)
                    }
                  }}
                >
                  {shortMonth(m)}
                </button>
              )
            })}
          </HorizontalScrollStrip>
        )}
      </section>

      {result.error && (
        <div role="alert" className="analysis-notice">
          {result.error}
        </div>
      )}

      {report && (
        <>
          {report.excludedInvalidTransactions > 0 && (
            <p role="status" className="analysis-notice">
              {report.excludedInvalidTransactions} geçersiz kayıt hesaplamaya alınmadı. Kaynak kayıtlarını kontrol et.
            </p>
          )}

          {!report.totals.observedMonths && (
            <Empty
              compact
              icon={<BarChart3 size={24} />}
              title="Finansal geçmişine bir başlangıç."
              description="Ekstreni yükle veya gelir/gider ekle. Zaman içindeki değişimler, kategoriler ve alışkanlıkların burada oluşsun."
              action={
                <div className="analysis-actions">
                  <Button variant="primary" onClick={() => openImport()}>
                    Ekstre ekle
                  </Button>
                  <Button onClick={openEntry}>Kayıt ekle</Button>
                </div>
              }
            />
          )}

          <Stagger index={0}>
            <dl className="analysis-summary">
              <Summary
                label="Net harcama"
                value={report.totals.observedMonths ? <MoneyValue value={report.totals.netSpend} /> : '—'}
                note="Harcamalar eksi iadeler"
              />
              <Summary
                label="Aylık ortalama"
                value={
                  report.totals.averageObservedMonthSpend !== null ? (
                    <MoneyValue value={report.totals.averageObservedMonthSpend} />
                  ) : (
                    '—'
                  )
                }
                note={`${report.totals.spendingMonths} kayıtlı harcama ayı · kısmi aylar dahil`}
              />
              <Summary
                label="Kaydedilen gelir"
                value={
                  report.monthly.some((row) => row.hasIncome) ? (
                    <MoneyValue value={report.totals.income} />
                  ) : (
                    '—'
                  )
                }
                note="Yalnızca eklediğin gelirler"
              />
              <Summary
                label="Gelirden kalan"
                value={
                  report.monthly.some((row) => row.hasIncome) ? (
                    <MoneyValue value={report.totals.recordedSurplus} />
                  ) : (
                    '—'
                  )
                }
                note="Banka bakiyesi değildir"
              />
            </dl>
          </Stagger>

          <Stagger index={1}>
            <div className="analysis-main-grid">
              <Panel
                title="Gelir ve harcama trendi"
                description="Kayıt olmayan aylar boş bırakılır; sıfır harcama varsayılmaz."
              >
                {report.monthly.some((row) => row.hasRecords) ? (
                  <>
                    <div className="analysis-legend">
                      <span>
                        <i style={{ background: 'var(--accent)' }} />
                        Net harcama
                      </span>
                      <span>
                        <i style={{ background: 'var(--positive)' }} />
                        Kaydedilen gelir
                      </span>
                    </div>
                    <div
                      className="analysis-chart"
                      role="img"
                      aria-label="Aylık gelir ve net harcama trend grafiği; kesin değerler aşağıdaki aylık tabloda."
                    >
                      <ResponsiveContainer width="100%" height={275}>
                        <ComposedChart
                          data={report.monthly.map((row) => ({
                            ...row,
                            spending: row.hasSpendingEvidence ? row.netSpend : null,
                            recordedIncome: row.hasIncome ? row.income : null,
                          }))}
                          margin={{ top: 14, right: 12, bottom: 0, left: -6 }}
                        >
                          <defs>
                            <linearGradient id={gradSpendId} x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.28} />
                              <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
                            </linearGradient>
                            <linearGradient id={gradIncomeId} x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="var(--positive)" stopOpacity={0.22} />
                              <stop offset="100%" stopColor="var(--positive)" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid vertical={false} stroke="var(--grid)" strokeDasharray="3 5" />
                          <XAxis dataKey="month" {...axis} tickFormatter={shortMonth} minTickGap={28} />
                          <YAxis {...axis} width={60} tickFormatter={(value) => moneyCompact(value)} />
                          <Tooltip content={<MoneyTooltip />} />
                          <Area
                            type="monotone"
                            dataKey="recordedIncome"
                            name="Kaydedilen gelir"
                            stroke="var(--positive)"
                            strokeWidth={2}
                            fill={`url(#${gradIncomeId})`}
                            dot={{ r: 3, fill: 'var(--positive)', stroke: 'var(--bg-raised)', strokeWidth: 1.5 }}
                            connectNulls={false}
                            isAnimationActive={false}
                          />
                          <Area
                            type="monotone"
                            dataKey="spending"
                            name="Net harcama"
                            stroke="var(--accent)"
                            strokeWidth={2.5}
                            fill={`url(#${gradSpendId})`}
                            dot={{ r: 3.5, fill: 'var(--accent)', stroke: 'var(--bg-raised)', strokeWidth: 1.5 }}
                            activeDot={{ r: 5.5, fill: 'var(--accent)', stroke: 'var(--bg-raised)', strokeWidth: 2 }}
                            connectNulls={false}
                            isAnimationActive={false}
                          />
                        </ComposedChart>
                      </ResponsiveContainer>
                    </div>
                  </>
                ) : (
                  <p className="analysis-placeholder">İlk kayıtlarından sonra aylık trendin burada görünür.</p>
                )}
              </Panel>

              <Panel title="Harcama dağılımı" description="Dilime dokunup seçili kategoriyi öne çıkar.">
                {report.categories.length ? (
                  <div className="analysis-pie">
                    {donutSlices.length > 0 && (
                      <div className="analysis-chart" role="img" aria-label="Kategorilere göre harcama dağılımı.">
                        <InteractiveDonutChart
                          data={donutSlices}
                          height={230}
                          activeId={selectedExplorerCategory}
                          onSelect={(id) => {
                            if (id) openCategory(id as CategoryId)
                            else setCategory('all')
                          }}
                          totalLabel="Net dağılım"
                        />
                      </div>
                    )}
                    <div className="analysis-top-chips" aria-label="Öne çıkan kategoriler">
                      {report.categories.slice(0, 4).map((row) => (
                        <button
                          key={row.id}
                          type="button"
                          onClick={() => openCategory(row.id)}
                          className={clsx(
                            'analysis-top-chip',
                            selectedExplorerCategory === row.id && 'is-active',
                          )}
                        >
                          <span style={{ color: row.color }}>
                            <CategoryIcon category={row.id} size={13} />
                          </span>
                          <span className="truncate max-w-[110px]">{row.label}</span>
                          <span className="num text-muted">
                            {row.pieValue > 0 ? `%${percentNumber.format(row.share * 100)}` : 'İade'}
                          </span>
                        </button>
                      ))}
                    </div>
                    {report.categoryRefundCredit > 0 && (
                      <p className="analysis-caption">
                        Negatif kategori bakiyeleri pastaya eklenmez.{' '}
                        <span className="num font-semibold text-positive">
                          {amount(report.categoryRefundCredit)}
                        </span>{' '}
                        iade kredisi toplamdan ayrıca düşülür.
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="analysis-placeholder">Dağılım için henüz pozitif net harcama yok.</p>
                )}
              </Panel>
            </div>
          </Stagger>

          {report.categories.length > 0 && (
            <Stagger index={2}>
              <CategoryExplorerPanel
                report={report}
                donutSlices={donutSlices}
                selectedCategory={selectedExplorerCategory}
                explorerTransactions={explorerTransactions}
                overallScope={windowRange === 'all'}
                onSelectCategory={openCategory}
                onOpenTransactions={openTransactions}
              />
            </Stagger>
          )}

          <div className="analysis-deep-tabs">
            <div className="tx-mode-switch" role="group" aria-label="Ayrıntılı analiz görünümü">
              <button
                type="button"
                aria-pressed={deepTab === 'daily'}
                className={deepTab === 'daily' ? 'is-active' : ''}
                onClick={() => {
                  hapticTap()
                  setDeepTab('daily')
                }}
              >
                Günlük &amp; Kategori Trendi
              </button>
              <button
                type="button"
                aria-pressed={deepTab === 'mom'}
                className={deepTab === 'mom' ? 'is-active' : ''}
                onClick={() => {
                  hapticTap()
                  setDeepTab('mom')
                }}
              >
                Ay Bazlı Değişim
              </button>
              <button
                type="button"
                aria-pressed={deepTab === 'tables'}
                className={deepTab === 'tables' ? 'is-active' : ''}
                onClick={() => {
                  hapticTap()
                  setDeepTab('tables')
                }}
              >
                Alışkanlık &amp; Tablolar
              </button>
            </div>
          </div>

          {deepTab === 'mom' && (
            <Stagger index={2}>
              <MonthOverMonthCategoryRadar
                monthly={report.monthly}
                onSelectCategory={openCategory}
              />
            </Stagger>
          )}

          {deepTab === 'daily' && (
            <>
              <Stagger index={2}>
                <DailySpending
                  report={report}
                  transactions={transactions}
                  asOf={asOf}
                  category={activeCategory}
                  onCategory={setCategory}
                />
              </Stagger>

              <Stagger index={3}>
                <MonthlyCategoryTrendPanel
                  report={report}
                  activeCategory={activeCategory}
                  onCategoryChange={setCategory}
                />
              </Stagger>
            </>
          )}

          {deepTab === 'tables' && (
            <AnalysisTablesTab
              report={report}
              onEditAssetHistory={() => setHistoryEditor(true)}
            />
          )}
        </>
      )}

      {historyEditor && <AssetHistoryEditor onClose={() => setHistoryEditor(false)} />}
    </div>
  )
}
