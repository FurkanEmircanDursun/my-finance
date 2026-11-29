#!/usr/bin/env bash
set -euo pipefail

: "${MIZAN_FIREBASE_WEB_ENV:?Set the Firebase web configuration secret}"
: "${MIZAN_FIREBASE_IOS_PLIST:?Set the Firebase iOS plist secret}"
: "${MIZAN_ASC_KEY:?Set the App Store Connect team API private key secret}"
: "${MIZAN_ASC_KEY_ID:?Set the App Store Connect key ID secret}"
: "${MIZAN_ASC_ISSUER_ID:?Set the App Store Connect issuer ID secret}"
: "${MIZAN_APPLE_TEAM_ID:?Set the Apple Developer team ID variable}"
[[ "$MIZAN_APPLE_TEAM_ID" =~ ^[A-Z0-9]{10}$ ]]
distribution="${1:-testflight}"
case "$distribution" in
  testflight) destination=upload; method=app-store-connect ;;
  firebase)
    destination=export; method=release-testing
    : "${MIZAN_IOS_DISTRIBUTION_P12:?Set the distribution identity for the Ad Hoc export}"
    : "${MIZAN_IPA_RECIPIENT_CERT:?Set the public certificate for the encrypted IPA}"
    : "${MIZAN_IPA_ENCRYPTED_PATH:?Set the encrypted artifact destination}"
    ;;
  *) printf 'Unsupported iOS distribution mode: %s\n' "$distribution" >&2; exit 2 ;;
esac
[[ ! -e .env.production.local && ! -e ios/App/App/GoogleService-Info.plist && ! -e ios/App/Firebase/GoogleService-Info.plist ]] || {
  echo 'The signing job requires a clean checkout.' >&2
  exit 1
}

workdir="$(mktemp -d "${RUNNER_TEMP:-${TMPDIR:-/tmp}}/mizan-beta.XXXXXXXX")"
keychain="$workdir/distribution.keychain-db"
profiles_dir="$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"
original_keychains=()
installed_profiles=()
cleanup() {
  if [[ -n "${original_keychains[0]:-}" ]]; then security list-keychains -d user -s "${original_keychains[@]}" || true; fi
  if [[ -e "$keychain" ]]; then security delete-keychain "$keychain" || true; fi
  if [[ -n "${installed_profiles[0]:-}" ]]; then rm -f -- "${installed_profiles[@]}"; fi
  rm -f -- .env.production.local ios/App/App/GoogleService-Info.plist ios/App/Firebase/GoogleService-Info.plist
  rm -rf -- "$workdir"
}
trap cleanup EXIT
umask 077

profile_error() {
  printf 'Provisioning profile for %s is incompatible: %s. Check %s.\n' "$1" "$2" "$3" >&2
  exit 1
}

profile_has_value() {
  /usr/libexec/PlistBuddy -c "Print :Entitlements:$2" "$1" 2>/dev/null |
    grep -Eq "^[[:space:]]*$3[[:space:]]*$"
}

preflight_profile() {
  local target="$1" bundle="$2" secret="$3" file="$workdir/$1.mobileprovision" details="$workdir/$1.plist"
  local uuid app_id team expiration
  base64 -D > "$file" 2>/dev/null && security cms -D -i "$file" > "$details" 2>/dev/null ||
    profile_error "$bundle" 'cannot decode the profile' "$secret"
  uuid="$(/usr/libexec/PlistBuddy -c 'Print :UUID' "$details" 2>/dev/null)" &&
    app_id="$(/usr/libexec/PlistBuddy -c 'Print :Entitlements:application-identifier' "$details" 2>/dev/null)" &&
    team="$(/usr/libexec/PlistBuddy -c 'Print :TeamIdentifier:0' "$details" 2>/dev/null)" &&
    [[ "$uuid" =~ ^[[:xdigit:]-]{36}$ && "$app_id" == "$MIZAN_APPLE_TEAM_ID.$bundle" && "$team" == "$MIZAN_APPLE_TEAM_ID" ]] ||
    profile_error "$bundle" 'invalid profile UUID, bundle ID or team' "$secret"

  expiration="$(/usr/bin/plutil -extract ExpirationDate raw -o - "$details" 2>/dev/null)" &&
    [[ "$expiration" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$ && "$expiration" > "$(date -u +%Y-%m-%dT%H:%M:%SZ)" ]] ||
    profile_error "$bundle" 'missing or expired provisioning date' "$secret"
  profile_has_value "$details" com.apple.security.application-groups 'group\.com\.faraday\.followfinance' ||
    profile_error "$bundle" 'missing the Mizan App Group' "$secret"
  if [[ "$target" == app ]]; then
    profile_has_value "$details" com.apple.developer.applesignin Default ||
      profile_error "$bundle" 'requires Sign in with Apple (Default)' "$secret"
    if [[ "$distribution" == testflight ]]; then
      profile_has_value "$details" com.apple.developer.devicecheck.appattest-environment production ||
        profile_error "$bundle" 'requires production App Attest' "$secret"
    else
      profile_has_value "$details" com.apple.developer.devicecheck.appattest-environment '(development|production)' ||
        profile_error "$bundle" 'requires App Attest' "$secret"
    fi
  fi
}

