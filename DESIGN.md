# Mizan tasarım sistemi

Mizan 3.2 • Mobil çalışma alanı ve masaüstü finans görünümü

## Görsel yaklaşım

Mizan, ayın finansal durumunu bir bakışta okunur kılar. Anlamlı tutarlar, düz ve sakin yüzeyler ile kısa eylem etiketleri hiyerarşiyi kurar. Var olan M monogramı, Mizan’ın yeşim vurgusu ve Türkçe sayı gösterimi marka kimliğini taşır.

### Mobil finans uygulamaları

- **Papara.** Her kart önizlemesi tek nesneye odaklanıyor. Kart seçimi, özellikler ve ana eylem farklı gruplarda. Mizan’da aynı odak ilkesi, ekstre inceleme ve kayıt düzenleme gibi akışların kendi başlığına ve ekranına sahip olmasıyla uygulanır. Ana sayfadaki varlıklar ve harcama grafikleri kendi gezinme hedeflerine açılır. [Papara Google Play ekranları](https://play.google.com/store/apps/details?hl=tr&id=com.mobillium.papara) · [Papara Card](https://www.papara.com/card)
- **Juzdan.** Açık, yuvarlatılmış kartlardan oluşan bilgi alanı ve ikonla etiketi birleştiren alt gezinme görülüyor. Program görünümünde ana puan toplamı, yan göstergeler ve ana eylem ağırlıkla ayrılıyor. Mizan’da benzer bilgi hiyerarşisi, iki ana gösterge ve beş eşit sekme ile uygulanır. [Juzdan Google Play ekranları](https://play.google.com/store/apps/details?hl=tr&id=com.akbank.android.apps.axess) · [Akbank Juzdan](https://www.akbank.com/dijital-bankacilik/juzdan)
- **BonusFlaş.** Ana ekran, kart özeti çevresinde sık kullanılan eylemleri aynı hizada sunuyor. QR ödemesi kendine ayrılmış, başlıklı bir ekran olarak gösteriliyor. Mizan bunu 2 × 3 modül ızgarası, tek dokunuşla erişim ve bağlama bağlı tam ekran akışlarla uygular. [BonusFlaş Google Play ekranları](https://play.google.com/store/apps/details?hl=tr&id=com.garanti.bonusapp) · [Garanti BBVA BonusFlaş](https://www.garantibbva.com.tr/kartlar/bonusflas)

Mağaza ekranları statiktir. Hareket süreleri, güvenli alanlar ve çubuğun geri dönüş davranışı Mizan’ın kendi uygulama kurallarıdır.

## Renk ve derinlik

Açık, koyu ve sistem seçimi korunur. Semantik CSS değişkenlerinin kaynağı `frontend/src/styles/tokens.css` dosyasıdır.

| Rol | Açık | Koyu |
| --- | --- | --- |
| Uygulama zemini, `--bg` | Sisli nötr `#F7F8FA` | Gece mavisi `#0E1116` |
| Kart ve çubuk, `--bg-raised` | Kırık beyaz `#FDFDFE` | Kömür mavisi `#161B22` |
| Öne çıkan yüzey, `--bg-elevated` | Açık gri `#F1F4F7` | Kurşun mavisi `#1E252E` |
| Girdi ve liste kuyusu, `--bg-sunken` | Sis grisi `#EDF0F4` | Koyu kaya `#11161D` |
| Ana metin, `--text` | Mürekkep `#1B2430` | Gümüş beyazı `#E9EEF4` |
| İkincil metin, `--text-muted` | Arduvaz `#505F70` | Çelik grisi `#ACB8C7` |
| Yardımcı metin, `--text-faint` | Kurşun `#5D6C7A` | Çelik `#96A5B6` |
| Ana eylem ve odak, `--accent` | Yeşim `#086C54` | Yumuşak yeşim `#65D6AA` |
| Başarı, `--positive` | `#146C4B` | `#73D6AA` |
| Uyarı, `--warning` | `#8A520D` | `#F2C579` |
| Hata veya kayıp, `--negative` | `#A83443` | `#F69AA5` |

Hafif çizgiler küçük grupları ayırır. Kart, zeminden tonal ayrım ve `--shadow-card` gölgesiyle yükselir. Üst katmanlar daha belirgin gölgeyi kullanır. Aktif sekme yeşime ek olarak şekil ve etiket ağırlığıyla ayrılır. Grafikte kategori ayrımı renk, etiket ve erişilebilir sayısal tabloyla sağlanır. Altın tonu ödül ve emtia gibi veri anlamı taşıyan yerlerle sınırlı kalır. Metin normal boyutta en az 4,5:1 kontrast hedefler. Etkileşimli kenar ve odak halkaları en az 3:1 hedefler.

## Tipografi ve ölçü

- DM Sans Variable, sistem fontları yedeğiyle kullanılır. Başlıklar 600–700, gövde 400–500 ağırlığındadır. Finansal rakamlar tablo hizalıdır. `MoneyValue` para birimini ve kuruşları ekran okuyucuyla birlikte ifade eder.
- Mobil ekran başlığı 24–28 px, ana KPI 30–36 px, kart etiketi 14–16 px, yardımcı metin 12–14 px. Minimum dokunma alanı 44 × 44 px.
- Boşluk dizisi 4, 8, 12, 16, 20, 24 ve 32 px. Mobil yatay kenar 16 px, Kokpit kart aralığı 12 px. Girdi köşesi 12 px, kart köşesi 18 px, özet köşesi 24 px. Kısa filtreler pill biçimindedir.
- Kokpit kartları için özgün, gömülü SVG çizimleri kullanılır. Ortak 64 × 48 görüş alanına yakın ölçü, 1,5–2 px yuvarlatılmış çizgi, sol üstten hafif aydınlanan katmanlar ve yeşim–nötr iki tonu kullanılır. Altı çizim işlemi, kartı, planı, analizi, varlığı ve ekstre yüklemeyi çağrıştırır. Başlığı tekrar eden çizim dekoratiftir. Harici dosya bağımlılığı yoktur.

## Bileşenler ve düzen

- Mobil yerleşim 800 px’in altında, masaüstü rayı 800 px ve üstünde açılır. Kokpit’te bir özet yüzeyi ve üç sıra halinde altı modül bulunur. Ekran bütçesi üst ve alt çubuklar ile güvenli alanlardan sonra hesaplanır. Standart üç test boyutunda kartlar kaydırmadan görünür. Klavye, büyütme ve çok kısa ekranlarda içerik erişilebilir biçimde kaydırılabilir.
- Üst çubuk dönem, arama, tutar gizliliği, hesap, ayarlar ve işlem eklemeyi erişilebilir tutar. Alt çubuk **Kokpit**, **İşlemler**, **Kartlar**, **Plan** ve **Analiz** sekmelerini içerir. Masaüstünde daha açıklayıcı etiketler kullanılır.
- Detay ve form katmanı güvenli alan içine yerleşen geri düğmesi ve kısa başlıkla açılır. Yatay giriş animasyonu 240 ms, basılma 120 ms ve 0,97 ölçek kullanır. Hareket azaltma tercihi bu hareketleri kaldırır. Odak sırası ve liste konumu geri dönüşte geri yüklenir.
- Dönem, kategori, analiz görünümü ve işlem türleri mümkün olduğunda sayfa içinde segmentler veya kaydırılabilir pill gruplarıyla seçilir. Uzun içerik ve formlar kendi ekranında kayar. Kısa kritik onaylar ortalanmış diyalogla, odak yönetimi ve Escape desteğiyle açılır.
- Mobil metinler seçime ve uzun basma menüsüne kapalıdır. Metin alanları ve düzenlenebilir içerikler seçilebilir. Kopyalanması gereken bilgiler açık bir kopyala eylemi ve kısa bir durum mesajı sunar. Masaüstünde klavye ile gezinme ve doğal seçim desteklenir.
- Finansal uyarılar, gizlilik, bağlantı hataları, boş ve yükleniyor durumları kendi görevine yakın durur. Gizlilik kipi yeni tutarlar ve grafikler için de geçerlidir.
