# İnceleme ve TestFlight

## TestFlight alanları

**Beta App Description (Türkçe)**

```text
Neta, harcamalarını, kart ekstrelerini, aylık bütçeni ve varlıklarını takip etmene yardımcı olur. Bu betada yenilenen Kokpit'i, işlem takvimini, kart cüzdanını, Plan'ı ve etkileşimli örnek bütçeyi dene. PDF aktarımını örnek ekstreyle test edebilirsin.
```

**Beta App Description (English)**

```text
Neta is a personal finance organizer for expenses, card statements, monthly budgets, and asset balances. Try the redesigned overview, transaction calendar, card wallet, planning tools, and interactive sample budget. Use sample data or statements you are authorized to process. The app interface is in Turkish.
```

**What to Test (Türkçe)**

```text
Güncellemeden sonra aynı hesapla erişebildiğin kayıtları karşılaştır. Giriş ekranından örnek bütçeyi aç ve harcama limitini değiştir. Kokpit ve Analiz'de ay değiştir, İşlemler'de takvimi aç, Kartlar'da örnek PDF ekstreyi önizle ve Ayarlar'daki veri yönetimini incele.
```

**What to Test (English)**

```text
After updating, compare the synced records accessible under the same account. Try the sample budget, transaction calendar, monthly categories, statement PDF preview, the Files share action, and the privacy links in Settings. Use a separate account for destructive account-deletion testing.
```

**Feedback Email**

```text
my.firebase.servers@gmail.com
```

**Beta App Review Contact** alanlarında mevcut hesap sahibinin doğrulanmış adı, telefonu ve e-postası kullanılır. Etkin Apple inceleme hesabının giriş bilgilerini yalnızca App Store Connect’in özel inceleme alanına gir.

**Export Compliance** Türkiye hedefi için uygulama standart HTTPS, Web Crypto SHA-256 ve PDF okuyucunun standart PDF şifreleme algoritmalarını kullanır. Ana uygulama `ITSAppUsesNonExemptEncryption=false` bildirir. Uygulamanın kendi algoritması ve şifreleme ürünü yoktur. App Store Connect sorarsa standart PDF desteğini şifreleme anketinde belirt. Fransa dağıtımını seçmeden önce Apple'ın Fransa beyanı gerekliliğini değerlendir. [Apple şifreleme belgeleri](https://developer.apple.com/help/app-store-connect/reference/app-information/export-compliance-documentation-for-encryption)

## Apple App Review notu

[Sentetik Kasım 2026 ekstresi](neta-ornek-ekstre.pdf) yalnızca bu inceleme paketi içindir. Dosyayı App Review ekine yükle ve test cihazında Dosyalar'a kaydet. Önizleme 2 işlem, 300 TL dönem borcu ve 0 TL ayrıştırma farkı göstermelidir. Şablon tanıma için düz yazıyla banka adını kullanır. Logo veya gerçek kişi/kart bilgisi içermez.

```text
Neta is a Turkish-language personal finance organizer for managing budgets and reviewing card statements. It does not connect to bank accounts, execute payments or trades, offer loans, provide individualized investment advice, or request banking credentials. It contains no advertising or third-party data brokerage. Optional Neta Pro auto-renewable subscriptions (monthly / annual with 7-day free trial) and a one-time Founder Lifetime Pass are offered natively via StoreKit 2 (managed via RevenueCat) with a Restore Purchases control in both the Paywall and Settings.

The production workspace uses Firebase Authentication. The credentials in this console are for a separate review account. On launch, tap Geç to skip the tour. The sign-in screen offers an interactive, account-free example under Örnek bütçeyi incele. For the full workspace, return to sign-in, choose E-posta ile devam et, enter the supplied credentials, and follow any first-run terms and setup prompts.

1. Open Kokpit to inspect the monthly overview. In İşlemler, open the calendar. In Analiz, inspect a spending category and change months.
2. In Kartlar, add a card and choose the attached synthetic statement to exercise PDF import. Review the target card, date range and amounts, then save. On iOS, use the Neta action in the Files sharing menu to send a PDF to the app.
3. In Analiz, open Varlıklar and record a fictional holding. The USD and EUR valuation uses ECB reference rates. Gold and silver valuation uses the unit price you enter.
4. In Settings, open the privacy, terms, support and deletion pages. The account management area contains the permanent deletion flow, which requests reauthentication. Use a separate disposable account for the final destructive action so the supplied review account remains usable.
```

