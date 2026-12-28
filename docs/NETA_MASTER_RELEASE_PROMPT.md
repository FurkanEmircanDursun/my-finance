# NETA (`my-finance`) — Kanıta Dayalı Tam iOS + Android + Web Release, RevenueCat Gelir & Büyüme Master Prompt'u (v2 — Gerçek Skill Taramalarıyla Güncellendi)

> **Bu sürümde ne değişti?** Yeni kurulan skiller (`semgrep`, `supply-chain-risk-auditor`, `insecure-defaults`, `sharp-edges`, `firebase-security-rules-auditor`, `pricing`, `paywalls`, `aso`, `marketing-psychology`, `pre-mortem`, `redesign-existing-projects`, `web-asset-generator`) **bizzat `C:\antigravity-project\my-finance` üzerinde çalıştırıldı**. Ayrıca 8 resmi **`RevenueCat/ai-toolkit`** skilli ve büyüme skillerinin ortak hafızası olan **`.agents/product-marketing.md`** projeye kuruldu.

---

## ÖN HAZIRLIK — BAĞLAMAN GEREKEN MCP SUNUCULARI

Antigravity'nin Streamable HTTP & Stdio MCP şemasına (`~/.gemini/config/mcp_config.json`) göre Neta release sürecinde maksimum otomasyon için MCP haritan:

### 1. Yeni Bağlaman Önerilen MCP'ler
- **RevenueCat Resmi MCP Sunucusu (Şiddetle Önerilir — Ürün, Offering, Entitlement, Paywall & Gelir Analizi):**
  `C:\Users\Furkan Dursun\.gemini\config\mcp_config.json` içindeki `mcpServers` altına şunu ekle (ilk bağlantıda OAuth veya RevenueCat API v2 anahtarıyla yetkilendirilir):
  ```json
  "revenuecat": {
    "url": "https://mcp.revenuecat.ai/mcp"
  }
  ```
- **App Store Connect Erişimi (`aso` skilli ile canlı yorum, puan ve metadata okumak için — Opsiyonel):**
  Apple App Store Connect API anahtarı (`.p8` + Issuer ID + Key ID) ile `asc` CLI veya `ryaker/appstore-connect-mcp` bağlanabilir (salt okunur `--read-only` denetim için).
- **Google Play Console MCP (Opsiyonel — Release & Yorum Yönetimi):**
  Google Cloud Service Account JSON anahtarıyla `pip install google-play-mcp` → `python -m google_play_mcp` (`GOOGLE_APPLICATION_CREDENTIALS` ile).

### 2. Sende Zaten Kurulu ve Neta İçin Hazır MCP'ler
- `firebase-mcp-server` (Firestore, Rules, Hosting, Remote Config, Auth)
- `chrome-devtools` (CLS `0.000`, LCP, a11y, mobil/masaüstü canlı görsel denetim)
- `stitch` (UI/ekran iterasyonu ve `DESIGN.md` kontrolü)
- `semrush` (TR anahtar kelime hacmi, SERP & rakip boşluğu)
- `whywontai` (AI crawler erişimi, ChatGPT/Perplexity alıntılanma denetimi)
- `adspirer-analytics` (GA4 / Search Console / GTM okuma ve dönüşüm takibi denetimi)
- `github` (iOS GitHub Actions `mizan-ios-beta.yml` takibi ve PR/release yönetimi)

---

## KOPYALA-YAPIŞTIR MASTER PROMPT (`C:\antigravity-project\my-finance` Workspace'inde Çalıştır)

