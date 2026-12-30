import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { BANK_GUIDES } from './banks-data.mjs'
import {
  DEFAULT_SITE_ORIGIN,
  FREE_VS_PRO_ROWS,
  HOME_FAQS,
  LEGAL_PAGES,
  SITE_META,
  resolveSiteOrigin,
} from './site-config.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const FRONTEND_ROOT = resolve(__dirname, '..')

function escHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function jsonLdScript(graphObject) {
  const safeJson = JSON.stringify(graphObject, null, 2).replace(/<\//g, '<\\/')
  return `<script type="application/ld+json">\n${safeJson}\n</script>`
}

function renderHead({ origin, path, title, description, schemaGraph, robots = 'index, follow' }) {
  const canonical = path === '/' ? `${origin}/` : `${origin}${path}`
  const ogImage = `${origin}${SITE_META.ogImagePath}`
  return `<!doctype html>
<html lang="${SITE_META.language}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${escHtml(title)}</title>
  <meta name="description" content="${escHtml(description)}">
  <meta name="robots" content="${escHtml(robots)}">
  <meta name="color-scheme" content="dark light">
  <meta name="theme-color" content="#050608" media="(prefers-color-scheme: dark)">
  <meta name="theme-color" content="#F5F4EF" media="(prefers-color-scheme: light)">
  <link rel="canonical" href="${escHtml(canonical)}">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
  <link rel="icon" href="/favicon.ico" sizes="any">
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
  <link rel="manifest" href="/site.webmanifest">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="${SITE_META.locale}">
  <meta property="og:site_name" content="${SITE_META.name}">
  <meta property="og:url" content="${escHtml(canonical)}">
  <meta property="og:title" content="${escHtml(title)}">
  <meta property="og:description" content="${escHtml(description)}">
  <meta property="og:image" content="${escHtml(ogImage)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${escHtml(SITE_META.ogImageAlt)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escHtml(title)}">
  <meta name="twitter:description" content="${escHtml(description)}">
  <meta name="twitter:image" content="${escHtml(ogImage)}">
  <link rel="stylesheet" href="/neta-media/site.css">
  ${jsonLdScript(schemaGraph)}
</head>`
}

function renderHeader(isHome = false) {
  return `<a class="skip-link" href="#icerik">İçeriğe geç</a>
<header class="site-header">
  <div class="container site-header__inner">
    <a class="brand" href="/">
      <img src="/favicon.svg" alt="" width="32" height="32">
      <span>Neta</span>
    </a>
    <nav class="site-nav" aria-label="Ana gezinme">
      <a href="${isHome ? '#bankalar' : '/bankalar'}">10 Banka</a>
      <a href="${isHome ? '#nasil-calisir' : '/#nasil-calisir'}">Nasıl çalışır</a>
      <a href="${isHome ? '#planlar' : '/#planlar'}">Ücretsiz ve Pro</a>
      <a href="${isHome ? '#sss' : '/#sss'}">SSS</a>
    </nav>
    <div class="header-actions">
      <button type="button" class="btn btn-ghost" data-theme-toggle aria-pressed="false">Koyu tema</button>
      <a class="btn btn-primary" href="/app">Uygulamayı aç</a>
    </div>
  </div>
</header>`
}

function renderFooter() {
  return `<footer class="site-footer">
  <div class="container">
    <div class="footer-top">
      <a class="brand" href="/">
        <img src="/favicon.svg" alt="" width="28" height="28" loading="lazy">
        <span>Neta</span>
      </a>
      <nav class="footer-links" aria-label="Rehberler ve yasal belgeler">
        <a href="/bankalar">10 Banka Rehberi</a>
        <a href="/app">Web Uygulaması</a>
        ${LEGAL_PAGES.map((p) => `<a href="/${p.slug}">${escHtml(p.label)}</a>`).join('\n        ')}
        <a href="/llms.txt">llms.txt</a>
      </nav>
    </div>
    <p class="footer-disclaimer">
      Neta bilgilendirme ve kişisel harcama takibi amaçlıdır; yatırım, hukuki veya mali tavsiye değildir.
      PDF ekstre ayrıştırma %100 cihaz içinde çalışır; banka şifresi kesinlikle istenmez.
      Gösterilen örnek tutarlar ve simülasyonlar temsilidir.
    </p>
  </div>
</footer>
<script src="/neta-media/showcase.js" defer></script>
</body>
</html>`
}

export function renderHomeHtml(origin) {
  const schemaGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${origin}/#organization`,
        name: SITE_META.name,
        url: `${origin}/`,
        logo: `${origin}/neta-icon-512.png`,
      },
      {
        '@type': 'WebSite',
        '@id': `${origin}/#website`,
        name: SITE_META.name,
        url: `${origin}/`,
        inLanguage: SITE_META.language,
        publisher: { '@id': `${origin}/#organization` },
      },
      {
        '@type': 'SoftwareApplication',
        '@id': `${origin}/#app`,
        name: SITE_META.name,
        alternateName: 'Neta — Paranın en net hâli',
        url: `${origin}/`,
        ...(SITE_META.storeListingsLive ? { downloadUrl: SITE_META.appStoreUrl } : {}),
        installUrl: `${origin}/app`,
        applicationCategory: 'FinanceApplication',
        operatingSystem: 'iOS, Android, Web',
        inLanguage: SITE_META.language,
        description: SITE_META.description,
        image: `${origin}${SITE_META.ogImagePath}`,
        screenshot: `${origin}${SITE_META.ogImagePath}`,
        featureList: [
          '10 Türk bankası PDF ve genel CSV/TXT kredi kartı ekstre ayrıştırma (%100 cihaz içi)',
          'Kuruş hassasiyetinde dönem borcu mutabakatı',
          'Etkileşimli nakit akışı (Sankey) ve 12 aylık What-If şelalesi',
          'Gizli faiz, KKDF/BSMV ve kart aidatı radarı',
          'Tek dokunuşla gizlilik maskesi ve yerel JSON/CSV yedekleme',
        ],
        offers: [
          {
            '@type': 'Offer',
            name: 'Neta Ücretsiz',
            price: '0',
            priceCurrency: 'TRY',
            availability: 'https://schema.org/InStock',
          },
          {
            '@type': 'Offer',
            name: 'Neta Pro (Uygulama İçi Abonelik)',
            priceCurrency: 'TRY',
            category: 'subscription',
            availability: 'https://schema.org/InStock',
          },
        ],
      },
      {
        '@type': 'FAQPage',
        '@id': `${origin}/#faq`,
        mainEntity: HOME_FAQS.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.a,
          },
        })),
      },
    ],
  }

  return `${renderHead({
    origin,
    path: '/',
    title: SITE_META.title,
    description: SITE_META.description,
    schemaGraph,
  })}
<body>
${renderHeader(true)}
<main id="icerik">
  <section class="hero">
    <div class="container hero-grid">
      <div>
        <p class="trust-pill"><span class="trust-pill__dot" aria-hidden="true"></span>10 Türk bankası PDF · Sıfır şifre · %100 cihaz içi</p>
        <h1>Paranın en net hâli, banka şifreni vermeden.</h1>
        <p class="hero-lead">
          Akbank, Garanti BBVA, İş Bankası, VakıfBank, Halkbank, QNB, Enpara, Albaraka Türk, Dünya Katılım ve TOM Bank PDF ekstrelerini cihazında kuruşuna kadar doğrula. Gelirini, taksitlerini, gizli faiz kesintilerini ve altın/döviz varlıklarını tek sakin ölçü aletinde izle.
        </p>
        <div class="hero-actions">
          <a class="btn btn-primary" href="/app">Web uygulamasını aç</a>
          <a class="btn btn-secondary" href="#platformlar">iPhone ve Android</a>
        </div>
        <ul class="hero-proof-list">
          <li>
            <strong>0 bayt ham PDF sunucuya gider</strong>
            <span>PDF ve CSV ayrıştırma tamamen cihazında çalışır; banka parolası veya SMS kodu istenmez.</span>
          </li>
          <li>
            <strong>Kuruşuna kadar mutabakat</strong>
            <span>Satır toplamı ekstre dönem borcuyla karşılaştırılır; kart ödemeleri ve iadeler harcamadan ayrılır.</span>
          </li>
        </ul>
      </div>

      <section class="demo-panel" data-neta-demo aria-label="Canlı etkileşimli Neta önizlemesi">
        <div class="demo-controls">
          <div class="demo-tabs" role="group" aria-label="Örnek banka ekstresi seçimi">
            <button type="button" class="demo-tab" data-demo-scenario="axess" aria-pressed="true">Akbank · Axess</button>
            <button type="button" class="demo-tab" data-demo-scenario="bonus" aria-pressed="false">Garanti · Bonus</button>
            <button type="button" class="demo-tab" data-demo-scenario="qnb" aria-pressed="false">QNB</button>
          </div>
          <button type="button" class="demo-privacy-btn" data-demo-privacy aria-pressed="false">
            <span data-demo-privacy-label>Gizli mod</span>
          </button>
        </div>

        <div class="demo-balance">
          <div>
            <span class="demo-balance__label" data-demo-bank-label>Akbank · Axess (Örnek Kasım PDF)</span>
            <strong class="demo-balance__amount num" data-demo-residual>₺21.715,40</strong>
          </div>
          <span class="demo-recon-badge">Mutabakat doğrulandı</span>
        </div>

        <dl class="demo-strip">
          <div>
            <dt>Kaydedilen gelir</dt>
            <dd class="num is-pos" data-demo-income>₺68.420,00</dd>
          </div>
          <div>
            <dt>Net harcama</dt>
            <dd class="num is-neg" data-demo-spend>₺46.704,60</dd>
          </div>
          <div>
            <dt>Gizli faiz &amp; vergi</dt>
            <dd class="num is-warn" data-demo-fees>₺219,05</dd>
          </div>
        </dl>

        <div class="demo-sankey" aria-label="Örnek aylık nakit akışı diyagramı">
          <svg viewBox="0 0 460 156" width="460" height="156" role="img" aria-label="Örnek gelir ve kategori nakit akışı">
            <defs>
              <linearGradient id="nf1" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="var(--positive)" stop-opacity="0.40"/><stop offset="100%" stop-color="var(--negative)" stop-opacity="0.42"/></linearGradient>
              <linearGradient id="nf2" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="var(--positive)" stop-opacity="0.40"/><stop offset="100%" stop-color="var(--gold)" stop-opacity="0.42"/></linearGradient>
              <linearGradient id="nf3" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="var(--positive)" stop-opacity="0.40"/><stop offset="100%" stop-color="var(--info)" stop-opacity="0.42"/></linearGradient>
              <linearGradient id="nf4" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="var(--positive)" stop-opacity="0.46"/><stop offset="100%" stop-color="var(--positive)" stop-opacity="0.46"/></linearGradient>
            </defs>
            <rect x="0" y="6" width="10" height="144" rx="4" fill="var(--positive)"/>
            <path d="M10 10 C128 10, 160 8, 276 8 L276 44 C160 44, 128 46, 10 46 Z" fill="url(#nf1)"/>
            <path d="M10 50 C128 50, 160 52, 276 52 L276 82 C160 82, 128 80, 10 80 Z" fill="url(#nf2)"/>
            <path d="M10 84 C128 84, 160 90, 276 90 L276 110 C160 110, 128 104, 10 104 Z" fill="url(#nf3)"/>
            <path d="M10 108 C128 108, 160 118, 276 118 L276 150 C160 150, 128 150, 10 150 Z" fill="url(#nf4)"/>
            <rect x="276" y="8" width="8" height="36" rx="3" fill="var(--negative)"/>
            <rect x="276" y="52" width="8" height="30" rx="3" fill="var(--gold)"/>
            <rect x="276" y="90" width="8" height="20" rx="3" fill="var(--info)"/>
            <rect x="276" y="118" width="8" height="32" rx="3" fill="var(--positive)"/>
            <text x="296" y="23" fill="var(--text)" font-size="13" font-weight="600" data-sankey-label="rent">Kira &amp; Aidat</text>
            <text x="296" y="39" fill="var(--text-muted)" font-size="12" class="num" data-sankey-val="rent">₺21.400 · %31</text>
            <text x="296" y="65" fill="var(--text)" font-size="13" font-weight="600" data-sankey-label="market">Market &amp; Gıda</text>
            <text x="296" y="80" fill="var(--text-muted)" font-size="12" class="num" data-sankey-val="market">₺14.250 · %21</text>
            <text x="296" y="102" fill="var(--text)" font-size="13" font-weight="600" data-sankey-label="sub">Abonelik &amp; Fatura</text>
            <text x="296" y="115" fill="var(--text-muted)" font-size="11.5" class="num" data-sankey-val="sub">₺4.180 · %6</text>
            <text x="296" y="133" fill="var(--positive)" font-size="13" font-weight="600" data-sankey-label="left">Gelirden kalan</text>
            <text x="296" y="148" fill="var(--text-muted)" font-size="12" class="num" data-sankey-val="left">₺21.715 · %32</text>
          </svg>
        </div>

        <div class="zero-byte-bar">
          <div class="zero-byte-bar__meta">
            <strong>Cihaz içi ağ kanıtı · <span class="zero-byte-bar__pill mono">0 B sunucuya gider</span></strong>
            <span class="mono" data-zero-byte-status aria-live="polite">Örnek ayrıştırmayı tarayıcında test et: 0 ağ isteği.</span>
          </div>
          <button type="button" class="zero-byte-btn" data-zero-byte-run>Cihazda test et</button>
        </div>

        <p class="demo-footnote">
          <span>Temsili örnek verilerdir · Kayıt oluşturulmaz</span>
          <span>Gelirden kalan ≠ banka bakiyesi</span>
        </p>
      </section>
    </div>
  </section>

  <section class="section" id="bankalar" aria-labelledby="bankalar-baslik">
    <div class="container">
      <div class="section-head">
        <p class="section-kicker">Desteklenen 10 Türk Bankası + CSV / TXT</p>
        <h2 id="bankalar-baslik">Her bankanın kendi PDF yapısına özel cihaz içi ayrıştırıcı.</h2>
        <p class="section-lead">
          Özel font kodlaması, çift puan sütunu, çok satırlı taksit ve devir bakiyesi kuralları her banka için ayrı ayrı test edilir. Kendi bankanın PDF indirme ve analiz rehberini incele:
        </p>
      </div>
      <ul class="bank-grid">
        ${BANK_GUIDES.map(
          (bank) => `<li>
          <a class="bank-card" href="${bank.route}">
            <div>
              <strong>${escHtml(bank.name)}</strong>
              <span>${escHtml(bank.shortCards)}</span>
            </div>
            <span class="bank-card__cta">PDF rehberi →</span>
          </a>
        </li>`,
        ).join('\n        ')}
      </ul>
      <div class="bank-csv-note">
        <span><strong>Diğer bankalar:</strong> Genel CSV ve TXT ekstre dışa aktarımları, elden nakit, kira ve maaş girişleriyle birlikte doğrudan desteklenir.</span>
        <a class="btn btn-secondary" href="/bankalar">Tüm banka rehberlerini karşılaştır</a>
      </div>
    </div>
  </section>

  <section class="section" id="nasil-calisir" aria-labelledby="nasil-baslik">
    <div class="container editorial-split">
      <div class="section-head">
        <p class="section-kicker">Ekstreden kuruş mutabakatına</p>
        <h2 id="nasil-baslik">İlk 60 saniyede tahmin değil, doğrulanmış aylık denge.</h2>
        <p class="section-lead">
          Neta banka şifreni istemez, harcamalarını tahmin etmez. Yalnızca senin seçtiğin PDF ekstreyi satır satır doğrular.
        </p>
      </div>
      <ol class="editorial-list">
        <li>
          <span class="editorial-index">01</span>
          <div>
            <h3>PDF ekstreni indir veya Paylaş → Neta ile gönder</h3>
            <p>iOS ve Android’de bankacılık uygulamasından PDF ekstreyi açıp doğrudan Paylaş → Neta seç; masaüstünde sürükleyip bırak.</p>
          </div>
        </li>
        <li>
          <span class="editorial-index">02</span>
          <div>
            <h3>Kuruşuna kadar mutabakat ve gizli maliyet radarı</h3>
            <p>Okunan işlem toplamı yazılı dönem borcuyla karşılaştırılır. Kart borcu ödemeleri ve puan satırları elenir; dönem faizi, KKDF/BSMV ve kart aidatı ayrı görünür.</p>
          </div>
        </li>
        <li>
          <span class="editorial-index">03</span>
          <div>
            <h3>Kira, gelir, taksit ve altın/döviz tek düzlemde</h3>
            <p>Gelirini ve kart dışı giderlerini eklediğinde gelirden kalan gerçek pay, aylık harcama temposu, gelecek taksit yükü ve metal/döviz portföyün aynı anda güncellenir.</p>
          </div>
        </li>
      </ol>
    </div>
  </section>

  <section class="section" id="planlar" aria-labelledby="planlar-baslik">
    <div class="container">
      <div class="section-head">
        <p class="section-kicker">Şeffaf yazılım modeli · Sıfır reklam · Sıfır veri satışı</p>
        <h2 id="planlar-baslik">Ücretsiz başla, verini asla rehin bırakma.</h2>
        <p class="section-lead">
          Tek bir unutulan kart aidatını, gereksiz aboneliği veya gecikme faizini yakalamak genellikle bir yıllık Neta Pro bedelini karşılar. Yerel JSON ve CSV yedekleme Ücretsiz planda her zaman açıktır.
        </p>
      </div>
      <div class="compare-wrap">
        <table class="compare-table">
          <thead>
            <tr>
              <th scope="col">Özellik</th>
              <th scope="col">Neta Ücretsiz</th>
              <th scope="col" class="is-pro">Neta Pro</th>
            </tr>
          </thead>
          <tbody>
            ${FREE_VS_PRO_ROWS.map(
              (row) => `<tr>
              <td>${escHtml(row.feature)}</td>
              <td>${escHtml(row.free)}</td>
              <td class="is-pro">${escHtml(row.pro)}</td>
            </tr>`,
            ).join('\n            ')}
          </tbody>
        </table>
      </div>
      <p class="compare-note">
        Neta Pro abonelikleri (Aylık, 3 Aylık, 6 Aylık ve 7 gün ücretsiz denemeli Yıllık) Apple App Store ve Google Play üzerinden güvenli uygulama içi satın alma ile yönetilir.
      </p>
    </div>
  </section>

  <section class="section" id="sss" aria-labelledby="sss-baslik">
    <div class="container">
      <div class="section-head">
        <p class="section-kicker">Sık sorulan sorular</p>
        <h2 id="sss-baslik">Gizlilik, desteklenen bankalar ve veri sahipliği.</h2>
      </div>
      <div class="faq-grid">
        ${HOME_FAQS.map(
          (item) => `<article class="faq-item">
          <h3>${escHtml(item.q)}</h3>
          <p>${escHtml(item.a)}</p>
        </article>`,
        ).join('\n        ')}
      </div>
    </div>
  </section>

  <section class="section" id="platformlar" aria-labelledby="platformlar-baslik">
    <div class="container platforms-grid">
      <div class="section-head" style="margin-bottom:0">
        <p class="section-kicker">Tek hesap · Üç platform</p>
        <h2 id="platformlar-baslik">Neta’yı istediğin cihazda aç.</h2>
        <p class="section-lead">
          Masaüstünde geniş nakit akışı ve dönem tablolarını incele; iPhone ve Android’de banka uygulamandan PDF ekstreyi Paylaş → Neta ile saniyeler içinde aktar.
        </p>
      </div>
      <div class="platform-cards">
        <div class="platform-row">
          <div>
            <strong>Web Uygulaması</strong>
            <small>Masaüstü ve mobil tarayıcıda kurulumsuz</small>
          </div>
          <a class="btn btn-primary" href="/app">Web’de aç</a>
        </div>
        <div class="platform-row">
          <div>
            <strong>iPhone ve iPad (iOS)</strong>
            <small>${
              SITE_META.storeListingsLive
                ? 'Apple App Store · Share Extension ile tek dokunuş PDF aktarımı'
                : 'Apple App Store inceleme aşamasında · Yakında canlıda'
            }</small>
          </div>
          ${
            SITE_META.storeListingsLive
              ? `<a class="btn btn-secondary" href="${SITE_META.appStoreUrl}" target="_blank" rel="noopener noreferrer">App Store</a>`
              : `<a class="btn btn-secondary" href="/destek">Yakında · Erken erişim</a>`
          }
        </div>
        <div class="platform-row">
          <div>
            <strong>Android</strong>
            <small>${
              SITE_META.storeListingsLive
                ? 'Google Play · Paylaşım menüsünden doğrudan ekstre aktarımı'
                : 'Google Play üretim onay aşamasında · Yakında canlıda'
            }</small>
          </div>
          ${
            SITE_META.storeListingsLive
              ? `<a class="btn btn-secondary" href="${SITE_META.googlePlayUrl}" target="_blank" rel="noopener noreferrer">Google Play</a>`
              : `<a class="btn btn-secondary" href="/destek">Yakında · Erken erişim</a>`
          }
        </div>
      </div>
    </div>
  </section>
</main>
${renderFooter()}`
}

