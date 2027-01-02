# Neta — Güncel Yayın ve Operasyon Durumu

> **Paket Kimliği:** `com.faraday.followfinance` (iOS uzantı: `com.faraday.followfinance.share`)  
> **Apple App ID:** `6838442964` · **Team:** `FRQW8BYYZL` · **Abonelik Grubu:** `Neta Pro` (`22772714`)  
> **Google Play App ID:** `4972243356468454840` · **RevenueCat Projesi:** `0ee17c8f` · **Firebase:** `my-finance-webapp-fd`

---

## Aktif Sürüm Özeti

| Yüzey | Sürüm / Derleme | Durum | Not |
|---|---|---|---|
| **Kod Tabanı (`feature/baku-5.0`)** | **5.1.2 (Build 49)** | Hazır & Doğrulandı | Cihaz içi PII maskeli format iskeleti (`structure.json`), yerel IndexedDB bekleyen PDF kuyruğu, deklaratif canlı JSON parser kural motoru (`appConfig/parserRules`), `notifyParserFixReady` sıfır-PII FCM push, yerel Admin CLI (`scripts/parser-ops.mjs`), iOS `neta://shared-import` & Android cold-start Share, Akbank/Garanti mutabakat düzeltmesi |
| **Firebase Hosting** | **5.1.2 (2 Oca 2027)** | **Canlı** (`https://my-finance-webapp-fd.web.app`) | `5.1.2` Akbank/Garanti mutabakat düzeltmesi, canlı parser kural motoru ve uyuşmazlıklı PDF aktarımı yayında; `/kvkk`, `/gizlilik-politikasi`, `/kullanim-kosullari` güncel |
| **Firebase Remote Config** | 40 parametre | **Canlı** | `parser_rules_version: 0`, `billing_enforcement_enabled: false`, `feature_store_review_enabled: false`, tüm kill-switch & ops parametreleri doğrulandı (`rc:validate`) |
| **Firebase Functions (`europe-west1`)** | 6 fonksiyon | **Canlı** | `revenueCatWebhook`, `syncRevenueCatEntitlement`, `monthlyStatementReminders` (`structure.json` 30g temizlik), `notifyParserFixReady` (sıfır-PII FCM push), `wipeUserCloudData`, `deleteUserAccount` |
| **Firebase App Check** | Android / iOS / Web (3/3) | **Kayıtlı (Monitoring)** | Play Integrity + App Attest + reCAPTCHA Enterprise kayıtlı; mağaza kurulumlarından doğrulanan token akışı görülünce Enforce açılacak |
| **Google Play** | **5.1.0 (Build 47)** | **Dahili Test Yayında + Üretim Başvurusu İncelemede** | Yönetilen Yayınlama (**Managed Publishing**) AÇIK; 4 abonelik aktif; RevenueCat Service Account + RTDN Pub/Sub (`Play-Store-Notifications`) bağlı |
| **App Store / TestFlight** | **5.0.0 (Build 44)** / **5.1.1 (Build 48)** / **5.1.2 (Build 49 CI)** | **5.0.0 Waiting for Review · 5.1.1 TestFlight'ta · 5.1.2 CI Tetiklendi** | `5.0.0` sırası korunuyor; `5.1.1 (Build 48)` TestFlight'a yüklendi (`#53223019094`); `mizan-ios-v5.1.2` ile Build 49 TestFlight CI akışı başlatıldı |
| **GCP Bütçe Koruması** | `01348A-83C032-629AD9` | **Aktif** | ₺4.346,22 aktif Google Developer Program kredisi + çift bütçe alarmı (`100 TRY` net + `500 TRY` brüt) |

---

## Doğrulanmış Son Android İmzalı Paketler (Build 49 — Release Hazır)

- `artifacts/my-finance-5.1.2-build49-android-release.apk` — SHA-256 `c8e636d8ca74a39c2a91e75cdf29085d920b11f11329342abfcb634bf5916752` (`5.685.080` bayt, 16 KiB `zipalign` geçti, `targetSdk 36`)
- `artifacts/my-finance-5.1.2-build49-android-release.aab` — SHA-256 `3dcd0b1b9b2cf792cdcc3ea2759cb8fa1191d887d446e1abd992ab8fd2ff1011` (`9.000.180` bayt)
- **Yükleme Sertifikası SHA-256:** `cd8aa14a4ef80b19f8568640adf41ccc0e7bdf43473381b363f41f942e6e8015`

---

## Aktif Neta Pro Planları (RevenueCat `default` Offering → `neta_pro`)

| Plan | Package Key | Product ID | Google Play (TR) | App Store (TR) |
|---|---|---|---|---|
| Yıllık (Varsayılan, 7 gün deneme) | `$rc_annual` | `neta_pro_annual` | ₺899,99 | ₺899,99 |
| 6 Aylık | `$rc_six_month` | `neta_pro_semiannual` | ₺549,99 | ₺599,99 |
| 3 Aylık | `$rc_three_month` | `neta_pro_quarterly` | ₺329,99 | ₺349,99 |
| Aylık | `$rc_monthly` | `neta_pro_monthly` | ₺129,99 | ₺129,99 |

---

## Kalan Canlıya Geçiş (Go-Live) Adımları

1. **Google Play Üretim Erişimi & Satıcı Statüsü:** Üretim erişimi onayı gelince (ve Şubat 2027 son tarihinden önce Satıcı Statüsü beyanı tamamlanınca) Build 48 AAB ile kademeli dağıtımı (%10 → %50 → %100) başlat.
2. **App Store 5.0.0 Onayı Sonrası 5.1.1 (Build 48) + IAP:** Gerçek iPhone Sandbox'ta Paywall + satın alma + geri yükleme + JSON yedek + Paylaş uzantısını doğrula; 4 IAP ürününe Sandbox Paywall ekran görüntüsü ekleyip `5.1.1 (48)` ile incelemeye gönder.
3. **Lansman Günü Remote Config & Web Anahtarları:**
   - Web sitesinde `storeListingsLive: true` yapıp Hosting'i yayınla.
   - Remote Config'de `update_url_android`, `update_url_ios`, `feature_store_review_enabled: true`, `billing_grandfathered_before_ms` ve `billing_enforcement_enabled: true` değerlerini etkinleştir (`docs/REMOTE_CONFIG_OPS.md`).
   - Her 3 platformdan doğrulanan App Check token akışı görülünce App Check Enforce + `MIZAN_ENFORCE_APP_CHECK=true` aç.
