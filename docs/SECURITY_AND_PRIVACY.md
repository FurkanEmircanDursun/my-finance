# Neta — Güvenlik, PDF Paylaşım İzolasyonu ve İçerik Hakları

Bu belge Neta'nın cihaz içi PDF paylaşım güvenliğini, Firebase erişim sınırlarını ve App Store / Google Play içerik hakları dayanaklarını tek kanonik kaynakta özetler.

---

## 1. Cihaz İçi PDF Paylaşımı ve İzolasyon

- **Android (`SEND`, `SEND_MULTIPLE`, `content://` `VIEW`):** Dosyalar uygulama özel kuyruğuna alınır; oturum/PIN kilidi geçilmeden finansal ekrana verilmez.
- **iOS (`App` + gömülü `MizanShare.appex`):** İki hedef `group.com.faraday.followfinance` App Group kapsayıcısını paylaşır. Uzantı dosyayı kilit (`flock`) ve oturum nesil belirteci (generation token) altında ortak kutuya yazar; ana uygulama ön plana geldiğinde aynı içe aktarma akışıyla alır. PDF belge açma (**Open in Neta**) doğrudan uygulamayı açar.
- **Sınırlar & Otomatik Temizlik:**
  - Teslimat başına en fazla **5 PDF**, dosya başına **25 MiB**, toplam kutu sınırı **50 MiB**.
  - PDF sihirli başlığı ilk 1024 baytta doğrulanır; bekleyen kopyalar cihaz/bulut yedeğinden hariç tutulur ve **24 saat** sonra otomatik temizlenir.
  - Başarılı içe aktarma kapanışında, çıkışta ve hesap silmede geçici kopyalar silinir ve iOS App Group nesil belirteci döndürülür (eski oturumdan kalan uzantı yeni hesaba dosya bırakamaz).
- **Ayrıştırma Öncesi Doğrulama (`frontend/src/ingest/validation.ts`):** Dosya kabı PDF.js/OCR yüklenmeden denetlenir; dekont, fatura, şifreli/bozuk belge veya desteklenmeyen banka açık mesajla reddedilir. Ham PDF'ler hiçbir zaman harici sunucuya gönderilmez.

---

## 2. Firebase Güvenlik Sınırları ve KVKK

- **Firestore (`firestore.rules`):** Varsayılan red (deny-all). Yalnızca kimliği doğrulanmış `request.auth.uid` kendi belge yollarına erişebilir.
  - `users/{uid}/meta/entitlement`: İstemciye **salt-okunur** (`allow write: if false`); yalnızca sunucu Admin SDK (`revenueCatWebhook`, `syncRevenueCatEntitlement`) yazar.
  - `billingWebhookEvents/{eventId}`: Tüm istemcilere tamamen kapalı.
- **Storage (`storage.rules`):** Varsayılan red. Kullanıcı ham ekstreleri otomatik yüklenmez; yalnızca isteğe bağlı hata bildirimi akışında açık kullanıcı onayıyla sınırlandırılmış yollar kullanılır ve 30 gün saklama politikasına tabidir.
- **Cloud Functions (`functions/`):**
  - `revenueCatWebhook`: Eksik `REVENUECAT_WEBHOOK_AUTH_SECRET` durumunda `503` fail-closed; `timingSafeEqual` Bearer doğrulama + opsiyonel HMAC-SHA256 + `event.id` idempotency + RevenueCat REST API v2 sunucu yeniden doğrulaması.
  - Callable işlevler (`syncRevenueCatEntitlement`, `wipeUserCloudData`, `deleteUserAccount`): Auth zorunlu, `MIZAN_ENFORCE_APP_CHECK` ile App Check zorlaması desteklenir (App Check izleme fazı bittiğinde `true` yapılır).
- **Sıfır PII & Açık Rıza:** Analytics, Crashlytics ve Push varsayılan kapalıdır (`AndroidManifest.xml` + `Info.plist` + `PrivacyInfo.xcprivacy`); yalnızca kullanıcının açık rızasıyla etkinleşir. PIN özeti/tuzu yalnızca cihazdadır; ham Firebase hata mesajları UI'ya yansıtılmaz (`frontend/src/firebase/errors.ts`).

---

## 3. App Store / Google Play İçerik Hakları

- **Marka & İkon:** Neta simgesi projede üretilmiş özgün `frontend/public/favicon.svg` çizimidir (`frontend/public/neta-assets.provenance.json`).
- **Üçüncü Taraf Banka Logoları Yoktur:** Uygulama paketinde ve kaynak ağacında üçüncü parti banka SVG/PNG logosu bulunmaz (`BankLogo.tsx` yalnızca semantik renk noktası ve genel simge kullanır). Banka adları yalnızca desteklenen belge biçimini ve kullanıcının kendi kartını tanımlamak için düz metin olarak kullanılır.
- **Yazı Tipi:** `Geist Variable` OFL-1.1 açık lisanslıdır.
- **Kur ve Metal Verileri (`docs/ASSET_DATA_SOURCES.md`):** USD ve EUR için yalnızca Avrupa Merkez Bankası'nın (ECB) kamuya açık referans kur serisi (`EXR`) kullanılır ve kaynak/çapraz kur yöntemi ekranda açıkça belirtilir. Altın ve gümüş birim fiyatlarını kullanıcı kendisi girer.
- **Sentetik Mağaza Medyası:** Mağaza ekran görüntüleri, 30 sn videolar (`media-studio/`) ve inceleme eki (`store_release/neta-ornek-ekstre.pdf`) %100 sentetik verilerden üretilmiştir.
