# Mizan 4.0 — Premium Tasarım Dönüşümü Spesifikasyonu

**Tarih:** 2026-12-05  
**Dal:** `feature/tokyo-4.0`  
**Kapsam:** Web Komuta Merkezi + iOS/Android Mobil Kokpit + Çift Platformlu Pre-Login + İnteraktif Sankey Nakit Akışı

---

## 1. Amaç ve Mevcut Durum Teşhisi

Mizan'ın çekirdek finans motoru (6 banka PDF/EBCDIC/QNB/CSV cihaz-içi ayrıştırıcı, kuruş hassasiyetli muhasebe, ekstre mutabakatı, `1e6` mikro varlık değerleme, Firestore v3 sharded sync, Capacitor 8 iOS/Android kabuk) güçlü olmasına rağmen görsel katman şu nedenlerle sıradan ve yorucu duruyor:

- **Renk & Yüzey Yorgunluğu:** Lacivert-gri koyu mod (`#0E1116` / `#161B22`), açık modda sert koyu yeşil Kokpit kutusu (`#153B32`), body üzerinde sabit radial gradyanlar ve `.bento-card` içinde `.bg-sunken` iç kutuları (**card-in-card**).
- **Platform Ayrışması Yok:** Mobil ve web neredeyse aynı dikey kart dizisini daraltıp genişleterek gösteriyor; mobil üst bar 6 kontrolle sıkışıyor, web'de çok sütunlu komuta merkezi veya `⌘K` akışı yok.
- **Zayıf Pre-Login & İlk İzlenim:** Mevcut `ReleaseTour` statik 4 slayt + sade `<input type="range">` içeriyor; giriş ekranı (`AccessScreen`) düz ortalanmış bir form kartı.
- **Kısır Kokpit:** Ana ekran (`Cockpit.tsx`) tek kutu + 4 satırla boş kalıyor; harcama akışı, kategoriler ve düzenli ödemeler 2–3 tıklama derinde saklı.

---

## 2. Hedefler, Kapsam Dışı ve Dokunulmaz Çekirdek

### Hedefler
1. **Mizan'a Özgü Premium Görsel Dünya ("Obsidian & Sıcak Porselen Denge"):** `getquin` (monokrom İsviçre disiplini, 1px hairline, gölgesiz koyu yüzeyler, çok katmanlı Sankey) ve `Waia` (OLED siyah sinematik pre-login, canlı veri rengi, native iOS akışkanlığı) seviyesinde craft — ama Mizan'ın kendi denge kimliğiyle.
2. **Ortak Token, Ayrı Platform Mimarisi:** Tek `DESIGN.md` + `tokens.css` sözleşmesi; mobilde tek elle yönetilen iOS kokpit + yarı-saydam tab bar, web'de çok sütunlu komuta merkezi + `⌘K` komut paleti.
3. **Çift Platformlu Pre-Login:**
   - **Mobil / iOS (`< 800px`):** Waia çizgisinde saf OLED siyah, 5 adımlı animasyonlu değer turu (çizilen denge eğrisi → hedef seçimi → canlı Sankey → animasyonlu `Ekstre.pdf` tarama + satır dökümü → `%0→100` hazırlık çemberi → güven rozetli Apple/Google/E-posta girişi; her adımda `Geç`).
   - **Web Masaüstü (`≥ 800px`):** getquin çizgisinde **50/50 bölünmüş pre-login** (solda temiz giriş formu, sağda koyu zemin üzerinde canlı interaktif Sankey + PDF tarama önizlemesi).
