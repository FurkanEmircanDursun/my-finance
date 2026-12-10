import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  Check,
  Coins,
  Compass,
  FileText,
  LockKeyhole,
  Repeat,
  ShieldAlert,
  Target,
} from 'lucide-react'
import { clsx } from 'clsx'
import { hapticImpact, hapticTap } from '../platform/haptics'
import { setBackInterceptor } from '../platform/native'
import { BrandMark } from '../ui/Brand'
import { CashflowSankey } from '../ui/CashflowSankey'
import {
  DEMO_SANKEY_INFLOWS,
  DEMO_SANKEY_OUTFLOWS,
  StatementScanDemo,
} from './PreLoginShowcase'
import './release-tour.css'

const GOALS = [
  {
    id: 'clarity',
    label: 'Paranın nereye gittiğini görmek',
    color: '#38BDF8',
    icon: Compass,
  },
  {
    id: 'statements',
    label: 'Ekstreleri saniyede analiz etmek',
    color: '#34D399',
    icon: FileText,
  },
  {
    id: 'limits',
    label: 'Aylık limit, kart karnesi ve düzenli ödemeleri tutmak',
    color: '#D4AF6A',
    icon: Target,
  },
  {
    id: 'assets',
    label: 'Altın ve döviz varlıklarını izlemek',
    color: '#D4AF6A',
    icon: Coins,
  },
] as const

const PLAN_ITEMS = [
  { id: 'sankey', label: 'Aylık nakit akışı ve Sankey', color: '#38BDF8', icon: Compass },
  { id: 'pdf', label: 'Cihaz içi PDF ekstre ayrıştırma', color: '#34D399', icon: FileText },
  { id: 'fees', label: 'Gizli faiz, KKDF/BSMV ve kart karnesi', color: '#F4728A', icon: ShieldAlert },
  { id: 'recurring', label: 'Düzenli ödeme ve taksit takibi', color: '#FBBF24', icon: Repeat },
  { id: 'budget', label: 'Akıllı kategori ve harcama limitleri', color: '#D4AF6A', icon: Target },
  { id: 'privacy', label: 'Altın, döviz ve gizlilik kilidi', color: '#38BDF8', icon: LockKeyhole },
] as const

const STEP_LABELS = ['Karşılama', 'Hedefler', 'Nakit akışı', 'Ekstre tarama', 'Hazırlık'] as const

interface ReleaseTourProps {
  onDone: (completed: boolean) => void
  replay?: boolean
  returning?: boolean
  doneLabel?: string
  pending?: boolean
  error?: string | null
  legalLinks?: ReactNode
}

/**
 * Waia-inspired OLED black cinematic onboarding tailored strictly to Mizan's
 * authentic capabilities (on-device PDF parsing, Sankey cashflow, gold/FX, privacy).
 */
