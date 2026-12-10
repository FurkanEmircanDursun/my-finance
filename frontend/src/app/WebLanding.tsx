import { useState, type ReactNode } from 'react'
import {
  ArrowRight,
  CalendarClock,
  Check,
  ChevronDown,
  Coins,
  CreditCard,
  Eye,
  EyeOff,
  FileCheck2,
  Gauge,
  Globe,
  LockKeyhole,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  SlidersHorizontal,
} from 'lucide-react'
import { money2 } from '../core/money'
import { hapticTap } from '../platform/haptics'
import { Brand } from '../ui/Brand'
import { CashflowSankey } from '../ui/CashflowSankey'
import { MoneyValue } from '../ui/MoneyValue'
import { AnimatedProgress } from '../ui/motion'
import { Badge, Button } from '../ui/primitives'
import { BudgetPlayground } from './Onboarding'
import { DEMO_SANKEY_INFLOWS, DEMO_SANKEY_OUTFLOWS } from './PreLoginShowcase'
import { PrivacyPolicyLink } from './legalLinks'
import './web-landing.css'

interface WebLandingProps {
  onStart: () => void
  replay?: boolean
  returning?: boolean
  pending?: boolean
  error?: string | null
  legalLinks?: ReactNode
}

interface SampleScenario {
  id: string
  bank: string
  card: string
  income: number
  spend: number
  remaining: number
  txCount: number
  categories: Array<{ name: string; amount: number; share: number }>
  fees: Array<{ label: string; detail: string; amount: number }>
  feeTip: string
  rewardsEarned: number
  feesTotal: number
  utilizationPct: number
  minPayment: number
  totalDebt: number
  interestMonthly: number
  minPayExtraCost: number
}

const SAMPLE_SCENARIOS: SampleScenario[] = [
  {
    id: 'axess',
    bank: 'Akbank · Axess',
    card: 'Örnek Kasım Ekstresi (PDF)',
    income: 6200000,
    spend: 3582000,
    remaining: 2618000,
    txCount: 42,
    categories: [
      { name: 'Market ve gıda', amount: 1485000, share: 41 },
      { name: 'Yeme & içme', amount: 894000, share: 25 },
      { name: 'E-ticaret & taksit', amount: 721000, share: 20 },
    ],
    fees: [
      { label: 'Otomatik fatura işlem faizi', detail: '3 elektrik/internet talimatı', amount: 16850 },
      { label: 'KKDF + BSMV vergisi', detail: 'Faiz üzerinden %30 yasal vergi', amount: 5055 },
    ],
    feeTip: 'Otomatik fatura talimatını kredi kartı yerine vadesiz hesaba taşıyarak yıllık ~₺2.628 tasarruf edebilirsin.',
    rewardsEarned: 42000,
    feesTotal: 21905,
    utilizationPct: 28,
    minPayment: 716400,
    totalDebt: 3582000,
    interestMonthly: 3.75,
    minPayExtraCost: 139700,
  },
  {
    id: 'bonus',
    bank: 'Garanti BBVA · Bonus',
    card: 'Örnek Ekim Ekstresi (PDF)',
    income: 7500000,
    spend: 4415000,
    remaining: 3085000,
    txCount: 54,
    categories: [
      { name: 'Market ve ev', amount: 1720000, share: 39 },
      { name: 'Ulaşım & akaryakıt', amount: 1140000, share: 26 },
      { name: 'Abonelik & dijital', amount: 615000, share: 14 },
    ],
    fees: [
      { label: 'Dönem faizi', detail: 'Önceki aydan devreden bakiye', amount: 48500 },
      { label: 'KKDF + BSMV vergisi', detail: 'Faiz vergi yükü', amount: 14550 },
    ],
    feeTip: 'Dönem borcunu son ödeme tarihinde tam kapatarak devreden faiz ve %30 vergi yükünü sıfırlayabilirsin.',
    rewardsEarned: 68500,
    feesTotal: 63050,
    utilizationPct: 44,
    minPayment: 883000,
    totalDebt: 4415000,
    interestMonthly: 3.25,
    minPayExtraCost: 149227,
  },
]

