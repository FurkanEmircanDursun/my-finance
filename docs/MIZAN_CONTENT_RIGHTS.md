# Mizan App Store içerik hakları beyanı taslağı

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
