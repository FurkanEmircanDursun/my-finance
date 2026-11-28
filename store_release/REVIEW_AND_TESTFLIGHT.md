# İnceleme ve TestFlight

## TestFlight alanları

**Beta App Description (Türkçe)**

```text
Mizan, kişisel harcamalarını, kart ekstrelerini, aylık bütçeni ve varlıklarını takip etmene yardımcı olur. Bu betada yeni tanıtımı, örnek bütçeyi, desteklenen PDF ekstrelerinin önizlemesini ve veri yönetimi seçeneklerini dene. Kendi kayıtlarını başka bir test kullanıcısıyla paylaşma.
```

**Beta App Description (English)**

```text
Mizan is a personal finance organizer for tracking expenses, card statements, a monthly budget and asset balances. Try the new tour, sample budget, PDF statement preview and privacy controls. Use sample data or statements you are authorized to process.
```

**What to Test (Türkçe)**

```text
2.9.x veya 3.0.0'dan güncelliyorsan mevcut hesabınla yeniden giriş yap ve kayıtlarını karşılaştır. Ay Özeti'ndeki örnek bütçeyi, bir PDF ekstre önizlemesini, PDF paylaşım menüsünü, işlemlerin kategori grafiklerini ve Ayarlar'daki gizlilik bağlantılarını dene. Harcama ve bakiye değerleri bilgi amaçlıdır.
```

**What to Test (English)**

```text
For upgrades, sign back in with the same account and compare your synced records. Try the sample budget, monthly categories, statement PDF preview, the Files share action and Settings privacy links. Use a separate account for destructive account-deletion testing.
```

**Feedback Email**

```text
my.firebase.servers@gmail.com
```

**Beta App Review Contact** alanlarında mevcut hesap sahibinin doğrulanmış adı, telefonu ve e-postası kullanılır. Etkin Apple inceleme hesabının giriş bilgilerini yalnızca App Store Connect’in özel inceleme alanına gir.

**Export Compliance** Türkiye hedefi için uygulama standart HTTPS, Web Crypto SHA-256 ve PDF okuyucunun standart PDF şifreleme algoritmalarını kullanır. Ana uygulama `ITSAppUsesNonExemptEncryption=false` bildirir. Uygulamanın kendi algoritması ve şifreleme ürünü yoktur. App Store Connect sorarsa standart PDF desteğini şifreleme anketinde belirt. Fransa dağıtımını seçmeden önce Apple'ın Fransa beyanı gerekliliğini değerlendir. [Apple şifreleme belgeleri](https://developer.apple.com/help/app-store-connect/reference/app-information/export-compliance-documentation-for-encryption)

## Apple App Review notu

[Sentetik Kasım 2026 ekstresi](mizan-ornek-ekstre.pdf) yalnızca bu inceleme paketi içindir. Dosyayı App Review ekine yükle ve test cihazında Dosyalar'a kaydet. Önizleme 2 işlem, 300 TL dönem borcu ve 0 TL ayrıştırma farkı göstermelidir. Şablon tanıma için düz yazıyla banka adını kullanır. Logo veya gerçek kişi/kart bilgisi içermez.

```text
Mizan is a personal finance organizer. It does not connect to bank accounts, execute payments or trades, offer loans, provide individualized investment advice, or request banking credentials. It has no subscriptions, advertising, or in-app purchases.

The production workspace uses Firebase Authentication. The credentials in this console are for a separate review account. On launch, complete or skip the tour, choose the email option, enter the supplied credentials and continue. An updated install asks the existing user to sign in again. Review and accept the current terms at the prompt. A read-only sample budget is available before sign-in; it never writes to the review account.

1. Open the monthly overview and inspect the sample budget or the review account's synthetic transactions. Switch to Analysis, view a spending category and change months.
2. Open Cards and inspect the statement details for the synthetic entries. To exercise PDF import, add a card and choose a supported, fictional statement, review the target card, date range and transaction amounts, then save. No real statement or banking login is required. Repeat import to verify duplicate handling. On iOS, use Files > Share > Mizan to send a PDF directly to the app.
3. Open the asset view and add a fictional holding. Prices are illustrative and may be delayed. Market data requests contain public instrument codes and do not include a user's balances.
4. In Settings, open the privacy, terms, support and deletion pages. The account management area contains the permanent deletion flow, which requests reauthentication. Use a separate disposable account for the final destructive action so the supplied review account remains usable.
```

App Store içerik hakkı sorusunda üçüncü taraf lisans ve kur verisi kanıtı olarak [içerik envanteri](../docs/MIZAN_CONTENT_RIGHTS.md) ve [veri kaynaklarını](../docs/ASSET_DATA_SOURCES.md) kullan. Lisans veya hak sahipliği iddiası için konsol beyanını gerçek dağıtım haklarıyla eşleştir.

## Google Play App access

