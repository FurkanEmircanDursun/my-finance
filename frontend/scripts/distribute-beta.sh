#!/usr/bin/env bash
set -euo pipefail

if [[ $# != 2 || ! -s "$1" || ( "$2" != '--upload-only' && ! "$2" =~ ^[a-z][a-z0-9-]*$ ) ]]; then
  echo 'Usage: distribute-beta.sh <signed .apk/.aab/Ad Hoc .ipa> <--upload-only|tester-group-alias>' >&2
  exit 2
fi

project='my-finance-webapp-fd'
case "$1" in
  *.apk|*.aab) app='1:712411828559:android:7b5ae2b971705ad106f53a' ;;
  *.ipa) app='1:712411828559:ios:c2d9948da26cc44506f53a' ;;
  *) echo 'Unsupported distribution artifact.' >&2; exit 2 ;;
esac

root="$(cd "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"
args=(--project "$project" --app "$app" --release-notes-file "$root/store_release/google-play/tr-TR/changelogs/default.txt" --non-interactive)
if [[ "$2" != '--upload-only' ]]; then args+=(--groups "$2"); fi
artifact="$(cd "$(dirname -- "$1")" && pwd)/$(basename -- "$1")"
firebase appdistribution:distribute "$artifact" "${args[@]}"
