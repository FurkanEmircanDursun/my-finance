import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react'
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Check,
  FileText,
  Home,
  LockKeyhole,
  Share2,
  ShieldCheck,
  Upload,
  Wallet,
} from 'lucide-react'
import { useStore } from '../store/AppStore'
import { useExplore } from './ExploreContext'
import { useSheets } from './sheets'
import { NotificationSettings } from './NotificationSettings'
import { createEntry, entryAmount } from '../domain/entry'
import { todayKey, monthOf } from '../core/date'
import { money2 } from '../core/money'
import { Brand } from '../ui/Brand'
import { Button, Field, TextInput } from '../ui/primitives'
import { MoneyValue } from '../ui/MoneyValue'
import { AnimatedProgress, resolveBudgetTone } from '../ui/motion'
import { InteractiveDonutChart, type DonutSlice } from '../ui/charts'
import { setBackInterceptor } from '../platform/native'
import { trackProductEvent } from '../platform/analytics'
import { hapticImpact, hapticTap } from '../platform/haptics'
import './onboarding.css'

const steps = [
  { label: 'İlk ekstreni ekle', icon: FileText },
  { label: 'Gelirini ekle', icon: Wallet },
  { label: 'Hatırlatmaları seç', icon: Bell },
]

/** Interactive live financial cockpit sandbox; zero sample records touch the user's ledger. */
export function BudgetPlayground() {
  const [income, setIncome] = useState(5500000)
  const [withRent, setWithRent] = useState(true)
  const [limit, setLimit] = useState(3800000)
  const [activeSlice, setActiveSlice] = useState<string | null>(null)

  const dailySpend = 1645000
  const billsSpend = 320000
  const rentSpend = withRent ? 1400000 : 0
  const spend = dailySpend + billsSpend + rentSpend
  const remaining = Math.max(0, income - spend)
  const netRemaining = income - spend
  const ratio = limit > 0 ? spend / limit : 0
  const used = Math.round(ratio * 100)
  const tone = resolveBudgetTone(ratio)

  const slices = useMemo<DonutSlice[]>(() => {
    const items: DonutSlice[] = [
      { id: 'daily', label: 'Günlük gider', value: dailySpend, color: 'var(--series-spend)' },
      { id: 'bills', label: 'Fatura & sabit', value: billsSpend, color: 'var(--info)' },
    ]
    if (withRent) {
      items.push({ id: 'rent', label: 'Kira & aidat', value: rentSpend, color: 'var(--gold)' })
    }
    if (remaining > 0) {
      items.push({ id: 'left', label: 'Sana kalan', value: remaining, color: 'var(--series-income)' })
    }
    return items
  }, [withRent, rentSpend, remaining])

  return (
    <section className="onb-preview" aria-labelledby="preview-title">
      <h2 id="preview-title">Gelir ve harcamayı dene</h2>
      <p className="onb-preview-hint">
        Geliri, kirayı veya limiti değiştirip ay sonunda ne kadar kalacağını gör.
      </p>

      {/* Live Rolling Hero Readout + Interactive Exploding Donut */}
      <div className="onb-cockpit-visual">
        <div className="onb-donut-wrap">
          <InteractiveDonutChart
            data={slices}
            height={188}
            activeId={activeSlice}
            onSelect={setActiveSlice}
            totalLabel="Aylık gelir"
          />
        </div>
        <div className="onb-cockpit-stats" aria-live="polite" aria-atomic="true">
          <span className="onb-stat-kicker">Sana kalan</span>
          <div className={`onb-stat-hero ${netRemaining < 0 ? 'text-negative' : 'text-positive'}`}>
            <MoneyValue value={netRemaining} />
          </div>
          <p className="onb-stat-note">Kaydedilen gelir eksi gider; banka bakiyesi değil.</p>
          <div className="onb-mini-chips">
            <span>
              <i style={{ background: 'var(--series-spend)' }} />
              Gider <strong className="num">{money2(spend)}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Income Preset Pills */}
      <div className="onb-demo-income">
        <span>
          <ArrowDownLeft size={16} /> Örnek aylık gelir
        </span>
        <div className="onb-income-choices" role="group" aria-label="Örnek aylık gelir">
          {[4500000, 5500000, 7500000].map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={income === value}
              onClick={() => {
                hapticTap()
                setIncome(value)
              }}
            >
              {money2(value)}
            </button>
          ))}
        </div>
      </div>

      {/* Expense Breakdown & Interactive Rent Switch */}
      <div className="onb-demo-list">
        <div className="onb-demo-row">
          <span>
            <ArrowUpRight size={16} /> Günlük & fatura
          </span>
          <strong className="num">{money2(dailySpend + billsSpend)}</strong>
        </div>
        <div className="onb-demo-row onb-rent-toggle">
          <span>
            <Home size={16} /> Kira & aidat
          </span>
          <strong className="num">{money2(1400000)}</strong>
          <button
            type="button"
            role="switch"
            aria-checked={withRent}
            aria-label="Örnek bütçeye kirayı dahil et"
            onClick={() => {
              hapticTap()
              setWithRent((v) => !v)
            }}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-sm)]"
          >
            <span
              aria-hidden="true"
              className={`relative inline-flex h-6 w-11 items-center rounded-full border transition-colors ${
                withRent ? 'border-transparent bg-positive' : 'border-line-strong bg-sunken'
              }`}
            >
              <span
                className="inline-block h-4 w-4 rounded-full bg-white transition-transform"
                style={{ transform: withRent ? 'translateX(22px)' : 'translateX(3px)' }}
              />
            </span>
          </button>
        </div>
      </div>

      {/* Smart Threshold Limit Slider */}
      <div className="onb-demo-limit">
        <label htmlFor="onb-sample-limit">
          <span>Harcama limiti</span>
          <strong className="num">{money2(limit)}</strong>
        </label>
        <input
          id="onb-sample-limit"
          type="range"
          min={2000000}
          max={5500000}
          step={100000}
          value={limit}
          onChange={(event) => setLimit(Number(event.target.value))}
          aria-valuetext={money2(limit)}
          style={
            {
              '--onb-range-fill': `${((limit - 2000000) / 3500000) * 100}%`,
            } as CSSProperties
          }
        />
        <AnimatedProgress value={spend} max={limit} tone={tone} height={6} />
        <p className="onb-limit-caption">
          {spend > limit ? (
            <>
              <span className="onb-limit-over num">{money2(spend - limit)} limit üzerinde</span>
              <span className="num">%{used}</span>
            </>
          ) : (
            <>
              <span className="num">{money2(limit - spend)} harcama payın var</span>
              <span className="num">%{used} kullanıldı</span>
            </>
          )}
        </p>
      </div>

      <p className="onb-preview-footnote">
        <LockKeyhole size={13} aria-hidden="true" /> Bu örnekler kayıtlarına eklenmez.
      </p>
    </section>
  )
}

