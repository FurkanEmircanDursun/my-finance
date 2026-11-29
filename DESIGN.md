# Mizan tasarım sistemi

Mizan’da kullanıcı seçili dönemin dengesini Kokpit’te görür, kaydını ekler ve ekstre, bütçe veya analiz ayrıntısına ilgili ekrandan ulaşır. Mobil alt çubuk ve masaüstü yan gezinme aynı sıra ve dilde çalışır.

## Denetim ve ekran sahipliği

Önceki masaüstü Kokpit’i ile Ay Analizi aynı raporu ayrı yerleşimlerde sunuyordu. Mobil Kokpit, dört ana sekmeyi kartlarla yeniden listeliyordu. Analiz içinde ikinci bir portföy editörü, Harcama ve Plan içinde iki ayrı düzenli ödeme listesi vardı. Kart yönetimi ve ilk ekstre yükleme için çağrılmayan ekranlar bulundu. Giriş, hesap onayı ve güncelleme kapıları kendi çerçevelerini çiziyordu.

| Ekran | Birincil görev | Ayrıntılar |
| --- | --- | --- |
| Kokpit · `#/overview` | Seçili dönemin dengesini okumak ve işlem eklemek | Son işlemler, aylık limit durumu ve Ay Analizi bağlantısı |
| İşlemler · `#/transactions` | Kayıtları bulmak ve düzenlemek | Liste, takvim, kategori ve tür filtreleri, gelir veya gider ekleme. Liste konumu ve seçili takvim günü korunur. |
| Kartlar · `#/cards` | Kartları ve ekstreleri yönetmek | Kart detayı, ekstre yükleme, arşiv, ödüller ve hatırlatıcılar. Ekstre detayı hareketleri ve mutabakatı gösterir. |
| Plan · `#/future` | Bütçeyi ve gelecek ödemeleri yönetmek | Bütçe, Ödemeler ve Senaryo. `#/future/budget`, `#/future/payments` ve `#/future/scenario` bağlama uygun bölümü açar. |
| Analiz · `#/analysis` | Birden fazla aya yayılan değişimleri incelemek | Dönem karşılaştırması, ayrıntılı tablolar ve varlık geçmişi. Ay Analizi, Harcama detayları ve Varlıklar bu ekrandan açılır. |
| Ay Analizi · `#/overview-detail` | Seçili ayı incelemek | Günlük harcamalar, denge, içgörüler, dönem kayıtları ve örnek bütçe |
| Harcama detayları · `#/spending` | Giderin bileşimini ve işyerlerini incelemek | Kategori ve işyeri ayrıntıları, seçili dönem ile tüm geçmiş arasında geçiş, Plan’daki düzenli ödemelere bağlantı |
| Varlıklar · `#/assets` | Portföyü ve güncel değerlemeyi yönetmek | Varlık ekleme ve düzenleme, kurlar, kur çevirici ve dağılım |
| Ayarlar · `#/settings` | Tercihleri yönetmek | Tema, finansal referanslar, hedef, hesap, yerel güvenlik ve açılır gelişmiş gruplar |

Kayıt ekleme, ekstre yükleme ve filtreli işlem listeleri bağlamlarından aynı formu veya ayrıntı akışını açar. Geri düğmesi önceki ekran ve odak noktasına döner. Kayıt listesinin ana modları ve Plan bölümleri ikinci bir ekran kopyası oluşturmadan durumlarını korur. Kart ve ekstre kimlikli bağlantıları, önceki hash adresleri ve hesap silme giriş bağlantısı geçerlidir.

Giriş, hesap onayı, güncelleme ve hesap silme ortak erişim çerçevesini kullanır. Kurulum gerçek hesap ayarlarını, tanıtım ve örnek bütçe temsili verileri gösterir. Ekstre yükleme bir dosya seçimi ve inceleme akışıdır. Desteklenen biçimler, dosya bilgisi ve ikincil seçenekler gerektiğinde açılır.

## Görsel dil

