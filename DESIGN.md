---
title: "Design System: Neta 4.0 — Obsidian & Warm Porcelain Equilibrium"
version: "4.0"
updated: "2026-12-06"
colors:
  light:
    bg: "#F7F6F2"
    bg-raised: "#FFFFFF"
    bg-sunken: "#EFECE5"
    bg-hover: "#EAE6DE"
    bg-active: "#E2DDD3"
    line: "rgba(12, 14, 18, 0.085)"
    line-strong: "rgba(12, 14, 18, 0.16)"
    text: "#0C0E12"
    text-muted: "#555C68"
    text-faint: "#78808D"
    cta: "#0C0E12"
    cta-hover: "#20242C"
    cta-text: "#FFFFFF"
    accent: "#057A55"
    accent-hover: "#046848"
    accent-text: "#046A4A"
    positive: "#057A55"
    negative: "#BE123C"
    warning: "#B45309"
    gold: "#9A6B1A"
    series-income: "#057A55"
    series-spend: "#C81E45"
    series-neutral: "#64748B"
  dark:
    bg: "#060709"
    bg-raised: "#0E1014"
    bg-sunken: "#14171D"
    bg-hover: "#1B1F27"
    bg-active: "#222731"
    line: "rgba(255, 255, 255, 0.08)"
    line-strong: "rgba(255, 255, 255, 0.16)"
    text: "#F5F7FA"
    text-muted: "#9BA3B0"
    text-faint: "#7E8796"
    cta: "#F5F7FA"
    cta-hover: "#FFFFFF"
    cta-text: "#060709"
    accent: "#34D399"
    accent-hover: "#4ADEA8"
    accent-text: "#4ADEA8"
    positive: "#34D399"
    negative: "#FB7185"
    warning: "#F59E0B"
    gold: "#D4AF6A"
    series-income: "#34D399"
    series-spend: "#F4728A"
    series-neutral: "#94A3B8"
typography:
  sans: "'Geist Variable', -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', Roboto, sans-serif"
  mono: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
  numerals: "tabular-nums lining-nums"
rounded:
  xs: "6px"
  sm: "8px"
  base: "10px"
  lg: "14px"
  xl: "18px"
  pill: "9999px"
spacing:
  unit: "4px"
  scale: [4, 6, 8, 12, 16, 20, 24, 32, 40, 48]
  hit-target: "44px"
components:
  - "CashflowSankey"
  - "MerchantBadge (100% Legal On-Device Brand Monogram Engine)"
  - "HeaderSearch (Cmd+K Command Palette)"
  - "ReleaseTour (OLED 5-step Pre-Login Onboarding)"
  - "AccessScreen (50/50 Desktop Split & Full-Bleed iOS Pre-Login)"
  - "WorkspaceChrome (Desktop 228px Command Rail & Native Translucent Mobile Tab Bar)"
  - "Cockpit (Multi-Column Desktop Command Center & Zero-Clutter Mobile Cockpit)"
---

# Neta 4.0 Tasarım Sistemi — Obsidian & Warm Porcelain Equilibrium

## 1. Overview

**Neta** (*"Paranın en net hâli"*), kişisel finansal denge (gelir, gider, kredi kartı ekstre mutabakatı, abonelikler, taksitler ve altın/döviz portföyü) için tasarlanmış **gizlilik-öncelikli, cihaz-içi PDF ayrıştırmalı** kişisel finans uygulamasıdır.

- **Marka İkonu (Neta Folded-Ribbon `N`):** Saf OLED obisidyen zemin içinde iki keskin beyaz mimari sütunu canlı zümrüt katlanmış akış şeridiyle birleştiren `N` monogramı. Web (`favicon.svg`), iOS `1024×1024` tam taşmalı AppIcon ve Android Adaptive/Monochrome ikonlarının tek kaynağıdır.