export function Onboarding({ onDone }: { onDone: () => void }) {
  const { state, dispatch } = useStore()
  const { setExploring } = useExplore()
  const { openImport } = useSheets()
  const [step, setStep] = useState(0)
  const [amount, setAmount] = useState('')
  const [amountChecked, setAmountChecked] = useState(false)
  const [savedIncome, setSavedIncome] = useState(false)
  const amountErrorId = useId()
  const parsedAmount = entryAmount(amount)
  const invalidAmount = (amountChecked || amount !== '') && parsedAmount === null
  const heading = useRef<HTMLHeadingElement>(null)
  const incomeSaving = useRef(false)
  const finishing = useRef(false)
  const thisMonth = monthOf(todayKey())
  const hasStatement = state.statements.length > 0
  const hasIncome = state.transactions.some(
    (tx) => tx.kind === 'income' && monthOf(tx.date) === thisMonth,
  )

  const finish = (completed = true) => {
    if (finishing.current) return
    finishing.current = true
    if (state.transactions.length === 0) {
      dispatch({ type: 'setFilters', filters: { month: thisMonth } })
    }
    hapticImpact()
    if (completed) trackProductEvent('onboarding_completed')
    onDone()
  }

  useEffect(() => {
    window.getSelection?.()?.removeAllRanges()
    heading.current?.focus()
  }, [step])

  useEffect(() => {
    setBackInterceptor(() => {
      if (step === 0) return false
      setStep((current) => current - 1)
      return true
    })
    return () => setBackInterceptor(null)
  }, [step])

  const saveIncome = () => {
    if (hasIncome || savedIncome || incomeSaving.current) return
    const transaction = createEntry({
      description: 'Aylık gelir',
      amount,
      date: todayKey(),
      category: 'other',
      kind: 'income',
      method: 'Banka / EFT',
    })
    if (!transaction) return
    incomeSaving.current = true
    dispatch({ type: 'addManual', transaction })
    dispatch({ type: 'setFilters', filters: { month: thisMonth } })
    hapticImpact()
    setSavedIncome(true)
    setStep(2)
  }

  return (
    <main className="mizan-onboarding">
      <header className="onb-header">
        <Brand size={36} />
        <button
          type="button"
          className="onb-quiet-action"
          onClick={() => finish(false)}
        >
          Kurulumu atla <ArrowRight size={15} aria-hidden="true" />
        </button>
      </header>

      <div className="onb-layout">
        <ol className="onb-steps" aria-label="Kurulum adımları">
          {steps.map(({ label, icon: Icon }, index) => (
            <li
              key={label}
              aria-current={step === index ? 'step' : undefined}
              className={index < step ? 'onb-step-complete' : ''}
            >
              <span aria-hidden="true">
                {index < step ? <Check size={15} /> : <Icon size={16} />}
              </span>
              {label}
            </li>
          ))}
        </ol>
        <section
          key={step}
          className="onb-form-panel"
          aria-labelledby="onb-step-title"
        >
          <h1 id="onb-step-title" ref={heading} tabIndex={-1}>
            {step === 0
              ? 'İlk PDF ekstreni ekle'
              : step === 1
                ? 'Bu ayki gelirini ekle'
                : 'Hatırlatmalarını seç'}
          </h1>

          {step === 0 && (
            <>
              <p>
                Akbank, Garanti BBVA, İş Bankası, VakıfBank, Halkbank, QNB, Enpara, Albaraka Türk,
                Dünya Katılım veya TOM Bank PDF ekstreni (ya da CSV) seç. Banka şifresi gerekmez;
                dosyan %100 cihazında ayrıştırılır ve kuruşuna kadar doğrulanır.
              </p>
              {hasStatement ? (
                <div className="space-y-4">
                  <p className="onb-saved" role="status">
                    <Check size={17} aria-hidden="true" />{' '}
                    {state.statements.length} ekstre ({state.transactions.length} işlem) hazır.
                  </p>
                  <Button
                    variant="primary"
                    className="onb-primary w-full"
                    onClick={() => {
                      hapticTap()
                      setStep(1)
                    }}
                  >
                    Gelir adımına geç <ArrowRight size={17} aria-hidden="true" />
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  <Button
                    variant="primary"
                    className="onb-primary w-full"
                    onClick={() => {
                      hapticTap()
                      openImport()
                    }}
                  >
                    <Upload size={17} aria-hidden="true" /> PDF ekstre seç
                  </Button>
                  <p className="onb-share-tip text-label leading-relaxed text-muted">
                    <Share2 size={14} className="mr-1.5 inline-block text-accent-text" aria-hidden="true" />
                    <strong className="font-semibold text-ink">Mobilde daha hızlı:</strong> Banka
                    uygulamanda PDF ekstreyi açıp <strong className="font-semibold text-ink">Paylaş → Neta</strong>{' '}
                    seçerek doğrudan aktarabilirsin.
                  </p>
                  <p className="onb-privacy-note text-label leading-relaxed text-muted">
                    <LockKeyhole size={14} className="mr-1.5 inline-block text-accent-text" aria-hidden="true" />
                    Ham PDF belgesi sunucuya yüklenmez; yalnızca onayladığın özet kayıtlar hesabınla eşitlenir.
                  </p>
                  <div className="onb-step0-actions">
                    <button
                      type="button"
                      className="onb-quiet-action onb-skip"
                      onClick={() => {
                        hapticTap()
                        setStep(1)
                      }}
                    >
                      Ekstreyi sonra yükleyeceğim <ArrowRight size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="onb-quiet-action onb-skip"
                      onClick={() => {
                        hapticTap()
                        setExploring(true)
                        finish(false)
                      }}
                    >
                      Önce örnek bütçeyle gez
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {step === 1 && (
            <>
              <p>
                Bugünün tarihine gelir kaydı eklenir. Gelirden kalan tutar anında hesaplanır.
              </p>
              {hasIncome || savedIncome ? (
                <div className="space-y-4">
                  <p className="onb-saved" role="status">
                    <Check size={17} aria-hidden="true" /> Bu ay için gelirin zaten kayıtlı.
                  </p>
                  <Button
                    variant="primary"
                    className="onb-primary w-full"
                    onClick={() => {
                      hapticTap()
                      setStep(2)
                    }}
                  >
                    Hatırlatmalara geç <ArrowRight size={17} aria-hidden="true" />
                  </Button>
                </div>
              ) : (
                <form
                  onSubmit={(event) => {
                    event.preventDefault()
                    setAmountChecked(true)
                    if (parsedAmount === null) {
                      const input = event.currentTarget.elements.namedItem('monthly-income')
                      if (input instanceof HTMLInputElement) input.focus()
                      return
                    }
                    saveIncome()
                  }}
                  className="onb-income-form"
                  noValidate
                >
                  <div className="onb-quick-amounts" role="group" aria-label="Hızlı tutar seçenekleri">
                    {['35.000', '50.000', '75.000', '100.000'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          hapticTap()
                          setAmount(preset)
                        }}
                        aria-pressed={amount === preset}
                      >
                        ₺{preset}
                      </button>
                    ))}
                  </div>
                  <Field label="Bu ay aldığın toplam gelir (₺)">
                    <TextInput
                      required
                      name="monthly-income"
                      inputMode="decimal"
                      autoComplete="off"
                      value={amount}
                      placeholder="45.000,00…"
                      maxLength={18}
                      onChange={(event) => setAmount(event.target.value)}
                      aria-invalid={invalidAmount}
                      aria-describedby={invalidAmount ? amountErrorId : undefined}
                    />
                  </Field>
                  <p id={amountErrorId} aria-live="polite" className="text-label text-negative empty:hidden">
                    {invalidAmount ? '45.000,00 gibi sıfırdan büyük bir tutar gir.' : null}
                  </p>
                  {parsedAmount !== null && (
                    <p className="text-label text-positive num">
                      Kaydedilecek gelir: {money2(parsedAmount)}
                    </p>
                  )}
                  <Button
                    type="submit"
                    variant="primary"
                    className="onb-primary w-full"
                  >
                    Geliri kaydet ve devam et <ArrowRight size={17} aria-hidden="true" />
                  </Button>
                </form>
              )}
              {!hasIncome && !savedIncome && (
                <button
                  type="button"
                  className="onb-quiet-action onb-skip"
                  onClick={() => {
                    hapticTap()
                    setStep(2)
                  }}
                >
                  Gelirimi sonra ekleyeceğim <ArrowRight size={15} aria-hidden="true" />
                </button>
              )}
            </>
          )}

          {step === 2 && (
            <>
              <p>
                Kartının ekstre kesim ve veri giriş gününde nazik hatırlatma al. Tarihleri dilediğinde Kartlarım’dan değiştirebilirsin.
              </p>
              <NotificationSettings />
              <p className="onb-privacy-note text-label leading-relaxed text-muted">
                <ShieldCheck size={14} className="mr-1.5 inline-block text-accent-text" aria-hidden="true" />
                İsteğe bağlı veri paylaşımları başlangıçta kapalıdır. Bunları Ayarlar’daki gizlilik bölümünden yönetebilirsin.
              </p>
              <Button
                  variant="primary"
                  className="onb-primary mt-6 w-full"
                  onClick={() => finish()}
              >
                Neta’yı aç <ArrowRight size={17} aria-hidden="true" />
              </Button>
            </>
          )}

          {step > 0 && <button
            type="button"
            className="onb-quiet-action onb-back"
            onClick={() => {
              hapticTap()
              setStep((current) => current - 1)
            }}
          >
            <ArrowLeft size={15} aria-hidden="true" /> Önceki adım
          </button>}
        </section>
      </div>
    </main>
  )
}
