---
title: "Design System: Neta 5.0 — Ölçü Aleti Disiplini (OLED Obsidian & Warm Stone Porcelain)"
version: "5.0"
updated: "2026-12-10"
colors:
  light:
    bg: "#F5F4EF"
    bg-raised: "#FFFFFF"
    bg-sunken: "#ECE9E1"
    bg-hover: "#E5E1D8"
    bg-active: "#DCD7CB"
    line: "rgba(11, 13, 17, 0.085)"
    line-strong: "rgba(11, 13, 17, 0.18)"
    text: "#0B0D11"
    text-muted: "#525965"
    text-faint: "#676F7D"
    cta: "#0B0D11"
    cta-hover: "#1E222A"
    cta-text: "#FFFFFF"
    accent: "#047857"
    accent-hover: "#065F46"
    accent-text: "#047857"
    positive: "#047857"
    negative: "#C81E45"
    warning: "#B45309"
    gold: "#9A6B1A"
    info: "#0369A1"
    series-income: "#047857"
    series-spend: "#C81E45"
    series-neutral: "#475569"
  dark:
    bg: "#050608"
    bg-raised: "#0C0E12"
    bg-sunken: "#13161C"
    bg-hover: "#1A1E26"
    bg-active: "#222731"
    line: "rgba(255, 255, 255, 0.085)"
    line-strong: "rgba(255, 255, 255, 0.17)"
    text: "#F5F7FA"
    text-muted: "#98A1AE"
    text-faint: "#768090"
    cta: "#F5F7FA"
    cta-hover: "#FFFFFF"
    cta-text: "#050608"
    accent: "#34D399"
    accent-hover: "#4ADEA8"
    accent-text: "#34D399"
    positive: "#34D399"
    negative: "#F4728A"
    warning: "#FBBF24"
    gold: "#D4AF6A"
    info: "#38BDF8"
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
  - "CashflowSankey (Interactive Flow Isolation + Accessible Table + Full Privacy Mask)"
  - "ScrubbingCashflowChart (1:1 Crosshair Scrubbing + Income/Net Worth Switch + Haptic Tick)"
  - "BudgetPaceChart (Ideal Pace Burn-Down + Linear End-of-Month Projection)"
  - "FinancialCalendarView (4-Level Spending Heatmap + Mobile Day Drawer)"
  - "CategoryExplorer (Single Exploding Donut + Share Bars + Sparkline + Synchronized Ledger)"
  - "WhatIfWaterfallChart (Interactive Bridge Waterfall + Gold/FX Provenance)"
  - "MoneyValue (Zero-CLS @number-flow/react Digit Roller + Privacy Mask)"
  - "Modal & FlowScreen (Apple Momentum Projection + Interruptible Spring Drawer)"
  - "MerchantBadge (100% On-Device Brand Monogram Engine)"
  - "HeaderSearch (0ms Cmd+K Command Palette)"
  - "WorkspaceChrome (Desktop 228px Command Rail, Tablet Bar & Native Translucent Mobile Dock)"
---

# Neta 5.0 Tasarım Sistemi — Ölçü Aleti Disiplini (OLED Obsidian & Warm Stone Porcelain)

## 1. Overview

**Neta** (*"Paranın en net hâli"*), kişisel finansal denge (gelir, gider, 10 Türk bankası + CSV kredi kartı ekstre mutabakatı, abonelikler, taksitler ve altın/gümüş/döviz portföyü) için tasarlanmış **gizlilik-öncelikli, %100 cihaz-içi PDF ayrıştırmalı** kişisel finans uygulamasıdır.

- **Marka İkonu (Neta Folded-Ribbon `N`):** Saf OLED obisidyen zemin içinde iki keskin beyaz mimari sütunu canlı zümrüt katlanmış akış şeridiyle birleştiren `N` monogramı.
- **Görsel Dünya ("Ölçü Aleti Disiplini"):**
  - **Koyu Tema (OLED Obsidian):** `#050608` derin obisidyen zemin, `#0C0E12` düz paneller, `#13161C` iç hazneler.
  - **Açık Tema (Sıcak Taş Porselen):** `#F5F4EF` sıcak taş porselen zemin, `#FFFFFF` düz paneller, `#ECE9E1` iç hazneler.
  - **Sıfır AI Slop:** Yasak mor/lavanta (`#A78BFA`) tamamen kaldırılmış ve yapısal/abonelik sinyali olarak buz-maviye (`#38BDF8` / `#0369A1`) çekilmiştir. İstirahat halindeki kartlarda gölge (`--shadow-card: none`), 3 katlı kutu-içinde-kutu, dekoratif radial parıltı ve `11px UPPERCASE` mikro başlıklar kesinlikle yasaktır.
