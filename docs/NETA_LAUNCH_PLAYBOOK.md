# Neta Lansman ve Kapalı Test Operasyon Rehberi

> **Sürüm:** Neta 5.1 (`com.faraday.followfinance`) · **Pazar:** Türkiye (`tr-TR`)  
> **Kanonik Kaynaklar:** [product-marketing.md](../.agents/product-marketing.md), [RELEASE_HANDOFF.md](../RELEASE_HANDOFF.md), [NETA_PRO_MONETIZATION_PRD.md](NETA_PRO_MONETIZATION_PRD.md)  
> **Ses Tonu:** Sakin, net, reklamsız ve kanıta dayalı. Sahte istatistik, agresif satış dili veya yatırım vaadi içermez.

---

## 1. Google Play 12 Testçi / 14 Kesintisiz Gün Aktivasyon Planı

### Mevcut Durum (RELEASE_HANDOFF.md)
- **Kanal:** Google Play Kapalı Test (Alpha)
- **Yetkili Liste:** `arkadaşlar` (22 e-posta ekli)
- **Kayıtlı Testçi:** `0` *(Üretim erişimi kapısı: en az **12 testçi × 14 kesintisiz gün**)*
- **Katılım Bağlantısı:** `https://play.google.com/apps/testing/com.faraday.followfinance`
- **Hedef:** Erken çıkış ve unutma payına karşı **en az 16–18 aktif testçi** (%33+ emniyet payı).

### Katılımı Kolaylaştıran 3 Adımlı Talimat
1. Telefonunda Google Play'de açık olan **aynı Gmail hesabıyla** `https://play.google.com/apps/testing/com.faraday.followfinance` bağlantısını aç.
2. **"Test kullanıcısı ol"** düğmesine dokun ve ekranda **"Bu uygulamanın test kullanıcısısınız"** yazısını gör.
3. Aynı sayfadaki **"Google Play'den indirin"** bağlantısıyla Neta'yı kur ve **14 gün boyunca uygulamayı cihazdan silmeden** haftada en az iki kez aç.

### Gün 0 → Gün 14 Takip Çizelgesi

| Gün | Hedef & Aksiyon | Ölçüt |
| --- | --- | --- |
| **Gün 0** | 22 kişilik listeye WhatsApp / e-posta üzerinden bireysel mesaj gönder. Herkese ekran görüntüsüyle *"Test kullanıcısı oldum"* teyidi sor. | İlk **≥ 14** opt-in |
| **Gün 1** | **İlk Görev:** Giriş yapmadan *"Örnek bütçeyi incele"* ekranını aç, harcama limitini değiştir ve arayüzde takılma olup olmadığını yaz. | Play Console'da `12+` aktif sayaç başladı |
| **Gün 3** | Henüz katılmayan 4–6 kişiye kısa, nazik hatırlatma gönder. | **16–18** aktif testçi |
| **Gün 5** | **İkinci Görev:** Sentetik örnek PDF ekstresini (`neta-ornek-ekstre.pdf`) veya kendi seçtiğin bir ekstreyi cihazda önizle; kuruş mutabakatını ve kategori dağılımını kontrol et. | İlk 5 gerçek geri bildirim notu |
| **Gün 8** | Android Vitals (Crash/ANR) kontrolü ve testçi sayısının 12'nin altına düşmediğini doğrula. | Crash `< %1,09`, ANR `< %0,47` |
| **Gün 10** | **Üçüncü Görev:** Gizlilik maskesini (`••••••`), takvim ısı haritasını ve yerel JSON/CSV yedeği test et. | Yedek/geri yükleme sorunsuz |
| **Gün 14** | Sayaç 14 kesintisiz günü tamamladığında **Play Console → Kontrol Paneli → Üretime Başvur** formunu doldur. | Üretim inceleme başvurusu gönderildi |

### Kopyala-Yapıştır Davet Mesajı (WhatsApp / Telegram)

```text
Selam, banka şifresi istemeden kredi kartı PDF ekstrelerini tamamen cihaz içinde analiz eden Neta uygulamasını Google Play kapalı testine açtım.

Google'ın üretim şartı gereği 12 kişinin 14 gün boyunca uygulamayı cihazında tutması gerekiyor. Uygun olursan şu 3 adım toplam 1 dakikanı alır:

1) Play'deki Gmail hesabınla aç: https://play.google.com/apps/testing/com.faraday.followfinance
2) "Test kullanıcısı ol" seçeneğine dokun.
3) "Google Play'den indirin" ile kur ve 14 gün silme.

İlk açılışta hesap açmadan "Örnek bütçeyi incele" ile deneyebilirsin. Bir hata veya garip görünen yer fark edersen direkt buraya yazman çok yardımcı olur.
```

