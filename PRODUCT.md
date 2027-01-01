# Neta

<!-- impeccable:product-schema 1 -->

## Platform

Adaptive Web + Capacitor 8 Native (iOS & Android) — `com.faraday.followfinance`.

## Stack

React 18, TypeScript, Vite, Tailwind CSS, Capacitor 8, Recharts, Motion, `pdfjs-dist` / `tesseract.js`, RevenueCat (`@revenuecat/purchases-capacitor`), Firebase (Auth, Firestore, Cloud Functions v2, Remote Config, Hosting, App Check, opt-in Crashlytics/Analytics).

## Users

Turkish-speaking individuals tracking personal monthly spending, multi-card statements, installments, subscriptions, rent/cash outflows, income, and gold/silver/FX holdings without handing over banking credentials.

## Product Purpose

Deliver an honest, calm, kuruş-exact financial picture ("Paranın en net hâli") with 100% on-device bank statement parsing and zero advertising or data brokerage.

## Operating Context & Core Invariants

- **On-Device Statement Engine (`frontend/src/ingest/`):** 10 Turkish bank PDF/TXT adapters (Akbank + EBCDIC, Garanti BBVA, İş Bankası, Dünya Katılım, QNB custom font, Halkbank, Enpara, VakıfBank, Albaraka, Tombank) plus generic CSV. Every statement reconciles mathematically against printed cycle debt (`reconcile.ts`).
- **Integer Precision:** Transactions use integer kuruş; gold/silver/FX holdings use micro-precision (`1e6`). Card repayments never double-count as new spending; refunds remain signed; income is strictly user-recorded (never fabricated).
- **Privacy & KVKK:** Privacy mask (`privateMode`), app-background PIN lock (PIN hash/salt never leaves device), opt-in Analytics/Crashlytics/Push, temporary shared PDFs wiped after import or 24h TTL, and local JSON/CSV export/import permanently free (never paywalled).
- **Monetization (`Neta Pro`):** 4 subscription plans (`annual` with 7-day trial, `semiannual`, `quarterly`, `monthly`) powered by RevenueCat + server-verified Firestore entitlements (`users/{uid}/meta/entitlement`), dynamically gated via Firebase Remote Config.
- **Live Operations:** Centralized Remote Config hub supporting Android Play In-App Updates (`FLEXIBLE` / `IMMEDIATE`), offline read-only bypass in maintenance, Hard Update JSON backup rescue, feature kill-switches, bank parser notices, and one-time What's New modals.

## Information Architecture (Neta 5.1)

Adaptive dual-surface shell (`< 768px` native mobile bottom nav, `768px–1099px` tablet top bar, `≥ 1100px` desktop `228px` rail):
- **Kokpit (`#/overview`):** Above-the-fold balance summary, quick entry & import actions, compact pulse strip with upcoming due date & 1-tap `Varlıklar`, interactive `CashflowSankey`, and recent activity.
- **İşlemler (`#/transactions`):** Sticky search/filter bar, `Liste | Takvim` switcher, day-grouped ledger, learned merchant recategorization, and persistent Undo.
- **Kartlar (`#/cards`, `#/cards/:id`, `#/statements/:id`):** Wallet summary, card carousel & directory, card scorecard, inline missing-statement actions, and full kuruş-exact statement reconciliation view.
- **Plan (`#/future/budget`, `#/future/payments`, `#/future/scenario`):** 3-segment hub (`Bütçe | Ödemeler | Senaryo`) with category limits, smart budget suggestions, recurring/upcoming payments, 12-month installment ladder, and `WhatIfWaterfallChart`.
- **Analiz & Varlıklar (`#/analysis`, `#/spending`, `#/overview-detail`, `#/assets`):** Multi-month trends, fee & interest leakage radar, category/merchant analytics, ECB USD/EUR reference rates + user-entered gold/silver holdings, and observed monthly portfolio history.
- **Ayarlar (`#/settings`):** Theme (`OLED Obsidian` / `Warm Stone Porcelain`), privacy/PIN lock, cloud sync & account management, Neta Pro subscription management, reminders, local JSON/CSV backup/restore, and legal/KVKK links.
