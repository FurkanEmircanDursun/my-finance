# Neta mağaza görselleri

Türkçe setler uygulamanın giriş gerektirmeyen, etkileşimli örnek bütçesinden çekilir. Başka kişilere ait hesap, kart, ekstre, bildirim ve tanımlayıcılar görsellerde yer almaz. Daha geniş bir set için ayrı inceleme hesabında yalnız sentetik işlemler ve [örnek PDF](mizan-ornek-ekstre.pdf) kullanılır.

## App Store

- iPhone 6,9 inç için 1320 × 2868 ve iPad Pro 13 inç için 2064 × 2752 portre. iPad seti gerekli çünkü uygulama iPad'i destekliyor. JPEG veya PNG yüklenebilir. [Apple ekran görüntüsü özellikleri](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/)
- iOS yayın etiketinde veya `capture_store_media` seçeneğiyle çalışan [CI adımı](../.github/workflows/mizan-ios-beta.yml), örnek bütçeyi simülatörlerde açar ve yerleşik ekran yakalamayı kullanır. Başarılı çalıştırmanın Türkçe dosyaları `neta-app-store-screenshots-tr` arşivinde bulunur. İlk çalıştırmada ölçüleri ve içeriği gözden geçir.
- Mağaza ikonu, derlemenin içindeki [1024 × 1024 opak Neta simgesidir](../frontend/ios/App/App/Assets.xcassets/AppIcon.appiconset/Mizan-AppIcon-1024.png).

## Google Play

- Telefon ekran görüntüleri için en az iki dosya gerekir. Mağaza önerilerine uygun geniş set dört adet 1080 × 1920 görsel kullanır. Ekran görüntüsü ve özellik grafiği alfa kanalı olmadan, uygulama simgesi alfa kanallı PNG olarak kaydedilir. [Google Play görsel özellikleri](https://support.google.com/googleplay/android-developer/answer/9866151)
- Mağaza simgesi, uygulamada kullanılan [özgün Neta işaretinin](../frontend/public/mizan-assets.provenance.json) tam taşmalı Google Play uyarlamasıdır. Özellik grafiği 1024 × 500 boyutundadır.