Tasarım sistemi **"Ortak Token, Ayrı Yerleşim"** ilkesiyle çalışır:
- **Görsel Dünya:** Saf OLED siyah / mat obisidyen koyu tema (`#060709` / `#0E1014`) ve sıcak porselen açık tema (`#F7F6F2` / `#FFFFFF`). Kutu-içinde-kutu kalabalığı, istirahat halindeki kart gölgeleri ve süs amaçlı gradyan parlamaları kesinlikle yasaktır; hiyerarşi yalnızca **1px saç kılı çizgiler (hairlines)**, kontrollü boşluk ve keskin tipografiyle kurulur.
- **Monokrom Komuta Eylemleri:** Birincil aksiyon butonları koyu temada yüksek kontrastlı beyaz (`#F5F7FA`), açık temada kömür siyahıdır (`#0C0E12`). Renk yalnızca canlı finansal veriye ve Mizan semantik sinyallerine (gelir/pozitif, gider/negatif, uyarı, değerli madenler) ayrılır.
- **Platform Ayrımı (3 Kademeli Adaptive Sistem):**
  - **Web Masaüstü (`≥ 1100px`) — Komuta Merkezi:** `228px` sabit sol gezinme rayı, anlık (`0ms`) `⌘K` Komut Paleti, 12 sütunlu çok panelli Kokpit / Analiz ızgaraları ve dengeli 2 sütunlu Ayarlar düzeni.
  - **Tablet (`768px–1099px`) — Yatay Gezinme:** Üst yatay rota şeridi (`.workspace-tablet-nav`), tek/çift sütunlu nefes alan paneller.
  - **iOS / Android Mobil (`< 768px`) — Tek El Kokpiti:** Saf `#000000` OLED 5 adımlı giriş akışı, tek satırlı üst başlık, yarı saydam yerel alt sekme çubuğu, yatay kaydırmalı cüzdan kartları, gün gruplu işlem defteri ve en az `44 × 44 px` dokunma hedefleri.

### Ekran Sahipliği ve Rotalar (5 Ana Hedef)

| Ekran | Rota | Birincil Görev |
| --- | --- | --- |
| Kokpit | `#/overview` | Dönem nakit akışı (**CashflowSankey**), ana bakiye, hızlı ekleme/ekstre, düzenli ödemeler ve son hareketler |
| İşlemler | `#/transactions` | Liste ve takvim görünümleri, tür/kategori filtreleri, kayıt düzenleme ve silme |
| Kartlar | `#/cards` | Fiziksel kart cüzdanı, dönem ekstreleri, cihaz-içi PDF yükleme ve kuruş mutabakatı (`#/cards/:id`, `#/statements/:id`) |
| Plan | `#/future` | Aylık/kategori limitleri (`#/future/budget`), düzenli/yaklaşan ödemeler (`#/future/payments`) ve senaryo (`#/future/scenario`) |
| Analiz | `#/analysis` | Ortak 3'lü segment (`Trendler \| Ay & Harcama \| Varlıklar`) ile çok aylık trendler, kategori keşfi, Ay Analizi (`#/overview-detail`), Harcama Detayları (`#/spending`) ve Varlıklar (`#/assets` + `Varlık geçmişi`) |
| Ayarlar | `#/settings` | Tema, PIN/gizlilik kilidi, hesap yönetimi, yedekleme ve bildirim tercihleri |

---

## 2. Colors

Tüm semantik değişkenler `frontend/src/styles/tokens.css` içinde tek merkezden tanımlanır ve statik yasal sayfalar (`frontend/public/account-information.css`) aynı paleti paylaşır.

