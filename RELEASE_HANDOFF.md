# Neta sürüm teslimi

## Neta 5.1.0 (47) · 31 Aralık 2026 TSİ · 4 Planlı Abonelik, Yasal Güncelleme & Üretim Hazırlığı

- **4 Planlı Neta Pro & Paywall UX:** `$rc_lifetime` (`neta_pro_lifetime`) kaldırıldı; yerine **3 Aylık (`$rc_three_month` / `neta_pro_quarterly` · ₺329,99)** ve **6 Aylık (`$rc_six_month` / `neta_pro_semiannual` · ₺549,99)** eklendi. `PaywallSheet` mobilde 2×2 kompakt ızgarada `Yıllık → 6 Aylık → 3 Aylık → Aylık` sırasıyla dinamik aylık eşdeğer fiyat (`₺75,00/ay`, `₺91,67/ay`, `₺110,00/ay`), dinamik tasarruf yüzdesi (`%42`, `%29`, `%15`) ve iOS/Android'e özel Apple 3.1.2 otomatik yenileme metnini gösterir.
- **Native Mağaza Değerlendirme İstemi:** 2. başarılı (sıfır farkla mutabakatlı) PDF ekstre içe aktarımı sonrası 120 gün bekleme süreli, kurallara tam uyumlu `NetaStoreReview` eklentisi eklendi (Android Google Play In-App Review `2.0.2`, iOS `SKStoreReviewController`).
- **Build 47 Hizalaması & Kalite Kapıları:** `frontend/android/app/build.gradle` (`versionCode 47`, `ndk { debugSymbolLevel = 'SYMBOL_TABLE' }`) ve iOS `App` + `MizanShare` (`CURRENT_PROJECT_VERSION = 47`) hizalandı. `typecheck` (0 hata), `vitest` (**99/99 dosya, 1.009/1.009 test geçti**, 1 emülatör testi atlandı), `build` (`dist` 102 dosya + `dist-web` 114 dosya), `ios:validate` (**PASS**), `functions check` (**33/33 geçti**, Secret Manager `secrets` bağlaması eklendi).
- **Firebase Canlı Dağıtım (Hosting, Firestore Rules, Remote Config):** `/kvkk`, `/gizlilik-politikasi` ve `/kullanim-kosullari` **31 Aralık 2026** sürümüne (Veri Sorumlusu: Furkan Emircan Dursun + RevenueCat bildirimi + 4 abonelik planı) güncellendi; web vitrindeki 404 dönen App Store / Google Play bağlantıları mağaza onayına kadar erken erişim yönlendirmesine (`storeListingsLive: false`) alındı ve canlıya yayınlandı. Remote Config (`billing_enforcement_enabled: false`, `paywall_lifetime_enabled: false`) ve `firestore.rules` canlıda doğrulandı.
- **Android Build 47 İmzalı Paketler (16 KiB & İmza Doğrulandı):**
  - `artifacts/my-finance-5.1.0-build47-android-release.apk` • SHA-256 `6665b21959c4e7069cceb0fa2e3e16d99a01fec211417d74e1a5df5f077c66ba` (`5.654.528` bayt) · `102` web dosyası (`VITE_REVENUECAT_ANDROID_API_KEY` gömülü) · `minSdk 24`, `targetSdk 36` · 16 KiB `zipalign` geçti · sertifika `cd8aa14a4ef80b19f8568640adf41ccc0e7bdf43473381b363f41f942e6e8015`.
  - `artifacts/my-finance-5.1.0-build47-android-release.aab` • SHA-256 `9a89cd426a107c2a1df36d6fcacf59563db35b73f6fe37ce0e6ea35ecfde7178` (`8.942.521` bayt).
  - Crashlytics mapping yüklemesi başarılı.
- **Mağaza, RevenueCat & Bulut Doğrulaması (31 Aralık 2026):**
  - **Firebase Functions (`europe-west1`):** `revenueCatWebhook`, `syncRevenueCatEntitlement`, `deleteUserAccount`, `wipeUserCloudData`, `monthlyStatementReminders` canlıya deploy edildi; Secret Manager (`REVENUECAT_PROJECT_ID`, `REVENUECAT_API_V2_SECRET_KEY`, `REVENUECAT_WEBHOOK_AUTH_SECRET`) bağlandı; RevenueCat **Test Webhook → HTTP 200 OK** doğrulandı.
  - **Firebase App Check (Monitoring):** Android (`Play Integrity`), iOS (`App Attest`, Team `FRQW8BYYZL`) ve Web (`Fraud Defense / reCAPTCHA Enterprise`) üçü de kayıtlı.
  - **Google Play Console:** Yönetilen Yayınlama (**Managed Publishing**) etkinleştirildi; **Build 47 (5.1.0)** Dahili Test'e yayınlandı; **Üretim erişimi başvurusu** gönderildi (`Üretim erişimi başvurunuzu aldık`); `neta_pro_lifetime` silindi; 4 abonelik etkin (`neta_pro_monthly` ₺129,99, `neta_pro_quarterly` ₺329,99, `neta_pro_semiannual` ₺549,99, `neta_pro_annual` ₺899,99 + `trial-7d`); `revenuecat-play-billing@my-finance-webapp-fd.iam.gserviceaccount.com` davet edildi ve `projects/my-finance-webapp-fd/topics/Play-Store-Notifications` RTDN bağlantısı kuruldu.
  - **App Store Connect (`5.0.0` sırası korunarak):** `neta_pro_lifetime` silindi; `neta_pro_quarterly` (`6854372175`, ₺349,99 — Apple'ın ₺329,99'a en yakın TRY kademesi) ve `neta_pro_semiannual` (`6854372645`, ₺599,99 — Apple'ın ₺549,99'a en yakın TRY kademesi) `Neta Pro` grubuna eklendi.
  - **RevenueCat (`0ee17c8f`):** `neta_pro_lifetime` / `$rc_lifetime` kaldırıldı; 8 ürün (4 Android + 4 iOS) `neta_pro` entitlement'ına ve `default` offering'e (`$rc_annual`, `$rc_six_month`, `$rc_three_month`, `$rc_monthly`) bağlandı; Android Service Account JSON ve RTDN Pub/Sub bağlandı.
  - **GitHub Actions Secret:** `MIZAN_FIREBASE_WEB_ENV` sırrı `VITE_REVENUECAT_IOS_API_KEY`, `VITE_REVENUECAT_ANDROID_API_KEY` ve `VITE_FIREBASE_APPCHECK_RECAPTCHA_SITE_KEY` ile güncellendi.

## Neta Android 5.1.0 (46) · 29 Aralık 2026 TSİ · Satın alma testi

- Build 46, `17fd08f` tabanı üzerine Android sürüm kodu artışıyla derlendi. Neta Android RevenueCat public SDK anahtarı Git dışında, yerel üretim derleme ayarına eklendi. APK ve AAB içindeki anahtar, yapılandırılan değerle eşleşiyor. İmzalar önceki yükleme sertifikasıyla doğrulandı. APK, `com.android.vending.BILLING` izni ve RevenueCat Capacitor eklentisini içeriyor.
- Google Play Dahili Test kanalı etkin ve son sürüm 46 (5.1.0). Play Console, Build 46'nın dahili test kullanıcıları tarafından kullanılabildiğini doğruladı. Yayın önizlemesinde yerel hata ayıklama sembolleriyle ilgili bir uyarı vardı. [Build 46 Dahili Test](https://play.google.com/console/u/1/developers/7645506570390696530/app/4972243356468454840/tracks/4700975698314725774/releases/3/details)
- Typecheck, web derlemesi ve Android imzalı APK/AAB üretimi geçti. 1.004 test geçti ve bir emülatör testi atlandı. RevenueCat'in Google Play hizmet hesabı doğrulaması ve fiziksel cihazda satın alma ile geri yükleme testi bekliyor. [APK](artifacts/my-finance-5.1.0-build46-android-release.apk) · [AAB](artifacts/my-finance-5.1.0-build46-android-release.aab)

## Neta 5.1.0 (45) · 29 Aralık 2026 TSİ · Mağaza konsolu güncellemesi

