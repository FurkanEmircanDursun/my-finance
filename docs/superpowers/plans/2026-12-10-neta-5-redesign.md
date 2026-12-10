# Neta 5.0 Redesign & Modern Finance Charts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver Neta 5.0 ("Ölçü Aleti Disiplini") across Web Desktop, Tablet, and Capacitor Mobile with OLED Obsidian (`#050608`) + Warm Stone Porcelain (`#F5F4EF`) tokens, 6 modern interactive financial charts, Apple momentum + spring bottom sheets, 0-CLS `@number-flow/react` numeric rollers, 100% Privacy Mask propagation, 10-bank truth, and zero AI slop.

**Architecture:** All visual tokens live in `frontend/src/styles/tokens.css` and flow into Tailwind (`tailwind.config.ts`) and component CSS. Motion uses async code-split `<LazyMotion>` (`domMax` for `layoutId` + `<MotionConfig reducedMotion="user">`) and `@number-flow/react` for 0-CLS numeric updates. Pure financial core (`core/`, `domain/`, `analytics/`, `ingest/`, `sync/`, `firebase/`) remains untouched.

**Tech Stack:** React 18.3, TypeScript 5.4, Vite 5.3, Tailwind CSS 3.4 (`hoverOnlyWhenSupported`), Capacitor 8, Recharts 2.12, `motion@15.0.2`, `@number-flow/react@0.6.2`, Vitest 2.1.

**Spec:** [docs/concept-v5/CONCEPT_PACKAGE.md](../../concept-v5/CONCEPT_PACKAGE.md), [DESIGN.md](../../../DESIGN.md), [MOTION.md](../../../MOTION.md)

## Global Constraints

- **KESİN KURAL 1 (Untouched Core):** Zero edits in `frontend/src/core/`, `domain/`, `analytics/`, `ingest/`, `sync/`, `firebase/`.
- **Color Palette:** Dark `#050608` / `#0C0E12` / `#13161C`, Light `#F5F4EF` / `#FFFFFF` / `#ECE9E1`; spending series strictly `--series-spend` (`#F4728A` / `#C81E45`); zero `#A78BFA` purple (replaced by `--info` `#38BDF8` / `#0369A1`).
- **Privacy Mask Completeness:** `privateMode` must propagate to every post-login view (`Cockpit`, `MonthAnalysisView`, `TransactionsView`, `SpendingView`, `AnalysisView`, `FutureView`, `CardsView`, `CardDetailView`, `StatementView`, `AssetsView`) and mask chart axes, tooltips, summaries, `aria-label`s, and accessible tables.
- **Motion Hygiene:** Zero `transition: all`, zero `transition: width`, zero `scale(0)`, `0ms` for `⌘K` Command Palette, `@media (hover: hover) and (pointer: fine)` on all hover states, full `prefers-reduced-motion` compliance.
- **Truthful Copy:** All bank support references reflect the real 10 Turkish bank parsers + CSV/TXT (`Akbank`, `Garanti BBVA`, `İş Bankası`, `Halkbank`, `QNB`, `Enpara`, `VakıfBank`, `Albaraka`, `Dünya Katılım`, `TOM Bank`, `CSV/TXT`).

## Review Focus

1. **Privacy Mode Leaks in Charts & Accessible Tables:** Ensure `privateMode={true}` hides Y-axis ticks (`••`), tooltip amounts, `aria-label` totals, calendar heatmap heat classes, and `<details>` table cells across all 6 charts without breaking keyboard navigation.
2. **Mobile Bottom-Sheet Momentum & Interruptibility:** Verify `projectSheetVelocity(v, 0.998)` handles downward flicks, upward rubber-band over-drag, and mid-snap interruption cleanly while preserving LIFO Android back and iOS `visualViewport`.
3. **WebLanding Light Mode Contrast:** Verify `.neta-sim` and `.neta-landing__closing` maintain ≥ 4.5:1 text contrast in both Light (`#F5F4EF`) and Dark (`#050608`) themes.
4. **Zero Double-Donut & Zero Bento Nesting:** Confirm `AnalysisView` renders a single unified exploding donut inside `CategoryExplorerPanel` and `CardDetailView` removes legacy `.bento-card`.
5. **Reduced Motion & 0-CLS Rollers:** Verify `MoneyValue` renders exact `sr-only` text, masks cleanly under `privateMode`, disables animations when `prefers-reduced-motion: reduce` or `duration={0}`, and incurs zero horizontal shift (`tabular-nums`).

