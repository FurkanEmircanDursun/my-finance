#!/usr/bin/env bash
set -euo pipefail

if [[ $# != 2 || ! -d "$1" || "$1" != *.xcarchive ]]; then
  echo 'Usage: export-ios-ad-hoc.sh <signed .xcarchive> <export directory>' >&2
  exit 2
fi
: "${MIZAN_APPLE_TEAM_ID:?Set the Apple Developer team ID}"
[[ "$MIZAN_APPLE_TEAM_ID" =~ ^[A-Z0-9]{10}$ ]]

options="$(mktemp "${TMPDIR:-/tmp}/mizan-export.XXXXXX")"
trap 'rm -f -- "$options"' EXIT
cat > "$options" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>destination</key><string>export</string>
  <key>method</key><string>release-testing</string>
  <key>signingStyle</key><string>automatic</string>
  <key>teamID</key><string>$MIZAN_APPLE_TEAM_ID</string>
  <key>manageAppVersionAndBuildNumber</key><false/>
</dict></plist>
EOF

# The local Xcode account must have Ad Hoc signing rights and the tester UDIDs.
xcodebuild -exportArchive -archivePath "$1" -exportPath "$2" \
  -exportOptionsPlist "$options" -allowProvisioningUpdates
