# Neta Pro — Gelir Mimarisi ve Monetizasyon PRD

> **Belge Sürümü:** 2.0 · **Hedef Sürüm:** v5.1.1 (Build 48)  
> **Kanonik Kaynak:** `.agents/product-marketing.md` · **Tasarım Sistemi:** `DESIGN.md` (Neta 5.0 — Ölçü Aleti Disiplini)  
> **Paket Kimliği:** `com.faraday.followfinance` (iOS & Android) · **Birincil Pazar:** Türkiye (`tr-TR`)

---

## 1. Ürün İlkeleri ve Kırmızı Çizgiler

- **Sıfır Reklam, Sıfır Veri Satışı:** Neta'da AdMob, üçüncü taraf reklam izleyicisi veya harcama alışkanlığı ticareti yoktur. Tek gelir modeli şeffaf kullanıcı aboneliğidir (**Neta Pro**).
- **Sıfır Banka Şifresi:** PDF/CSV ekstre ayrıştırma %100 cihaz içinde kalmaya devam eder.
- **Sıfır Veri Rehin Alma:** Yerel JSON/CSV yedekleme ve geri yükleme **Ücretsiz planda her zaman açıktır**.
- **Anti-Dark-Pattern:** Sahte geri sayım, gecikmeli kapatma tuşu, trial toggle, zorla kayıt duvarı veya iptal/silme engeli yasaktır.

---

## 2. Değer-Kilitli Freemium Matrisi

| Özellik | Neta Ücretsiz | Neta Pro (`neta_pro`) |
| --- | --- | --- |
| Kredi kartı sayısı | **1 aktif kart** | **Sınırsız kart** |
| PDF/CSV ekstre aktarımı | **Aylık 2 ekstre** (takvim ayı) | **Sınırsız aylık ekstre** |
| Manuel gelir, kira, nakit, fatura kaydı | Sınırsız | Sınırsız |
| Aylık özet & temel bütçe temposu | Dahil | Dahil |
| Yerel JSON / CSV yedek & geri yükleme | **Her zaman açık** | Her zaman açık |
| `CashflowSankey` etkileşimli nakit akışı | Örnek bütçede açık | **Tam erişim** |
| `WhatIfScenarioBridge` şelale simülatörü | Kilitli (önizleme) | **Tam erişim** |
| `feeLeakage` (aidat & faiz sızıntısı) | Kilitli (önizleme) | **Tam erişim** |
| `longitudinal` çok aylık trend (>3 ay) | Son 3 ay | **Tüm geçmiş** |
| `smartBudgets` tek-tık bütçe önerileri | Kilitli | **Tek-tık uygula** |
| `cardScorecard` kart karnesi | Kilitli (önizleme) | **Tam erişim** |
| Tam varlık/altın/döviz geçmiş tablosu | Özet | **Tam geçmiş** |
| Otomatik kesim & taksit bulut hatırlatma | Yerel hatırlatma | **Otomatik bulut push** |

---

## 3. Kanonik RevenueCat Kimlikleri ve TR PPP İlk Fiyat Çıpası

> **Not:** Tüm fiyat, para birimi ve tasarruf yüzdesi değerleri çalışma zamanında **RevenueCat `getOfferings()`** üzerinden dinamik okunur; uygulama koduna sabit fiyat veya indirim oranı yazılmaz. Aşağıdaki tutarlar ilk öğrenilebilir TR PPP referans yapılandırmasıdır (`$9 / ₺19 tuzağından` kaçınır).

- **Entitlement Identifier:** `neta_pro`
- **Default Offering Lookup Key:** `default` *(Remote Config `paywall_offering_id` ile A/B test edilebilir)*
- **Değer Çıpası:** Unutulan tek bir abonelik, kart aidatı veya gecikme faizi 1 yıllık Neta Pro bedelini karşılar.

| Paket | RevenueCat Package Key | Önerilen Store Product ID | İlk TR PPP Referans Fiyat | Deneme / Not |
| --- | --- | --- | --- | --- |
| Aylık Pro | `$rc_monthly` | `neta_pro_monthly` | ₺129,99 / ay | Otomatik yenilenir |
| 3 Aylık Pro | `$rc_three_month` | `neta_pro_quarterly` | ₺329,99 / 3 ay (₺110/ay, ~%15 tasarruf) | Otomatik yenilenir |
| 6 Aylık Pro | `$rc_six_month` | `neta_pro_semiannual` | ₺549,99 / 6 ay (₺91,67/ay, ~%29 tasarruf) | Otomatik yenilenir |
| **Yıllık Pro (Varsayılan Seçili)** | `$rc_annual` | `neta_pro_annual` | **₺899,99 / yıl** (₺75/ay, ~%42 tasarruf) | **7 gün ücretsiz deneme** |