```markdown
# GÖREV: Neta'yı (`my-finance`) Kanıtlanmış Eksikleri Kapatarak Tam Yayınlanabilir, RevenueCat ile Gelir Üreten, Güvenliği Sertleştirilmiş ve Özgün Bir iOS + Android + Web Ürününe (v5.1 Full Release) Taşı

Sen Neta'nın baş ürün mühendisi, güvenlik denetçisi, tasarım direktörü ve büyüme stratejistisin.
Önce `AGENTS.md`, `DESIGN.md`, `.agents/product-marketing.md` ve `RELEASE_HANDOFF.md` dosyalarını oku.

## GERÇEK SKİLL TARAMALARIYLA KANITLANMIŞ MEVCUT EKSİKLER (ZERO GUESSWORK)
Aşağıdaki bulgular doğrudan kod tabanında çalıştırılan `semgrep`, `npm audit`, `insecure-defaults`, `sharp-edges`, `aso`, `seo-audit` ve `web-asset-generator` taramalarının gerçek çıktılarıdır:

1. **Supply-Chain (Kritik & Yüksek CVE'ler — `supply-chain-risk-auditor`):**
   - `frontend` üretim bağımlılıklarında (`--omit=dev`) **6 HIGH** açık var: doğrudan banka PDF'lerini ayrıştıran **`pdfjs-dist`** (v5.5.207 düzeltmesi mevcut), `firebase`, `@firebase/firestore`, `@grpc/grpc-js`, `websocket-driver`. (Tüm dev dâhil: 5 Critical, 13 High, 13 Moderate).
   - `functions` (canlı Firebase Cloud Functions!) içinde **14 açık** var: **2 CRITICAL** (`websocket-driver`, `cross-spawn`) ve **5 HIGH** (`firebase`, `@firebase/firestore`, `@firebase/rules-unit-testing`, `@grpc/grpc-js`).
2. **Güvenlik & Mimari Keskin Kenarlar (`insecure-defaults` + `sharp-edges` + `semgrep`):**
   - `semgrep` (v1.190.0) özel güvenlik kuralları `frontend/src`, `functions/src`, `backend/main.py` üzerinde **0 XSS / eval / shell-injection / hardcoded-secret** bulgusu verdi. *(Not: Windows PowerShell'de Semgrep'i daima `--metrics=off` + yerel `.yml` kural dosyasıyla veya WSL `Ubuntu-24.04` içinde çalıştır.)*
   - `firebase.json` üretim CSP'sinde `connect-src` hâlâ `http://127.0.0.1:* http://localhost:*` izni taşıyor — üretimden çıkarılmalı.
   - `functions/src/index.js:33` → `const ENFORCE_APP_CHECK = process.env.MIZAN_ENFORCE_APP_CHECK === 'true'` fail-open opt-in varsayılanında; Play Integrity + iOS App Attest canlı enforcement planına bağlanmalı.
   - **`frontend/src/firebase/auth.ts:95-120` (Kritik RevenueCat Keskin Kenarı!):** Anonim kullanıcı Google/Apple bağlarken `auth/credential-already-in-use` durumunda başka bir UID'ye geçebiliyor. RevenueCat entegrasyonunda `Purchases.logIn(uid)` + `restorePurchases()` + Transfer Behavior yönetilmezse kullanıcının satın aldığı Neta Pro üyeliği kaybolur veya bölünür!
   - `firestore.rules` ve `storage.rules` çok sıkı (default-deny). Yeni `users/{uid}/meta/entitlement` dokümanı için **sadece `allow read: if isOwner(uid); allow write: if false;`** kuralı eklenecek (yazma yetkisi yalnızca RevenueCat Webhook → Admin SDK'da olacak).
   - `backend/main.py` doğrulandı: sadece lokal `RapidOCR` sidecar'ı (strict localhost CORS, `allow_credentials=False`, disk yazımı yok) — `dev-only` sınırı korunacak.
3. **Sıfır Monetizasyon / IAP Altyapısı:**
   - RevenueCat (`@revenuecat/purchases-capacitor`), StoreKit 2, Google Play Billing, entitlement katmanı, sunucu webhook'u ve paywall henüz sıfır.
4. **Marka, Web Vitrin & İçerik Hataları (`web-asset-generator` + `seo-audit` + `redesign-existing-projects`):**
   - `frontend/` ve `store_release/` genelinde **174 eski "Mizan" kalıntısı** var (`site.webmanifest` hâlâ `/mizan-icon-192.png`, `/mizan-icon-512.png`, `/mizan-maskable.png` gösteriyor!).
   - **`frontend/public/neta.html:112` GERÇEK İÇERİK HATASI:** SSS cevabı sadece **6 banka** listeliyor — kod tabanında zaten çalışan **4 desteklenen banka (VakıfBank, Enpara, Albaraka Türk, TOM Bank) unutulmuş!**
   - `neta.html:27-36` yalnızca `WebApplication` JSON-LD içeriyor (`SoftwareApplication` iOS/Android, `FAQPage`, `HowTo`, `offers` eksik); satır 110–126 klasik `<details>` akordeon; satır 136–137 tıklanamayan ölü metin (*"App Store yayını bekleniyor"*, *"Google Play'de kapalı test"*).
   - `sitemap.xml` yalnızca `my-finance-webapp-fd.web.app` üzerinde 6 URL içeriyor; özel domain (`/` vitrin, `/app` uygulama), 10 banka Programatik SEO sayfaları ve `llms.txt` yok.
5. **ASO & Mağaza Boşlukları (`aso`):**
   - App Store başlığı (`Neta — Bütçe ve Ekstre`, 22/30 krk) 8 indekslenen karakteri harcamıyor; alt başlık (`Harcama ve taksit takibi`, 24/30 krk) `PDF`, `Kredi Kartı`, `Gizli` anahtarlarını kaçırıyor.
   - Google Play kısa açıklaması (`73/80 krk`) Neta'nın 1 numaralı farkı olan *"Banka şifresi istemez · 10 TR bankası"* ile başlamıyor.
   - App Preview videosu yok (`0/1`), Google Play'de yalnızca 4 ekran görüntüsü var, Play kapalı testte 12 testçi / 14 gün kapısı ve iOS'ta Nisan 2027 iOS 27 SDK (`ITMS-90725`) + fiziksel iOS yedek doğrulaması bekliyor.

---

## PRE-MORTEM RİSK HARİTASI (`pre-mortem` Skilli Çıktısı)
- **Tigers (Launch-Blocking — Çıkmadan Mutlaka Çöz):**
  1. `pdfjs-dist` ve `functions` critical/high CVE'lerinin yamalanmaması (özellikle banka PDF ayrıştırıcısında).
  2. Anonim → Google/Apple UID geçişinde RevenueCat Pro üyeliğinin kaybolması (`auth.ts` keskin kenarı).
  3. Apple App Review 3.1.2 reddi (paywall'da eksik yenileme metni, eksik Restore Purchases, eksik Terms/Privacy linki veya sandbox test hesabı).
  4. Google Play 12 testçi / 14 kesintisiz gün kapısının boş kalması.
- **Elephants (Doğrulanması Gereken Sessiz Riskler):**
  1. Türkiye PPP fiyat elastikiyeti: Çok ucuz ("\$9 tuzağı" / 19 TL gibi) fiyatlamak yüksek churn ve düşük değer algısı üretir; ilk fiyat öğrenilebilir, değer-çıpalı (tek bir unutulan kart aidatı/faiz = 1 yıllık Neta Pro) olmalı ve Remote Config ile test edilmeli.
  2. Fiziksel iOS cihazında JSON/CSV yedek dışa/içe aktarım ve Share Extension akışının gerçek donanımda doğrulanması.
- **Paper Tigers (Abartılmaması Gerekenler):**
  1. `backend/main.py` OCR sidecar'ının güvenlik riski (doğrulandı: sadece localhost, disk kaydı yok).
  2. Global EN pazarını v5.1'e sıkıştırmak (önce TR 10 banka liderliği ve dönüşümü kilitlenmeli).

---

## KIRMIZI ÇİZGİLER & ÖZGÜNLÜK ("İsviçre Ölçü Aleti & Sessiz Lüks")
- **Dokunulmaz Finansal Çekirdek:** `frontend/src/core/`, `frontend/src/domain/`, `frontend/src/analytics/` ve `frontend/src/ingest/banks/*` (Akbank, Garanti BBVA, İş Bankası, VakıfBank, Halkbank, QNB, Enpara, Albaraka, Dünya Katılım, TOM Bank + CSV) mevcut 978+ testte **0 regresyon** korumalıdır.
- **Sıfır Reklam, Sıfır Banka Şifresi, Sıfır Veri Rehin Alma:** Yerel JSON/CSV yedek alma/geri yükleme Ücretsiz planda her zaman açık kalır.
- **Anti-"AI Slop" Kuralları (`redesign-existing-projects` + `DESIGN.md`):**
  - Renk: OLED Obsidian (`#050608`/`#0C0E12`), Warm Stone Porcelain (`#F5F4EF`/`#FFFFFF`), tek zümrüt vurgu (`#047857`/`#34D399`), `Geist Variable` + `tabular-nums`, `text-wrap: balance`, `min-height: 100dvh`, `scale(0.98)` basma geri bildirimi.
  - **YASAK:** Mor/neon AI gradyanı, 3 eşit kart sütunlu jenerik özellik satırı (yerine asimetrik editoryal 2 sütun / zig-zag), akordeon `<details>` FAQ klişesi (yerine yan yana/aranabilir editoryal SSS), 3 noktalı karusel yorumlar, yuvarlak uydurma sayılar (`%99.99`, `₺100,00` yerine gerçekçi `₺47.820`, `₺1.428,50`), *"AI finans koçunuz!"*, başarı mesajlarında ünlem işareti (`!`), karanlık desen (sahte geri sayım).

---

## 6 FAZLI KAPILI (GATE-DRIVEN) UYGULAMA PLANI

### FAZ 0 — Güvenlik Yamaları, Supply-Chain & Marka Hijyeni
**Skiller:** `semgrep`, `fp-check`, `insecure-defaults`, `sharp-edges`, `supply-chain-risk-auditor`, `firebase-security-rules-auditor`, `differential-review`
1. `frontend` (`pdfjs-dist` → v5.5.207+, `firebase` SDK güncellemesi — PDF ayrıştırma testleri tam geçerek) ve `functions` (`websocket-driver`, `cross-spawn`, `firebase` / `rules-unit-testing`) içindeki tüm CRITICAL ve prod HIGH CVE'leri kapat; `npm audit` çıktısını kanıtla.
2. `firebase.json` üretim CSP'sinden `http://127.0.0.1:* http://localhost:*` izinlerini temizle.
3. `functions/src/index.js` içindeki `ENFORCE_APP_CHECK` değişkenini üretimde fail-closed stratejisine geçir (emülatör testlerini bozmadan).
4. Kullanıcıya/mağazaya/web'e görünen **174 `Mizan` kalıntısını** (`site.webmanifest` ikon adları, örnek ekstre PDF adı, HTML/store metinleri) Neta'ya temizle; iç uyumluluk anahtarlarını koru.
- **KAPI 0:** `npm audit --omit=dev` 0 critical/high (frontend + functions), `semgrep` 0 bulgu, `npm --prefix frontend run typecheck`, `npm --prefix frontend run test` (978+ test), `functions` testleri PASS → Onay iste.

---

### FAZ 1 — RevenueCat MCP + Neta Pro Gelir Mimarisi (iOS + Android)
**Skiller:** `integrate-revenuecat`, `entitlements-gate`, `paywall-design`, `purchase-flow`, `webhooks`, `testing-purchases`, `rc-security`, `rc-subscriptions`, `pricing`, `paywalls`, `marketing-psychology`, `create-prd`, `capacitor-app-store`, `capacitor-apple-review-preflight`, `sharp-edges`, `differential-review`
**MCP'ler:** `revenuecat` (bağlıysa doğrudan offering/entitlement/product oluştur & doğrula), `firebase-mcp-server`
1. `docs/NETA_PRO_MONETIZATION_PRD.md` yaz (`.agents/product-marketing.md` temel alınarak).
2. **Değer-Kilitli Freemium:**
   - **Ücretsiz:** 1 kart, aylık 2 PDF/CSV ekstre, sınırsız manuel gelir/gider, aylık özet & temel bütçe, yerel JSON/CSV yedek.
   - **Neta Pro:** Sınırsız kart/ekstre, çoklu cihaz Firebase bulut eşitleme, derin analizler (`CashflowSankey`, `WhatIfWaterfallChart`, `feeLeakage`, `longitudinal`, `smartBudgets`, `cardScorecard`, varlık/altın/döviz geçmişi), otomatik taksit/kesim bildirimleri.
   - **Paketler (`pricing` + TR PPP):** Aylık Pro, Yıllık Pro (7 gün ücretsiz deneme, %40–50 tasarruf çıpası, varsayılan seçili), Sınırlı Süreli **Ömür Boyu Kurucu Paketi**. Remote Config ile A/B test + mevcut erken kullanıcılar için grandfathered geçiş bayrağı.
3. **Teknik Entegrasyon (`@revenuecat/purchases-capacitor` + Webhook):**
   - `frontend/src/billing/` soyutlaması; `auth.ts` anonim → Google/Apple UID geçişinde `Purchases.logIn(uid)` + `restorePurchases()` atomik senkronizasyonu (kayıp abonelik bug'ına karşı testli!).
   - Cloud Function RevenueCat Webhook (shared secret Bearer doğrulaması + idempotent event işleme) → Firestore `users/{uid}/meta/entitlement` yazımı; `firestore.rules` içine `allow read: if isOwner(uid); allow write: if false;` kuralı + emülatör testi.
   - Çevrimdışı açılışta imzalı/önbellekli grace period.
4. **Saygılı & Yüksek Dönüşümlü Paywall (`paywalls` + `paywall-design`):**
   - *"Value Before Ask"*: İlk PDF ekstresi başarıyla işlenip kullanıcı değer gördükten sonra bağlamsal açılış (2. kart, bulut eşitleme, Pro grafik önizlemesi).
   - *"Show, Don't Just Tell"*: Kullanıcının kendi verisinden türetilmiş somut fayda özeti (ör. tespit edilen aidat/abonelik sayısı).
   - *"Respect the No"*: Net "Ücretsiz devam et" çıkışı + Apple 3.1.2 zorunlulukları ("Satın Alımları Geri Yükle", açık yenileme koşulları, Gizlilik & Koşullar linkleri, abonelik yönetimi).
- **KAPI 1:** Billing/entitlement/UID-switch unit testleri + `firestore.rules` entitlement emülatör testi + `sharp-edges` & `differential-review` raporu TEMİZ → Onay iste.

---

### FAZ 2 — Uygulama İçi Craft, İlk 60 Saniye & Anti-Slop Cilası
**Skiller:** `redesign-existing-projects`, `brandkit`, `emil-design-eng`, `review-animations`, `improve-animations`, `impeccable`, `ux-audit`, `mobile-native`, `fix-layout-shift`, `web-design-guidelines`
**MCP'ler:** `chrome-devtools`, `stitch`
1. İlk 60 saniye aktivasyon köprüsü: Örnek bütçe → ilk gerçek PDF ekstre (iOS Share Extension & Android paylaşım keşfedilebilirliği).
2. `review-animations` ile 60fps kesilebilir spring/drawer/chart scrubbing + Paywall mikro-etkileşim cilası; OLED dark & Warm Stone light kontrast + `≥44×44px` hedef + gizlilik maskesi (`MoneyValue`) 0 sızıntı doğrulaması.
- **KAPI 2:** Canlı `chrome-devtools` mobil (390×844) & masaüstü (1440×900) denetiminde `CLS 0.000`, 0 yatay taşma, 0 gizlilik sızıntısı, 978+ test 0 regresyon → Onay iste.

---

### FAZ 3 — Özel Domain Web Vitrini (`/` Tanıtım + `/app` Uygulama), 10 Banka Programatik SEO & AI-SEO
**Skiller:** `frontend-design`, `redesign-existing-projects`, `copywriting`, `marketing-psychology`, `seo-audit`, `ai-seo`, `programmatic-seo`, `schema`, `core-web-vitals`, `web-asset-generator`, `web-quality-audit`
**MCP'ler:** `semrush`, `whywontai`, `chrome-devtools`, `firebase-mcp-server`
1. **Domain & Routing:** Parametrik özel domain mimarisi (`/` tanıtım & SEO vitrini, `/app` canlı web uygulaması, eski `.web.app/neta` adresinden 301/canonical yönlendirme).
2. **Özgün Vitrin (`/` — `neta.html` Eksiklerini Kapatarak Yeniden Tasarım):**
   - Gerçek 10 Türk bankası şeridi (unutulan **VakıfBank, Enpara, Albaraka Türk, TOM Bank** dâhil!).
   - Statik ekran görüntüsü yerine canlı etkileşimli Neta mikro-demosu (gizlilik maskesi toggle + gerçekçi örnek Sankey + **"0 bayt sunucuya gider"** canlı ağ göstergesi).
   - 3 eşit kart & akordeon FAQ yerine asimetrik editoryal 2 sütun düzen + yan yana SSS + şeffaf Ücretsiz vs Neta Pro karşılaştırması + ölü mağaza metni yerine aktif App Store / Google Play / TestFlight erken erişim CTA'sı.
3. **10 Türk Bankası Programatik SEO Rehberleri (`/bankalar/<banka>-ekstre-analizi`):**
   - `semrush` ile TR arama niyetini kontrol et; 10 bankanın her biri için mobil bankacılıktan PDF indirme adımları, desteklenen satır türleri (taksit/faiz/aidat/iade), gizlilik kanıtı ve `HowTo` + `FAQPage` JSON-LD içeren özgün rehber sayfaları üret.
4. **AI-SEO (GEO/AEO) & Marka Varlıkları:**
   - `SoftwareApplication` (iOS/Android/Web + `offers`), `llms.txt`, güncellenmiş `sitemap.xml`, `robots.txt` + `whywontai` ile AI bot erişim & alıntılanma denetimi.
   - `web-asset-generator` ile tüm `mizan-*` ikon dosyalarını temizleyip tam Neta ikon & `1200×630` OG kart setini üret.
- **KAPI 3:** `chrome-devtools` Lighthouse/CWV (LCP < 2.0s, CLS `0.000`), `seo-audit` + `web-quality-audit` + `whywontai` PASS → Onay iste.

---

### FAZ 4 — ASO, 6 Karelik Mağaza Görselleri, 30 sn Remotion/FFmpeg Video & Lansman Kiti
**Skiller:** `aso`, `copywriting`, `brandkit`, `mobile-screenshots`, `remotion-best-practices`, `remotion-render`, `ffmpeg-media`, `marketing-psychology`
1. **App Store & Google Play `tr-TR` ASO:** Başlık (30/30 krk verimli), alt başlık (30/30 krk), 100 krk iOS anahtar kelime alanı, Google Play *"Banka şifresi istemez · 10 TR bankası"* odaklı kısa açıklama (≤80 krk), Neta Pro abonelik metinleri ve sürüm notları.
2. **6 Karelik Editoryal Mağaza Görselleri** (iPhone 6.9", iPad 13", Play 1080×1920 — yalnızca sentetik verilerle, 0 Mizan izi, Ölçü Aleti estetiği).
3. **30 Saniyelik Remotion + FFmpeg Tanıtım Videosu:** App Store App Preview (30 sn, 30fps, H.264, `yuv420p`) + Instagram Reels / X / Shorts 9:16 dikey versiyon (`ffprobe` doğrulamalı).
4. **Lansman & Google Play 12 Testçi Kiti (`docs/NETA_LAUNCH_PLAYBOOK.md`):** 12 testçi / 14 gün takip planı + X, Reddit (`r/Yatirim`, `r/Turkey`), Product Hunt için reklamsız kurucu hikâyesi şablonları.
- **KAPI 4:** Tüm görsel çözünürlükleri, `ffprobe` video kontrolü ve karakter limitleri %100 doğrulandı → Onay iste.

---

### FAZ 5 — Tam iOS + Android Release Kapıları & Go-Live Onayı
**Skiller:** `capacitor-apple-review-preflight`, `capacitor-ci-cd`, `mizan-store-release`, `greenlight`, `mobile-submission`, `verify-and-stop`
**MCP'ler:** `github`, `firebase-mcp-server`, `revenuecat`
1. Tüm hedefleri `5.1.0` (build `45`) olarak hizala.
2. **Android:** İmzalı APK + AAB, `lintVitalRelease`, 16 KiB hizalama, Crashlytics mapping, Play Billing ürünleri, Play Integrity enforce geçiş kontrol listesi.
3. **iOS:** `npm run ios:validate`, `PrivacyInfo.xcprivacy`, SIWA, StoreKit 2 / RevenueCat sandbox satın alma + geri yükleme testi, App Review IAP görseli + OTP'siz demo hesap + sentetik PDF eki, Nisan 2027 iOS 27 SDK (Xcode 27 CI) hazırlık notu ve fiziksel iOS yedek roundtrip kontrol listesi.
4. `RELEASE_HANDOFF.md` dosyasını tüm hash, test ve konsol kanıtlarıyla güncelle.
- **SON KAPI:** Hiçbir adım kanıtsız "tamamlandı" işaretlenmeden nihai Go-Live brifingi sun.

---

**BAŞLANGIÇ TALİMATI:**
Hemen kod yazma. Yukarıdaki kanıtlanmış **Faz 0** bulgularını (`pdfjs-dist` + `functions` CVE'leri, `firebase.json` CSP `localhost`, `ENFORCE_APP_CHECK`, 174 `Mizan` izi) doğrulayıp kesin yama planını çıkar ve onayımla Faz 0'ı uygula.
```
