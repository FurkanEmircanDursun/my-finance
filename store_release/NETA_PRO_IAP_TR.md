# Neta Pro — Mağaza İçi Satın Alma (IAP) ve Abonelik Metinleri (`tr-TR`)

> **Kanonik Kaynak:** [NETA_PRO_MONETIZATION_PRD.md](../docs/NETA_PRO_MONETIZATION_PRD.md)  
> **Önemli:** Fiyatlar mağaza konsollarında (App Store Connect & Google Play Console) tanımlanır ve uygulamada **RevenueCat `getOfferings()`** üzerinden dinamik okunur. Aşağıdaki tutarlar yalnızca ilk kurulum için TR PPP referanslarıdır; mağaza görsellerinde ve videolarda sabit fiyat yer almaz.

---

## 1. Kanonik Kimlikler

| Rol | Kimlik |
| --- | --- |
| Paket Kimliği (iOS & Android) | `com.faraday.followfinance` |
| RevenueCat Entitlement | `neta_pro` |
| RevenueCat Offering | `default` |
| App Store Abonelik Grubu | `Neta Pro` |

---

## 2. Ürün Tanımları

| Ürün ID | RevenueCat Package Key | Tür | Görünen Ad (`≤ 35`) | Kısa Açıklama (`≤ 55`) | TR PPP Referans Fiyat | Deneme |
| --- | --- | --- | --- | --- | --- | --- |
| `neta_pro_monthly` | `$rc_monthly` | Otomatik yenilenen abonelik (1 ay) | `Neta Pro Aylık` | `Sınırsız kart, PDF ekstre, Sankey ve faiz radarı.` | ₺129,99 / ay (Konsolda tanımla) | Yok |
| `neta_pro_quarterly` | `$rc_three_month` | Otomatik yenilenen abonelik (3 ay) | `Neta Pro 3 Aylık` | `3 aylık abonelik; sınırsız kart, ekstre ve tüm analizler.` | ₺329,99 / 3 ay (Konsolda tanımla) | Yok |
| `neta_pro_semiannual` | `$rc_six_month` | Otomatik yenilenen abonelik (6 ay) | `Neta Pro 6 Aylık` | `6 aylık abonelik; sınırsız kart, ekstre ve tüm analizler.` | ₺549,99 / 6 ay (Konsolda tanımla) | Yok |
| `neta_pro_annual` | `$rc_annual` | Otomatik yenilenen abonelik (1 yıl) | `Neta Pro Yıllık` | `7 gün deneme; sınırsız kart, ekstre ve tüm analizler.` | ₺899,99 / yıl (Konsolda tanımla) | **7 gün ücretsiz deneme** |

---

## 3. Google Play Console Abonelik Faydaları (4 Madde Sınırı)

1. `Sınırsız kart ve aylık PDF/CSV ekstre mutabakatı`
2. `Tam Sankey nakit akışı ve What-If 12 ay şelalesi`
3. `Gizli faiz, KKDF/BSMV ve yıllık kart aidatı radarı`
4. `Kart karnesi, tüm dönem trendleri ve bulut eşitleme`

---

## 4. Paywall ve Apple 3.1.2 Zorunlu Şeffaflık Metinleri

- **Yıllık Deneme CTA:** `7 gün ücretsiz dene`
- **6 Aylık CTA:** `6 Aylık Pro’yu başlat`
- **3 Aylık CTA:** `3 Aylık Pro’yu başlat`
- **Aylık CTA:** `Aylık Pro’yu başlat`
- **Çıkış Bağlantısı (Gecikmesiz):** `Ücretsiz devam et`
- **Geri Yükleme:** `Satın Alımları Geri Yükle`
- **Abonelik Yönetimi:** `Aboneliği Yönet`
- **Otomatik Yenileme Açıklaması (iOS):**
  ```text
  Ödeme, onaylandığında Apple ID hesabından tahsil edilir. Abonelik, mevcut dönemin bitiminden en az 24 saat önce iptal edilmediği sürece otomatik olarak yenilenir. İstediğin zaman App Store hesap ayarlarından yönetebilir veya iptal edebilirsin.
  ```
- **Otomatik Yenileme Açıklaması (Android):**
  ```text
  Ödeme, onaylandığında Google Play hesabından tahsil edilir. Abonelik, mevcut dönemin bitiminden önce iptal edilmediği sürece otomatik olarak yenilenir. İstediğin zaman Google Play → Abonelikler ekranından yönetebilir veya iptal edebilirsin.
  ```
- **Yasal Bağlantılar:**
  - Gizlilik Politikası: `https://my-finance-webapp-fd.web.app/gizlilik-politikasi`
  - Kullanım Koşulları: `https://my-finance-webapp-fd.web.app/kullanim-kosullari`

---

## 5. App Review İnceleme Notu (IAP Eki)

FAZ 5 öncesinde App Store Connect'e eklenecek IAP inceleme ekran görüntüsü: `Neta Pro Paywall` ekranı (canlı sandbox fiyatı, `7 gün ücretsiz dene`, `Ücretsiz devam et`, `Satın Alımları Geri Yükle`, Gizlilik Politikası ve Kullanım Koşulları linkleri görünür biçimde).
