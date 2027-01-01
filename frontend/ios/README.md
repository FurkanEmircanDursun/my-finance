# Neta iOS PDF Sharing

The Capacitor 8 app and embedded `MizanShare.appex` (retained technical Xcode extension target name for signing/App Store continuity) are real Xcode targets. Both use `group.com.faraday.followfinance`; the shared inbox implementation is compiled into both targets through synchronized folders. Node.js 24+, macOS, and Xcode 26+ are required. Dependencies use Swift Package Manager.

From `frontend`:

```sh
npm ci --ignore-scripts
npm run build
npm run ios:sync
npm run ios:validate
swiftc ios/App/Shared/SharedPdfGeneration.swift scripts/test-shared-pdf-generation.swift \
  -o /tmp/neta-share-generation-tests
/tmp/neta-share-generation-tests
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath ios/DerivedData \
  CODE_SIGNING_ALLOWED=NO build
```

For a physical device/archive, select the Apple development team (`FRQW8BYYZL`) for **App** and **MizanShare**. Register the bundle IDs `com.faraday.followfinance` and `com.faraday.followfinance.share`, grant the same App Group to both provisioning profiles, and enable **Sign in with Apple** and **App Attest** (`production`) on `com.faraday.followfinance`. The App Store privacy manifest lives at `ios/App/App/Native/PrivacyInfo.xcprivacy` and `ITSAppUsesNonExemptEncryption` is declared `false` in `Info.plist`.

The registered Firebase iOS configuration belongs at `ios/App/App/GoogleService-Info.plist`. `ios:configure` validates its bundle ID, copies it to the synchronized Firebase resource folder, and configures the Google reversed client URL scheme.

## Behavior

- Android PDF `SEND`, `SEND_MULTIPLE`, and `content://` `VIEW` intents open **Neta**, including cold starts. The private queue waits for sign-in and the unlocked import UI.
- iOS lists the share activity as **Neta**, using the containing app's display name (`CFBundleDisplayName`); the extension itself is titled **Neta’ya Gönder**. The extension copies PDFs into the App Group inbox and confirms they are ready; opening **Neta** imports them on foreground. The registered **Open in Neta** PDF document route opens the app directly.
- Limits: at most 5 PDFs per delivery, 25 MiB per file, 50 MiB total inbox bound, PDF header checked within the first 1024 bytes, excluded from cloud/device backup, and expired after 24 hours.
- A successful UI acknowledgement deletes private copies. Deliberate account/device clearing calls `SharedPdf.clear` and rotates the App Group generation token under `flock` so a staging Share Extension from a previous session cannot publish into the new account.

Validate on a physical iPhone/iPad: share single and multiple synthetic PDFs from Files and a banking app, cancel mid-preparation, open Neta cold/warm/locked, repeat the same share, test a spoofed/oversized PDF, and confirm the inbox is empty after acknowledgement and logout.
