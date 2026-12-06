import { useEffect, useId, useMemo, useState } from 'react'
import { BarChart3, CalendarRange, RotateCcw, ShieldAlert, Sparkles } from 'lucide-react'
import { clsx } from 'clsx'
import { Area, CartesianGrid, ComposedChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useFinancialData } from '../store/AppStore'
import { useSheets } from '../app/sheets'
import { useNow } from '../app/useNow'
import type { ViewId } from '../app/navigation'
import { buildLongitudinalAnalysis } from '../analytics/longitudinal'
import { buildFeeLeakage } from '../analytics/feeLeakage'
import { planReclassification } from '../domain/reclassify'
import { addMonths, monthLabel } from '../core/date'
import { count, money2, moneyCompact } from '../core/money'
import { assetValuationDay } from '../domain/assetsHistory'
import type { CategoryId } from '../domain/categories'
import { useFeedback } from '../ui/Feedback'
import { useAssetValuationCapture } from '../hooks/useAssetValuationCapture'
import { cachedAssetRates, isQuoteAvailable, refreshAssetRates, type RateSnapshot } from '../platform/rates'
import { hapticTap } from '../platform/haptics'
import { Badge, Button, Empty } from '../ui/primitives'
import { CategoryIcon } from '../ui/CategoryIcon'
import { InteractiveDonutChart } from '../ui/charts'
import { MoneyValue } from '../ui/MoneyValue'
import { FinanceNotice } from '../ui/FinanceNotice'
import {
  AnalysisSegmentSwitch,
  MoneyTooltip,
  Panel,
  Summary,
  amount,
  axis,
  percentNumber,
  shortMonth,
} from './analysis/analysisHelpers'
import { CategoryExplorerPanel, MonthlyCategoryTrendPanel } from './analysis/CategoryExplorerSection'
import { DailySpending } from './analysis/DailySpendingPanel'
import { AnalysisTablesTab } from './analysis/AssetHistorySection'
import { MonthOverMonthCategoryRadar } from './analysis/MonthOverMonthRadar'
import './analysis.css'