| Rol | CSS Token | Açık (Warm Porcelain) | Koyu (OLED Obsidian) | Kullanım |
| --- | --- | --- | --- | --- |
| Uygulama zemini | `--bg` | `#F7F6F2` | `#060709` | Ana sayfa zemini |
| Yükseltilmiş yüzey | `--bg-raised` | `#FFFFFF` | `#0E1014` | Panel, satır grupları, yan ray |
| İç yüzey | `--bg-sunken` | `#EFECE5` | `#14171D` | Input alanları, pasif sekmeler |
| Üzerine gelme | `--bg-hover` | `#EAE6DE` | `#1B1F27` | Etkileşimli satır/buton hover |
| Saç kılı çizgi | `--line` | `rgba(12,14,18,0.085)` | `rgba(255,255,255,0.08)` | Panel çerçevesi ve liste ayraçları |
| Güçlü çizgi | `--line-strong` | `rgba(12,14,18,0.16)` | `rgba(255,255,255,0.16)` | Hover çerçeve ve seçili kontur |
| Ana metin | `--text` | `#0C0E12` | `#F5F7FA` | Başlıklar ve tutarlar |
| İkincil metin | `--text-muted` | `#555C68` | `#9BA3B0` | Açıklamalar ve yardımcı etiketler |
| Soluk metin | `--text-faint` | `#78808D` | `#7E8796` | Tarih, kısayol rozeti, placeholder |
| Birincil CTA | `--cta` / `--cta-text` | `#0C0E12` / `#FFFFFF` | `#F5F7FA` / `#060709` | Ana eylem butonları (monokrom) |
| Gelir / Denge | `--positive` / `--accent` | `#057A55` | `#34D399` | Gelir akışı, pozitif fark, onay |
| Gider / Kayıp | `--negative` | `#BE123C` | `#FB7185` | Limit aşımı, açık, silme |
| Uyarı | `--warning` | `#B45309` | `#F59E0B` | Yaklaşan limit, ekstre farkı |
| Değerli maden | `--gold` | `#9A6B1A` | `#D4AF6A` | Yalnızca Altın/Gümüş/Döviz vurgusu |
| Grafik — Gelir | `--series-income` | `#057A55` | `#34D399` | Gelir trend çizgisi ve akışı |
| Grafik — Harcama | `--series-spend` | `#C81E45` | `#F4728A` | Net harcama trend çizgisi ve alanı |
| Grafik — Nötr | `--series-neutral` | `#64748B` | `#94A3B8` | Karşılaştırma ve yardımcı seriler |

> **Kontrast Kuralı:** Gövde metinleri en az 4.5:1, büyük tutarlar ve durum göstergeleri en az 3:1 WCAG AA kontrastını korur. Saf siyah (`#000000`) OLED tanıtım akışındaki yasal bağlantılar temadan bağımsız olarak `rgba(255,255,255,0.62)` ile yüksek okunabilirlik sağlar.

---

## 3. Typography

- **Birincil Yazı Tipi:** Yerelde paketlenen **`Geist Variable`** (`@fontsource-variable/geist`, harici Google Fonts CDN çağrısı sıfır). Türkçe harfler (`ğ, ş, ı, İ, ö, ü, ç`) ve Türk Lirası simgesi (`₺`, `U+20BA`) kusursuz çizilir; tablo rakamlarında nokta ve virgül aralığı sıkı ve dengelidir.
- **Yedek Zinciri:** `-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', Roboto, sans-serif`.
- **Rakam Disiplini:** Tüm finansal tutarlar, yüzdeler, tarihler ve tablo sütunları `font-variant-numeric: tabular-nums lining-nums` (`.num`) kullanır. `MoneyValue` tam ve kuruş kısmını ayrı tipografik vurguda sunar; ekran okuyucuya eksiksiz tek metin (`aria-label`) verir.
- **Büyük Harfli Mikro Başlık Yasağı:** 11px `text-transform: uppercase` + geniş `letter-spacing` etiketler kullanılmaz; tüm bölüm ve metrik başlıkları doğal cümle düzeninde (`font-weight: 500–600`) yazılır.

| Rol | Boyut | Ağırlık | Satır Yüksekliği | Harf Aralığı |
| --- | --- | --- | --- | --- |
| Display / Hero | `clamp(2.125rem, 4vw, 3.125rem)` | `700` | `1.06` | `-0.032em` |
| Hero Tutar | `clamp(1.875rem, 3.4vw, 2.65rem)` | `700` | `1.08` | `-0.03em` |
| Sayfa Başlığı | `clamp(1.5rem, 2.2vw, 1.95rem)` | `680` | `1.14` | `-0.028em` |
| Kart / Metrik Tutarı | `clamp(1.3rem, 1.9vw, 1.7rem)` | `680` | `1.14` | `-0.025em` |
| Bölüm Başlığı | `1.03125rem` (`16.5px`) | `620` | `1.3` | `-0.016em` |
| Gövde | `0.9375rem` (`15px`) | `400–500` | `1.52` | `0` |
| Etiket | `0.78125rem` (`12.5px`) | `500` | `1.35` | `0` |
| Mikro | `0.6875rem` (`11px`) | `500` | `1.25` | `0.02em` |