if [[ "$distribution" == firebase ]]; then
  for target in app share; do
    bundle=com.faraday.followfinance
    if [[ "$target" == share ]]; then bundle+=.share; fi
    profile_content="$(node scripts/fetch-ios-app-store-profile.mjs "firebase-$target")"
    preflight_profile "$target" "$bundle" "Firebase Ad Hoc profile" <<< "$profile_content"
    unset profile_content
  done
  for target in app share; do
    /usr/libexec/PlistBuddy -c 'Print :ProvisionedDevices:0' "$workdir/$target.plist" > "$workdir/$target.device"
    if /usr/libexec/PlistBuddy -c 'Print :ProvisionedDevices:1' "$workdir/$target.plist" >/dev/null 2>&1; then
      profile_error "Mizan $target" 'expected exactly one designated test device' 'Firebase Ad Hoc profile'
    fi
  done
  cmp "$workdir/app.device" "$workdir/share.device" ||
    profile_error 'Mizan Share' 'test device differs from the main app' 'Firebase Ad Hoc profile'
elif [[ -n "${MIZAN_IOS_DISTRIBUTION_P12:-}" ]]; then
  : "${MIZAN_IOS_SHARE_PROFILE:?Set the base64 App Store profile for the share extension}"
  if [[ -z "${MIZAN_IOS_APP_PROFILE:-}" ]] ||
    ! (preflight_profile app com.faraday.followfinance MIZAN_IOS_APP_PROFILE <<< "$MIZAN_IOS_APP_PROFILE") 2>/dev/null; then
    echo 'Checking App Store Connect for the renewed main provisioning profile.'
    MIZAN_IOS_APP_PROFILE="$(node scripts/fetch-ios-app-store-profile.mjs)" ||
      profile_error com.faraday.followfinance 'the existing profile is stale and Apple API retrieval failed' MIZAN_IOS_APP_PROFILE
    preflight_profile app com.faraday.followfinance MIZAN_IOS_APP_PROFILE <<< "$MIZAN_IOS_APP_PROFILE"
  fi
  preflight_profile share com.faraday.followfinance.share MIZAN_IOS_SHARE_PROFILE <<< "$MIZAN_IOS_SHARE_PROFILE"
  unset MIZAN_IOS_APP_PROFILE MIZAN_IOS_SHARE_PROFILE
fi

printf '%s\n' "$MIZAN_FIREBASE_WEB_ENV" > .env.production.local
printf '%s\n' "$MIZAN_FIREBASE_IOS_PLIST" > ios/App/App/GoogleService-Info.plist
printf '%s\n' "$MIZAN_ASC_KEY" > "$workdir/key.p8"
unset MIZAN_FIREBASE_WEB_ENV MIZAN_FIREBASE_IOS_PLIST MIZAN_ASC_KEY

npm run build
npm run ios:sync
npm run ios:validate

auth=(-allowProvisioningUpdates -authenticationKeyPath "$workdir/key.p8"
  -authenticationKeyID "$MIZAN_ASC_KEY_ID" -authenticationKeyIssuerID "$MIZAN_ASC_ISSUER_ID")

signing='<key>signingStyle</key><string>automatic</string>'
archive_auth=("${auth[@]}")

install_profile() {
  local file="$workdir/$1.mobileprovision" uuid destination
  uuid="$(/usr/libexec/PlistBuddy -c 'Print :UUID' "$workdir/$1.plist")"
  destination="$profiles_dir/$uuid.mobileprovision"
  if [[ -e "$destination" ]]; then
    cmp -s "$file" "$destination" || { echo "Existing profile $uuid differs" >&2; return 1; }
  else
    cp "$file" "$destination"
    installed_profiles+=("$destination")
  fi
}