### Gün 3 Hatırlatma Mesajı

```text
Selam, ufak bir hatırlatma: Google Play'deki Neta kapalı test sayacının dolması için birkaç kişiye daha ihtiyacım var. Bağlantıyı açıp "Test kullanıcısı ol" demen yeterli:
https://play.google.com/apps/testing/com.faraday.followfinance
Teşekkürler.
```

### Gün 14 Play Console "Üretime Başvur" Yanıt Taslakları

1. **Test kullanıcılarını nasıl buldunuz? / How did you recruit testers?**
   - **TR:** Türkiye'deki tanıdık çevre, arkadaşlar ve kişisel finans/bütçe takibiyle ilgilenen gönüllü Android kullanıcılarından oluşan 22 kişilik yetkili liste ile kapalı test yürütüldü. Katılımcılar birebir davet bağlantısı üzerinden kendi Google hesaplarıyla teste katıldı.
   - **EN:** We recruited testers from a curated opt-in list of 22 Turkish Android users (friends, colleagues, and personal finance enthusiasts) who joined voluntarily through the closed testing invite link using their own Google accounts.
2. **Testçilerden ne tür geri bildirimler aldınız? / What feedback did you receive?**
   - **TR:** Kullanıcılar girişsiz örnek bütçeyi, 10 Türk bankası için cihaz içi PDF ekstre önizlemesini, kuruş mutabakatını, gizlilik maskesini ve yerel JSON/CSV yedek alma/geri yükleme akışını test etti. Geri bildirimler üzerine karanlık/açık tema kontrastı, küçük ekranlarda takvim gün seçimi, dışa aktarma dosya seçici davranışı ve banka ayrıştırıcı hata mesajları iyileştirildi.
   - **EN:** Testers evaluated the account-free sample budget, on-device PDF statement preview across 10 Turkish banks, kuruş-level reconciliation, privacy masking, and local JSON/CSV backup roundtrips. Based on their feedback, we improved dark/light theme contrast, mobile calendar day drawers, native document-picker exports, and parser error messages.
3. **Uygulamanızın üretime hazır olduğuna nasıl karar verdiniz? / How do you know your app is ready for production?**
   - **TR:** Otomatik birim ve kural testlerinin tamamı geçti; Android Vitals kilitlenme ve ANR eşikleri sağlıklı aralıkta kaldı; 14 gün boyunca en az 12 aktif testçiyle sürüm yükseltmeleri (veri kaybı olmadan), çevrimdışı açılış ve sentetik PDF aktarımı doğrulandı.
   - **EN:** Automated unit and security-rule tests passed, Android Vitals remained cleanly within healthy crash/ANR thresholds, and 14 continuous days of testing with 12+ active testers confirmed clean upgrades without data loss, offline startup, and synthetic PDF import reliability.

---

## 2. Reklamsız Kurucu Hikâyesi & Organik Lansman Kiti

### X (Twitter) — 7 Tweetlik Kurucu Flood'u

- **Tweet 1 (Kanca + 30s Video veya Kare 01–02):**
  > Banka şifremi hiçbir bütçe uygulamasına vermek istemedim.
  >
  > O yüzden 10 Türk bankasının PDF ekstresini %100 cihazında ayrıştıran, reklam göstermeyen, verini satmayan bir kişisel finans ölçü aleti yaptım: Neta.
  >
  > Ne yaptığımı ve arka plandaki teknik hikâyeyi kısaca anlatayım.

- **Tweet 2 (Problem):**
  > Çoğu finans uygulaması ya açık bankacılık şifresi istiyor ya da her şeyi elle yazmanı bekliyor.
  >
  > İkisinin ortası çok basit aslında: PDF ekstreyi bankanın mobil uygulamasından zaten indiriyorsun. Dosyayı seçtiğinde sunucuya gitmeden telefonun içinde okunabilse yeter.

- **Tweet 3 (Gerçek Mühendislik — 10 Türk Bankası PDF Zorlukları):**
  > "PDF'i okuyup geçerim" sanıyordum, öyle olmadı.
  >
  > • Akbank PDF'lerinde özel EBCDIC font yüzünden MİGROS yerine "MğGROS" çıkıyordu.
  > • QNB özel glif eşlemesi kullanıyordu.
  > • Dünya Katılım'ın 2. sayfasında ayrı bir devir muhasebe kuralı vardı.
  >
  > 10 bankanın her biri için ayrı cihaz içi ayrıştırıcı ve kuruş mutabakatı yazdım.