---

### Task 1: Design System Lock, Tokens & Motion Root (Faz 3)

**Files:**
- Modify: `PRODUCT.md`, `DESIGN.md`, `MOTION.md`
- Modify: `frontend/src/styles/tokens.css`, `frontend/tailwind.config.ts`, `frontend/index.html`, `frontend/public/account-information.css`
- Create: `frontend/src/ui/motionFeatures.ts`
- Modify: `frontend/src/main.tsx`

- [x] **Step 1:** Lock `PRODUCT.md` (`Platform: adaptive`), `DESIGN.md` (Neta 5.0), `MOTION.md` (Neta 5.0).
- [x] **Step 2:** Update `tokens.css`, `tailwind.config.ts` (`hoverOnlyWhenSupported: true`, `info` color), `index.html` (`theme-color`), `account-information.css`.
- [x] **Step 3:** Install `motion@15.0.2` and `@number-flow/react@0.6.2`, wire async `<LazyMotion>` + `<MotionConfig reducedMotion="user">` in `main.tsx`.

---

### Task 2: UI & Motion Primitives (`frontend/src/ui/`)

**Files:**
- Modify: `frontend/src/ui/MoneyValue.tsx`
- Modify: `frontend/src/ui/Modal.tsx`, `frontend/src/ui/Modal.test.ts`, `frontend/src/ui/modal.css`
- Modify: `frontend/src/ui/Select.tsx`, `frontend/src/ui/select.css`
- Modify: `frontend/src/ui/primitives.tsx`, `frontend/src/ui/finance.tsx`, `frontend/src/ui/PhysicalCard.tsx`
- Modify: `frontend/src/styles/components.css`, `frontend/src/styles/index.css`
- Test: `frontend/src/ui/MoneyValue.test.ts` (new), `frontend/src/ui/Modal.test.ts`

**Interfaces:**
- Produces:
  - `MoneyValue({ value, className?, decimals?, sign?, splitFraction?, duration?, privateMode? })`
  - `projectSheetPosition(offsetY: number, velocityPxPerMs: number, decelerationRate?: number): number`
  - `shouldDismissSheetDrag(deltaY: number, elapsedMs: number, sheetHeight: number, releaseVelocityPxPerMs?: number): boolean`
  - `Segmented` with shared `layoutId` spring pill (`bounce: 0`, `duration: 0.24`)

- [x] **Step 1:** Upgrade `MoneyValue` & `RollingNumber` to `@number-flow/react` (with clean fallback when Web Components/NumberFlow unsupported in JSDOM/older WebViews), zero 84% mount jump, explicit `privateMode` prop, and zero 60fps `setState` loop.
- [x] **Step 2:** Upgrade `Modal.tsx` `useSheetDragDismiss` with ring-buffer release velocity tracking, Apple `projectSheetPosition(offset, v, 0.998)` momentum projection, and velocity-seeded spring snap-back; update `Modal.test.ts`.
- [x] **Step 3:** Upgrade `Select.tsx` & `select.css` with origin-aware `transform-origin` (`top left` vs `bottom left` on `flipUp`), `scale(0.95) -> 1`, and `@media (hover: hover)` protection.
- [x] **Step 4:** Add shared-element `layoutId` active pill to `Segmented` in `primitives.tsx`; replace `width` transition in `Meter` (`primitives.tsx`), `CategoryList` (`finance.tsx` — remove `transition-all`), and `cockpit.css` with GPU `transform: scaleX(...)`.
- [x] **Step 5:** Update `PhysicalCard.tsx` to support `privateMode` masking and refine hover gating in `components.css`.

---

### Task 3: Modern Finance Charts Engine (All 6 Approved Charts)

**Files:**
- Modify: `frontend/src/ui/CashflowSankey.tsx`, `frontend/src/ui/cashflow-sankey.css`, `frontend/src/ui/CashflowSankey.test.ts`
- Create: `frontend/src/ui/ScrubbingCashflowChart.tsx`
- Create: `frontend/src/ui/WhatIfWaterfallChart.tsx`
- Create: `frontend/src/ui/charts.test.ts`
- Modify: `frontend/src/ui/charts.tsx`
- Modify: `frontend/src/ui/SpendingPulse.tsx`
- Modify: `frontend/src/ui/BudgetRibbon.tsx`

