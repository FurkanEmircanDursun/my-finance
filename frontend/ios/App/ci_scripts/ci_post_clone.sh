#!/bin/bash
set -euo pipefail

cd "${CI_PRIMARY_REPOSITORY_PATH:?Xcode Cloud repository path is unavailable}/frontend"

if ! command -v node >/dev/null || [[ "$(node -p 'process.versions.node.split(".")[0]')" != 22 ]]; then
  if ! brew list --versions node@22 >/dev/null 2>&1; then brew install node@22; fi
  export PATH="$(brew --prefix node@22)/bin:$PATH"
fi

npm ci --no-audit --no-fund

# Require config for every release workflow action to catch an offline-only build
# before archiving. Both variables contain one line of base64.
: "${MIZAN_FIREBASE_WEB_ENV_B64:?Set Firebase web configuration for production builds}"
: "${MIZAN_FIREBASE_IOS_PLIST_B64:?Set the registered Mizan iOS Firebase plist}"
umask 077
printf '%s' "$MIZAN_FIREBASE_WEB_ENV_B64" | base64 -D > .env.production.local
printf '%s' "$MIZAN_FIREBASE_IOS_PLIST_B64" | base64 -D > ios/App/App/GoogleService-Info.plist
unset MIZAN_FIREBASE_WEB_ENV_B64 MIZAN_FIREBASE_IOS_PLIST_B64
plutil -lint ios/App/App/GoogleService-Info.plist
for key in API_KEY PROJECT_ID APP_ID; do
  grep -Eq "^VITE_FIREBASE_${key}=.+$" .env.production.local || { echo "Missing Firebase field $key" >&2; exit 1; }
done

npm run test
npm run build
npm run ios:sync
npm run ios:validate
