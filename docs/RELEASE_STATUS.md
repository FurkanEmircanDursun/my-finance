# Neta — Güncel Yayın ve Operasyon Durumu

> **Paket Kimliği:** `com.faraday.followfinance` (iOS uzantı: `com.faraday.followfinance.share`)  
> **Apple App ID:** `6838442964` · **Team:** `FRQW8BYYZL` · **Abonelik Grubu:** `Neta Pro` (`22772714`)  
> **Google Play App ID:** `4972243356468454840` · **RevenueCat Projesi:** `0ee17c8f` · **Firebase:** `my-finance-webapp-fd`

---

## Aktif Sürüm Özeti

| Yüzey | Sürüm / Derleme | Durum | Not |
|---|---|---|---|
| **Kod Tabanı (`feature/baku-5.0`)** | **5.1.1 (Build 48)** | Hazır & Doğrulandı | iOS `neta://shared-import` otomatik açılış + Android cold-start Share Intent düzeltmesi, Akbank/Garanti pozitif fatura talimatı mutabakat düzeltmesi, uyuşmazlıklı PDF için açık onaylı uyarı aktarımı, merkezi Remote Config & Android In-App Updates |
| **Firebase Hosting** | 5.1.0 (31 Ara 2026) | **Canlı** (`https://my-finance-webapp-fd.web.app`) | `/kvkk`, `/gizlilik-politikasi`, `/kullanim-kosullari` güncel (31 Ara 2026); mağaza onayına kadar `storeListingsLive: false` |
| **Firebase Remote Config** | 39 parametre | **Canlı** | `billing_enforcement_enabled: false`, `feature_store_review_enabled: false`, tüm kill-switch & ops parametreleri doğrulandı (`rc:validate`) |
| **Firebase Functions (`europe-west1`)** | 5 fonksiyon | **Canlı** | `revenueCatWebhook` (TEST → HTTP 200), `syncRevenueCatEntitlement`, `monthlyStatementReminders`, `wipeUserCloudData`, `deleteUserAccount` |
| **Firebase App Check** | Android / iOS / Web (3/3) | **Kayıtlı (Monitoring)** | Play Integrity + App Attest + reCAPTCHA Enterprise kayıtlı; mağaza kurulumlarından doğrulanan token akışı görülünce Enforce açılacak |
| **Google Play** | **5.1.0 (Build 47)** | **Dahili Test Yayında + Üretim Başvurusu İncelemede** | Yönetilen Yayınlama (**Managed Publishing**) AÇIK; 4 abonelik aktif; RevenueCat Service Account + RTDN Pub/Sub (`Play-Store-Notifications`) bağlı |
| **App Store / TestFlight** | **5.0.0 (Build 44)** / **5.1.1 (Build 48 CI)** | **5.0.0 Waiting for Review · 5.1.1 TestFlight CI Tetiklendi** | `5.0.0` sırası korunuyor; 4 IAP ürünü (`Neta Pro`) tanımlı; `mizan-ios-v5.1.1` ile Build 48 TestFlight CI akışı başlatıldı |
| **GCP Bütçe Koruması** | `01348A-83C032-629AD9` | **Aktif** | ₺4.346,22 aktif Google Developer Program kredisi + çift bütçe alarmı (`100 TRY` net + `500 TRY` brüt) |

---

## Doğrulanmış Son Android İmzalı Paketler (Build 48 — Release Hazır)

- `artifacts/my-finance-5.1.1-build48-android-release.apk` — SHA-256 `b0028b9fe3b58085818e78b5e18a33e1fb374d54e8b8ad794b84dced54817d57` (`5.679.216` bayt, 16 KiB `zipalign` geçti, `targetSdk 36`)
- `artifacts/my-finance-5.1.1-build48-android-release.aab` — SHA-256 `5633b24056b321738515edfa676c1bd25fcfaab780c9b6028e821530beb6c247` (`8.994.309` bayt)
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