**Interfaces:**
- Produces:
  - `CashflowSankey`: fixed privacy `aria-label`, `%14` dimmed isolation, thin-bar leader line, expandable accessible HTML table (masked when `privateMode`).
  - `ScrubbingCashflowChart`: interactive SVG crosshair scrubbing (`PointerEvent` + ArrowLeft/ArrowRight keyboard), `Nakit Akışı | Net Değer` mode toggle, `hapticTap()` on index step, live `MoneyValue` header, `privateMode` complete mask, expandable accessible HTML table.
  - `SpendingPulse` & `BudgetRibbon`: `--series-spend` crimson-coral, dashed ideal daily pace curve + linear end-of-month projection, smart threshold tone (`<75%`, `75–95%`, `>95%`), full `privateMode`.
  - `DailySpendChart`, `MonthlyFlowChart`, `CommitmentChart`, `WeekdayChart`, `CashFlowChart`, `GoalTrajectoryChart`: `--series-spend` for spend series, `privateMode` masking on Y-axis (`••`) and tooltips (`••••`).
  - `WhatIfWaterfallChart`: pure SVG interactive waterfall bridge (`Başlangıç → +Portföy → −Kart Borcu → +Mevcut Tempo → +Ek Tasarruf → 12 Ay Sonu`) with target reference line, `privateMode` mask, accessible table.

- [x] **Step 1:** Update `CashflowSankey.tsx` & CSS & tests (fix `aria-label` leak, `%14` dimming, leader lines, accessible table, remove `#A78BFA` in test).
- [x] **Step 2:** Create `ScrubbingCashflowChart.tsx` with pure exported geometry/projection helpers and full keyboard + pointer scrubbing + `hapticTap` + `privateMode` + accessible table.
- [x] **Step 3:** Upgrade `SpendingPulse.tsx` and `BudgetRibbon.tsx` with `--series-spend`, ideal pace burn-down curve, end-of-month linear projection, and `privateMode`.
- [x] **Step 4:** Upgrade all Recharts components in `ui/charts.tsx` to use `--series-spend` for spending and support `privateMode` on axes & tooltips.
- [x] **Step 5:** Create `WhatIfWaterfallChart.tsx` with pure exported bridge builder and unit tests in `ui/charts.test.ts`.

---

### Task 4: Pre-Login & Onboarding Overhaul

**Files:**
- Modify: `frontend/src/app/WebLanding.tsx`, `frontend/src/app/web-landing.css`
- Modify: `frontend/src/app/PreLoginShowcase.tsx`
- Modify: `frontend/src/app/ReleaseTour.tsx`, `frontend/src/app/release-tour.css`
- Modify: `frontend/src/app/AccessScreen.tsx`, `frontend/src/app/access.css`

- [x] **Step 1:** Fix Light Mode contrast on `.neta-sim` and `.neta-landing__closing` (explicit OLED Obsidian card tokens `#0C0E12` with `#F5F7FA` ink so both themes pass AA+ contrast; remove decorative radial glows, remove `text-transform: uppercase` kickers, remove numbered template bento cards).
- [x] **Step 2:** Update supported bank list and copy to truthful **10 Türk Bankası + CSV/TXT** across `WebLanding.tsx`, `PreLoginShowcase.tsx`, and `ReleaseTour.tsx`.
- [x] **Step 3:** Replace forbidden `#A78BFA` purple with `#38BDF8` ice-blue in `ReleaseTour.tsx` and `PreLoginShowcase.tsx`; wire live `CashflowSankey` + privacy toggle in `WebLanding.tsx` hero simulator.

---

### Task 5: App Shell & All 6 Core Screens (`privateMode`, Charts, Anti-Slop)

