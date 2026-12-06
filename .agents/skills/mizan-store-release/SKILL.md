---
name: mizan-store-release
description: End-to-end iOS (App Store / TestFlight) and Android (Google Play) release playbook for Mizan (com.faraday.followfinance). Use whenever preparing, verifying, building, or shipping a new Mizan store release.
---

# Mizan Store Release (iOS & Android)

Project-specific release workflow for **Mizan** (`com.faraday.followfinance`, iOS share extension `com.faraday.followfinance.share`, Firebase project `my-finance-webapp-fd`).

Pair this skill with the other project-level skills in `.agents/skills/`:
- `capacitor-app-store` — Capacitor versioning, signing, IPA/AAB, ITMS/Play errors
- `capacitor-apple-review-preflight` — Apple App Review Guidelines audit
- `greenlight` — iOS & Android pre-submission compliance scan (manifests, permissions, APK/AAB)
- `mobile-submission` — `asc` / `gplay` CLI workflows and rejection handling
- `mobile-screenshots` — Store screenshot capture/validation
- `capacitor-ci-cd` — GitHub Actions & Fastlane automation

## 1. Version & Build Alignment
Before building, verify that version and build numbers match across all targets and are strictly greater than the last uploaded TestFlight / Play Console build (see `RELEASE_HANDOFF.md`):
- `frontend/package.json` → `version` (e.g. `3.2.2`)
- `frontend/android/app/build.gradle` → `versionName` and monotonically increasing `versionCode`
- iOS `App` and `MizanShare` targets → `CFBundleShortVersionString` and `CFBundleVersion` (validated via `npm run ios:validate`)
- Update `store_release/google-play/tr-TR/changelogs/default.txt` with the Turkish release notes.

## 2. Pre-Release Quality & Compliance Gates
Run from `frontend/`:
1. `npm run typecheck`
2. `npm run test`
3. `npm run build`
4. Run `greenlight` and `capacitor-apple-review-preflight` checks against the codebase, manifests, privacy declarations, and built artifacts.
5. Verify all 5 public legal/support URLs on `https://my-finance-webapp-fd.web.app` return HTTP 200:
   - `/gizlilik-politikasi`
   - `/kvkk`
   - `/kullanim-kosullari`
   - `/destek`
   - `/hesap-silme`

## 3. Android Release (Signed APK + AAB)
Run from repo root on Windows with JDK 21 (keystore and Firebase configs stay outside git):
```powershell
& .\frontend\scripts\build-android.ps1 -IncludeBundle
```
Verify:
- Output artifacts in `artifacts/my-finance-<VER>-android-release.apk` and `.aab`
- Signing certificate SHA-256 matches the previous release (never change upload keystore)
- Crashlytics mapping upload succeeds
- Optional QA distribution to Firebase App Distribution (`mizan-release-qa`):
  `bash frontend/scripts/distribute-beta.sh artifacts/my-finance-<VER>-android-release.apk mizan-release-qa`
- Google Play Console upload (`artifacts/my-finance-<VER>-android-release.aab`):
  - Check **Financial Features Declaration** (`Support services -> Other`, text in `store_release/README.md`)
  - Check **App Access** & **IARC Content Rating** (`store_release/REVIEW_AND_TESTFLIGHT.md`)
  - Check **Data Safety** (`store_release/PRIVACY_FORMS.md`)
  - Track: Closed Testing (12 testers / 14 continuous days requirement for personal accounts) → Open Testing / Production.

## 4. iOS Release (GitHub Actions macOS + TestFlight + App Store)
Workflow: `.github/workflows/mizan-ios-beta.yml`
- QA dry-run (unsigned device archive verification): push tag `mizan-ios-qa-v<VER>-build-<BUILD>`
- Firebase Ad Hoc IPA: push annotated tag `mizan-ios-firebase-v<VER>-build-<BUILD>` (see `store_release/DISTRIBUTION.md`)
- TestFlight / App Store Connect upload: push tag `mizan-ios-v<VER>` (requires repo variable `MIZAN_TESTFLIGHT_UPLOAD=true`) or run `workflow_dispatch` with `upload_to_testflight=true`.

After Apple finishes processing the build:
- Attach build to `Mizan Dahili Test` (TestFlight) and the App Store Connect version draft.
- Verify **Export Compliance** (`ITSAppUsesNonExemptEncryption=false`, standard HTTPS / Web Crypto / PDF).
- Verify **Content Rights Information** (previous blocker in 3.2.1 — use `docs/MIZAN_CONTENT_RIGHTS.md` and `docs/ASSET_DATA_SOURCES.md`).
- Attach `store_release/mizan-ornek-ekstre.pdf` and paste the review notes from `store_release/REVIEW_AND_TESTFLIGHT.md`.
- Confirm review demo account credentials work without OTP.

## 5. Post-Release Handoff
Append the new release entry (commit SHA, build number, Firebase/Play/TestFlight links, verification summary, and any remaining console blockers) to `RELEASE_HANDOFF.md`.
