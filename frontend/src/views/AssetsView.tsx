import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeftRight, ChevronDown, ChevronRight, Coins, Edit3, Plus, RefreshCw, Trash2, WifiOff } from 'lucide-react'
import { useStore } from '../store/AppStore'
import { navigateTo } from '../app/navigation'
import { RouteLink } from '../app/RouteLink'
import { useNow } from '../app/useNow'
import {
  ASSET_INSTRUMENTS,
  formatAssetQuantity,
  parseAssetQuantity,
  portfolioValue,
  quantityInput,
  type AssetHolding,
  type AssetInstrument,
  type AssetQuote,
  type AssetQuotes,
} from '../domain/assets'
import { cachedAssetRates, isQuoteAvailable, isQuoteStale, refreshAssetRates, type RateSnapshot } from '../platform/rates'
import { uid } from '../core/hash'
import { money2 } from '../core/money'
import { Button, Empty, Field, Skeleton, TextInput } from '../ui/primitives'
import { Select } from '../ui/Select'
import { FlowScreen } from '../ui/Modal'
import { MoneyValue } from '../ui/MoneyValue'
import { FinanceNotice } from '../ui/FinanceNotice'
import { FinanceMetric } from '../ui/FinanceMetric'
import { InteractiveDonutChart, type DonutSlice } from '../ui/charts'
import { Stagger } from '../ui/motion'
import { useFeedback } from '../ui/Feedback'
import { trackProductEvent } from '../platform/analytics'
import { useAssetValuationCapture } from '../hooks/useAssetValuationCapture'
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
const provider = (value: AssetQuote) =>
  value.source === 'truncgil' ? 'Truncgil' : value.source === 'frankfurter' ? 'Frankfurter' : 'ExchangeRate-API'

