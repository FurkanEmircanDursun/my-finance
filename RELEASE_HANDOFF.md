# Mizan 3.1.0 sürüm teslimi

28 Kasım 2026 · Android ve iOS yerel build numarası 35

[Canlı Mizan](https://my-finance-webapp-fd.web.app/) · [Mağaza giriş paketi](store_release/README.md)

## 1. Tamamlanan Değişiklikler

- İlk açılışta ekstre, kategori takibi, bütçe ve varlıklar ile gizlilik dört etkileşimli adımda anlatılıyor. İlerleme göstergesi, **Atla** ve Ayarlar’dan tekrar izleme var.
- Sürüm giriş kapısı açık oturumu güvenli biçimde kapatıyor ve hesabın yeniden doğrulanmasını istiyor. Eşitlenmemiş yerel kayıtları koruyor. Eski anonim hesaplara aynı UID üzerinden e-posta bağlanabiliyor.
- Üretim Firestore’u mevcut belge bazlı şema ile çalışıyor. Alternatif paket şeması yalnızca ayrı yerel önizleme yapılandırmasında. Mevcut finansal kaynak satırlarının otomatik temizliği kaldırıldı. Aynı sentetik hesapta güncelleme öncesindeki kayıt yeniden girişten sonra erişilebildi.
- Dokunma alanları, tipografi, mobil yerleşim, klavye odağı, boş/yükleniyor durumları ve modal geçişleri iyileştirildi. Sistem hareket azaltma tercihi ve yerel haptik desteği eklendi.
- Chromium’da 360, 768, 1440 ve 1920 px’de 37 genel yerleşim kontrolü geçti. 360, 768 ve 1440 px’de 12 dolu ekran kontrolü kart detayı, 95 satırlı ekstre, işlem listesi ve takvimi kapsadı. Ekstre son satıra kaydırılabildi. WebKit 360 px’de dokunmatik tanıtım ve azaltılmış hareket geçti. [Genel tarayıcı kanıtı](output/playwright/mizan-3.1/results.json) · [Dolu ekran kontrolleri](output/playwright/mizan-3.1/details-and-frames.json) · [WebKit ve anonim hesap](output/playwright/mizan-3.1/legacy-and-webkit.json)
- İkinci turda 360, 390, 768 ve 1440 px’de ana sayfa, PDF önizleme ve dosya kuyruğu kontrolleri en az 44 × 44 px ölçüldü. 360 px’de takvim günleri 44 × 54 px. PDF sayfa değiştirme, yakınlaştırma ve dosya kaldırma çalıştı. Dar güvenli alan benzetiminde kaydırma takvimle sınırlı kaldı. Alt **Vazgeç** ve başarılı kaydetme eylemleri pencereyi doğrudan kapatır. [Dokunma alanı ölçümleri](output/playwright/mizan-3.1/touch-targets.json)
- Tekrarlı Windows Chromium ölçümlerinde sekme geçişlerinin p95 kare aralığı 7,0–7,1 ms, modal kapanışının 7,0–13,8 ms oldu. Modal açılışında p95 7,1 ms ve her tekrarda 41,6–69,4 ms aralığında bir tepe görüldü. Fiziksel cihazda sürekli 60 fps, titreşim ve çentik davranışı ölçülmedi. [Kare örnekleri](output/playwright/mizan-3.1/warmed-frames.json)

## 2. Hukuki ve KVKK Düzeltmeleri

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

## 3. Build, Dağıtım ve Test Durumu

| Alan | Doğrulanan durum |
| --- | --- |
| Web | 912 test geçti. Ayrı Firestore emülatöründe dönem, geçmiş ve silinmiş kayıt işareti testi geçti. TypeScript ve Vite üretim derlemesi başarılı. Canlı Hosting kanalı 3.1.0 çıktısını sunuyor. |
| Firebase üretim | Firestore ve Storage kuralları yayımlandı, canlı kaynaklar dosyalarla eşleşti. Silme, bulut temizleme ve zamanlanmış hatırlatma işlevleri güncellendi. İki silme çağrısı üretimde kimliksiz istekleri HTTP 401 ile reddetti. Functions 20/20 ve kural emülatörü 27/27 geçti. Mevcut belge biçimleri ve 400 işlemli eşitleme grubu doğrulandı. Realtime Database örneği bulunmadı. |
| Android | İmzalı APK ve AAB **3.1.0 (35)**. Minimum API 24, hedef API 36. Her iki paket önceki sürümle aynı imza sertifikasını taşıyor ve 79 web dosyası derleme çıktısıyla eşleşiyor. APK 16 KiB hizalama kontrolünden geçti. Gradle lint 0 hata ve 38 uyarı, yerel birim testleri 7/7. Crashlytics eşleme dosyası yükleme görevi tamamlandı. Çevrimdışı test emülatöründe build 32’nin üzerine veri temizlemeden kuruldu ve yeni tanıtım açıldı. [APK](artifacts/my-finance-3.1.0-android-release.apk) · [AAB](artifacts/my-finance-3.1.0-android-release.aab) · [APK doğrulaması](artifacts/my-finance-3.1.0-android-release.apk.verification.json) · [Build 35 emülatör görüntüsü](artifacts/mizan-3.1.0-android-build35-launch.png) · [Önceki paketler](artifacts/build-34) |
| Firebase App Distribution | Android 3.1.0 (35), **Mizan Release QA** grubuna sürüm notlarıyla dağıtıldı. API’de 35 sürümü ve grubun iki sürümü doğrulandı. Testçi kurulumu bekliyor. Mizan iOS dağıtımı Opera’da etkinleştirildi, yayındaki destek adresi kaydedildi ve API erişimi açıldı. İlk iOS yüklemesi için kayıtlı cihazlara uygun Ad Hoc IPA gerekiyor. [Android sürümü](https://console.firebase.google.com/project/my-finance-webapp-fd/appdistribution/app/android:com.faraday.followfinance/releases/272a168cuk8m0) · [iOS dağıtım paneli](https://console.firebase.google.com/project/my-finance-webapp-fd/appdistribution/app/ios:com.faraday.followfinance/releases) |
| Google Play | Opera’da imzalı AAB 35, Kapalı Test – Alpha için kabul edildi. Türkçe notlar ve Türkiye hedefi kaydedildi. Yayın özetinde **3.1.0 (35)** görünüyor. Reklam kimliği beyanındaki **Hayır**, gizlilik adresi ve mevcut inceleme hesabının 3.1.0 gezinme talimatı kaydedildi. İnceleme hesabıyla oturum açma testi bekliyor. Konsolun gösterdiği inceleme engeli IARC içerik derecelendirme beyanı. Açık Test için üretim erişimi gerekiyor. Mevcut dahili sürüm 2.9.3 (32). [Google Play yayın özeti](https://play.google.com/console/u/1/developers/7645506570390696530/app/4972243356468454840/publishing) |
| Xcode Cloud | Çalıştırılabilir hazırlık betiği ve Node 24 ayarı hazır. Opera’daki Apple ekranı ilk kurulumu Xcode’dan başlatmayı istiyor. |
| iOS GitHub ve TestFlight | Üretim Firebase yapılandırmasıyla 3.1.0 (35) paylaşım testi, simülatör derlemesi ve imzasız cihaz arşivi geçti. Ana uygulamanın ve paylaşım uzantısının iOS ikili dosyaları, paket kimlikleri ve sürümleri arşivde doğrulandı. Ana uygulamanın şifreleme beyanı ve web giriş dosyası da eşleşti. QA çalıştırmasında TestFlight işi atlandı. Son imzalı çalıştırma build 34 için başarılı arşiv oluşturdu. App Store dışa aktarımı, ana profilde **Sign in with Apple** ve **App Attest** bulunmadığı için durdu. Apple Developer profili Opera’da yeniden **Invalid** olarak doğrulandı. TestFlight’ta 2.9.3 (29) bulunuyor. Beta bilgileri kaydedildi ve harici grup 35 yüklemesini bekliyor. [35 macOS doğrulaması](https://github.com/FurkanEmircanDursun/my-finance/actions/runs/46170510163) · [34 dışa aktarım sonucu](https://github.com/FurkanEmircanDursun/my-finance/actions/runs/46165331222/job/141042688404) · [TestFlight bilgileri](https://appstoreconnect.apple.com/teams/ee7af116-2ddf-4aa6-b87d-782e59792a27/apps/6838442964/testflight/test-info) |

Android SHA-256

    9c5b3e70323cbf31f36a198e306a1001389c4d49d207ecc84cca4aae54e1063d  my-finance-3.1.0-android-release.apk
    c0d068fd19fa46a74e5431435fdca377b2812053be3fd65add42fa49cbf278d2  my-finance-3.1.0-android-release.aab

[Mağaza metinleri, veri beyanları, sentetik ekstre, inceleme notları ve ekran görüntüsü planı](store_release/README.md)

## 4. Sadece Benim Yapmam Gereken Manuel Adımlar

1. KVKK için tam veri sorumlusu unvanını, resmî başvuru kanalını ve yurt dışı aktarım dayanağını doğrula. Gerekli sözleşme veya imza tamamlandığında [aydınlatma metni](frontend/public/kvkk.html), [gizlilik politikası](frontend/public/privacy.html) ve [kullanım koşullarında](frontend/public/terms.html) etkilenen bilgileri ve yayınlanan metin sürümlerini güncelle. Destek adresi teknik destek ve hesap silme yönlendirmesi için yayında.
2. Play Console’da [İçerik derecelendirmeleri](https://play.google.com/console/u/1/developers/7645506570390696530/app/4972243356468454840/app-content/content-rating-overview?source=publishing-overview) ekranını aç. **Anketi başlat** bölümündeki IARC Hizmet Şartları’nı incele ve kabul ediyorsan anketi tamamla. [Mağaza paketindeki inceleme bilgilerini](store_release/REVIEW_AND_TESTFLIGHT.md) kullan. Geliştirici hesabı ayrıca Şubat 2027’ye kadar [satıcı statüsü beyanı](https://play.google.com/console/u/1/developers/7645506570390696530/home) istiyor.
3. Play Console’da **Test edin ve yayınlayın → Kapalı test → Alpha → Test kullanıcıları** yolundan gerçek testçi listesini ekle. Ülke ve 3.1.0 (35) paketi hazır. Kaydedilen [inceleme erişimi talimatıyla](store_release/REVIEW_AND_TESTFLIGHT.md#google-play-app-access) mevcut inceleme hesabının girişini doğrula. Yayın özetini kontrol edip sürümü incelemeye gönder. En az 12 gerçek testçi 14 gün kesintisiz katıldığında **Kontrol paneli → Üretime başvur** adımını kullan. Üretim erişimi onaylanınca **Açık test → Yeni sürüm → Kitaplıktan ekle** yoluyla 35 numaralı paketi seç ve [Türkçe notu](store_release/google-play/tr-TR/changelogs/default.txt) kullan. Sürümü incelemeye gönder, onaydan sonra açık teste alınmasını ve katılım bağlantısını doğrula. [Google Play test gereksinimleri](https://support.google.com/googleplay/android-developer/answer/14151465)
4. Apple Developer’da [Mizan App Store 20261123 profilini düzenle](https://developer.apple.com/account/resources/profiles/edit/X224L6RV59). **Mizan** (`com.faraday.followfinance`) App ID ve mevcut **Distribution** sertifikası seçiliyken **Save** ile profili yeniden oluştur ve **Download** ile indir. App ID’de **App Groups**, **Sign in with Apple** ve **App Attest** zaten etkin görünüyor. Ardından [GitHub Actions depo gizli değerleri](https://github.com/FurkanEmircanDursun/my-finance/settings/secrets/actions) bölümünde yalnızca `MIZAN_IOS_APP_PROFILE` değerini indirilen dosyanın tek satır Base64 çıktısıyla güncelle. Aşağıdaki komutta dosyanın tam yolunu kullan. Mevcut paylaşım profili aynı Apple ekranında geçerli. [Apple profil düzenleme adımları](https://developer.apple.com/help/account/provisioning-profiles/edit-download-or-delete-profiles/)

   ```powershell
   $mizanProfile = Get-Item -LiteralPath 'C:\INDIRILENLER\Mizan_App_Store_20261123.mobileprovision'
   [Convert]::ToBase64String([IO.File]::ReadAllBytes($mizanProfile.FullName)) | Set-Clipboard
   ```

   Profil kaydedildikten sonra GitHub’daki dal güncelken sürüm iş akışını yeni bir etiketle çalıştır. Yerel depo kökünde çalıştır.

   ```powershell
   git switch feature/tokyo-4.0
   git pull --ff-only
   git tag mizan-ios-v3.1.0-retry-4
   git push origin refs/tags/mizan-ios-v3.1.0-retry-4
   ```

5. TestFlight’ta 3.1.0 (35) işlenince [harici Mizan Dahili Test grubunda](https://appstoreconnect.apple.com/teams/ee7af116-2ddf-4aa6-b87d-782e59792a27/apps/6838442964/testflight/groups/b4d789a1-92ae-4491-9977-84d387ed9aaf) **Builds → Add Build** ile ekle. [Beta ve inceleme notlarını](store_release/REVIEW_AND_TESTFLIGHT.md) kullan. Apple isterse **Submit for Beta App Review** ile gönder. Onaydan sonra **Public Link** ayarından mevcut bağlantının build 35 kurulumu sunduğunu doğrula. [Apple harici test süreci](https://developer.apple.com/help/app-store-connect/test-a-beta-version/invite-external-testers/)
6. Firebase Console’da **App Distribution → Testers & Groups → Mizan Release QA** grubuna gerçek testçileri davet et. Daveti kabul eden bir testçiyle Android 3.1.0 (35) kurulumunu doğrula. iOS için kayıtlı cihazları iki bundle’ın Ad Hoc profiline dahil et, IPA’yı dışa aktar ve aynı gruba dağıt. [Dağıtım adımları](store_release/DISTRIBUTION.md)
7. Xcode Cloud’u kullanmak için macOS’taki Xcode’dan ilk kurulumu yap ve istenen depo erişimini Apple veya GitHub hesabınla onayla. [Mizan Xcode Cloud ayarları](store_release/DISTRIBUTION.md) · [Apple ilk kurulum adımları](https://developer.apple.com/documentation/xcode/configuring-your-first-xcode-cloud-workflow)
8. Mağazalarda son yayın gönderiminden önce onay gerektiren içerik hakları ve veri beyanlarını güncelle. [İçerik hakları envanteri](docs/MIZAN_CONTENT_RIGHTS.md) · [Mağaza gizlilik cevapları](store_release/PRIVACY_FORMS.md)
