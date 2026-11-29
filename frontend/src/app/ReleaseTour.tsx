import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeft, ArrowRight, BarChart3, Check, Eye, EyeOff, FileText, LockKeyhole, Wallet,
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
    title: 'Ekstrenden aylık özete.',
    description: 'PDF ekstrelerini ekle. Mizan işlem satırlarını çıkarır, harcamaları kategorilere ayırır ve ekstre toplamını kontrol etmeni sağlar.',
    icon: FileText,
    Preview: StatementPreview,
  },
  {
    name: 'Harcamalar',
    title: 'Paranın nereye gittiğini gör.',
    description: 'Kart harcamalarını ve günlük giderlerini aynı ayda incele. Kategori detaylarını aç, otomatik önerileri dilediğin zaman düzelt.',
    icon: BarChart3,
    Preview: SpendingPreview,
  },
  {
    name: 'Bütçe ve varlık',
    title: 'Ayın dengesini takip et.',
    description: 'Harcama limitini belirle, gelirden kalan tutarı gör. Döviz ve altın gibi varlıklarını da kendi kayıtlarınla takip et.',
    icon: Wallet,
    Preview: BudgetPreview,
  },
  {
    name: 'Gizlilik',
    title: 'Görünürlük senin kontrolünde.',
    description: 'Aynı hesapla cihazların arasında kayıtlarına ulaş. Ekrandaki tutarları gizle ve isteğe bağlı veri paylaşımını Ayarlar’dan yönet.',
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
          <div className="release-tour__progress" role="progressbar" aria-label="Tanıtım ilerlemesi"
            aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={index + 1}
            aria-valuetext={`${index + 1} / ${steps.length}. ${name}`}>
            {steps.map((step, i) => <span key={step.name} data-current={i <= index || undefined} />)}
          </div>
          <div className="release-tour__text" key={title}>
            <h1 ref={heading} tabIndex={-1}>{title}</h1>
            <p>{description}</p>
          </div>
          {pending ? (
            <p role="status" className="release-tour__renewal">Oturum yenileniyor…</p>
          ) : returning && (
            <p className="release-tour__renewal">Güncellemeden sonra mevcut hesabınla yeniden giriş yapabilirsin. Kayıtların korunur.</p>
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
  const [parsed, setParsed] = useState(false)
  return (
    <div className="release-tour__example">
      <div className="release-tour__row release-tour__file">
        <FileText size={22} aria-hidden="true" />
        <div><strong>Kasım ekstresi</strong><span>Örnek PDF belgesi</span></div>
        <span className="release-tour__file-type" aria-hidden="true">PDF</span>
      </div>
      <div role="status" className="release-tour__statement-result">
        {parsed ? <><Check size={18} aria-hidden="true" /><span>3 işlem, 3 kategori · Toplam doğrulandı</span></> :
          <span>İşlemleri ve toplamı örnekten incele.</span>}
      </div>
      {parsed && <ul className="release-tour__statement-list" id="release-tour-statement-rows">
        {categories.map(({ name, amount }) => (
          <li className="release-tour__row" key={name}><span>{name}</span><strong className="num">{money2(amount)}</strong></li>
        ))}
      </ul>}
      <Button onClick={() => { hapticTap(); setParsed(!parsed) }}
        aria-expanded={parsed} aria-controls={parsed ? 'release-tour-statement-rows' : undefined}>
        {parsed ? 'Örneği sıfırla' : 'Örnek ekstreyi incele'}
      </Button>
    </div>
  )
}

const categories = [
  { name: 'Market', amount: 184250, share: 48 },
  { name: 'Ulaşım', amount: 121900, share: 32 },
  { name: 'Yemek', amount: 76050, share: 20 },
]

function SpendingPreview() {
  const [selected, setSelected] = useState(0)
  const category = categories[selected]
  return (
    <div className="release-tour__example">
      <p className="release-tour__row" aria-live="polite">
        <span>{category.name} gideri</span><MoneyValue className="release-tour__figure" value={category.amount} />
      </p>
      <div className="release-tour__bars" aria-hidden="true">
        {categories.map(({ name, share }, i) => (
          <span key={name} style={{ flex: share }} data-current={i === selected || undefined} />
        ))}
      </div>
      <div className="release-tour__choices" role="group" aria-label="Örnek harcama kategorisi">
        {categories.map(({ name }, i) => (
          <Button key={name} size="sm" onClick={() => { hapticTap(); setSelected(i) }} aria-pressed={i === selected}>{name}</Button>
        ))}
      </div>
    </div>
  )
}

function BudgetPreview() {
  const [limit, setLimit] = useState(400000)
  const expense = 382200
  return (
    <div className="release-tour__example">
      <div className="release-tour__row">
        <label htmlFor="release-tour-budget">Aylık harcama limiti</label>
        <MoneyValue className="release-tour__figure" value={limit} />
      </div>
      <input id="release-tour-budget" type="range" min={300000} max={600000} step={25000} value={limit}
        aria-valuetext={money2(limit)} onChange={event => setLimit(Number(event.target.value))} />
      <AnimatedProgress value={expense} max={limit} tone={resolveBudgetTone(expense / limit)}
        height={6} label="Kullanılan harcama limiti" />
      <p className="release-tour__caption">Limitin %{Math.round(expense / limit * 100)}’i kullanıldı.</p>
      <p className="release-tour__row release-tour__asset">
        <span>Örnek varlık</span><strong className="num">2,5 g altın</strong>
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
        {hidden ? <strong className="release-tour__figure" aria-label="Tutar gizli">••••</strong> :
          <MoneyValue className="release-tour__figure" value={382200} />}
      </p>
      <Button onClick={() => { hapticTap(); setHidden(!hidden) }}>
        <Visibility size={17} aria-hidden="true" /> {hidden ? 'Tutarı göster' : 'Tutarı gizle'}
      </Button>
      <p className="release-tour__caption">Bu tanıtımdaki örnekler kayıtlarına eklenmez.</p>
    </div>
  )
}
