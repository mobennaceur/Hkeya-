#!/bin/bash
# Installe l'application compilée sur un iPhone simulé, ouvre plusieurs écrans et les photographie.
#   tools/ios/essai.sh HKEYA.app dossier-des-captures
set -euo pipefail
APP=$1
OUT=$2
ID=app.hkeya.mobile
mkdir -p "$OUT"

PHONE=$(xcrun simctl list devices available -j | node -pe '
  const found = Object.entries(JSON.parse(require("fs").readFileSync(0)).devices)
    .filter(([os]) => /iOS/.test(os)).sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true }))
    .flatMap(([, list]) => list).filter((d) => /^iPhone/.test(d.name));
  (found.findLast((d) => /Pro$/.test(d.name)) ?? found.at(-1)).udid')
xcrun simctl boot "$PHONE" || true
xcrun simctl bootstatus "$PHONE"
xcrun simctl list devices | grep "$PHONE" | tee "$OUT/appareil.txt"
xcrun simctl status_bar "$PHONE" override --time 9:41 --batteryState charged --batteryLevel 100 --wifiBars 3 || true
xcrun simctl install "$PHONE" "$APP"
xcrun simctl privacy "$PHONE" grant microphone "$ID" || true

shot() { sleep "$2"; xcrun simctl io "$PHONE" screenshot "$OUT/$1.png" >/dev/null; echo "$1"; }

xcrun simctl launch "$PHONE" "$ID" | tee "$OUT/lancement.txt"
shot 01-ouverture 12

# Toujours en vie : un plantage au démarrage laisserait l'écran d'accueil du téléphone.
sleep 3
xcrun simctl spawn "$PHONE" launchctl list | grep -q "$ID" && echo "HKEYA est ouverte" | tee -a "$OUT/lancement.txt" || { echo "HKEYA s'est fermée" | tee -a "$OUT/lancement.txt"; exit 1; }
