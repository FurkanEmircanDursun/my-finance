#!/usr/bin/env bash
set -euo pipefail

app=${1:?Supply a simulator App.app}
output=${2:?Supply an output directory}
media_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
scratch=$(mktemp -d)
device=''
cleanup() {
  if [[ -n "$device" ]]; then
    xcrun simctl shutdown "$device" || true
    xcrun simctl delete "$device" || true
  fi
  rm -f "$scratch/maestro.zip" "$scratch/screenshot.png" "$scratch/screenshot.jpg"
}
trap cleanup EXIT

maestro_version='2.12.1'
maestro_sha='54dbb0716425626604973cbb374c585ca30272375d9ce15177a1152765ddd9d7'
curl --fail --silent --show-error --location --retry 2 \
  "https://github.com/mobile-dev-inc/maestro/releases/download/cli-${maestro_version}/maestro.zip" \
  --output "$scratch/maestro.zip"
printf '%s  %s\n' "$maestro_sha" "$scratch/maestro.zip" | shasum -a 256 -c -
unzip -q "$scratch/maestro.zip" -d "$scratch"
export MAESTRO_CLI_NO_ANALYTICS=1
# XCTest may take several minutes to start after a new simulator finishes booting.
export MAESTRO_DRIVER_STARTUP_TIMEOUT="${MAESTRO_DRIVER_STARTUP_TIMEOUT:-360000}"

runtime=$(xcrun simctl list -j runtimes | node -e '
  const { runtimes } = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
  const ios = runtimes.filter(item => item.isAvailable && item.identifier.startsWith("com.apple.CoreSimulator.SimRuntime.iOS-"));
  ios.sort((a, b) => b.version.localeCompare(a.version, "en", { numeric: true }));
  if (!ios.length) throw Error("No iOS simulator runtime available");
  console.log(ios[0].identifier);
')

capture() {
  local model_pattern=$1 stem=$2 expected_width=$3 expected_height=$4 type
  local test_output="$scratch/maestro-$stem"
  type=$(xcrun simctl list -j devicetypes | node -e '
    const { devicetypes } = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
    const model = devicetypes.find(item => new RegExp(process.argv[1]).test(item.name));
    if (!model) throw Error(`No simulator matches ${process.argv[1]}`);
    console.log(model.identifier);
  ' "$model_pattern")
  device=$(xcrun simctl create "Neta Store $stem" "$type" "$runtime")
  xcrun simctl boot "$device"
  xcrun simctl bootstatus "$device" -b
  xcrun simctl status_bar "$device" override --time '9:41' --dataNetwork wifi \
    --wifiMode active --wifiBars 3 --cellularMode active --cellularBars 4 \
    --batteryState charged --batteryLevel 100
  xcrun simctl install "$device" "$app"
  if ! "$scratch/maestro/bin/maestro" --device "$device" test \
    --test-output-dir "$test_output" "$media_dir/ios-sample.yaml"; then
    local diagnostics="$output/diagnostics/$stem"
    mkdir -p "$diagnostics"
    if [[ -d "$test_output" ]]; then
      find "$test_output" -type f \( -name 'commands*.json' -o -name '*.png' \) \
        -exec cp {} "$diagnostics/" \; || true
    fi
    xcrun simctl io "$device" screenshot "$diagnostics/simulator.png" || true
    xcrun simctl spawn "$device" log show --last 5m --style compact \
      --predicate 'process == "App" AND (eventMessage CONTAINS[c] "WebContent process" OR eventMessage CONTAINS[c] "JavaScript exception")' \
      > "$diagnostics/app-runtime.log" || true
    return 1
  fi
  xcrun simctl io "$device" screenshot "$scratch/screenshot.png"
  local width height
  width=$(sips -g pixelWidth "$scratch/screenshot.png" | awk '/pixelWidth:/{print $2}')
  height=$(sips -g pixelHeight "$scratch/screenshot.png" | awk '/pixelHeight:/{print $2}')
  if [[ "$width" != "$expected_width" || "$height" != "$expected_height" ]]; then
    echo "Unexpected $stem screenshot dimensions: ${width}x${height}" >&2
    return 1
  fi
  sips -s format jpeg -s formatOptions best "$scratch/screenshot.png" \
    --out "$scratch/screenshot.jpg" >/dev/null
  mv "$scratch/screenshot.jpg" "$output/$stem/01-ornek-butce.jpg"
  printf 'Captured %s at %sx%s from the sample budget flow.\n' "$stem" "$width" "$height"
  xcrun simctl shutdown "$device"
  xcrun simctl delete "$device"
  device=''
}

mkdir -p "$output/iphone-69" "$output/ipad-13"
capture '^iPhone (16|17) Pro Max$' iphone-69 1320 2868
capture '^iPad Pro 13-inch' ipad-13 2064 2752
