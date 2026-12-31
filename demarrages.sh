#!/bin/bash
# Démarre HKEYA à froid, données effacées, encore et encore. Un démarrage qui reste sur le logo est photographié et disséqué.
set -uo pipefail
ID=app.hkeya.mobile; mkdir -p sortie; OUT=$PWD/sortie
adb root > /dev/null; sleep 3; adb wait-for-device
adb shell settings put global hide_error_dialogs 1
adb install -r HKEYA-emulateur.apk > /dev/null
# Couleur au milieu du « H » du logo : bleue tant que l'écran de démarrage est là.
state() { adb exec-out screencap > /tmp/s.raw; python3 - <<'P'
import struct
d=open('/tmp/s.raw','rb').read(); w,h=struct.unpack('<II',d[:8]); o=len(d)-w*h*4
p=lambda x,y: tuple(d[o+(y*w+x)*4:o+(y*w+x)*4+3])
a,b,c=p(w*41//100,h//2),p(w//2,h//10),p(w//2,h*9//10)
print('app' if c[0]>240 and c[2]<240 and b!=c else 'logo' if b==(248,245,239) and c==b else 'autre', a,b,c)
P
}
dissect() { # numéro
  adb exec-out screencap -p > "$OUT/$1.png"; adb logcat -d -v time > "$OUT/$1-logcat.txt"
  pid=$(adb shell pidof $ID); echo "pid $pid" > "$OUT/$1-etat.txt"
  adb shell dumpsys activity activities | grep -E "app.hkeya|mResumed|topResumed|state=" | head -30 >> "$OUT/$1-etat.txt"
  adb shell dumpsys window windows | grep -E "app.hkeya|mDrawState|isOnScreen|Splash|Starting" | head -40 >> "$OUT/$1-etat.txt"
  adb shell top -b -n 1 -H -p "$pid" | head -40 >> "$OUT/$1-etat.txt"
  adb shell debuggerd -b "$pid" > "$OUT/$1-piles.txt" 2>&1
  adb shell "kill -3 $pid"; sleep 4; adb shell 'ls -t /data/anr | head -1 | xargs -I{} cat /data/anr/{}' > "$OUT/$1-java.txt" 2>&1
}
# Cette fois, c'est Maestro qui ouvre l'application, comme dans les parcours.
export PATH="$PATH:$HOME/.maestro/bin" MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_DRIVER_STARTUP_TIMEOUT=300000
curl -fsSL https://get.maestro.mobile.dev | bash > /dev/null
cat > ouvrir.yaml <<'F'
appId: app.hkeya.mobile
---
- launchApp:
    clearState: true
    permissions: { all: deny }
- extendedWaitUntil: { visible: 'Français', timeout: 20000 }
F
for n in $(seq 1 45); do
  adb logcat -c; t0=$(date +%s%N)
  if maestro test --debug-output /tmp/m ouvrir.yaml > /tmp/m.txt 2>&1; then r=ouverte; else r=bloquée; dissect "$n"; tail -25 /tmp/m.txt > "$OUT/$n-maestro.txt"; stuck=$((${stuck:-0}+1)); sleep 20; echo "plus tard : $(state)" >> "$OUT/$n-etat.txt"; fi
  echo "$n : $r en $(( ($(date +%s%N) - t0) / 1000000 )) ms" | tee -a "$OUT/resultat.txt"
  [ "${stuck:-0}" -ge 3 ] && break
done
echo "bloquées : ${stuck:-0}" | tee -a "$OUT/resultat.txt"
