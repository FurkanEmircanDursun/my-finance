# Neta — Product Marketing Context (Canonical Source for Growth, Pricing, Paywall, ASO & Copy Skills)

## 1. Product Identity
- **Name:** Neta (*"Paranın en net hâli"*)
- **Category:** Privacy-first personal finance, credit card PDF statement reconciliation, and cashflow/asset instrument (iOS, Android, Web).
- **Package ID:** `com.faraday.followfinance`
- **Primary Market:** Turkey (`tr-TR`) — salaried professionals, freelancers, and households managing multiple Turkish credit cards, installments (`taksit`), rent, cash expenses, and gold/silver/FX holdings.

## 2. Core Differentiation (Why Neta Beats Alternatives)
1. **Zero Bank Passwords / Zero Open-Banking Credential Risk:** Never asks for bank logins or SMS OTPs. PDF/CSV statements from **10 Turkish banks** (Akbank, Garanti BBVA, İş Bankası, VakıfBank, Halkbank, QNB, Enpara, Albaraka Türk, Dünya Katılım, TOM Bank + generic CSV/TXT) are parsed **100% on-device**.
2. **True Statement Reconciliation (Not Guesswork):** Reconciles parsed transactions against printed statement balances (integer kuruş precision), separates credit card debt repayments from real spending, nets refunds accurately, and exposes hidden interest/card fees (`feeLeakage`).
3. **Zero Ads, Zero Data Brokerage:** No AdMob, no third-party ad trackers, no selling spending habits. Business model is clean, transparent user-paid software (**Neta Pro**).
4. **Swiss Precision Instrument Craft ("Ölçü Aleti Disiplini"):** OLED Obsidian (`#050608`) & Warm Stone Porcelain (`#F5F4EF`), `Geist Variable` + `tabular-nums`, interactive Sankey cashflow, What-If waterfall, spending heatmap, and instant privacy mask (`MoneyValue`). Never looks like generic purple AI-slop fintech.

## 3. Monetization & Packaging (Value-Gated Freemium via RevenueCat)
- **Neta Free (Activation & Trust — Forever Usable):**
  - 1 credit card, up to 2 PDF/CSV statement imports per month
  - Unlimited manual income, rent, cash & bill entries
  - Monthly net spend, recorded income, residual ("gelirden kalan"), and basic budget pacing
  - Local JSON/CSV backup & restore (user data is never held hostage)
- **Neta Pro (Mastery & Multi-Device — Paid via Apple StoreKit 2 / Google Play Billing / RevenueCat):**
  - Unlimited credit cards & unlimited monthly PDF/CSV statements
  - Multi-device Firebase cloud synchronization
  - Deep financial instruments: `CashflowSankey`, `WhatIfWaterfallChart`, `feeLeakage` (aidat & faiz sızıntısı), `longitudinal` multi-month trends, `smartBudgets`, `cardScorecard`, gold/silver/FX portfolio history
  - Automatic installment & statement cutoff reminders
- **Offer Architecture (TR PPP-calibrated, A/B testable via Remote Config):**
  - Monthly Pro
  - Annual Pro (7-day free trial, ~40–50% savings anchor, default highlighted)
  - Founder Lifetime Pass (limited-time one-time purchase for subscription-fatigued TR early adopters)
- **Value Anchor:** Catching a single forgotten subscription, card annual fee, or delayed-payment interest charge pays for a full year of Neta Pro.

## 4. Brand Voice & Anti-AI-Slop Guardrails
- **Tone:** Calm, exact, editorial Turkish. Confident without exclamation marks. Never says "AI finans koçunuz", never uses purple/neon gradients, never invents fake testimonials or round-number claims.
- **Terminology Discipline:** Always distinguish *Gelirden kalan* from *banka bakiyesi*; *ekstre borcu* from *aylık harcama*; *tahmini metal/döviz değeri* from *yatırım getirisi*.
