---
name: neta-bank-parser
description: Maintain, debug, or add Turkish credit card PDF/TXT/CSV statement parsers in Neta (`frontend/src/ingest/`). Use whenever a bank changes its PDF layout, a statement fails reconciliation (`MISMATCH`), or a new Turkish bank adapter is requested.
---

# Neta Bank Statement Parser & Reconciliation Playbook

Neta parses all bank statements **100% on-device** inside `frontend/src/ingest/` with kuruş-exact mathematical reconciliation. Never upload raw user PDFs or statement rows to external services or commit real user statements to git.

## 1. Architecture Map (`frontend/src/ingest/`)
- `extract.ts` — Escalation ladder: UTF-8/Windows-1254 text → `pdfjs-dist` legacy text layer + geometric row/column builder (`groupRows`, `readPdfTextLayer`) → EBCDIC decode (`core/ebcdic.ts` for Akbank mainframe PDFs) → QNB custom control-character Turkish decoder (`core/qnbFont.ts`) → optional local loopback OCR (`127.0.0.1`) → in-browser `tesseract.js` fallback (gated by Remote Config `feature_browser_ocr_enabled`).
- `columns.ts` — Positional right-edge column detector separating billed amounts from loyalty/bonus/chip-para columns.
- `validation.ts` — Pre-parse container & document validator (rejects receipts, invoices, encrypted/corrupt PDFs, conflicting bank headers).
- `banks/index.ts` — Registry (`ADAPTERS`) of **10 Turkish banks + generic CSV**:
  `akbank`, `garanti`, `isbank`, `dunyakatilim`, `qnb`, `halkbank`, `enpara`, `vakifbank`, `albaraka`, `tombank`, `csv`.
- `reconcile.ts` — Core accounting identity:
  `printedDebt = previousBalance - payments + expectedCharges`
  Compares `parsedCharges` vs `expectedCharges` in integer kuruş (`delta === 0` → `match`).
- `ownership.ts` — Cardholder name detection & foreign-statement confirmation guard.
- `pipeline.ts` — Pure `parseStatementText` + `parseFile` orchestrator.

## 2. Debugging a Failing or Changed Bank PDF
1. **Verify locally without touching the browser** (never paste raw PII into logs or git):
   ```powershell
   npm --prefix frontend run verify -- "C:\path\to\statement.pdf" --rows
   ```
   Exit code `0` = `MATCH`, exit code `1` = `MISMATCH` / `UNVERIFIED` with exact kuruş delta and skipped lines.
2. **Isolate the failure layer first:**
   - Garbled Turkish glyphs? Check `core/ebcdic.ts` or `core/qnbFont.ts` before touching bank regexes.
   - Bonus/puan merged into amount? Check `columns.ts` column tags rather than adding fragile description heuristics.
   - Missing installment / refund sign? Check `reconcile.ts` delta sign (`parsedCharges - expectedCharges`) to pinpoint the exact missing or double-counted row.
3. **Emergency user notice while the fix is in store review:**
   Publish a time-boxed warning in `remoteconfig.template.json` → `bank_parser_notices_json` (with `maxBuild` set to the broken build and `expiresAtMs`), validate with `npm --prefix frontend run rc:validate`, and deploy (`docs/REMOTE_CONFIG_OPS.md`).

## 3. Adding a New Bank Adapter
1. Add `frontend/src/ingest/banks/<bank>.ts` implementing `BankAdapter` (`id`, `bank`, `detect(text)` returning confidence `0..1`, `parse(text)` returning `rows`, `summary`, `periodStart`, `periodEnd`, `dueDate`, `skipped`, `ignored`).
2. Register the adapter in `frontend/src/ingest/banks/index.ts` (`ADAPTERS`) — before `csvAdapter`.
3. Add synthetic anonymized unit tests in `frontend/src/ingest/banks/newBanks.test.ts` covering:
   - Normal purchase, foreign currency, installment (`2/6`), refund (negative sign), payment exclusion, bonus/ignored row, and zero-delta `reconcile()` match.
   - Explicit empty cycle ("bu dönem işlem bulunmamaktadır") if supported.
4. Update supported bank list in `frontend/src/app/import/importUtils.ts` (`SUPPORTED_BANKS`) and `frontend/scripts/banks-data.mjs` (SEO guides) if user-facing.

## 4. Mandatory Verification Gate
Always run after any `ingest/` edit:
```powershell
npm --prefix frontend run test -- src/ingest
npm --prefix frontend run check:all
```