**Files:**
- Modify: `frontend/src/app/App.tsx`
- Modify: `frontend/src/app/WorkspaceChrome.tsx`, `frontend/src/styles/workspace.css`
- Modify: `frontend/src/views/Cockpit.tsx`, `frontend/src/views/cockpit.css`
- Modify: `frontend/src/views/transactions/FinancialCalendarView.tsx`
- Modify: `frontend/src/views/AnalysisView.tsx`, `frontend/src/views/analysis.css`, `frontend/src/views/analysis/CategoryExplorerSection.tsx`, `frontend/src/views/analysis/MonthOverMonthRadar.tsx`, `frontend/src/views/analysis/AssetHistorySection.tsx`, `frontend/src/views/analysis/DailySpendingPanel.tsx`, `frontend/src/views/analysis/analysisHelpers.tsx`
- Modify: `frontend/src/views/OverviewDaily.tsx`, `frontend/src/views/SpendingView.tsx`
- Modify: `frontend/src/views/FutureView.tsx`, `frontend/src/views/future/BudgetBalanceSection.tsx`, `frontend/src/views/future/ForecastAndGoalSections.tsx`, `frontend/src/views/future/PaymentsSections.tsx`, `frontend/src/views/future/WhatIfScenarioBridge.tsx`
- Modify: `frontend/src/views/CardsView.tsx`, `frontend/src/views/CardDetailView.tsx`, `frontend/src/views/StatementView.tsx`
- Modify: `frontend/src/views/AssetsView.tsx`

- [x] **Step 1:** Propagate `privateMode` in `App.tsx` to `AnalysisView`, `FutureView`, `CardsView`, `CardDetailView`, `StatementView`, and `AssetsView`. Add shared-element `layoutId` indicator to `WorkspaceChrome.tsx` rail & mobile bottom dock.
- [x] **Step 2:** Upgrade `Cockpit.tsx` & `cockpit.css`: fix `money(limit)` privacy leak, switch ratio bar from `transition: width` to `scaleX`, add Budget Pace burn-down preview when limit is set.
- [x] **Step 3:** Upgrade `FinancialCalendarView.tsx` & `workspace.css`: apply `--heat-1..4` theme-aware heatmap scale, add `Az → Yoğun` legend, add mobile bottom drawer (`Modal` sheet) when tapping a day on mobile, replace hardcoded `#38BDF8` with `var(--info)`.
- [x] **Step 4:** Upgrade `AnalysisView.tsx` & sub-panels: integrate `ScrubbingCashflowChart` (with `Nakit Akışı | Net Değer` toggle), eliminate double donut (single unified exploding donut in `CategoryExplorerPanel` with 6-month micro sparklines + share bars + synchronized ledger), propagate `privateMode` to every metric, chart, tooltip, table, and `MonthOverMonthCategoryRadar`.
- [x] **Step 5:** Fix `OverviewDaily.tsx` & `SpendingView.tsx`: switch spending bars/area from `var(--accent)` to `var(--series-spend)`, pass `privateMode` to `MonthlyFlowChart` and detail rows.
- [x] **Step 6:** Upgrade `FutureView.tsx` & sub-panels: embed `WhatIfWaterfallChart` in `WhatIfScenarioBridge`, propagate `privateMode` across Budget, Payments, Commitments, Forecast, Goal, and Scenario.
- [x] **Step 7:** Upgrade `CardsView.tsx`, `CardDetailView.tsx`, `StatementView.tsx`, `AssetsView.tsx`: remove legacy `.bento-card` in `CardDetailView`, add horizontal Gold/Silver/FX allocation bar + honest provenance switcher (`Gözlemlenmiş geçmiş` vs `Tahmini canlı kur`) in `AssetsView`, propagate `privateMode` everywhere.

---

### Task 6: Verification Gate (Faz 5)

- [x] **Step 1:** Run `npm run typecheck`, `npm test`, `npm run build` in `frontend/`.
- [x] **Step 2:** Start live Vite preview/dev server and capture screenshots at `1440×900` (Dark & Light), `1024×768`, and `390×844` (Dark & Light), including authenticated/seeded demo state + Privacy Mode.
- [x] **Step 3:** Audit animations (`transition: all`, `width`/`height`, `scale(0)`, `prefers-reduced-motion`, hover gating), measure CLS on Slow 4G cold load, verify A11y (`focus-visible`, contrast, labels, `>=44px` targets), check LCP/bundle sizes, and run Capacitor mobile/store compliance checks.
- [x] **Step 4:** Fix every finding discovered in Steps 1–3 and re-verify until green.