App Store içerik hakkı sorusunda üçüncü taraf lisans ve kur verisi kanıtı olarak [içerik envanteri](../docs/MIZAN_CONTENT_RIGHTS.md) ve [veri kaynaklarını](../docs/ASSET_DATA_SOURCES.md) kullan. Lisans veya hak sahipliği iddiası için konsol beyanını gerçek dağıtım haklarıyla eşleştir.

## Google Play App access

Play Console’da kısıtlı işlevler için talimat ekle. Giriş alanlarını etkin, tekrar kullanılabilir, konumdan bağımsız ve tek kullanımlık doğrulama kodu gerektirmeyen ayrı inceleme hesabının e-posta ve parolasıyla doldur. Girişin çalıştığını doğruladıktan sonra bilgileri yalnızca konsolun inceleme alanına gir. Örnek bütçe giriş gerektirmez. Hesaplı işlevler için inceleme hesabı gerekir. [Google Play inceleme erişimi gereksinimleri](https://support.google.com/googleplay/android-developer/answer/15748846)

**Instruction name**

```text
Neta workspace and sample budget
```

**Any other instructions**

```text
Tap Geç to skip the tour. Tap Örnek bütçeyi incele for an account-free sample, then Giriş ekranına dön. Choose E-posta ile devam et and use the supplied review account. Follow any terms and setup prompts. In the workspace, try İşlem ekle and the İşlemler calendar. In Settings, open account management and Hesabımı sil to inspect the deletion flow, then cancel.
```

## Ekran görüntüleri

Kaynaklar ve gereksinimler [mağaza görselleri dosyasında](MEDIA.md).

## Google Play içerik derecelendirme anketi

Play Console, anket tamamlandığında IARC Hizmet Şartları’nın kabul edildiğini bildiriyor. Hesap sahibi şartları inceleyip kabul ederse anketi şu ürün bilgileriyle tamamlayabilir.

- Uygulama bir kişisel finans aracıdır. Oyun veya sosyal iletişim uygulaması değildir.
- Uygulamanın sunduğu içerik şiddet, çıplaklık, cinsel içerik, küfür, uyuşturucu veya kumar içermez.
- Kullanıcı açıklaması, bütçe ve ekstre satırları özel hesap verisidir. Herkese açık gönderi, yorum, mesaj, sohbet, profil keşfi veya konum paylaşımı yoktur.
- Ödeme, gerçek para transferi, alım satım, kripto hizmeti ve bahis yoktur. Kur ve varlık bilgileri referans niteliğindedir.
- Kamera, mikrofon ve cihaz konumu izni kullanılmaz. Web bağlantıları destek ve yasal belgeleri açar. Varlıklar ekranı ECB döviz referans kurlarına sabit bir kaynak bağlantısı içerir.
- Google Play derecelendirme sonucunu anket verilerine göre üretir. Nihai yaş derecesini konsoldan doğrula.

[Google Play içerik derecelendirmesi](https://support.google.com/googleplay/android-developer/answer/188189) · [IARC Hizmet Şartları](https://web.iarcservices.com/terms)

## Apple yaş derecelendirmesi

Uygulamanın sabit bağlantıları yasal belgeleri, desteği ve kaynak sayfalarını açar. Serbest web gezintisi, herkese açık kullanıcı içeriği, sosyal etkileşim, reklam, yarışma veya kumar akışı bulunmaz. Yerel kullanıcı notları ve özel bulut kayıtları herkese açık içerik oluşturmaz. Yayına gönderimden önce konsoldaki mevcut anketi uygulamanın güncel özellikleriyle karşılaştır ve platformun ürettiği derecelendirmeyi kullan. [Apple yaş derecelendirmesi tanımları](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions)
