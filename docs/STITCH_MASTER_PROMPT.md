# Neta 4.0 — Google Stitch Master Prompt (`STITCH_MASTER_PROMPT.md`)

Bu doküman, Neta'nın kilitli tasarım sözleşmesini (`DESIGN.md`) doğrudan **Google Stitch** üzerinde yeni ekran konseptleri veya pazarlama/mağaza görselleri üretirken birebir tutarlılık sağlamak için hazırlanmış kopyala-yapıştır ana prompt setidir.

---

## 1. Global Design System Lock (Her Stitch Oturumunun Başına Yapıştır)

```text
You are designing screens for **Neta** ("Paranın en net hâli") — a privacy-first Turkish personal finance app (cashflow, on-device credit card PDF statement reconciliation for 6 Turkish banks, subscriptions/installments, and gold/FX portfolio).
- Brand Icon: Pure obsidian squircle housing twin architectural white vertical pillars linked by a sculpted diagonal emerald folded ribbon forming "N".
- Transaction Merchant Icons: Trademark-safe on-device typographic brand monogram tiles (Netflix red "N", Spotify green "S", Migros orange "M", Trendyol tangerine "ty", Getir violet "G") — zero copied third-party SVG brand logos.

VISUAL WORLD — "Obsidian & Warm Porcelain Equilibrium":
- Aesthetic: Swiss editorial precision meets high-craft native fintech (Linear / Mercury discipline on Web Desktop; Waia / Apple Wallet discipline on iOS Mobile).
- Dark mode (default hero mood): Pure OLED obsidian canvas #060709, raised surface #0E1014, sunken #14171D, hairlines rgba(255,255,255,0.08), primary text #F5F7FA, muted #9BA3B0.
- Light mode: Warm porcelain canvas #F7F6F2, raised surface #FFFFFF, sunken #EFECE5, hairlines rgba(12,14,18,0.085), primary text #0C0E12, muted #555C68.
- Monochrome executive CTAs: White button (#F5F7FA bg, #060709 text) on Dark; Charcoal button (#0C0E12 bg, #FFFFFF text) on Light.
- Color is reserved STRICTLY for financial data & semantic signals:
  * Income / Positive / Equilibrium: #34D399 (dark) / #057A55 (light)
  * Expense / Negative / Over-limit: #FB7185 (dark) / #BE123C (light)
  * Warning / Statement mismatch: #F59E0B (dark) / #B45309 (light)
  * Gold / FX Assets ONLY: #D4AF6A (dark) / #9A6B1A (light)
- Typography: Geist Variable (clean geometric neo-grotesk) with strict tabular-nums lining-nums on every Turkish Lira figure (₺82.000,00 · ₺428.650,00).
- Geometry: Radii 10px inputs/buttons, 14px panels, 18px modals/sheets, 9999px pills. 1px solid hairlines only.

STRICT ANTI-SLOP PROHIBITIONS:
- ZERO drop shadows on resting cards (flat 1px hairlines only).
- ZERO card-in-card nesting (never put bordered boxes inside bordered cards).
- ZERO decorative purple/teal/cyan gradient glow blobs or glassmorphism on content cards.
- ZERO 11px ALL-CAPS micro-kickers (use clean sentence-case Turkish labels).
- ZERO fake App Store ratings, fake user reviews, or unverified claims.
- Copy language: Crisp, natural Turkish (₺ currency, Turkish bank names: Akbank, Garanti, İş Bankası, QNB, Halkbank, Dünya Katılım).
```

---

## 2. Screen Prompts (Platformlara Ayrılmış)

### Prompt A — Web Desktop 50/50 Split Pre-Login (`1440 × 900`)
```text
Design the Web Desktop Pre-Login screen for Mizan (1440×900, 50/50 split layout).
LEFT PANE (Warm Porcelain #FFFFFF, 1px right hairline):
- Top-left Neta folded-ribbon N monogram + "Neta" wordmark.
- Bold headline: "Tüm finansal dengen. Tek yerde."
- Clean auth stack: Apple ile devam et, Google ile devam et, crisp hairline divider "veya", E-posta ile giriş form (44px inputs, charcoal monochrome CTA).
- Subtle utility links: "Tanıtımı izle · Örnek bütçeyi incele" and compact legal links (KVKK, Gizlilik, Kullanım koşulları).

RIGHT PANE (Deep OLED Obsidian #060709):
- Headline: "Her kuruşun dengesi. Tek yerde." + concise subcopy explaining 100% on-device PDF parsing without bank passwords.
- Interactive framed showcase card (#0C0E13, 1px hairline) with top segmented tabs: [Nakit Akışı] [PDF Ekstre] [Varlık & Gizlilik] and right badge "Örnek veri".
- Inside Nakit Akışı tab: 4-column hairline KPI strip (Harcama %65,2 · Toplam gelir ₺82.000 · Net gider ₺53.500 · Tasarruf %34,8) above a sleek horizontal Cashflow Sankey diagram (Maaş ₺68.000 + Ek gelir ₺14.000 flowing through an emerald equilibrium spine into Kira & Aidat, Market, Yeme & İçme, Abonelikler, and Gelirden kalan ₺28.500).
- Bottom 3-column trust strip: "%100 Cihaz İçi PDF" · "Sıfır Banka Şifresi" · "6 Banka + CSV".
```

