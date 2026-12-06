import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  FileText,
  Gauge,
  LockKeyhole,
  ShieldAlert,
} from 'lucide-react'
import { money2 } from '../core/money'
import { hapticTap } from '../platform/haptics'
import { setBackInterceptor } from '../platform/native'
import { Brand } from '../ui/Brand'
import { MoneyValue } from '../ui/MoneyValue'
import { AnimatedProgress, resolveBudgetTone } from '../ui/motion'
import { Button } from '../ui/primitives'
import './release-tour.css'

const steps = [
  {
    name: 'Ekstreler',
    title: '6 bankadan kuruşuna kadar özet.',
    description:
      'Akbank, Garanti BBVA, Halkbank, İş Bankası, QNB veya Dünya Katılım PDF ekstreni seç. Neta satırları cihazında ayrıştırır ve dönem borcunla %100 doğrular.',
    icon: FileText,
    Preview: StatementPreview,
  },
  {
    name: 'Gizli Faiz & Harcama',
    title: 'Gözden kaçan kesintileri yakala.',
    description:
      'Kategori dağılımının yanında otomatik fatura faizi, dönem faizi ve KKDF/BSMV gibi gizli banka kesintilerini anında fark et.',
    icon: ShieldAlert,
    Preview: SpendingAndFeePreview,
  },
  {
    name: 'Kart Karnesi & Bütçe',
    title: 'Ayın dengesini ve kart maliyetini gör.',
    description:
      'Puan kazanımını faiz maliyetiyle kıyasla, limit kullanımını ve asgari ödeme etkisini izle. Ekstrelerinden tek tıkla bütçe limiti kur.',
    icon: Gauge,
    Preview: BudgetAndCardPreview,
  },
  {
    name: 'Yerel Gizlilik',
    title: 'Banka şifresi yok, kontrol sende.',
    description:
      'Ham PDF belgen buluta yüklenmez. Tek dokunuşla ekrandaki tutarları gizle, cihazlar arası eşitlemeyi ve veri paylaşımını dilediğin gibi yönet.',
    icon: LockKeyhole,
    Preview: PrivacyPreview,
  },
]

interface ReleaseTourProps {
  onDone: (completed: boolean) => void
  replay?: boolean
  returning?: boolean
  pending?: boolean
  error?: string | null
  legalLinks?: ReactNode
}

export function ReleaseTour({ onDone, replay, returning, pending, error, legalLinks }: ReleaseTourProps) {
  const [index, setIndex] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)
  const { name, title, description, icon: Icon, Preview } = steps[index]
  const last = index === steps.length - 1
  const advance = () => {
    hapticTap()
    if (last) onDone(true)
    else setIndex(index + 1)
  }

  useEffect(() => {
    window.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }, [index])

  useEffect(() => {
    setBackInterceptor(() => {
      if (pending) return true
      if (index > 0) {
        setIndex(index - 1)
        return true
      }
      if (!replay) return false
      onDone(false)
      return true
    })
    return () => setBackInterceptor(null)
  }, [index, pending, replay, onDone])

  useEffect(() => {
    if (!replay) return
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onDone(false)
    }
    window.addEventListener('keydown', dismiss)
    return () => window.removeEventListener('keydown', dismiss)
  }, [onDone, replay])

  const finishLabel = replay ? 'Ayarlar’a dön' : returning ? 'Yeniden girişe geç' : 'Girişe geç'

  return (
    <main className="release-tour">
      <header className="release-tour__header">
        <Brand size={38} />
        <Button variant="ghost" onClick={() => onDone(false)} disabled={pending}>
          {replay ? 'Kapat' : 'Atla'}
        </Button>
      </header>
      <div className="release-tour__grid">
        <div className="release-tour__story">
          <div
            className="release-tour__progress"
            role="progressbar"
            aria-label="Tanıtım ilerlemesi"
            aria-valuemin={0}
            aria-valuemax={steps.length}
            aria-valuenow={index + 1}
            aria-valuetext={`${index + 1} / ${steps.length}. ${name}`}
          >
            {steps.map((step, i) => (
              <span key={step.name} data-current={i <= index || undefined} />
            ))}
          </div>
          <div className="release-tour__text" key={title}>
            <h1 ref={heading} tabIndex={-1}>{title}</h1>
            <p>{description}</p>
          </div>
          {pending ? (
            <p role="status" className="release-tour__renewal">Oturum yenileniyor…</p>
          ) : returning && (
            <p className="release-tour__renewal">
              Güncellemeden sonra mevcut hesabınla yeniden giriş yapabilirsin. Kayıtların korunur.
            </p>
          )}
          {error && <p role="alert" className="release-tour__error">{error}</p>}
          <div className="release-tour__actions">
            <Button onClick={() => setIndex(index - 1)} disabled={index === 0 || pending}>
              <ArrowLeft size={17} aria-hidden="true" /> Geri
            </Button>
            <Button variant="primary" onClick={advance} disabled={pending} aria-busy={pending}>
              {last ? finishLabel : 'İleri'} <ArrowRight size={17} aria-hidden="true" />
            </Button>
          </div>
        </div>
        <section className="release-tour__preview" key={index} aria-labelledby="release-preview-title">
          <div className="release-tour__preview-heading">
            <h2 id="release-preview-title"><Icon size={19} aria-hidden="true" /> {name}</h2>
            <span>Örnek veri</span>
          </div>
          <Preview />
        </section>
      </div>
      {legalLinks}
    </main>
  )
}

