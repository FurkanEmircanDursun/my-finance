# Neta mağaza görselleri

Türkçe setler uygulamanın giriş gerektirmeyen, etkileşimli örnek bütçesinden çekilir. Başka kişilere ait hesap, kart, ekstre, bildirim ve tanımlayıcılar görsellerde yer almaz. Daha geniş bir set için ayrı inceleme hesabında yalnız sentetik işlemler ve [örnek PDF](mizan-ornek-ekstre.pdf) kullanılır.

## App Store

- iPhone 6,9 inç için 1320 × 2868 ve iPad Pro 13 inç için 2064 × 2752 portre. iPad seti gerekli çünkü uygulama iPad'i destekliyor. JPEG veya PNG yüklenebilir. [Apple ekran görüntüsü özellikleri](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/)
- Yayın QA etiketiyle veya `capture_store_media` seçeneğiyle çalışan [CI adımı](../.github/workflows/mizan-ios-beta.yml) örnek bütçeyi simülatörlerde açar ve yerleşik ekran yakalamayı kullanır. [42 çekimi](https://github.com/FurkanEmircanDursun/my-finance/actions/runs/47701321696) aynı iOS uygulama kaynaklarından alınan iki doğrulanmış JPEG üretti. Dosyalar `neta-app-store-screenshots-tr` arşivinden alındı ve 42’nin App Store gönderimine yüklendi.
- [iPhone 6,9 inç](app-store/tr-TR/iphone-69/01-ornek-butce.jpg) SHA-256 `3b3fd0d51133117adadd481ebc40d1cfaac537dc1793b36726e5b7eba80baa79`.
- [iPad 13 inç](app-store/tr-TR/ipad-13/01-ornek-butce.jpg) SHA-256 `fd4f9e489c009d9e9bab505438c175fbe95259bdac60c0e116cad899aecbafaf`.
- Mağaza ikonu, derlemenin içindeki [1024 × 1024 opak Neta simgesidir](../frontend/ios/App/App/Assets.xcassets/AppIcon.appiconset/Mizan-AppIcon-1024.png).

## Google Play

- Telefon ekran görüntüleri için en az iki dosya gerekir. Mağaza önerilerine uygun geniş set dört adet 1080 × 1920 görsel kullanır. Ekran görüntüsü ve özellik grafiği alfa kanalı olmadan, uygulama simgesi alfa kanallı PNG olarak kaydedilir. [Google Play görsel özellikleri](https://support.google.com/googleplay/android-developer/answer/9866151)
- [Telefon seti](google-play/tr-TR/images/phoneScreenshots/) imzalı Neta 4.0.0 (42) APK'sından, Android 14 Pixel 2 profilinde yerel çözünürlükte çekildi. APK SHA-256 değeri `a07c4b6757fb2d9a1275a49ce694e5f452abcc16e3f144b70f72565007e16199`. Dört dosya 1080 × 1920, sRGB, 24 bit PNG. Neta'nın hesap gerektirmeyen örnek bütçe ve nakit akışı ekranları incelenerek değerlerin sentetik olduğu doğrulandı.
- [Mağaza simgesi](google-play/tr-TR/images/icon.png), uygulamada kullanılan [özgün Neta işaretinin](../frontend/public/mizan-assets.provenance.json) tam taşmalı Google Play uyarlamasıdır. [Özellik grafiği](google-play/tr-TR/images/featureGraphic.png), 1024 × 500 boyutundadır. ImageGen ile üretilen yazı ve arka planın üzerine çalışan Neta'nın Türkçe, sentetik örnek bütçe görünümü yerleştirildi.

| Görsel | Türkçe alternatif metin |
| --- | --- |
| Özellik grafiği | Neta'nın etkileşimli örnek bütçesi bir aylık gelir, gider ve kalan tutarı gösteriyor. |
| Örnek bütçe | Örnek gelir, günlük gider, fatura ve kira dağılımı ile ay sonunda kalan tutar. |
| Nakit akışı | Örnek maaş ve ek gelirin kira, market, yemek, abonelik ve ay sonunda kalan tutara dağılımı. |
| Harcama limiti | Örnek geliri, kirayı ve limiti değiştirince bütçede kalan pay güncelleniyor. |
| Harcama kategorisi | Örnek bütçe grafiğinde günlük gider dilimi, tutarı ve yüzdesi seçili. |