---

## 4. Layout

- **4px / 8px Boşluk Izgarası:** `--space-1` (`4px`) ile `--space-12` (`48px`) arası ölçek; masaüstü içerik genişliği `max-width: 1200px`, mobil yatay kenar boşluğu `16px`.
- **Tek 3 Kademeli Kırılım Sistemi:**
  - `< 768px` (Mobil): Tek sütun, başparmak ergonomisi, tek satırlı üst başlık, yarı saydam alt sekme çubuğu, `overflow-x: clip`, minimum `44 × 44 px` dokunma hedefleri.
  - `768px–1099px` (Tablet): Üst yatay rota çubuğu (`.workspace-tablet-nav`), dengeli 1–2 sütunlu akış.
  - `≥ 1100px` (Masaüstü): `228px` sabit sol komuta rayı + üst araç çubuğu + `⌘K` Komut Paleti + 12 sütunlu ızgara.
- **Yüzey ve Liste Grameri (Sıfır Bento Slop):** Eski `.bento-hero`, `.bento-card` ve iç içe `FinanceMetric` kutuları kaldırılmıştır. Tüm ekranlar dört yalın yapı taşını kullanır: `.neta-surface` (düz 1px saç kılı panel), `.neta-strip` (yatay/2×2 saç kılı metrik şeridi), `.neta-list` (iç içe kutusuz satır listesi) ve `.neta-section-head` (kompakt bölüm başlığı).
- **Hareket Disiplini:** Sayfa açılışında dalga dalga zıplayan `Stagger` kademe animasyonları tamamen kaldırılmıştır. Hareket yalnızca basış geri bildirimi (`scale(0.97)` + `hapticTap`), alt sayfa/modal geçişi ve anlamlı veri durumu değişiminde kullanılır.
- **Mobil Güvenli Alanlar ve Native WebView Sertleştirmesi:** Tüm üst/alt çubuklar ve katmanlar `--safe-top`, `--safe-bottom`, `--safe-left`, `--safe-right` değişkenlerini ve `--hit-target: 44px` minimum dokunma alanını kullanır. Etkileşim yüzeylerinde kazara metin seçimi kapalıdır (`user-select: none`); girdi alanları ve kayıt metinleri (`[data-selectable='true']`) seçilebilir kalır.

---

## 5. Elevation & Depth

- **İstirahat Halinde Düz Yüzeyler:** Tüm kartlar, paneller, metrik şeritleri ve satır grupları `--shadow-card: none`, `--surface-sheen: none` ve `1px solid var(--line)` çerçeveyle ayrışır.
- **Yalnızca Yüzer Katmanlarda Gölge:** `--shadow-overlay` yalnızca diyaloglar, `⌘K` komut paleti, açılır menüler (popover) ve alt sayfa (sheet) panellerinde kullanılır.
- **Yarı Saydam Chrome:** Yalnızca mobil yapışkan üst/alt bar ve modal perdesi ölçülü `backdrop-filter: blur(...)` kullanır; sıradan içerik kartlarında cam efekti kullanılmaz.

---

## 6. Shapes

| Token | Değer | Kullanım |
| --- | --- | --- |
| `--radius-xs` | `6px` | Kısayol rozetleri, küçük banka etiketleri |
| `--radius-sm` | `8px` | Kompakt kontrol butonları, sekme içi göstergeler |
| `--radius` | `10px` | Input, buton, liste satırı hover |
| `--radius-lg` | `14px` | `.neta-surface` paneller, analiz blokları, Sankey kartı, gruplu ayarlar |
| `--radius-xl` | `18px` | Modal, alt sayfa (bottom sheet), fiziksel kart konteyneri |
| `--radius-pill` | `9999px` | OLED tur CTA hapı, durum rozetleri, segment seçiciler |

---

## 7. Components