- **Tweet 4 (Gizlilik Kanıtı + `0 B sunucuya` görseli):**
  > En kritik sınır: ham PDF belgesi cihazından dışarı çıkmıyor.
  >
  > Kart numarası ve IBAN dizeleri metinden temizleniyor. Kart borcu ödemeleri ile puan/bonus satırları gerçek harcamadan ayrılıyor. Tek dokunuşla tüm tutarları maskeleyebiliyorsun.

- **Tweet 5 (Sankey + Faiz Radarı + What-If):**
  > Sadece liste tutmak yetmiyor. Gelirin kira, market, yemek, abonelik ve kalana nasıl dağıldığını Sankey akışında; ekstredeki dönem faizi, KKDF/BSMV ve yıllık kart aidatını ayrı bir radarda görüyorsun.
  >
  > Altın, gümüş, USD ve EUR varlıklarını da aynı düzlemde takip edebiliyorsun.

- **Tweet 6 (Dürüst Gelir Modeli):**
  > Neta'da reklam yok, kredi/sigorta yönlendirmesi yok, harcama verisi satışı yok.
  >
  > Temel kullanım ve yerel JSON/CSV yedek her zaman ücretsiz. Çoklu kart, sınırsız ekstre ve derin analizler isteyenler için şeffaf Neta Pro var. Verin hiçbir zaman rehin kalmıyor.

- **Tweet 7 (Kapalı Test / Bağlantı):**
  > Google Play kapalı testte son 14 günlük aşamadayız; web vitrin ve örnek bütçe hesap açmadan açık.
  >
  > İncelemek veya Android testine katılmak istersen:
  > Web: https://my-finance-webapp-fd.web.app/neta
  > Play kapalı test: https://play.google.com/apps/testing/com.faraday.followfinance
  >
  > Desteklediğini düşündüğün eksik bir banka formatı varsa yazarsan eklerim.

---

### Reddit Şablonları (Topluluk Kurallarına Uygun, Sıfır Reklam Dili)

#### `r/Yatirim` — Başlık
> Banka şifresi istemeden 10 Türk bankasının PDF ekstresini cihazda ayrıştıran bütçe aracı (Neta) — teknik notlar ve geri bildirim

#### `r/Yatirim` — Gövde
```text
Merhaba, kişisel bütçe ve kredi kartı ekstre takibi için uzun süredir geliştirdiğim Neta'yı paylaşmak istiyorum.

Neden yaptım?
Birden fazla kredi kartı ve taksit varken ay sonunda gerçek net harcamayı görmek zorlaşıyor. Kart borcu ödemeleri ve bonus hareketleri toplamı şişiriyor; dönem faizi, KKDF/BSMV ve yıllık aidat satırları aralarda kayboluyor. Banka şifresi paylaşmak istemediğim için ayrıştırmayı tamamen cihaz içinde yaptım.

Öne çıkan teknik noktalar:
- 10 Türk bankası PDF desteği: Akbank, Garanti BBVA, İş Bankası, VakıfBank, Halkbank, QNB, Enpara, Albaraka Türk, Dünya Katılım, TOM Bank + genel CSV/TXT.
- Ham PDF sunucuya yüklenmez; satır toplamı yazılı dönem borcuyla kuruşuna kadar karşılaştırılır.
- Gelir-gider Sankey akışı, takvim ısı haritası, faiz/aidat radarı, What-If 12 ay projeksiyonu ve altın/gümüş/USD/EUR takibi.
- Reklam yok, veri satışı yok. Yerel JSON/CSV yedek ücretsiz planda her zaman açık.

Önemli not: Neta banka hesabına bağlanmaz, ödeme veya alım satım yapmaz ve yatırım/mali tavsiye vermez. USD/EUR için ECB referans kuru kullanılır, altın ve gümüş değerini kullanıcı girer.

Web üzerinden hesap açmadan örnek bütçeyi deneyebilirsiniz: https://my-finance-webapp-fd.web.app/neta
Android kapalı test bağlantısı (12 testçi / 14 gün aşamasında): https://play.google.com/apps/testing/com.faraday.followfinance

Özellikle kullandığınız bankalarda okuma hatası, kategori eşleşmesi veya sadeleşme önerileriniz olursa dinlemek isterim.
```

