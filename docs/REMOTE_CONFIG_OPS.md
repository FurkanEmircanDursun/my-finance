# Neta — Remote Config, Güncelleme & Canlı Operasyon Rehberi

Bu belge `remoteconfig.template.json` dosyasındaki tüm canlı yönetim parametrelerini, güvenli **Soft → Hard Update** geçiş prosedürünü, acil durum kill-switch akışlarını ve maliyet/gözlemlenebilirlik kurallarını tanımlar.

---

## 1. Tek Merkez ve Senkronizasyon Disiplini

- İstemci tarafında tüm Remote Config okumaları tek bir merkezden (`frontend/src/platform/remoteConfig.ts` + `remoteConfigSchema.ts`) geçer; `onConfigUpdate` gerçek zamanlı dinleyicisi tüm abonelere (`UpdateGate`, `BillingContext`, `AppStore`) tek seferde yayılır.
- **Asla yalnızca Firebase Console üzerinden tek başına düzenleme yapıp Git'i geride bırakma:**
  1. Konsoldan acil bir değişiklik yaptıysan hemen ardından canlı şablonu çek:
     ```powershell
     npx firebase remoteconfig:get -o remoteconfig.template.json --project my-finance-webapp-fd
     ```
  2. Şablonu yayınlamadan önce mutlaka şema ve güvenlik doğrulamasını çalıştır:
     ```powershell
     npm --prefix frontend run rc:validate
     ```
  3. Yayınla:
     ```powershell
     npx firebase deploy --only remoteconfig --project my-finance-webapp-fd --non-interactive
     ```

---

## 2. Parametre Referansı

### A. Güncelleme ve Bakım
| Parametre | Tip | Varsayılan | Açıklama |
|---|---|---|---|
| `latest_version` (+ `_android`/`_ios`) | STRING | `5.1.0` | Bu sürümün altındaki istemcilere 24 saat ertelenebilir **Soft Update** önerilir (Android'de yerel Play `FLEXIBLE` In-App Update; iOS'ta App Store bağlantısı). |
| `update_url_android` / `update_url_ios` | STRING | `""` | Boş bırakıldığı sürece o platformda Soft Update istemi gösterilmez. Mağazalar canlıya çıkınca resmî URL'ler girilir. |
| `force_update_enabled_android` / `_ios` | BOOLEAN | `false` | Build numarasına (`versionCode` / `CFBundleVersion`) dayalı **Hard Update** anahtarı. Android'de yerel Play `IMMEDIATE` akışını tetikler. |
| `min_required_build_android` / `_ios` | NUMBER | `0` | Zorunlu en düşük tam sayı derleme numarası. Hard Update ekranında kullanıcıya **"Yerel JSON yedeğimi indir"** kurtarma düğmesi her zaman sunulur. |
| `maintenance_mode` | STRING | `"false"` | `"true"` olduğunda bakım ekranını açar ve bulut yazmalarını durdurur. |
| `maintenance_allow_offline` | BOOLEAN | `true` | Bakım ekranında **"Çevrimdışı devam et (salt-okunur)"** seçeneğini sunar. Yalnızca kritik istemci veri bozulması riskinde `false` yapılır. |
| `cloud_readonly_mode` / `cloud_readonly_message` | BOOLEAN / STRING | `false` / `""` | Uygulamayı tamamen kilitlemeden yalnızca Firestore yazmalarını duraklatır; yerel PDF analizi ve inceleme kesintisiz devam eder. Bakım bitip `false` yapıldığında bekleyen yazmalar otomatik eşitlenir. |

### B. Acil Durum Kill-Switch'leri
| Parametre | Tip | Varsayılan | Ne Zaman Kapatılır (`false`)? |
|---|---|---|---|
| `feature_cloud_sync_enabled` | BOOLEAN | `true` | Firestore kota taşması, şema/kural arızası veya ani maliyet sıçramasında tüm istemcileri yerel çevrimdışı moda alır. |
| `feature_ecb_rates_enabled` | BOOLEAN | `true` | ECB CSV servisi kesildiğinde veya biçim değiştirdiğinde gereksiz ağ denemelerini kesip son kaydedilen kurları gösterir. |
| `feature_browser_ocr_enabled` | BOOLEAN | `true` | Düşük RAM cihazlarda `tesseract.js` kaynaklı OOM çökmeleri artarsa tarayıcı içi OCR'ı anında kapatır (dijital PDF katmanı ve EBCDIC/QNB dekoderleri etkilenmez). |
| `feature_store_review_enabled` | BOOLEAN | `false` | Her iki mağaza canlıya geçtikten sonra `true` yapılır. |
| `store_review_min_reconciled` | NUMBER | `2` | Değerlendirme istemi için gereken sıfır-sapmalı ekstre sayısı (`1–20`). |