Play Console’da kısıtlı işlevler için talimat ekle. Giriş alanlarını etkin, tekrar kullanılabilir, konumdan bağımsız ve tek kullanımlık doğrulama kodu gerektirmeyen ayrı inceleme hesabının e-posta ve parolasıyla doldur. Girişin çalıştığını doğruladıktan sonra bilgileri yalnızca konsolun inceleme alanına gir. Örnek bütçe giriş gerektirmez. Hesaplı işlevler için inceleme hesabı gerekir. [Google Play inceleme erişimi gereksinimleri](https://support.google.com/googleplay/android-developer/answer/15748846)

**Instruction name**

```text
Mizan workspace and sample budget
```

**Any other instructions**

```text
Tap Atla. For the sample, tap Giriş yapmadan örnek bütçeyi incele. Return via Giriş yap ve başla. Choose E-posta ile devam et, enter the supplied credentials and tap Devam et. If prompted, read the notices, tick both boxes and tap Onayı kaydet ve devam et. If setup appears, tap Gelirimi sonra ekleyeceğim or Devam et, then Mizan’ı aç. A fresh install needs no PIN. Try İşlem ekle. In Ayarlar > Hesabı yönet > Veri ve hesap, open Hesabımı sil and tap Vazgeç to cancel. No code or payment required.
```

## Ekran görüntüsü planı

Gerçek 3.1.0 uygulamasını nötr bir saat ve örnek bütçe ya da ayrı sentetik inceleme hesabıyla aç. Tutarlar, danışmanlık mesajı ve tarihler okunur kalsın. Dosya adlarını, banka logolarını, hesap e-postasını, cihaz kimliğini ve bildirimleri kadrajdan çıkar.

| Sıra | Başlık | Görüntü | Alternatif metin |
| --- | --- | --- | --- |
| 01 | Aya bir bakış | Ay Özeti, net harcama, kalan bütçe ve kayıtlı dönem | Ay özeti örnek gelir, harcama ve kalan bütçeyi gösteriyor. |
| 02 | Ekstreni önce incele | Sentetik PDF önizlemesi, dönem, kart ve kayıt adedi | Kaydetmeden önce ekstre dönemini ve işlem özetini gösteren ekran. |
| 03 | Harcamalarını karşılaştır | Analiz, okunabilir kategori dökümü ve günlük grafik | Örnek harcamalar kategorilere ve günlere ayrılıyor. |
| 04 | Ayı planla | Bütçe hedefi ve taksit / son ödeme tarihleri | Aylık bütçe hedefi ve örnek yaklaşan ödemeler. |
| 05 | Varlıklarını bir arada gör | Sentetik altın ve döviz miktarları ile referans fiyat saati | Varlık ekranında örnek altın ve döviz miktarları. |

| Cihaz | Önerilen dikey çözünürlük | Öncelik |
| --- | --- | --- |
| iPhone, geniş Dynamic Island | 1320 × 2868 (iPhone 16 Pro Max) | 01–05. Birincil iPhone seti. |
| iPhone, geniş Face ID | 1284 × 2778 (iPhone 13 Pro Max) | 01–05. Geniş Dynamic Island seti sağlanmazsa gerekli. |
| iPhone, orta Dynamic Island | 1206 × 2622 (iPhone 16 Pro) | 01–05. İsteğe bağlı ek set. |
| iPad 13 inç | 2064 × 2752 (iPad Pro 13 inç) | 01, 02 ve 03. iPad desteği için gerekli. Görselleri iPad arayüzünde çek. |
| Android telefon | 1080 × 1920 | 01–05. Play tanıtımında ilk dört görsel öncelikli. |
| Android 7 inç tablet | 1080 × 1920 | 01, 02, 03, 04. Küçük tablet arayüzünde doğal boyutla. |
| Android 10 inç tablet | 1440 × 2560 | 01–05. Geniş arayüz, dönem ve filtre kontrolleri görünür. |

Google Play uygulama simgesi 512 × 512, özellik grafiği 1024 × 500. Mevcut [Mizan simgesi](../frontend/public/mizan-icon-512.png) marka kaynağıdır. Ekran görüntüleri çekim planıdır. Son yüklemede konsolun gösterdiği medya sınıflarına göre doğrula. [Apple ekran ölçüleri](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications), [Google Play görsel kuralları](https://support.google.com/googleplay/android-developer/answer/9866151)

## Google Play içerik derecelendirme anketi

Play Console, anket tamamlandığında IARC Hizmet Şartları’nın kabul edildiğini bildiriyor. Hesap sahibi şartları inceleyip kabul ederse anketi şu ürün bilgileriyle tamamlayabilir.

- Uygulama bir kişisel finans aracıdır. Oyun veya sosyal iletişim uygulaması değildir.
- Uygulamanın sunduğu içerik şiddet, çıplaklık, cinsel içerik, küfür, uyuşturucu veya kumar içermez.
- Kullanıcı açıklaması, bütçe ve ekstre satırları özel hesap verisidir. Herkese açık gönderi, yorum, mesaj, sohbet, profil keşfi veya konum paylaşımı yoktur.
- Ödeme, gerçek para transferi, alım satım, kripto hizmeti ve bahis yoktur. Kur ve varlık bilgileri referans niteliğindedir.
- Kamera, mikrofon ve cihaz konumu izni kullanılmaz. Web bağlantıları destek ve yasal belgeleri açar. Varlıklar ekranında Truncgil Finans, Frankfurter, ExchangeRate-API ve Darphane standardına dört sabit kaynak bağlantısı bulunur.
- Google Play derecelendirme sonucunu anket verilerine göre üretir. Nihai yaş derecesini konsoldan doğrula.

[Google Play içerik derecelendirmesi](https://support.google.com/googleplay/android-developer/answer/188189) · [IARC Hizmet Şartları](https://web.iarcservices.com/terms)