Kokpit’in koyu orman yeşili hesap özeti, ürünün görsel odağıdır. Diğer ekranlarda ortam zeminleri, tek piksel ayraçlar ve yakın başlıklar sıralamayı kurar. Yükselti, kontrollerin birbirinden ayrılmasına ve geçici katmanların zeminden ayrışmasına yardım eder.

Semantik renk değişkenlerini `frontend/src/styles/tokens.css` tanımlar. Statik yasal sayfalar aynı renk rollerini kendi stil dosyasında kullanır.

| Rol | Açık | Koyu |
| --- | --- | --- |
| Uygulama zemini | Sisli nötr `#F7F8FA` | Gece mavisi `#0E1116` |
| Kaldırılmış yüzey | Kırık beyaz `#FDFDFE` | Kömür mavisi `#161B22` |
| İç yüzey | Sis grisi `#EDF0F4` | Koyu kaya `#11161D` |
| Ana metin | Mürekkep `#1B2430` | Gümüş beyazı `#E9EEF4` |
| İkincil metin | Arduvaz `#505F70` | Çelik grisi `#ACB8C7` |
| Ana eylem ve odak | Yeşim `#086C54` | Yumuşak yeşim `#65D6AA` |
| Başarı | `#146C4B` | `#73D6AA` |
| Uyarı | `#8A520D` | `#F2C579` |
| Hata veya kayıp | `#A83443` | `#F69AA5` |
| Kokpit özeti | Orman yeşili `#153B32` | Orman yeşili `#153B32` |

- DM Sans Variable, sistem yazı tipi yedeğiyle kullanılır. Başlıklarda yaklaşık 650, gövde ve yardımcı bilgide 400–500 ağırlık kullanılır. Rakamlar tablo hizalıdır. `MoneyValue` kesin tutarı ekran okuyucu için bir kez sunar.
- Boşluk dizisi 4, 8, 12, 16, 20, 24 ve 32 px. Mobil yatay kenar 16 px. Girdi köşesi 12 px, gruplu yüzey köşesi 18 px, Kokpit özeti köşesi 24 px. Kısa filtre ve gezinme göstergeleri yumuşak kenarlıdır.
- Normal metin için en az 4,5:1, durum ve odak göstergeleri için en az 3:1 kontrast hedeflenir. Aktif gezinme öğesi renk, çerçeve ve ağırlıkla görünür. Grafik açıklamaları ve sayısal tablolar aynı veriyi alternatif biçimde sunar.

## Eylemler ve durumlar

- Bir ekranın ana eylemi kısa bir fiille yazılır. İkincil eylemler ilgili kartın, listenin veya açılır alanın içinde yer alır. Yönetim formları Kartlar, Varlıklar, Plan ve Ayarlar çevresinde toplanır.
- Dokunma hedefi 44 × 44 px. Mobil çubuklar, tam ekran formlar ve ara katmanlar güvenli alanları hesaba katar. Kaydırma alanı klavye ve yakınlaştırmaya uyum sağlar. Etkileşim alanlarında kazara seçim azaltılır, kayıt metinleri ve alanlar seçilebilir kalır.
- Liste ve grafik yüklemeleri içerik ölçüsüne yakın iskeletlerle karşılanır. İşlem ekleme kaydı hemen gösterir ve Geri al eylemi sunar. Geri dönüşü zor silme işlemleri etkilenecek veriyi açıklayan bir onayla ilerler.
- Form hataları ilgili alana bağlanır. Başarısız gönderim ilk hataya odaklanır. Boş ekran, bağlama göre ilk kayıt, farklı dönem veya ilgili yönetim ekranına yol gösterir.
- Kısa kritik kararlar için `ConfirmDialog`, uzun form ve ayrıntılar için `FlowScreen` kullanılır. Masaüstünde diyalog, mobilde gezinme geçmişiyle bağlı tam ekran katman çalışır. Hareket azaltma tercihi geçişleri kısaltır veya kapatır.
