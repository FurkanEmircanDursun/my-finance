# Neta App Store içerik hakları dosyası

## Neta 4.0.0 yayın incelemesi · 6 Aralık 2026

### Marka ve mağaza medyası

- Neta işareti projede üretilmiş `frontend/public/favicon.svg` çizimidir. Kaynak kaydı dış görsel kullanılmadığını belirtir. Aynı işaret iOS ve Android uygulama ikonlarına ve açılış varlıklarına dönüştürülür. Bu kayıt, Neta adının tescil durumuna ilişkin bir beyan içermez. [Görsel kaynak kaydı](../frontend/public/mizan-assets.provenance.json) · [Simge üretimi](../frontend/scripts/generate-ios-brand-assets.mjs)
- Kaynak ağacındaki eski banka SVG'leri 4.0.0 arayüzüne içe aktarılmıyor ve denetlenen web/Android paketinde yer almıyor. Banka adları kart veya desteklenen PDF biçimini tanımlayan metin olarak kullanılıyor. İnceleme PDF'i ve mağaza örnek bütçesi sentetik. Ekran görüntüleri gerçek kullanıcı, banka logosu veya hesap kimliği içermeyen örnek bütçe akışından alınır. [Mağaza görselleri](../store_release/MEDIA.md) · [Sentetik inceleme ekstresi](../store_release/mizan-ornek-ekstre.pdf)
- Uygulamadaki Geist fontu OFL-1.1 lisanslı bağımlılıktır. [Geist lisansı](https://github.com/vercel/geist-font/blob/main/OFL.txt)

### Kur ve metal verileri

Neta 4.0.0, USD ve EUR için doğrudan ECB'nin kamuya açık `EXR` serilerinden aynı tarihli USD/EUR ve TRY/EUR gözlemlerini alır. EUR/TRY doğrudan gözlem, USD/TRY ise TRY/EUR gözleminin USD/EUR gözlemine bölünmesiyle hesaplanan çapraz kurdur. Varlıklar ekranı kaynağı, referans tarihi ve çapraz kur yöntemini açıklar. ECB doğru aktarım, kaynak atfı ve yapılan dönüşümlerin açıklanması koşuluyla bilgilerin yeniden kullanımı ve dağıtımına izin verir. [ECB telif ve kullanım koşulları](https://www.ecb.europa.eu/services/using-our-site/disclaimer/html/index.en.html) · [ECB kur tablosu](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html) · [Kaynak istemcisi](../frontend/src/platform/rates.ts)

Altın ve gümüş için kullanıcı miktar ve isteğe bağlı birim fiyat girer. Yeni değerlemeler yalnızca ECB döviz oranları veya kullanıcının girdiği tutarlardan hesaplanır. 4.0.0 önceki kur önbelleğini güncel fiyat için kullanmaz. Depolanmış geçmiş değerlemeleri, kaynak bilgileri ve önceki yedek biçimiyle okumaya devam eder. Önceki sağlayıcılardan kalmış geçmiş kayıtlar yedek/eşitleme uyumluluğu kapsamında korunur. Bu eski kayıtların muhafazası ve mevcut kullanıcıya geri verilmesi için kullanım dayanağı ayrıca değerlendirilir. [Değerleme geçmişi](../frontend/src/domain/assetsHistory.ts) · [Yedekleme](../frontend/src/store/backup.ts)

### Önceki sağlayıcılar ve saklanan kayıtlar

| Kaynak | Doğrulanan koşul | 4.0.0 için gereken kanıt |
| --- | --- | --- |
| Truncgil Finans | Ürün ve geliştirici belgeleri açık API erişimini anlatıyor. | Uygulama içinde gösterim, ilgili dağıtım bölgeleri ve kullanıcı yedeği/eşitlemesi kapsamına ilişkin kullanım dayanağı. [Geliştirici planı](https://www.truncgil.com/urun-hizmet/truncgil-finance) |
| Frankfurter | Yazılım MIT lisanslı. Veri kullanım koşulları ilgili kaynak kuruluşuna bağlı. | Kullanılan döviz ve metal serileri ile bu serilerin gösterim, eşitleme ve dışa aktarma koşulları. [Frankfurter koşulları](https://frankfurter.dev/license/) |
| ExchangeRate-API | Açık API, atıflı kur dönüşümü ve önbelleğe izin veriyor. Veri yeniden dağıtımını yasaklıyor. | Sayısal oranların geçmiş ve yedek içindeki kullanımı için yazılı kapsam doğrulaması veya bu veri akışını kullanmayan bir derleme. [Açık API](https://www.exchangerate-api.com/docs/free) · [Kullanım şartları](https://www.exchangerate-api.com/terms) |

App Store Connect'teki içerik hakkı yanıtı dağıtılacak derleme, dağıtım bölgeleri ve eldeki kullanım hakları üzerinden verilir. Yukarıdaki güncel ECB koşulları ve eski kullanıcı kayıtlarının durumu beyanı değerlendirirken esas alınır. [Apple içerik hakları alanı](https://developer.apple.com/help/app-store-connect/reference/app-information/app-and-compliance-information/)

## Mizan 3.2.1 (38) inceleme kaydı

- Truncgil, açık API ve mobil finans entegrasyonunu belgeliyor. İncelenen sayfalarda verinin App Store dağıtım bölgelerinde yayımlanması ve kur geçmişinin yedekle dışa aktarılması için açık lisans metni bulunamadı. [Truncgil ürün ve geliştirici planı](https://www.truncgil.com/urun-hizmet/truncgil-finance) · [API belgeleri](https://finance.truncgil.com/docs)
- Frankfurter, yazılımın MIT lisansı ile kur verisinin kaynak koşullarını ayrı açıklıyor. Mizan USD bazında TRY, EUR, XAU ve XAG karma serilerini kullanıyor. Seri koşulları ilgili veri sağlayıcılarına bağlı. [Frankfurter veri koşulları](https://frankfurter.dev/license/) · [Karma seri yöntemi](https://frankfurter.dev/methodology/)
- ExchangeRate-API açık uç noktası atıfla kur dönüşümüne ve son kullanıcı önbelleğine izin veriyor. Mizan ise aylık değerleme satırlarına kaynak ve sayısal birim kuru ekliyor. Bu satırlar hesap eşitlemesine ve JSON yedeğine girebiliyor. Bu kullanıma yeniden dağıtım yasağının uygulanmadığını doğrulayan sağlayıcı açıklaması bulunamadı. [Açık uç nokta](https://www.exchangerate-api.com/docs/free) · [ExchangeRate-API koşulları](https://www.exchangerate-api.com/terms)

App Store Connect, içerik haklarını her dağıtım bölgesi için soruyor. Mevcut kod ve kamusal koşullar birlikte değerlendirildiğinde **gerekli haklara sahibim** beyanı için açık kalan kapsam bulunuyor. [Apple içerik hakları gerekliliği](https://developer.apple.com/help/app-store-connect/reference/app-information/app-and-compliance-information/)

## Mizan 3.1.0 inceleme kaydı

Kart ve ekstre arayüzü genel simgeler ve metin etiketleri kullanır. Banka adları yalnızca kartı, kullanıcı kaydını ve desteklenen belge biçimini tanımlar. Önceki sürümdeki banka logo envanteri aşağıda geçmiş kayıt olarak durur. Kur ve metal fiyatı sağlayıcılarının veri koşulları, atıf metinleri, önbellek ve dışa aktarım kapsamı üçüncü taraf incelemesinin parçasıdır. App Store Connect içerik hakları beyanı için geçerli kayıt sahibinin elindeki izin ve kullanım dayanakları esas alınır. [Güncel mağaza inceleme notu](../store_release/REVIEW_AND_TESTFLIGHT.md) · [Veri kaynakları](ASSET_DATA_SOURCES.md) · [Apple fikri mülkiyet kuralları](https://developer.apple.com/app-store/review/guidelines/#intellectual-property)

## 2.9.3 geçmiş kaydı

**Uygulama** Mizan: Bütçe ve Ekstre 2.9.3 (29), `com.faraday.followfinance`  
**Dağıtım bölgesi** Türkiye  
**Durum** İçerik envanteri hazır. Hak dayanağı denetimi ve App Store Connect gönderimi bekliyor.

## Apple inceleme notu taslağı · 2.9.3 geçmiş kaydı

> Mizan is an independently developed personal budgeting and bank statement tracking app. Bank names and logos identify the banks associated with user-entered cards or imported statements. Mizan does not act on behalf of those banks or imply affiliation. The Assets screen uses third-party reference rates to estimate the value of user-entered assets and identifies its data sources. Mizan does not execute trades, process payments, or connect to bank accounts. Supporting rights or applicable usage terms will be supplied where required.

Bu metin uygulamanın kullanımını açıklar. App Store Connect’teki **Content Rights** seçeneği ayrıca gerekli kullanım haklarının ya da izin dayanağının varlığını beyan eder. [Apple App Information](https://developer.apple.com/help/app-store-connect/reference/app-information/app-information/) · [Apple App Review Guidelines §5.2](https://developer.apple.com/app-store/review/guidelines/#intellectual-property)

## Kaynaklar ve doğrulama

- **Banka işaretleri · 2.9.3.** Bu sürüm, `frontend/src/assets/banks/` altındaki SVG dosyalarını kart ve ekstre ekranlarında banka tanımlamak için kullanıyordu. Kaynaklar sabitlenmiş SVG arşivi ve Garanti BBVA’nın kendi sitesiydi. [Proje logo kaynak kaydı](RELEASE_2_9.md)
- **Truncgil Finans.** Sağlayıcı anahtarsız geliştirici planı ve mobil finans kullanım örnekleri yayımlıyor. Mizan’ın ilgili veri alanlarını uygulama içinde göstermesine ilişkin varsa ek koşullar ve izin kapsamı dosyalanmalı. [Truncgil Finans geliştirici planı](https://www.truncgil.com/urun-hizmet/truncgil-finance)
- **Frankfurter.** Servis ticari kullanımı açıklıyor. Karışık oranlar ile tekil kaynak verileri için farklı koşullar belirtiyor. İlgili döviz ve metal oranlarının hangi kaynak koşullarına tabi olduğu doğrulanmalı. [Frankfurter kullanım koşulları](https://frankfurter.dev/license/)
- **ExchangeRate-API.** Açık uç nokta atıfla kişisel ve ticari kur dönüşümü ile önbelleğe izin veriyor ve yeniden dağıtımı yasaklıyor. Mizan Varlıklar ekranında sağlayıcının atıf bağlantısı bulunuyor. Dışa aktarma ve tarihsel değerleme akışlarının koşullarla uyumu hak dosyasında netleştirilmeli. [ExchangeRate-API açık uç nokta koşulları](https://www.exchangerate-api.com/docs/free)

Hak dayanağı kayıt altına alındığında App Store Connect → **App Information → Content Rights** alanında üçüncü taraf içerik bulunduğunu ve gerekli hakların mevcut olduğunu belirten seçenek kullanılabilir.
