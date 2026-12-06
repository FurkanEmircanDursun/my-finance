# Neta 4.0 Motion Constitution (`MOTION.md`)

Motion in Neta follows **Emil Kowalski's design-engineering discipline**: crisp deceleration, zero bounce/overshoot, zero wasted milliseconds on repeat utility actions, and strict GPU-composited properties (`transform`, `opacity`, `clip-path`, SVG `stroke-dashoffset`).

---

## 1. Timing & Easing Tokens

All motion tokens live once in `frontend/src/styles/tokens.css`. **Zero `transition: all`** anywhere in the codebase.

| Token | Value | Use Case |
| --- | --- | --- |
| `--ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` | Primary UI motion: entrances, hovers, tab highlights, Sankey reveal, modal scale-in |
| `--ease-in-out` | `cubic-bezier(0.77, 0, 0.175, 1)` | On-screen spatial morphs |
| `--ease-ios` | `cubic-bezier(0.32, 0.72, 0, 1)` | Mobile bottom-sheet slide and velocity-aware drag settle |
| `--dur-press` | `120ms` | Tactile press feedback (`scale(0.97)`) |
| `--dur-micro` | `160ms` | Hover borders, row highlights, pill active states |
| `--dur-reveal` | `280ms` | View entrance, staggered reveals, period transitions |
| `--dur-sheet` | `300ms` | Bottom sheet rise & modal fade-scale (`0.96 → 1`, never `scale(0)`) |
| `--dur-gauge` | `560ms` | Budget progress ribbons, radial rings, category bars |

---

## 2. Frequency & Motion Policy

| Interaction Type | Motion Rule | Example |
| --- | --- | --- |
| High-frequency keyboard utility | **0ms (zero animation)** | `⌘K` / `Ctrl+K` Command Palette (`HeaderSearch.tsx`), inline list filtering |
| Micro-feedback (every tap/hover) | `120ms – 160ms` `--ease-out` | Primary CTA `scale(0.97)`, row hover tint, tab active indicator |
| Contextual overlay / sheet | `220ms – 300ms` `--ease-ios` | `FlowScreen` bottom sheet, `Modal`, `Select` popover |
| Brand / first-run ceremony | `520ms – 1450ms` `--ease-out` | `SplashScreen`, OLED `ReleaseTour` curve draw, `Ekstre.pdf` streaming demo, `0% → 100%` plan ring |

---

## 3. Core Motion Sequences

### A. Pre-Login OLED Onboarding (`ReleaseTour.tsx`)
1. **Step 0 (Welcome Curve):** Smooth `stroke-dashoffset` draw (`1100ms --ease-out`) of the white equilibrium trajectory terminating in a soft emerald fulcrum dot (`980ms` fade-in).
2. **Step 1 (Goal Cards):** Immediate tactile `scale(0.98)` press + tinted hairline highlight + crisp checkmark fill (`150ms`).
3. **Step 2 (Live `CashflowSankey`):** SVG cubic Bézier ribbons draw left-to-right via opacity/path reveal (`580ms --ease-out`).
4. **Step 3 (`Ekstre_Kasim.pdf` Scan):** Progress bar sweeps `0% → 100%` (`transform: scaleX`), streaming 4 parsed merchant rows (`260ms` vertical glide, `translateY(6px → 0)`) and closing with penny-reconciliation confirmation.
5. **Step 4 (Plan Assembly Ring):** Smooth cubic ease-out counter `0% → 100%` over `1450ms`, lighting up each verified Mizan capability sequentially.

### B. Rolling Financial Numbers (`MoneyValue.tsx`)
- Interpolates kuruş values cleanly on period switch with strict `tabular-nums lining-nums` so columns never shift horizontally.
- Respects `duration={0}` for dense tables/lists and bypasses immediately under `prefers-reduced-motion: reduce`.

### C. Native Haptic Feedback (`platform/haptics.ts`)
- `hapticTap()`: Tab switch, period change, Sankey category tap, goal card toggle, `⌘K` selection.
- `hapticImpact()`: Record saved, sheet closed, onboarding completed.
- `hapticWarn()`: Destructive deletion confirmation, wrong PIN entry.

---

## 4. Accessibility & Reduced Motion

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```
All JS-driven sequences (`ReleaseTour` progress ring, `StatementScanDemo`, `MoneyValue`, Recharts, `useSheetDrag`) check `window.matchMedia('(prefers-reduced-motion: reduce)')` and settle instantly to their final state.
