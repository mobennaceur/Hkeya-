/**
 * Rend la version web exportée indépendante de l'adresse où elle est posée : sous-dossier, page intégrée dans une autre,
 * simple hébergement de fichiers. Expo écrit des chemins absolus et suppose que chaque adresse renvoie à index.html ;
 * ici, tout est relatif et la route vit dans l'historique, sans toucher à l'adresse visible.
 *
 *   npm run export:web && npm run export:demo
 */
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, extname, join, relative } from 'node:path';

import { PHONE_CSS, PHONE_JS, walk } from './page.mjs';

const FROM = process.argv[2] ?? 'dist';
const TO = process.argv[3] ?? 'dist-demo';

rmSync(TO, { recursive: true, force: true });

/** Adresse absolue d'origine → chemin relatif, sans crochets ni « + » : certains hébergeurs les refusent. */
const places = new Map();
for (const file of walk(FROM)) {
  const url = `/${relative(FROM, file)}`;
  const type = extname(file);
  const [, stem, hash] = /^(.+?)[.-]([0-9a-f]{32})\.\w+$/.exec(basename(file)) ?? [, basename(file, type), ''];
  if (type === '.html' || type === '.json') continue;
  const folder = { '.js': 'js', '.woff2': 'fonts', '.ico': '' }[type] ?? 'img';
  const name = `${stem.replace(/[^\w-]+/g, '') || 'page'}${hash && `-${hash.slice(0, 8)}`}${type}`;
  places.set(url, folder ? `${folder}/${name}` : name);
}

const code = (text) => {
  let out = text.replace(/"(\/(?:_expo|assets)\/[^"]+)"/g, (all, url) => {
    if (!places.has(url)) throw new Error(`Fichier absent de l’export : ${url}`);
    return `(self.__hkeya.base+${JSON.stringify(places.get(url))})`;
  });
  // Lectures de l'adresse par le routeur : elles reçoivent la route, pas l'adresse de la page.
  out = out.replace(/window\.location(?=\??\.href|\??\.pathname|;|,|\))/g, 'self.__hkeya.location()');
  return out;
};

for (const [url, place] of places) {
  const target = join(TO, place);
  mkdirSync(join(target, '..'), { recursive: true });
  if (extname(place) === '.js') writeFileSync(target, code(readFileSync(join(FROM, url), 'utf8')));
  else cpSync(join(FROM, url), target);
}

/** Avant tout script : l'adresse de base, et un historique qui garde la route pour lui. */
const BOOT = `(function () {
  var route = (history.state && history.state.route) || '/';
  self.__hkeya = {
    base: new URL('./', document.baseURI).href,
    location: function () { return new URL(route, location.origin); },
  };
  ['pushState', 'replaceState'].forEach(function (name) {
    var native = history[name].bind(history);
    history[name] = function (state, title, url) {
      if (url != null) { var next = new URL(url, new URL(route, location.origin)); route = next.pathname + next.search + next.hash; }
      return native(Object.assign({}, state, { route: route }), '');
    };
  });
  addEventListener('popstate', function (e) { route = (e.state && e.state.route) || '/'; }, true);

  // Dans un cadre, un lien de téléchargement ne fait rien. L'événement d'agenda passe alors par la page qui héberge l'essai.
  var made = new Map();
  var urlOf = URL.createObjectURL.bind(URL);
  URL.createObjectURL = function (blob) { var url = urlOf(blob); made.set(url, blob); return url; };
  addEventListener('click', function (e) {
    var link = e.target instanceof Element && e.target.closest('a[href^="data:text/calendar"], a[download]');
    if (!link || !self.claude || !self.claude.use) return;
    e.preventDefault();
    var data = made.get(link.href) || decodeURIComponent(link.href.slice(link.href.indexOf(',') + 1));
    self.claude.use('downloads')
      .then(function (files) { return files ? files.save({ filename: link.download || 'sortie-hkeya.ics', data: data }) : Promise.reject({}); })
      .catch(function (reason) { if (reason.code !== 'declined') tell(); });
  }, true);
  function tell() {
    var words = { ar: 'لا يُفتح التقويم في هذه المعاينة.', aeb: 'الأجندة ما تتحلّش في النسخة هاذي.' };
    var note = document.createElement('p');
    note.setAttribute('role', 'status');
    note.textContent = words[document.documentElement.lang.split('-')[0]] || 'L’agenda ne s’ouvre pas dans cet aperçu.';
    note.style.cssText = 'position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:99;margin:0;padding:12px 16px;border-radius:22px;background:#173D52;color:#F8F5EF;font:16px/21px Zain-Bold,sans-serif';
    document.body.append(note);
    setTimeout(function () { note.remove(); }, 5000);
  }

  // Certains cadres interdisent le stockage du navigateur : l'essai se fait alors en mémoire, le temps de la visite.
  try { self.localStorage.getItem(''); } catch (denied) {
    var kept = new Map();
    Object.defineProperty(self, 'localStorage', { value: {
      get length() { return kept.size; },
      key: function (i) { return Array.from(kept.keys())[i] || null; },
      getItem: function (key) { return kept.has(key) ? kept.get(key) : null; },
      setItem: function (key, value) { kept.set(key, String(value)); },
      removeItem: function (key) { kept.delete(key); },
      clear: function () { kept.clear(); },
    } });
  }
})();`;

const page = readFileSync(join(FROM, 'index.html'), 'utf8');
const scripts = [...page.matchAll(/<script src="([^"]+)"/g)].map(([, url]) => places.get(url));

writeFileSync(
  join(TO, 'index.html'),
  `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>HKEYA</title>
<meta name="claude:search" content="HKEYA, application mobile : idées de sorties en Tunisie, journée organisée, carnet des lieux vus. Version de démonstration">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#173D52">
<link rel="icon" href="favicon.ico">
<style>
html, body { height: 100%; margin: 0; }
body { overflow: hidden; background: #F8F5EF; }
#root { display: flex; height: 100%; flex: 1; }
${PHONE_CSS}
</style>
<script>${BOOT}
${PHONE_JS}</script>
${scripts.map((s) => `<script src="${s}" defer></script>`).join('\n')}
</head>
<body><div id="root"></div></body>
</html>
`,
);

// Les « loaders » servent au rendu côté serveur, que cette application n'emploie pas.
const left = walk(TO)
  .filter((f) => f.endsWith('.js'))
  .flatMap((f) => readFileSync(f, 'utf8').match(/["'`]\/(?:_expo\/(?!loaders)|assets\/)[^"'`]{0,40}/g) ?? []);
if (left.length) throw new Error(`Chemins absolus restants : ${left.join(', ')}`);
console.log(`${TO} : ${walk(TO).length} fichiers`);