### Prompt B — iOS Mobile 5-Step Cinematic OLED Onboarding (`390 × 844`)
```text
Design a 5-screen iOS mobile onboarding sequence (390×844, pure OLED #000000 canvas, full-width white pill CTA #FFFFFF with #060709 label at bottom, thin 4-segment top progress bar):
1. Welcome: Minimal top Neta mark + "Geç", headline "Neta’ya hoş geldin" / "Paranın en net hâlini gör.", large minimalist ascending white Bézier trajectory curve ending in a subtle emerald fulcrum dot. Primary pill "Başla" + quiet link "Zaten hesabım var, giriş yap".
2. Goal Selection: "Neta’yı en çok ne için kullanacaksın?" with 4 full-width dark cards (#0D0F13) featuring tinted category icons and right checkboxes (Paranın nereye gittiğini görmek, Ekstreleri saniyede analiz etmek, Aylık limit ve düzenli ödemeleri tutmak, Altın ve döviz varlıklarını izlemek). Selected cards take a delicate tinted border matching their icon hue.
3. Cashflow Sankey Preview: "Her kuruşun nereye gittiğini gör." with a dark hairline card rendering the live Turkish Cashflow Sankey (₺82.000, labeled "Örnek veri").
4. On-Device PDF Statement Scan: "Ekstreni yükle. Yazmakla uğraşma." showing an active blue-bordered file bar "Ekstre_Kasim.pdf — 100%" streaming 4 extracted single-line transaction rows with bold brand-colored typographic monogram badges (Migros orange M -₺2.914,00; Netflix red N [Düzenli] -₺349,99; Spotify green S [Düzenli] -₺99,99; Shell gold SH -₺1.840,00) + emerald verification line "38 işlem · Kuruş mutabakatı doğrulandı · Cihazından dışarı çıkmaz".
5. Plan Assembly: "İşte senin Neta’n" with centered 100% emerald-to-brass circular ring above a 5-row verified capability checklist inside one hairline panel.
```

### Prompt C — Web Desktop Command Center Cockpit (`1440 × 900`, Dark Mode)
```text
Design the signed-in Web Desktop Cockpit for Mizan (1440×900, OLED Obsidian #060709).
- Left fixed 228px Command Rail (#0E1014, 1px right hairline): Mizan brand top, 5 primary destinations (Kokpit [active], İşlemler, Kartlar, Plan, Analiz), bottom utility links (Varlıklar, Ayarlar).
- Top slim 60px toolbar: Period selector ("Kasım 2026 ▾"), centered Cmd+K search bar ("İşlem, kart veya görünüm ara…  ⌘K"), right privacy eye toggle, primary "+ İşlem" monochrome button, and account avatar.
- Main 12-column grid (max-width 1260px):
  * Top Balance Strip (flat hairline panel, zero shadows): Large tabular figure "Gelirden kalan ₺28.500,00" with inline KPI columns (Toplam gelir ₺82.000 · Net harcama ₺53.500 · Dönem borcu ₺18.420 · Tasarruf oranı %34,8) and quick actions ("Ekstre yükle", "Gelir ekle").
  * Row 2 Left (8 cols): Signature interactive CashflowSankey panel showing live monthly income-to-category & savings flow.
  * Row 2 Right (4 cols): Monthly budget ring + upcoming subscriptions/recurring list (Netflix, Spotify, iCloud, Kira) with circular tinted category icons.
  * Row 3 Full-width hairline ledger: Latest 6 transactions with bank badge, category tint icon, date, and right-aligned tabular ₺ amounts.
```

### Prompt D — iOS Mobile Native Cockpit (`390 × 844`, Dark & Light)
```text
Design the signed-in iOS Mobile Cockpit for Mizan (390×844, native thumb-first ergonomics, zero clutter).
- Single-row translucent top bar: "Kasım 2026 ▾" period chip on left; Search icon (44px), Privacy Eye icon (44px), Account avatar on right.
- Hero Balance Block (zero outer box clutter, clean hairline bottom rule): "Gelirden kalan" + large 36px bold tabular "₺28.500,00" + compact 3-stat inline strip (Gelir · Gider · Borç) + 2 thumb pill actions ("+ İşlem ekle" monochrome primary, "Ekstre yükle" hairline secondary).
- Compact CashflowSankey card with interactive horizontal category pills underneath for thumb tapping.
- Clean flat hairline list of latest transactions (zero shadows, crisp dividers) and upcoming recurring payments.
- Bottom floating/fixed translucent iOS tab bar (`backdrop-filter: blur(22px)`): 5 tabs (Kokpit, İşlemler, Kartlar, Plan, Analiz) with safe-area bottom inset.
```
