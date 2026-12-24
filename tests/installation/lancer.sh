#!/bin/bash
# Installe HKEYA depuis Safari sur un iPhone simulé en suivant les étapes que la page affiche, puis s'en sert depuis son icône,
# serveur arrêté compris. Relit enfin les étapes sur un téléphone réglé dans d'autres langues. Demande un Mac avec Xcode.
#   npm run export:pages && tests/installation/lancer.sh construit/installation fr ar
set -eo pipefail
mkdir -p "$1/captures"
OUT=$(cd "$1" && pwd)
shift
HERE=$(cd "$(dirname "$0")/../.." && pwd)
ADDRESS=${PAGE:-http://localhost:4680/Hkeya-/}
result=0

PHONE=$(xcrun simctl list devices available -j | node -pe '
  const found = Object.entries(JSON.parse(require("fs").readFileSync(0)).devices)
    .filter(([os]) => /iOS/.test(os)).sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true }))
    .flatMap(([, list]) => list).filter((d) => /^iPhone/.test(d.name));
  (found.findLast((d) => /Pro$/.test(d.name)) ?? found.at(-1)).udid')
xcrun simctl boot "$PHONE" 2> /dev/null || true
xcrun simctl bootstatus "$PHONE" -b | tail -1

serve() {
  node "$HERE/tests/web/servir.mjs" 4680 > "$OUT/serveur.txt" 2>&1 &
  SERVER=$!
  for _ in $(seq 40); do
    if curl -fsS http://localhost:4680/Hkeya-/ > /dev/null 2>&1; then return; fi
    sleep 0.5
  done
  cat "$OUT/serveur.txt"
  exit 1
}

# play <langue> <essai>
play() {
  local code name
  # Une machine chargée ne lance pas toujours l'essai du premier coup.
  for try in 1 2; do
    name="$1-$2-$try"
    code=0
    TEST_RUNNER_PAGE=$ADDRESS TEST_RUNNER_PHONE_LANGUAGE=$1 xcodebuild test \
      -project "$HERE/tests/installation/Installation.xcodeproj" -scheme Installation -destination "id=$PHONE" \
      -derivedDataPath "$OUT/xcode" -resultBundlePath "$OUT/$name.xcresult" \
      -only-testing:"InstallationTests/Installation/$2" CODE_SIGN_IDENTITY=- > "$OUT/$name.log" 2>&1 || code=$?
    if grep -qE "Test Case.*(passed|failed)" "$OUT/$name.log"; then break; fi
    grep -iE "error|timed out" "$OUT/$name.log" | tail -4 | cut -c1-300 || true
  done
  [ "$code" = 0 ] || result=$code
  grep -E "error: |^HKEYA|Test Case.*(passed|failed)" "$OUT/$name.log" | sed -E 's#^/[^ ]*/##' | tee -a "$OUT/captures/resultat.txt" || true
  xcrun xcresulttool export attachments --path "$OUT/$name.xcresult" --output-path "$OUT/photos-$name" > /dev/null || true
  node -e '
    const fs = require("fs"), path = require("path"), [, from, to, name] = process.argv;
    const list = path.join(from, "manifest.json");
    if (!fs.existsSync(list)) process.exit();
    for (const test of JSON.parse(fs.readFileSync(list))) for (const photo of test.attachments ?? []) {
      const clean = (photo.suggestedHumanReadableName ?? "").replace(/_\d+_[0-9A-F-]{36}(?=\.)/, "");
      const file = path.join(from, photo.exportedFileName);
      if (/^\d\d-.*\.png$/.test(clean) && fs.existsSync(file)) fs.copyFileSync(file, path.join(to, `${name}-${clean}`));
    }' "$OUT/photos-$name" "$OUT/captures" "$1-$2"
}

serve
play en testInstaller
kill "$SERVER"
play en testSansReseau
serve
for language in "$@"; do
  xcrun simctl spawn "$PHONE" defaults write -g AppleLanguages -array "$language"
  xcrun simctl spawn "$PHONE" defaults write -g AppleLocale -string "$([ "$language" = ar ] && echo ar_TN || echo "${language}_FR")"
  xcrun simctl shutdown "$PHONE"
  xcrun simctl boot "$PHONE"
  xcrun simctl bootstatus "$PHONE" -b | tail -1
  play "$language" testMots
done
kill "$SERVER" || true
exit $result
