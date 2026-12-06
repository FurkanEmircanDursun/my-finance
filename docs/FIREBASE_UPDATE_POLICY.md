# Neta güncelleme ve performans servisleri

## Güncelleme davranışı

`UpdateGate`, iOS’ta `CFBundleVersion` ve Android’de `versionCode` değerini `App.getInfo().build` ile okur. Her platformun etkinleştirme anahtarı, minimum derlemesi, mağaza URL’si ve Türkçe açıklaması ayrıdır. Web güncellemesi için `__APP_VERSION__` ve mevcut semantik sürüm parametreleri kullanılır. [Capacitor App API](https://capacitorjs.com/docs/apis/app)

| Parametre | Android | iOS |
| --- | --- | --- |
| Etkinleştirme | `force_update_enabled_android` | `force_update_enabled_ios` |
| Minimum derleme | `min_required_build_android` | `min_required_build_ios` |
| Mağaza URL’si | `force_update_url_android` | `force_update_url_ios` |
| Açıklama | `force_update_message_android` | `force_update_message_ios` |

İki anahtarın varsayılanı `false`, minimum derlemelerin varsayılanı `0` değeridir. Zorunlu akış yalnızca Neta’nın aşağıdaki resmî mağaza adreslerini kabul eder. Türkçe, uygulamanın desteklediği dildir. Boş mesajda uygulama içindeki Türkçe metin gösterilir.

- [Google Play](https://play.google.com/store/apps/details?id=com.faraday.followfinance)
- [App Store](https://apps.apple.com/app/id6838442964)

Etkin minimum derlemenin altındaki kurulumda tam ekran güncelleme görünür. Android geri düğmesi ekranı kapatmaz. Kurulu derleme eşik değerine ulaştığında uygulama açılır. Önerilen güncellemeler mevcut semantik sürüm politikasını kullanır. Ertelenen öneri 24 saat sonra yeniden gösterilebilir.

Bağlantı kesilirse son doğrulanmış ayar kullanılır. İlk açılışta geçerli ayar bulunamazsa uygulama yerel verilerle açılır. Bozuk eşik veya yanlış mağaza adresi geçerli ayarın yerini almaz. Acil kapatma anahtarı `false` olarak alındığında diğer zorunlu güncelleme alanlarının içeriğinden bağımsız olarak uygulanır.

SDK açılışta Remote Config’i alır ve etkinleştirir. SDK önbellek süresi bir saat, istek zaman aşımı sekiz saniyedir. `onConfigUpdate` geçerli değişiklikleri uygulama açıkken de etkinleştirir. Mağazadan dönüşte kurulu derleme yeniden okunur. Kilit ekranındaki **Yeniden kontrol et** ile kilitliyken ağa veya uygulamaya dönüş, SDK’nın bir saatlik önbellek süresini beklemeden yeni ayar ister. [Firebase yükleme stratejileri](https://firebase.google.com/docs/remote-config/loading)

## Mobil yayında etkinleştirme

1. Sayısal mobil eşik desteği Neta **4.0.0 (41)** ile başlar. Önceki kurulumlar yeni derleme alanlarını okuyamaz.
2. Önce iki anahtarı da kapalı tutarak parametreleri ekle. Canlı şablonu indir. Mevcut parametreleri, koşulları, kişiselleştirmeleri ve dağıtımları koruyarak sekiz yeni parametreyi birleştir. Firebase REST API’de `validate_only=true` ile doğrula, eşleşen `If-Match` ETag ile yayımla ve şablonu yeniden oku. [Firebase şablon doğrulama ve yayınlama](https://firebase.google.com/docs/remote-config/automate-rc)
3. Hedef derlemeyi her platformda mağazadan yükleyip etkilenen bölgelerdeki kullanılabilirliği doğrula. Google Play kademeli dağıtımı tamamlanana kadar Android anahtarını kapalı tut. iOS için hedef sürümün etkilenen bölgelerde elle indirilebilir olduğunu doğrula. Erişimi doğrulanan platformun eşiğini ve anahtarını ayrı ayrı güncelle.
4. Acil durumda ilgili anahtarı `false` olarak yayımla. Ayarı yeniden alan kilitli cihazın açıldığını doğrula.

Yerel test matrisi düşük, eşik ve üst derlemeleri, iOS ve Android ayrımını, yanlış mağaza adresini, önbelleksiz çevrimdışı açılışı, çevrimdışı önbelleği, mağazadan dönüşü ve acil kapatmayı kapsar. Fiziksel cihazdaki mağaza açılışı ile mağaza hesabının hedef derlemeyi indirebildiği ayrı doğrulamalardır.

## Önceki Remote Config yayınları

14 Kasım 2026 tarihinde `my-finance-webapp-fd` için başlangıç şablonu `{}` olarak okundu. Kullanıcının açık yayın onayından sonra, yayından hemen önce tekrar okunarak başka bir ayar bulunmadığı doğrulandı. `remoteconfig.template.json`, Firebase CLI 15.36.0 ile yalnız Remote Config hedeflenerek yayınlandı. Sürüm geçmişi **1**, yayın zamanı **2026-11-14 11:01:33 UTC**; tekrar indirilen şablonda altı parametrenin tamamı yerel adayla aynıydı. Kanıt özeti: `output/qa/mizan-2.6/remoteconfig-receipt.json`.

İlk yayındaki template zorunlu güncellemeyi açmadı: minimum `0.0.0`, son sürüm `2.6.0` ve güncelleme adresi mevcut web Hosting adresiydi.

14 Kasım 2026 **12:19:18.764846 UTC** tarihinde yayınlanan **2** numaralı template, yalnız `latest_version` değerini `2.7.0` olarak güncelledi. Yayın öncesi ve sonrası okuma, diğer parametrelerin korunduğunu doğruladı. O yayının kanıtları `output/qa/analysis-session/remoteconfig-before.json`, `remoteconfig-after.json` ve `remoteconfig-version.json` altındadır.

PDF paylaşımı/güvenlik yayınıyla son sürüm **2.8.0** oldu. `output/qa/pdf-share-security/remoteconfig-before.json` ve `remoteconfig-after.json` karşılaştırması, yalnız `latest_version` parametresinin değiştiğini doğrular. Güncel minimum `0.0.0`, web adresi `https://my-finance-webapp-fd.web.app`; Android/iOS URL alanları boştur. Zorunlu güncelleme açılmadı. Mobil mağaza bağlantıları gerçekten yayınlandığında platform alanlarından yönetilir; henüz bir mağaza yayını varmış gibi davranılmaz.


## İsteğe bağlı performans ölçümü

Firebase Performance Monitoring, ayrı ve cihazda saklanan bir onayla açılır. Mevcut Analytics onayı performans ölçümünü kendiliğinden açmaz. `DiagnosticsSettings` ekranı bu tercihi kullanıcıya açıkça sunar.

Otomatik sayfa ve HTTP/URL izleri kapalıdır. Servis yalnız `screen_render`, `statement_parse`, `quote_refresh`, `update_check` ve `backup_export` adlarıyla süre kaydedebilir. Tutar, işlem açıklaması, dosya adı, kart, hesap, URL veya hata yığını için parametre alanı yoktur. Onayın geri alınması yeni ölçümü hemen durdurur. SDK ya da ağ hatası temel işlemi durdurmaz.

Kurulu Performance SDK, özel izlere de kendi belgesinin adresini ekler. Bu nedenle SDK finans ekranında başlatılmaz: sabit `/diagnostics.html` belgesinde, referrer olmadan çalışan gizli iframe yalnızca izinli işlem adı ve sınırlı süre alır. Belge sorgu/fragment içerirse çalışmaz; mesajlarda kaynak pencere, origin, kanal ve alanlar doğrulanır. İzin geri çekildiğinde iframe ve içindeki SDK kuyruğu kaldırılır. Gerçek kurulu SDK serializer testi ve tarayıcıdaki kart detayı geçişi, ölçülen belge adresinin kart kimliği içermediğini doğruladı. Standart Firebase kurulum, cihaz ve bağlantı metadata'sı performans servisinin parçasıdır; canlı panel alımı ayrıca doğrulanır.

Web Analytics özel olayları sabit `page_location`, boş `page_referrer` ve genel `page_title` kullanır. Ekran isimleri kapalı bir listedendir; finansal detaylar olay API'sinin parametreleri olarak kabul edilmez.

Bu katman Web SDK ile süre ölçer; native Crashlytics yerine geçtiği iddia edilmez. Gerçek native çökme raporlaması ayrıca Crashlytics eklentisi/Gradle kurulumu ve cihazdan doğrulama gerektirir. Canlı Firebase paneline olayların ulaştığı yalnız yerel testlerden çıkarılamaz.

## Kaynaklar

- [Remote Config Web API](https://firebase.google.com/docs/reference/js/remote-config)
- [Remote Config yükleme stratejileri](https://firebase.google.com/docs/remote-config/loading)
- [Performance Monitoring Web kurulumu](https://firebase.google.com/docs/perf-mon/get-started-web)

Yerel SDK tipleri Firebase JS `12.18.0` altında `@firebase/remote-config` `0.9.2` ve `@firebase/performance` `0.7.14` için ayrıca kontrol edilmiştir.