export function renderBanksHubHtml(origin) {
  const path = '/bankalar'
  const title = 'Desteklenen 10 Türk Bankası PDF Ekstre Analizi Rehberi · Neta'
  const description =
    'Akbank, Garanti BBVA, İş Bankası, VakıfBank, Halkbank, QNB, Enpara, Albaraka Türk, Dünya Katılım ve TOM Bank PDF ekstrelerini banka şifresi olmadan cihazında analiz et.'

  const schemaGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: title,
        description,
        url: `${origin}${path}`,
        inLanguage: SITE_META.language,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Neta', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: 'Desteklenen 10 Banka', item: `${origin}${path}` },
        ],
      },
    ],
  }

  return `${renderHead({ origin, path, title, description, schemaGraph })}
<body>
${renderHeader(false)}
<main id="icerik">
  <section class="hero">
    <div class="container">
      <nav aria-label="Konum yolu">
        <ol class="breadcrumb">
          <li><a href="/">Neta</a></li>
          <li aria-hidden="true">/</li>
          <li aria-current="page">Desteklenen 10 Banka</li>
        </ol>
      </nav>
      <p class="trust-pill"><span class="trust-pill__dot" aria-hidden="true"></span>10 banka yerel PDF ayrıştırıcısı + Genel CSV / TXT</p>
      <h1>10 Türk bankası PDF ekstre analizi rehberi.</h1>
      <p class="hero-lead">
        Her bankanın PDF ekstre düzeni, tarih formatı, puan sütunu ve taksit muhasebesi farklıdır. Aşağıdan bankanı seçerek mobil bankacılıktan PDF indirme adımlarını ve Neta’nın cihaz içi ayrıştırma ayrıntılarını incele.
      </p>
    </div>
  </section>

  <section class="section" aria-labelledby="hub-list-heading">
    <div class="container">
      <div class="section-head">
        <h2 id="hub-list-heading">Bankanı seç</h2>
      </div>
      <ul class="bank-grid">
        ${BANK_GUIDES.map(
          (bank) => `<li>
          <a class="bank-card" href="${bank.route}">
            <div>
              <strong>${escHtml(bank.name)}</strong>
              <span>${escHtml(bank.shortCards)}</span>
            </div>
            <span class="bank-card__cta">Rehberi aç →</span>
          </a>
        </li>`,
        ).join('\n        ')}
      </ul>
      <div class="bank-csv-note">
        <span><strong>Farklı bir banka mı kullanıyorsun?</strong> İnternet şubenden aldığın CSV veya TXT hesap hareketlerini de %100 cihaz içinde içe aktarabilirsin.</span>
        <a class="btn btn-primary" href="/app">Web uygulamasında dene</a>
      </div>
    </div>
  </section>
</main>
${renderFooter()}`
}

