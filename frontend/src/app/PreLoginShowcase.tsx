import { useEffect, useState } from 'react'
import { Check, Coins, Eye, EyeOff, FileText, LockKeyhole, Sparkles } from 'lucide-react'
import { clsx } from 'clsx'
import { money2 } from '../core/money'
import { hapticTap } from '../platform/haptics'
import { CashflowSankey, type SankeyFlowItem } from '../ui/CashflowSankey'
import { MerchantBadge } from '../ui/MerchantBadge'
import type { CategoryId } from '../domain/categories'

export const DEMO_SANKEY_INFLOWS: readonly SankeyFlowItem[] = [
  { id: 'salary', label: 'Maaş', amount: 6800000, color: '#34D399', kind: 'income' },
  { id: 'freelance', label: 'Ek gelir', amount: 1400000, color: '#10B981', kind: 'income' },
]

export const DEMO_SANKEY_OUTFLOWS: readonly SankeyFlowItem[] = [
  { id: 'rent', label: 'Kira & Aidat', amount: 2600000, color: '#F4728A', kind: 'expense' },
  { id: 'market', label: 'Market', amount: 1450000, color: '#F59E0B', kind: 'expense' },
  { id: 'dining', label: 'Yeme & İçme', amount: 920000, color: '#D4AF6A', kind: 'expense' },
  { id: 'sub', label: 'Abonelikler', amount: 380000, color: '#38BDF8', kind: 'expense' },
  { id: 'savings', label: 'Gelirden kalan', amount: 2850000, color: '#34D399', kind: 'savings' },
]

const SAMPLE_PDF_ROWS: ReadonlyArray<{
  id: string
  merchant: string
  category: string
  categoryId: CategoryId
  recurring: boolean
  amount: number
}> = [
  { id: 'r1', merchant: 'Migros Sanal Market', category: 'Market', categoryId: 'market', recurring: false, amount: 291400 },
  { id: 'r2', merchant: 'Netflix', category: 'Abonelik', categoryId: 'subscription', recurring: true, amount: 34999 },
  { id: 'r3', merchant: 'Spotify', category: 'Abonelik', categoryId: 'subscription', recurring: true, amount: 9999 },
  { id: 'r4', merchant: 'Shell Akaryakıt', category: 'Ulaşım', categoryId: 'transport', recurring: false, amount: 184000 },
]

/** Animated PDF statement extraction preview (Neta's 100% on-device parser demo). */
export function StatementScanDemo({ autoPlay = true }: { autoPlay?: boolean }) {
  const [stage, setStage] = useState(autoPlay ? 0 : SAMPLE_PDF_ROWS.length + 1)

  useEffect(() => {
    if (!autoPlay) return
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      setStage(SAMPLE_PDF_ROWS.length + 1)
      return
    }
    setStage(0)
    const timers: number[] = []
    timers.push(window.setTimeout(() => setStage(1), 220))
    timers.push(window.setTimeout(() => setStage(2), 460))
    timers.push(window.setTimeout(() => setStage(3), 700))
    timers.push(window.setTimeout(() => setStage(4), 940))
    timers.push(window.setTimeout(() => setStage(5), 1180))
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [autoPlay])

  const progress = Math.min(100, Math.round((stage / (SAMPLE_PDF_ROWS.length + 1)) * 100))

  return (
    <div className="pdf-demo" aria-live="polite">
      <div className="pdf-demo__file">
        <span className="pdf-demo__file-icon" aria-hidden="true">
          <FileText size={18} />
        </span>
        <div className="pdf-demo__file-meta">
          <div className="pdf-demo__file-top">
            <strong>Ekstre_Kasim.pdf</strong>
            <span className="num">{progress}%</span>
          </div>
          <div className="pdf-demo__bar" aria-hidden="true">
            <span style={{ transform: `scaleX(${progress / 100})` }} />
          </div>
        </div>
      </div>

      <div className="pdf-demo__arrow" aria-hidden="true">
        ↓
      </div>

      <ul className="pdf-demo__rows" aria-label="Örnek çıkarılan işlemler">
        {SAMPLE_PDF_ROWS.map((row, i) => {
          const visible = stage >= i + 1
          return (
            <li
              key={row.id}
              className={clsx('pdf-demo__row', visible && 'is-visible')}
            >
              <MerchantBadge name={row.merchant} category={row.categoryId} compact />
              <span className="pdf-demo__name">
                <strong>{row.merchant}</strong>
                {row.recurring ? (
                  <span className="pdf-demo__tag">Düzenli</span>
                ) : (
                  <small>{row.category}</small>
                )}
              </span>
              <span className="pdf-demo__amount num">−{money2(row.amount)}</span>
            </li>
          )
        })}
      </ul>

      <div className={clsx('pdf-demo__summary', stage >= SAMPLE_PDF_ROWS.length + 1 && 'is-visible')}>
        <Check size={14} aria-hidden="true" />
        <span>38 işlem · Kuruş mutabakatı doğrulandı · Cihazından dışarı çıkmaz</span>
      </div>
    </div>
  )
}

