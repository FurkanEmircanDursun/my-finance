export const DEFAULT_SITE_ORIGIN = 'https://my-finance-webapp-fd.web.app'

export function resolveSiteOrigin(env = process.env) {
  const raw = (env.SITE_ORIGIN || env.VITE_PUBLIC_SITE_URL || DEFAULT_SITE_ORIGIN).trim()
  const cleaned = raw.replace(/\/+$/, '')
  let parsed
  try {
    parsed = new URL(cleaned)
  } catch {
    throw new Error(`Invalid SITE_ORIGIN / VITE_PUBLIC_SITE_URL: "${raw}"`)
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error(`SITE_ORIGIN must use https or http protocol: "${raw}"`)
  }
  return `${parsed.protocol}//${parsed.host}`
}

export const SITE_META = {
  name: 'Neta',
  tagline: 'Paranın en net hâli',
  title: 'Neta — Kredi Kartı PDF Ekstre Analizi ve Kişisel Bütçe',
  description:
    'Banka şifresi istemeden 10 Türk bankasının PDF ekstrelerini %100 cihazında ayrıştır. Gelirini, harcamalarını, taksitlerini, gizli faiz kesintilerini ve altın/döviz varlıklarını tek ölçü aletinde izle.',
  locale: 'tr_TR',
  language: 'tr',
  packageId: 'com.faraday.followfinance',
  storeListingsLive: false,
  appStoreUrl: 'https://apps.apple.com/tr/app/id6838442964',
  googlePlayUrl: 'https://play.google.com/store/apps/details?id=com.faraday.followfinance',
  ogImagePath: '/og-image.png',
  ogImageAlt: 'Neta aylık nakit akışı, kuruş mutabakatı ve 10 Türk bankası PDF ekstre analizi',
  updatedIso: '2026-12-31',
}

export const FREE_VS_PRO_ROWS = [
  {
    feature: 'PDF ve CSV ekstre ayrıştırma (%100 cihaz içi, sıfır şifre)',
    free: 'Ayda 2 ekstre · 1 aktif kart',
    pro: 'Sınırsız ekstre ve sınırsız kart',
  },
  {
    feature: 'Manuel gelir, kira, nakit ve fatura kayıtları',
    free: 'Sınırsız',
    pro: 'Sınırsız',
  },
  {
    feature: 'Kuruş mutabakatı ve aylık bütçe temposu',
    free: 'Dahil',
    pro: 'Dahil',
  },
  {
    feature: 'Yerel JSON ve CSV yedek alma / geri yükleme',
    free: 'Her zaman açık',
    pro: 'Her zaman açık',
  },
  {
    feature: 'Etkileşimli nakit akışı (Sankey) ve What-If 12 ay şelalesi',
    free: 'Örnek bütçede açık',
    pro: 'Tüm dönemlerde tam erişim',
  },
  {
    feature: 'Gizli faiz, KKDF/BSMV, kart aidatı radarı ve kart karnesi',
    free: 'Özet görünüm',
    pro: 'Ayrıntılı radar ve tüm geçmiş',
  },
  {
    feature: 'Çoklu cihaz bulut eşitleme ve otomatik kesim/taksit bildirimleri',
    free: 'Yerel hatırlatma',
    pro: 'Tam bulut eşitleme ve push',
  },
]

export const HOME_FAQS = [
  {
    q: 'Neta banka şifremi veya açık bankacılık erişimimi istiyor mu?',
    a: 'Hayır. Neta hiçbir zaman banka şifresi, internet bankacılığı parolası veya SMS doğrulama kodu istemez. Bankanın mobil uygulamasından indirdiğin PDF ekstreyi seçmen ya da Paylaş → Neta ile göndermen yeterlidir.',
  },
  {
    q: 'Yüklediğim PDF ekstre dosyası sunucuya gönderiliyor mu?',
    a: 'Hayır. 10 Türk bankasının PDF ve CSV ayrıştırıcıları %100 senin cihazında çalışır. Ham PDF belgesi sunucuya yüklenmez; yalnızca onayladığın yapısal işlem ve ekstre özetleri isteğe bağlı olarak kendi hesabınla eşitlenir.',
  },
  {
    q: 'Hangi Türk bankalarının PDF ekstreleri destekleniyor?',
    a: 'Akbank (Axess/Wings), Garanti BBVA (Bonus), İş Bankası (Maximum), VakıfBank (World), Halkbank (Paraf), QNB (CardFinans/Trendyol/Miles&Smiles), Enpara, Albaraka Türk (World), Dünya Katılım (Paraf) ve TOM Bank (Hadi Black) PDF ekstreleri doğrudan desteklenir. Diğer bankalar için genel CSV ve TXT içe aktarımı açıktır.',
  },
  {
    q: 'Kredi kartı borç ödemeleri harcama toplamını şişirir mi?',
    a: 'Hayır. Neta kart borcu ödemelerini, iadeleri ve yalnızca puan/bonus hareketlerini gerçek harcamalardan otomatik ayırır; ekstredeki yazılı dönem borcu ile satır toplamını kuruşuna kadar karşılaştırır.',
  },
  {
    q: 'Ücretsiz planda verilerim kilitlenir mi?',
    a: 'Hayır. Yerel JSON ve CSV yedek alma ile geri yükleme Ücretsiz planda her zaman açıktır. Neta reklam göstermez, finansal alışkanlıklarını üçüncü taraflara satmaz; tek gelir modeli şeffaf Neta Pro aboneliğidir.',
  },
  {
    q: 'Altın, gümüş, döviz ve kart dışı giderlerimi de ekleyebilir miyim?',
    a: 'Evet. Maaş, ek gelir, kira, aidat ve nakit harcamalarını manuel olarak kaydedebilir; altın, gümüş, USD ve EUR varlıklarını tek ekranda izleyebilirsin. Gösterilen değerlemeler bilgilendirme amaçlıdır, yatırım tavsiyesi değildir.',
  },
]

export const LEGAL_PAGES = [
  { slug: 'gizlilik-politikasi', file: 'privacy.html', label: 'Gizlilik politikası' },
  { slug: 'kvkk', file: 'kvkk.html', label: 'KVKK aydınlatma metni' },
  { slug: 'kullanim-kosullari', file: 'terms.html', label: 'Kullanım koşulları' },
  { slug: 'destek', file: 'support.html', label: 'Destek' },
  { slug: 'hesap-silme', file: 'account-deletion.html', label: 'Hesap ve veri silme' },
]