- **Monokrom Komuta Eylemleri:** Birincil aksiyon butonları koyu temada yüksek kontrastlı beyaz (`#F5F7FA`), açık temada kömür siyahıdır (`#0B0D11`). Renk %100 finansal sinyallere ayrılır:
  - **Gelir / Pozitif:** Zümrüt Yeşili (`#34D399` / `#047857`)
  - **Harcama / Negatif (`--series-spend`):** Kızıl-Mercan (`#F4728A` / `#C81E45`) — **tüm harcama grafiklerinde standarttır; harcama serisi asla yeşile boyanmaz.**
  - **Uyarı / Tempo Sapması:** Kehribar (`#FBBF24` / `#B45309`)
  - **Değerli Maden / Puan:** Sıcak Pirinç (`#D4AF6A` / `#9A6B1A`)
  - **Yapısal / Abonelik / Bilgi:** Buz-Mavi / Kobalt (`#38BDF8` / `#0369A1`)
- **Platform Ayrımı (3 Kademeli Adaptive Sistem):**
  - **Web Masaüstü (`≥ 1100px`) — Komuta Merkezi:** Sabit `228px` sol ray, `0ms` `⌘K` Komut Paleti, 12 sütunlu ızgara, dengeli 2 sütunlu Ayarlar.
  - **Tablet (`768px–1099px`) — Yatay Gezinme:** Üst yatay rota şeridi (`.workspace-tablet-nav`), tek/çift sütunlu nefes alan paneller.
  - **iOS / Android Mobil (`< 768px`, Capacitor 8) — Tek El Kokpiti:** Saf OLED giriş akışı, tek satırlı yarı saydam üst bar, `>=44×44px` dokunma hedefleri, yatay `scroll-snap` kart cüzdanı, gün gruplu işlem defteri + hız duyarlı alt çekmece ve 5 sekmeli yarı saydam alt bar.

### Desteklenen Bankalar (Gerçek Kod Kaynağı — 10 Türk Bankası + CSV/TXT)
`frontend/src/ingest/banks/` kaynak dizinindeki 10 banka ayrıştırıcısı + CSV/TXT:
**Akbank (Axess/Wings)**, **Garanti BBVA (Bonus)**, **İş Bankası (Maximum)**, **Halkbank (Paraf)**, **QNB**, **Enpara**, **VakıfBank (World)**, **Albaraka**, **Dünya Katılım**, **TOM Bank** + **Genel CSV / TXT**.

---

## 2. Colors

Tüm semantik değişkenler `frontend/src/styles/tokens.css` içinde tek merkezden tanımlanır; statik yasal sayfalar (`frontend/public/account-information.css`) ve `frontend/index.html` `theme-color` meta etiketleri aynı paleti paylaşır.

| Rol | CSS Token | Açık (Sıcak Taş Porselen) | Koyu (OLED Obsidian) | Kullanım |
| --- | --- | --- | --- | --- |
| Uygulama zemini | `--bg` | `#F5F4EF` | `#050608` | Ana sayfa zemini |
| Yükseltilmiş yüzey | `--bg-raised` | `#FFFFFF` | `#0C0E12` | Düz 1px saç kılı paneller |
| İç hazne | `--bg-sunken` | `#ECE9E1` | `#13161C` | Inputlar, pasif segmentler, çizelge arka planı |
| Üzerine gelme | `--bg-hover` | `#E5E1D8` | `#1A1E26` | `@media (hover: hover)` etkileşimli hover |
| Saç kılı çizgi | `--line` | `rgba(11,13,17,0.085)` | `rgba(255,255,255,0.085)` | İstirahat halinde tek ayrım sistemi |
| Güçlü çizgi | `--line-strong` | `rgba(11,13,17,0.18)` | `rgba(255,255,255,0.17)` | Seçili kontur ve odak sınırı |
| Ana metin | `--text` | `#0B0D11` | `#F5F7FA` | Başlıklar ve tutarlar |
| İkincil metin | `--text-muted` | `#525965` | `#98A1AE` | Açıklamalar ve yardımcı etiketler |
| Soluk metin | `--text-faint` | `#676F7D` | `#768090` | Tarih, kısayol rozeti, eksen etiketi |
| Birincil CTA | `--cta` / `--cta-text` | `#0B0D11` / `#FFFFFF` | `#F5F7FA` / `#050608` | Ana eylem butonları (monokrom) |
| Gelir / Pozitif | `--positive` / `--accent` | `#047857` | `#34D399` | Gelir akışı, pozitif fark, mutabakat onayı |
| Harcama / Negatif | `--negative` / `--series-spend` | `#C81E45` | `#F4728A` | Tüm harcama serileri, limit aşımı, açık |
| Uyarı / Tempo | `--warning` | `#B45309` | `#FBBF24` | %75–95 limit bandı, yaklaşan kesim |
| Değerli maden | `--gold` | `#9A6B1A` | `#D4AF6A` | Altın / Gümüş / Döviz ve kart puanları |
| Yapısal / Abonelik | `--info` | `#0369A1` | `#38BDF8` | Abonelik noktaları, yapısal vurgu (asla mor değil) |
| Isı haritası | `--heat-1..4` | `rgba(200,30,69,0.08..0.76)` | `rgba(244,114,138,0.12..0.64)` | Takvim harcama yoğunluk matrisi |

