import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeftRight, ChevronDown, ChevronRight, Coins, Plus, RefreshCw, Trash2, WifiOff } from 'lucide-react'
import { useStore } from '../store/AppStore'
import { navigateTo, type ViewId } from '../app/navigation'
import { RouteLink } from '../app/RouteLink'
import { useNow } from '../app/useNow'
import {
  ASSET_INSTRUMENTS,
  formatAssetQuantity,
  isManualAsset,
  parseAssetQuantity,
  portfolioValue,
  quantityInput,
  type AssetHolding,
  type AssetInstrument,
  type AssetQuote,
  type AssetQuotes,
} from '../domain/assets'
import { buildLongitudinalAnalysis } from '../analytics/longitudinal'
import { assetValuationDay } from '../domain/assetsHistory'
import { cachedAssetRates, isQuoteAvailable, isQuoteStale, refreshAssetRates, type RateSnapshot } from '../platform/rates'
import { uid } from '../core/hash'
import { money2, parseTrAmount } from '../core/money'
import { Button, Empty, Field, Skeleton, TextInput } from '../ui/primitives'
import { Select } from '../ui/Select'
import { FlowScreen } from '../ui/Modal'
import { MoneyValue } from '../ui/MoneyValue'
import { FinanceNotice } from '../ui/FinanceNotice'
import { InteractiveDonutChart, type DonutSlice } from '../ui/charts'
import { useFeedback } from '../ui/Feedback'
import { trackProductEvent } from '../platform/analytics'
import { useAssetValuationCapture } from '../hooks/useAssetValuationCapture'
import { hapticTap } from '../platform/haptics'
import { AnalysisSegmentSwitch } from './analysis/analysisHelpers'
import { AssetHistoryChart, AssetHistoryEditor } from './analysis/AssetHistorySection'
import './assets.css'