function StatementPreview() {
  const [parsed, setParsed] = useState(true)
  return (
    <div className="release-tour__example">
      <div className="release-tour__row release-tour__file">
        <FileText size={22} aria-hidden="true" />
        <div>
          <strong>Kasım ekstresi · Axess</strong>
          <span>Cihazda yerel ayrıştırma · 6 banka desteği</span>
        </div>
        <span className="release-tour__file-type" aria-hidden="true">PDF</span>
      </div>
      <div role="status" className="release-tour__statement-result">
        {parsed ? (
          <>
            <Check size={18} aria-hidden="true" />
            <span>42 işlem ayrıştırıldı · Dönem borcu %100 doğrulandı</span>
          </>
        ) : (
          <span>Örnek ekstreyi ayrıştırıp mutabakatı gör.</span>
        )}
      </div>
      {parsed && (
        <ul className="release-tour__statement-list" id="release-tour-statement-rows">
          {categories.map(({ name, amount }) => (
            <li className="release-tour__row" key={name}>
              <span>{name}</span>
              <strong className="num">{money2(amount)}</strong>
            </li>
          ))}
        </ul>
      )}
      <Button
        onClick={() => {
          hapticTap()
          setParsed(!parsed)
        }}
        aria-expanded={parsed}
        aria-controls={parsed ? 'release-tour-statement-rows' : undefined}
      >
        {parsed ? 'Örneği sıfırla' : 'Örnek ekstreyi ayrıştır'}
      </Button>
    </div>
  )
}

const categories = [
  { name: 'Market & gıda', amount: 1485000, share: 48 },
  { name: 'Yeme & içme', amount: 894000, share: 29 },
  { name: 'E-ticaret & taksit', amount: 721000, share: 23 },
]

function SpendingAndFeePreview() {
  const [selected, setSelected] = useState(0)
  const category = categories[selected]
  return (
    <div className="release-tour__example">
      <p className="release-tour__row" aria-live="polite">
        <span>{category.name}</span>
        <MoneyValue className="release-tour__figure" value={category.amount} />
      </p>
      <div className="release-tour__bars" aria-hidden="true">
        {categories.map(({ name, share }, i) => (
          <span key={name} style={{ flex: share }} data-current={i === selected || undefined} />
        ))}
      </div>
      <div className="release-tour__choices" role="group" aria-label="Örnek harcama kategorisi">
        {categories.map(({ name }, i) => (
          <Button
            key={name}
            size="sm"
            onClick={() => {
              hapticTap()
              setSelected(i)
            }}
            aria-pressed={i === selected}
          >
            {name}
          </Button>
        ))}
      </div>
      <div className="release-tour__callout">
        <strong>Gizli kesinti radarı:</strong>
        <span>Otomatik fatura faizi + KKDF/BSMV: <b className="num">₺219,05</b> tespit edildi.</span>
      </div>
    </div>
  )
}

function BudgetAndCardPreview() {
  const [limit, setLimit] = useState(4000000)
  const expense = 3100000
  return (
    <div className="release-tour__example">
      <div className="release-tour__row">
        <label htmlFor="release-tour-budget">Aylık harcama limiti</label>
        <MoneyValue className="release-tour__figure" value={limit} />
      </div>
      <input
        id="release-tour-budget"
        type="range"
        min={2500000}
        max={6000000}
        step={250000}
        value={limit}
        aria-valuetext={money2(limit)}
        onChange={(event) => setLimit(Number(event.target.value))}
      />
      <AnimatedProgress
        value={expense}
        max={limit}
        tone={resolveBudgetTone(expense / limit)}
        height={6}
        label="Kullanılan harcama limiti"
      />
      <p className="release-tour__caption">Limitin %{Math.round((expense / limit) * 100)}’i kullanıldı.</p>
      <p className="release-tour__row release-tour__asset">
        <span>Kart karnesi (puan − kesinti)</span>
        <strong className="num text-positive">+₺200,95 · Limit %28</strong>
      </p>
      <p className="release-tour__row">
        <span>Örnek varlık</span>
        <strong className="num">2,5 g altın</strong>
      </p>
    </div>
  )
}

function PrivacyPreview() {
  const [hidden, setHidden] = useState(false)
  const Visibility = hidden ? Eye : EyeOff
  return (
    <div className="release-tour__example">
      <p className="release-tour__row">
        <span>Ayın örnek gideri</span>
        {hidden ? (
          <strong className="release-tour__figure" aria-label="Tutar gizli">••••</strong>
        ) : (
          <MoneyValue className="release-tour__figure" value={3582000} />
        )}
      </p>
      <Button
        onClick={() => {
          hapticTap()
          setHidden(!hidden)
        }}
      >
        <Visibility size={17} aria-hidden="true" /> {hidden ? 'Tutarı göster' : 'Tutarı gizle'}
      </Button>
      <p className="release-tour__caption">
        Banka şifresi gerekmez; bu tanıtımdaki örnekler kayıtlarına eklenmez.
      </p>
    </div>
  )
}
