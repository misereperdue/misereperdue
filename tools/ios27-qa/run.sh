#!/usr/bin/env bash
set -euo pipefail
out="${1:-simulator-results}"
mkdir -p "$out"
export QA_UDID="$(cat "$out/udid.txt")"
export QA_VERSION="$(cat "$out/os-version.txt")"
test -n "$QA_UDID"
test -n "$QA_VERSION"
root="$(pwd)"
npmroot="$RUNNER_TEMP/misere-ios27-appium"
mkdir -p "$npmroot"
export APPIUM_HOME="$RUNNER_TEMP/misere-ios27-appium-home"
npm install --prefix "$npmroot" --no-audit --no-fund appium@3 > "$out/appium-install.log" 2>&1
appium="$npmroot/node_modules/.bin/appium"
"$appium" driver install xcuitest >> "$out/appium-install.log" 2>&1
export QA_WDA_DATA="$RUNNER_TEMP/misere-prebuilt-wda"
wda="$APPIUM_HOME/node_modules/appium-xcuitest-driver/node_modules/appium-webdriveragent/WebDriverAgent.xcodeproj"
test -d "$wda"
echo 'Building the native test driver before opening a session.'
if ! xcodebuild build-for-testing -project "$wda" -scheme WebDriverAgentRunner \
  -destination "id=$QA_UDID" -derivedDataPath "$QA_WDA_DATA" \
  "IPHONEOS_DEPLOYMENT_TARGET=$QA_VERSION" GCC_TREAT_WARNINGS_AS_ERRORS=0 \
  COMPILER_INDEX_STORE_ENABLE=NO > "$out/wda-build.log" 2>&1; then
  tail -n 80 "$out/wda-build.log" || true
  exit 1
fi
echo 'Native test driver built successfully.'

node tools/ios27-qa/fixture-server.mjs "$root" > "$out/fixture.log" 2>&1 &
fixture=$!
"$appium" --address 127.0.0.1 --port 4723 --log-no-colors > "$out/appium.log" 2>&1 &
ios_driver=$!
trap 'kill "$fixture" "$ios_driver" 2>/dev/null || true; xcrun simctl shutdown "$QA_UDID" >/dev/null 2>&1 || true' EXIT
for n in {1..30}; do
  if curl -fsS http://127.0.0.1:4723/status >/dev/null && curl -fsS http://127.0.0.1:8791/__ios_qa__.js >/dev/null; then
    if node tools/ios27-qa/matrix.mjs "$out"; then exit 0; fi
    tail -n 55 "$out/appium.log" || true
    exit 1
  fi
  sleep 1
done
exit 1
