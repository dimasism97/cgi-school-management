#!/bin/bash
# Checks the iPhone app in the iOS Simulator (macOS with Xcode; run by .github/workflows/mobile-app.yml).
# Needs: `npm ci && npm run build` in the repository root, `npm ci && npx cap sync ios` in mobile/.
# The app is built against this checkout (localhost) instead of the live site; nobody signs in.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=${1:-$PWD/check-out}; APP=id.cgihomeschool.app
rm -rf "$OUT"; mkdir -p "$OUT"

# a test copy of the settings: localhost over http
CONF=ios/App/App/capacitor.config.json; PLIST=ios/App/App/Info.plist
cp "$CONF" "$OUT/config.bak"; cp "$PLIST" "$OUT/plist.bak"
PIDS=()
trap 'cp "$OUT/config.bak" "$CONF"; cp "$OUT/plist.bak" "$PLIST"; kill "${PIDS[@]}" 2>/dev/null || true' EXIT
node -e 'const fs=require("fs"),f=process.argv[1],c=JSON.parse(fs.readFileSync(f));c.server={url:"http://localhost:8099/login",cleartext:true,errorPath:"offline.html",allowNavigation:["localhost"]};fs.writeFileSync(f,JSON.stringify(c))' "$CONF"
/usr/libexec/PlistBuddy -c "Add :NSAppTransportSecurity dict" -c "Add :NSAppTransportSecurity:NSAllowsLocalNetworking bool true" "$PLIST"

(cd .. && exec npx next start -p 3000) > "$OUT/next.log" 2>&1 & PIDS+=($!)
node check-ios/server.mjs "$OUT" 3000 8099 & PIDS+=($!)
SIM=$(xcrun simctl list devices available -j | node -e 'const d=JSON.parse(require("fs").readFileSync(0)).devices;const all=Object.entries(d).filter(([k])=>/iOS/.test(k)).sort(([a],[b])=>a.localeCompare(b,"en",{numeric:true})).flatMap(([,v])=>v).filter(x=>/^iPhone/.test(x.name));console.log((all.filter(x=>/Pro$/.test(x.name)).pop()??all.pop()).udid)')
xcrun simctl boot "$SIM" & BOOT=$!
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug -sdk iphonesimulator \
  -destination "id=$SIM" -derivedDataPath build CODE_SIGNING_ALLOWED=NO -quiet build
wait $BOOT || true
xcrun simctl bootstatus "$SIM" -b >/dev/null
xcrun simctl list devices booted | grep iPhone
xcrun simctl install "$SIM" build/Build/Products/Debug-iphonesimulator/App.app
for i in $(seq 60); do curl -fsS -o /dev/null http://localhost:8099/login && break; sleep 1; done

FAIL=0
for PHASE in open link file print offline; do
  echo "== $PHASE"
  xcrun simctl terminate "$SIM" $APP 2>/dev/null || true
  curl -fsS "http://localhost:8099/__phase?set=$PHASE" >/dev/null
  xcrun simctl launch "$SIM" $APP >/dev/null
  for i in $(seq 60); do [ "$(curl -fsS "http://localhost:8099/__done?phase=$PHASE")" = yes ] && continue 2; sleep 1; done
  echo "TIMEOUT $PHASE"; FAIL=1
  xcrun simctl io booted screenshot "$OUT/timeout_$PHASE.png" >/dev/null 2>&1 || true
done
exit $FAIL