/** Interactive Desktop 50/50 split showcase (getquin command-center stage). */
export function PreLoginShowcase() {
  const [tab, setTab] = useState<'sankey' | 'pdf' | 'privacy'>('sankey')
  const [privateDemo, setPrivateDemo] = useState(false)

  return (
    <div className="prelogin-stage">
      <div className="prelogin-stage__head">
        <h2>Paranın en net hâli. Tek yerde.</h2>
        <p>
          Banka şifresi istemeden PDF ekstrelerini cihazında ayrıştır, nakit akışını Sankey ile gör
          ve altın/döviz varlıklarını tek çizgide takip et.
        </p>
      </div>

      <div className="prelogin-stage__frame">
        <div className="prelogin-stage__topbar">
          <div className="prelogin-stage__tabs" role="tablist" aria-label="Neta ürün önizlemesi">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'sankey'}
              className={tab === 'sankey' ? 'is-active' : ''}
              onClick={() => {
                hapticTap()
                setTab('sankey')
              }}
            >
              Nakit Akışı
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'pdf'}
              className={tab === 'pdf' ? 'is-active' : ''}
              onClick={() => {
                hapticTap()
                setTab('pdf')
              }}
            >
              PDF Ekstre
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'privacy'}
              className={tab === 'privacy' ? 'is-active' : ''}
              onClick={() => {
                hapticTap()
                setTab('privacy')
              }}
            >
              Varlık & Gizlilik
            </button>
          </div>
          <span className="prelogin-stage__badge">Örnek veri</span>
        </div>

        <div className="prelogin-stage__body">
          {tab === 'sankey' && (
            <div className="prelogin-stage__panel" key="sankey">
              <dl className="prelogin-kpi-strip">
                <div>
                  <dt>Harcama</dt>
                  <dd className="num">
                    <span className="prelogin-kpi-bar">
                      <i style={{ width: '65%' }} />
                    </span>
                    %65,2
                  </dd>
                </div>
                <div>
                  <dt>Toplam gelir</dt>
                  <dd className="num text-positive">₺82.000</dd>
                </div>
                <div>
                  <dt>Net gider</dt>
                  <dd className="num text-negative">₺53.500</dd>
                </div>
                <div>
                  <dt>Tasarruf</dt>
                  <dd className="num">%34,8</dd>
                </div>
              </dl>
              <CashflowSankey
                inflows={DEMO_SANKEY_INFLOWS}
                outflows={DEMO_SANKEY_OUTFLOWS}
                totalLabel="Kasım nakit akışı"
                showTable={false}
                animated
              />
            </div>
          )}

          {tab === 'pdf' && (
            <div className="prelogin-stage__panel" key="pdf">
              <StatementScanDemo autoPlay />
            </div>
          )}

          {tab === 'privacy' && (
            <div className="prelogin-stage__panel prelogin-privacy-demo" key="privacy">
              <div className="prelogin-privacy-demo__top">
                <div>
                  <span>Toplam varlık & nakit dengesi</span>
                  <strong className="num">
                    {privateDemo ? '••••••' : '₺428.650,00'}
                  </strong>
                </div>
                <button
                  type="button"
                  className="prelogin-privacy-demo__toggle"
                  onClick={() => {
                    hapticTap()
                    setPrivateDemo((v) => !v)
                  }}
                >
                  {privateDemo ? <Eye size={15} /> : <EyeOff size={15} />}
                  {privateDemo ? 'Göster' : 'Gizle'}
                </button>
              </div>
              <ul className="prelogin-privacy-demo__list">
                <li>
                  <span><Coins size={15} /> Gram Altın · 32,5 g</span>
                  <strong className="num">{privateDemo ? '••••' : '₺214.500'}</strong>
                </li>
                <li>
                  <span><Sparkles size={15} /> Döviz · $3.400</span>
                  <strong className="num">{privateDemo ? '••••' : '₺136.000'}</strong>
                </li>
                <li>
                  <span><LockKeyhole size={15} /> Aylık gelirden kalan</span>
                  <strong className="num text-positive">{privateDemo ? '••••' : '+₺28.500'}</strong>
                </li>
              </ul>
              <p className="prelogin-privacy-demo__note">
                PIN kilidi, arka plan bulanıklaştırma ve tek dokunuşlu gizlilik perdesi cihazında yerel çalışır.
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="prelogin-stage__trust">
        <div>
          <strong>%100 Cihaz İçi PDF</strong>
          <span>Ekstreler sunucuya gönderilmez</span>
        </div>
        <div>
          <strong>Sıfır Banka Şifresi</strong>
          <span>Açık bankacılık bağlantısı zorunlu değil</span>
        </div>
        <div>
          <strong>10 Banka + CSV</strong>
          <span>Kuruş hassasiyetli dönem mutabakatı</span>
        </div>
      </div>
    </div>
  )
}