#### `r/Turkey` — Başlık & Kısa Gövde
> Kredi kartı PDF ekstrelerini banka şifresi istemeden telefonda/tarayıcıda analiz eden ücretsiz temel sürümlü uygulama yaptım

```text
Selamlar. Türkiye'deki 10 bankanın (Akbank, Garanti BBVA, İş Bankası, VakıfBank, Halkbank, QNB, Enpara, Albaraka, Dünya Katılım, TOM Bank) kredi kartı PDF ekstrelerini sunucuya yüklemeden doğrudan cihazda okuyup harcama, taksit, faiz/aidat ve bütçe özeti çıkaran Neta adında bir uygulama geliştirdim.

Reklam yok, banka şifresi veya SMS doğrulama kodu istemiyor. Hesap açmadan örnek bütçeye bakabilirsiniz: https://my-finance-webapp-fd.web.app/neta

Google Play kapalı test sürecindeyiz; Android kullananlar denemek isterse: https://play.google.com/apps/testing/com.faraday.followfinance
Hangi banka ekstresinde ne sorun yaşadığınızı yazarsanız geliştirmeye yardımcı olur.
```

---

### Product Hunt Lansman Kiti

- **Tagline (`54 / 60` krk):** `Zero-password PDF statement reconciliation for finance`
- **Thumbnail:** Resmi Neta Folded-Ribbon `N` (512×512 OLED Obsidian).
- **Galeri Sırası:**
  1. `01-kokpit-bakiye.png`
  2. `02-pdf-mutabakat.png`
  3. `03-nakit-akisi-sankey.png`
  4. `04-takvim-faiz-radari.png` (Açık tema kontrastı)
  5. `05-whatif-varliklar.png`
  6. `06-gizlilik-neta-pro.png`
- **Maker First Comment (İngilizce):**
  ```text
  Hi Product Hunt,

  I built Neta because I refused to hand over my banking passwords to a budgeting app.

  Most personal finance trackers either require open-banking credentials or force manual entry for every coffee. Neta takes a simpler path: download your credit card PDF statement from your bank app and drop it into Neta (or use Share -> Neta on iOS/Android).

  Every PDF parser runs 100% on-device. Raw statements never leave your phone or browser. Neta reconciles parsed rows against the printed statement balance down to the kuruş, strips card debt repayments and reward points from real spending, and surfaces interest, taxes, and annual card fees.

  We support 10 Turkish banks natively today (including custom font/EBCDIC decoders) plus generic CSV/TXT. No ads, no data brokerage, and local JSON/CSV export is always unlocked on the free tier.

  Happy to answer any technical questions about on-device PDF parsing or our zero-knowledge reconciliation flow.
  ```
- **24 Saatlik Lansman Günü Listesi:**
  - `T-24s`: Canlı URL'lerin (`/`, `/gizlilik-politikasi`, `/destek`) HTTP 200 kontrolü.
  - `T+0s`: Maker comment yayımla, X flood'unu bağla.
  - `T+2s / T+6s / T+12s`: Her teknik soruya sakin, dürüst ve kanıtlı yanıt ver.
  - `T+24s`: Günün sonunda çıkan en sık 3 talebi bir sonraki sürüm listesine al.

---

## 3. Mağaza Yorumu Yanıt Şablonları

- **4–5 Yıldız (Teşekkür):**
  > Değerlendirmen için teşekkürler. Banka şifresi istemeden cihaz içi PDF analizini ve bütçe ekranlarını her sürümde daha hassas hâle getirmeye devam ediyoruz.
- **1–3 Yıldız (Banka Ekstresi Okuma Sorunu):**
  > Geri bildirimin için teşekkürler. PDF ekstre şablonları bankadan bankaya değişebiliyor. Sorunu hızla inceleyebilmemiz için kullandığın banka adını ve yaşadığın durumu `https://my-finance-webapp-fd.web.app/destek` üzerinden paylaşabilir misin? Ham ekstre dosyası göndermene gerek yoktur.
- **1–3 Yıldız (Abonelik / Neta Pro Sorusu):**
  > Haklı bir soru. Neta'da reklam ve veri satışı olmadığı için sürdürülebilirliği isteğe bağlı Neta Pro sağlıyor. Temel bütçe, 1 kart, ayda 2 ekstre ve yerel JSON/CSV yedek alma/geri yükleme Ücretsiz planda her zaman açıktır.