const SUPPORTED_BANKS = [
  'Akbank · Axess / Wings',
  'Garanti BBVA · Bonus',
  'İş Bankası · Maximum',
  'Halkbank · Paraf',
  'QNB',
  'Enpara',
  'VakıfBank · World',
  'Albaraka',
  'Dünya Katılım',
  'TOM Bank',
  'Genel CSV / TXT',
]

const FAQS = [
  {
    q: 'Banka şifremi veya internet bankacılığı erişimimi vermem gerekiyor mu?',
    a: 'Hayır. Neta hiçbir banka şifresi, SMS kodu veya açık bankacılık bağlantısı istemez. Bankanın uygulamasından indirdiğin standart PDF ekstreni seçmen yeterlidir.',
  },
  {
    q: 'Yüklediğim PDF ekstre dosyaları sunucuya gönderiliyor mu?',
    a: 'Hayır. PDF ayrıştırma ve kuruşuna kadar mutabakat doğrulaması tamamen senin cihazında (tarayıcı veya mobil uygulama içinde) gerçekleşir. Ham PDF dosyaları buluta yüklenmez; yalnızca ayrıştırılan yapısal kayıtlar kendi hesabınla eşitlenir.',
  },
  {
    q: 'Hangi bankalar ve dosya biçimleri destekleniyor?',
    a: 'Akbank, Garanti BBVA, İş Bankası, Halkbank, QNB, Enpara, VakıfBank, Albaraka, Dünya Katılım ve TOM Bank PDF ekstreleri doğrudan desteklenir. Ayrıca standart CSV ve metin ekstreleri ile elden nakit, kira ve gelir kayıtları eklenebilir.',
  },
  {
    q: 'Kart karnesi ve asgari ödeme simülatörü kesin banka hesabı mıdır?',
    a: 'Bilgilendirme amaçlıdır; yatırım, hukuki veya mali tavsiye değildir. Ekstredeki yazılı akdi faiz oranı ve %30 yasal vergi (KKDF + BSMV) üzerinden tahmini yük gösterir.',
  },
  {
    q: 'Hesabımı ve buluttaki verilerimi istediğim zaman silebilir miyim?',
    a: 'Evet. Ayarlar içinden yalnızca bu cihazdaki kopyayı temizleyebilir, bulut kayıtlarını sıfırlayabilir veya hesabını tüm verileriyle kalıcı olarak silebilirsin.',
  },
]

