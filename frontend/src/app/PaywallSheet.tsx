import { useEffect, useMemo, useState } from 'react'
import { Check, ExternalLink, RefreshCw, ShieldCheck } from 'lucide-react'
import { FlowScreen } from '../ui/Modal'
import { useBilling } from '../billing/BillingContext'
import { buildPaywallValueSummary } from '../billing/entitlements'
import { getManageSubscriptionUrl } from '../billing/revenuecat'
import type { BillingPackage, PaywallTrigger } from '../billing/types'
import { useDerivedAnalytics, useFinancialData } from '../store/AppStore'
import { hapticImpact, hapticTap } from '../platform/haptics'
import { LegalLink } from './legalLinks'
import './paywall.css'

const TRIGGER_COPY: Record<PaywallTrigger, { title: string; subtitle: string }> = {
  cards_limit: {
    title: 'Tüm kartlarını tek düzlemde izle',
    subtitle: 'Ücretsiz planda 1 aktif kart bulunur. Neta Pro ile sınırsız kart ve ekstre mutabakatı açılır.',
  },
  import_limit: {
    title: 'Aylık ekstre sınırını kaldır',
    subtitle: 'Ücretsiz planda ayda 2 PDF/CSV ekstre işlenir. Neta Pro ile tüm bankalarından sınırsız ekstre aktar.',
  },
  sankey: {
    title: 'Paranın akış yolunu tek bakışta gör',
    subtitle: 'Gelirden kira, abonelik ve harcamalara giden etkileşimli nakit akışı Neta Pro ile açılır.',
  },
  what_if: {
    title: '12 aylık senaryo simülatörünü aç',
    subtitle: 'Gelir, tasarruf ve ek ödeme değişimlerinin hedef tarihine etkisini canlı şelale grafiğinde ölç.',
  },
  fee_leakage: {
    title: 'Faiz ve kart aidatı sızıntısını yakala',
    subtitle: 'Unutulan tek bir kart aidatı veya gecikme faizi genellikle bir yıllık Neta Pro bedelini karşılar.',
  },
  card_scorecard: {
    title: 'Kart karnesini ve limit sağlığını aç',
    subtitle: 'Puan kazanımı, faiz maliyeti ve limit kullanım oranını her kart için ayrıntılı takip et.',
  },
  smart_budgets: {
    title: 'Tek tıkla akıllı bütçe limitleri',
    subtitle: 'Harcama geçmişinden hesaplanan kategori limitlerini tüm aya tek adımda uygula.',
  },
  longitudinal: {
    title: 'Tüm geçmiş dönem trendlerini incele',
    subtitle: 'Ücretsiz planda son 3 ay görüntülenir. Neta Pro ile tüm yılların karşılaştırmalı analizi açılır.',
  },
  asset_history: {
    title: 'Varlık değerleme geçmişini aç',
    subtitle: 'Altın, gümüş ve döviz birikimlerinin aylık gelişimini eksiksiz tabloda incele.',
  },
  post_import: {
    title: 'Ekstren başarıyla mutabakat edildi',
    subtitle: 'Daha fazla kart, sınırsız ekstre ve derin analiz araçları için istediğin zaman Neta Pro’ya geç.',
  },
  settings: {
    title: 'Neta Pro ile tam kontrol',
    subtitle: 'Reklam yok, banka şifresi yok. Yalnızca senin cihazında çalışan hassas finans araçları.',
  },
}

const PRO_BENEFITS = [
  'Sınırsız kredi kartı ve aylık PDF/CSV ekstre mutabakatı',
  'Etkileşimli nakit akışı, What-If şelalesi ve faiz radarı',
  'Kart karnesi, tüm dönem trendleri ve varlık geçmişi',
  'Otomatik kesim ve taksit hatırlatmaları',
]