export function renderBankGuideHtml(origin, bank) {
  const relatedBanks = bank.related
    .map((slug) => BANK_GUIDES.find((b) => b.slug === slug))
    .filter(Boolean)

  const schemaGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Neta', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: 'Desteklenen Bankalar', item: `${origin}/bankalar` },
          { '@type': 'ListItem', position: 3, name: `${bank.name} Ekstre Analizi`, item: `${origin}${bank.route}` },
        ],
      },
      {
        '@type': 'HowTo',
        name: `${bank.name} PDF kredi kartı ekstresi nasıl analiz edilir?`,
        description: bank.description,
        totalTime: 'PT1M',
        tool: [{ '@type': 'HowToTool', name: 'Neta (iOS, Android veya Web)' }],
        step: bank.downloadSteps.map((step, idx) => ({
          '@type': 'HowToStep',
          position: idx + 1,
          name: step.name,
          text: step.text,
        })),
      },
      {
        '@type': 'FAQPage',
        mainEntity: bank.faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.q,
          acceptedAnswer: { '@type': 'Answer', text: faq.a },
        })),
      },
    ],
  }

  return `${renderHead({
    origin,
    path: bank.route,
    title: bank.title,
    description: bank.description,
    schemaGraph,
  })}
<body>
${renderHeader(false)}
<main id="icerik">
  <section class="hero">
    <div class="container">
      <nav aria-label="Konum yolu">
        <ol class="breadcrumb">
          <li><a href="/">Neta</a></li>
          <li aria-hidden="true">/</li>
          <li><a href="/bankalar">10 Banka</a></li>
          <li aria-hidden="true">/</li>
          <li aria-current="page">${escHtml(bank.name)}</li>
        </ol>
      </nav>
      <p class="trust-pill"><span class="trust-pill__dot" aria-hidden="true"></span>${escHtml(bank.cards)} · %100 cihaz içi PDF</p>
      <h1>${escHtml(bank.heroHeadline)}</h1>
      <p class="hero-lead">${escHtml(bank.heroLead)}</p>
      <div class="hero-actions">
        <a class="btn btn-primary" href="/app">${escHtml(bank.name)} ekstreni analiz et</a>
        ${
          SITE_META.storeListingsLive
            ? `<a class="btn btn-secondary" href="${SITE_META.appStoreUrl}" target="_blank" rel="noopener noreferrer">App Store</a>
        <a class="btn btn-secondary" href="${SITE_META.googlePlayUrl}" target="_blank" rel="noopener noreferrer">Google Play</a>`
            : `<a class="btn btn-secondary" href="/destek">iOS ve Android · Yakında</a>`
        }
      </div>
    </div>
  </section>

  <section class="section" aria-labelledby="adimlar-baslik">
    <div class="container editorial-split">
      <div class="section-head">
        <p class="section-kicker">${escHtml(bank.mobileAppName)} → Neta</p>
        <h2 id="adimlar-baslik">${escHtml(bank.name)} PDF ekstreni 4 adımda aktar.</h2>
        <p class="section-lead">
          Banka şifresi veya açık bankacılık izni vermeden, standart ekstre PDF dosyanı doğrudan kendi cihazında ayrıştır.
        </p>
      </div>
      <ol class="editorial-list">
        ${bank.downloadSteps
          .map(
            (step, idx) => `<li>
          <span class="editorial-index">0${idx + 1}</span>
          <div>
            <h3>${escHtml(step.name)}</h3>
            <p>${escHtml(step.text)}</p>
          </div>
        </li>`,
          )
          .join('\n        ')}
      </ol>
    </div>
  </section>

  <section class="section" aria-labelledby="teknik-baslik">
    <div class="container editorial-split">
      <div class="section-head">
        <p class="section-kicker">Gerçek ayrıştırıcı mimarisi</p>
        <h2 id="teknik-baslik">${escHtml(bank.name)} ekstrelerinde Neta neyi farklı okur?</h2>
        <p class="section-lead">
          Genel PDF araçlarının kaçırdığı ${escHtml(bank.name)} satır biçimleri, puan sütunları ve kuruş mutabakatı kuralları Neta’da yerleşik olarak desteklenir.
        </p>
      </div>
      <ol class="editorial-list">
        ${bank.parserDetails
          .map(
            (item, idx) => `<li>
          <span class="editorial-index">0${idx + 1}</span>
          <div>
            <h3>${escHtml(item.label)}</h3>
            <p>${escHtml(item.detail)}</p>
          </div>
        </li>`,
          )
          .join('\n        ')}
      </ol>
    </div>
  </section>

  <section class="section" aria-labelledby="maliyet-baslik">
    <div class="container">
      <div class="section-head">
        <p class="section-kicker">Otomatik yakalanan sinyaller</p>
        <h2 id="maliyet-baslik">${escHtml(bank.name)} ekstrende görünür olan maliyet ve kalemler.</h2>
      </div>
      <ul class="cost-list">
        ${bank.detectedCosts.map((c) => `<li>${escHtml(c)}</li>`).join('\n        ')}
      </ul>
    </div>
  </section>

  <section class="section" aria-labelledby="banka-sss-baslik">
    <div class="container">
      <div class="section-head">
        <p class="section-kicker">${escHtml(bank.name)} SSS</p>
        <h2 id="banka-sss-baslik">${escHtml(bank.name)} ekstre analizi hakkında sık sorulanlar.</h2>
      </div>
      <div class="faq-grid">
        ${bank.faqs
          .map(
            (faq) => `<article class="faq-item">
          <h3>${escHtml(faq.q)}</h3>
          <p>${escHtml(faq.a)}</p>
        </article>`,
          )
          .join('\n        ')}
      </div>
    </div>
  </section>

  <section class="section" aria-labelledby="diger-bankalar-baslik">
    <div class="container">
      <div class="section-head">
        <p class="section-kicker">Diğer desteklenen bankalar</p>
        <h2 id="diger-bankalar-baslik">Başka bir kartın daha mı var?</h2>
      </div>
      <ul class="bank-grid">
        ${relatedBanks
          .map(
            (rel) => `<li>
          <a class="bank-card" href="${rel.route}">
            <div>
              <strong>${escHtml(rel.name)}</strong>
              <span>${escHtml(rel.shortCards)}</span>
            </div>
            <span class="bank-card__cta">PDF rehberi →</span>
          </a>
        </li>`,
          )
          .join('\n        ')}
        <li>
          <a class="bank-card" href="/bankalar">
            <div>
              <strong>Tüm 10 Banka</strong>
              <span>+ Genel CSV / TXT</span>
            </div>
            <span class="bank-card__cta">Tüm rehberler →</span>
          </a>
        </li>
      </ul>
    </div>
  </section>
</main>
${renderFooter()}`
}