export function WebLanding({
  onStart,
  replay = false,
  returning = false,
  pending = false,
  error = null,
  legalLinks,
}: WebLandingProps) {
  const [scenarioIdx, setScenarioIdx] = useState(0)
  const [simTab, setSimTab] = useState<'sankey' | 'cockpit' | 'fees' | 'scorecard'>('sankey')
  const [simPrivate, setSimPrivate] = useState(false)
  const [privacyHidden, setPrivacyHidden] = useState(false)

  const scenario = SAMPLE_SCENARIOS[scenarioIdx]
  const ctaLabel = replay ? 'Ayarlar’a dön' : returning ? 'Yeniden giriş yap' : 'Web’de giriş yap'

  return (
    <div className="neta-landing">
      <div className="neta-landing__nav-wrap">
        <header className="neta-landing__container neta-landing__nav">
          <Brand size={34} />
          <nav className="neta-landing__nav-links" aria-label="Sayfa bölümleri">
            <a href="#nasil-calisir">Nasıl çalışır</a>
            <a href="#ozellikler">Özellikler</a>
            <a href="#butce-dene">Bütçeyi dene</a>
            <a href="#gizlilik">Gizlilik</a>
            <a href="#sss">SSS</a>
          </nav>
          <div className="neta-landing__nav-actions">
            <Button variant="primary" size="sm" onClick={onStart} disabled={pending} aria-busy={pending}>
              {ctaLabel} <ArrowRight size={15} aria-hidden="true" />
            </Button>
          </div>
        </header>
      </div>

      <main>
        {/* ── Hero + Interactive Cockpit Simulator ───────────────────────── */}
        <section className="neta-landing__hero">
          <div className="neta-landing__container neta-landing__hero-grid">
            <div className="neta-landing__hero-copy">
              <p className="neta-landing__trust-pill">
                <LockKeyhole size={14} aria-hidden="true" />
                10 Türk bankası PDF · Sıfır şifre · %100 cihaz içi
              </p>
              <h1>Ayın dengesi, tek ekstreyle senin elinde.</h1>
              <p className="neta-landing__lead">
                Kredi kartı PDF ekstrelerini, kira ve nakit harcamalarını tek sakin kokpitte topla.
                Neta satırları cihazında ayrıştırır, kuruşuna kadar doğrular; gizli faizleri, kart
                maliyetini, taksit yükünü ve gelirden kalan gerçek payını saniyeler içinde gösterir.
              </p>

              {pending && (
                <p role="status" className="neta-landing__notice">
                  Oturum yenileniyor…
                </p>
              )}
              {!pending && returning && (
                <p className="neta-landing__notice">
                  Güncellemeden sonra mevcut hesabınla yeniden giriş yapabilirsin. Kayıtların korunur.
                </p>
              )}
              {error && (
                <p role="alert" className="neta-landing__error">
                  {error}
                </p>
              )}

              <div className="neta-landing__hero-cta">
                <Button variant="primary" onClick={onStart} disabled={pending} aria-busy={pending}>
                  {replay ? 'Ayarlar’a dön' : 'Ücretsiz başla'} <ArrowRight size={17} aria-hidden="true" />
                </Button>
                <a
                  href="#butce-dene"
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[var(--radius)] border border-line-strong bg-raised px-4 py-2.5 text-body font-medium text-ink transition-colors hover:bg-hover"
                >
                  Canlı bütçeyi dene
                </a>
              </div>

              <div className="neta-landing__proofs">
                <div className="neta-landing__proof-item">
                  <FileCheck2 size={18} aria-hidden="true" />
                  <div>
                    <strong>Kuruşuna kadar mutabakat</strong>
                    <span>Ekstre borcu satır satır kontrol edilir</span>
                  </div>
                </div>
                <div className="neta-landing__proof-item">
                  <ShieldAlert size={18} aria-hidden="true" />
                  <div>
                    <strong>Gizli faiz & kesinti radarı</strong>
                    <span>Otomatik fatura faizi ve KKDF/BSMV yakalanır</span>
                  </div>
                </div>
                <div className="neta-landing__proof-item">
                  <ShieldCheck size={18} aria-hidden="true" />
                  <div>
                    <strong>Sıfır banka şifresi</strong>
                    <span>Ham PDF cihazından hiç çıkmaz</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Interactive OLED Obsidian Cockpit Simulator (AA+ contrast in both Light & Dark themes) */}
            <aside className="neta-sim" aria-label="Etkileşimli örnek ekstre simülatörü">
              <div className="neta-sim__top">
                <div className="neta-sim__banks" role="group" aria-label="Örnek banka ekstresi seç">
                  {SAMPLE_SCENARIOS.map((item, i) => (
                    <button
                      key={item.id}
                      type="button"
                      className="neta-sim__bank-btn"
                      aria-pressed={scenarioIdx === i}
                      onClick={() => {
                        hapticTap()
                        setScenarioIdx(i)
                      }}
                    >
                      {item.bank}
                    </button>
                  ))}
                </div>
                <div className="neta-sim__top-right">
                  <button
                    type="button"
                    className="neta-sim__privacy-btn"
                    aria-pressed={simPrivate}
                    aria-label={simPrivate ? 'Örnek tutarları göster' : 'Örnek tutarları gizle'}
                    onClick={() => {
                      hapticTap()
                      setSimPrivate((v) => !v)
                    }}
                  >
                    {simPrivate ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
                    <span>{simPrivate ? 'Gizli' : 'Maske'}</span>
                  </button>
                  <span className="neta-sim__badge">
                    <Check size={13} aria-hidden="true" /> %100 mutabakat
                  </span>
                </div>
              </div>

              <div className="neta-sim__tabs" role="tablist" aria-label="Örnek ekstre görünümü">
                <button
                  type="button"
                  role="tab"
                  className="neta-sim__tab"
                  aria-selected={simTab === 'sankey'}
                  onClick={() => {
                    hapticTap()
                    setSimTab('sankey')
                  }}
                >
                  Nakit Akışı
                </button>
                <button
                  type="button"
                  role="tab"
                  className="neta-sim__tab"
                  aria-selected={simTab === 'cockpit'}
                  onClick={() => {
                    hapticTap()
                    setSimTab('cockpit')
                  }}
                >
                  Kokpit Özeti
                </button>
                <button
                  type="button"
                  role="tab"
                  className="neta-sim__tab"
                  aria-selected={simTab === 'fees'}
                  onClick={() => {
                    hapticTap()
                    setSimTab('fees')
                  }}
                >
                  Gizli Faiz
                </button>
                <button
                  type="button"
                  role="tab"
                  className="neta-sim__tab"
                  aria-selected={simTab === 'scorecard'}
                  onClick={() => {
                    hapticTap()
                    setSimTab('scorecard')
                  }}
                >
                  Kart Karnesi
                </button>
              </div>

              <div className="neta-sim__panel" key={`${scenario.id}-${simTab}`} role="tabpanel">
                {simTab === 'sankey' && (
                  <CashflowSankey
                    inflows={DEMO_SANKEY_INFLOWS}
                    outflows={DEMO_SANKEY_OUTFLOWS}
                    totalLabel="Örnek aylık nakit akışı"
                    privateMode={simPrivate}
                    showTable={false}
                    sample
                  />
                )}

                {simTab === 'cockpit' && (
                  <>
                    <div className="neta-sim__kpi-row">
                      <div className="neta-sim__kpi neta-sim__kpi--jade">
                        <span>Gelirden kalan</span>
                        <strong className="num">{simPrivate ? '••••' : money2(scenario.remaining)}</strong>
                      </div>
                      <div className="neta-sim__kpi neta-sim__kpi--rose">
                        <span>Net harcama ({scenario.txCount} işlem)</span>
                        <strong className="num">{simPrivate ? '••••' : money2(scenario.spend)}</strong>
                      </div>
                    </div>
                    <ul className="neta-sim__list">
                      {scenario.categories.map((cat) => (
                        <li key={cat.name}>
                          <span>
                            {cat.name}
                            <small>{simPrivate ? 'Pay gizli' : `Toplamın %${cat.share}’i`}</small>
                          </span>
                          <strong className="num">{simPrivate ? '••••' : money2(cat.amount)}</strong>
                        </li>
                      ))}
                    </ul>
                  </>
                )}

                {simTab === 'fees' && (
                  <>
                    <div className="neta-sim__kpi-row">
                      <div className="neta-sim__kpi neta-sim__kpi--rose">
                        <span>Tespit edilen kesinti</span>
                        <strong className="num">{simPrivate ? '••••' : money2(scenario.feesTotal)}</strong>
                      </div>
                      <div className="neta-sim__kpi neta-sim__kpi--amber">
                        <span>Yıllık tahmini yük</span>
                        <strong className="num">{simPrivate ? '••••' : money2(scenario.feesTotal * 12)}</strong>
                      </div>
                    </div>
                    <ul className="neta-sim__list">
                      {scenario.fees.map((fee) => (
                        <li key={fee.label}>
                          <span>
                            {fee.label}
                            <small>{fee.detail}</small>
                          </span>
                          <strong className="num">{simPrivate ? '••••' : money2(fee.amount)}</strong>
                        </li>
                      ))}
                    </ul>
                    <p className="neta-sim__tip">
                      {simPrivate
                        ? 'Otomatik fatura veya devreden bakiye maliyeti tespit edildiğinde tahmini tasarruf tutarı gizlilik modunda maskelenir.'
                        : scenario.feeTip}
                    </p>
                  </>
                )}

                {simTab === 'scorecard' && (
                  <>
                    <div className="neta-sim__kpi-row">
                      <div className="neta-sim__kpi neta-sim__kpi--jade">
                        <span>Net kart dengesi</span>
                        <strong className="num">
                          {simPrivate ? '••••' : `+${money2(scenario.rewardsEarned - scenario.feesTotal)}`}
                        </strong>
                      </div>
                      <div className="neta-sim__kpi neta-sim__kpi--amber">
                        <span>Limit kullanımı</span>
                        <strong className="num">{simPrivate ? '••%' : `%${scenario.utilizationPct}`}</strong>
                      </div>
                    </div>
                    <AnimatedProgress
                      value={simPrivate ? 0 : scenario.utilizationPct}
                      max={100}
                      color={scenario.utilizationPct <= 30 ? '#34D399' : '#FBBF24'}
                      height={6}
                    />
                    <ul className="neta-sim__list">
                      <li>
                        <span>Puan & kampanya kazancı</span>
                        <strong className="num">{simPrivate ? '••••' : `+${money2(scenario.rewardsEarned)}`}</strong>
                      </li>
                      <li>
                        <span>Asgari ödersen (+%{scenario.interestMonthly} + vergi)</span>
                        <strong className="num">{simPrivate ? '••••' : `+${money2(scenario.minPayExtraCost)} / ay`}</strong>
                      </li>
                    </ul>
                  </>
                )}
              </div>

              <div className="neta-sim__foot">
                <span>{scenario.card}</span>
                <span>Temsili örnek veridir · Kayıt oluşturulmaz</span>
              </div>
            </aside>
          </div>
        </section>

        {/* ── Supported Banks Strip ──────────────────────────────────────── */}
        <section className="neta-landing__banks" aria-label="Desteklenen bankalar">
          <div className="neta-landing__container neta-landing__banks-inner">
            <span className="neta-landing__banks-label">Doğrudan ekstre desteği</span>
            <ul className="neta-landing__bank-chips">
              {SUPPORTED_BANKS.map((bank) => (
                <li key={bank}>{bank}</li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── How It Works (Clean Hairline Sequence — Zero Template Numbered Boxes) ── */}
        <section id="nasil-calisir" className="neta-landing__section">
          <div className="neta-landing__container">
            <div className="neta-landing__section-head">
              <h2>Karmaşık hesap tabloları yok; üç sakin adım.</h2>
              <p>
                Günlük fiş girme yükü olmadan, yalnızca bankandan indirdiğin PDF ekstreni ekleyerek
                tüm ayın resmini çıkar.
              </p>
            </div>
            <div className="neta-landing__steps">
              <article className="neta-landing__step-card">
                <h3>PDF ekstreni cihazında seç</h3>
                <p>
                  Banka şifreni paylaşmadan ekstre PDF’ini sürükle veya mobilde doğrudan paylaş.
                  Dosya yalnızca cihazında okunur.
                </p>
              </article>
              <article className="neta-landing__step-card">
                <h3>Kuruşuna kadar doğrulansın</h3>
                <p>
                  Neta harcamaları, iadeleri, taksitleri, puanları ve gizli banka faizlerini
                  ayırır; toplamı ekstre dönem borcuyla teyit eder.
                </p>
              </article>
              <article className="neta-landing__step-card">
                <h3>Dengeni ve geleceğini gör</h3>
                <p>
                  Gelirinden kalan gerçek payı, tek tıkla önerilen kategori limitlerini, gelecek ay
                  taksit yükünü ve varlıklarını tek yerden yönet.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* ── Architectural Hairline Capabilities Matrix (Zero Template Bento Slop) ── */}
        <section id="ozellikler" className="neta-landing__section neta-landing__section--tinted">
          <div className="neta-landing__container">
            <div className="neta-landing__section-head">
              <h2>Sadece “ne harcadım” değil, gözden kaçan her detayı gör.</h2>
              <p>
                Gerçek kredi kartı ekstrelerinin anatomisine göre tasarlandı: her özellik mevcut
                ekstre satırlarından sıfır ekstra eforla çalışır.
              </p>
            </div>
            <div className="neta-landing__capabilities">
              <article className="neta-landing__feature">
                <span className="neta-landing__feature-icon">
                  <ShieldAlert size={19} aria-hidden="true" />
                </span>
                <h3>Gizli Faiz &amp; Banka Kesintisi Radarı</h3>
                <p>
                  Otomatik fatura talimatının kestiği işlem faizlerini, dönem/gecikme faizini,
                  KKDF/BSMV vergilerini ve kart aidatlarını ekstre içinden tek tek yakalar; yıllık
                  maliyetini ve nasıl durdurabileceğini gösterir.
                </p>
              </article>

              <article className="neta-landing__feature">
                <span className="neta-landing__feature-icon">
                  <Gauge size={19} aria-hidden="true" />
                </span>
                <h3>Kart Karnesi &amp; Asgari Simülatörü</h3>
                <p>
                  Her kartın puan kazanımını banka maliyetleriyle kıyaslar. %30 limit kullanım
                  eşiğini izler ve asgari ödemenin gelecek aya bindireceği tahmini faiz + vergiyi
                  hesaplar.
                </p>
              </article>

              <article className="neta-landing__feature">
                <span className="neta-landing__feature-icon">
                  <SlidersHorizontal size={19} aria-hidden="true" />
                </span>
                <h3>Ekstreden Tek-Tıkla Akıllı Bütçe</h3>
                <p>
                  Boş formlarla uğraşma: Neta son aylarındaki gerçek harcama ritmine bakarak
                  Market, Yeme-İçme ve E-Ticaret için ulaşılabilir limitleri tek tıkla önerir.
                </p>
              </article>

              <article className="neta-landing__feature">
                <span className="neta-landing__feature-icon">
                  <CalendarClock size={19} aria-hidden="true" />
                </span>
                <h3>Taksit &amp; Abonelik Öngörüsü</h3>
                <p>
                  Önümüzdeki aylara sarkan taksit yükünü ve fiyatı sessizce artan dijital
                  aboneliklerini tek takvimde önceden gör.
                </p>
              </article>

              <article className="neta-landing__feature">
                <span className="neta-landing__feature-icon">
                  <Coins size={19} aria-hidden="true" />
                </span>
                <h3>Altın, Gümüş &amp; Döviz Varlık Takibi</h3>
                <p>
                  Altın ve gümüş varlıklarını girdiğin fiyatlarla, USD ve EUR varlıklarını ECB’nin
                  yayımladığı kurlarla takip et. Aylık değer geçmişini incele.
                </p>
              </article>

              <article className="neta-landing__feature">
                <span className="neta-landing__feature-icon">
                  <Sparkles size={19} aria-hidden="true" />
                </span>
                <h3>Türkçe İşyeri Zekâsı &amp; Öğrenen Kurallar</h3>
                <p>
                  Bozuk banka karakterlerini ve uzun POS kodlarını temizler; tek bir kategori
                  düzeltmeni öğrenip sonraki tüm ekstrelerinde uygular.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* ── Live Interactive Budget Playground ────────────────────────── */}
        <section id="butce-dene" className="neta-landing__section">
          <div className="neta-landing__container">
            <div className="neta-landing__section-head">
              <h2>Gelir, kira ve limitini değiştir; ay sonunu anında gör.</h2>
              <p>
                Aşağıdaki oyun alanı tamamen temsili verilerle çalışır — hesap açmadan Neta’nın
                denge mantığını deneyimleyebilirsin.
              </p>
            </div>
            <BudgetPlayground />
          </div>
        </section>

        {/* ── Privacy, KVKK & Multi-Platform ────────────────────────────── */}
        <section id="gizlilik" className="neta-landing__section neta-landing__section--tinted">
          <div className="neta-landing__container">
            <div className="neta-landing__section-head">
              <h2>Verin senin mülkiyetin; görünürlük senin kontrolünde.</h2>
            </div>

            <div className="neta-landing__trust-grid">
              <div className="neta-landing__trust-card">
                <ul className="neta-landing__trust-list">
                  <li>
                    <LockKeyhole size={18} aria-hidden="true" />
                    <div>
                      <strong>Banka şifresi asla istenmez</strong>
                      <span>
                        Hiçbir banka hesabına bağlanmaz; yalnızca senin seçtiğin PDF veya manuel
                        kayıtlarla çalışır.
                      </span>
                    </div>
                  </li>
                  <li>
                    <ShieldCheck size={18} aria-hidden="true" />
                    <div>
                      <strong>Ham PDF dosyaları buluta yüklenmez</strong>
                      <span>
                        Ekstre ayrıştırma cihazında tamamlanır. IBAN ve kart numarası gibi hassas
                        dizeler kayıt metinlerinden maskelenir.
                      </span>
                    </div>
                  </li>
                  <li>
                    <CreditCard size={18} aria-hidden="true" />
                    <div>
                      <strong>İsteğe bağlı ölçüm ve tam silme hakkı</strong>
                      <span>
                        Analitik ve tanılama başlangıçta kapalıdır. İstediğin an yalnızca cihaz
                        kopyasını veya tüm bulut hesabını kalıcı silebilirsin.
                      </span>
                    </div>
                  </li>
                </ul>

                <div className="neta-landing__privacy-demo">
                  <div>
                    <span className="block text-label text-muted">Tutar gizleme (Gizli Mod) önizlemesi</span>
                    {privacyHidden ? (
                      <strong className="text-figure font-semibold text-ink" aria-label="Tutar gizli">
                        ••••
                      </strong>
                    ) : (
                      <MoneyValue className="text-figure font-semibold text-ink" value={3582000} />
                    )}
                  </div>
                  <Button
                    size="sm"
                    onClick={() => {
                      hapticTap()
                      setPrivacyHidden((v) => !v)
                    }}
                  >
                    {privacyHidden ? <Eye size={16} aria-hidden="true" /> : <EyeOff size={16} aria-hidden="true" />}
                    {privacyHidden ? 'Tutarı göster' : 'Tutarı gizle'}
                  </Button>
                </div>
              </div>

              <div className="neta-landing__trust-card">
                <h3 className="text-title font-semibold text-ink">Web ve mobil cihazlarında tek hesap</h3>
                <p className="text-label leading-relaxed text-muted">
                  Aynı hesapla masaüstü web tarayıcında geniş analiz tablolarını incele, mobilde
                  ekstreni paylaşım menüsünden saniyeler içinde aktar.
                </p>

                <div className="neta-landing__platform-badges">
                  <div className="neta-landing__platform-row">
                    <div>
                      <strong>
                        <Globe size={16} className="text-accent-text" aria-hidden="true" /> Web Uygulaması
                      </strong>
                      <small>Masaüstü ve mobil tarayıcılarda anında hazır</small>
                    </div>
                    <Badge tone="positive">Canlı</Badge>
                  </div>

                  <div className="neta-landing__platform-row">
                    <div>
                      <strong>
                        <Smartphone size={16} className="text-accent-text" aria-hidden="true" /> iPhone ve Android
                      </strong>
                      <small>App Store ve Google Play</small>
                    </div>
                    <a className="inline-flex min-h-11 items-center text-label text-accent-text underline underline-offset-4" href="/neta#neta-ac">Yayın durumu</a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── FAQ ────────────────────────────────────────────────────────── */}
        <section id="sss" className="neta-landing__section">
          <div className="neta-landing__container">
            <div className="neta-landing__section-head">
              <h2>Aklındaki temel soruların net yanıtları.</h2>
            </div>
            <div className="neta-landing__faq">
              {FAQS.map((item) => (
                <details key={item.q}>
                  <summary>
                    <span>{item.q}</span>
                    <ChevronDown size={17} className="shrink-0 text-muted" aria-hidden="true" />
                  </summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ── Closing CTA ────────────────────────────────────────────────── */}
        <section className="neta-landing__section pt-0">
          <div className="neta-landing__container">
            <div className="neta-landing__closing">
              <div>
                <h2>İlk ekstreni yükle, ayının dengesini 30 saniyede gör.</h2>
                <p>
                  Banka şifresi gerekmez. Google, Apple veya e-posta hesabınla hemen başla.
                </p>
              </div>
              <button
                type="button"
                className="neta-landing__closing-cta"
                onClick={onStart}
                disabled={pending}
                aria-busy={pending}
              >
                {ctaLabel} <ArrowRight size={17} aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="neta-landing__footer">
        <div className="neta-landing__container space-y-3">
          <div className="neta-landing__footer-top">
            <Brand size={30} />
            {legalLinks ?? <PrivacyPolicyLink />}
          </div>
          <p className="neta-landing__disclaimer">
            Neta bilgilendirme ve kişisel harcama takibi amaçlıdır; yatırım, hukuki veya mali
            tavsiye değildir. Gösterilen örnek tutarlar ve simülasyonlar temsilidir.
          </p>
        </div>
      </footer>
    </div>
  )
}
