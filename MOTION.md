# Neta 5.0 Motion Constitution (`MOTION.md`)

Motion in Neta follows **Emil Kowalski's design-engineering discipline** paired with **Apple fluid spring & momentum physics**: crisp deceleration, interruptible springs, zero wasted milliseconds on repeat utility actions, and strict GPU-composited properties (`transform`, `opacity`, `clip-path`, SVG `stroke-dashoffset`).

---

## 1. Motion Runtime Architecture

- **Packages:** `motion@15.0.2` (`motion/react` with async code-split `<LazyMotion features={loadMotionFeatures} strict>` loading `domMax` for `layoutId` support + `<MotionConfig reducedMotion="user">`) and `@number-flow/react@0.6.2`.
- **Zero `transition: all`** anywhere in the codebase.
- **Zero `width`/`height` CSS transitions** — progress meters and capacity bars strictly animate `transform: scaleX(...)` with `transform-origin: left`.
- **Hover isolation:** Every `:hover` effect is gated behind `@media (hover: hover) and (pointer: fine)` so touch devices never suffer sticky hover artifacts.

---

## 2. Timing & Easing Tokens

All motion tokens live once in `frontend/src/styles/tokens.css`.

| Token | Value | Use Case |
| --- | --- | --- |
| `--ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` | Primary UI motion: entrances, hovers, tab highlights, Sankey reveal, modal scale-in |
| `--ease-in-out` | `cubic-bezier(0.77, 0, 0.175, 1)` | On-screen spatial morphs |
| `--ease-ios` | `cubic-bezier(0.32, 0.72, 0, 1)` | Mobile bottom-sheet slide and velocity-aware drag settle |
| `--dur-press` | `120ms` | Tactile press feedback (`scale(0.97)`) |
| `--dur-micro` | `160ms` | Hover borders, row highlights, pill active states |
| `--dur-reveal` | `280ms` | View entrance, staggered reveals, period transitions |
| `--dur-sheet` | `300ms` | Bottom sheet rise & modal fade-scale (`0.95 → 1`, never `scale(0)`) |
| `--dur-gauge` | `560ms` | Budget progress ribbons (`scaleX`), radial rings (`stroke-dashoffset`) |

---

## 3. Frequency & Motion Policy

| Interaction Type | Motion Rule | Example |
| --- | --- | --- |
| High-frequency keyboard utility | **0ms (zero animation)** | `⌘K` / `Ctrl+K` Command Palette (`HeaderSearch.tsx`), inline list filtering, period toggle |
| Micro-feedback (every tap/hover) | `120ms – 160ms` `--ease-out` | Primary CTA `:active { transform: scale(0.97) }`, row hover tint, origin-aware `Select` popover (`transform-origin` flipped with placement) |
| Active tab / segment indicator | Shared-element spring (`bounce: 0`, `duration: 0.24`) | `Segmented`, desktop rail & mobile bottom-nav active indicator |
| Mobile bottom sheet / drawer | Direct 1:1 pointer tracking + Apple `project(v, 0.998)` momentum projection + spring snap-back | `FlowScreen` and `Modal` (`useSheetDragDismiss` preserving LIFO Android back + iOS `visualViewport`) |
| Numeric scrubbing / updates | `@number-flow/react` 0-CLS digit roller (zero 60fps React re-renders) | `MoneyValue` on Cockpit balance, chart scrubbing readouts, What-If bridge |
| Brand / first-run ceremony | `520ms – 1450ms` `--ease-out` | `SplashScreen`, OLED `ReleaseTour` curve draw, `Ekstre_Kasim.pdf` streaming demo, `0% → 100%` plan ring |

---

## 4. Gesture & Drag Physics (`Modal.tsx` / `FlowScreen`)

- **Track phase (pointer down):** Position maps 1:1 to `deltaY` via direct `element.style.transform = translateY(...)` (never React state per move, never inherited CSS variables). Upward over-drag applies rubber-band damping (`-Math.sqrt(|deltaY|) * 2.5`). Backdrop opacity links directly to drag ratio.
- **Release phase (pointer up):**
  - Calculates instantaneous release velocity (`px/ms`) across recent pointer samples.
  - Projects final resting position with Apple UIScrollView deceleration math: `project(v, 0.998) = (v / 1000) * 0.998 / (1 - 0.998)`.
  - Dismisses if `deltaY >= threshold`, `projectedY >= dismissTarget`, or fast downward flick (`deltaY >= 24 && velocity >= 0.42 px/ms`).
  - If cancelled/reverted, snaps back with an interruptible spring animation (seeded with velocity) that can be caught mid-flight without jumping.

---

## 5. Native Haptic Feedback (`platform/haptics.ts`)

- `hapticTap()`: Tab switch, period change, chart scrubbing day/month tick, Sankey category tap, goal card toggle, `⌘K` selection.
- `hapticImpact()`: Record saved, sheet closed, onboarding completed.
- `hapticWarn()`: Destructive deletion confirmation, wrong PIN entry.

---

## 6. Accessibility & Reduced Motion

- Global `<MotionConfig reducedMotion="user">` wraps the entire React tree.
- Under `@media (prefers-reduced-motion: reduce)`, positional transforms and spring bounce collapse to instant/opacity-only transitions.
- `@number-flow/react` receives `animated={!reducedMotion}` and settles immediately with zero layout shift.
- All JS-driven sequences (`ReleaseTour`, `StatementScanDemo`, Recharts, `useSheetDragDismiss`) check `prefers-reduced-motion` and settle cleanly.