export function renderLlmsTxt(origin) {
  const bankLines = BANK_GUIDES.map(
    (b) => `- [${b.name} (${b.shortCards}) PDF Ekstre Analizi](${origin}${b.route}): ${b.description}`,
  ).join('\n')

  const legalLines = LEGAL_PAGES.map(
    (p) => `- [${p.label}](${origin}/${p.slug})`,
  ).join('\n')

  return `# Neta — Paranın en net hâli

> Privacy-first personal finance, Turkish credit card PDF statement reconciliation, cashflow Sankey, fee/interest leakage radar, and gold/silver/FX portfolio instrument for iOS, Android, and Web.

## Core Facts
- **Product Name:** Neta (Package ID: \`${SITE_META.packageId}\`)
- **Primary Language & Market:** Turkish (\`tr-TR\`), Turkey
- **Website & Web App:** ${origin}/ (Public Showcase) · ${origin}/app (Web Application)
- **Mobile Apps:** ${
    SITE_META.storeListingsLive
      ? `[Apple App Store](${SITE_META.appStoreUrl}) · [Google Play](${SITE_META.googlePlayUrl})`
      : `iOS (App Store — in review) · Android (Google Play — production review; early access info at ${origin}/destek)`
  }
- **Privacy Architecture:** Zero bank passwords, zero open-banking login credentials, zero ads, zero data brokerage. Credit card PDF and CSV statements are parsed **100% on-device** with integer kuruş reconciliation against printed statement totals. Raw PDFs are never uploaded to servers.

## Supported Turkish Banks (10 Native PDF Parsers + CSV/TXT)
${bankLines}

## Free vs Neta Pro
- **Neta Ücretsiz:** 1 active credit card, up to 2 PDF/CSV statements per month, unlimited manual income/rent/cash entries, monthly balance and basic budget pacing, and **permanent local JSON/CSV backup & restore** (data is never held hostage).
- **Neta Pro (Apple StoreKit 2 / Google Play Billing):** Unlimited credit cards and monthly statements, multi-device Firebase cloud sync, interactive Cashflow Sankey, 12-month What-If waterfall simulator, hidden interest/KKDF/BSMV/card fee leakage radar, full multi-month longitudinal history, smart budget limits, card scorecard, and automated cutoff/installment reminders.

## Key Pages & Legal Documents
- [Ana Vitrin](${origin}/)
- [10 Banka PDF Ekstre Rehberi](${origin}/bankalar)
- [Web Uygulaması](${origin}/app)
${legalLines}
`
}

