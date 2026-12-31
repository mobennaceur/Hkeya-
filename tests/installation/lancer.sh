#!/bin/bash
# Installe HKEYA depuis Safari sur un iPhone simulé en suivant les étapes que la page affiche, puis s'en sert depuis son icône,
# serveur arrêté compris. Relit enfin les étapes sur un téléphone réglé dans d'autres langues. Demande un Mac avec Xcode.
#   npm run export:pages && tests/installation/lancer.sh construit/installation fr ar
# La page vient en https, comme sur GitHub Pages : l'iPhone simulé reçoit un certificat fait pour l'essai.
set -eo pipefail
mkdir -p "$1/captures"
OUT=$(cd "$1" && pwd)
shift
HERE=$(cd "$(dirname "$0")/../.." && pwd)
ADDRESS=https://localhost:4680/Hkeya-/
result=0

PHONE=$(xcrun simctl list devices available -j | node -pe '
  const found = Object.entries(JSON.parse(require("fs").readFileSync(0)).devices)
    .filter(([os]) => /iOS/.test(os)).sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true }))
    .flatMap(([, list]) => list).filter((d) => /^iPhone/.test(d.name));
  (found.findLast((d) => /Pro$/.test(d.name)) ?? found.at(-1)).udid')
xcrun simctl boot "$PHONE" 2> /dev/null || true
xcrun simctl bootstatus "$PHONE" -b | tail -1

mkdir -p "$OUT/tls"
(
  cd "$OUT/tls"
  printf '[req]\ndistinguished_name=nom\nx509_extensions=v3\nprompt=no\n[nom]\nCN=HKEYA essai\n[v3]\nbasicConstraints=critical,CA:TRUE\nkeyUsage=critical,keyCertSign\nsubjectKeyIdentifier=hash\n' > racine.cnf
  printf 'basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName=DNS:localhost\n' > page.cnf
  openssl req -x509 -newkey rsa:2048 -nodes -sha256 -days 90 -config racine.cnf -keyout racine-cle.pem -out racine.pem
  openssl req -newkey rsa:2048 -nodes -sha256 -subj /CN=localhost -keyout cle.pem -out demande.pem
  openssl x509 -req -in demande.pem -CA racine.pem -CAkey racine-cle.pem -CAcreateserial -sha256 -days 90 -extfile page.cnf -out certificat.pem
) > "$OUT/tls.log" 2>&1
xcrun simctl keychain "$PHONE" add-root-cert "$OUT/tls/racine.pem"

serve() {
  node "$HERE/tests/web/servir.mjs" 4680 "$OUT/tls/cle.pem" "$OUT/tls/certificat.pem" >> "$OUT/captures/serveur.txt" 2>&1 &
  SERVER=$!
  for _ in $(seq 40); do
    if curl -fsSk "$ADDRESS" > /dev/null 2>&1; then return; fi
    sleep 0.5
  done
  cat "$OUT/captures/serveur.txt"
  exit 1
}

# play <langue> <essai>
play() {
  local code name
  # Une machine chargée ne lance pas toujours l'essai du premier coup, ou perd le fil pendant qu'elle dessine l'écran.
  for try in 1 2; do
    name="$1-$2-$try"
    code=0
    TEST_RUNNER_PAGE=$ADDRESS TEST_RUNNER_PHONE_LANGUAGE=$1 xcodebuild test \
      -project "$HERE/tests/installation/Installation.xcodeproj" -scheme Installation -destination "id=$PHONE" \
      -derivedDataPath "$OUT/xcode" -resultBundlePath "$OUT/$name.xcresult" \
      -only-testing:"InstallationTests/Installation/$2" CODE_SIGN_IDENTITY=- > "$OUT/$name.log" 2>&1 || code=$?
    if grep -q "Test Case.*passed" "$OUT/$name.log"; then break; fi
    if grep -q "Test Case.*failed" "$OUT/$name.log" && ! grep -qE "main thread busy|Timed out while|kAXErrorIPCTimeout" "$OUT/$name.log"; then break; fi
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
echo "serveur arrêté" >> "$OUT/captures/serveur.txt"
play en testSansReseau
# Ce que Safari dit de la réserve : installée, inscrite, relue.
xcrun simctl spawn "$PHONE" log show --last 25m --info --style compact --predicate 'subsystem == "com.apple.WebKit" AND category IN {"ServiceWorker", "Storage"}' 2> /dev/null |
  grep -E "didFinishInstall|didFinishActivation|[rR]egistrations|DidNotHandle|failed|Failure" | cut -c1-260 | tail -400 > "$OUT/captures/webkit.txt" || true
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
