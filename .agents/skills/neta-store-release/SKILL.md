---
name: neta-store-release
description: End-to-end iOS (App Store / TestFlight) and Android (Google Play) release playbook for Neta (com.faraday.followfinance). Use whenever preparing, verifying, building, or shipping a new Neta store release.
---

# Neta Store Release (iOS & Android)

Project-specific release workflow for **Neta** (`com.faraday.followfinance`, iOS share extension `com.faraday.followfinance.share` [Xcode target `MizanShare`], Apple App ID `6838442964`, Team `FRQW8BYYZL`, Firebase project `my-finance-webapp-fd`, RevenueCat project `0ee17c8f`).

Pair this skill with the other project-level skills in `.agents/skills/`:
- `capacitor-app-store` — Capacitor versioning, signing, IPA/AAB, ITMS/Play errors
- `capacitor-apple-review-preflight` — Apple App Review Guidelines audit
- `greenlight` — iOS & Android pre-submission compliance scan (manifests, permissions, APK/AAB)
- `capacitor-ci-cd` — GitHub Actions & Fastlane automation
- `integrate-revenuecat` & `rc-security` — 4-plan Neta Pro (`annual`, `semiannual`, `quarterly`, `monthly`) & webhook integrity

## 1. Version & Build Alignment
Verify version and monotonically increasing build numbers match across all targets (check `docs/RELEASE_STATUS.md`):
- `frontend/package.json` → `version` (e.g. `5.1.1`)
- `frontend/android/app/build.gradle` → `versionName` and `versionCode` (e.g. `48`)
- `frontend/ios/App/App.xcodeproj/project.pbxproj` (`App` + `MizanShare`) → `MARKETING_VERSION` and `CURRENT_PROJECT_VERSION`
- `store_release/google-play/tr-TR/changelogs/default.txt` → Turkish release notes (≤ 500 chars)

## 2. Pre-Release Quality & Compliance Gates
Run from repo root:
1. `npm --prefix frontend run check:all` (`typecheck` + `rc:validate` + `test` + `build` + `ios:validate` + bundle report)
2. `npm --prefix functions run check` (33+ backend billing/security/reminder checks)
3. Verify `remoteconfig.template.json` matches live Firebase Remote Config (`docs/REMOTE_CONFIG_OPS.md`)
4. Verify all 5 public legal/support URLs on `https://my-finance-webapp-fd.web.app` return HTTP 200:
   - `/gizlilik-politikasi`, `/kvkk`, `/kullanim-kosullari`, `/destek`, `/hesap-silme`

## 3. Android Release (Signed APK + AAB)
Run from repo root on Windows with JDK 21 (keystore and Firebase configs stay outside git; clear `$env:JAVA_TOOL_OPTIONS = ''` before verify):
```powershell
& .\frontend\scripts\build-android.ps1 -IncludeBundle
```
Verify:
- Output in `artifacts/my-finance-<VER>-android-release.apk` and `.aab`
- Upload signing SHA-256 fingerprint matches `cd8aa14a4ef80b19f8568640adf41ccc0e7bdf43473381b363f41f942e6e8015`
- 16 KiB page alignment (`zipalign -c -P 16 -v 4`) and Crashlytics mapping upload pass
- Play Console: keep **Managed Publishing** enabled until ready to go live simultaneously; verify RevenueCat RTDN Pub/Sub (`projects/my-finance-webapp-fd/topics/Play-Store-Notifications`) and 4 active subscriptions (`neta_pro_monthly`, `neta_pro_quarterly`, `neta_pro_semiannual`, `neta_pro_annual` + `trial-7d`).

## 4. iOS Release (GitHub Actions macOS + TestFlight + App Store)
Workflow: `.github/workflows/mizan-ios-beta.yml` (retains existing `MIZAN_*` GitHub Secrets and `mizan-ios-v*` tag triggers for CI continuity).
- QA unsigned archive dry-run: tag `mizan-ios-qa-v<VER>-build-<BUILD>`
- TestFlight / App Store Connect upload: tag `mizan-ios-v<VER>` (or `mizan-ios-v<VER>-retry-N`) with repo variable `MIZAN_TESTFLIGHT_UPLOAD=true`
- Check GitHub Secret `MIZAN_FIREBASE_WEB_ENV` includes `VITE_REVENUECAT_IOS_API_KEY`, `VITE_REVENUECAT_ANDROID_API_KEY`, and `VITE_FIREBASE_APPCHECK_RECAPTCHA_SITE_KEY`.

After Apple processes the build:
- Verify Export Compliance (`ITSAppUsesNonExemptEncryption=false`), Content Rights (`docs/SECURITY_AND_PRIVACY.md` & `docs/ASSET_DATA_SOURCES.md`), 4 IAP subscriptions (`Neta Pro` group `22772714`), `store_release/neta-ornek-ekstre.pdf`, and OTP-free demo credentials (`store_release/REVIEW_AND_TESTFLIGHT.md`).

## 5. Post-Release Rollout & Handoff
- Roll out staged on Play (10% → 50% → 100%) and Phased Release (7d) on App Store while monitoring Crashlytics (`app_build`, `rc_*` custom keys).
- Follow `docs/REMOTE_CONFIG_OPS.md` before bumping `latest_version`, flipping `feature_store_review_enabled`, or enabling `billing_enforcement_enabled`.
- Update `docs/RELEASE_STATUS.md` with the commit SHA, build number, artifact hashes, and console status.
