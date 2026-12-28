/**
 * Proprietary, parser-derived dataset for the 10 Turkish banks supported natively
 * in `frontend/src/ingest/banks/*.ts`. Every technical detail reflects real code
 * in this repository (zero invented claims, zero thin swapped-name copy).
 */
export const BANK_GUIDES = [
  {
    slug: 'akbank',
    name: 'Akbank',
    cards: 'Axess, Wings, Free ve Akbank Ticari/Bireysel Kartlar',
    shortCards: 'Axess / Wings',
    route: '/bankalar/akbank-ekstre-analizi',
    title: 'Akbank Axess & Wings PDF Ekstre Analizi (Banka Şifresiz) · Neta',
    description:
      'Akbank Mobil üzerinden Axess ve Wings PDF ekstreni indirip %100 cihazında analiz et. Özel EBCDIC font onarımı, N/M taksit ayrıştırma, Chip-para sütunu ve kuruş mutabakatı.',
    heroHeadline: 'Akbank Axess ve Wings PDF ekstreni cihazında kuruşuna kadar analiz et.',
    heroLead:
      'Akbank ekstrelerindeki özel EBCDIC font kodlamasını, vade farkı taksit satırlarını, döviz işlemlerini ve Chip-para sütununu banka şifresi istemeden tarayıcında veya telefonunda doğrular.',
    mobileAppName: 'Akbank Mobil',
    downloadSteps: [
      {
        name: 'Akbank Mobil’de kartını seç',
        text: 'Akbank Mobil uygulamasını aç, Kartlarım bölümünden Axess veya Wings kredi kartını seç.',
      },
      {
        name: 'Dönem ekstresini aç',
        text: 'Ekstreler sekmesine dokun ve analiz etmek istediğin kesim dönemini seç.',
      },
      {
        name: 'PDF olarak indir veya paylaş',
        text: 'Ekstreyi PDF olarak indir; iPhone ve Android’de doğrudan Paylaş → Neta seçerek dosyayı anında aktarabilirsin.',
      },
      {
        name: 'Cihaz içi mutabakatı kontrol et',
        text: 'Neta satır toplamını yazılı dönem borcuyla karşılaştırır, iadeleri netleştirir ve onayladığında bütçene ekler.',
      },
    ],
    parserDetails: [
      {
        label: 'Özel EBCDIC font onarımı',
        detail:
          'Akbank PDF katmanında bozuk çıkan Türkçe karakter alt kümeleri (ör. MğGROS → MİGROS) cihaz içi EBCDIC dekoderi ile okunur hâle getirilir.',
      },
      {
        label: 'Taksit ve vade farkı ayrımı',
        detail:
          'N/M.taksit formatındaki (ör. 3/2.taksit) satırlardan dönem tutarı, kalan taksit adedi ve +Vade Farkı notu otomatik ayrıştırılır.',
      },
      {
        label: 'Chip-para izolasyonu',
        detail:
          'Yalnızca Chip-para kazanım veya harcama sütunu taşıyan satırlar gerçek TL harcamanı şişirmez; Bonus ve puan ekranında ayrı izlenir.',
      },
      {
        label: 'Yurt dışı ve döviz işlemleri',
        detail:
          'İngilizce basamak biçimi (1,065.00) ve “(orjinal tutar $)” notlu yurt dışı harcamaları kuruş hassasiyetiyle okunur; (-) işaretli iadeler harcamadan düşülür.',
      },
    ],
    detectedCosts: [
      'Dönem faizi ve otomatik fatura talimatı işlem faizi',
      'KKDF (%15) ve BSMV (%15) yasal faiz vergileri',
      'Taksitli işlemlerde +Vade Farkı ve yıllık kart aidatı',
      'Kredi kartı borç ödemelerinin harcamadan ayrılması',
    ],
    faqs: [
      {
        q: 'Akbank PDF ekstresindeki bozuk Türkçe harfler Neta’da düzgün çıkar mı?',
        a: 'Evet. Neta, Akbank PDF dosyalarının özel EBCDIC font alt kümelerini cihaz içinde onarır; işyeri adları ve kategoriler doğru eşleşir.',
      },
      {
        q: 'Axess ve Wings Chip-para puanlarım harcama olarak mı sayılır?',
        a: 'Hayır. Chip-para sütunu TL ekstre tutarından ayrılır. Puanla ödenen ya da kazanılan tutarlar harcama bütçeni bozmaz.',
      },
      {
        q: 'Akbank ekstre dosyası sunucuya yüklenir mi?',
        a: 'Hayır. PDF ayrıştırma %100 cihazında gerçekleşir; banka şifresi veya Axess mobil erişimi kesinlikle istenmez.',
      },
    ],
    related: ['garanti-bbva', 'is-bankasi', 'qnb'],
  },
  {
    slug: 'garanti-bbva',
    name: 'Garanti BBVA',
    cards: 'Bonus, Bonus Platinum, Shop&Fly ve Miles&Smiles Garanti',
    shortCards: 'Bonus',
    route: '/bankalar/garanti-bbva-ekstre-analizi',
    title: 'Garanti BBVA Bonus PDF Ekstre Analizi (Banka Şifresiz) · Neta',
    description:
      'Garanti BBVA Mobil veya BonusFlaş üzerinden aldığın PDF ekstreyi %100 cihazında ayrıştır. Bonus (TL) vs Tutar (TL) çift sütun ayrımı, iade netleştirme ve faiz radarı.',
    heroHeadline: 'Garanti BBVA Bonus PDF ekstreni şifresiz ve kuruş mutabakatıyla incele.',
    heroLead:
      'Garanti BBVA ekstrelerindeki Bonus (TL) ve Tutar (TL) çift sütun yapısını eksiksiz ayırır; yalnızca bonus kazanımı olan satırları harcamadan ayıklarken otomatik fatura faizlerini görünür kılar.',
    mobileAppName: 'Garanti BBVA Mobil / BonusFlaş',
    downloadSteps: [
      {
        name: 'Kart ekstrelerine git',
        text: 'Garanti BBVA Mobil’de Hesaplar & Kartlar → Kartlarım ekranından Bonus kartını seç ve Ekstreler bölümüne gir.',
      },
      {
        name: 'İlgili dönem PDF’ini aç',
        text: 'Dönem listesinden incelemek istediğin ayı seçip PDF Ekstre Görüntüle seçeneğine dokun.',
      },
      {
        name: 'Paylaş veya kaydet',
        text: 'PDF dosyasını telefonuna kaydet ya da paylaş menüsünden doğrudan Paylaş → Neta ile uygulamaya aktar.',
      },
      {
        name: 'Bonus ve harcama ayrımını gör',
        text: 'Neta, Bonus (TL) hareketlerini puan ekranına, gerçek kart harcamalarını kategori ve nakit akışına ayırır.',
      },
    ],
    parserDetails: [
      {
        label: 'Bonus (TL) vs Tutar (TL) sütun ayrımı',
        detail:
          'Garanti BBVA PDF’indeki iki ayrı sayı sütunu koordinat bazlı okunur; yalnızca Bonus (TL) içeren kampanya satırları harcama toplamına eklenmez.',
      },
      {
        label: 'Türkçe uzun ay tarihleri',
        detail:
          '“08 Ağustos 2026” ve satır başı hizalama kaymaları (“bosluk” ön ekli satırlar dâhil) kararlı biçimde tarih ve tutara dönüştürülür.',
      },
      {
        label: 'Trailing + / - alacak ve iade işareti',
        detail:
          'Tutar sonundaki + veya - alacak işaretleri iade ve kart ödemesi olarak sınıflandırılır; brüt değil net harcama hesaplanır.',
      },
      {
        label: 'Otomatik fatura bonus ve faiz radarı',
        detail:
          'Otomatik fatura kampanya bonusları ayrı izlenirken dönem faizi, KKDF ve BSMV kesintileri gizli maliyet radarında toplanır.',
      },
    ],
    detectedCosts: [
      'Dönem ve devreden bakiye faizi ile %30 yasal vergi (KKDF/BSMV)',
      'Kredi kartından otomatik fatura talimatı işlem ücretleri',
      'Yıllık kart üyelik aidatı ve nakit avans masrafları',
      'Tekrarlayan dijital abonelikler ve gizli artışlar',
    ],
    faqs: [
      {
        q: 'Garanti BBVA ekstrelerindeki Bonus kazanımları harcamamı etkiler mi?',
        a: 'Hayır. Neta Bonus (TL) sütununu Tutar (TL) sütunundan koordinat düzeyinde ayırır; bonus satırları harcama toplamına dahil edilmez.',
      },
      {
        q: 'BonusFlaş üzerinden indirilen PDF’ler de çalışır mı?',
        a: 'Evet. Garanti BBVA Mobil ve BonusFlaş’tan üretilen standart PDF hesap özetleri cihaz içi ayrıştırıcı ile uyumludur.',
      },
      {
        q: 'Garanti BBVA müşteri numarası veya şifre vermem gerekiyor mu?',
        a: 'Hayır. Yalnızca kendi indirdiğin PDF dosyası cihazında işlenir; banka hesabına hiçbir bağlantı kurulmaz.',
      },
    ],
    related: ['akbank', 'is-bankasi', 'vakifbank'],
  },
  {
    slug: 'is-bankasi',
    name: 'İş Bankası',
    cards: 'Maximum, Maximiles, Maximum Genç ve MercedesCard',
    shortCards: 'Maximum',
    route: '/bankalar/is-bankasi-ekstre-analizi',
    title: 'İş Bankası Maximum PDF Ekstre Analizi (Banka Şifresiz) · Neta',
    description:
      'İşCep’ten indirdiğin İş Bankası Maximum PDF ekstresini %100 cihazında analiz et. MaxiPuan izolasyonu, HESAPTAN AKTARIM ödeme filtresi ve taksit mutabakatı.',
    heroHeadline: 'İş Bankası Maximum PDF ekstreni İşCep şifresi paylaşmadan analiz et.',
    heroLead:
      'Maximum ve Maximiles ekstrelerindeki MaxiPuan sütununu, “2/2 taksidi” satırlarını ve “HESAPTAN AKTARIM” borç ödemelerini gerçek harcamalardan hassasiyetle ayırır.',
    mobileAppName: 'İşCep',
    downloadSteps: [
      {
        name: 'İşCep’te Kartlarım’a gir',
        text: 'İşCep uygulamasında Kartlar → Kredi Kartlarım menüsünden Maximum veya Maximiles kartını seç.',
      },
      {
        name: 'Hesap Özetini PDF aç',
        text: 'Hesap Özeti bölümünden ilgili dönemi seç ve PDF Belge Görüntüle / İndir adımına dokun.',
      },
      {
        name: 'Neta’ya aktar',
        text: 'PDF dosyasını Paylaş → Neta ile doğrudan gönderebilir veya Neta Web/Mobil içinden seçebilirsin.',
      },
      {
        name: 'Mutabakat ve kategorileri onayla',
        text: 'İşlemler, taksitler ve MaxiPuan satırları cihazında ayrıştırılıp ekstre dönem borcuyla doğrulanır.',
      },
    ],
    parserDetails: [
      {
        label: 'MaxiPuan satırlarının harcamadan elenmesi',
        detail:
          'Yalnızca MaxiPuan sütununda değer taşıyan kazanım ve kullanım satırları TL giderine karışmaz; puan özetinde ayrı raporlanır.',
      },
      {
        label: 'HESAPTAN AKTARIM ve ödeme filtresi',
        detail:
          'Negatif (-) işaretli kart borcu ödemeleri ve interaktif aktarımlar gerçek harcama yerine ödeme olarak işaretlenir.',
      },
      {
        label: 'Taksit toplamı ve bitiş takibi',
        detail:
          '“2/2 taksidi (1.000,00)” kalıbındaki satırlardan mevcut taksit, toplam taksit ve toplam işlem tutarı çıkarılır; gelecek aylardaki taksit yükün planlanır.',
      },
      {
        label: 'Bitişik tarih-hesap numarası toleransı',
        detail:
          'PDF metin katmanında tarih ile hesap numarasının bitişik çıktığı satırlar (ör. 16/11/20261000-...) veri kaybı olmadan ayrıştırılır.',
      },
    ],
    detectedCosts: [
      'Akdi / gecikme faizi ve KKDF + BSMV yasal vergileri',
      'Maximum / Maximiles yıllık kart ücreti ve ek hizmet kesintileri',
      'Taksitli harcamaların gelecek aylara yansıyan toplam yükü',
      'Düzenli dijital abonelikler (Lidio, iyzico, App Store, Google)',
    ],
    faqs: [
      {
        q: 'İş Bankası ekstrelerindeki HESAPTAN AKTARIM satırları iade gibi mi görünür?',
        a: 'Hayır. Neta kart borcu ödemelerini gerçek ürün iadelerinden ayırır; böylece aylık net harcaman ve bütçe oranın doğru kalır.',
      },
      {
        q: 'Maximiles ve Maximum Genç PDF ekstreleri de destekleniyor mu?',
        a: 'Evet. İş Bankası’nın standart Maximum şablonunu kullanan tüm bireysel kart ekstreleri aynı cihaz içi ayrıştırıcı ile okunur.',
      },
      {
        q: 'PDF dosyamda kart numaram varsa ne olur?',
        a: 'PDF cihazından dışarı çıkmaz; ayrıştırma sırasında tam kart numarası ve IBAN dizeleri maskelenerek kayıt metinlerinden temizlenir.',
      },
    ],
    related: ['akbank', 'garanti-bbva', 'vakifbank'],
  },
  {
    slug: 'vakifbank',
    name: 'VakıfBank',
    cards: 'World, World Platinum, TercihKart ve Rail&Miles',
    shortCards: 'World',
    route: '/bankalar/vakifbank-ekstre-analizi',
    title: 'VakıfBank World PDF Ekstre Analizi (Banka Şifresiz) · Neta',
    description:
      'VakıfBank Mobil’den indirdiğin World kredi kartı Hesap Özeti PDF’ini %100 cihazında ayrıştır. Önceki dönem devir koruması, kalan taksit (3x) hesabı ve kuruş mutabakatı.',
    heroHeadline: 'VakıfBank World PDF hesap özetini çift sayım olmadan analiz et.',
    heroLead:
      'VakıfBank ekstrelerindeki önceki dönem bakiye devrini, “2. Taksit” ile “KALAN TAKSİT” (3x1.069,50) sütununu ve + işaretli ödemeleri kuruşuna kadar ayırır.',
    mobileAppName: 'VakıfBank Mobil',
    downloadSteps: [
      {
        name: 'VakıfBank Mobil’de Kartlarım’ı aç',
        text: 'VakıfBank Mobil uygulamasından Kartlarım → Kredi Kartlarım → World kartını seç.',
      },
      {
        name: 'Hesap Özeti (TL) belgesini indir',
        text: 'Ekstre / Hesap Özeti ekranında dönemi seçip PDF olarak indir veya paylaş seçeneğine dokun.',
      },
      {
        name: 'Doğrudan Neta’ya gönder',
        text: 'Mobil cihazında Paylaş → Neta seçerek ya da web uygulamasında PDF’i sürükleyerek yükle.',
      },
      {
        name: 'Taksit takvimini ve mutabakatı incele',
        text: 'Neta, mevcut ve kalan taksit adedini otomatik birleştirerek önümüzdeki ayların kart yükünü hesaplar.',
      },
    ],
    parserDetails: [
      {
        label: 'Önceki dönem devir koruması',
        detail:
          '“ÖNCEKİ DÖNEM HESAP ÖZETİ BAKİYENİZ” satırı kesim tarihi taşısa bile yeni dönem harcaması olarak çift sayılmaz; yalnızca mutabakat denkleminde kullanılır.',
      },
      {
        label: 'Mevcut + Kalan Taksit (NxTutar) birleştirme',
        detail:
          'Açıklamadaki “2. Taksit” bilgisi ile KALAN TAKSİT sütunundaki “3x1.069,50” ifadesi birleştirilerek toplam 5 taksitlik plan otomatik çıkarılır.',
      },
      {
        label: '+ İşaretli ödeme ve iade netleştirme',
        detail:
          '“ÖDEMENİZ İÇİN TEŞEKKÜRLER +7.270,90” gibi + ön ekli krediler borç ödemesi veya iade olarak doğru sınıflandırılır.',
      },
      {
        label: 'Türkçe basamak ve noktalı tarih',
        detail:
          '“25.10.2026” tarih biçimi ve “1.069,50” Türkçe para formatı kuruş tam sayısı (integer) hassasiyetiyle işlenir.',
      },
    ],
    detectedCosts: [
      'Önceki dönemden devreden bakiye faizi ve KKDF/BSMV vergileri',
      'Kalan taksit adedine göre gelecek 3–12 aylık kesin kart yükü',
      'Kart aidatı, ekstre/işlem ücretleri ve nakit avans maliyetleri',
      'Kategori bazlı aylık bütçe sapması ve tempo projeksiyonu',
    ],
    faqs: [
      {
        q: 'VakıfBank ekstresindeki önceki dönem bakiyesi harcamalarıma eklenir mi?',
        a: 'Hayır. Neta önceki dönem devir satırını tanır ve yeni harcama olarak saymaz; yalnızca ekstre mutabakat hesabında kontrol için kullanır.',
      },
      {
        q: 'VakıfBank taksitlerimin kaç ay daha süreceğini görebilir miyim?',
        a: 'Evet. Hem mevcut taksit numarası hem de KALAN TAKSİT sütunu okunduğu için kalan taksit takvimi otomatik oluşur.',
      },
      {
        q: 'VakıfBank şifremi girmem gerekiyor mu?',
        a: 'Hayır. Neta hiçbir banka şifresi istemez; indirdiğin PDF dosyası yalnızca kendi cihazında işlenir.',
      },
    ],
    related: ['halkbank', 'is-bankasi', 'albaraka'],
  },
  {
    slug: 'halkbank',
    name: 'Halkbank',
    cards: 'Paraf, Parafly, Paraf Genç ve Paraf Esnaf',
    shortCards: 'Paraf',
    route: '/bankalar/halkbank-ekstre-analizi',
    title: 'Halkbank Paraf PDF & CSV Ekstre Analizi (Banka Şifresiz) · Neta',
    description:
      'Halkbank Mobil’den indirdiğin Paraf PDF veya CSV ekstresini %100 cihazında analiz et. Hesap Bakiyesi mutabakatı, iki satırlı taksit ve ParafPara filtresi.',
    heroHeadline: 'Halkbank Paraf PDF ve CSV ekstrelerini saniyeler içinde doğrula.',
    heroLead:
      'Halkbank Paraf ekstrelerindeki Hesap Bakiyesi özetini, iki satıra bölünen “04.Taksit” yapısını, boşluklu “+ 71,000.00” ödemeleri ve ParafPara hareketlerini eksiksiz çözümler.',
    mobileAppName: 'Halkbank Mobil / Paraf Mobil',
    downloadSteps: [
      {
        name: 'Halkbank Mobil’de Kartlarım’a gir',
        text: 'Halkbank Mobil veya Paraf Mobil uygulamasında Kredi Kartlarım → Paraf kartını seç.',
      },
      {
        name: 'Dönem ekstresini PDF veya CSV al',
        text: 'Ekstreler menüsünden ilgili kesim dönemini seçip PDF olarak indir (istersen CSV dışa aktarımı da desteklenir).',
      },
      {
        name: 'Neta ile paylaş veya seç',
        text: 'Mobilde Paylaş → Neta kısayolunu kullan veya web uygulamasında ekstre dosyasını seç.',
      },
      {
        name: 'ParafPara ve net harcamayı ayır',
        text: 'Neta puan kullanımlarını gerçek TL giderinden ayırır ve Hesap Bakiyesi mutabakatını onayına sunar.',
      },
    ],
    parserDetails: [
      {
        label: 'İki satırlı taksit bloklarını birleştirme',
        detail:
          'Ana satırdaki “0.00/4-” kalan bilgisi ile hemen alt satırdaki “04.Taksit” etiketi tek bir taksit kaydı olarak birleştirilir.',
      },
      {
        label: 'Boşluklu + alacak işareti desteği',
        detail:
          '“Hesaptan Ödeme - Teşekkür Ederiz - + 71,000.00” gibi artı ile sayı arasında boşluk bulunan Halkbank satırları hatasız okunur.',
      },
      {
        label: 'ParafPara puan izolasyonu',
        detail:
          '“Puan Kullanım” ve “Seyahat Kamp. ParafPara” satırları TL harcaması yerine ödül/puan kaydı olarak ayrılır.',
      },
      {
        label: 'Hesap Bakiyesi mutabakatı + CSV yedeği',
        detail:
          'İngilizce sayı biçimi (155,174.82) kuruş hassasiyetiyle okunur; dilersen bankanın CSV çıktısı da aynı cihaz içi akışta desteklenir.',
      },
    ],
    detectedCosts: [
      'Paraf dönem/gecikme faizi ile KKDF ve BSMV kesintileri',
      'Kart aidatı, nakit çekim ve taksit vade farkları',
      'ParafPara kampanya kazanımları vs fiili harcama dengesi',
      'Yaklaşan kesim ve son ödeme tarihi hatırlatmaları',
    ],
    faqs: [
      {
        q: 'Halkbank Paraf ekstresindeki ParafPara harcamaları bütçeme eklenir mi?',
        a: 'Hayır. Yalnızca ParafPara puan sütunu taşıyan işlemler gerçek TL harcamasından ayrılır ve Bonus/Puan özetinde gösterilir.',
      },
      {
        q: 'Parafly ve Paraf Genç PDF ekstreleri çalışır mı?',
        a: 'Evet. Halkbank Paraf şablonundaki tüm bireysel kart PDF ekstreleri ve CSV dışa aktarımları desteklenir.',
      },
      {
        q: 'Ekstremdeki rakamlar sunucuda mı işleniyor?',
        a: 'Hayır. Tüm PDF ve CSV ayrıştırma işlemi %100 kendi cihazında yapılır; banka şifresi gerekmez.',
      },
    ],
    related: ['vakifbank', 'dunya-katilim', 'is-bankasi'],
  },
  {
    slug: 'qnb',
    name: 'QNB',
    cards: 'CardFinans, QNB Trendyol, Miles&Smiles QNB ve Fix Card',
    shortCards: 'CardFinans / QNB',
    route: '/bankalar/qnb-ekstre-analizi',
    title: 'QNB CardFinans & Trendyol PDF Ekstre Analizi (Banka Şifresiz) · Neta',
    description:
      'QNB Mobil’den indirdiğin CardFinans, QNB Trendyol ve Miles&Smiles PDF ekstrelerini %100 cihazında analiz et. Özel QNB font dekoderi ve Ana Para/Faiz/BSMV/KKDF kırılımı.',
    heroHeadline: 'QNB CardFinans ve Trendyol PDF ekstrelerini özel font dekoderiyle oku.',
    heroLead:
      'QNB PDF dosyalarındaki özel karakter eşlemesini cihaz içinde çözer; Ana Para / Faiz / BSMV / KKDF satırlarını, kampanya indirimlerini ve yurt dışı döviz tutarlarını kuruşuna kadar doğrular.',
    mobileAppName: 'QNB Mobil',
    downloadSteps: [
      {
        name: 'QNB Mobil’de Kartlarım’a gir',
        text: 'QNB Mobil uygulamasında Kartlar → Kredi Kartlarım ekranından CardFinans, QNB Trendyol veya Miles&Smiles kartını seç.',
      },
      {
        name: 'Hesap Özetini PDF olarak al',
        text: 'Hesap Özeti bölümünden ilgili ayı açıp PDF olarak indir veya paylaş düğmesine dokun.',
      },
      {
        name: 'Neta’ya aktar',
        text: 'Telefonunda Paylaş → Neta ile tek adımda aç ya da web uygulamasında dosyayı sürükle.',
      },
      {
        name: 'Ödemeler ve Alacaklar mutabakatını gör',
        text: 'Neta, indirim/iade ve borç ödemelerini ayırarak net harcamanı ve faiz/vergi yükünü özetler.',
      },
    ],
    parserDetails: [
      {
        label: 'Özel QNB font dekoderi',
        detail:
          'QNB PDF’lerinde standart dışı glif kodlamalarıyla gelen satırlar Neta’nın özel cihaz içi QNB font tablosu (`qnbFont`) ile hatasız metne dönüştürülür.',
      },
      {
        label: 'Ana Para · Faiz · BSMV · KKDF kırılımı',
        detail:
          'Taksit ve yapılandırma altındaki “(Ana Para: … Faiz: … Bsmv: … Kkdf: …)” detay satırları ayrıştırılarak gerçek finansman maliyeti ortaya çıkarılır.',
      },
      {
        label: 'Kampanya indirimi (alşv ind) ve iade ayrımı',
        detail:
          'QNB’nin “Ödemeler ve Alacaklar” alt toplamında birlikte yer alan borç ödemeleri ile “alşv ind” kampanya indirimleri doğru biçimde ayrılır.',
      },
      {
        label: 'Döviz parantez notları',
        detail:
          '“(USD 5.00)” gibi döviz notlu uluslararası harcamalar ve İngilizce sayı biçimi (1,210.00) eksiksiz işlenir.',
      },
    ],
    detectedCosts: [
      'Taksit içi gizli Faiz, BSMV ve KKDF alt kırılımları',
      'QNB Trendyol / CardFinans kampanya indirimleri ve ParaPuan dengesi',
      'Yurt dışı döviz harcamalarının TL karşılığı ve aylık kategori payı',
      'Düzenli abonelik ve dönemlik kart ücreti tespiti',
    ],
    faqs: [
      {
        q: 'Başka araçlarda okunmayan QNB PDF ekstreleri Neta’da neden düzgün açılıyor?',
        a: 'QNB PDF ekstreleri özel font karakter eşlemesi kullanır. Neta bu eşlemeyi tamamen cihaz içinde çözen özel bir QNB dekoderine sahiptir.',
      },
      {
        q: 'QNB Trendyol ve Miles&Smiles QNB kartları da destekleniyor mu?',
        a: 'Evet. CardFinans, QNB Trendyol, Miles&Smiles QNB ve Fix Card PDF ekstreleri aynı cihaz içi ayrıştırıcı tarafından desteklenir.',
      },
      {
        q: 'ParaPuan kazanım ve kullanımları bütçemi bozar mı?',
        a: 'Hayır. ParaPuan satırları nakit harcamadan izole edilir; kampanya indirimleri (alşv ind) net harcamanı doğru düşürür.',
      },
    ],
    related: ['enpara', 'akbank', 'garanti-bbva'],
  },
  {
    slug: 'enpara',
    name: 'Enpara',
    cards: 'Enpara.com Kredi Kartı ve Sanal Kredi Kartları',
    shortCards: 'Enpara',
    route: '/bankalar/enpara-ekstre-analizi',
    title: 'Enpara.com Kredi Kartı PDF Ekstre Analizi (Banka Şifresiz) · Neta',
    description:
      'Enpara Cep Şubesi’nden indirdiğin kredi kartı PDF ekstresini %100 cihazında ayrıştır. Sanal kart satırları, iade/artı bakiye yönetimi, taksit ve döviz desteği.',
    heroHeadline: 'Enpara kredi kartı ve sanal kart PDF ekstreni cihazında analiz et.',
    heroLead:
      'Enpara Cep Şubesi PDF ekstrelerindeki sanal kart alt bölümlerini, “- 25.248,83 TL” alacak biçimini, artı bakiye transferlerini ve taksitli iadeleri kuruşuna kadar çözümler.',
    mobileAppName: 'Enpara.com Cep Şubesi',
    downloadSteps: [
      {
        name: 'Enpara Cep Şubesi’nde kartına gir',
        text: 'Enpara.com Cep Şubesi’nde Kredi Kartım bölümünü aç ve Ekstreler sekmesine dokun.',
      },
      {
        name: 'Dönem ekstresini PDF indir',
        text: 'Analiz etmek istediğin ayı seç ve PDF Ekstre İndir / Paylaş seçeneğini kullan.',
      },
      {
        name: 'Paylaş → Neta ile aktar',
        text: 'iOS veya Android paylaşım menüsünden Neta’yı seç ya da dosyayı web uygulamasında yükle.',
      },
      {
        name: 'Sanal kart ve taksit özetini incele',
        text: 'Fiziksel ve sanal kart harcamaların tek kart altında birleşir; iadeler ve ödemeler netleştirilir.',
      },
    ],
    parserDetails: [
      {
        label: 'Sanal kart alt bölümlerini tekilleştirme',
        detail:
          '“5269 11** **** 5489 numaralı sanal kredi kartınızla yapılan işlemler” gibi bölüm başlıkları işlem satırlarını bozmadan temizlenir; tüm sanal kart harcamaları eksiksiz yakalanır.',
      },
      {
        label: 'Boşluklu eksi (-) alacak ve iade biçimi',
        detail:
          'Enpara’nın “- 25.248,83 TL” ve “(iade) 3/3 - 805,30 TL” şeklindeki boşluklu eksi işaretleri ödeme ve taksit iadesi olarak doğru ayrılır.',
      },
      {
        label: 'Artı bakiye (negatif ekstre borcu) desteği',
        detail:
          'İade veya fazla ödeme nedeniyle ekstre borcunun eksiye düştüğü dönemler ve “Vadesiz TL hesaba artı bakiye transferi” satırları mutabakatı bozmadan işlenir.',
      },
      {
        label: 'Döviz işlemleri ve taksit parantezi',
        detail:
          '“(83,95 USD)” döviz harcamaları ve “(2.236,10 TL) 3/3 745,35 TL” taksit satırları orijinal toplamlarıyla birlikte okunur.',
      },
    ],
    detectedCosts: [
      'Sonradan taksitlendirme veya dönem faizi ile %30 vergi yükü',
      'Sanal kartlara tanımlı unutulmuş uluslararası dijital abonelikler',
      'Taksitli alışverişlerde kalan ay ve toplam borç projeksiyonu',
      'İade sonrası netleşen gerçek aylık kategori harcamaları',
    ],
    faqs: [
      {
        q: 'Enpara sanal kredi kartımla yaptığım harcamalar da ekstreden okunur mu?',
        a: 'Evet. Enpara ekstresindeki sanal kart alt başlıklarının altında yer alan tüm işlemler otomatik olarak ayrıştırılır ve kategorize edilir.',
      },
      {
        q: 'İade yüzünden Enpara ekstre borcum eksi (artı bakiye) çıktı, Neta bunu destekliyor mu?',
        a: 'Evet. Enpara ayrıştırıcısı negatif ekstre borcunu ve vadesiz hesaba artı bakiye transferlerini özel olarak destekler.',
      },
      {
        q: 'Enpara şifremi paylaşmam gerekir mi?',
        a: 'Hayır. Bankaya bağlantı kurulmaz; PDF ekstren %100 kendi cihazında işlenir.',
      },
    ],
    related: ['qnb', 'akbank', 'garanti-bbva'],
  },
  {
    slug: 'albaraka',
    name: 'Albaraka Türk',
    cards: 'Albaraka World Kredi Kartı',
    shortCards: 'Albaraka World',
    route: '/bankalar/albaraka-ekstre-analizi',
    title: 'Albaraka Türk World PDF Ekstre Analizi (Banka Şifresiz) · Neta',
    description:
      'Albaraka Mobil’den indirdiğin Albaraka Türk World kredi kartı PDF ekstresini %100 cihazında analiz et. Çok satırlı taksit blokları, uzun Türkçe tarihler ve kuruş mutabakatı.',
    heroHeadline: 'Albaraka Türk World PDF ekstreni çok satırlı taksit desteğiyle analiz et.',
    heroLead:
      'Albaraka Türk Katılım Bankası World ekstrelerindeki uzun Türkçe tarihleri, çok satıra yayılan taksit açıklamalarını ve + işaretli ödemeleri banka şifresi istemeden cihazında ayrıştırır.',
    mobileAppName: 'Albaraka Mobil',
    downloadSteps: [
      {
        name: 'Albaraka Mobil’de Kartlarım’ı aç',
        text: 'Albaraka Mobil uygulamasından Kartlar → Kredi Kartlarım ekranına gir ve World kartını seç.',
      },
      {
        name: 'Dönem hesap özetini PDF indir',
        text: 'Ekstreler bölümünden incelemek istediğin dönemi seçip PDF olarak indir veya paylaş.',
      },
      {
        name: 'Neta’ya gönder',
        text: 'Mobil cihazında Paylaş → Neta ile doğrudan aç veya web uygulamasında ekstre yükleme alanına bırak.',
      },
      {
        name: 'Taksit ve mutabakatı kontrol et',
        text: 'Çok satırlı taksit açıklamaları tek satırda toplanır ve ekstre dönem borcuyla kuruşuna kadar doğrulanır.',
      },
    ],
    parserDetails: [
      {
        label: 'Çok satırlı taksit bloğu birleştirme',
        detail:
          'Tarihli işyeri satırının altına inen “52500,00 TL’LİK İŞLEMİN 6/6 TAKSİTİ” ve “8.750,00 0/0,00” kalan tutar satırları tek işlem olarak birleştirilir.',
      },
      {
        label: 'Uzun Türkçe tarih formatı',
        detail:
          '“30 Ekim 2026” ve “24 Kasım 2026” biçimindeki Türkçe ay adları tüm dönemlerde eksiksiz ISO tarihine çevrilir.',
      },
      {
        label: '+ İşaretli ödeme ve iade ayrımı',
        detail:
          '“ÖDEME İÇİN TEŞEKKÜR EDERİZ +19.104,25” satırları kart borcu ödemesi olarak ayrılır, aylık harcama toplamına karışmaz.',
      },
      {
        label: 'Katılım finansmanı maliyet takibi',
        detail:
          'Gecikme veya taksitlendirme kaynaklı kâr payı ve yasal vergi satırları maliyet radarında görünür olur.',
      },
    ],
    detectedCosts: [
      'Kâr payı, gecikme maliyeti ve yasal vergi (KKDF/BSMV) kesintileri',
      'Çok satırlı büyük taksitlerin kalan ay ve toplam tutar yükü',
      'Düzenli abonelikler ve temel ihtiyaç / istek dağılımı',
      'Kuruşuna kadar satır toplamı vs dönem borcu kontrolü',
    ],
    faqs: [
      {
        q: 'Albaraka ekstresinde alt satıra taşan taksit açıklamaları doğru okunuyor mu?',
        a: 'Evet. Albaraka ayrıştırıcısı tarihli işyeri satırıyla altındaki “TL’LİK İŞLEMİN c/t TAKSİTİ” ve kalan tutar sütunlarını tek kayıt hâlinde birleştirir.',
      },
      {
        q: 'Albaraka katılım kartındaki kâr payı kesintilerini görebilir miyim?',
        a: 'Evet. Ekstreye yansıyan kâr payı ve banka masrafı satırları ayrı kategoride toplanarak maliyet radarında gösterilir.',
      },
      {
        q: 'Albaraka Mobil şifremi paylaşmam gerekir mi?',
        a: 'Hayır. Neta yalnızca senin seçtiğin PDF dosyasını kendi cihazında işler; banka bağlantısı yapmaz.',
      },
    ],
    related: ['dunya-katilim', 'tom-bank', 'vakifbank'],
  },
  {
    slug: 'dunya-katilim',
    name: 'Dünya Katılım',
    cards: 'Dünya Katılım Paraf Kredi Kartı',
    shortCards: 'Dünya Katılım Paraf',
    route: '/bankalar/dunya-katilim-ekstre-analizi',
    title: 'Dünya Katılım Paraf PDF Ekstre Analizi (Banka Şifresiz) · Neta',
    description:
      'Dünya Katılım Mobil’den indirdiğin Paraf PDF ekstresini %100 cihazında analiz et. Ödenmemiş devir bakiyesi muhasebe kuralı, 2/6 taksit ve kuruş mutabakatı.',
    heroHeadline: 'Dünya Katılım Paraf PDF ekstreni özel bakiye kuralıyla doğru analiz et.',
    heroLead:
      'Dünya Katılım ekstrelerinin 2. sayfasındaki özel muhasebe kuralına (yalnızca ödenmemiş devir bakiyesinin yansıtılması) birebir uyarak dönem borcunu kuruşuna kadar doğrular.',
    mobileAppName: 'Dünya Katılım Mobil',
    downloadSteps: [
      {
        name: 'Dünya Katılım Mobil’de kartını aç',
        text: 'Dünya Katılım Mobil uygulamasından Kartlarım → Kredi Kartlarım → Paraf kartını seç.',
      },
      {
        name: 'Ekstre PDF’ini indir',
        text: 'Dönem ekstreleri ekranından ilgili ayı açıp PDF olarak indir veya paylaş seçeneğine dokun.',
      },
      {
        name: 'Paylaş → Neta ile aktar',
        text: 'Telefonunda Paylaş → Neta seçerek dosyayı anında aç ya da web uygulamasında sürükle.',
      },
      {
        name: 'Kuruş mutabakatını doğrula',
        text: 'Taksit satırları, + işaretli ödemeler ve net dönem borcu cihazında doğrulanıp bütçene işlenir.',
      },
    ],
    parserDetails: [
      {
        label: '2. sayfa ödenmemiş bakiye muhasebe kuralı',
        detail:
          'Dünya Katılım ekstrelerinde önceki dönem bakiyesi yalnızca kısmi/ödenmemiş kısmı üzerinden yansır; Neta’nın mutabakat motoru bu banka kuralını yerleşik olarak tanır.',
      },
      {
        label: '2/6 Taksit satır ayrıştırması',
        detail:
          '“A101 MARKET İSTANBUL TR 2/6 Taksit” biçimindeki satırlardan dönem taksit tutarı ve kalan taksit takvimi otomatik çıkarılır.',
      },
      {
        label: '+ İşaretli ödemelerin ayrıştırılması',
        detail:
          '“Ödeme için teşekkür ederiz +500,00” satırları gerçek harcama toplamına değil ödeme hareketlerine kaydedilir.',
      },
      {
        label: 'Puan sütunu izolasyonu',
        detail:
          'İkinci sütundaki ParafPara / ödül rakamları TL harcama tutarından ayrı tutulur; net bütçe sapmasız hesaplanır.',
      },
    ],
    detectedCosts: [
      'Kısmi ödeme kaynaklı devreden bakiye ve kâr payı maliyeti',
      'Taksitli harcamaların gelecek dönemlere yansıyan yükü',
      'Düzenli abonelikler ve market/fatura kategori yoğunluğu',
      'Kuruşuna kadar satır toplamı mutabakat kontrolü',
    ],
    faqs: [
      {
        q: 'Dünya Katılım ekstresinde önceki dönem borcu tam ödendiyse mutabakat tutar mı?',
        a: 'Evet. Dünya Katılım’ın yalnızca ödenmemiş devir bakiyesini yazdıran özel kuralı Neta’nın mutabakat hesabına yerleşik olarak tanımlıdır.',
      },
      {
        q: 'Dünya Katılım Paraf taksitlerim gelecek ay planına eklenir mi?',
        a: 'Evet. “2/6 Taksit” gibi satırlardan kalan taksit sayısı hesaplanır ve Plan ekranında gelecek aylara yansıtılır.',
      },
      {
        q: 'PDF dosyam cihazımdan dışarı çıkar mı?',
        a: 'Hayır. Ekstre ayrıştırma %100 cihazında gerçekleşir; banka şifresi veya hesap erişimi istenmez.',
      },
    ],
    related: ['albaraka', 'halkbank', 'tom-bank'],
  },
  {
    slug: 'tom-bank',
    name: 'TOM Bank',
    cards: 'TOM Bank / Hadi Black Kredi Kartı',
    shortCards: 'TOM Bank / Hadi',
    route: '/bankalar/tom-bank-ekstre-analizi',
    title: 'TOM Bank (Hadi Black) PDF Ekstre Analizi (Banka Şifresiz) · Neta',
    description:
      'Hadi / TOM Bank uygulamasından indirdiğin kredi kartı PDF ekstresini %100 cihazında analiz et. Çok satırlı işyeri birleştirme, nakit kampanya yüklemeleri ve Akdi Kâr Payı radarı.',
    heroHeadline: 'TOM Bank ve Hadi Black PDF ekstreni saniyeler içinde cihazında çöz.',
    heroLead:
      'T.O.M. Katılım Bankası (Hadi Black) ekstrelerindeki alt satıra taşan işyeri adlarını, nakit kampanya yüklemelerini (+500.00) ve Akdi Kâr Payı maliyetlerini kuruşuna kadar ayırır.',
    mobileAppName: 'Hadi / TOM Bank Uygulaması',
    downloadSteps: [
      {
        name: 'Hadi uygulamasında Hadi Black kartını aç',
        text: 'Hadi / TOM Bank mobil uygulamasında Kredi Kartım bölümüne gir ve Ekstreler sekmesini aç.',
      },
      {
        name: 'PDF ekstreni indir',
        text: 'İlgili kesim dönemini seçip PDF Ekstre İndir veya Paylaş seçeneğine dokun.',
      },
      {
        name: 'Paylaş → Neta ile gönder',
        text: 'Telefonunda Paylaş → Neta kısayolunu seçerek ya da web uygulamasında dosyayı yükleyerek aktar.',
      },
      {
        name: 'Kampanya iadesi ve kâr payını gör',
        text: 'Neta, nakit kampanya yüklemelerini netleştirir ve Akdi Kâr Payı satırlarını maliyet radarında gösterir.',
      },
    ],
    parserDetails: [
      {
        label: 'Çok satırlı işyeri adlarını birleştirme',
        detail:
          'Uzun işyeri adlarının alt satıra (“TR”, “TU” ve tutar satırı) taştığı TOM Bank PDF blokları tek ve temiz bir işlem satırı olarak birleştirilir.',
      },
      {
        label: 'Nakit kampanya yüklemeleri (+500.00)',
        detail:
          '“Market Kampanyası Yükleme” gibi gerçek TL borcunu azaltan + işaretli kampanya kredileri net harcamanı doğru düşürür.',
      },
      {
        label: 'Akdi Kâr Payı maliyet radarı',
        detail:
          '“AKDİ KAR PAYI” ve yasal vergi satırları otomatik yakalanır; yıllıklandırılmış finansman etkisi açıkça hesaplanır.',
      },
      {
        label: 'İngilizce sayı biçimi ve ödeme ayrımı',
        detail:
          '“82,291.16” ve “ODEME ICIN TESEKKURLER +15,000.00” satırları kuruş hassasiyetiyle okunur; kart ödemeleri harcamaya karışmaz.',
      },
    ],
    detectedCosts: [
      'Akdi Kâr Payı ve gecikme kaynaklı ek finansman kesintileri',
      'Market ve alışveriş kampanyalarının gerçek net tasarruf etkisi',
      'Tekrarlayan dijital abonelikler ve aylık kategori dağılımı',
      'Aylık harcama limiti temposu ve dönem sonu projeksiyonu',
    ],
    faqs: [
      {
        q: 'Hadi Black kampanya nakit iadeleri bütçemde doğru düşülüyor mu?',
        a: 'Evet. TOM Bank ekstresindeki + işaretli gerçek TL kampanya yüklemeleri kart ödemesinden ayrılarak net harcamanı doğru dengeler.',
      },
      {
        q: 'TOM Bank ekstresindeki Akdi Kâr Payı satırlarını görebilir miyim?',
        a: 'Evet. Akdi Kâr Payı ve vergi kesintileri otomatik olarak maliyet/kesinti radarında toplanır.',
      },
      {
        q: 'Hadi veya TOM Bank giriş bilgilerimi vermem gerekiyor mu?',
        a: 'Hayır. Yalnızca indirdiğin PDF ekstren %100 cihazında işlenir; hiçbir banka şifresi istenmez.',
      },
    ],
    related: ['albaraka', 'dunya-katilim', 'enpara'],
  },
]