export function AnalysisView({ onNavigate }: { onNavigate: (view: ViewId) => void }) {
  const { transactions, statements, profile, rules, dispatch } = useFinancialData()
  const feedback = useFeedback()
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
  const gradSpendId = useId().replace(/:/g, '')
  const gradIncomeId = useId().replace(/:/g, '')
  const hasHoldings = Boolean(profile.assets?.length)

  useEffect(() => {
    if (!hasHoldings) return
    let active = true
    void refreshAssetRates().then((result) => {
      if (active) setRates(result)
    }, () => {})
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

  const reclassifyPlan = useMemo(
    () => planReclassification(transactions, rules),
    [transactions, rules],
  )

  const scopedFeeLeakage = useMemo(() => {
    const fromMonth = report?.range.fromMonth
    const toMonth = report?.range.toMonth
    const scoped = transactions.filter((tx) => {
      const m = (tx.billedOn ?? tx.date).slice(0, 7)
      if (fromMonth && m < fromMonth) return false
      if (toMonth && m > toMonth) return false
      return true
    })
    return buildFeeLeakage(scoped)
  }, [transactions, report?.range.fromMonth, report?.range.toMonth])

  const handleReclassify = () => {
    if (!reclassifyPlan.patches.length) return
    hapticTap()
    dispatch({ type: 'reclassifyUnlocked' })
    feedback({
      message: `${reclassifyPlan.patches.length} kayıt güncellendi (${reclassifyPlan.resolvedOtherCount} kategori eşleşti)`,
    })
  }

  const hasIncome = Boolean(report?.monthly.some((row) => row.hasIncome))

  return (
    <div className="analysis-page">
      <header className="analysis-page-head">
        <h1>Analiz</h1>
        <AnalysisSegmentSwitch active="trends" onNavigate={onNavigate} />
      </header>
      {reclassifyPlan.patches.length > 0 && (
        <section
          className="neta-surface flex flex-wrap items-center justify-between gap-3 border-[var(--accent-border)] bg-accent-soft p-4"
          aria-label="İşyeri ve kategori iyileştirmesi"
        >
          <div className="min-w-0 flex-1">
            <h2 className="flex items-center gap-2 text-body font-semibold text-ink">
              <Sparkles size={16} className="shrink-0 text-accent-text" aria-hidden="true" />
              İşyeri ve kategori iyileştirmesi hazır
            </h2>
            <p className="mt-1 text-label text-muted">
              {reclassifyPlan.patches.length} kayıtta iyileştirme bulundu
              {reclassifyPlan.resolvedOtherCount > 0 ? ` (${reclassifyPlan.resolvedOtherCount} “Diğer” kaydı kategorileniyor)` : ''}.
              Elle düzenlediğin kayıtlar korunur.
            </p>
          </div>
          <Button variant="primary" size="sm" onClick={handleReclassify}>
            Kayıtları yenile
          </Button>
        </section>
      )}

      {/* Compact Single-Row Period Bar (zero overlapping scroll arrow, zero vertical bloat) */}
      <section className="analysis-period-bar" aria-label="Analiz dönemi seçimi">
        <div className="analysis-period-presets" role="group" aria-label="Hızlı dönem seçenekleri">
          {(
            [
              ['all', 'Tümü'],
              ['3m', '3 ay'],
              ['6m', '6 ay'],
              ['12m', '12 ay'],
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
                : `${shortMonth(report.range.fromMonth)} – ${shortMonth(report.range.toMonth)}`
              : 'İlk kaydınla başlar'}
          </span>
          {report && report.totals.spendingMonths > 0 && (
            <Badge tone="neutral">{count(report.totals.spendingMonths)} ay</Badge>
          )}
        </div>

        {report && report.availableMonths.length > 1 && (
          <div className="analysis-month-strip" role="group" aria-label="Özel ay aralığı">
            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-faint">
              <CalendarRange size={13} aria-hidden="true" />
              {windowRange === 'custom' && customFrom && customFrom === customTo
                ? 'Bitiş:'
                : 'Aralık:'}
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
          </div>
        )}
      </section>

      {result.error && (
        <p className="analysis-notice" role="alert">
          {result.error}
        </p>
      )}

      {scopedFeeLeakage.count > 0 && (
        <section className="neta-surface space-y-4 p-5" aria-labelledby="fee-leakage-heading">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id="fee-leakage-heading" className="flex items-center gap-2 text-title font-semibold text-ink">
                <ShieldAlert size={18} className="shrink-0 text-warning" aria-hidden="true" />
                Gizli faiz ve banka kesintisi radarı
              </h2>
              <p className="mt-1 text-label text-muted">
                Ekstrelerinde tespit edilen dönem faizi, otomatik fatura faizi, KKDF/BSMV ve banka işlem ücretleri
              </p>
            </div>
            <Button size="sm" onClick={() => openTransactions({ category: 'fees' })}>
              İşlemleri gör ({scopedFeeLeakage.count})
            </Button>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-[var(--radius)] border border-line bg-sunken p-3.5">
              <span className="text-label text-muted">Toplam kesinti</span>
              <div className="mt-1 text-figure font-semibold text-negative num">
                <MoneyValue value={scopedFeeLeakage.total} />
              </div>
              <span className="mt-0.5 block text-micro text-faint">
                {scopedFeeLeakage.count} işlem · {scopedFeeLeakage.monthCount} ay
              </span>
            </div>
            <div className="rounded-[var(--radius)] border border-line bg-sunken p-3.5">
              <span className="text-label text-muted">Aylık ortalama</span>
              <div className="mt-1 text-figure font-semibold text-ink num">
                <MoneyValue value={scopedFeeLeakage.monthlyAverage} />
              </div>
              <span className="mt-0.5 block text-micro text-faint">
                Etkilenen: {scopedFeeLeakage.affectedCards.join(', ') || 'Kart ekstreleri'}
              </span>
            </div>
            <div className="rounded-[var(--radius)] border border-line bg-sunken p-3.5">
              <span className="text-label text-muted">Yıllıklandırılmış etki</span>
              <div className="mt-1 text-figure font-semibold text-warning num">
                <MoneyValue value={scopedFeeLeakage.annualized} />
              </div>
              <span className="mt-0.5 block text-micro text-faint">
                Mevcut ritimle 12 aylık tahmini yük
              </span>
            </div>
          </div>

          <ul className="grid gap-2 sm:grid-cols-2">
            {scopedFeeLeakage.buckets.map((bucket) => (
              <li
                key={bucket.kind}
                className="flex items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-line bg-sunken px-3 py-2.5 text-label"
              >
                <span className="min-w-0 truncate text-ink">
                  {bucket.label} <small className="text-faint">({bucket.count})</small>
                </span>
                <strong className="num shrink-0 font-semibold text-negative">{money2(bucket.total)}</strong>
              </li>
            ))}
          </ul>

          {scopedFeeLeakage.primaryTip && (
            <p className="rounded-[var(--radius-sm)] bg-warning-soft px-3.5 py-2.5 text-label text-ink">
              <strong>Tasarruf ipucu:</strong> {scopedFeeLeakage.primaryTip}
            </p>
          )}
        </section>
      )}

      {report && (
        <>
          {!report.totals.observedMonths && (
            <Empty
              icon={<BarChart3 size={24} />}
              title="Finansal geçmişine bir başlangıç."
              description="Ekstreni yükle veya gelir/gider ekle. Zaman içindeki değişimler ve alışkanlıkların burada oluşsun."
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

          {/* Flat Hairline 4-Cell Summary Strip (replaces 4 bento boxes) */}
          <dl className="analysis-summary">
            <Summary
              label="Net harcama"
              value={report.totals.observedMonths ? <MoneyValue value={report.totals.netSpend} duration={0} /> : '—'}
              note="Harcamalar eksi iadeler"
              tone={report.totals.netSpend > 0 ? 'negative' : undefined}
            />
            <Summary
              label="Aylık ortalama"
              value={
                report.totals.averageObservedMonthSpend !== null ? (
                  <MoneyValue value={report.totals.averageObservedMonthSpend} duration={0} />
                ) : (
                  '—'
                )
              }
              note={`${report.totals.spendingMonths} harcama ayı`}
            />
            <Summary
              label="Kaydedilen gelir"
              value={hasIncome ? <MoneyValue value={report.totals.income} duration={0} /> : '—'}
              note="Eklenen gelirler"
              tone={hasIncome ? 'positive' : undefined}
            />
            <Summary
              label="Gelirden kalan"
              value={hasIncome ? <MoneyValue value={report.totals.recordedSurplus} duration={0} /> : '—'}
              note="Banka bakiyesi değil"
              tone={
                hasIncome
                  ? report.totals.recordedSurplus >= 0
                    ? 'positive'
                    : 'negative'
                  : undefined
              }
            />
          </dl>

          {/* Main 12-Col Chart Grid: High-Contrast Income (Emerald) vs Spend (Crimson-Coral) */}
          <div className="analysis-main-grid">
            <Panel
              title="Gelir ve harcama trendi"
              description="Kayıt olmayan aylar boş bırakılır; sıfır harcama varsayılmaz."
            >
              {report.monthly.some((row) => row.hasRecords) ? (
                <>
                  <div className="analysis-legend">
                    <span>
                      <i style={{ background: 'var(--series-spend)' }} />
                      Net harcama
                    </span>
                    <span>
                      <i style={{ background: 'var(--series-income)' }} />
                      Kaydedilen gelir
                    </span>
                  </div>
                  <div
                    className="analysis-chart"
                    role="img"
                    aria-label="Aylık gelir ve net harcama trend grafiği; kesin değerler aşağıdaki aylık tabloda."
                  >
                    <ResponsiveContainer width="100%" height={260}>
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
                            <stop offset="0%" stopColor="var(--series-spend)" stopOpacity={0.22} />
                            <stop offset="100%" stopColor="var(--series-spend)" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id={gradIncomeId} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="var(--series-income)" stopOpacity={0.18} />
                            <stop offset="100%" stopColor="var(--series-income)" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid vertical={false} stroke="var(--grid)" strokeDasharray="3 5" />
                        <XAxis dataKey="month" {...axis} tickFormatter={shortMonth} minTickGap={28} />
                        <YAxis {...axis} width={58} tickFormatter={(value) => moneyCompact(value)} />
                        <Tooltip content={<MoneyTooltip />} />
                        <Area
                          type="monotone"
                          dataKey="recordedIncome"
                          name="Kaydedilen gelir"
                          stroke="var(--series-income)"
                          strokeWidth={2.2}
                          strokeDasharray="6 4"
                          fill={`url(#${gradIncomeId})`}
                          dot={{ r: 3.5, fill: 'var(--series-income)', stroke: 'var(--bg-raised)', strokeWidth: 1.5 }}
                          connectNulls={false}
                          isAnimationActive={false}
                        />
                        <Area
                          type="monotone"
                          dataKey="spending"
                          name="Net harcama"
                          stroke="var(--series-spend)"
                          strokeWidth={2.6}
                          fill={`url(#${gradSpendId})`}
                          dot={{ r: 3.5, fill: 'var(--series-spend)', stroke: 'var(--bg-raised)', strokeWidth: 1.5 }}
                          activeDot={{ r: 5.5, fill: 'var(--series-spend)', stroke: 'var(--bg-raised)', strokeWidth: 2 }}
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

            <Panel title="Harcama dağılımı" description="Dilime dokunup kategoriyi öne çıkar.">
              {report.categories.length ? (
                <div className="analysis-pie">
                  {donutSlices.length > 0 && (
                    <div className="analysis-chart" role="img" aria-label="Kategorilere göre harcama dağılımı.">
                      <InteractiveDonutChart
                        data={donutSlices}
                        height={220}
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

          {report.categories.length > 0 && (
            <CategoryExplorerPanel
              report={report}
              donutSlices={donutSlices}
              selectedCategory={selectedExplorerCategory}
              explorerTransactions={explorerTransactions}
              overallScope={windowRange === 'all'}
              onSelectCategory={openCategory}
              onOpenTransactions={openTransactions}
            />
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
                Günlük &amp; Kategori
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
                Alışkanlık &amp; Tablo
              </button>
            </div>
          </div>

          {deepTab === 'mom' && (
            <MonthOverMonthCategoryRadar
              monthly={report.monthly}
              onSelectCategory={openCategory}
            />
          )}

          {deepTab === 'daily' && (
            <>
              <DailySpending
                report={report}
                transactions={transactions}
                asOf={asOf}
                category={activeCategory}
                onCategory={setCategory}
              />

              <MonthlyCategoryTrendPanel
                report={report}
                activeCategory={activeCategory}
                onCategoryChange={setCategory}
              />
            </>
          )}

          {deepTab === 'tables' && <AnalysisTablesTab report={report} />}
        </>
      )}

      <FinanceNotice />
    </div>
  )
}