export function AssetsView() {
  const { state, dispatch, overall } = useStore()
  const feedback = useFeedback()
  const now = useNow(60_000)
  const holdings = state.profile.assets ?? []
  const latestHoldings = useRef(holdings)
  latestHoldings.current = holdings
  const [snapshot, setSnapshot] = useState<RateSnapshot | null>(() => cachedAssetRates())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [editor, setEditor] = useState<{ holding: AssetHolding | null } | null>(null)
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

  const portfolio = portfolioValue(holdings, quotes)
  const relevantQuotes = holdings
    .map((row) => quotes[row.instrument])
    .filter((value): value is AssetQuote => Boolean(value))
  const stale = relevantQuotes.some((value) => isQuoteStale(value, now))
  const cached = relevantQuotes.some((value) => value.cached)
  const reference = relevantQuotes.some((value) => value.kind === 'reference')
  const displayedQuotes = holdings.length ? relevantQuotes : Object.values(quotes)
  const oldest = displayedQuotes.reduce<AssetQuote | undefined>(
    (acc, value) => (!acc || value.asOf < acc.asOf ? value : acc),
    undefined,
  )

  const distribution = useMemo(
    () =>
      ASSET_INSTRUMENTS.map((item) => ({
        ...item,
        value: portfolio.rows
          .filter((row) => row.holding.instrument === item.id)
          .reduce((sum, row) => sum + (row.value ?? 0), 0),
      })).filter((row) => row.value > 0),
    [portfolio.rows],
  )

  const donutSlices = useMemo<DonutSlice[]>(
    () => distribution.map((item) => ({ id: item.id, label: item.label, value: item.value, color: item.color })),
    [distribution],
  )

  const remove = (holding: AssetHolding) => {
    dispatch({ type: 'setProfile', profile: { assets: holdings.filter((row) => row.id !== holding.id) } })
    void trackProductEvent('asset_deleted')
    feedback({
      message: 'Varlık silindi.',
      undo: () => {
        if (!latestHoldings.current.some((row) => row.id === holding.id)) {
          dispatch({ type: 'setProfile', profile: { assets: [...latestHoldings.current, holding] } })
        }
      },
    })
  }

  const save = (instrument: AssetInstrument, quantityMicros: number, previous: AssetHolding | undefined) => {
    const saved: AssetHolding = {
      id: previous?.id ?? uid('asset-'),
      instrument,
      quantityMicros,
      updatedAt: Date.now(),
    }
    const assets = previous
      ? holdings.map((row) => (row.id === previous.id ? saved : row))
      : [...holdings, saved]
    dispatch({ type: 'setProfile', profile: { assets } })
    setEditor(null)
    void trackProductEvent('asset_saved')
    feedback({
      message: previous ? 'Varlığın güncellendi.' : 'Varlık eklendi.',
      undo: () => {
        const current = latestHoldings.current
        dispatch({
          type: 'setProfile',
          profile: {
            assets: previous
              ? current.map((row) => (row.id === saved.id ? previous : row))
              : current.filter((row) => row.id !== saved.id),
          },
        })
      },
    })
  }

  // Total statement debt & open installment load for Net Worth comparison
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
  const ratesLoading = !snapshot && !error
  const rateWarning = error || snapshot?.warning ||
    (stale ? 'Bazı fiyatlar güncelliğini yitirdi. Toplam, ekranda belirtilen tarihteki veriye dayanır.' : '')
  const refreshButton = (
    <button type="button" className="quiet-button" onClick={() => void refresh(true)} disabled={busy}>
      <RefreshCw size={15} className={busy ? 'assets-refreshing' : ''} aria-hidden="true" />
      {busy ? 'Kurlar alınıyor…' : rateWarning ? 'Yeniden dene' : 'Kurları yenile'}
    </button>
  )

  return (
    <div className="assets-page space-y-5">
      <header className="dashboard-title">
        <div>
          <h1 className="max-[799px]:sr-only">Varlıklar</h1>
          <p>Altın, gümüş ve döviz birikimlerinin TL karşılığını izle.</p>
        </div>
        {holdings.length > 0 && (
          <Button variant="primary" onClick={() => setEditor({ holding: null })}>
            <Plus size={17} aria-hidden="true" /> Varlık ekle
          </Button>
        )}
      </header>

      {holdings.length > 0 && <Stagger index={0}>
        <section className="bento-hero bento-hero--gold assets-summary" aria-labelledby="assets-total-title">
          <div className="assets-summary-value min-w-0 flex-1">
            <h2 id="assets-total-title">
              {portfolio.missing && portfolio.knownValue !== null ? 'Fiyatı bilinen varlıkların değeri' : 'Varlıklarının TL karşılığı'}
            </h2>
            <div className="assets-total">
              {ratesLoading && portfolio.total === null ? (
                <Skeleton className="h-9 w-36" />
              ) : portfolio.total !== null || portfolio.knownValue !== null ? (
                <MoneyValue value={(portfolio.total ?? portfolio.knownValue)!} />
              ) : (
                <span className="num">—</span>
              )}
            </div>
            <p>
              {ratesLoading ? 'Piyasa fiyatları alınıyor…'
                : portfolio.missing ? `${portfolio.missing} varlık için fiyat bulunamadı.`
                  : `${holdings.length} varlık kaleminin kaynak fiyatlarına göre tahmini değeri.`}
            </p>

            <div className="mt-4 grid grid-cols-1 gap-2.5 min-[480px]:grid-cols-2">
              <FinanceMetric
                label="Kayıtlı ekstre borcu"
                value={<MoneyValue value={liabilities.statementDebt} />}
                detail={<>Açık taksit <MoneyValue value={liabilities.installmentRemaining} /></>}
              />
              <FinanceMetric
                label={portfolio.missing ? 'Fiyatı bilinen net varlık' : 'Net varlık'}
                value={portfolio.total === null && portfolio.knownValue === null ? '—' : <MoneyValue value={netWorthMinor} />}
                detail="Portföy değeri eksi ekstre borcu"
              />
            </div>
          </div>

          <div className="assets-summary-state">
            {refreshButton}
            <p role="status">
              {busy
                ? 'Kaynaklar kontrol ediliyor.'
                : oldest
                  ? `${quoteStamp(oldest)} itibarıyla`
                  : snapshot?.fetchedAt
                    ? 'Fiyatlar henüz bulunamadı.'
                    : 'Fiyatlar hazırlanıyor.'}
            </p>
            {oldest && (
              <span className={`assets-rate-badge ${stale || cached ? 'is-cached' : ''}`}>
                {stale
                  ? 'Eski fiyat · tarihi kontrol et'
                  : cached
                    ? 'Önbellekteki son fiyatlar'
                    : reference
                      ? 'Günlük referans fiyatları'
                      : 'Güncel piyasa referansı'}
              </span>
            )}
          </div>
        </section>
      </Stagger>}

      {holdings.length > 0 && rateWarning && (
        <div className="assets-notice" role="status">
          <WifiOff size={18} aria-hidden="true" />
          <p>{rateWarning}</p>
        </div>
      )}

      {holdings.length > 0 ? (
        <div className="assets-workspace">
          <Stagger index={1}>
            <section className="bento-card" aria-labelledby="holdings-title">
              <div className="assets-section-heading">
                <h2 id="holdings-title">Birikimlerin</h2>
                <span>{holdings.length} kayıt</span>
              </div>
              <ul className="mizan-scroll-box mizan-scroll-box--lg">
                {portfolio.rows.map(({ holding, value }) => {
                  const instrument = ASSET_INSTRUMENTS.find((item) => item.id === holding.instrument)!
                  const currentQuote = quotes[holding.instrument]
                  return (
                    <li key={holding.id} className="assets-holding">
                      <button
                        type="button"
                        className="assets-holding-main"
                        onClick={() => setEditor({ holding })}
                      >
                        <span className="assets-instrument-mark" style={{ color: instrument.color }} aria-hidden="true">
                          <Coins size={20} />
                        </span>
                        <span className="assets-holding-copy">
                          <strong>{instrument.label}</strong>
                          <small className="num">
                            {formatAssetQuantity(holding.quantityMicros)} {instrument.unit}
                          </small>
                          <small>
                            {currentQuote
                              ? `${provider(currentQuote)} · ${quoteStamp(currentQuote)}${currentQuote.cached ? ' · önbellek' : ''}`
                              : 'Fiyat bekleniyor'}
                          </small>
                        </span>
                        <span className="assets-holding-value">
                          <strong className="num">{value === null ? '—' : money2(value)}</strong>
                          <Edit3 size={14} aria-hidden="true" />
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
          </Stagger>

          <Stagger index={2}>
            <section className="bento-card assets-allocation" aria-labelledby="allocation-title">
              <h2 id="allocation-title">
                {portfolio.missing ? 'Fiyatlanabilen dağılım' : 'Portföy dağılımı'}
              </h2>
              {donutSlices.length && portfolio.knownValue ? (
                <>
                  <div className="mt-3">
                    <InteractiveDonutChart
                      data={donutSlices}
                      height={210}
                      activeId={activeInstrument}
                      onSelect={setActiveInstrument}
                      totalLabel="Portföy"
                    />
                  </div>
                  <ul className="mizan-scroll-box mizan-scroll-box--lg">
                    {distribution.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          aria-pressed={activeInstrument === item.id}
                          onClick={() => setActiveInstrument(activeInstrument === item.id ? null : item.id)}
                        >
                          <i aria-hidden="true" style={{ background: item.color }} />
                          <strong>{item.label}</strong>
                          <span className="num">
                            %{Math.round((item.value / portfolio.knownValue!) * 100)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p>Fiyatlar geldiğinde dağılımın burada görünür.</p>
              )}
              <p>Varlık eklemek harcama veya gelir oluşturmaz. Kayıtlarını dilediğinde düzenleyebilirsin.</p>
            </section>
          </Stagger>
        </div>
      ) : (
        <div className="mt-6">
          <Empty
            icon={<Coins size={26} />}
            title="İlk varlığını ekle"
            description="Elindeki altın, gümüş veya döviz miktarını kaydet. Güncel TL karşılığını burada görebilirsin."
            action={
              <Button variant="primary" onClick={() => setEditor({ holding: null })}>
                <Plus size={16} aria-hidden="true" /> Varlık ekle
              </Button>
            }
          />
        </div>
      )}

      <details className="bento-card assets-converter">
        <summary>
          <ArrowLeftRight size={18} aria-hidden="true" />
          <span>Altın ve döviz çevirici</span>
          <ChevronDown size={16} aria-hidden="true" />
        </summary>
        <div className="border-t border-line pt-4">
          {holdings.length === 0 && (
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

      <RouteLink view="future" routeId="scenario" onNavigate={navigateTo} className="quiet-button">
        Tasarruf senaryosu <ChevronRight size={16} aria-hidden="true" />
      </RouteLink>

      <details className="assets-methodology">
        <summary>Fiyatlar nasıl hesaplanıyor?</summary>
        <div>
          <p>
            Truncgil fiyatlarında alış ve satış ortalaması kullanılır. Kaynak erişilemezse Frankfurter’ın tarihli referans fiyatları, döviz için ayrıca ExchangeRate-API ve cihazdaki son fiyatlar denenir. Fiyatı bulunmayan kayıtlar toplamda sıfır sayılmaz. Bir dakikadan sık kaynak isteği yapılmaz; ekranda arka plan yenilemesi yoktur.
          </p>
          <p>
            Gram altın saf / has altın referansıdır. Çeyrek, Darphane’nin 1,754 gram ve 916,6 milyem ziynet standardıyla hesaplanan metal değeridir; kulp, işçilik, prim ve işlem makası dahil değildir. Gümüş saf gram karşılığıdır. Bu hesaplamalar yalnızca bilgilendirme amaçlıdır; alım/bozum teklifi veya yatırım tavsiyesi değildir.
          </p>
          <div className="assets-source-links">
            <a href="https://finans.truncgil.com/" target="_blank" rel="noreferrer">
              Truncgil Finans
            </a>
            <a href="https://frankfurter.dev/" target="_blank" rel="noreferrer">
              Frankfurter
            </a>
            <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer">
              Rates By Exchange Rate API
            </a>
            <a href="https://www.darphane.gov.tr/cumhuriyet-altini-uretimi" target="_blank" rel="noreferrer">
              Darphane standardı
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
      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-5" aria-label="Birim fiyatlar">
        {ASSET_INSTRUMENTS.map((inst) => {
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
              ...ASSET_INSTRUMENTS.map((inst) => ({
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

      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6" aria-label="Çeviri sonuçları">
        <div className="min-w-0 rounded-[var(--radius)] border border-accent-border bg-accent-soft p-3">
          <span className="block truncate text-xs font-medium text-accent-text">Türk Lirası</span>
          <strong className="num mt-1 block break-words text-body font-semibold text-ink">
            {amountInTry === null ? '—' : money2(Math.round(amountInTry * 100))}
          </strong>
        </div>
        {ASSET_INSTRUMENTS.map((inst) => {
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
  onSave: (instrument: AssetInstrument, quantityMicros: number, previous: AssetHolding | undefined) => void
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
  const submitted = useRef(false)
  const definition = ASSET_INSTRUMENTS.find((item) => item.id === instrument)!
  const micros = parseAssetQuantity(quantity)
  const estimate =
    micros && quotes[instrument]
      ? portfolioValue([{ id: 'preview', instrument, quantityMicros: micros, updatedAt: 0 }], quotes).total
      : null

  return (
    <FlowScreen
      open
      onClose={onClose}
      title={existing ? 'Varlığını düzenle' : 'Varlık ekle'}
      description="Yalnızca sahip olduğun miktar kaydedilir."
      size="sm"
    >
      <form
        className="asset-editor"
        onSubmit={(event) => {
          event.preventDefault()
          if (micros === null || submitted.current) return
          submitted.current = true
          onSave(instrument, micros, existing)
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
        {existing && !holding && (
          <p className="asset-editor-note">
            Bu varlık zaten kayıtlı. Toplam miktarını güncelleyeceksin.
          </p>
        )}
        <div className="asset-editor-estimate">
          <span>Tahmini TL karşılığı</span>
          <strong className="num">
            {estimate === null ? 'Fiyat bekleniyor' : money2(estimate)}
          </strong>
          <small>{definition.note}</small>
        </div>
        <Button type="submit" variant="primary" disabled={micros === null}>
          {existing ? 'Miktarı güncelle' : 'Varlığı kaydet'}
        </Button>
      </form>
    </FlowScreen>
  )
}