- Sürüm kaynağı `17fd08f` ve `mizan-ios-v5.1.0` etiketi. Google Play, Build 45'i Dahili Test kullanıcıları için etkin gösteriyor. Play, Kapalı Test Alpha Build 45 ile Türkçe mağaza girişindeki ad, kısa açıklama, tam açıklama ve telefon ekran görüntüsü değişikliklerini incelemeye aldı. Üretim başvuru koşulları kontrol panelinde tamamlandı. Başvuru için kapalı testin gerçekleşen geri bildirimleri gerekiyor. [Dahili Test](https://play.google.com/console/u/1/developers/7645506570390696530/app/4972243356468454840/tracks/4700975698314725774/releases/2/details) · [Yayın özeti](https://play.google.com/console/u/1/developers/7645506570390696530/app/4972243356468454840/publishing)
- Google Play'de aylık `monthly` (₺129,99), yıllık `annual` (₺899,99), yıllık yeni müşteri teklifi `trial-7d` ve tek seferlik `lifetime` (₺2.499,99) etkin. Play'in otomatik bölgesel fiyatları uygulandı ve Türkiye fiyatları tek tek doğrulandı. [Abonelikler](https://play.google.com/console/u/1/developers/7645506570390696530/app/4972243356468454840/subscriptions) · [Ömür boyu ürün](https://play.google.com/console/u/1/developers/7645506570390696530/app/4972243356468454840/one-time-products/sku/neta_pro_lifetime)
- Apple'da 5.0.0 hâlâ **Waiting for Review**, TestFlight 5.1.0 (45) **Ready to Submit**. IAP incelemesinde gerçek sandbox paywall ekran görüntüsü, ardından 5.1.0 ve IAP gönderimi bekliyor. [App Store Connect](https://appstoreconnect.apple.com/apps/6838442964/distribution)
- RevenueCat iOS bildirim URL'sini göstermek için yeniden kimlik doğrulaması gerekiyor. RevenueCat Android, Google Play hizmet hesabı JSON'u yüklenmeden RTDN bağlantısını açmıyor. Firebase bağlantı testi, fiziksel cihaz doğrulamaları ve canlı ücretlendirme geçişi bekliyor. [RevenueCat Neta uygulamaları](https://app.revenuecat.com/projects/0ee17c8f/apps)
- SHA-256 değeri sürüm kaydıyla eşleşen Android Build 45 AAB paketindeki JavaScript dosyalarında RevenueCat Android SDK anahtarı bulunamadı. Android satın alma testi, public SDK anahtarı derleme ortamına eklenip yeni sürüm koduyla paket üretildikten sonra yapılmalı. iOS Build 45'in gömülü SDK anahtarı bu oturumda doğrulanmadı.

## Neta 5.1.0 (45) · 28 Aralık 2026 (Go-Live Hazır — Canlı Deploy & Push Onayı Bekliyor)

- **Kaynak ve sürüm hizalama.** `frontend/package.json`, `frontend/package-lock.json`, `frontend/android/app/build.gradle` (`versionCode 45`, `versionName "5.1.0"`), iOS `App` + `MizanShare` hedefleri (`MARKETING_VERSION = 5.1.0`, `CURRENT_PROJECT_VERSION = 45`), [Türkçe sürüm notu](store_release/google-play/tr-TR/changelogs/default.txt) (`405/500` krk) ve [inceleme notu](store_release/REVIEW_AND_TESTFLIGHT.md) (isteğe bağlı Neta Pro StoreKit 2 / RevenueCat beyanı dâhil) hizalandı.
- **Kalite, test ve çift web derlemesi.**
  - `npm --prefix frontend run typecheck`: **0 hata**.
  - `npm --prefix frontend run test`: **97/98 dosya, 1004/1005 test geçti** (1 emülatör testi tasarım gereği atlandı).
  - `npm --prefix frontend run build`: `frontend/dist` (**102 dosya**, Capacitor) + `frontend/dist-web` (**114 dosya**, Firebase Hosting — 10 Türk bankası Programatik SEO rehberi, 17 sitemap URL, `llms.txt`).
  - `npm --prefix functions run check`: **33/33 test geçti** (RevenueCat webhook Bearer/HMAC/idempotency, App Check fail-closed, hesap silme, hatırlatma planı).
  - `node media-studio/scripts/verify-faz4.mjs`: **31/31 test geçti** (ASO karakter limitleri, 0 Mizan izi, 0 `#A78BFA`, 19 RGB görsel, 2 adet `ffprobe` doğrulamalı `yuv420p` 30 fps MP4 video).
  - Dokunulmaz finansal çekirdek (`frontend/src/core/`, `domain/`, `analytics/`, `ingest/`, `sync/`, `firebase/`): FAZ 4–5 süresince **0 değişiklik**.
- **Android (İmzalı APK + AAB, 16 KiB & Lint Geçti — Yükleme Onayı Bekliyor).** JDK 21 ile `cap sync android` (11 Capacitor eklentisi, `@revenuecat/purchases-capacitor@15.5.1` dâhil), `:app:assembleRelease`, `:app:bundleRelease`, `:app:lintVitalRelease` (**0 hata**), `verify-android.ps1` ve **16 KiB `zipalign -c -P 16 -v 4`** (`Verification successful`) geçti. Her iki pakette sertifika parmak izi `cd8aa14a4ef80b19f8568640adf41ccc0e7bdf43473381b363f41f942e6e8015` ile eşleşti, `102` gömülü web dosyası doğrulandı (`minSdk 24`, `targetSdk 36`, `com.android.vending.BILLING` eklendi, yasaklı `AD_ID`/depolama/kamera/kesin alarm izni yok).
  - `artifacts/my-finance-5.1.0-android-release.apk` • SHA-256 `526bbe2e6f6263722a7e8e620b1de16f7c5b39a7f12b0325e771e0a0f23d72f2` (`5.652.301` bayt) · [APK doğrulaması](artifacts/my-finance-5.1.0-android-release.apk.verification.json)
  - `artifacts/my-finance-5.1.0-android-release.aab` • SHA-256 `19eabab537abe24beb73c5199cecea5d3a06c621781458722742cba2e2cc5bc8` (`8.932.195` bayt)
  - Firebase App Distribution (`mizan-release-qa`) dağıtımı ve Google Play Console yüklemesi hesap sahibinin onayını bekliyor.
- **iOS Release Preflight & Apple Review Hazırlığı.**
  - `npm --prefix frontend run ios:validate`: **PASS** (hedef grafiği, gömülü `MizanShare` uzantısı, App Group `group.com.faraday.followfinance`, PDF paylaşım aktivasyonu).
  - `PrivacyInfo.xcprivacy`: `NSPrivacyTracking=false`, `UserDefaults (CA92.1)` + `FileTimestamp (C617.1)`, 13 veri türü (`PurchaseHistory`, `PaymentInfo`, `OtherFinancialInfo`, `CrashData` dâhil) eksiksiz ve mükerrersiz.
  - `Info.plist` & `App.entitlements`: `CFBundleDisplayName=Neta`, `ITSAppUsesNonExemptEncryption=false`, `UIApplicationSceneManifest` + `SceneDelegate` (UIScene yaşam döngüsü hazır), Sign in with Apple (`Default`), App Attest (`production`), tüm reklam/IDFV varsayılanları `false`.
  - **Nisan 2027 iOS 27 SDK (`ITMS-90725`) Hazırlık Notu:** `.github/workflows/mizan-ios-beta.yml` şu an `macos-26` (Node 24, Xcode 26+) üzerinde çalışıyor. UIScene yaşam döngüsü şimdiden tamamlandığından Nisan 2027'den önce yalnızca CI çalıştırıcısının Xcode 27 / iOS 27 SDK görüntüsüne yükseltilmesi gerekecektir.
  - **TestFlight / App Store Connect Etiketleri (Push Onayı Bekliyor):** QA imzasız arşiv `mizan-ios-qa-v5.1.0-build-45` · TestFlight/App Store yükleme `mizan-ios-v5.1.0`.
- **Mağaza ASO, Görseller, 30 sn Videolar ve Lansman Kiti (FAZ 4).**
  - [APP_STORE_TR.md](store_release/APP_STORE_TR.md) (`29/30` ad, `30/30` alt başlık, `99/100` benzersiz anahtar kelime), [NETA_PRO_IAP_TR.md](store_release/NETA_PRO_IAP_TR.md), Google Play `tr-TR` (`29/30`, `76/80`, `3115/4000`, `405/500`).
  - 6 karelik sentetik mağaza görsel seti: iPhone 6.9" (`1320×2868`), iPad 13" (`2064×2752`), Google Play (`1080×1920`) + yenilenmiş `featureGraphic.png` (`1024×500`) — tamamı 24-bit RGB, 0 sabit `₺` abonelik fiyatı. [MEDIA.md](store_release/MEDIA.md)
  - 30 sn `ffprobe` doğrulamalı `yuv420p` videolar: `store_release/app-store/tr-TR/previews/neta-app-preview-iphone-69.mp4` (`886×1920`, SHA-256 `9f4a8822d542b8dddf6edf814f0bdd38f3d3a2ebc34dd294fa2a25b351d48fb6`) ve `store_release/social/neta-promo-reels-9x16.mp4` (`1080×1920`, `tr-TR-AhmetNeural` dış ses + auto-ducking, SHA-256 `e83582bd2cf946072bb1369704cef1f266a4e9fcc7fe8ae006c05bd1f4c7e269`).
  - 12 testçi / 14 gün operasyonu ve reklamsız kurucu hikâyesi kiti: [NETA_LAUNCH_PLAYBOOK.md](docs/NETA_LAUNCH_PLAYBOOK.md).

### 5.1.0 (45) Go-Live ve Manuel Konsol Kontrol Listesi (Onay Sonrası)

1. **Git Push & iOS CI:** Değişiklikleri commit/push et ve `mizan-ios-v5.1.0` etiketini göndererek `.github/workflows/mizan-ios-beta.yml` ile imzalı iOS 5.1.0 (45) yüklemesini başlat.
2. **Firebase Canlı Deploy:** `firebase deploy --only hosting,firestore:rules,storage,functions,remoteconfig` (Cloud Functions secret'ları `REVENUECAT_PROJECT_ID`, `REVENUECAT_API_V2_SECRET_KEY`, `REVENUECAT_WEBHOOK_AUTH_SECRET` tanımlı olmalı).
3. **RevenueCat & IAP Ürünleri:** App Store Connect ve Google Play Console'da `neta_pro_monthly`, `neta_pro_annual` (7 gün ücretsiz deneme), `neta_pro_lifetime` ürünlerini oluştur, RevenueCat `default` offering / `neta_pro` entitlement'ına bağla (`Transfer to new App User ID`), webhook URL'sini `https://europe-west1-my-finance-webapp-fd.cloudfunctions.net/revenueCatWebhook` olarak doğrula. İlk uygulama sürümünde IAP ürünlerini incelemeye ekle (Paywall ekran görüntüsü + OTP'siz demo hesap + `store_release/neta-ornek-ekstre.pdf`).
4. **Fiziksel iOS Doğrulaması:** Gerçek iPhone üzerinde (a) StoreKit 2 Sandbox satın alma, iptal ve **Satın Alımları Geri Yükle** akışını, (b) JSON/CSV yedek dışa/içe aktarım roundtrip'ini ve (c) Dosyalar → Paylaş → Neta uzantısını doğrula.
5. **Google Play Kapalı Test & Play Integrity:** `artifacts/my-finance-5.1.0-android-release.aab` + yeni 6'lı ekran görüntüsü + `featureGraphic.png` + ASO metinlerini Play Console'a yükle. [NETA_LAUNCH_PLAYBOOK.md](docs/NETA_LAUNCH_PLAYBOOK.md) ile `≥ 16` aktif testçiyi 14 kesintisiz gün boyunca tut; Play'den kurulu cihazda Play Integrity token'ı doğrulandıktan sonra Firebase App Check & `MIZAN_ENFORCE_APP_CHECK=true` enforce geçişini aç.

---

## Neta 5.0.0 (43) · 10 Aralık 2026

- **Kaynak ve sürüm hizalama.** Dal `feature/tokyo-4.0`. `frontend/package.json`, `frontend/package-lock.json`, `frontend/android/app/build.gradle` (`versionCode 43`, `versionName "5.0.0"`), iOS `App` + `MizanShare` hedefleri (`MARKETING_VERSION = 5.0.0`, `CURRENT_PROJECT_VERSION = 43`, `npm run ios:validate` geçti) ve [Türkçe sürüm notu](store_release/google-play/tr-TR/changelogs/default.txt) hizalandı.
- **Kalite ve doğrulama kapıları.** `npm run typecheck` (0 hata), `npm test` (91/92 dosya, 978/979 test geçti; 1 emülatör testi tasarım gereği atlandı), `npm run build` (0 hata). Canlı Chromium CDP denetiminde Slow 4G soğuk yükleme CLS `0.000` (1440×900, 1024×768, 390×844 + 4× CPU), 0 adet `<44×44px` hedef, 0 kapısız `:hover` kuralı, 0 gizlilik maskesi sızıntısı ve 0 dokunulmaz çekirdek (`core/`, `domain/`, `analytics/`, `ingest/`, `sync/`, `firebase/`) değişikliği doğrulandı.
- **Web (Firebase Hosting — Yayında).** 94 üretim dosyası `https://my-finance-webapp-fd.web.app` adresine yayımlandı; `/`, `/neta`, `/gizlilik-politikasi`, `/kvkk`, `/kullanim-kosullari`, `/destek`, `/hesap-silme` tamamı `HTTP 200` döndü.
- **Android (İmzalı APK + AAB & Firebase App Distribution QA).** JDK 21 ile `assembleRelease`, `bundleRelease`, `lintVitalRelease` ve `uploadCrashlyticsMappingFileRelease` geçti. Her iki pakette sertifika parmak izi `cd8aa14a4ef80b19f8568640adf41ccc0e7bdf43473381b363f41f942e6e8015` ile eşleşti, 94 web dosyası doğrulandı (`minSdk 24`, `targetSdk 36`).
  - `artifacts/my-finance-5.0.0-android-release.apk` • SHA-256 `45e12d34e251636b4dcea5af563307190995412d711446d498944f80b9fff411` (4.642.633 bayt)
  - `artifacts/my-finance-5.0.0-android-release.aab` • SHA-256 `e8d2f8dd8592a49167a080e277658f4b8ba04576c403f4e541a7eb38c049e7a6`
  - **Firebase App Distribution (`mizan-release-qa`):** APK Türkçe sürüm notuyla dağıtıldı. [Firebase Android 43](https://console.firebase.google.com/project/my-finance-webapp-fd/appdistribution/app/android:com.faraday.followfinance/releases/2hk3ghi2vrrc8)
  - **Google Play Console:** `artifacts/my-finance-5.0.0-android-release.aab` dosyası [Play Yayın Panosu](https://play.google.com/console/u/1/developers/7645506570390696530/app/4972243356468454840/releases/overview) üzerinden yüklenmeye hazır (yerel Play Publisher OAuth anahtarı bulunmadığından konsol yüklemesi hesap sahibi tarafından tamamlanır).
- **iOS (GitHub Actions macOS → TestFlight / App Store Connect).** `mizan-ios-v5.0.0` etiketi ile `.github/workflows/mizan-ios-beta.yml` tetiklendi. Apple işlemi tamamlandıktan sonra build `43` [Mizan Dahili Test](https://appstoreconnect.apple.com/teams/ee7af116-2ddf-4aa6-b87d-782e59792a27/apps/6838442964/testflight/groups/bee7a52f-141a-4a18-ace0-f276a08d23a4) ve App Store Connect `5.0.0` sürüm taslağına bağlanabilir.

## Neta 4.0.0 (42) · Aralık 2026

Üretim derlemesinin kaynak revizyonu `87342e4f920ab24602ac0b9d798d07b3cd0ebaf4`, dalı `feature/tokyo-4.0`. Android ve iOS ana uygulamanın kimliği `com.faraday.followfinance`, iOS paylaşım uzantısının kimliği `com.faraday.followfinance.share`. Android yükleme anahtarı yerel makinede kullanıldı. Mevcut sertifikanın SHA-256 parmak izi `cd8aa14a4ef80b19f8568640adf41ccc0e7bdf43473381b363f41f942e6e8015` ile eşleşti.

### Google Play

- **Paket ve kapalı test.** Yerelde imzalanan 4.0.0 (42) AAB, dört telefon ekran görüntüsü ve veri güvenliği beyanı için Play incelemesi tamamlandı. Alpha kanalı 42’yi 7 Aralık 2026 saat 00.30’da Türkiye’de yetkili test kullanıcılarına açtı. [Yayın panosu](https://play.google.com/console/u/1/developers/7645506570390696530/app/4972243356468454840/publishing) · [Alpha kanalı](https://play.google.com/console/u/1/developers/7645506570390696530/app/4972243356468454840/tracks/4700611529950448874?tab=releases)
- **Üretim.** Play kişisel hesap için en az 12 testçinin 14 gün kesintisiz kayıtlı kalmasını ve ardından üretim erişimi başvurusunu istiyor. Alpha’da mevcut `arkadaşlar` listesi seçili, listede 22 yetkili kişi var. Play kontrol paneli 7 Aralık’ta 0 kayıtlı testçi gösterdi ve Üretime başvur düğmesi kapalıydı. Yetkili testçilerin katılım bağlantısını kendi Google hesaplarıyla açıp teste kaydolmaları gerekiyor. [Katılım bağlantısı](https://play.google.com/apps/testing/com.faraday.followfinance) · [Resmî mağaza kaydı](https://play.google.com/store/apps/details?id=com.faraday.followfinance) · [Google kapalı test gereksinimleri](https://support.google.com/googleplay/android-developer/answer/14151465)
- **Dosyalar.** `artifacts/my-finance-4.0.0-android-release.aab` SHA-256 `68379e6dd89017cf1b8560096c43dea74dd28104b98f3bf49e74fb5a15b175e7`. `artifacts/my-finance-4.0.0-android-release.apk` SHA-256 `a07c4b6757fb2d9a1275a49ce694e5f452abcc16e3f144b70f72565007e16199`. `minSdk 24`, `targetSdk 36`. APK 16 KiB hizalama denetimini geçti, 97 gömülü web dosyası derlemeyle eşleşti. Play önizlemesi cihaz desteğinde azalma göstermedi. [APK doğrulaması](artifacts/my-finance-4.0.0-android-release.apk.verification.json)
- **Play Integrity.** Kullanıcının onayıyla `my-finance-webapp-fd` projesi bağlandı ve Play Integrity API etkinleştirildi. Firebase App Check izleme modunda. Play üzerinden yüklenmiş cihazda doğrulama bekliyor.
- **Veri güvenliği.** İsteğe bağlı Crashlytics günlükleri ve hesabı silmeden bulut kayıtlarını kaldırma bağlantısı panelde kaydedildi ve önizlemede doğrulandı. Bu beyanın paketle birlikte değerlendirilmesi için 42 incelemesi ekran görüntüleriyle bir kez yeniden başlatıldı. Yayın özeti üç değişikliği aynı kuyruğa aldı. Mevcut IARC beyanı Avrupa’da PEGI 3, IARC Generic bölgelerinde 3+ gösteriyor. [Veri silme adımları](https://my-finance-webapp-fd.web.app/hesap-silme#bulut-verileri)

### App Store ve TestFlight

- **İmzalı 4.0.0 (42).** GitHub Actions imzaladı, Apple paketi işledi. Build, mevcut bir katılımcılı dahili TestFlight grubuna eklendi ve `Testing` durumu doğrulandı. Gerçek iPhone ve iPad ekran görüntüsü işi aynı `frontend` ağacında çalıştı ve imzasız cihaz arşivini doğruladı. [İmzalı derleme ve TestFlight yüklemesi](https://github.com/FurkanEmircanDursun/my-finance/actions/runs/47699934632) · [Dahili TestFlight grubu](https://appstoreconnect.apple.com/teams/ee7af116-2ddf-4aa6-b87d-782e59792a27/apps/6838442964/testflight/groups/bee7a52f-141a-4a18-ace0-f276a08d23a4) · [Başarılı mağaza çekimi](https://github.com/FurkanEmircanDursun/my-finance/actions/runs/47701321696)
- **Dış test.** 41, mevcut dış test grubunda `Waiting for Review` durumunda. TestFlight ikinci build’in Beta App Review’a gönderilmesine 41’in incelemesi bitene kadar izin vermedi. Genel katılım bağlantısı, grubun ilk onaylı build’inden sonra çalışacak. [Dış test grubu](https://appstoreconnect.apple.com/teams/ee7af116-2ddf-4aa6-b87d-782e59792a27/apps/6838442964/testflight/groups/b4d789a1-92ae-4491-9977-84d387ed9aaf) · [41 imzalama işi](https://github.com/FurkanEmircanDursun/my-finance/actions/runs/47696052108)
- **Üretim.** 4.0.0 (42), 7 Aralık 2026’da App Review’a gönderildi. Apple `1 Item Submitted` ve `Waiting for Review` gösterdi. Türkçe listeleme, iki yeni cihaz görseli, inceleme erişimi ve sentetik PDF örneği başvuruda. Gizlilik etiketine Crash Data eklendi, mevcut 4+ derecelendirmesi doğrulandı ve içerik hakları beyanı hesap sahibinin onayıyla kaydedildi. Türkiye’de otomatik yayın Apple onayına bağlı. [App Review başvurusu](https://appstoreconnect.apple.com/apps/6838442964/distribution/reviewsubmissions/details/09554845-8153-49ac-bf90-11baa4e69915) · [İçerik hakları beyanı](https://appstoreconnect.apple.com/apps/6838442964/distribution/info) · [Resmî mağaza kaydı](https://apps.apple.com/tr/app/id6838442964)
- **SDK bildirimi.** Apple, başarılı 42 yüklemesinin ardından `ITMS-90725` uyarısıyla derlemenin iOS 26.5 SDK kullandığını bildirdi. Başvuru inceleme kuyruğunda. Nisan 2027’den itibaren yeni yüklemeler iOS ve iPadOS 27 SDK veya üzeriyle derlenmeli. [Apple’ın yükleme gereksinimleri](https://developer.apple.com/app-store/submitting/)

### Uygulama ve yükseltme testleri

- 973 frontend testi ve 9 Android Java testi geçti. Firestore senkronizasyon taşıma testi ayrı emülatörde geçti. Firestore ve Storage için 29 kural testi, Functions için 20 test geçti.
- Android’de 3.2.1 (38) → 41 → 42 uygulama kaldırılmadan yüklendi. Oturum, yerel sentetik kayıtlar ve eski yedek korundu. Temiz kurulum ve çevrimdışı örnek bütçe açıldı. Sentetik PDF’deki iki işlem toplam ₺300 olarak içe aktarıldı. Üretim Firestore üzerinden web ve Android arasında her iki yönde sentetik hareket senkronizasyonu gözlendi.
- 42’de Android’in dosya seçicisiyle JSON ve CSV gerçekte Downloads’a yazıldı. İptalde dosya ve başarı bildirimi oluşmadı. JSON altı işlem ile bir ekstre içerdi ve aynı dosyayı geri yükleme yinelenen kayıt üretmedi. Fiziksel iOS cihazında aynı yedek akışı doğrulanmadı. [Android test kanıtı](output/neta-android-qa/signed-42-backup-roundtrip.png)
- Yeni otomatik USD/EUR döviz kurları, ECB’nin aynı tarihli referans verisiyle hesaplanıyor ve kaynak uygulamada belirtiliyor. Altın ve gümüş değerini kullanıcı giriyor. Tarihî kullanıcı kayıtları korunuyor. [İçerik hakları ve veri kaynakları](docs/MIZAN_CONTENT_RIGHTS.md)

### Mağaza görselleri ve canlı site

- Google Play telefon seti imzalı 42’nin sentetik örnek bütçesinden çekilmiş dört adet 1080 × 1920 PNG içeriyor. İkon ve 1024 × 500 özellik grafiği hazır. Özellik grafiğinin üretim kaynağı Play’in varlık beyanında etiketlendi. Apple 1320 × 2868 iPhone ve 2064 × 2752 iPad görüntülerini kabul etti. Her iki mağazada görseller yalnızca örnek bütçeyi gösteriyor. [Görseller ve kaynak bilgisi](store_release/MEDIA.md)
- Firebase Hosting’e 42’nin web derlemesi yayımlandı. `/neta`, beş yasal sayfa ve sitemap canlıda HTTP 200 döndü. Canlı tanıtım sayfası mobil ve masaüstü Chromium ve WebKit’te kontrol edildi. [Tanıtım sitesi](https://my-finance-webapp-fd.web.app/neta) · [Gizlilik politikası](https://my-finance-webapp-fd.web.app/gizlilik-politikasi) · [Destek](https://my-finance-webapp-fd.web.app/destek)

### Zorunlu güncelleme

- Firebase Remote Config üretim şablonu v5’te iOS ve Android eşikleri bağımsız. İki platformun etkinleştirme anahtarları `false`, eşikleri `0`. Politika 41 ve üzerindeki istemcilerde çalışıyor. Altındakiler bu kontrolü içermiyor.
- Sayısal karşılaştırma, düşük/eşit/güncel build, geçersiz ayar, çevrimdışı varsayılan, son geçerli değer, tekrar deneme, mağaza hedefi ve uzaktan kapatma sınandı. Hedef sürüm ilgili mağaza bölgelerinde indirilebilir olduğunda dağıtım kapsamı doğrulanarak eşik açılabilir. [Uygulama ve kanıt](docs/FIREBASE_UPDATE_POLICY.md)

## 3.2.2 (39) • 6 Aralık 2026 (Hazırlık Taslağı — Push/Yükleme Onayı Bekliyor)

- **Kaynak ve sürüm hizalama.** Dal `feature/tokyo-4.0`. `frontend/package.json`, `frontend/package-lock.json`, `frontend/android/app/build.gradle` (`versionCode 39`, `versionName "3.2.2"`), iOS `App` + `MizanShare` hedefleri (`MARKETING_VERSION = 3.2.2`, `CURRENT_PROJECT_VERSION = 39`) ve [Türkçe sürüm notu](store_release/google-play/tr-TR/changelogs/default.txt) hizalandı.
- **Kalite ve uyumluluk kapıları.** `npm run typecheck`, `npm run ios:validate`, `npm run build`, `npm run test` (80 dosya, 918/918 geçti; 1 emülatör testi atlandı) geçti. Beş canlı yasal URL (`/gizlilik-politikasi`, `/kvkk`, `/kullanim-kosullari`, `/destek`, `/hesap-silme`) HTTP 200 döndü.
- **Red riski denetimi ve düzeltme.** `frontend/ios/App/App/Native/PrivacyInfo.xcprivacy` içindeki `NSPrivacyCollectedDataTypeCoarseLocation` sözlüğünde mükerrer `<key>NSPrivacyCollectedDataTypeTracking</key><false/>` anahtarı temizlendi ve plist doğrulaması + `ios:validate` yeniden geçirildi. UIScene yaşam döngüsü (`SceneDelegate.swift` + `UIApplicationSceneManifest`), Sign in with Apple, uygulama içi hesap silme, `ITSAppUsesNonExemptEncryption=false`, Android `targetSdk 36` ve `AD_ID` kaldırma kontrolleri temiz. (`greenlight` CLI bu makinede kurulu olmadığı için statik kurallar doğrudan tarandı; çalışma zamanı akış doğrulaması/Revyl koşulmadı.)
- **Android imzalı paketler (hazır, yükleme bekliyor).** JDK 21 ile `assembleRelease`, `bundleRelease` ve `uploadCrashlyticsMappingFileRelease` başarılı. Her iki pakette sertifika parmak izi önceki sürümle birebir eşleşti (`cd8aa14a4ef80b19f8568640adf41ccc0e7bdf43473381b363f41f942e6e8015`), 88 web dosyası derleme çıktısıyla doğrulandı, `minSdk 24` / `targetSdk 36`. [APK doğrulaması](artifacts/my-finance-3.2.2-android-release.apk.verification.json)
  - `artifacts/my-finance-3.2.2-android-release.apk` • SHA-256 `c5c0ffa17e2442705b5c166e277c115b448a5a17259849ea3a5ef8c842fd5883` (4.471.647 bayt)
  - `artifacts/my-finance-3.2.2-android-release.aab` • SHA-256 `98010062f6b8034627bca4a740d46115253ba49f62f8b9d2bb46ca7ff0926cb4`
- **iOS CI akışı (push/tag onayı bekliyor).** `.github/workflows/mizan-ios-beta.yml` (`macos-26`, Xcode 26+, Node 24) `3.2.2 (39)` ile uyumlu.
  - QA imzasız arşiv doğrulaması etiketi: `mizan-ios-qa-v3.2.2-build-39`
  - TestFlight / App Store Connect yükleme etiketi: `mizan-ios-v3.2.2` (`MIZAN_TESTFLIGHT_UPLOAD=true` depo değişkeni ile)
  - Not: `mizan-ios-firebase-v3.2.2-build-39` etiketi başka bir dalda mevcut olduğundan Firebase Ad Hoc IPA istenirse `mizan-ios-firebase-v3.2.2-build-39-retry-1` kullanılmalı.
- **Mağaza konsollarında kalan/engelleyici kalemler.**
  - **App Store Connect:** **Content Rights Information** (3.2.1'deki Add for Review engelleyicisi — üçüncü taraf piyasa verisi sağlayıcıları için hesap sahibi beyanı, bkz. [MIZAN_CONTENT_RIGHTS.md](docs/MIZAN_CONTENT_RIGHTS.md)); build 39 işlendikten sonra `Mizan Dahili Test` ve App Store Connect `3.2.2` taslağına bağlama, **Export Compliance** (`ITSAppUsesNonExemptEncryption=false`), [inceleme notu](store_release/REVIEW_AND_TESTFLIGHT.md) ve `store_release/mizan-ornek-ekstre.pdf` eki + OTP'siz demo hesap doğrulaması.
  - **Google Play Console:** `artifacts/my-finance-3.2.2-android-release.aab` yüklemesi; **Finansal özellikler beyanı** (`Support services -> Other`, metin [store_release/README.md](store_release/README.md)), **Data Safety** ([store_release/PRIVACY_FORMS.md](store_release/PRIVACY_FORMS.md)), **App Access** ([store_release/REVIEW_AND_TESTFLIGHT.md](store_release/REVIEW_AND_TESTFLIGHT.md)), **Closed Testing → Production** (kişisel hesap için en az 12 kayıtlı testçi / 14 kesintisiz gün şartı).

## 3.2.1 (38) • 29 Kasım 2026

- **Kaynak.** Arayüz ve paket sürümü `49e9bd2`. macOS arşiv imzası düzeltmesi `1022c06`. Android paket kimliği `com.faraday.followfinance`. APK sertifikası 3.2.0 ile eşleşti.
- **Firebase Hosting.** Ana sayfa üretim derlemesiyle eşleşti ve beş yasal adres HTTP 200 döndü. [Canlı Mizan](https://my-finance-webapp-fd.web.app/)
- **Firebase App Distribution Android.** İmzalı 38 numaralı APK, Türkçe sürüm notuyla **Mizan Release QA** grubuna dağıtıldı. [Firebase Android 38](https://console.firebase.google.com/project/my-finance-webapp-fd/appdistribution/app/android:com.faraday.followfinance/releases/30nkk215ass30)
- **Google Play.** 3.2.1 (38) **Kapalı Test Alpha** için gönderildi. Sürüm incelemeye girdi. Daha sonra 22 kişilik **arkadaşlar** listesi seçildi ve testçi ayarı yeni sürümle birlikte yeniden incelemeye gönderildi ve Yayın özeti **İncelenmekte olan değişiklikler** gösterdi. Üretim başvurusu, en az 12 testçinin 14 gün kesintisiz kayıtlı kalmasına bağlı. Konsol başlangıçta 0 kayıt gösterdi. [Play yayın özeti](https://play.google.com/console/u/1/developers/7645506570390696530/app/4972243356468454840/publishing)
- **iOS.** GitHub Actions macOS üzerinde simülatör derlemesi, paylaşım testi ve dağıtım imzası tamamlandı. Firebase Ad Hoc IPA, **Mizan Release QA** grubuna dağıtıldı. Apple build 38’i işledi. Build 38 **Mizan Dahili Test** grubuna eklendi, App Store Connect 3.2.1 taslağına bağlandı ve inceleme notu güncellendi. Add for Review işlemi **Content Rights Information** eksikliği nedeniyle reddedildi. [TestFlight işi](https://github.com/FurkanEmircanDursun/my-finance/actions/runs/46303107328) · [Firebase iOS 38](https://console.firebase.google.com/project/my-finance-webapp-fd/appdistribution/app/ios:com.faraday.followfinance/releases/7ujoc6rblhb0o)


## 3.2.0 (37) • 29 Kasım 2026

Android ve iOS ana uygulaması ile iOS paylaşım uzantısı **3.2.0 (37)** sürümünde. Derleme kaynağı `974ee7c2397e2f71cd532f915d157a17c6eb795d`. Test kanalları için [Türkçe sürüm notu](store_release/google-play/tr-TR/changelogs/default.txt) hazır.

### Mobil arayüz

- [Onaylanan kapsam](MOBILE_REFACTOR_SPEC.md) ve [tasarım sistemi](DESIGN.md), Kokpit, yüzeyler, tipografi, güvenli alanlar ve hareket kurallarını tanımlar.
- Kokpit, seçili dönem için **Net Harcama** ve **Gelirden Kalan** değerlerini sunar. Gelir kaydı yoksa gelir formunu açar. Altı kısayol **İşlemler**, **Kartlar**, **Plan & Bütçe**, **Analiz**, **Varlıklar** ve **Ekstre Yükle**.
- Beş ana sekmenin gezinme çubuğu sabit uygulama kabuğunda kalır. Alt ekranlar geçmişe kaydedilir ve çubuğun üzerini örter. Aktif ekran değiştiğinde içerik kaydırması, arama, filtreler ve açan öğenin odağı geri yüklenir.
- İşlem ve gelir ekleme, ekstre yükleme ve PDF önizleme, dönem seçimi, filtreli işlemler, gelir ve sabit giderler, bütçe, ödüller, bulgular, harcama kaynakları, örnek kayıt ve içgörü, arşiv, hesap, kart, varlık ve geçmiş değer formları mobilde tam ekran açılır. Kısa kritik onaylar ortalanmış diyalog kullanır. Ay Analizi günlük harcamaları, dağılımı, dengeyi, içgörüleri, hareketleri ve keşfi içerir.

### Doğrulama

Eski WebKit desteği için kabuk, dinamik viewport birimi yoksa ölçülen alanı veya 100vh değerini kullanır. Yerel WebKit simülasyonu build 36’da 0 px olan içerik alanını 719 px olarak ölçtü. 780 px görünür alanda içerik 655 px, geri dönüş kaydırması 190 px olarak korundu. Bu ölçüm modern WebKit’te özellikleri devre dışı bırakan bir simülasyondur. [iOS 15 kabuk simülasyonu](output/playwright/mizan-mobile-refactor/ios15-shell-smoke.json) · [WebKit viewport desteği](https://webkit.org/blog/12445/new-webkit-features-in-safari-15-4/)

| Playwright görünümü | Sonuç |
| --- | --- |
| 360 × 800 | Yatay taşma 0 px. Gelirli ve gelirsiz Kokpit kaydırmadan sığdı. |
| 390 × 844 | Yatay taşma 0 px. Kokpit kaydırmadan sığdı. Çubuk DOM kimliği ve konumu sabit. |
| 430 × 932 | Yatay taşma 0 px. Açık ve koyu temada altı kısayol görünür. |
| 1440 × 900 | Masaüstü rayı, özet düzeni ve 95 satırlı ekstre erişimi doğrulandı. |

TypeScript, Vite üretim derlemesi ve Firestore emülatörüyle birlikte 917 test geçti. Chromium, ekstre dönüşünde kart kaydırmasını **290 px**, filtreli işlem listesini **96 px** olarak geri yükledi. WebKit mobilde kart kaydırması **377 px**, öğe odağı ve tarayıcı geri/ileri davranışı korundu. PDF önizleme, yakınlaştırma, kuyruk, dönem seçimi, kart seçicisi, arşiv, gelir formu, metin seçimi ve kısa onay diyaloğu doğrulandı. Hassas üretim verisi yerine yerel Firebase emülatörleri ve sentetik hesaplar kullanıldı.

[18 Chromium kontrolü ve kaynak commit’i](output/playwright/mizan-mobile-refactor/final-build-37/summary.json) · [Gelirli mobil](output/playwright/mizan-mobile-refactor/final-build-37/mobile-populated.json) · [Gelirsiz mobil](output/playwright/mizan-mobile-refactor/final-build-37/mobile-no-income.json) · [Masaüstü](output/playwright/mizan-mobile-refactor/final-build-37/desktop-populated.json) · [WebKit](output/playwright/mizan-mobile-refactor/webkit-history-result.json) · [Tam ekran akışlar](output/playwright/mizan-mobile-refactor/extra-flows.json)

### Dağıtım

**Android.** İmzalı APK ve AAB **3.2.0 (37)**, paket kimliği `com.faraday.followfinance`. İki pakette önceki sürümün sertifikası ve üretim derlemesiyle eşleşen 79 web dosyası doğrulandı. Gradle mevcut Crashlytics eşleme yükleme görevini çalıştırdı. [APK imza ve paket doğrulaması](artifacts/my-finance-3.2.0-android-release.apk.verification.json)

- `C:\antigravity-project\my-finance\artifacts\my-finance-3.2.0-android-release.apk` • SHA-256 `23758bc86e9799147009948c07956bc68984e55877661d772e3530c7b598a9d0`
- `C:\antigravity-project\my-finance\artifacts\my-finance-3.2.0-android-release.aab` • SHA-256 `5130a036527470cf4c51a50772eb4cf5eea3dc6d1990b85325ab208537e7838e`

Firebase, APK’yi Türkçe sürüm notlarıyla **Mizan Release QA** grubuna dağıttı. Google Play için imzalı AAB hazır. Son konsol kontrolünde Dahili Test build 32, Kapalı Test Alpha build 35 olarak görünüyordu. [Firebase Android 37](https://console.firebase.google.com/project/my-finance-webapp-fd/appdistribution/app/android:com.faraday.followfinance/releases/6s9q0k72pt8ag) · [Google Play paket listesi](https://play.google.com/console/u/1/developers/7645506570390696530/app/4972243356468454840/releases/overview)

**iOS Ad Hoc.** GitHub Actions, ana uygulamayı ve paylaşım uzantısını **3.2.0 (37)** olarak arşivledi. Her iki imza ve Ad Hoc profil doğrulandı. Şifreli iş çıktısından elde edilen IPA, Türkçe sürüm notlarıyla **Mizan Release QA** grubuna dağıtıldı. [Ad Hoc işi](https://github.com/FurkanEmircanDursun/my-finance/actions/runs/46196824700) · [Firebase iOS 37](https://console.firebase.google.com/project/my-finance-webapp-fd/appdistribution/app/ios:com.faraday.followfinance/releases/5ufrpr0t5tcmo)

- `C:\antigravity-project\my-finance\artifacts\mizan-3.2.0-ios-build37-adhoc.ipa` • SHA-256 `63416b089cea8087fdcaea7dd82ff1f928f41e2c0b32b965f7af7f9ca67e7e50`

**TestFlight.** Apple, **3.2.0 (37)** imzalı yüklemesini 29 Kasım 01.42’de (TSİ) kabul etti. Xcode yükleme kaydındaki son Apple durumu **Processing**. Dahili gruptaki erişim doğrulaması bekliyor. [TestFlight işi](https://github.com/FurkanEmircanDursun/my-finance/actions/runs/46196824818)

**GitHub Actions ve Xcode Cloud.** Her iki iOS işi standart `macos-26` çalıştırıcıda başarıyla tamamlandı. Simülatör derlemesi ve iOS paylaşım testleri geçti. Bu çalışmalar kotaya takılmadı. Hesap geneli kota dökümü mevcut kimlikle görülemedi. Xcode Cloud yedeği için bir Mac’te `frontend/ios/App/App.xcodeproj` dosyasını açıp `App` şeması üzerinden ilk bağlantıyı kur ve GitHub erişimini onayla. Hazır `frontend/ios/App/ci_scripts/ci_post_clone.sh` betiği Node 24, paket kurulumu, test, web derlemesi ve Capacitor eşitlemesini yürütür. Ortam ayarları dağıtım belgesinde. [Standart çalıştırıcılar](https://docs.github.com/en/actions/how-tos/write-workflows/choose-where-workflows-run/choose-the-runner-for-a-job) · [Xcode Cloud ayarları](store_release/DISTRIBUTION.md#xcode-cloud-ve-testflight)

Fiziksel cihaz kurulumu, testçi hesabıyla ilk açılış ve canlı senkronizasyon doğrulaması bekliyor. iOS imzalama işlemindeki geçici yerel dosyalar Windows kullanıcı hesabına kısıtlı dizinde duruyor. Komut denetimi temizlik işlemini engelledi.

### Mağaza konsollarında kalan adımlar

Tarayıcı denetimi Opera’daki etkin sayfanın adresini doğrulayamadığında sona erdi. Google CLI kimliği Android Publisher OAuth kapsamına sahip değil. Depoda Play yayınına yetkili bir Actions kimliği de bulunamadı. App Store Connect yüklemesinde kullanılan Developer rolüyle yapılan işlem imzalı paketin gönderimiydi. Dahili gruba elle ekleme için Account Holder, Admin veya App Manager yetkisi gerekiyor. [Google Play Developer API erişimi](https://developers.google.com/android-publisher/getting_started) · [Apple grup yönetimi](https://developer.apple.com/help/app-store-connect/test-a-beta-version/add-testers-to-builds/)

1. **Google Play Dahili Test.** [Mizan yayın konsolunu](https://play.google.com/console/u/1/developers/7645506570390696530/app/4972243356468454840/releases/overview) aç. **Test edin ve yayınlayın → Test etme → Dahili test → Yeni sürüm oluştur** yolunu izleyip `C:\antigravity-project\my-finance\artifacts\my-finance-3.2.0-android-release.aab` dosyasını yükle. **3.2.0 (37)** ve **Dahili test** alanlarını doğrula. [Türkçe notu](store_release/google-play/tr-TR/changelogs/default.txt) ekle, kaydet, önizle ve dahili testi başlat. Paket zaten kütüphanede görünürse **Kitaplıktan ekle** ile build 37’yi seç. [Google Play dahili test akışı](https://support.google.com/googleplay/android-developer/answer/9859348)
2. **TestFlight Dahili Test.** [Mizan Dahili Test iç grubunun Builds sayfasını](https://appstoreconnect.apple.com/teams/ee7af116-2ddf-4aa6-b87d-782e59792a27/apps/6838442964/testflight/groups/bee7a52f-141a-4a18-ace0-f276a08d23a4) aç. Apple işleme tamamlandıktan sonra build 37 grupta görünmüyorsa **Builds + → 3.2.0 (37) → Next → Add** seç. **What to Test** alanına sürüm notunu gir. **Testing** durumunu doğrula. [Apple grup yönetimi](https://developer.apple.com/help/app-store-connect/test-a-beta-version/add-internal-testers/)

### Build 36 kayıtları

Eski WebKit uyumluluğu için build 37 hazırlandı. Build 36’nın imzalı Android dosyaları [build-36 klasöründe](artifacts/build-36) saklanıyor. Android build 36 QA grubuna dağıtıldı. iOS build 36 TestFlight’a yüklendi ve Ad Hoc IPA olarak yerelde üretildi. [Android Firebase 36](https://console.firebase.google.com/project/my-finance-webapp-fd/appdistribution/app/android:com.faraday.followfinance/releases/258irts9r0q98) · [TestFlight 36 işi](https://github.com/FurkanEmircanDursun/my-finance/actions/runs/46195257161) · [iOS build 36 IPA](artifacts/mizan-3.2.0-ios-build36-adhoc.ipa)

## 3.1.0 (35) • 28 Kasım 2026

28 Kasım 2026 · Android ve iOS yerel build numarası 35

[Canlı Mizan](https://my-finance-webapp-fd.web.app/) · [Mağaza giriş paketi](store_release/README.md)

### 1. Tamamlanan Değişiklikler

- İlk açılışta ekstre, kategori takibi, bütçe ve varlıklar ile gizlilik dört etkileşimli adımda anlatılıyor. İlerleme göstergesi, **Atla** ve Ayarlar’dan tekrar izleme var.
- Sürüm giriş kapısı açık oturumu güvenli biçimde kapatıyor ve hesabın yeniden doğrulanmasını istiyor. Eşitlenmemiş yerel kayıtları koruyor. Eski anonim hesaplara aynı UID üzerinden e-posta bağlanabiliyor.
- Üretim Firestore’u mevcut belge bazlı şema ile çalışıyor. Alternatif paket şeması yalnızca ayrı yerel önizleme yapılandırmasında. Mevcut finansal kaynak satırlarının otomatik temizliği kaldırıldı. Aynı sentetik hesapta güncelleme öncesindeki kayıt yeniden girişten sonra erişilebildi.
- Dokunma alanları, tipografi, mobil yerleşim, klavye odağı, boş/yükleniyor durumları ve modal geçişleri iyileştirildi. Sistem hareket azaltma tercihi ve yerel haptik desteği eklendi.
- Chromium’da 360, 768, 1440 ve 1920 px’de 37 genel yerleşim kontrolü geçti. 360, 768 ve 1440 px’de 12 dolu ekran kontrolü kart detayı, 95 satırlı ekstre, işlem listesi ve takvimi kapsadı. Ekstre son satıra kaydırılabildi. WebKit 360 px’de dokunmatik tanıtım ve azaltılmış hareket geçti. [Genel tarayıcı kanıtı](output/playwright/mizan-3.1/results.json) · [Dolu ekran kontrolleri](output/playwright/mizan-3.1/details-and-frames.json) · [WebKit ve anonim hesap](output/playwright/mizan-3.1/legacy-and-webkit.json)
- İkinci turda 360, 390, 768 ve 1440 px’de ana sayfa, PDF önizleme ve dosya kuyruğu kontrolleri en az 44 × 44 px ölçüldü. 360 px’de takvim günleri 44 × 54 px. PDF sayfa değiştirme, yakınlaştırma ve dosya kaldırma çalıştı. Dar güvenli alan benzetiminde kaydırma takvimle sınırlı kaldı. Alt **Vazgeç** ve başarılı kaydetme eylemleri pencereyi doğrudan kapatır. [Dokunma alanı ölçümleri](output/playwright/mizan-3.1/touch-targets.json)
- Tekrarlı Windows Chromium ölçümlerinde sekme geçişlerinin p95 kare aralığı 7,0–7,1 ms, modal kapanışının 7,0–13,8 ms oldu. Modal açılışında p95 7,1 ms ve her tekrarda 41,6–69,4 ms aralığında bir tepe görüldü. Fiziksel cihazda sürekli 60 fps, titreşim ve çentik davranışı ölçülmedi. [Kare örnekleri](output/playwright/mizan-3.1/warmed-frames.json)

### 2. Hukuki ve KVKK Düzeltmeleri

- Gizlilik, KVKK aydınlatma ve kullanım koşullarına giriş, ilk kullanım ve Ayarlar’dan erişilebiliyor. Koşul kabulü ve aydınlatma bildirimi, hesap UID’si altında **2026-11-28** metin sürümü ve Firestore sunucu zamanıyla kaydediliyor. İsteğe bağlı ölçüm ve tanılama ayrı tercihler.
- Banka logoları tipografik banka rozetleriyle değiştirildi. Analiz, varlık ve gelecek ekranları yatırım ve hukuki/mali tavsiye feragatini gösteriyor. Piyasa verisi hakları ve atıflar [içerik hakları notunda](docs/MIZAN_CONTENT_RIGHTS.md).
- Ekstreler cihazda işleniyor. Yeni tanılama yolu isteğe bağlı teknik özet gönderiyor. Storage üretim kuralı yeni ham PDF, CSV ve metin yüklemelerini kapattı. Mevcut nesneler için sahibi tarafından silme yolu korundu. Çökme köprüsü ham hata metni ve ham yığın yerine hata sınıfı ve derlenmiş dosya konumları gönderiyor.
- Storage kuralının geçici hesap kaydını kontrol etmesi için Google’ın Firebase Storage servis ajanına yalnızca Firestore belge okuma yetkisi tanımlandı. Geçerli bir yazma grubunda tek hesap kaydı kontrol edilir. [Firebase kural yetkileri](https://docs.cloud.google.com/iam/docs/roles-permissions/firebaserules)
- Kalıcı silme çağrısı yakın tarihli kimlik doğrulaması ve etkin UID eşleşmesi istiyor. Emülatör testinde yanlış UID reddedildi. Doğru sentetik hesapta Auth, Firestore ve eski Storage dosyası silindi, ikinci sentetik hesap korundu. Üretimde iki çağrının kimliksiz istekleri HTTP 401 ile reddettiği doğrulandı. Gerçek kullanıcı hesabına karşı silme çağrısı yapılmadı.
- Silinen sentetik hesabın diğer açık oturumu önceki kurallarla ayar belgesini yeniden oluşturabiliyordu. Yeni emülatör testinde aynı yazma HTTP 403 döndü. Ayrı UID yazmayı sürdürdü. Hesap silme sırasında geçici bir sunucu kaydı yazmaları durdurur, doğal oturum süresi bittikten sonra kayıt günlük görevle temizlenir. Hesabı koruyarak bulutu temizleme seçeneğinde diğer cihazın bekleyen kayıtları daha sonra yeniden eşitlenebilir. [Firebase oturum süresi](https://firebase.google.com/docs/auth/admin/manage-sessions)
- Üretim Storage konumu **US-EAST1** ve sağlayıcı kurtarma süresi **7 gün**. Apple iznini geri alma ve açık ikinci cihaz fiziksel cihazda denenmedi. Kaynakta ve üretim dosya uzantılarında yapılan hedefli anahtar taramasında özel anahtar veya imzalama dosyası çıkmadı. Veri sorumlusu kimliği, resmî KVKK başvuru kanalı ve aktarım dayanağı için hesap sahibi doğrulaması gerekiyor.

### Bağımlılık denetimi

Sürüm paketi denetiminde PDF.js ile Firebase’in Node gRPC bağımlılığı için kayıtlar görüldü. Üretimdeki web, APK ve AAB’den çıkarılan dosyalar eşleşti. Mizan’ın PDF akışı metin çıkarımı ve tuval çizimiyle sınırlı, PDF görüntüleyici betik yöneticisini çağırmıyor. Firestore tarayıcı paketi WebChannel kullanıyor. Bu değerlendirme kullanılan kod yoluna dayanıyor. Functions bağımlılık taramasında 6 orta önemde paket kaydı görüldü.

[Mozilla PDF.js duyurusu](https://github.com/mozilla/pdf.js/security/advisories/GHSA-hq66-cqwq-w95j) · [gRPC sertifika duyurusu](https://github.com/grpc/grpc-node/security/advisories/GHSA-m9gg-hp2v-232j) · [gRPC sunucu duyurusu](https://github.com/grpc/grpc-node/security/advisories/GHSA-f596-whhp-79r4)

### Canlı yasal sayfalar

Beş rota, ana sayfa ve uygulama giriş dosyası HTTP 200 döndü. Canlı içeriklerin SHA-256 özetleri yerel üretim çıktısıyla eşleşti. Tanıtım ve görünür bağlantılar Opera’da açıldı. Beş yasal sayfa 360, 768 ve 1440 px Opera görünümünde yatay taşma göstermedi.
Güncel hesap silme sayfası geçici oturum kaydını açıklıyor. Ortak yasal stil dosyasıyla birlikte canlı çıktı doğrulandı. Ana düğme gölgesi nötrleştirildi ve tasarım denetimi geçti.

- [Gizlilik Politikası](https://my-finance-webapp-fd.web.app/gizlilik-politikasi)
- [KVKK Aydınlatma Metni](https://my-finance-webapp-fd.web.app/kvkk)
- [Kullanım Koşulları](https://my-finance-webapp-fd.web.app/kullanim-kosullari)
- [Destek](https://my-finance-webapp-fd.web.app/destek)
- [Hesap ve Veri Silme](https://my-finance-webapp-fd.web.app/hesap-silme)

### 3. Build, Dağıtım ve Test Durumu

| Alan | Doğrulanan durum |
| --- | --- |
| Web | 912 test geçti. Ayrı Firestore emülatöründe dönem, geçmiş ve silinmiş kayıt işareti testi geçti. TypeScript ve Vite üretim derlemesi başarılı. Canlı Hosting kanalı 3.1.0 çıktısını sunuyor. |
| Firebase üretim | Firestore ve Storage kuralları yayımlandı, canlı kaynaklar dosyalarla eşleşti. Silme, bulut temizleme ve zamanlanmış hatırlatma işlevleri güncellendi. İki silme çağrısı üretimde kimliksiz istekleri HTTP 401 ile reddetti. Functions 20/20 ve kural emülatörü 27/27 geçti. Mevcut belge biçimleri ve 400 işlemli eşitleme grubu doğrulandı. Realtime Database örneği bulunmadı. |
| Android | İmzalı APK ve AAB **3.1.0 (35)**. Minimum API 24, hedef API 36. Her iki paket önceki sürümle aynı imza sertifikasını taşıyor ve 79 web dosyası derleme çıktısıyla eşleşiyor. APK 16 KiB hizalama kontrolünden geçti. Gradle lint 0 hata ve 38 uyarı, yerel birim testleri 7/7. Crashlytics eşleme dosyası yükleme görevi tamamlandı. Çevrimdışı test emülatöründe build 32’nin üzerine veri temizlemeden kuruldu ve yeni tanıtım açıldı. [APK](artifacts/my-finance-3.1.0-android-release.apk) · [AAB](artifacts/my-finance-3.1.0-android-release.aab) · [APK doğrulaması](artifacts/my-finance-3.1.0-android-release.apk.verification.json) · [Build 35 emülatör görüntüsü](artifacts/mizan-3.1.0-android-build35-launch.png) · [Önceki paketler](artifacts/build-34) |
| Firebase App Distribution | Android 3.1.0 (35), **Mizan Release QA** grubuna sürüm notlarıyla dağıtıldı. API’de 35 sürümü ve grubun iki sürümü doğrulandı. Testçi kurulumu bekliyor. Mizan iOS dağıtımı Opera’da etkinleştirildi, yayındaki destek adresi kaydedildi ve API erişimi açıldı. iOS 3.1.0 (35) iki Ad Hoc profiliyle imzalandı, aynı QA grubuna yüklendi ve Opera’da Firebase iOS sürüm listesinde doğrulandı. Paket Apple Developer’daki kayıtlı tek iPhone’u kapsıyor. QA grubunda testçi ve doğrulanmış cihaz kurulumu yok. [Android sürümü](https://console.firebase.google.com/project/my-finance-webapp-fd/appdistribution/app/android:com.faraday.followfinance/releases/272a168cuk8m0) · [iOS dağıtım paneli](https://console.firebase.google.com/project/my-finance-webapp-fd/appdistribution/app/ios:com.faraday.followfinance/releases) |
| Google Play | Opera’da IARC anketi tamamlandı ve resmi derecelendirme özeti kaydedildi. Türkiye hedefli imzalı **3.1.0 (35)** Kapalı Test – Alpha ve beraberindeki 12 bekleyen değişiklik Google’a gönderildi. Yayın özeti **İnceleniyor** gösteriyor. Açık Test için üretim erişimi gerekiyor. Mevcut dahili sürüm 2.9.3 (32). [Google Play yayın özeti](https://play.google.com/console/u/1/developers/7645506570390696530/app/4972243356468454840/publishing) |
| Xcode Cloud | Çalıştırılabilir hazırlık betiği ve Node 24 ayarı hazır. Opera’daki Apple ekranı ilk kurulumu Xcode’dan başlatmayı istiyor. |
| iOS GitHub ve TestFlight | Üretim Firebase yapılandırmasıyla 3.1.0 (35) paylaşım testi, simülatör derlemesi ve imzasız cihaz arşivi geçti. Ana uygulamanın ve paylaşım uzantısının iOS ikili dosyaları, paket kimlikleri ve sürümleri arşivde doğrulandı. Apple Developer’da yenilenen etkin profil API üzerinden alındı ve imzalı arşiv yüklemesi tamamlandı. Apple işlemeyi tamamladı. **3.1.0 (35)** mevcut dahili TestFlight grubuna eklendi ve **Testing** doğrulandı. Harici beta formu ayrı inceleme hesabının giriş bilgilerini istiyor. [35 macOS doğrulaması](https://github.com/FurkanEmircanDursun/my-finance/actions/runs/46170510163) · [İmzalı yükleme](https://github.com/FurkanEmircanDursun/my-finance/actions/runs/46179712172) · [TestFlight iOS derlemeleri](https://appstoreconnect.apple.com/teams/ee7af116-2ddf-4aa6-b87d-782e59792a27/apps/6838442964/testflight/ios) |

Android SHA-256

    9c5b3e70323cbf31f36a198e306a1001389c4d49d207ecc84cca4aae54e1063d  my-finance-3.1.0-android-release.apk
    c0d068fd19fa46a74e5431435fdca377b2812053be3fd65add42fa49cbf278d2  my-finance-3.1.0-android-release.aab

[Mağaza metinleri, veri beyanları, sentetik ekstre, inceleme notları ve ekran görüntüsü planı](store_release/README.md)

### 4. Sadece Benim Yapmam Gereken Manuel Adımlar

1. KVKK için tam veri sorumlusu unvanını, resmî başvuru kanalını ve yurt dışı aktarım dayanağını doğrula. Gerekli sözleşme veya imza tamamlandığında [aydınlatma metni](frontend/public/kvkk.html), [gizlilik politikası](frontend/public/privacy.html) ve [kullanım koşullarında](frontend/public/terms.html) etkilenen bilgileri ve yayınlanan metin sürümlerini güncelle. Destek adresi teknik destek ve hesap silme yönlendirmesi için yayında.
2. Google Play 3.1.0 (35) Kapalı Test incelemesinin sonucunu [yayın özetinden](https://play.google.com/console/u/1/developers/7645506570390696530/app/4972243356468454840/publishing) takip et. Geliştirici hesabı ayrıca Şubat 2027’ye kadar [satıcı statüsü beyanı](https://play.google.com/console/u/1/developers/7645506570390696530/home) istiyor.
3. Play Console’da **Test edin ve yayınlayın → Kapalı test → Alpha → Test kullanıcıları** yolundan gerçek testçi listesini ekle. En az 12 gerçek testçi 14 gün kesintisiz katıldığında **Kontrol paneli → Üretime başvur** adımını kullan. Üretim erişimi onaylanınca **Açık test → Yeni sürüm → Kitaplıktan ekle** yoluyla 35 numaralı paketi seç ve [Türkçe notu](store_release/google-play/tr-TR/changelogs/default.txt) kullan. Sürümü incelemeye gönder, onaydan sonra açık teste alınmasını ve katılım bağlantısını doğrula. [Google Play test gereksinimleri](https://support.google.com/googleplay/android-developer/answer/14151465)
4. TestFlight 3.1.0 (35) dahili grupta testte. [Harici Mizan Dahili Test grubunda](https://appstoreconnect.apple.com/teams/ee7af116-2ddf-4aa6-b87d-782e59792a27/apps/6838442964/testflight/groups/b4d789a1-92ae-4491-9977-84d387ed9aaf) **Builds → Add Build** akışı Apple’ın inceleme hesabı formuna kadar açıldı. Yetkilendirilmiş ayrı inceleme hesabının giriş bilgilerini kullan ve [beta notlarını](store_release/REVIEW_AND_TESTFLIGHT.md) ekle. Apple isterse **Submit for Beta App Review** ile gönder. Onaydan sonra **Public Link** ayarından mevcut bağlantının build 35 kurulumu sunduğunu doğrula. [Apple harici test süreci](https://developer.apple.com/help/app-store-connect/test-a-beta-version/invite-external-testers/)
5. Firebase Console’da **App Distribution → Testers & Groups → Mizan Release QA** grubuna gerçek testçileri davet et. Daveti kabul eden bir testçiyle Android 3.1.0 (35) kurulumunu doğrula. Firebase iOS 3.1.0 (35) aynı QA grubunda. **Mizan Firebase Ad Hoc** ve **Mizan Share Firebase Ad Hoc** profilleri kayıtlı tek iPhone için etkin. Firebase testçi erişimini tanımladıktan sonra o iPhone’da kurulum ve ilk açılışı doğrula. [Dağıtım adımları](store_release/DISTRIBUTION.md)
6. Xcode Cloud’u kullanmak için macOS’taki Xcode’dan ilk kurulumu yap ve istenen depo erişimini Apple veya GitHub hesabınla onayla. [Mizan Xcode Cloud ayarları](store_release/DISTRIBUTION.md) · [Apple ilk kurulum adımları](https://developer.apple.com/documentation/xcode/configuring-your-first-xcode-cloud-workflow)
7. Mağazalarda son yayın gönderiminden önce onay gerektiren içerik hakları ve veri beyanlarını güncelle. [İçerik hakları envanteri](docs/MIZAN_CONTENT_RIGHTS.md) · [Mağaza gizlilik cevapları](store_release/PRIVACY_FORMS.md)
