# Neta 5.0 — Faz 0–2 Görsel Konsept Paketi ve Onay Kapısı

> **Durum:** Onay bekleniyor. **KESİN KURAL 0** uyarınca `frontend/src/` altında tek satır üretim kodu değiştirilmemiştir.

---

## Faz 0: Aktive Edilen ve Yeni Eklenen Skiller

### Mobbin Bağlantı Durumu
- **Durum:** Mobbin MCP ana oturumda bağlıdır, ancak araç çağrısı ücretli plan gereksinimi nedeniyle reddedildi:
  > Mobbin MCP requires a paid plan. Upgrade at https://mobbin.com/pricing?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp to continue.
- **Kural Gereği:** Sorry, the Mobbin MCP isn't working right now — the connected Mobbin account's plan does not include MCP access ([Mobbin Fiyatlandırma](https://mobbin.com/pricing)). Bellekten veya web aramasından uydurma Mobbin ekran referansı eklenmemiştir; ücretli plan açıldığında talep üzerine canlı referans ekranları çekilebilir.

### Aktive Edilen ve Yeni Kurulan Skill Tablosu

| Kategori | Skill | Durum | Rol / Kapsam Notu |
| --- | --- | --- | --- |
| **Tasarım ve Anti-Slop** | `impeccable` (`impeccable.cmd context`) | Kurulu · Aktive edildi | Görsel dünya, yüzey modu (`Persuade` / `Operate`), tasarım denetimi |
| **Tasarım ve Web** | `design-taste-frontend`, `frontend-design`, `apple-design`, `emil-design-eng` | Kurulu · Aktive edildi | Landing zanaatı, Apple fluid motion, Emil Kowalski tasarım mühendisliği |
| **Modern Web Standartları** | `modern-web-guidance` (CLI `search` / `retrieve`) | Kurulu · Aktive edildi | Dialog, Popover, Anchor Positioning, Dark Mode, `:focus-visible`, `natural-interactions` |
| **Görsel Konsept** | `stitch` (OAuth bağlı · Proje `9937729589151056152`) | Kurulu · Aktive edildi | **8 adet** canlı Stitch Canvas ekranı (Dark ve Light — Web + Mobil) üretildi |
| **UX ve Mobil Doğrulama** | `ux`, `ux-audit`, `web-design-guidelines`, `capacitor-apple-review-preflight`, `greenlight`, `fix-layout-shift` | Kurulu · Hazır (Faz 4–5) | Etkileşim kontrol listeleri, 0 CLS, mağaza uyumluluğu |
| **Animasyon (Yeni — `emilkowalski/skills`)** | `review-animations`, `animation-performance`, `animation-vocabulary`, `improve-animations`, `find-animation-opportunities`, `gestures`, `mobile-native`, `choreograph`, `pick-ui-library`, `interrupt-ui` | **Yeni eklendi** (10 skill) | Hareket kalite kapısı, jest/çekmece fiziği, WebView native hijyeni, kütüphane seçimi |
| **Veri Görselleştirme (Yeni)** | `andy-spike/skills@recharts`, `anthropics/knowledge-work-plugins@data-visualization` | **Yeni eklendi** (2 skill) | Recharts 2.x React grafik desenleri; `data-visualization` kod örnekleri Python tabanlı olmakla birlikte grafik türü seçimi ve renk körlüğü rehberi olarak kullanılmaktadır |
| **Motion Arama Notu** | `npx skills find motion` / `framer-motion` | İncelendi · Çakışma nedeniyle eklenmedi | `emilkowalski/skills` (10 skill) tüm web/Spring/jest disiplinini kapsadığından ve topluluk `framer-motion` skilleri eski API'ye dayandığından gereksiz çakışma yaratmamak için eklenmedi |

> **PRODUCT.md Uyarısı (`impeccable context`):** `PRODUCT.md` içindeki `## Platform` satırı şu an `adaptive (Web Desktop Command Center + iOS / Android Capacitor WebView)` şeklinde olduğu için Impeccable bunu `web` olarak okuyor; Faz 3'te onay sonrası yalnızca `adaptive` olarak temizlenecek.

---

## Faz 1: Mevcut Ürün Teşhisi ve "AI Slop" Temizlik Haritası

Mevcut üretim kodu (`frontend/src/`), `DESIGN.md`, `MOTION.md`, `tokens.css` ve `.impeccable/review/` referansları incelendiğinde tespit edilen somut kusurlar:

### 1. Kritik Görsel ve İşlevsel Kusurlar (Koddan Doğrulandı)
1. **Light Mode WebLanding Kontrast Hatası (`app/web-landing.css:170-174, 660-662`):** `.neta-sim` ve `.neta-landing__closing` bileşenleri `background: var(--cockpit-bg)` ve sabit `color: #f4f7fa` kullanıyor. `tokens.css` Light Mode'da `--cockpit-bg: #FFFFFF` olduğu için açık temada **beyaz zemin üzerinde beyaz yazı** görünüyor.
2. **6 Ana Ekranda ve Grafiklerde Gizlilik Modu (Privacy Mask) İhlali (`app/App.tsx:851-858`, `ui/charts.tsx`):**
   - `AnalysisView`, `FutureView`, `CardsView`, `CardDetailView`, `StatementView` ve `AssetsView` `privateMode` prop'unu hiç almıyor.
   - `ui/charts.tsx` içindeki `DailySpendChart`, `MonthlyFlowChart`, `CommitmentChart`, `WeekdayChart`, `CashFlowChart`, `GoalTrajectoryChart`, `SpendingPulse.tsx` ve `BudgetRibbon.tsx` gizlilik modunda Y ekseni etiketlerini ve tooltip'lerdeki `₺` tutarlarını gizlemiyor.
   - `CashflowSankey.tsx:433` `aria-label` özelliği `privateMode` açıkken bile toplam tutarı ekran okuyucuya açık metin veriyor; `Cockpit.tsx:416-417` limit açıklamasında `${money(limit)}` maskelenmiyor.
3. **Yanlış Semantik Grafik Rengi (`ui/charts.tsx:276,344`, `ui/SpendingPulse.tsx:69,108,119`, `views/OverviewDaily.tsx:253,318`):** Harcama grafikleri (`DailySpendChart`, `MonthlyFlowChart`, `SpendingPulse`, `OverviewDaily`) harcamayı `var(--accent)` (Zümrüt Yeşili) ile boyuyor; bu yüzden `MonthlyFlowChart` içinde harcama sütunları gelir çizgisiyle aynı yeşil tonda karışıyor (`tokens.css` içindeki `--series-spend` kullanılmamış).
4. **Banka Sayısı Bilgi Sapması (`app/WebLanding.tsx:115-123, 136`, `app/PreLoginShowcase.tsx:266`, `app/ReleaseTour.tsx:349`):** `frontend/src/ingest/banks/` altında **10 Türk bankası** (`akbank`, `albaraka`, `dunyakatilim`, `enpara`, `garanti`, `halkbank`, `isbank`, `qnb`, `tombank`, `vakifbank`) + CSV ayrıştırıcısı mevcutken tüm ön-giriş metinleri hâlâ **"6 Banka"** yazıyor.

### 2. "AI Slop" ve Tasarım Borcu Kalıntıları
- **WebLanding Şablon Bento Izgarası (`app/WebLanding.tsx`, `web-landing.css:365,410`):** Numaralı kart düzeni, dekoratif `radial-gradient` parıltılar ve `text-transform: uppercase` büyük harf mikro etiketler duruyor.
- **Yasak Mor/Lavanta Vurgu (`app/ReleaseTour.tsx:47,58`, `PreLoginShowcase.tsx:19`):** `#A78BFA` mor renk onboarding ve demo Sankey içinde hâlâ kullanılıyor.
- **3 Seviye Kutu-İçinde-Kutu Kalabalığı:** `CardDetailView.tsx:152` eski `.bento-card` içinde kenarlıklı kutular barındırıyor; `AnalysisView.tsx` ve `AssetsView.tsx` benzer iç içe kutu kalıplarını sürdürüyor.
- **Çift Donut Tekrarı (`views/AnalysisView.tsx:584` ve `CategoryExplorerSection.tsx:43`):** Aynı analiz ekranında üst üste iki özdeş `InteractiveDonutChart` çiziliyor.

### 3. Grafik Etkileşimi, Hareket ve Web/Mobil Ergonomi Boşlukları
- **Scrubbing Yok:** Trend ve nakit akışı grafikleri parmakla/fareyle sürüklenerek üst başlık tutarını canlı güncellemiyor; ay/gün geçişinde `hapticTap` yok.
- **Bütçe Temposu ve What-If Şelalesi Yok:** `BudgetRibbon` yalnızca statik daire + çubuk; ideal günlük tempo eğrisi ve ay sonu projeksiyonu yok. `WhatIfScenarioBridge` tamamen metin + preset/slider; şelale (waterfall) grafiği yok.
- **Mobil Takvim Ergonomisi (`FinancialCalendarView.tsx`):** Mobilde bir güne dokunulduğunda detay listesi takvimin çok altında kalıyor (anlık gün çekmecesi yok) ve ısı ölçeği lejantı (`Az → Yoğun`) eksik.
- **Hareket ve Performans Kusurları:** `cockpit.css:213` GPU dışı `transition: width` kullanıyor; `MoneyValue.tsx` her ekran açılışında `%84 → %100` gereksiz sayım ve 60fps React state re-render üretiyor; `Modal.tsx` sürükleme matematiği Apple momentum projeksiyonu (`project(v, 0.998)`) ve yarıda kesilebilir spring kullanmıyor.

---

## Faz 2: Görsel Konsept Paketi (6 Parça)

### Canlı Etkileşimli Önizleme ve Stitch Canvas Linkleri
- **Canlı Etkileşimli HTML/SVG Prototip (Dark/Light + Tam Gizlilik Modu + 6 Canlı Grafik + Altın/Döviz Portföyü + Erişilebilir Tablolar + 0ms ⌘K):** [docs/concept-v5/index.html](index.html)
- **Canlı Prototip Doğrulanmış Ekran Görüntüleri (`docs/concept-v5/shots/`):**
  - [desktop-dark-1440.png](shots/desktop-dark-1440.png) (1440×900 OLED Obsidian)
  - [desktop-light-1440.png](shots/desktop-light-1440.png) (1440×900 Sıcak Taş Porselen)
  - [desktop-privacy-1440.png](shots/desktop-privacy-1440.png) (1440×900 Gizlilik Modu Açık — sıfır tutar sızıntısı)
  - [mobile-dark-390.png](shots/mobile-dark-390.png) (390×844 Mobil Kompakt Üst Çubuk)
- **Google Stitch Konsept Projesi (8 Ekran — Dark ve Light, Web ve Mobil):** [Open in Stitch Canvas](https://stitch.google.com/projects/9937729589151056152)
  1. [Web Landing ve 50/50 Pre-Login — Light + OLED](https://stitch.google.com/projects/9937729589151056152?node-id=ae5b0698f8d04a0cafee55d08c7a284e) · [stitch-03-web-landing.png](assets/stitch-03-web-landing.png)
  2. [Web Landing ve Pre-Login — Tam OLED Koyu](https://stitch.google.com/projects/9937729589151056152?node-id=83881ddc996744b6b3151ec192980f4a) · [stitch-04-web-landing-dark.png](assets/stitch-04-web-landing-dark.png)
  3. [Web Masaüstü Komuta Merkezi — Kokpit (Dark OLED)](https://stitch.google.com/projects/9937729589151056152?node-id=5825fc8ba22e4778be4af0750a910082) · [stitch-01-desktop-cockpit.png](assets/stitch-01-desktop-cockpit.png)
  4. [Web Masaüstü Komuta Merkezi — Analiz (Light Porcelain)](https://stitch.google.com/projects/9937729589151056152?node-id=229bdedd14b84f158aeb828ca1c4e91e) · [stitch-05-desktop-analysis-light.png](assets/stitch-05-desktop-analysis-light.png)
  5. [Mobil Native — Kokpit (390×844 Dark OLED)](https://stitch.google.com/projects/9937729589151056152?node-id=a920ea6678254453b82978243ad7e792) · [stitch-02-mobile-cockpit.png](assets/stitch-02-mobile-cockpit.png)
  6. [Mobil Native — Kartlar Cüzdanı (390×844 Dark OLED)](https://stitch.google.com/projects/9937729589151056152?node-id=e4580db92f9b4bf5804c764b01583857) · [stitch-06-mobile-cards-dark.png](assets/stitch-06-mobile-cards-dark.png)
  7. [Mobil Native — İşlemler ve Detay Çekmecesi (390×844 Light Porcelain)](https://stitch.google.com/projects/9937729589151056152?node-id=7f6e410adb014b75b46c630a85f8aa18) · [stitch-07-mobile-transactions-light.png](assets/stitch-07-mobile-transactions-light.png)
  8. [Mobil Native — Altın ve Döviz Varlıklar (390×844 Light Porcelain)](https://stitch.google.com/projects/9937729589151056152?node-id=b269aa417e7343d4a6485b074ec53b62) · [stitch-08-mobile-assets-light.png](assets/stitch-08-mobile-assets-light.png)
- **Mobil 3’lü Ekran Akışı (Dark OLED Birleşik Görünüm):** [04-mobile-suite-dark.jpg](assets/04-mobile-suite-dark.jpg) (Kokpit · Kartlar Cüzdanı · İşlemler)

---

### Parça 1 — Görsel Kimlik ve Anti-AI-Slop Yönü ("Ölçü Aleti Disiplini")

| Token Rolü | Koyu (OLED Obsidian) | Açık (Sıcak Taş Porselen) | Kullanım Kuralı |
| --- | --- | --- | --- |
| Zemin (`--bg`) | `#050608` | `#F5F4EF` | Daha sıcak taş-porselen açık zemin; beyaz paneller gölgesiz ayrışır |
| Yüzey (`--bg-raised`) | `#0C0E12` | `#FFFFFF` | Düz 1px saç kılı paneller (`--shadow-card: none`) |
| İç Hazne (`--bg-sunken`) | `#13161C` | `#ECE9E1` | Input alanları, pasif segmentler, çizelge arka planı |
| Saç Kılı (`--line` / `--line-strong`) | `rgba(255,255,255,0.085)` / `0.17` | `rgba(11,13,17,0.085)` / `0.18` | İstirahat halinde tek ayrım sistemi |
| Monokrom CTA (`--cta` / `--cta-text`) | `#F5F7FA` / `#050608` | `#0B0D11` / `#FFFFFF` | Aksiyonlar monokrom; renk %100 finansal sinyale ayrılır |
| Gelir / Pozitif (`--positive`) | `#34D399` | `#047857` | Gelir akışı, pozitif fark, kuruş mutabakatı onayı |
| Harcama / Negatif (`--negative` / `--series-spend`) | `#F4728A` | `#C81E45` | **Tüm** harcama serilerinde standart (artık asla yeşil değil) |
| Uyarı / Tempo Sapması (`--warning`) | `#FBBF24` | `#B45309` | %75–95 limit bandı, yaklaşan kesim, ekstre farkı |
| Değerli Maden (`--gold`) | `#D4AF6A` | `#9A6B1A` | Yalnızca Altın / Gümüş / Döviz ve kart puanları |
| Yapısal / Abonelik (`--info`) | `#38BDF8` | `#0369A1` | Yasak `#A78BFA` morun yerine kesin buz-mavi / kobalt |

- **Tipografi:** Yerel `@fontsource-variable/geist` (`tabular-nums lining-nums`), büyük rakamlarda sıkı negatif tracking (`-0.032em`), gövdede `0`, doğal cümle düzeni Türkçe etiketler (sıfır 11px ALL-CAPS).
- **Kesin Yasaklar:** Mor-neon AI gradyanları, kart gölgeleri, kutu-içinde-kutu, süs cam efekti (yalnızca mobil üst/alt bar ve modal perdesi), sahte yıldız/yorum/Pro paywall rozetleri.

---

### Parça 2–4 — Yüzey Mimarisi Özeti
- **Web Landing ve Pre-Login (`1440×900` — Light + OLED ve Tam Dark OLED):** 10 Türk Bankası PDF şeridi, sıfır şifre garantisi, gerçek canlı Sankey + Gizlilik Maskesi önizlemesi (`stitch-03` & `stitch-04`). Eski bento ve Light Mode beyaz-üstü-beyaz kontrast hatası kesin çözülür.
- **Web Masaüstü Komuta Merkezi (`≥1100px` — Dark Kokpit ve Light Analiz):** Sabit `228px` 5 hedefli sol ray (`Kokpit · İşlemler · Kartlar · Plan · Analiz` + alt `Varlıklar · Ayarlar`), `0ms` `⌘K` komuta paleti, 4 hücreli saç kılı bakiye şeridi, tekilleştirilmiş Analiz ekranı (`stitch-01` & `stitch-05`).
- **Mobil Native App (`<768px`, Capacitor 8 — Dark ve Light):** Tek satır yarı saydam üst bar, `>=44×44px` başparmak hap aksiyonları, yatay `scroll-snap` mat fiziksel kart cüzdanı ve kuruş mutabakatı rozeti (`stitch-02`, `stitch-06`, `04-mobile-suite-dark.jpg`), gün gruplu defter + hız duyarlı alt çekmece (`stitch-07`), Altın/Döviz varlık portföyü ve dürüst güven rozeti (`stitch-08`), yarı saydam 5 sekmeli alt bar.

---

### Parça 5 — 6 Modern Finans Grafiği Etkileşim Şartnamesi

| # | Grafik | Etkileşim ve Davranış | Privacy Mask ve Erişilebilirlik |
| --- | --- | --- | --- |
| 1 | **CashflowSankey** | Hover/dokunma/klavye ile tek akış yolunu DOM'u silmeden izole eder (diğerleri `%14` opaklığa iner); kategoriye tıklayınca `openTransactions({ category })`. İnce satırlar için kılavuz lider çizgisi. | `privateMode` açıkken başlık, SVG etiketleri, `aria-label` ve açılır HTML tablo tamamen `••••` / "gizli". |
| 2 | **Crosshair Scrubbing Nakit Akışı ve Net Değer** | `PointerEvent` + viewBox-ölçekli 1:1 saç kılı kılavuz sürükleme + `Nakit Akışı \| Net Değer` geçişi + ok tuşlarıyla klavye scrubbing; üst tutar `tabular-nums` ile anlık güncellenir; ay geçişinde `hapticTap()`. | Y ekseni `••`, üst tutar `••••`, fark yüzdesi `••%`, açılır erişilebilir HTML tablo maskeli. |
| 3 | **Bütçe Tempo ve Burn-Down (`SpendingPulse` & `BudgetRibbon`)** | Kesikli ideal günlük tempo vs. gerçekleşen kümülatif harcama + matematiksel doğrusal ay sonu projeksiyonu; akıllı eşik renk geçişi (`Güvenli <75%`, `Dikkat 75–95%`, `Limit Aşımı >95%`). | Tüm eksenler, rozet, limit ve tahmin tutarı maskelenir. |
| 4 | **Harcama Isı Haritası ve Takvim (`FinancialCalendarView`)** | Tema duyarlı 4 kademeli yoğunluk matrisi + `Az → Yoğun` ölçeği + 4 olay noktası (Gelir, Kesim, Son ödeme, Abonelik). Mobilde güne dokununca anlık çekmece. | `privateMode` açıkken ısı tonu 0'a çekilir, hücre tutarları ve çekmece tutarları gizlenir, olay noktaları kalır. |
| 5 | **Kategori Keşfi ve Karşılaştırma (`CategoryExplorer`, `MonthOverMonthRadar`)** | Çift donut kaldırılır: tek patlayan Donut + yatay pay çubuğu + 6 aylık mikro sparkline + `−%` / `+%` değişim rozeti + alt işlem defteri çift yönlü senkronize. | Tüm kategori tutarları, pay yüzdeleri, değişim oranları ve senkron işlem tutarları maskelenir. |
| 6 | **What-If Şelale (`WhatIfScenarioBridge`) ve Altın/Döviz (`AssetsView`)** | Kaydırıcı ve switch'lere anında tepki veren şelale köprüsü (`Başlangıç → +Portföy → −Kart Borcu → +Mevcut Tempo → +Ek Tasarruf → 12 Ay Sonu`). Altın/Gümüş/USD/EUR dağılım çubuğu ve dürüst `Gözlemlenmiş geçmiş` vs `Tahmini canlı kur (ECB / Manuel)` güven seçicisi. | Şelale ekseni, hedef tutarı, düğme tutarları, slider, gram/döviz miktarları ve TL karşılıkları tamamen maskelenir. |

---

### Parça 6 — Hareket Planı ve Yeni npm Paket Önerisi

#### Hareket Politikası
- **0 ms (Sıfır animasyon):** `⌘K` / `Ctrl+K` Komut Paleti açılış/kapanış, anlık arama/filtreleme, dönem değişimi (günde 100+ tekrar).
- **120–160 ms Tactile CSS (`--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`):** Buton `:active` `scale(0.97)`, satır hover (yalnızca `@media (hover: hover) and (pointer: fine)`), popover `transform-origin` açılışları (asla `scale(0)` yok; `0.95 → 1`).
- **Spring / Gesture / `layoutId`:** Aktif sekme ve segment göstergesi (`layoutId`, `bounce: 0`), mobil alt çekmece hız projeksiyonu (`project(v, 0.998)` + rubber-banding).
- **Tam Reduced Motion ve GPU Hijyeni:** Sıfır `transition: all`, sıfır `width`/`height` animasyonu (`scaleX` / `transform` / `opacity` / `clip-path`), tüm hareketler `prefers-reduced-motion: reduce` altında yumuşak `opacity` geçişine düşer.

#### Önerilen npm Paketleri (Gerçek npm Registry Sürümleri)

| Paket | Güncel Sürüm | Unpacked / Tahmini Gzip | Öneri ve Gerekçe |
| --- | --- | --- | --- |
| **`motion`** (`motion/react` + `LazyMotion` + `domAnimation`) | `15.0.2` | ~16 KB gzip (tree-shaken `m` + `domAnimation`) | **ÖNERİLİR:** `layoutId` aktif sekme/segment, yarıda kesilebilir spring ve global `<MotionConfig reducedMotion="user">`. |
| **`@number-flow/react`** | `0.6.2` | 25 KB unpacked (~4.5 KB gzip) | **ÖNERİLİR:** Mevcut `MoneyValue` içindeki 60fps React re-render döngüsünü kaldırır; scrubbing ve dönem değişiminde gerçek 0-CLS basamak silindiri sağlar. |
| **`vaul`** | `1.1.2` | 184 KB unpacked (~6 KB gzip) | **ÖNERİLMEZ (Mevcut `Modal.tsx` / `FlowScreen` iyileştirmesi önerilir):** Mizan'ın mevcut `Modal.tsx` bileşeni Android donanım geri tuşu (LIFO `pushOverlay`), iOS `visualViewport` klavye takibi ve native `<dialog>` katmanına sıkı bağlıdır. Mevcut `useSheetDragDismiss` kancasına Apple momentum projeksiyonu (`project(v, 0.998)`) ve spring geri sekme eklemek hem ~6 KB tasarruf eder hem Android/iOS regresyon riskini sıfırlar. |

---

## Zorunlu Onay Kapısı

Faz 3'e (`DESIGN.md` / `MOTION.md` kilitleme, `tokens.css` güncelleme, paket kurulumu ve `frontend/src/` uygulaması) geçmeden önce onayını bekliyorum — **"Bu tarz bir app yapacağım, onaylıyor musun? Neleri değiştirelim?"**
1. **Görsel yön ve renk sistemi:** *OLED Obsidian (`#050608`) + Sıcak Taş Porselen (`#F5F4EF`)* paleti, tüm harcama grafiklerinin kızıl-mercan (`#F4728A` / `#C81E45`) olması ve yasak morun buz-maviye (`#38BDF8` / `#0369A1`) çekilmesi onaylı mı?
2. **Ekran maketleri ve 6 modern finans grafiği:** Canlı [index.html](index.html) önizlemesi ve [Stitch Canvas (8 ekran)](https://stitch.google.com/projects/9937729589151056152) üzerinde değiştirmek veya eklemek istediğin bir detay var mı?
3. **Paket seçimi:** `motion@15.0.2` + `@number-flow/react@0.6.2` kurulup `vaul` yerine mevcut `FlowScreen` çekmecesinin Apple spring/momentum ile güçlendirilmesi onaylı mı (yoksa `vaul` da kurulsun mu)?
