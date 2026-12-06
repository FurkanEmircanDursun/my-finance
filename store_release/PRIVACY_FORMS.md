# Google Play Veri Güvenliği ve Apple App Privacy

Bu taslak Neta 4.0.0 uygulama kaynaklarından hazırlanmıştır. Gönderimden önce mağazada eşzamanlı dağıtılan önceki sürümleri, üretim Firebase ayarlarını ve Analytics veri paylaşımını kontrol et. Kaynak PDF yükleyebilen eski bir sürüm dağıtılıyorsa Google Play'deki Dosyalar ve belgeler beyanı o sürümü de kapsar.

iOS SwiftPM paket varsayılanları Google girişinin yanında isteğe bağlı Facebook ürünlerini ve reklam kimliği desteği olan Analytics ürününü de içerir. Neta çalışma zamanında Google ve Apple sağlayıcılarını seçer. Reklam onayları varsayılan kapalıdır, uygulama ATT istemez ve Analytics IDFV devre dışıdır. Dağıtılacak IPA'nın birleşik gizlilik raporunu ve üçüncü taraf SDK ağ davranışını konsoldaki Apple beyanıyla karşılaştır.

## Google Play formu

- Uygulama listelenen kullanıcı veri türlerinden topluyor mu? **Evet**.
- Aktarım sırasında şifreli mi? **Evet**. Finansal kayıtlar ve hesap işlemleri üretimde HTTPS ile Firebase'e gider. Statik PDF/OCR işlemesi cihaz içinde çalışır.
- Kullanıcı veri silme isteği gönderebilir mi? **Evet**. Hesap içindeki silme işlemi ve [web hesap silme sayfası](https://my-finance-webapp-fd.web.app/hesap-silme).
- Kullanıcı hesabını açık tutarak veri silebilir mi? **Evet**. Hesap ve senkron → Veri ve hesap → Bulut verilerimi sil. [Web veri silme adımları](https://my-finance-webapp-fd.web.app/hesap-silme#bulut-verileri).
- Hesap oluşturma yöntemleri **kullanıcı adı/e-posta ve parola**, **OAuth** (Google, desteklenen platformda Apple).
- Reklam, reklam kimliği ve uygulamalar arası izleme **Hayır**. Google'ın Firebase ve Analytics bileşenleri hizmet sağlayıcı olarak işleme yapar. Google Ads/veri paylaşımı etkinse ilgili öncelik ve paylaşım beyanını tekrar değerlendir.
- Aşağıdaki kalıcı veri türlerinde **Geçici olarak işleniyor: Hayır**. İşlev kararı için her veri türünün birden fazla amacı varsa formda ilgili tüm seçenekleri seç.

| Play veri türü | Alınıyor | Zorunlu / isteğe bağlı | Kullanım ve amaç |
| --- | --- | --- | --- |
| Kişisel bilgiler · Ad; E-posta; Kullanıcı kimlikleri | Evet | Hesap kimliği hesaplı kullanım için gerekli. OAuth profil adı sağlayıcıya bağlı. | Firebase Auth hesabı ve oturum; uygulama işlevselliği, hesap yönetimi, güvenlik/istismar önleme. Firebase kimliği ve yasal belge kabul sürümü/zamanı aynı hesaba bağlıdır. |
| Finansal bilgiler · Kullanıcı ödeme bilgileri | Evet | İsteğe bağlı | Kullanıcı kartı eklediyse kart etiketi, kurum ve son dört hane. Uygulama işlevselliği. |
| Finansal bilgiler · Satın alma geçmişi | Evet | İsteğe bağlı | Eklenen veya ayrıştırılan harcama ve iade kayıtları. Uygulama işlevselliği. |
| Finansal bilgiler · Diğer finans bilgileri | Evet | İsteğe bağlı | Gelir, bütçe, borç, faiz ve taksit bilgileri, ekstre özetleri, varlık ve değerleme kayıtları. Uygulama işlevselliği. |
| Uygulama etkinliği · Diğer kullanıcı üretimi içerik | Evet | İsteğe bağlı | Kullanıcının yazdığı etiketler, işlem açıklamaları ve kategorileme kuralları. Uygulama işlevselliği. |
| Uygulama etkinliği · Uygulama etkileşimleri | Evet | İsteğe bağlı | Kullanım ölçümü açıldığında izinli olay ve ekran adları ile SDK'nın otomatik kullanım olayları. Analiz. |
| Konum · Yaklaşık konum | Evet | İsteğe bağlı | Kullanım analizi açılırsa Google Analytics maskelenmiş IP'den yaklaşık konum türetebilir. Analiz. Cihazın GPS/konum iznini istemez. |
| Uygulama bilgileri ve performans · Kilitlenme günlükleri, Tanılama, Diğer performans verileri | Evet | İsteğe bağlı | Crashlytics, sınırlı performans ölçümü ve kullanıcının dosya bazında onayladığı ekstre teknik raporu (boyut/tür, hata sınıfı, özet hash, sürüm/platform ve izin zamanı). Analiz, uygulama işlevselliği. Otomatik raporlama başlangıçta kapalıdır. |
| Cihaz veya diğer kimlikler | Evet | Temel güvenlik ve sürüm denetimi için gerekli olabilen kurulum kimliği; bulut bildirimi ve analitik kimliği isteğe bağlı | Firebase kurulum ve App Check tanımlayıcıları, Android bulut bildirimi FCM belirteci, ölçüm/çökme SDK kurulum kimlikleri. Uygulama işlevselliği, güvenlik, analiz. |
| Dosyalar ve belgeler | 4.0.0 akışı cihaz içi. | Eski istemcide isteğe bağlı | Ekstre metni/OCR ve seçilen PDF yerel. Teknik rapor eski istemcilerde dosya gönderebiliyordu. |

Uygulama, reklam veya bağımsız üçüncü tarafın finansal profil oluşturması amacıyla bu verileri paylaşmaz. Google Play'in hizmet sağlayıcı istisnası altında tablo satırları için **Paylaşılıyor: Hayır**, üretim Google Analytics paylaşımı ve Firebase sözleşme yapılandırması bunu desteklediği sürece. ECB kur isteği yalnızca kamuya açık sabit USD ve TRY seri kodlarını içerir. Altın ve gümüş fiyatını kullanıcı girer. Servislerin IP ve ağ bilgilerini işleyebileceği gizlilik politikasında açıklanır.

## Apple App Privacy

**Bu uygulama verileri topluyor: Evet.** Tabloda belirtilen kalıcı veri türlerinin tamamını seç. **Tracking: Hayır.** Kimliksiz olduğu doğrulanana kadar aynı kurulum kimliğiyle ilişkilendirilebilen ölçüm verisini bağlı say. Kimlik sağlayıcının profil fotoğrafı URL'si hesap profilinde gösterilir. Uygulama fotoğraf veya video dosyası yükleme ve kamera erişimi istemez.

| Apple türü | Kimlikle bağlantı | Amaç |
| --- | --- | --- |
| Contact Info · Name, Email Address | Evet | App Functionality (hesap oluşturma, oturum, kullanıcı profili). |
| Identifiers · User ID | Evet | App Functionality (hesap ve kullanıcıya ait bulut verileri). |
| Identifiers · Device ID | Evet | App Functionality, Analytics (kurulum/attestation, isteğe bağlı ölçüm). Reklam kimliği kullanılmaz. |
| Financial Info · Payment Info; Other Financial Info | Evet | App Functionality (kart etiketleri/son dört hane, bütçe, varlıklar, borç ve ekstre tutarları). |
| Purchases · Purchase History | Evet | App Functionality (kullanıcının kaydettiği harcama ve iadeler). |
| User Content · Other User Content | Evet | App Functionality (işlem, kategori ve hesap etiketi metinleri). |
| Usage Data · Product Interaction | Evet (kurulum bazlı) | Analytics (isteğe bağlı ekran ve olay ölçümü). |
| Location · Coarse Location | Evet (kurulum bazlı) | Analytics (istenirse Google Analytics'in IP'den türettiği yaklaşık konum). |
| Diagnostics · Crash Data; Performance Data; Other Diagnostic Data | Evet (hesaplı ekstre raporları veya kurulum bazlı SDK verisi) | App Functionality ve Analytics. |

Tablo, Firebase Authentication, Firestore, Storage teknik raporları, Cloud Functions, Analytics, Performance Monitoring, Crashlytics, App Check, Remote Config, cihaz kurulumu ve Android'de etkinleştirilen FCM akışlarını kapsar. PDF.js ve Tesseract işleme sırasında ham finansal dosyayı uzak OCR sağlayıcısına göndermez. Kendi notuna hassas bilgi yazan kullanıcı, metni senkronize edebilir. Tam kart numarası, CVV, banka şifresi, hassas konum, kişiler, SMS ve medya kütüphanesi bilgileri için uygulama özel alan veya izin istemez. Firebase e-posta/parola kimlik doğrulaması mağaza inceleme hesabı dışında özel bir finans şifresi talep etmez. Analytics ve Firebase konsolundaki son yapılandırma, test/release öncesi bu yanıtlarla karşılaştırılır.

[Google veri türleri ve istisnalar](https://support.google.com/googleplay/android-developer/answer/10787469), [Firebase Android SDK beyanları](https://firebase.google.com/docs/android/play-data-disclosure), [Google Analytics veri beyanı](https://support.google.com/analytics/answer/11582702), [Apple App Privacy veri türleri](https://developer.apple.com/app-store/app-privacy-details/), [Firebase Apple SDK beyanları](https://firebase.google.com/docs/ios/app-store-data-collection)
