#!/bin/bash
# Même chose sur un émulateur Android déjà démarré.
#   tools/mobile/essai-android.sh HKEYA-emulateur.apk dossier-des-captures
set -euo pipefail
APK=$1
mkdir -p "$2"
OUT=$(cd "$2" && pwd)
ID=app.hkeya.mobile
HERE=$(cd "$(dirname "$0")/../.." && pwd)

echo "$(adb shell getprop ro.product.model), Android $(adb shell getprop ro.build.version.release)" | tee "$OUT/appareil.txt"
adb install -r "$APK"
adb logcat -c
adb shell monkey -p "$ID" -c android.intent.category.LAUNCHER 1 > /dev/null
sleep 25
adb exec-out screencap -p > "$OUT/00-ouverture.png"
if adb shell pidof "$ID" > /dev/null; then
  echo "HKEYA est ouverte" | tee "$OUT/resultat.txt"
else
  echo "HKEYA s'est fermée au démarrage" | tee "$OUT/resultat.txt"
  adb logcat -d -s AndroidRuntime:E ReactNative:E ReactNativeJS:E | tail -80 > "$OUT/journal.txt"
  exit 1
fi

result=0
"$HERE/tools/mobile/parcours.sh" "$OUT" || result=$?
adb logcat -d -s AndroidRuntime:E ReactNativeJS:E | tail -80 > "$OUT/journal.txt"
exit $result