1. **`CashflowSankey` (`frontend/src/ui/CashflowSankey.tsx`):** Mizan'ın imza görsel bileşeni. Saf SVG kübik Bézier şeritleriyle gelir kaynaklarından merkez denge omurgasına, oradan harcama kategorileri ve gelirden kalana nakit akışını çizer. Kategoriye tıklayınca ilgili işlemlere filtreler; `privateMode` açıkken tutarları maskeler; `sample` modunda dürüstçe `"Örnek veri"` rozeti gösterir.
2. **`HeaderSearch` (`⌘K` Komut Paleti):** Masaüstünde `⌘K` / `Ctrl+K` ile **sıfır animasyonla (`0ms`)** anında açılır; hızlı eylemler, 5 ana görünüm, kartlar ve işlemler arasında klavyeyle gezilir. Mobilde tek 44×44 arama düğmesine indirgenir.
3. **`ReleaseTour` (OLED 5 Adımlı Giriş Turu):** Saf `#000000` zemin üzerinde yükselen denge eğrisi → çoklu hedef seçimi → canlı `CashflowSankey` → canlı `Ekstre_Kasim.pdf` tarama demosu → `0%→100%` hazırlık halkası. Sahte yıldız/yorum veya sahte paywall içermez.
4. **`AccessScreen` & `PreLoginShowcase`:** Masaüstünde sol auth + sağ canlı obisidyen 3 sekmeli ürün vitrini (`Nakit Akışı | PDF Ekstre | Varlık & Gizlilik`). Mobilde dikey ortalanmış minimal ufuk grafiği, `%100 Cihaz İçi · Sıfır Şifre` güven şeridi ve doğrudan giriş.
5. **`MerchantBadge` & `TransactionItem` (`frontend/src/ui/MerchantBadge.tsx`, `merchantBrand.ts`):** %100 cihaz içi, sıfır ağ çağrılı ve App Store §5.2.1 uyumlu marka monogram motoru. 85+ popüler TR ve global işyeri (Migros, Netflix, Spotify, Trendyol, Getir, Shell, THY, Apple, Turkcell vb.) için tescilli SVG logo kopyalamadan yüksek kontrastlı kurumsal renk + tipografik harf rozeti üretir; tanınmayan yerel işletmelerde düz tintli `CategoryIcon`'a düşer. Banka etiketleri (`BankLogoBadge`) kopyalanmış banka logosu yerine sade `7px` banka renk noktası kullanır.
6. **`Modal` & `FlowScreen`:** Masaüstünde merkezli diyalog, mobilde parmakla sürüklenerek kapanabilen alt sayfa / tam ekran katman; LIFO overlay yığınıyla Android geri tuşu uyumlu.

---

## 8. Do's and Don'ts

### Yap (Do)
- Her yeni yüzeyde `tokens.css` semantik değişkenlerini kullan; açık/koyu tema tutarlılığını otomatik koru.
- Tüm tutarlarda `MoneyValue` veya `.num` (`tabular-nums`) kullan ve `privateMode` gizlilik maskesine uy.
- Dokunma hedeflerini en az `44 × 44 px` tut; buton basışlarında `scale(0.97)` ve `hapticTap()` kullan.
- Yalnızca GPU-kompozit özellikleri (`transform`, `opacity`, `clip-path`, `stroke-dashoffset`) canlandır.
- Örnek/demo verileri her zaman `"Örnek veri"` etiketiyle açıkça işaretle.

### Yapma (Don't)
- **Asla** kart içinde kutulu alt kart (card-in-card), `.bento-hero` / `.bento-card` şablonu, sayfa açılışında `Stagger` dalga animasyonu, istirahat halindeki kartlarda `box-shadow` veya dekoratif radial glow kullanma.
- **Asla** `transition: all`, elastik/yaylı overshoot eğrisi (`cubic-bezier` `y > 1`) veya `scale(0)` giriş animasyonu kullanma.
- **Asla** `⌘K` komut paletine veya anlık klavye kısayollarına giriş animasyonu gecikmesi koyma.
- **Asla** 11px `uppercase` mikro başlıklar kullanma.
- **Asla** `frontend/src/core/`, `domain/`, `analytics/`, `ingest/`, `sync/`, Android/iOS Share Extension veya Firestore v3 güvenlik kurallarına UI değişikliği bahanesiyle dokunma.
- **Asla** doğrulanmamış değerlendirme sayısı, sahte sosyal kanıt veya uydurma özellik iddiası ekleme.