# Keys without cloud-managed distribution signing may export with the existing
# Apple Distribution identity and separate app and share-extension profiles.
if [[ -n "${MIZAN_IOS_DISTRIBUTION_P12:-}" ]]; then
  : "${MIZAN_IOS_DISTRIBUTION_PASSWORD:?Set the distribution identity password}"
  while read -r chain; do
    chain="${chain#\"}"
    chain="${chain%\"}"
    if [[ -n "$chain" ]]; then original_keychains+=("$chain"); fi
  done < <(security list-keychains -d user)
  keychain_password="$(openssl rand -hex 24)"
  security create-keychain -p "$keychain_password" "$keychain"
  security unlock-keychain -p "$keychain_password" "$keychain"
  security list-keychains -d user -s "$keychain" "${original_keychains[@]}"
  printf '%s' "$MIZAN_IOS_DISTRIBUTION_P12" | base64 -D > "$workdir/distribution.p12"
  security import "$workdir/distribution.p12" -k "$keychain" \
    -P "$MIZAN_IOS_DISTRIBUTION_PASSWORD" -T /usr/bin/codesign -T /usr/bin/security
  security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$keychain_password" "$keychain" >/dev/null
  unset MIZAN_IOS_DISTRIBUTION_P12 MIZAN_IOS_DISTRIBUTION_PASSWORD keychain_password
  mkdir -p "$profiles_dir"
  install_profile app
  install_profile share
  app_uuid="$(/usr/libexec/PlistBuddy -c 'Print :UUID' "$workdir/app.plist")"
  share_uuid="$(/usr/libexec/PlistBuddy -c 'Print :UUID' "$workdir/share.plist")"
  app_profile_name="$(/usr/libexec/PlistBuddy -c 'Print :Name' "$workdir/app.plist")"
  share_profile_name="$(/usr/libexec/PlistBuddy -c 'Print :Name' "$workdir/share.plist")"
  node scripts/configure-ios-archive-signing.mjs "$MIZAN_APPLE_TEAM_ID" "$app_profile_name" "$share_profile_name"
  archive_auth=()
  signing="$(cat <<EOF
  <key>signingStyle</key><string>manual</string>
  <key>signingCertificate</key><string>Apple Distribution</string>
  <key>provisioningProfiles</key><dict>
    <key>com.faraday.followfinance</key><string>$app_uuid</string>
    <key>com.faraday.followfinance.share</key><string>$share_uuid</string>
  </dict>
EOF
  )"
fi

xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Release \
  -destination 'generic/platform=iOS' -archivePath "$workdir/Mizan.xcarchive" \
  "DEVELOPMENT_TEAM=$MIZAN_APPLE_TEAM_ID" ${archive_auth[@]+"${archive_auth[@]}"} archive

cat > "$workdir/ExportOptions.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>destination</key><string>$destination</string>
  <key>method</key><string>$method</string>
  $signing
  <key>teamID</key><string>$MIZAN_APPLE_TEAM_ID</string>
  <key>manageAppVersionAndBuildNumber</key><false/>
</dict></plist>
EOF

xcodebuild -exportArchive -archivePath "$workdir/Mizan.xcarchive" \
  -exportPath "$workdir/export" -exportOptionsPlist "$workdir/ExportOptions.plist" "${auth[@]}"

if [[ "$distribution" == firebase ]]; then
  ipa_files=("$workdir"/export/*.ipa)
  [[ ${#ipa_files[@]} -eq 1 && -f "${ipa_files[0]}" ]]
  ipa="${ipa_files[0]}"
  unzip -q "$ipa" -d "$workdir/verify"
  app="$workdir/verify/Payload/App.app"
  share="$app/PlugIns/MizanShare.appex"
  codesign --verify --deep --strict "$app"
  cmp -s "$app/embedded.mobileprovision" "$workdir/app.mobileprovision"
  cmp -s "$share/embedded.mobileprovision" "$workdir/share.mobileprovision"
  for bundle in "$app" "$share"; do
    [[ "$(plutil -extract CFBundleShortVersionString raw -o - "$bundle/Info.plist")" == "$(node -p 'require("./package.json").version')" ]]
    [[ "$(plutil -extract CFBundleVersion raw -o - "$bundle/Info.plist")" == "$(awk '$1 == "versionCode" { print $2 }' android/app/build.gradle)" ]]
  done
  openssl smime -encrypt -aes256 -binary -in "$ipa" -outform DER \
    -out "$MIZAN_IPA_ENCRYPTED_PATH" "$MIZAN_IPA_RECIPIENT_CERT"
  printf 'Verified signed iOS IPA with both Ad Hoc profiles and encrypted it for Firebase delivery.\n'
fi