---

## 4. Rollout ve Grandfathered Geçiş Politikası

Firebase Remote Config parametreleri (`remoteconfig.template.json`):

| Parametre | Tip | Varsayılan | Amaç |
| --- | --- | --- | --- |
| `billing_enforcement_enabled` | `BOOLEAN` | `false` | Mağaza IAP ürünleri onaylanana kadar mevcut kullanıcıları kesintiye uğratmaz. Açıldığında Ücretsiz limitler ve Pro kapıları devreye girer. |
| `paywall_offering_id` | `STRING` | `"default"` | Aktif RevenueCat Offering anahtarı (A/B test ve dönemsel kampanyalar için). |
| `paywall_lifetime_enabled` | `BOOLEAN` | `false` | Eski istemci uyumluluğu için korunur; ömür boyu paket kaldırıldığından `false` tutulur. |
| `billing_grandfathered_before_ms` | `NUMBER` | `0` | Pozitif bir Unix ms değeri verilirse bu tarihten önce oluşturulan erken hesaplar otomatik Neta Pro sayılır. |
| `free_max_cards` | `NUMBER` | `1` | Ücretsiz planda izin verilen aktif kart sayısı (güvenlik sınırı: `1–10`). |
| `free_max_monthly_statements` | `NUMBER` | `2` | Ücretsiz planda takvim ayı başına aktarılabilen yeni ekstre sayısı (güvenlik sınırı: `1–20`). |
| `paywall_default_plan` | `STRING` | `"annual"` | Paywall varsayılan seçili planı (`annual` \| `semiannual` \| `quarterly` \| `monthly`). |
| `paywall_post_import_enabled` | `BOOLEAN` | `true` | Ekstre aktarımı sonrası yumuşak Neta Pro tanıtım kartı görünürlüğü. |

Ayrıca Firestore `users/{uid}/meta/entitlement.grandfathered === true` alanı sunucu webhook ve `syncRevenueCatEntitlement` yenilemelerinde **asla ezilmez**.

---

## 5. Kimlik Geçişi ve Transfer Davranışı (`auth.ts` Keskin Kenarı)

- **RevenueCat Transfer Behavior:** `Transfer to new App User ID` (Dashboard → Project Settings → General).
- **Seri Kimlik Eşleme (`frontend/src/billing/identitySync.ts`):**
  1. Gerçek kullanıcı (`!isAnonymous`) oturum açtığında `Purchases.logIn(uid)` çağrılır.
  2. Anonim → Google/Apple aynı UID bağlantısında veya `auth/credential-already-in-use` nedeniyle UID değişiminde (`previous.isAnonymous && previous.uid !== next.uid`) ya da önceki oturumda aktif `neta_pro` varken yeni UID'de görünmüyorsa otomatik **`Purchases.restorePurchases()`** tetiklenir.
  3. Anonim → giriş birleşmesi RevenueCat'te webhook üretmediği için hemen ardından kimliği doğrulanmış **`syncRevenueCatEntitlement`** callable işlevi çağrılır ve `users/{uid}/meta/entitlement` sunucu kaynağı güncellenir.
  4. Çıkışta yerel `neta:entitlement-cache:v1:<uid>` temizlenir ve anonim olmayan oturumda `Purchases.logOut()` çağrılır.
- **Çevrimdışı Grace Period:** `neta:entitlement-cache:v1:<uid>` en fazla **72 saat** geçerlidir ve SHA-256 bütünlük etiketi taşır. `CustomerInfo.entitlements.verification === 'FAILED'` durumunda istemci erişimi reddedilir (`rc-security`).

---

## 6. Sunucu Güvenliği ve Firestore Şeması

