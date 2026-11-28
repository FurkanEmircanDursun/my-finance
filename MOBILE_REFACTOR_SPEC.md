# Mizan mobil refactor kapsamı

Kararlar 29 Kasım 2026 tarihinde onaylandı. Başlangıç sürümü 3.1.0 (35).

## Onaylanan kararlar

1. Kokpit, seçili dönemin **Net Harcama** ve **Gelirden Kalan** göstergelerini sunar. Gelir kaydı yoksa ikinci alandan **Gelir ekle** açılır. Gelirden kalan, kaydedilmiş gelir eksi net harcamadır.
2. Kokpit iki sütunda **İşlemler**, **Kartlar**, **Plan & Bütçe**, **Analiz**, **Varlıklar** ve **Ekstre Yükle** kısayollarını sunar. İşlem ekleme düğmesi üst çubukta kalır. Ana sekmeler mevcut beş hedefe bağlıdır.
3. Beş ana sekmede alt çubuk aynı konumda ve aynı bileşen olarak kalır. Detay ve formlar, çubuğun üzerini örten tam ekran yığına açılır. Geri dönüş aynı sekmeyi, odaklanılan eylemi, listeyi, aramayı, filtreleri ve kaydırma konumunu geri getirir. Alt çubuk ekran geçişiyle hareket etmez.
4. Sürüm **3.2.0**. Her Android ve iOS kanalındaki en yüksek yayımlanmış veya yüklenmiş build yeniden kontrol edilir. Build **36** veya gerekiyorsa daha yüksek ortak bir numara kullanılır. Android ve iOS Firebase **Mizan Release QA** grubuna, Android **Google Play Dahili Test**, iOS **TestFlight Dahili Test** kanalına yüklenir. GitHub Actions kullanılabilirliği kontrol edilir. Gerekirse Xcode Cloud veya hazır diğer iOS derleme yolu denenir.

## Gezinme ve ekranlar

- Web ve Capacitor mevcut hash rotalarını, kart ve ekstre bağlantılarını, tarayıcı geçmişini, Android geri tuşunu, hatırlatma bağlantılarını ve paylaşılan PDF kuyruğunu korur.
- Formlar, ekstre yükleme ve önizleme, liste ve bulgu detayları, bütçe, gelir, ödüller, arşiv, hesap, kart ve varlık düzenleme ekrana veya sayfa içi kontrollere taşınır. Kısa kritik onaylar ortalanmış diyalogdur.
- Aylık harcama dökümü, günlük ve kategori ayrıntıları, harcama alışkanlığı ve dönem önerileri Analiz'de erişilebilir. Bütçe ve taksitler Plan'da, dönem borcu ve ekstre mutabakatı Kartlar'da, portföy Varlıklar'da erişilebilir. İçgörüler, kurulum, örnek gezinme ve gizlilik açıklamaları ulaşılabilir kalır.
- Masaüstü çalışma alanı, klavye erişimi ve mevcut bilgi hiyerarşisi korunur. Mobilde güvenli alanlar, en az 44 × 44 px dokunma hedefleri, düzenlenebilir alanlar dışında seçilemeyen metin ve azaltılmış hareket tercihine uyum sağlanır.
- Finansal hesaplamalar, veri katmanı, Firebase eşitlemesi, mevcut veriler, oturum ve izin akışları, yedekler ve dosya işleme davranışı korunur.

## Doğrulama ve sürüm

TypeScript, üretim derlemesi ve mevcut testler çalıştırılır. Playwright 360 × 800, 390 × 844, 430 × 932 ve 1440 × 900 görünüm alanlarında gerçek uygulamayı sentetik hesapla açar. Görseller ve ölçümler Kokpit yüksekliğini, yatay taşmayı, metin seçimini, alt çubuk konumunu ve DOM kimliğini, tam ekran akışları ve geri dönüşteki liste durumunu gösterir. Başlangıç ölçümleri `output/playwright/mizan-mobile-baseline/results.json` dosyasındadır.

Playwright kabulü tamamlandıktan sonra imzalı APK, AAB ve iOS paketleri hazırlanır. Her kanalın durumu sağlayıcıdan doğrulanır. Sürüm notu, paket yolları, sürüm numaraları ve gerekirse hesap sahibinin tamamlayacağı adımlar `RELEASE_HANDOFF.md` dosyasına kaydedilir.