4. **İmza Veri Görselleştirmesi (`CashflowSankey`):** Gerçek Mizan verileriyle çalışan, erişilebilir, mobil/web uyumlu, etkileşimli saf SVG Sankey Nakit Akışı (Kokpit, Ay Analizi, Harcama Detayları ve Pre-Login'de).
5. **Mevcut 5 Ana Sekmenin Korunması:** `Kokpit · İşlemler · Kartlar · Plan · Analiz` ve tüm hash/deep-link rotaları (`#/overview`, `#/transactions`, `#/cards`, `#/future/*`, `#/analysis`, `#/spending`, `#/assets`, `#/settings`) %100 korunur.

### Kapsam Dışı / Dokunulmaz Çekirdek
- `frontend/src/core/`, `domain/`, `analytics/`, `ingest/`, `sync/`, `functions/` iş mantığına dokunulmaz.
- Android `SharedPdfPlugin.java` / `SharedPdfCopy.java`, iOS `ShareExtension` / `SharedPdfInbox.swift`, Firestore kuralları ve v3 bucket şeması değişmez.
- Sahte App Store puanı, sahte kullanıcı yorumu, sahte abonelik paywall'ı veya gerçek olmayan banka bağlantısı iddiası **eklenmez**; yalnızca Mizan'ın gerçek güven vaatleri (`%100 Cihaz İçi PDF`, `Sıfır Banka Şifresi`, `Kuruş Mutabakatı`) kullanılır.
- Faz 1 & Faz 2 mobil sertleştirmeleri (zoom kilidi, `user-select: none`, `@capacitor/keyboard` uyumu, LIFO overlay stack, `prefers-reduced-motion`, PIN kilidi, privacy mask) %100 korunur.

---

## 3. Görsel Sözleşme — "Obsidian & Warm Porcelain Equilibrium"

### Renk Sistemi
| Rol | Koyu Mod (OLED Obsidian) | Açık Mod (Sıcak Porselen) | Kullanım |
|---|---|---|---|
| Uygulama Zemini | `#060709` | `#F7F6F2` | Ana tuval (gölgesiz, radial mesh yok) |
| Birincil Yüzey | `#0E1014` | `#FFFFFF` | Kartlar, paneller, ray, alt çubuk |
| İkincil / Gömülü Yüzey | `#15181F` | `#EFECE6` | Input dolguları, segment arka planları |
| Hover / Aktif | `#1C2029` / `#232833` | `#E8E4DC` / `#DFDAD0` | Etkileşim geri bildirimi |
| 1px Hairline | `rgba(255,255,255,0.08)` | `rgba(12,14,18,0.09)` | Tüm yüzey ayrımları (gölge yerine) |
| Güçlü Çizgi | `rgba(255,255,255,0.16)` | `rgba(12,14,18,0.18)` | Odak, aktif kenarlık |
| Ana Metin / İkincil | `#F5F7FA` / `#9BA3B0` | `#0C0E12` / `#555C68` | WCAG AA+ kontrast |
| Ana CTA (Monokrom) | Dolgu `#F5F7FA` · Metin `#060709` | Dolgu `#0C0E12` · Metin `#FFFFFF` | Birincil butonlar (yüksek kontrast, sıfır neon glow) |
| Denge Zümrütü (Pozitif / Gelir) | `#34D399` | `#057A55` | Gelir, pozitif denge, marka denge noktası |
| Gider Mercanı (Negatif) | `#FB7185` | `#BE123C` | Harcama aşımı, kayıp, hata |
| Sıcak Pirinç (Altın / Ödül) | `#D4AF6A` | `#9A6B1A` | Altın/gümüş varlıklar ve kart puanları |
| Uyarı Kehribarı | `#FBBF24` | `#B45309` | Eksik ekstre, limit yaklaşımı |

### Tipografi
- **Birincil Yazı Tipi:** Yerel paketlenen **`Schibsted Grotesk Variable`** (`@fontsource-variable/schibsted-grotesk`) — getquin'in `Unica77` çizgisinde keskin İsviçre neo-grotesk, tam Türkçe karakter (`ğüşİıöç`) desteği, sıfır ağ gecikmesi; `₺` için temiz sistem yedeği (`-apple-system, 'SF Pro Text'`).
- **Rakam Disiplini:** Tüm finansal tutarlarda `font-variant-numeric: tabular-nums lining-nums`, kuruş kısmında görsel dinginlik (`0.68em`, düşük opaklık).
- **Ölçek & Anti-Slop:** Başlıklarda sıkı tracking (`-0.025em` ile `-0.035em` arası; `-0.04em` sınırı aşılmaz), gereksiz `11px UPPERCASE` kicker etiketleri kaldırılır.

### Hareket (Emil Kowalski Disiplini)
- `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` (giriş/çıkış), `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)` (ekran içi geçiş), `--ease-ios: cubic-bezier(0.32, 0.72, 0, 1)` (mobil sheet).
- Tüm basılabilir kontrollerde `:active { transform: scale(0.97) }` (`120ms`); hover efektleri `@media (hover: hover) and (pointer: fine)` altında.
- `⌘K` komut paleti gibi yüksek frekanslı klavye aksiyonlarında **sıfır açılış gecikmesi**; animasyon bütçesi pre-login değer gösterimi, Sankey akış çizimi ve sheet/drawer geçişlerine ayrılır.
- Tam `prefers-reduced-motion` uyumu (ani/nazik opacity geçişi).

---

## 4. Ekran ve Bileşen Mimarisi

### 4.1 İmza Bileşen: `CashflowSankey.tsx`
- Saf React + SVG, harici grafik bağımlılığı yok.
- Gerçek `Analysis` verisinden 3 sütunlu (veya gelir yoksa 2 sütunlu) akış üretir:
  - Sol: `Kaydedilen Gelir` (veya `Toplam Harcama`)
  - Orta: Mizan Denge Omurgası
  - Sağ: En büyük 5–6 gider kategorisi + `Diğer` + pozitif `Gelirden Kalan`
- Etkileşim: Düğüme/şeride hover veya dokunmada ilgili akış vurgulanır, diğerleri %25'e sönükleşir; tıklamada ilgili kategori işlemleri açılır.
- Erişilebilirlik & Gizlilik: `aria-label` + açılır sayısal özet, `privateMode` aktifken tutarlar güvenli maskelenir.

### 4.2 Çift Platformlu Pre-Login (`ReleaseTour.tsx`, `AccessScreen.tsx`, `AccountSheet.tsx`)
- **Mobil / iOS (`< 800px`):** Saf `#000000` OLED tuval, üstte ince segmentli ilerleme çubuğu + `Geri` + `Geç`:
  1. **Karşılama:** Mizan amblemi + animasyonlu çizilen denge eğrisi + `"Mizan'a hoş geldin"` + `"Başla"` / `"Zaten hesabım var"`.
  2. **Hedef Seçimi (`1/4`):** 4 renkli ikon rozetli hedef kartı (seçilince kenarlık ve arka plan o hedefin rengiyle yumuşakça yanar).
  3. **Canlı Nakit Akışı (`2/4`):** Kendi kendini çizen interaktif `CashflowSankey` önizlemesi (`Örnek veri` etiketiyle).
  4. **Canlı PDF Ekstre Taraması (`3/4`):** Animasyonlu `Ekstre.pdf` tarama çubuğu → satırların kategori ve `Düzenli` etiketleriyle akması → `✓ Cihaz içi doğrulama` rozeti.
  5. **Hazırlık Çemberi (`4/4`):** `%0→%100` çok segmentli halka + Mizan yeteneklerinin sırayla onaylanması.
  6. **Giriş Ekranı:** Minimalist geometrik Mizan ufuk çizgisi + `"Tüm finansal dengen. Tek yerde."` + 2 gerçek güven rozeti (`%100 Cihaz İçi PDF` · `Sıfır Banka Şifresi`) + beyaz `"Apple ile devam et"`, hairline `"Google ile devam et"` ve `"E-posta ile devam et"` + `"Örnek veriyi incele"`.
- **Web Masaüstü (`≥ 800px`):** `getquin` tarzı **50/50 split**:
  - Sol panel: Temiz auth formu (Apple, Google, E-posta + `"Tanıtım turunu izle"` + yasal bağlantılar).
  - Sağ panel: Saf obsidian vitrin — `"Her kuruşun dengesi. Tek yerde."` + canlı sekme geçişli (`Nakit Akışı` | `PDF Ekstre` | `Bütçe Dengesi`) interaktif Mizan önizlemesi.

### 4.3 Web Komuta Merkezi vs. Mobil iOS Kokpit (`WorkspaceChrome.tsx`, `Cockpit.tsx`)
- **Web Masaüstü (`≥ 800px`):**
  - İnce `228px` sol ray: Mizan logosu, 5 ana sekme (ince sol/aktif yüzey vurgusu, şişkin nokta/çerçeve yok), hızlı `+ İşlem Ekle` & `Ekstre Yükle` aksiyonları, altta `Ayarlar`.
  - Temiz `60px` üst çubuk: Dönem seçici (`ScopeButton`) + `⌘K` Komut Paleti tetikleyicisi (`HeaderSearch` → anlık modal komut paleti) + Gizlilik Gözü + Hesap/Senkron.
  - Çok sütunlu Kokpit: Üstte getquin tarzı **4'lü satır içi KPI şeridi** (Harcama % çubuğu | Kaydedilen Gelir | Net Harcama | Gelirden Kalan), ortada 8/4 bölünmüş **İnteraktif Cashflow Sankey** + **Bütçe Kapasitesi & Kart/Varlık Özeti**, altta 7/5 **Son İşlemler** + **Kategori Payları & Düzenli Ödemeler**.
- **Mobil / iOS (`< 800px`):**
  - Sadeleştirilmiş 3 öğeli üst bar: Dönem seçici solda, Gizlilik Gözü + Arama + Hesap/Ayarlar sağda (asla sarma/taşma yok).
  - Yarı-saydam iOS alt sekme çubuğu (5 sekme, temiz aktif vurgu, garip kenarlıklı SVG hapları kalkar) + sağ altta klavye-duyarlı kompakt `+` hızlı aksiyon.
  - Tek bakışta Kokpit: Düz tipografik bakiye başlığı (kutu içinde kutu yok!) → 2 sütunlu Gelir / Gider mini şeridi + ince harcama çizgisi → Hızlı `+ İşlem` / `Ekstre Yükle` hapları → Kompakt **Cashflow Sankey** → Hairline `Son işlemler` ve `Harcama limiti`.

### 4.4 Tüm Alt Ekranların Bütünleştirilmesi
- `SpendingView` & `MonthAnalysisView`: Üstte ortak Cashflow KPI şeridi + Sankey/Günlük akış + card-in-card olmadan sade kategori ve işyeri listeleri.
- `TransactionsSheet` / `TransactionList` / `TransactionItem` / `FinancialCalendarView`: Hairline defter satırları, temiz kategori rozetleri, monokrom filtre barı.
- `CardsView` / `CardDetailView` / `StatementView`: Fiziksel banka kartları korunur; cüzdan özeti ve ekstre mutabakat başlığı düz obsidian/porselen hairline diline çekilir.
- `FutureView` (`BudgetBalanceSection`, `PaymentsSections`, `ForecastAndGoalSections`): getquin çizgisinde sade `Düzenli Ödemeler / Abonelikler` listesi ve iç içe kutusuz bütçe limit çubukları.
- `AnalysisView` & `AssetsView`: Temiz dönem komuta şeridi, yüksek okunaklı grafikler, altın/gümüş varlıklarda kontrollü sıcak pirinç aksanı.
- `SettingsSheet`, `EntrySheet`, `ImportSheet`, `LockScreen`, `Modal`: Tek tip hairline input/select/sheet dili.

---

## 5. Uygulama Fazları ve Doğrulama Kapısı

1. **Faz 1 — Temel Token & Tipografi:** `@fontsource-variable/schibsted-grotesk` kurulumu, `tokens.css`, `index.css`, `components.css`, `hero-light.css`, `tailwind.config.ts`, `index.html`.
2. **Faz 2 — İmza Bileşenler:** `CashflowSankey.tsx` + birim testi + Web `⌘K` Komut Paleti (`HeaderSearch.tsx`).
3. **Faz 3 — Çift Platformlu Pre-Login & Onboarding:** `ReleaseTour.tsx`, `release-tour.css`, `AccessScreen.tsx`, `access.css`, `AccountSheet.tsx`, `App.tsx` (WorkspaceAccess split görünümü).
4. **Faz 4 — Platform Ayrışmalı Kabuk & Kokpit:** `WorkspaceChrome.tsx`, `workspace.css`, `workspace-shell.css`, `Cockpit.tsx`, `cockpit.css`.
5. **Faz 5 — Alt Ekranların Tam Görsel Bütünleştirilmesi:** `SpendingView`, `MonthAnalysisView`, `TransactionsSheet`/`TransactionItem`, `CardsView`/`StatementView`, `FutureView`, `AnalysisView`, `AssetsView`, `Modal`/`EntrySheet`/`ImportSheet`/`SettingsSheet`.
6. **Faz 6 — Doğrulama, Görsel Denetim & Dokümantasyon:**
   - `npm run typecheck`, `npm test`, `npm run build`
   - Canlı Vite sunucusu üzerinden masaüstü (`1440×900`, koyu + açık) ve mobil (`390×844`, koyu + açık) ekran görüntüleriyle görsel denetim ve kusur temizliği
   - `.agents/skills/impeccable/scripts/impeccable detect --json --changed` kontrolü + Emil Kowalski hareket denetimi
   - `DESIGN.md`, `.impeccable/design.json`, `MOTION.md` ve `docs/STITCH_MASTER_PROMPT.md` yazımı
   - Android (`cap sync` + Gradle compile) & iOS (`ios:sync` + `ios:validate`) senkron doğrulaması
