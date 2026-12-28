# My Finance — Project Agent Guide

## Architecture
- `frontend/` — React + Vite + TypeScript + Tailwind CSS + Capacitor (Android/iOS) + Recharts + Motion + `pdfjs-dist` / `tesseract.js` + Firebase client SDK.
- `backend/` — Python backend (`backend/main.py`).
- `functions/`, `firebase.json`, `firestore.rules` — Firebase Cloud Functions, Hosting, and Firestore Security Rules.

## Commands
- Frontend dev: `npm --prefix frontend run dev`
- Frontend typecheck: `npm --prefix frontend run typecheck`
- Frontend build: `npm --prefix frontend run build`
- Frontend tests: `npm --prefix frontend run test` (`vitest run`)
- Local backend: `npm --prefix frontend run backend` (`python ../backend/main.py`)
- Statement verification: `npm --prefix frontend run verify`

## Project-Local Skills (`.agents/skills/`)
- Existing UI/mobile/security audit skills + `pricing`, `paywalls`, `marketing-psychology`, `aso`, `create-prd`, `pre-mortem`, `web-asset-generator`.

## Guardrails
- **High-sensitivity financial data:** Never log raw statements, PII, tokens, or secrets. Audit `firestore.rules`, `functions/`, and `backend/` with `insecure-defaults`, `differential-review`, and `semgrep` on auth/data changes.
- Preserve Capacitor Android/iOS compatibility (`ios:validate` / `cap sync`) and never weaken `firestore.rules` or App Check boundaries.
- Run `npm --prefix frontend run typecheck`, `npm --prefix frontend run test`, and `npm --prefix frontend run build` before concluding edits.