export function ReleaseTour({
  onDone,
  replay,
  returning,
  doneLabel,
  pending,
  error,
  legalLinks,
}: ReleaseTourProps) {
  const [step, setStep] = useState(0)
  const [selectedGoals, setSelectedGoals] = useState<string[]>(['clarity', 'statements'])
  const [planProgress, setPlanProgress] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)
  const totalSteps = STEP_LABELS.length
  const last = step === totalSteps - 1

  const toggleGoal = (id: string) => {
    hapticTap()
    setSelectedGoals((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const advance = () => {
    if (pending) return
    if (last) {
      hapticImpact()
      onDone(true)
    } else {
      hapticTap()
      setStep((s) => s + 1)
    }
  }

  useEffect(() => {
    window.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }, [step])

  // Smooth 0 → 100% plan assembly ring on final step
  useEffect(() => {
    if (step !== 4) {
      setPlanProgress(0)
      return
    }
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      setPlanProgress(100)
      return
    }
    const start = performance.now()
    const duration = 1450
    let frame = 0
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      setPlanProgress(Math.round(eased * 100))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [step])

  useEffect(() => {
    setBackInterceptor(() => {
      if (pending) return true
      if (step > 0) {
        setStep((s) => s - 1)
        return true
      }
      if (!replay) return false
      onDone(false)
      return true
    })
    return () => setBackInterceptor(null)
  }, [step, pending, replay, onDone])

  useEffect(() => {
    if (!replay) return
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onDone(false)
    }
    window.addEventListener('keydown', dismiss)
    return () => window.removeEventListener('keydown', dismiss)
  }, [onDone, replay])

  const finishLabel = doneLabel ?? (
    replay
      ? 'Ayarlar’a dön'
      : returning
        ? 'Yeniden girişe geç'
        : 'Girişe geç'
  )

  const canContinue = step !== 1 || selectedGoals.length > 0

  return (
    <main className="rt-stage">
      <div className="rt-shell">
        <header className="rt-topbar">
          {step > 0 ? (
            <button
              type="button"
              className="rt-icon-btn"
              onClick={() => {
                hapticTap()
                setStep((s) => s - 1)
              }}
              disabled={pending}
              aria-label="Önceki adım"
            >
              <ArrowLeft size={18} aria-hidden="true" />
            </button>
          ) : (
            <div className="rt-brand-mini">
              <BrandMark size={30} />
              <span>Neta</span>
            </div>
          )}

          {step > 0 && (
            <div className="rt-step-indicator" aria-live="polite">
              <span className="num">
                {step} / {totalSteps - 1}
              </span>
              <strong>{STEP_LABELS[step]}</strong>
            </div>
          )}

          <button
            type="button"
            className="rt-skip-btn"
            onClick={() => {
              hapticTap()
              onDone(false)
            }}
            disabled={pending}
          >
            {replay ? 'Kapat' : 'Geç'}
          </button>
        </header>

        {step > 0 && (
          <div
            className="rt-progress"
            role="progressbar"
            aria-label="Tanıtım ilerlemesi"
            aria-valuemin={1}
            aria-valuemax={totalSteps - 1}
            aria-valuenow={step}
          >
            {[1, 2, 3, 4].map((idx) => (
              <span key={idx} data-active={idx <= step || undefined} />
            ))}
          </div>
        )}

        <div className="rt-body" key={step}>
          {step === 0 && (
            <section className="rt-welcome">
              <div className="rt-heading">
                <h1 ref={heading} tabIndex={-1}>
                  Neta’ya hoş geldin
                </h1>
                <p>Paranın en net hâlini gör.</p>
              </div>

              <div className="rt-curve-wrap" aria-hidden="true">
                <svg viewBox="0 0 320 260" fill="none" className="rt-curve-svg">
                  {/* Subtle precision reference grid dots */}
                  <line x1="20" y1="224" x2="300" y2="224" stroke="rgba(255,255,255,0.08)" strokeDasharray="3 5" />
                  <line x1="20" y1="136" x2="300" y2="136" stroke="rgba(255,255,255,0.05)" strokeDasharray="3 5" />
                  {/* Smooth ascending balance trajectory */}
                  <path
                    className="rt-curve-path"
                    d="M 22 222 C 96 206, 134 148, 178 96 C 212 56, 248 36, 290 30"
                    stroke="#F5F7FA"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                  {/* Emerald fulcrum tip */}
                  <circle className="rt-curve-halo" cx="290" cy="30" r="11" fill="rgba(52, 211, 153, 0.22)" />
                  <circle className="rt-curve-dot" cx="290" cy="30" r="4.5" fill="#34D399" />
                </svg>
              </div>
            </section>
          )}

          {step === 1 && (
            <section className="rt-slide">
              <div className="rt-heading">
                <h1 ref={heading} tabIndex={-1}>
                  Neta’yı en çok ne için kullanacaksın?
                </h1>
                <p>Birden fazla seçebilirsin; deneyimin buna göre şekillenir.</p>
              </div>

              <ul className="rt-goals">
                {GOALS.map(({ id, label, color, icon: Icon }) => {
                  const selected = selectedGoals.includes(id)
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        className={clsx('rt-goal-card', selected && 'is-selected')}
                        style={
                          selected
                            ? {
                                borderColor: `${color}88`,
                                backgroundColor: `${color}14`,
                              }
                            : undefined
                        }
                        aria-pressed={selected}
                        onClick={() => toggleGoal(id)}
                      >
                        <span
                          className="rt-goal-icon"
                          style={{ background: `${color}22`, color }}
                          aria-hidden="true"
                        >
                          <Icon size={18} />
                        </span>
                        <span className="rt-goal-label">{label}</span>
                        <span
                          className="rt-goal-check"
                          style={
                            selected
                              ? { background: color, borderColor: color, color: '#060709' }
                              : undefined
                          }
                          aria-hidden="true"
                        >
                          {selected && <Check size={13} strokeWidth={3} />}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          {step === 2 && (
            <section className="rt-slide">
              <div className="rt-heading">
                <h1 ref={heading} tabIndex={-1}>
                  Her kuruşun nereye gittiğini gör.
                </h1>
                <p>Gelirlerin, harcama kategorilerin ve ay sonu kalan tutarın tek akışta.</p>
              </div>
              <div className="rt-card-stage">
                <CashflowSankey
                  inflows={DEMO_SANKEY_INFLOWS}
                  outflows={DEMO_SANKEY_OUTFLOWS}
                  totalLabel="Örnek aylık akış"
                  animated
                  sample
                />
              </div>
            </section>
          )}

          {step === 3 && (
            <section className="rt-slide">
              <div className="rt-heading">
                <h1 ref={heading} tabIndex={-1}>
                  Ekstreni yükle. Yazmakla uğraşma.
                </h1>
                <p>
                  10 büyük banka PDF’i ve CSV dosyaları %100 cihazında ayrıştırılır; harcamalar ve
                  düzenli ödemeler anında çıkar.
                </p>
              </div>
              <div className="rt-card-stage">
                <StatementScanDemo autoPlay />
              </div>
            </section>
          )}

          {step === 4 && (
            <section className="rt-slide">
              <div className="rt-heading">
                <h1 ref={heading} tabIndex={-1}>
                  {planProgress >= 100 ? 'İşte senin Neta’n' : 'Neta hazırlanıyor'}
                </h1>
              </div>

              <div className="rt-ring-wrap">
                <svg viewBox="0 0 120 120" className="rt-ring-svg" aria-hidden="true">
                  <circle
                    cx="60"
                    cy="60"
                    r="48"
                    fill="none"
                    stroke="rgba(255,255,255,0.09)"
                    strokeWidth="7"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r="48"
                    fill="none"
                    stroke="url(#rt-ring-grad)"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 48}
                    strokeDashoffset={2 * Math.PI * 48 * (1 - planProgress / 100)}
                    transform="rotate(-90 60 60)"
                  />
                  <defs>
                    <linearGradient id="rt-ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#34D399" />
                      <stop offset="50%" stopColor="#38BDF8" />
                      <stop offset="100%" stopColor="#D4AF6A" />
                    </linearGradient>
                  </defs>
                </svg>
                <span className="rt-ring-value num">{planProgress}%</span>
              </div>

              <ul className="rt-checklist">
                {PLAN_ITEMS.map(({ id, label, color, icon: Icon }, i) => {
                  const threshold = Math.round(((i + 1) / PLAN_ITEMS.length) * 95)
                  const ready = planProgress >= threshold
                  return (
                    <li key={id} className={clsx('rt-check-row', ready && 'is-ready')}>
                      <span
                        className="rt-check-icon"
                        style={{ background: `${color}22`, color }}
                        aria-hidden="true"
                      >
                        <Icon size={15} />
                      </span>
                      <span className="rt-check-label">{label}</span>
                      <span
                        className="rt-check-box"
                        style={
                          ready
                            ? { background: color, borderColor: color, color: '#060709' }
                            : undefined
                        }
                        aria-hidden="true"
                      >
                        {ready && <Check size={12} strokeWidth={3} />}
                      </span>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
        </div>

        <footer className="rt-footer">
          {pending ? (
            <p role="status" className="rt-notice">Oturum yenileniyor…</p>
          ) : returning ? (
            <p className="rt-notice">
              Güncellemeden sonra mevcut hesabınla yeniden giriş yapabilirsin. Kayıtların korunur.
            </p>
          ) : null}

          {error && (
            <p role="alert" className="rt-error">
              {error}
            </p>
          )}

          <button
            type="button"
            className="rt-primary-cta"
            onClick={advance}
            disabled={pending || !canContinue}
            aria-busy={pending}
          >
            {step === 0 ? 'Başla' : last ? finishLabel : 'Devam'}
          </button>

          {step === 0 && !replay && (
            <button
              type="button"
              className="rt-secondary-link"
              onClick={() => {
                hapticTap()
                onDone(false)
              }}
              disabled={pending}
            >
              Zaten hesabım var, giriş yap
            </button>
          )}

          {legalLinks && <div className="rt-legal">{legalLinks}</div>}
        </footer>
      </div>
    </main>
  )
}