---

## 3. Typography & Numerals

- **Birincil Yazı Tipi:** Yerel `@fontsource-variable/geist` (`tabular-nums lining-nums`, sıfır harici CDN).
- **Rakam Disiplini:** Büyük tutarlarda sıkı negatif tracking (`-0.032em`), gövdede `0`, tüm rakamlarda `tabular-nums lining-nums`. `MoneyValue` 0-CLS `@number-flow/react` basamak silindiri ve tam `privateMode` maskesi taşır.
- **Doğal Türkçe Etiketler:** `text-transform: uppercase` 11px mikro başlıklar yasaktır; tüm başlık ve metrik etiketleri doğal cümle düzenindedir.

---

## 4. Six Modern Interactive Financial Charts & Privacy Mandate

Tüm 6 modern grafik hem Dark/Light AA+ kontrastı, hem `privateMode` tam gizliliği (eksen, tooltip, üst özet, `aria-label`, açılır erişilebilir HTML tablo), hem de boş/iskelet durumlarını zorunlu olarak destekler:

1. **CashflowSankey:** Hover/dokunma/klavye ile tek akış yolunu DOM silmeden `%14` sönükleştirme ile izole eder; kategori tıkında `openTransactions({ category })`; ince satırlarda kılavuz lider çizgisi ve açılır erişilebilir tablo.
2. **Crosshair Scrubbing Nakit Akışı ve Net Değer:** `PointerEvent` + klavye ok tuşlarıyla 1:1 saç kılı kılavuz sürükleme, `Nakit Akışı | Net Değer` geçişi, üst tutar canlı `MoneyValue` güncellemesi ve dönem geçişinde `hapticTap()`.
3. **Bütçe Tempo ve Burn-Down (`SpendingPulse` & `BudgetRibbon`):** Kesikli ideal günlük tempo vs. gerçekleşen kümülatif harcama + matematiksel doğrusal ay sonu projeksiyonu; akıllı eşik renkleri (`<75%`, `75–95%`, `>95%`).
4. **Harcama Isı Haritası ve Takvim (`FinancialCalendarView`):** Tema duyarlı 4 kademeli `--heat-1..4` yoğunluk matrisi, `Az → Yoğun` lejantı, 4 olay noktası (Gelir, Kesim, Ödeme, Abonelik) ve mobilde güne dokununca anlık alt çekmece.
5. **Kategori Keşfi ve Karşılaştırma (`CategoryExplorer`, `MonthOverMonthRadar`):** Tek patlayan Donut (çift donut tekrarı kaldırılmıştır) + yatay pay çubuğu + 6 aylık mikro sparkline + `−%`/`+%` değişim rozeti + çift yönlü senkronize işlem defteri.
6. **What-If Şelale (`WhatIfScenarioBridge`) ve Altın/Döviz (`AssetsView`):** Kaydırıcı/switch değişimlerine anında tepki veren şelale köprüsü (`Başlangıç → +Portföy → −Kart Borcu → +Mevcut Tempo → +Ek Tasarruf → 12 Ay Sonu`) ve Altın/Gümüş/USD/EUR dağılım çubuğu + dürüst güven rozeti (`Gözlemlenmiş geçmiş` vs `Tahmini canlı kur`).

---

## 5. Do's and Don'ts

### Yap (Do)
- Tüm renk, çizgi ve ısı katmanlarını `tokens.css` değişkenlerinden oku; `privateMode` değerini her ekrana, grafiğe, tooltip'e, `aria-label`'a ve açılır tabloya eksiksiz ilet.
- Tüm harcama serilerinde `--series-spend` (`#F4728A` / `#C81E45`), tüm gelir serilerinde `--series-income` (`#34D399` / `#047857`) kullan.
- Dokunma hedeflerini en az `44 × 44 px` tut; hover kurallarını `@media (hover: hover) and (pointer: fine)` ile sınırla.
- Yalnızca GPU-kompozit özellikleri (`transform`, `opacity`, `clip-path`, SVG `stroke-dashoffset`) canlandır.

### Yapma (Don't)
- **Asla** `#A78BFA` mor/lavanta, `transition: all`, `transition: width`, `scale(0)` giriş animasyonu, istirahat kartlarında `box-shadow`, 3 katlı kutu-içinde-kutu veya `.bento-card` kullanma.
- **Asla** `⌘K` komut paletine giriş animasyonu ekleme (`0ms`).
- **Asla** `frontend/src/core/`, `domain/`, `analytics/`, `ingest/`, `sync/`, `firebase/` çekirdeğini UI yenilemesi nedeniyle değiştirme.
