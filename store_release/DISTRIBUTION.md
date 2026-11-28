# Mizan 3.1.0 dağıtım işlemleri

Android application ID ve iOS ana bundle ID `com.faraday.followfinance`, iOS paylaşım uzantısı `com.faraday.followfinance.share`. Web ve native sürüm `3.1.0`, Android ve iOS build numarası `35`. Xcode Cloud kendi artan build sayacını kullanırsa ilk dağıtım sayacı mevcut TestFlight build'lerinden büyük olmalı.

## Android imzalı APK ve AAB

Windows ve JDK 21 ile depo kökünde çalıştır.

```powershell
& .\frontend\scripts\build-android.ps1 -IncludeBundle
```

Betik web'i derler, Capacitor Android'i eşitler ve imzalı APK/AAB üretir. APK'nın paket adı, sürümü, izinleri, gereken Capacitor eklentileri, imzası ve paketlenen web dosyaları kontrol edilir. AAB imzalama parmak izi ve SHA-256 değeri doğrulanır. Keystore yapılandırması, Android Firebase JSON ve Vite üretim yapılandırması yerel/dış CI girdileridir. Sertifika ya da parola kaynak kontrolüne eklenmez.

## Xcode Cloud ve TestFlight

1. Uygulama [App Store Connect](https://appstoreconnect.apple.com/apps/6838442964) kaydında Xcode Cloud'u aç. İlk çalışma henüz oluşturulmadıysa bir Mac'te `frontend/ios/App/App.xcodeproj` projesini açıp `App` şeması için Xcode'dan ilk kurulumu tamamla. GitHub bağlantısına bu depo için erişim ver.
2. Sürüm dalı `feature/tokyo-4.0`, Xcode 26 veya daha yeni, `App` şeması. Archive eyleminde **TestFlight and App Store** hazırlanışını seç. Bu seçenek derlemeyi harici test için uygun kılar.
3. Workflow Environment sekmesinde `MIZAN_FIREBASE_WEB_ENV_B64` ve `MIZAN_FIREBASE_IOS_PLIST_B64` secret değişkenlerini ekle. Bunlar sırasıyla bilinen Vite üretim ayarı ve kayıtlı Mizan iOS `GoogleService-Info.plist` dosyasının tek satır Base64 değerleridir. `frontend/ios/App/ci_scripts/ci_post_clone.sh` Node 24 kurulumunu, kilitli bağımlılıkları, test/derlemeyi ve Capacitor/iOS doğrulamasını yönetir.
4. Apple Developer ana App ID'sinde Sign in with Apple ve App Attest'i, iki App ID'de `group.com.faraday.followfinance` grubunu kontrol et. App Attest üretim entitlement'ı mevcut. Apple Data Protection ve Firebase App Check konsol eşleşmesini fiziksel cihazda doğrula. Mevcut uygulamalara App Check zorunluluğu koymadan önce token oranlarını kontrol et.
5. Bu derleme dağıtılabilir hale geldiğinde TestFlight'ta [İnceleme ve TestFlight](REVIEW_AND_TESTFLIGHT.md) alanlarını doldur. Var olan harici `Mizan Dahili Test` grubu için doğru build'i ekle, gerekiyorsa Beta App Review'a gönder, onaydan sonra Public Link oluştur. TestFlight linki Apple onayı ile etkinleşir.

[Apple Xcode Cloud ilk kurulum](https://developer.apple.com/documentation/xcode/configuring-your-first-xcode-cloud-workflow), [Archive seçenekleri](https://developer.apple.com/documentation/xcode/configuring-your-xcode-cloud-workflow-s-actions), [TestFlight harici test](https://developer.apple.com/help/app-store-connect/test-a-beta-version/invite-external-testers/), [Firebase App Attest](https://firebase.google.com/docs/app-check/ios/app-attest-provider)

### GitHub Actions yedek hattı

Mevcut `Mizan iOS beta` iş akışını `feature/tokyo-4.0` dalında manuel çalıştır. `upload_to_testflight=true` girdisi ve `MIZAN_TESTFLIGHT_UPLOAD=true` depo değişkeni varsa simülatör doğrulamasından sonra Xcode arşivler ve App Store Connect'e yükler. `MIZAN_APPLE_TEAM_ID` depo değişkeni ile `MIZAN_FIREBASE_WEB_ENV`, `MIZAN_FIREBASE_IOS_PLIST`, `MIZAN_ASC_KEY`, `MIZAN_ASC_KEY_ID`, `MIZAN_ASC_ISSUER_ID` secret'ları gerekir. Cloud imzalama kapsamı yetersizse `MIZAN_IOS_DISTRIBUTION_P12`, `MIZAN_IOS_DISTRIBUTION_PASSWORD`, `MIZAN_IOS_APP_PROFILE`, `MIZAN_IOS_SHARE_PROFILE` secret'ları ile imzalı export kullanılır. Sertifika ve profilleri güncel App ID yetenekleriyle eşleştir.

GitHub manuel çalıştırma için iş akışını varsayılan dalda ister. Sürüm etiketinin adı `frontend/package.json` içindeki sürüme uymalı ve yükleme depo değişkeni etkin olmalı. Build 35 için `mizan-ios-v3.1.0-retry-4` etiketi gönderildi. Kayıtlı ana profil eskiyse iş akışı, mevcut Apple API anahtarıyla aynı adlı etkin App Store profilini almayı dener ve profilin paket kimliğini, süresini ve yetkilerini yeniden denetler. Yeni bir denemeden önce mevcut çalıştırmayı ve TestFlight’taki build numarasını kontrol et. [Build 35 imzalı çalışma](https://github.com/FurkanEmircanDursun/my-finance/actions/runs/46179712172)

`mizan-ios-qa-v<SÜRÜM>-build-<NUMARA>` etiketleri üretim Firebase yapılandırmasıyla simülatör derlemesi, paylaşım testi ve imzasız iOS cihaz arşivi doğrulaması başlatır. Geçici arşivde ana uygulama ve paylaşım uzantısının iOS ikilileri ve sürümleri denetlenir. TestFlight işi yalnızca yayın etiketi veya açıkça seçilen manuel yükleme girdisiyle çalışır. [3.1.0 (35) macOS doğrulaması](https://github.com/FurkanEmircanDursun/my-finance/actions/runs/46170510163)

Harici grup ve build bilgilerini API ile yönetmek için App Manager veya Admin etkisine sahip App Store Connect API anahtarı kullan. Yükleme için mevcut Developer anahtarı kullanılabilir. Apple'ın build işleme, şifreleme ve beta inceleme kontrolleri tamamlanır. Otomasyonda doğru build ve grup UUID'sini sabitle.

```bash
fastlane pilot distribute --app_identifier com.faraday.followfinance \
  --app_version 3.1.0 --build_number 35 --distribute_external \
  --groups "$MIZAN_EXTERNAL_GROUP_ID" --api_key_path "$MIZAN_ASC_API_KEY_JSON" \
  --changelog "$(cat store_release/google-play/tr-TR/changelogs/default.txt)"
```

Grup kimliğini harici grubun URL'sinden al. Xcode Cloud farklı bir build numarası atadıysa App Store Connect'te işlenen gerçek numarayı kullan. [Fastlane Pilot](https://docs.fastlane.tools/actions/pilot/), [App Store Connect Beta App Review API](https://developer.apple.com/documentation/appstoreconnectapi/beta-app-review-submissions)

## Firebase App Distribution

`my-finance-webapp-fd` Firebase projesinde iki kayıtlı uygulama doğrulandı. `Mizan Release QA` grubu için alias `mizan-release-qa`. Grup alias'ı verildiğinde CLI o gruba dağıtır ve mevcut üyelere bildirim gönderir. `--upload-only` sürümü test kullanıcısı atamadan yükler. Kullanılabilir CI kimliği için ADC ile `roles/firebaseappdistro.admin` yetkili hizmet hesabı kullan.

Mizan iOS için App Distribution etkin. İletişim adresi Mizan’ın yayındaki destek adresi. [iOS dağıtım paneli](https://console.firebase.google.com/project/my-finance-webapp-fd/appdistribution/app/ios:com.faraday.followfinance/releases)

GitHub Actions’ta `mizan-ios-firebase-v<SÜRÜM>-build-<NUMARA>` biçiminde açıklamalı etiket kullan. Etiket açıklamasının ilk satırına geçici RSA alıcı sertifikasının PEM dosyasını tek satır Base64 olarak koy. Özel anahtar yerel makinede kalır. Mac işi `Mizan Firebase Ad Hoc` ve `Mizan Share Firebase Ad Hoc` profillerini Apple API üzerinden alır, iki profilde aynı test cihazını doğrular ve IPA’yı sertifikaya şifreler. `mizan-firebase-encrypted-ipa` çıktısındaki `Mizan.ipa.p7m` dosyasını yerelde açıp Firebase CLI ile yükle. [3.1.0 (35) Ad Hoc çalışması](https://github.com/FurkanEmircanDursun/my-finance/actions/runs/46183924884)

```bash
firebase appdistribution:groups:list --project my-finance-webapp-fd
bash frontend/scripts/distribute-beta.sh artifacts/my-finance-3.1.0-android-release.apk --upload-only
bash frontend/scripts/distribute-beta.sh artifacts/my-finance-3.1.0-android-release.aab mizan-release-qa
bash frontend/scripts/distribute-beta.sh artifacts/ios-ad-hoc/Mizan.ipa mizan-release-qa
```

APK yüklemesi Play bağlantısı gerektirmez. AAB için Firebase projesi ile Play kaydını bağla ve Play Internal App Sharing koşullarını sağlamış ol. İki Android komutu alternatif paket yollarıdır. iOS için Apple Developer hesabına test cihazı UDID'lerini ekle ve her iki bundle'a uygun Ad Hoc profil kullan. Xcode arşivini Mac'te aşağıdaki komutla imzalı IPA'ya aktar. TestFlight IPA'sı, Firebase App Distribution cihaz kurulumu yerine TestFlight içindir.

```bash
export MIZAN_APPLE_TEAM_ID='APPLE_TEAM_ID'
bash frontend/scripts/export-ios-ad-hoc.sh /absolute/path/Mizan.xcarchive artifacts/ios-ad-hoc
```

Ortaya çıkan `.ipa` dosyasının gerçek adını dağıtım komutuna geçir. Dağıtım betiği [Türkçe sürüm notunu](google-play/tr-TR/changelogs/default.txt) otomatik ekler. Firebase App Distribution CLI kullanımı mağaza paketine App Distribution SDK'sı eklemez.

[Android CLI dağıtımı](https://firebase.google.com/docs/app-distribution/android/distribute-cli), [iOS CLI dağıtımı](https://firebase.google.com/docs/app-distribution/ios/distribute-cli), [iOS test cihazları](https://firebase.google.com/docs/app-distribution/register-additional-devices)

## Google Play Açık Test

1. [Play Console](https://play.google.com/console/) içinde Mizan kaydının incelemelerini, İçerik derecelendirmesi/IARC ve üretim erişimini kontrol et. Google'ın yeni kişisel hesap kuralı bu kayda uygulanıyorsa, kapalı testten en az 12 gerçek test kullanıcısının 14 gün kesintisiz katılımı ve onaylı üretim erişimi gerekiyor. Dahili test bu süreyi karşılamaz.
2. Açık Test açıldığında imzalı `artifacts/my-finance-3.1.0-android-release.aab` dosyasını yükle ya da aynı versionCode önceden yüklüyse mevcut App Bundle'ı kütüphaneden seç. [Türkçe sürüm notunu](google-play/tr-TR/changelogs/default.txt) kullan. Uygun ülke ve tester ayarlarını kontrol edip sürümü incelemeye gönder.
3. Play Developer API yetkisi olan CI'da `beta` track'ine taslak almak için aşağıdaki komutu çalıştır. Komut mağaza metnini veya görselleri güncellemez. İnceleme konsoldan başlatılır.

```bash
fastlane supply --package_name com.faraday.followfinance \
  --track beta --release_status draft --changes_not_sent_for_review true \
  --aab artifacts/my-finance-3.1.0-android-release.aab \
  --metadata_path store_release/google-play --skip_upload_metadata true \
  --skip_upload_changelogs false --skip_upload_images true --skip_upload_screenshots true
```

Otomasyon kimliğinin bu uygulama için gerekli Play Console izinleri ve Android Publisher API erişimi olmalı. Önceden yüklenen build için tekrar upload deneme, konsoldan mevcut paketi seç. Veri Güvenliği ve App access alanlarını ilgili dosyalardan güncelle.

[Google Play test gereksinimleri](https://support.google.com/googleplay/android-developer/answer/14151465), [Play Developer track adları](https://developers.google.com/android-publisher/tracks), [Fastlane Supply](https://docs.fastlane.tools/actions/upload_to_play_store/)
