#!/bin/bash
# Installe l'application compilée sur un iPhone simulé, vérifie qu'elle s'ouvre, puis joue les parcours de tests/mobile.
#   tools/mobile/essai-ios.sh HKEYA.app dossier-des-captures
set -euo pipefail
APP=$1
mkdir -p "$2"
OUT=$(cd "$2" && pwd)
ID=app.hkeya.mobile
HERE=$(cd "$(dirname "$0")/../.." && pwd)

PHONE=$(xcrun simctl list devices available -j | node -pe '
  const found = Object.entries(JSON.parse(require("fs").readFileSync(0)).devices)
    .filter(([os]) => /iOS/.test(os)).sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true }))
    .flatMap(([, list]) => list).filter((d) => /^iPhone/.test(d.name));
  (found.findLast((d) => /Pro$/.test(d.name)) ?? found.at(-1)).udid')
xcrun simctl boot "$PHONE" || true
xcrun simctl bootstatus "$PHONE" | tail -1
xcrun simctl list devices | grep -B99 "$PHONE" | grep -E "^--|$PHONE" | tail -2 | tee "$OUT/appareil.txt"
xcrun simctl status_bar "$PHONE" override --time 9:41 --batteryState charged --batteryLevel 100 --wifiBars 3 || true
xcrun simctl install "$PHONE" "$APP"

xcrun simctl launch "$PHONE" "$ID"
sleep 15
xcrun simctl io "$PHONE" screenshot "$OUT/00-ouverture.png" > /dev/null
# Toujours en vie : un plantage au démarrage laisserait l'écran d'accueil du téléphone.
running=$(xcrun simctl spawn "$PHONE" launchctl list)
if [[ $running == *"$ID"* ]]; then
  echo "HKEYA est ouverte" | tee "$OUT/resultat.txt"
else
  echo "HKEYA s'est fermée au démarrage" | tee "$OUT/resultat.txt"
  xcrun simctl spawn "$PHONE" log show --last 2m --predicate 'process == "HKEYA"' --style compact | tail -80 > "$OUT/journal.txt" || true
  exit 1
fi

"$HERE/tools/mobile/parcours.sh" "$OUT" "$PHONE"