### C. Canlı Operasyon İletişimi (JSON Şemaları)
- **`bank_parser_notices_json`** (`ImportSheet` içinde görünür):
  ```json
  [
    {
      "bank": "Akbank",
      "severity": "warning",
      "title": "Yeni PDF düzeni inceleniyor",
      "body": "Akbank'ın yeni ekstre düzeni için düzeltme mağaza onayında; geçici olarak CSV aktarabilirsin.",
      "maxBuild": 48,
      "expiresAtMs": 1800000000000
    }
  ]
  ```
- **`announcement_banner_json`** (kapatılabilir çalışma alanı bandı; `ctaUrl` yalnızca `/` içi yol veya güvenli `https://` olabilir):
  ```json
  {
    "id": "launch-2027-01",
    "severity": "info",
    "title": "Planlı bulut bakımı",
    "body": "Pazar 03:00–03:30 arasında bulut eşitleme salt-okunur modda çalışacak.",
    "minBuild": 48,
    "expiresAtMs": 1800000000000
  }
  ```
- **`whats_new_json`** (yalnızca mevcut kullanıcı yeni sürüme yükselttiğinde 1 kez açılır; ilk kurulumda onboarding'i kesmez):
  ```json
  {
    "version": "5.1.1",
    "title": "Neta 5.1.1 yenilikleri",
    "items": [
      "Android uygulama içi kesintisiz güncelleme desteği",
      "Bakım anında çevrimdışı salt-okunur erişim ve JSON yedek kurtarma"
    ],
    "minBuild": 48
  }
  ```

### D. Dinamik Monetizasyon & A/B Testleri
| Parametre | Tip | Varsayılan | Güvenlik Sınırı |
|---|---|---|---|
| `billing_enforcement_enabled` | BOOLEAN | `false` | Her iki mağaza + IAP onaylanınca açılır. |
| `paywall_offering_id` | STRING | `"default"` | RevenueCat Offering lookup key (A/B fiyat/paket deneyleri için). |
| `free_max_cards` | NUMBER | `1` | `1–10` arası sıkıştırılır (clamp). |
| `free_max_monthly_statements` | NUMBER | `2` | `1–20` arası sıkıştırılır (clamp). |
| `paywall_default_plan` | STRING | `"annual"` | `annual \| semiannual \| quarterly \| monthly`. |
| `paywall_post_import_enabled` | BOOLEAN | `true` | Ekstre sonrası yumuşak Pro öneri kartı. |
| `billing_grandfathered_before_ms` | NUMBER | `0` | Erken dönem kullanıcılarına kalıcı Pro koruması (Unix ms). |

---

## 3. Staged Rollout & Soft → Hard Update Prosedürü

1. **Mağaza Kademeli Dağıtım:**
   - Google Play'de yeni sürümü önce **%10** kullanıcıya aç → 24 saat Crashlytics Crash-Free Users (%99,5+) ve `app_build` anahtarını izle → **%50** → **%100**.
   - App Store'da **Phased Release (7 gün)** seçeneğini kullan.
2. **Soft Update (`latest_version`):**
   - Mağazada yeni sürüm %100 görünür olduktan sonra `update_url_android` / `update_url_ios` ve `latest_version` değerlerini yükselt.
   - Kullanıcı 24 saat erteleyebilir; Android cihazlarda arka planda inen `FLEXIBLE` güncelleme tamamlandığında üstte *"Şimdi yeniden başlat"* şeridi belirir.
3. **Hard Update (`force_update_enabled_*`) — Altın Kural:**
   - Yeni build hedef ülkelerin tamamında Google Play ve App Store CDN'lerinde indirmeye açılmadan (en az **24 saat** geçmeden) `force_update_enabled_*` değerini **ASLA `true` yapma!**
   - Açarken yalnızca etkilenen platformu (`_android` veya `_ios`) ve kesin tam sayı `min_required_build_*` değerini hedefle.
   - Hatalı bir kilitlenmede tek tıkla `force_update_enabled_* = false` yayınla; `onConfigUpdate` açık istemcileri saniyeler içinde kurtarır.

---

## 4. Gözlemlenebilirlik ve Maliyet Koruması

- **Crashlytics Özel Anahtarları (0 PII, yalnızca açık rıza veren native cihazlarda):**
  `rc_billing_enforced`, `rc_offering`, `rc_cloud_sync`, `rc_cloud_readonly`, `app_build`
- **GCP Bütçe Alarmı:** `my-finance-webapp-fd` faturalandırma hesabında (`01348A-83C032-629AD9`) aylık **500 TRY (~$10)** brüt harcama (`exclude-all-credits`) bütçe alarmı (%50 / %90 / %100 gerçekleşen ve %100 tahmini e-posta uyarıları) tanımlıdır. %90 uyarısı geldiğinde `feature_cloud_sync_enabled` ve `cloud_readonly_mode` ile anında yazma koruması devreye alınabilir.
