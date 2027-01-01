# Neta — Project Agent Guide

## Architecture
- `frontend/` — React 18 + TypeScript + Vite + Tailwind CSS + Capacitor 8 (Android & iOS) + Recharts + Motion + `pdfjs-dist` / `tesseract.js` + RevenueCat (`@revenuecat/purchases-capacitor`) + Firebase Web & Native SDKs.
- `functions/` — Firebase Cloud Functions v2 (`europe-west1`: `revenueCatWebhook`, `syncRevenueCatEntitlement`, `monthlyStatementReminders`, `wipeUserCloudData`, `deleteUserAccount`).
- `backend/` — Optional local-only loopback Python OCR service (`http://127.0.0.1:8005`, `backend/main.py`).
- `media-studio/` — Remotion + FFmpeg studio for synthetic Turkish store screenshots and preview videos.
- Root configs: `firebase.json`, `firestore.rules`, `storage.rules`, `remoteconfig.template.json`.

## Untouched Financial Core
`frontend/src/core/`, `domain/`, `analytics/`, `ingest/`, and `sync/` are pure TypeScript modules independent of React.
- Preserve all **10 Turkish bank adapters + generic CSV** (`akbank` + EBCDIC, `garanti`, `isbank`, `dunyakatilim`, `qnb` + custom font decoder, `halkbank`, `enpara`, `vakifbank`, `albaraka`, `tombank`, `csv`), kuruş/micro-precision (`1e6`) asset math, statement reconciliation (`reconcile.ts`), and Android Share Intent / iOS Share Extension (`MizanShare.appex` Xcode target).
- Never touch core financial modules during UI/UX, store, or ops changes unless explicitly scoped.

## Commands
- Full verification + bundle report: `npm --prefix frontend run check:all`
- Frontend dev: `npm --prefix frontend run dev` (`http://localhost:3003`)
- Frontend typecheck: `npm --prefix frontend run typecheck`
- Frontend Remote Config validation: `npm --prefix frontend run rc:validate`
- Frontend unit tests: `npm --prefix frontend run test` (`vitest run`)
- Frontend build (app + static web/SEO): `npm --prefix frontend run build`
- iOS target/extension validation: `npm --prefix frontend run ios:validate`
- Cloud Functions tests: `npm --prefix functions run check`
- Local statement CLI verifier: `npm --prefix frontend run verify -- "<path.pdf>"`
- Local loopback OCR backend: `npm --prefix frontend run backend`

## Canonical Docs Map
- `README.md` — Product overview, setup, and architecture summary
- `PRODUCT.md` — Current product capabilities and UX contract
- `DESIGN.md` & `MOTION.md` — Visual design system (`OLED Obsidian` / `Warm Stone Porcelain`) and motion rules
- `docs/ARCHITECTURE.md` — Detailed system and sync architecture
- `docs/REMOTE_CONFIG_OPS.md` — Soft/Hard Updates, Android In-App Updates, kill-switches, and GCP budget runbook
- `docs/NETA_PRO_MONETIZATION_PRD.md` — 4-plan Neta Pro billing, RevenueCat, and server entitlement contract
- `docs/SECURITY_AND_PRIVACY.md` — PDF share isolation, Firestore/Storage Rules, App Check, and content rights
- `docs/ASSET_DATA_SOURCES.md` — ECB reference currency rates and manual gold/silver valuation rules
- `docs/RELEASE_STATUS.md` — Active release state across Web, Android (Play), iOS (App Store / TestFlight), and Firebase
- `store_release/` — App Store & Google Play metadata, privacy forms, review notes, and synthetic test PDF

## Project-Local Skills (`.agents/skills/`)
- Release & mobile: `neta-store-release`, `capacitor-app-store`, `capacitor-apple-review-preflight`, `capacitor-ci-cd`, `greenlight`, `mobile-native`, `aso`
- Parsing & billing: `neta-bank-parser`, `integrate-revenuecat`, `rc-security`, `webhooks`
- UI, UX & perf: `impeccable`, `ux`, `ux-audit`, `web-design-guidelines`, `recharts`, `animate`, `animation-performance`, `gestures`, `fix-layout-shift`

## Guardrails
- **High-sensitivity financial data:** Never log raw statements, PII, tokens, or secrets. Audit `firestore.rules`, `storage.rules`, `functions/`, and `backend/` on auth/data changes.
- **Native/CI compatibility:** Preserve `com.faraday.followfinance` (and `com.faraday.followfinance.share`), existing `MizanShare` Xcode target & `MIZAN_*` GitHub Actions secrets until explicitly migrated, and never weaken `firestore.rules` or App Check fail-closed defaults.
- **Verification:** Run `npm --prefix frontend run check:all` and `npm --prefix functions run check` (when functions change) before concluding edits.