const stamp = (value: number) =>
  new Date(value).toLocaleString('tr-TR', {
    timeZone: 'Europe/Istanbul',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
const quoteStamp = (value: AssetQuote) =>
  value.kind === 'reference'
    ? new Date(value.asOf).toLocaleDateString('tr-TR', {
        timeZone: 'Europe/Istanbul',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : stamp(value.asOf)
const currencyInstruments = ASSET_INSTRUMENTS.filter(({ id }) => !isManualAsset(id))
const unitPriceInput = (value?: number) => value === undefined ? '' : (value / 100).toFixed(2).replace('.', ',')

export function AssetsView({
  onNavigate = navigateTo,
  privateMode = false,
}: {
  onNavigate?: (view: ViewId) => void
  privateMode?: boolean
}) {
  const { state, dispatch, overall } = useStore()
  const feedback = useFeedback()
  const now = useNow(60_000)
  const asOf = assetValuationDay(now)
  const holdings = state.profile.assets ?? []
  const latestHoldings = useRef(holdings)
  latestHoldings.current = holdings
  const [snapshot, setSnapshot] = useState<RateSnapshot | null>(() => cachedAssetRates())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [editor, setEditor] = useState<{ holding: AssetHolding | null } | null>(null)
  const [historyEditor, setHistoryEditor] = useState(false)
  const [activeInstrument, setActiveInstrument] = useState<string | null>(null)
  const mounted = useRef(false)
  const pending = useRef(false)

  const refresh = useCallback(async (force = false) => {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    setError('')
    try {
      const result = await refreshAssetRates(force)
      if (mounted.current) setSnapshot(result)
    } catch {
      if (mounted.current) setError('Kurlar alınamadı. Kayıtların güvende; yeniden deneyebilirsin.')
    } finally {
      pending.current = false
      if (mounted.current) setBusy(false)
    }
  }, [])

  useEffect(() => {
    mounted.current = true
    void refresh()
    return () => {
      mounted.current = false
    }
  }, [refresh])

  const quotes = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(snapshot?.quotes ?? {}).filter(([, quote]) => quote && isQuoteAvailable(quote, now)),
      ),
    [snapshot, now],
  )
  useAssetValuationCapture(quotes)

  const portfolio = useMemo(() => portfolioValue(holdings, quotes), [holdings, quotes])

  const historyReport = useMemo(
    () =>
      buildLongitudinalAnalysis({
        transactions: state.transactions,
        statements: state.statements,
        asOf,
        holdings,
        quotes,
        assetValuations: state.profile.assetValuations,
      }),
    [state.transactions, state.statements, asOf, holdings, quotes, state.profile.assetValuations],
  )

  const usedQuotes = useMemo(
    () =>
      holdings
        .map((holding) => quotes[holding.instrument])
        .filter((quote): quote is AssetQuote => Boolean(quote)),
    [holdings, quotes],
  )
  const oldest = usedQuotes.reduce<AssetQuote | undefined>(
    (min, quote) => (!min || quote.asOf < min.asOf ? quote : min),
    undefined,
  )
  const stale = usedQuotes.some((quote) => isQuoteStale(quote, now))
  const cached = usedQuotes.some((quote) => quote.cached)
  const reference = usedQuotes.some((quote) => quote.kind === 'reference')

  const distribution = useMemo(
    () =>
      portfolio.rows
        .filter((row) => row.value !== null && row.value > 0)
        .map((row) => {
          const instrument = ASSET_INSTRUMENTS.find((item) => item.id === row.holding.instrument)!
          return {
            id: instrument.id,
            label: instrument.label,
            color: instrument.color,
            value: row.value!,
          }
        })
        .sort((a, b) => b.value - a.value),
    [portfolio.rows],
  )

  const donutSlices = useMemo<DonutSlice[]>(
    () => distribution.map((item) => ({ id: item.id, label: item.label, value: item.value, color: item.color })),
    [distribution],
  )

  const save = (instrument: AssetInstrument, quantityMicros: number, previous: AssetHolding | undefined, manualUnitPriceMinor?: number) => {
    const current = latestHoldings.current
    const existing = previous ?? current.find((item) => item.instrument === instrument)
    const nextHolding: AssetHolding = {
      id: existing?.id ?? uid('asset'),
      instrument,
      quantityMicros,
      updatedAt: Date.now(),
      ...(manualUnitPriceMinor === undefined ? {} : { manualUnitPriceMinor }),
    }
    const next = existing
      ? current.map((item) => (item.id === existing.id ? nextHolding : item))
      : [...current, nextHolding]
    dispatch({ type: 'setProfile', profile: { assets: next } })
    void trackProductEvent('asset_saved')
    setEditor(null)
    feedback({
      message: existing ? 'Varlık güncellendi.' : 'Varlık eklendi.',
      undo: () => dispatch({ type: 'setProfile', profile: { assets: current } }),
    })
  }

  const remove = (holding: AssetHolding) => {
    const current = latestHoldings.current
    const instrument = ASSET_INSTRUMENTS.find((item) => item.id === holding.instrument)
    dispatch({ type: 'setProfile', profile: { assets: current.filter((item) => item.id !== holding.id) } })
    void trackProductEvent('asset_deleted')
    feedback({
      message: `${instrument?.label ?? 'Varlık'} kaldırıldı.`,
      undo: () => dispatch({ type: 'setProfile', profile: { assets: current } }),
    })
  }

  const liabilities = useMemo(() => {
    const statementDebt = state.statements.reduce((sum, st) => {
      const debt = st.summary?.totalDebt ?? st.reconciliation?.printedDebt ?? 0
      return sum + Math.max(0, debt)
    }, 0)
    const installmentRemaining = overall.installments
      .filter((i) => i.remainingCount > 0)
      .reduce((sum, i) => sum + i.remainingAmount, 0)
    return { statementDebt, installmentRemaining }
  }, [state.statements, overall.installments])

  const assetTotalMinor = portfolio.total ?? portfolio.knownValue ?? 0
  const netWorthMinor = assetTotalMinor - liabilities.statementDebt
  const hasCurrencyHoldings = holdings.some((holding) => !isManualAsset(holding.instrument))
  const ratesLoading = hasCurrencyHoldings && !snapshot && !error
  const rateWarning = error || snapshot?.warning ||
    (stale ? 'Bazı fiyatlar güncelliğini yitirdi. Toplam, ekranda belirtilen tarihteki veriye dayanır.' : '')

  const refreshButton = (
    <button
      type="button"
      className="quiet-button"
      onClick={() => {
        hapticTap()
        void refresh(true)
      }}
      disabled={busy}
    >
      <RefreshCw size={15} className={busy ? 'assets-refreshing' : ''} aria-hidden="true" />
      {busy ? 'Alınıyor…' : 'Yenile'}
    </button>
  )

  return (
    <div className="assets-page">
      <header className="assets-page-head">
        <div className="assets-page-head__top">
          <h1 className="max-md:sr-only">Varlıklar</h1>
          <AnalysisSegmentSwitch active="assets" onNavigate={onNavigate} />
        </div>
        {holdings.length > 0 && (
          <div className="assets-page-head__actions">
            {refreshButton}
            <Button variant="primary" size="sm" onClick={() => setEditor({ holding: null })}>
              <Plus size={16} aria-hidden="true" /> Varlık ekle
            </Button>
          </div>
        )}
      </header>

      {/* Flat Hairline Portfolio Summary Strip (replaces bento-hero + nested FinanceMetric boxes) */}
      {holdings.length > 0 && (
        <section className="assets-strip" aria-labelledby="assets-total-title">
          <div className="assets-strip__lead">
            <div className="assets-strip__lead-head">
              <h2 id="assets-total-title">
                {portfolio.missing && portfolio.knownValue !== null
                  ? 'Bilinen varlık değeri'
                  : 'Varlık portföyü'}
              </h2>
              {oldest && (
                <span className={`assets-rate-pill ${stale || cached ? 'is-cached' : ''}`}>
                  {stale
                    ? 'Eski kur'
                    : cached
                      ? 'Önbellek'
                      : reference
                        ? 'Referans'
                        : 'Güncel'}
                  {' · '}
                  {quoteStamp(oldest)}
                </span>
              )}
            </div>

            <div className="assets-total num">
              {ratesLoading && portfolio.total === null ? (
                <Skeleton className="h-9 w-36" />
              ) : portfolio.total !== null || portfolio.knownValue !== null ? (
                <MoneyValue value={(portfolio.total ?? portfolio.knownValue)!} duration={0} privateMode={privateMode} />
              ) : (
                <span>—</span>
              )}
            </div>

            <p className="assets-strip__note">
              {ratesLoading
                ? 'ECB referans kurları alınıyor…'
                : portfolio.missing
                  ? `${portfolio.missing} varlık için fiyat bulunamadı.`
                  : `${holdings.length} birikim kaleminin tahmini TL karşılığı`}
            </p>

            {distribution.length > 0 && portfolio.knownValue && portfolio.knownValue > 0 && (
              <div
                className="assets-alloc-bar"
                role="img"
                aria-label={
                  privateMode
                    ? 'Portföy dağılım çubuğu, tutarlar gizli.'
                    : `Portföy dağılımı: ${distribution
                        .map((item) => `${item.label} %${Math.round((item.value / portfolio.knownValue!) * 100)}`)
                        .join(', ')}`
                }
              >
                {privateMode ? (
                  <span className="assets-alloc-bar__masked" />
                ) : (
                  distribution.map((item) => {
                    const pctShare = (item.value / portfolio.knownValue!) * 100
                    const isSelected = activeInstrument === item.id
                    const isDimmed = activeInstrument !== null && !isSelected
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className="assets-alloc-bar__seg"
                        style={{
                          flexGrow: Math.max(0.5, pctShare),
                          backgroundColor: item.color,
                          opacity: isDimmed ? 0.3 : 1,
                        }}
                        title={`${item.label}: %${Math.round(pctShare)}`}
                        aria-label={`${item.label}: %${Math.round(pctShare)}`}
                        onClick={() => {
                          hapticTap()
                          setActiveInstrument(isSelected ? null : item.id)
                        }}
                      />
                    )
                  })
                )}
              </div>
            )}
          </div>

          <dl className="assets-strip__cells">
            <div className="assets-strip__cell">
              <dt>Ekstre borcu</dt>
              <dd className="num">
                <MoneyValue value={liabilities.statementDebt} duration={0} privateMode={privateMode} />
              </dd>
              <span>
                Açık taksit <MoneyValue value={liabilities.installmentRemaining} duration={0} privateMode={privateMode} />
              </span>
            </div>

            <div className="assets-strip__cell">
              <dt>Net varlık</dt>
              <dd className={`num ${netWorthMinor >= 0 ? 'is-positive' : 'is-negative'}`}>
                {portfolio.total === null && portfolio.knownValue === null ? (
                  '—'
                ) : (
                  <MoneyValue value={netWorthMinor} duration={0} privateMode={privateMode} />
                )}
              </dd>
              <span>Portföy eksi borç</span>
            </div>
          </dl>
        </section>
      )}

      {hasCurrencyHoldings && rateWarning && (
        <div className="assets-notice" role="status">
          <WifiOff size={17} aria-hidden="true" />
          <p>{rateWarning}</p>
        </div>
      )}

      {holdings.length > 0 ? (
        <div className="assets-workspace">
          {/* Clean Grouped Holdings List (fixed mobile single-row layout) */}
          <section className="neta-surface assets-card" aria-labelledby="holdings-title">
            <div className="assets-section-heading">
              <h2 id="holdings-title">Birikimlerin</h2>
              <span className="num">{holdings.length} kayıt</span>
            </div>
            <ul className="assets-holding-list">
              {portfolio.rows.map(({ holding, value }) => {
                const instrument = ASSET_INSTRUMENTS.find((item) => item.id === holding.instrument)!
                const currentQuote = quotes[holding.instrument]
                return (
                  <li key={holding.id} className="assets-holding">
                    <button
                      type="button"
                      className="assets-holding-main"
                      onClick={() => {
                        hapticTap()
                        setEditor({ holding })
                      }}
                    >
                      <span
                        className="assets-instrument-mark"
                        style={{ color: instrument.color }}
                        aria-hidden="true"
                      >
                        <Coins size={18} />
                      </span>
                      <span className="assets-holding-copy">
                        <strong>{instrument.label}</strong>
                        <small className="num" data-masked={privateMode ? 'true' : undefined}>
                          {privateMode
                            ? `••• ${instrument.unit}`
                            : `${formatAssetQuantity(holding.quantityMicros)} ${instrument.unit}`}
                          {currentQuote && ' · ECB'}
                          {isManualAsset(holding.instrument) && (holding.manualUnitPriceMinor === undefined
                            ? ' · Birim fiyat gir'
                            : privateMode
                              ? ' · Manuel fiyat'
                              : ` · Manuel fiyat ${money2(holding.manualUnitPriceMinor)}`)}
                        </small>
                      </span>
                      <span className="assets-holding-value num" data-masked={privateMode ? 'true' : undefined}>
                        <strong>{value === null ? '—' : privateMode ? '••••' : money2(value)}</strong>
                      </span>
                    </button>
                    <button
                      type="button"
                      className="assets-delete"
                      aria-label={`${instrument.label} varlığını sil`}
                      onClick={() => remove(holding)}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>

          {/* Portfolio Allocation Donut */}
          <section className="neta-surface assets-card assets-allocation" aria-labelledby="allocation-title">
            <h2 id="allocation-title">
              {portfolio.missing ? 'Fiyatlanabilen dağılım' : 'Portföy dağılımı'}
            </h2>
            {donutSlices.length && portfolio.knownValue ? (
              <>
                <div className="mt-2">
                  <InteractiveDonutChart
                    data={donutSlices}
                    height={196}
                    activeId={activeInstrument}
                    onSelect={setActiveInstrument}
                    privateMode={privateMode}
                    totalLabel="Portföy"
                  />
                </div>
                <ul className="assets-alloc-list">
                  {distribution.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        aria-pressed={activeInstrument === item.id}
                        onClick={() => setActiveInstrument(activeInstrument === item.id ? null : item.id)}
                      >
                        <i aria-hidden="true" style={{ background: item.color }} />
                        <strong>{item.label}</strong>
                        <span className="num" data-masked={privateMode ? 'true' : undefined}>
                          {privateMode ? '••%' : `%${Math.round((item.value / portfolio.knownValue!) * 100)}`}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="assets-muted-note">Fiyatlar geldiğinde dağılımın burada görünür.</p>
            )}
          </section>
        </div>
      ) : (
        <Empty
          icon={<Coins size={26} />}
          title="İlk varlığını ekle"
          description="Altın ve gümüş için birim fiyatını gir. Döviz için ECB referans kurlarıyla tahmini TL karşılığını gör."
          action={
            <Button variant="primary" onClick={() => setEditor({ holding: null })}>
              <Plus size={16} aria-hidden="true" /> Varlık ekle
            </Button>
          }
        />
      )}

      {/* Portfolio History with explicit observed vs estimated provenance */}
      <section className="neta-surface assets-card" aria-label="Varlık geçmişi">
        <div className="assets-section-heading">
          <div>
            <h2>Varlık geçmişi</h2>
            <div className="assets-provenance-row">
              <span className="assets-provenance-pill is-observed">
                Gözlemlenmiş geçmiş ({historyReport.assetHistory.length} ay)
              </span>
              <span className="assets-provenance-pill is-estimated">
                Tahmini canlı kur (ECB / Manuel)
              </span>
            </div>
          </div>
          <Button size="sm" variant="secondary" onClick={() => setHistoryEditor(true)}>
            <Plus size={14} aria-hidden="true" /> Geçmiş ay ekle
          </Button>
        </div>
        <AssetHistoryChart report={historyReport} privateMode={privateMode} />
      </section>

      <details className="neta-surface assets-converter">
        <summary>
          <ArrowLeftRight size={17} aria-hidden="true" />
          <span>Döviz çevirici</span>
          <ChevronDown size={16} aria-hidden="true" />
        </summary>
        <div className="border-t border-line pt-4">
          {!hasCurrencyHoldings && (
            <div className="flex flex-wrap items-center gap-3">
              {refreshButton}
              <p role="status" className="text-label text-muted">
                {rateWarning || (busy ? 'Fiyatlar alınıyor…' : oldest ? `${quoteStamp(oldest)} itibarıyla` : 'Fiyat bulunamadı.')}
              </p>
            </div>
          )}
          <LiveRateConverter quotes={quotes} />
        </div>
      </details>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <RouteLink view="future" routeId="scenario" onNavigate={onNavigate} className="quiet-button">
          Tasarruf senaryosu <ChevronRight size={16} aria-hidden="true" />
        </RouteLink>
      </div>

      <details className="assets-methodology">
        <summary>Fiyatlar nasıl hesaplanıyor?</summary>
        <div>
          <p>
            Kaynak Avrupa Merkez Bankası (ECB). Euro karşılığı doğrudan ECB referans kurundan alınır.
            Doların TL karşılığı, aynı tarihli EUR/TRY kurunun EUR/USD kuruna bölünmesiyle hesaplanır.
            Bağlantı yoksa son tarihli ECB kuru gösterilir.
          </p>
          <p>
            Altın ve gümüşün TL karşılığı girdiğin birim fiyatla hesaplanır. Fiyatı eksik kalemler toplam dışında gösterilir.
          </p>
          <div className="assets-source-links">
            <a href="https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html" target="_blank" rel="noreferrer">
              ECB döviz referans kurları
            </a>
          </div>
        </div>
      </details>
      <FinanceNotice />

      {editor && (
        <AssetEditor
          holding={editor.holding}
          holdings={holdings}
          quotes={quotes}
          onSave={save}
          onClose={() => setEditor(null)}
        />
      )}
      {historyEditor && <AssetHistoryEditor onClose={() => setHistoryEditor(false)} />}
    </div>
  )
}

function LiveRateConverter({ quotes }: { quotes: AssetQuotes }) {
  const [amountText, setAmountText] = useState('10000')
  const [sourceUnit, setSourceUnit] = useState<'try' | AssetInstrument>('try')

  const numericAmount = useMemo(() => {
    const cleaned = amountText.trim().replace(/\./g, '').replace(',', '.')
    const parsed = Number(cleaned)
    return cleaned && Number.isFinite(parsed) && parsed >= 0 ? parsed : null
  }, [amountText])

  const amountInTry = useMemo(() => {
    if (numericAmount === null || sourceUnit === 'try') return numericAmount
    const q = quotes[sourceUnit]
    if (!q || q.tryPerUnit <= 0) return null
    const converted = numericAmount * q.tryPerUnit
    return Number.isFinite(converted * 100) ? converted : null
  }, [numericAmount, sourceUnit, quotes])

  const fmtQty = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 3 })

  return (
    <div>
      <div className="mt-3 grid grid-cols-2 gap-2" aria-label="ECB referans kurları">
        {currencyInstruments.map((inst) => {
          const q = quotes[inst.id]
          return (
            <div
              key={inst.id}
              className="min-w-0 rounded-[var(--radius)] border border-line bg-sunken px-3 py-2.5"
            >
              <div className="flex items-center gap-1.5 truncate text-xs font-medium text-muted">
                <i className="h-2 w-2 shrink-0 rounded-full" style={{ background: inst.color }} aria-hidden="true" />
                <span className="truncate">{inst.label}</span>
              </div>
              <strong className="num mt-1 block break-words text-body font-semibold text-ink">
                {q ? money2(Math.round(q.tryPerUnit * 100)) : '—'}
              </strong>
            </div>
          )
        })}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_200px]">
        <Field label="Çevrilecek miktar">
          <TextInput
            name="conversionAmount"
            inputMode="decimal"
            autoComplete="off"
            maxLength={24}
            value={amountText}
            onChange={(e) => setAmountText(e.target.value)}
            placeholder="Örn. 10000"
            aria-invalid={Boolean(amountText.trim() && numericAmount === null)}
          />
        </Field>
        <Field label="Kaynak birim">
          <Select
            ariaLabel="Kaynak birim"
            value={sourceUnit}
            onChange={(next) => setSourceUnit(next as 'try' | AssetInstrument)}
            options={[
              { value: 'try', label: 'Türk Lirası (₺)', dot: 'var(--accent)' },
              ...currencyInstruments.map((inst) => ({
                value: inst.id,
                label: `${inst.label} (${inst.unit})`,
                dot: inst.color,
              })),
            ]}
          />
        </Field>
      </div>
      {amountText.trim() && numericAmount === null && (
        <p className="mt-2 text-label text-negative" role="alert">Geçerli bir miktar yaz. Örnek: 12,50</p>
      )}
      {numericAmount !== null && amountInTry === null && (
        <p className="mt-2 text-label text-muted" role="status">Seçtiğin birimin fiyatı bulunamadı.</p>
      )}

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3" aria-label="Çeviri sonuçları">
        <div className="min-w-0 rounded-[var(--radius)] border border-accent-border bg-accent-soft p-3">
          <span className="block truncate text-xs font-medium text-accent-text">Türk Lirası</span>
          <strong className="num mt-1 block break-words text-body font-semibold text-ink">
            {amountInTry === null ? '—' : money2(Math.round(amountInTry * 100))}
          </strong>
        </div>
        {currencyInstruments.map((inst) => {
          const q = quotes[inst.id]
          const converted = amountInTry !== null && q && q.tryPerUnit > 0 ? amountInTry / q.tryPerUnit : null
          return (
            <div
              key={inst.id}
              className="min-w-0 rounded-[var(--radius)] border border-line bg-sunken p-3"
            >
              <span className="block truncate text-xs font-medium text-muted">{inst.label}</span>
              <strong className="num mt-1 block break-words text-body font-semibold text-ink">
                {converted !== null ? `${fmtQty.format(converted)} ${inst.unit}` : '—'}
              </strong>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function AssetEditor({
  holding,
  holdings,
  quotes,
  onSave,
  onClose,
}: {
  holding: AssetHolding | null
  holdings: AssetHolding[]
  quotes: Record<string, AssetQuote>
  onSave: (instrument: AssetInstrument, quantityMicros: number, previous: AssetHolding | undefined, manualUnitPriceMinor?: number) => void
  onClose: () => void
}) {
  const [instrument, setInstrument] = useState<AssetInstrument>(
    () =>
      holding?.instrument ??
      ASSET_INSTRUMENTS.find((item) => !holdings.some((row) => row.instrument === item.id))?.id ??
      'gold-gram',
  )
  const existing = holding ?? holdings.find((row) => row.instrument === instrument)
  const [quantity, setQuantity] = useState(() => (existing ? quantityInput(existing.quantityMicros) : ''))
  const [priceText, setPriceText] = useState(() => unitPriceInput(existing?.manualUnitPriceMinor))
  const [priceChecked, setPriceChecked] = useState(false)
  const submitted = useRef(false)
  const definition = ASSET_INSTRUMENTS.find((item) => item.id === instrument)!
  const micros = parseAssetQuantity(quantity)
  const manual = isManualAsset(instrument)
  const trimmedPrice = priceText.trim()
  const parsedPrice = /^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(trimmedPrice) ? parseTrAmount(trimmedPrice) : 0
  const manualUnitPriceMinor = manual && Number.isSafeInteger(parsedPrice) && parsedPrice > 0 && parsedPrice < 100_000_000_000
    ? parsedPrice : undefined
  const priceInvalid = manual && Boolean(trimmedPrice) && manualUnitPriceMinor === undefined
  const estimate = micros === null ? null : portfolioValue([{
    id: 'preview', instrument, quantityMicros: micros, updatedAt: 0, manualUnitPriceMinor,
  }], quotes).total

  return (
    <FlowScreen
      open
      onClose={onClose}
      title={existing ? 'Varlığını düzenle' : 'Varlık ekle'}
      description={manual ? 'Tahmini TL karşılığı için birim fiyat da girebilirsin.' : 'TL karşılığı ECB referans kuruna göre hesaplanır.'}
      size="sm"
    >
      <form
        className="asset-editor"
        onSubmit={(event) => {
          event.preventDefault()
          if (micros === null || submitted.current) return
          if (priceInvalid) {
            setPriceChecked(true)
            const field = event.currentTarget.elements.namedItem('assetUnitPrice')
            if (field instanceof HTMLInputElement) field.focus()
            return
          }
          submitted.current = true
          onSave(instrument, micros, existing, manualUnitPriceMinor)
        }}
      >
        <Field label="Varlık türü">
          <Select
            ariaLabel="Varlık türü"
            value={instrument}
            disabled={Boolean(holding)}
            onChange={(next) => {
              const id = next as AssetInstrument
              setInstrument(id)
              const row = holdings.find((item) => item.instrument === id)
              setQuantity(row ? quantityInput(row.quantityMicros) : '')
              setPriceText(unitPriceInput(row?.manualUnitPriceMinor))
              setPriceChecked(false)
            }}
            options={ASSET_INSTRUMENTS.map((item) => ({
              value: item.id,
              label: item.label,
              dot: item.color,
            }))}
          />
        </Field>
        <Field
          label={`Elindeki toplam miktar (${definition.unit})`}
          hint="En fazla 6 ondalık basamak. Örnek: 12,5"
        >
          <TextInput
            name="assetQuantity"
            inputMode="decimal"
            autoComplete="off"
            value={quantity}
            maxLength={24}
            onChange={(event) => setQuantity(event.target.value)}
            placeholder="0"
            aria-invalid={Boolean(quantity && micros === null)}
          />
        </Field>
        {quantity && micros === null && (
          <p className="asset-editor-error" role="alert">
            Sıfırdan büyük geçerli bir miktar yaz. Örnek: 12,5
          </p>
        )}
        {manual && (
          <Field
            label={`Birim fiyat (TL / ${definition.unit})`}
            hint={priceChecked && priceInvalid
              ? 'Sıfırdan büyük bir fiyat yaz. Örnek 6.250,50.'
              : 'İsteğe bağlı. Örnek 6.250,50.'}
          >
            <TextInput
              name="assetUnitPrice"
              inputMode="decimal"
              autoComplete="off"
              enterKeyHint="done"
              value={priceText}
              maxLength={22}
              onBlur={() => setPriceChecked(true)}
              onChange={(event) => setPriceText(event.target.value)}
              aria-invalid={priceChecked && priceInvalid}
            />
          </Field>
        )}
        {existing && !holding && (
          <p className="asset-editor-note">
            Bu varlık zaten kayıtlı. Mevcut kaydı güncelleyeceksin.
          </p>
        )}
        <div className="asset-editor-estimate">
          <span>Tahmini TL karşılığı</span>
          <strong className="num">
            {estimate === null ? manual ? 'Birim fiyat gir' : 'Kur bekleniyor' : money2(estimate)}
          </strong>
          <small>{definition.note}</small>
        </div>
        <Button type="submit" variant="primary" disabled={micros === null}>
          {existing ? 'Değişiklikleri kaydet' : 'Varlığı kaydet'}
        </Button>
      </form>
    </FlowScreen>
  )
}
