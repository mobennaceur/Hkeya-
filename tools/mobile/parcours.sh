#!/bin/bash
# Joue les parcours de tests/mobile avec Maestro et range leurs captures.
#   tools/mobile/parcours.sh dossier-des-captures [identifiant de l'appareil]
set -uo pipefail
OUT=$1
HERE=$(cd "$(dirname "$0")/../.." && pwd)
export PATH="$PATH:$HOME/.maestro/bin" MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_DRIVER_STARTUP_TIMEOUT=300000
command -v maestro > /dev/null || curl -fsSL https://get.maestro.mobile.dev | bash > /dev/null
failed=0
cd "$OUT"
for flow in decouvrir organiser; do
  # Un second essai, pas davantage. Maestro rouvre l'application aussitôt ses données effacées, et Android tue parfois le nouveau
  # processus en finissant de fermer l'ancien : l'écran reste sur le logo, sans application derrière. Vu 3 fois sur 39.
  for try in 1 2; do
    maestro ${2:+--device "$2"} test --debug-output "$OUT/$flow" --flatten-debug-output "$HERE/tests/mobile/$flow.yaml" 2>&1 | tee "$flow.txt" | tail -60
    [ "${PIPESTATUS[0]}" = 0 ] && { echo "$flow : réussi à l'essai $try" | tee -a resultat.txt; break; }
    [ "$try" = 2 ] && { echo "$flow : échec" | tee -a resultat.txt; failed=1; }
  done
  # Selon sa version, Maestro range ses captures dans un sous-dossier.
  find "$flow" -name '*.png' -exec mv -f {} . \; 2> /dev/null || true
done
exit $failed