export function PaywallSheet({
  open,
  trigger = 'settings',
  privateMode = false,
  onClose,
}: {
  open: boolean
  trigger?: PaywallTrigger
  privateMode?: boolean
  onClose: () => void
}) {
  const {
    isPro,
    offerings,
    offeringsLoading,
    nativeBillingAvailable,
    busy,
    error,
    purchase,
    restore,
    refreshOfferings,
    clearError,
  } = useBilling()
  const { statements, profile } = useFinancialData()
  const { overall } = useDerivedAnalytics()
  const [selectedId, setSelectedId] = useState<string>('')
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!open) {
      setStatusMessage(null)
      clearError()
      return
    }
    if (nativeBillingAvailable && !offerings.length) {
      void refreshOfferings()
    }
  }, [open, nativeBillingAvailable, offerings.length, refreshOfferings, clearError])

  useEffect(() => {
    if (!offerings.length) return
    if (!selectedId || !offerings.some((p) => p.identifier === selectedId)) {
      const preferred = offerings.find((p) => p.kind === 'annual') ?? offerings[0]
      setSelectedId(preferred.identifier)
    }
  }, [offerings, selectedId])

  const selectedPackage: BillingPackage | null = useMemo(
    () => offerings.find((p) => p.identifier === selectedId) ?? offerings[0] ?? null,
    [offerings, selectedId],
  )

  const valueSummary = useMemo(() => {
    const activeSubscriptions = overall.recurring.filter((r) => r.status === 'active').length
    const feeTotal = overall.feeLeakage.total
    return buildPaywallValueSummary({
      statementCount: statements.length,
      cardCount: (profile.cards ?? []).length,
      subscriptionCount: activeSubscriptions,
      feeLeakageTotal: feeTotal,
      privateMode,
    })
  }, [statements.length, profile.cards, overall.recurring, overall.feeLeakage.total, privateMode])

  const copy = TRIGGER_COPY[trigger] ?? TRIGGER_COPY.settings

  const ctaLabel = selectedPackage?.freeTrialLabel
    ? selectedPackage.freeTrialLabel.replace(' ücretsiz deneme', ' ücretsiz dene')
    : selectedPackage?.kind === 'lifetime'
      ? 'Ömür boyu erişimi aç'
      : 'Neta Pro’yu başlat'

  const reassuranceText = selectedPackage?.freeTrialLabel
    ? `${selectedPackage.freeTrialLabel}, ardından ${selectedPackage.priceString}. İstediğin zaman mağaza ayarlarından iptal edebilirsin.`
    : selectedPackage?.kind === 'lifetime'
      ? `Tek seferlik ${selectedPackage.priceString} ödeme. Yinelenen ücret yoktur.`
      : selectedPackage
        ? `${selectedPackage.priceString} olarak yenilenir. İstediğin zaman mağaza ayarlarından iptal edebilirsin.`
        : 'Abonelikler Apple App Store veya Google Play üzerinden güvenle yönetilir.'

  const handlePurchase = async () => {
    if (!selectedPackage || busy) return
    setStatusMessage(null)
    const outcome = await purchase(selectedPackage)
    if (outcome.ok) {
      hapticImpact()
      setStatusMessage('Neta Pro etkinleştirildi.')
      onClose()
    }
  }

  const handleRestore = async () => {
    if (busy) return
    setStatusMessage(null)
    const outcome = await restore()
    if (outcome.ok && outcome.active) {
      hapticImpact()
      setStatusMessage('Neta Pro aboneliğin geri yüklendi.')
      onClose()
    }
  }

  return (
    <FlowScreen open={open} onClose={onClose} title="Neta Pro" size="md">
      <div className="neta-paywall">
        <header className="neta-paywall__head">
          <h2>{copy.title}</h2>
          <p>{copy.subtitle}</p>
        </header>

        {valueSummary.lines.length > 0 && (
          <div className="neta-paywall__proof" aria-label="Senin kullanım özetin">
            <span className="neta-paywall__proof-label">Mevcut verinden özet</span>
            <ul>
              {valueSummary.lines.map((line) => (
                <li key={line} data-masked={privateMode ? 'true' : undefined}>
                  <ShieldCheck size={15} aria-hidden="true" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <ul className="neta-paywall__benefits">
          {PRO_BENEFITS.map((item) => (
            <li key={item}>
              <Check size={15} aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        {isPro ? (
          <div className="neta-paywall__active" role="status">
            <strong>Neta Pro aktif</strong>
            <p>Tüm kart, ekstre ve derin analiz araçları hesabında açık.</p>
          </div>
        ) : nativeBillingAvailable ? (
          <div className="neta-paywall__plans">
            {offeringsLoading ? (
              <div className="neta-paywall__plan-list" role="status" aria-label="Planlar yükleniyor">
                <span className="sr-only">Planlar yükleniyor…</span>
                {[0, 1, 2].map((slot) => (
                  <div key={slot} className="mizan-skeleton neta-paywall__plan-skeleton" aria-hidden="true" />
                ))}
              </div>
            ) : offerings.length > 0 ? (
              <div className="neta-paywall__plan-list" role="radiogroup" aria-label="Neta Pro plan seçimi">
                {offerings.map((pkg) => {
                  const selected = selectedPackage?.identifier === pkg.identifier
                  const recommended = pkg.kind === 'annual'
                  return (
                    <button
                      key={pkg.identifier}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`neta-paywall__plan ${selected ? 'is-selected' : ''} ${recommended ? 'is-recommended' : ''}`}
                      onClick={() => {
                        hapticTap()
                        setSelectedId(pkg.identifier)
                      }}
                    >
                      <div className="neta-paywall__plan-top">
                        <span className="neta-paywall__plan-title">
                          <span className="neta-paywall__radio" aria-hidden="true">
                            {selected && <Check size={11} strokeWidth={3} />}
                          </span>
                          <strong>{pkg.title}</strong>
                        </span>
                        {recommended && pkg.savingsPercent ? (
                          <span className="neta-paywall__badge">%{pkg.savingsPercent} tasarruf</span>
                        ) : pkg.kind === 'lifetime' ? (
                          <span className="neta-paywall__badge neta-paywall__badge--gold">Kurucu</span>
                        ) : null}
                      </div>
                      <div className="neta-paywall__plan-price num">{pkg.priceString}</div>
                      {pkg.freeTrialLabel && (
                        <span className="neta-paywall__plan-trial">{pkg.freeTrialLabel}</span>
                      )}
                    </button>
                  )
                })}
              </div>
            ) : (
              <div className="neta-paywall__info">
                <p>Mağaza planları şu anda alınamadı. İnternet bağlantını kontrol edip tekrar deneyebilirsin.</p>
                <button type="button" className="text-button" onClick={() => void refreshOfferings()}>
                  <RefreshCw size={14} aria-hidden="true" /> Yeniden dene
                </button>
              </div>
            )}

            {error && <p role="alert" className="neta-paywall__error">{error}</p>}
            {statusMessage && <p role="status" className="neta-paywall__status">{statusMessage}</p>}

            <button
              type="button"
              className="neta-paywall__cta"
              disabled={!selectedPackage || busy}
              onClick={() => void handlePurchase()}
            >
              {busy ? 'İşleniyor…' : ctaLabel}
            </button>

            <p className="neta-paywall__reassure">{reassuranceText}</p>
          </div>
        ) : (
          <div className="neta-paywall__info">
            <p>
              Neta Pro abonelikleri iOS App Store ve Google Play üzerinden güvenli uygulama içi satın alma ile sunulur. Web tarayıcısında ek ödeme alınmaz; mobil uygulamadan yükselttiğinde erişimin hesabına otomatik yansır.
            </p>
          </div>
        )}

        <button type="button" className="neta-paywall__escape" onClick={onClose}>
          Ücretsiz devam et
        </button>

        <footer className="neta-paywall__footer">
          {nativeBillingAvailable && (
            <button
              type="button"
              className="neta-paywall__foot-link"
              disabled={busy}
              onClick={() => void handleRestore()}
            >
              Satın Alımları Geri Yükle
            </button>
          )}
          <a
            href={getManageSubscriptionUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="neta-paywall__foot-link"
          >
            Aboneliği Yönet <ExternalLink size={12} aria-hidden="true" />
          </a>
          <LegalLink document="privacy" />
          <LegalLink document="terms" />
        </footer>
      </div>
    </FlowScreen>
  )
}