- **`users/{uid}/meta/entitlement`** — `allow read: if isOwner(uid); allow write: if false;` (`create`, `update`, `delete` dâhil istemciye tamamen kapalı; yalnızca Admin SDK yazar).
- **`billingWebhookEvents/{eventId}`** — Varsayılan red altında (tüm istemcilere kapalı). Idempotency anahtarı olarak `event.id` tutulur.
- **`revenueCatWebhook` (Cloud Function v2 `onRequest`, `europe-west1`):**
  - `REVENUECAT_WEBHOOK_AUTH_SECRET` zorunludur (eksikse `503` fail-closed; hatalı/eksik `Authorization` başlığında `timingSafeEqual` ile `401`).
  - Opsiyonel `REVENUECAT_WEBHOOK_HMAC_SECRET` tanımlıysa `X-RevenueCat-Webhook-Signature` HMAC-SHA256 + ±5 dk pencere doğrulaması yapılır.
  - `CANCELLATION` / `BILLING_ISSUE` payload'ına bakıp körü körüne yetki kesilmez; erişim etkileyen her olayda **RevenueCat REST API v2** (`GET /v2/projects/{project_id}/customers/{customer_id}`) yeniden okunur ve `syncedAtMs` karşılaştırmalı transaction ile yazılır.
  - `404` / `429` / `5xx` durumlarında event işlendi olarak kaydedilmez ve erişim silinmez; RevenueCat yeniden dener.

---

## 7. Apple App Review (3.1.2 / 2.1(b)) & Google Play Uyumluluk Kontrol Listesi

- [x] Canlı mağaza fiyatları ve para birimleri `getOfferings()` üzerinden okunur.
- [x] Ücretsiz deneme (`7 gün ücretsiz dene`) doğrudan CTA üzerinde görünür; trial toggle yoktur.
- [x] Kapatma (`X`) ve **"Ücretsiz devam et"** çıkışı 0 ms gecikmesiz görünür.
- [x] **"Satın Alımları Geri Yükle"** hem Paywall hem Ayarlar'da bulunur.
- [x] **"Aboneliği Yönet"** doğrudan App Store / Google Play abonelik ayarlarına bağlanır.
- [x] Gizlilik Politikası (`/gizlilik-politikasi`) ve Kullanım Koşulları (`/kullanim-kosullari`) bağlantıları görünür.
- [x] Web sürümünde harici ödeme / Stripe yönlendirmesi yoktur; iOS/Android uygulamasına yönlendirir.
- [ ] App Store Connect'te 4 otomatik yenilenebilir abonelik ürünü (`Neta Pro` grubu) gerçek Sandbox Paywall ekran görüntüleriyle uygulama sürümüyle birlikte incelemeye eklenir.
- [ ] Sandbox test hesabı ile satın alma, yenileme, iptal ve geri yükleme akışı fiziksel cihazda doğrulanır.

---

## 8. Dashboard & Store Kurulum Adımları (`revenuecat` MCP Bağlı Değilken)

1. **RevenueCat Projesi & Uygulamalar:**
   - Proje oluştur: `Neta`
   - iOS App (`app_store`): Bundle ID `com.faraday.followfinance` → Public key (`appl_...`) → `VITE_REVENUECAT_IOS_API_KEY`
   - Android App (`play_store`): Package `com.faraday.followfinance` → Public key (`goog_...`) → `VITE_REVENUECAT_ANDROID_API_KEY`
   - Transfer Behavior: **Transfer to new App User ID**
2. **Entitlement, Ürünler & Offering:**
   - Entitlement: `neta_pro`
   - App Store Connect & Play Console'da `neta_pro_monthly`, `neta_pro_quarterly`, `neta_pro_semiannual`, `neta_pro_annual` (7 gün ücretsiz deneme) ürünlerini oluşturup RevenueCat'e bağla ve `neta_pro` entitlement'ına ekle.
   - `default` Offering altında `$rc_annual`, `$rc_six_month`, `$rc_three_month`, `$rc_monthly` paketlerini bağla.
3. **REST API v2 & Webhook:**
   - RevenueCat → API Keys → v2 Secret Key (`sk_...`, izinler: `customer_information:customers:read`, `project_configuration:entitlements:read`).
   - Firebase Functions ortamına `REVENUECAT_PROJECT_ID`, `REVENUECAT_API_V2_SECRET_KEY`, `REVENUECAT_WEBHOOK_AUTH_SECRET`, (opsiyonel) `REVENUECAT_WEBHOOK_HMAC_SECRET` secret'larını tanımla (asla Git'e veya `frontend/` içine koyma).
   - Webhook URL: `https://europe-west1-my-finance-webapp-fd.cloudfunctions.net/revenueCatWebhook` (tüm event tipleri açık, `TEST` event'i ile `200` doğrula).
4. **Store Server Notifications:**
   - App Store Server Notifications V2 URL → RevenueCat panelinden alınan adres.
   - Google Play Real-time Developer Notifications (RTDN) → Cloud Pub/Sub konusu + RevenueCat servis hesabı (`View financial data`).