export function renderSitemapXml(origin) {
  const urls = [
    { loc: `${origin}/`, priority: '1.0' },
    { loc: `${origin}/bankalar`, priority: '0.9' },
    ...BANK_GUIDES.map((b) => ({ loc: `${origin}${b.route}`, priority: '0.85' })),
    ...LEGAL_PAGES.map((p) => ({ loc: `${origin}/${p.slug}`, priority: '0.5' })),
  ]
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) =>
      `  <url><loc>${escHtml(u.loc)}</loc><lastmod>${SITE_META.updatedIso}</lastmod><priority>${u.priority}</priority></url>`,
  )
  .join('\n')}
</urlset>
`
}

export function renderRobotsTxt(origin) {
  return `User-agent: *
Allow: /
Disallow: /diagnostics.html

Sitemap: ${origin}/sitemap.xml
`
}

function patchAppHtml(html, origin) {
  const ogTags = [
    `  <meta name="robots" content="noindex, follow" />`,
    `  <link rel="canonical" href="${origin}/app" />`,
    `  <meta property="og:title" content="${escHtml(SITE_META.title)}" />`,
    `  <meta property="og:description" content="${escHtml(SITE_META.description)}" />`,
    `  <meta property="og:image" content="${origin}${SITE_META.ogImagePath}" />`,
    `  <meta property="og:url" content="${origin}/app" />`,
  ].join('\n')
  return html.replace('</head>', `${ogTags}\n</head>`)
}

export async function buildWebSite({
  origin = resolveSiteOrigin(),
  distDir = resolve(FRONTEND_ROOT, 'dist'),
  outDir = resolve(FRONTEND_ROOT, 'dist-web'),
} = {}) {
  await rm(outDir, { recursive: true, force: true })
  await mkdir(outDir, { recursive: true })
  await cp(distDir, outDir, { recursive: true })

  // Move Capacitor SPA index.html -> app.html so `/` serves static crawler-ready showcase HTML
  const spaIndexPath = resolve(outDir, 'index.html')
  const spaHtml = await readFile(spaIndexPath, 'utf8')
  await writeFile(resolve(outDir, 'app.html'), patchAppHtml(spaHtml, origin), 'utf8')
  await rm(resolve(outDir, 'neta.html'), { force: true })

  // Generate `/` static showcase
  await writeFile(resolve(outDir, 'index.html'), renderHomeHtml(origin), 'utf8')

  // Generate `/bankalar` hub + 10 Programmatic SEO guides
  const banksRoot = resolve(outDir, 'bankalar')
  await mkdir(banksRoot, { recursive: true })
  await writeFile(resolve(banksRoot, 'index.html'), renderBanksHubHtml(origin), 'utf8')

  for (const bank of BANK_GUIDES) {
    const slugDir = resolve(banksRoot, `${bank.slug}-ekstre-analizi`)
    await mkdir(slugDir, { recursive: true })
    await writeFile(resolve(slugDir, 'index.html'), renderBankGuideHtml(origin, bank), 'utf8')
  }

  // Generate AI-SEO & crawl artifacts
  await writeFile(resolve(outDir, 'llms.txt'), renderLlmsTxt(origin), 'utf8')
  await writeFile(resolve(outDir, 'sitemap.xml'), renderSitemapXml(origin), 'utf8')
  await writeFile(resolve(outDir, 'robots.txt'), renderRobotsTxt(origin), 'utf8')

  // Point web PWA start_url to /app so installed web apps launch straight into the app
  const manifestPath = resolve(outDir, 'site.webmanifest')
  try {
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
    manifest.start_url = '/app'
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')
  } catch {
    // Skip if absent in minimal test fixtures
  }

  // Rewrite legal pages canonical origin + "Uygulamaya dön" -> /app
  for (const page of LEGAL_PAGES) {
    const filePath = resolve(outDir, page.file)
    try {
      let content = await readFile(filePath, 'utf8')
      content = content.replaceAll(DEFAULT_SITE_ORIGIN, origin)
      content = content.replace('href="/">Uygulamaya dön</a>', 'href="/app">Uygulamaya dön</a>')
      await writeFile(filePath, content, 'utf8')
    } catch {
      // Skip if absent in minimal test fixtures
    }
  }

  return {
    origin,
    outDir,
    bankCount: BANK_GUIDES.length,
    sitemapUrls: 2 + BANK_GUIDES.length + LEGAL_PAGES.length,
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await buildWebSite()
  console.log(
    `[build-web-site] Built dist-web for ${result.origin} (${result.bankCount} bank guides, ${result.sitemapUrls} sitemap URLs)`,
  )
}
