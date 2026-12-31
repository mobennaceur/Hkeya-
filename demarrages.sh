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
for n in $(seq 1 70); do
  adb shell am force-stop $ID; adb shell pm clear $ID > /dev/null; adb logcat -c
  t0=$(date +%s%N); adb shell am start -n $ID/.MainActivity > /dev/null 2>&1
  seen=""; cut=0
  for k in $(seq 1 120); do
    seen=$(state); case "$seen" in app*) break;; esac
    ms=$(( ($(date +%s%N) - t0) / 1000000 ))
    if [ $cut = 0 ] && [ $ms -gt 7000 ]; then cut=1; dissect "$n"; stuck=$((${stuck:-0}+1)); fi
    sleep 0.2
  done
  ms=$(( ($(date +%s%N) - t0) / 1000000 )); echo "$n : $seen après $ms ms$([ $cut = 1 ] && echo ', disséqué')" | tee -a "$OUT/resultat.txt"
  [ $cut = 1 ] && adb logcat -d -v time > "$OUT/$n-logcat-fin.txt"
  [ "${stuck:-0}" -ge 4 ] && break
done
echo "lents : ${stuck:-0}" | tee -a "$OUT/resultat.txt"
