#!/usr/bin/env bash
set -euo pipefail
out="${1:-simulator-results}"
mkdir -p "$out"
if ! command -v xcrun >/dev/null; then
  echo "Needs a macOS runner with Apple Xcode and a bootable iOS 27 simulator." >&2
  exit 2
fi
xcrun simctl list devices available -j > "$out/devices.json"
device_info=$(python3 - "$out/devices.json" <<'PY'
import json,sys
with open(sys.argv[1]) as f: devices=json.load(f)["devices"]
rows = [(rt,d) for rt, ds in devices.items() if rt.rsplit(".",1)[-1].startswith("iOS-27-")
        for d in ds if d.get("isAvailable") and d["name"].startswith("iPhone ") and d.get("udid")]
if not rows:
    sys.exit("No installed iOS 27 iPhone simulator")
def rank(row):
    rt,d=row
    pref=("iPhone 12 mini","iPhone 13 mini","iPhone SE (3rd generation)")
    return (pref.index(d["name"]) if d["name"] in pref else len(pref),rt,d["name"])
rt,d=min(rows,key=rank)
print(d["udid"])
print(d["name"],rt)
PY
)
device="${device_info%%$'\n'*}"
printf '%s\n' "${device_info#*
trap 'xcrun simctl shutdown "$device" >/dev/null 2>&1 || true' EXIT
xcrun simctl boot "$device"
xcrun simctl bootstatus "$device" -b
xcrun simctl openurl "$device" 'https://misereperdue.com/'
sleep 8
xcrun simctl io "$device" screenshot "$out/safari-shop.png"
test -s "$out/safari-shop.png"
\n'}" | tee "$out/device.txt"
printf '%s\n' "$device" > "$out/udid.txt"
sed -E 's/.*iOS-([0-9]+)-([0-9]+).*/\1.\2/' "$out/device.txt" > "$out/os-version.txt"
trap 'xcrun simctl shutdown "$device" >/dev/null 2>&1 || true' EXIT
xcrun simctl boot "$device"
xcrun simctl bootstatus "$device" -b
xcrun simctl openurl "$device" 'https://misereperdue.com/'
sleep 8
xcrun simctl io "$device" screenshot "$out/safari-shop.png"
test -s "$out/safari-shop.png"
