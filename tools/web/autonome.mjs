/**
 * Rend la version web exportée indépendante de l'adresse où elle est posée : sous-dossier, page intégrée dans une autre,
 * simple hébergement de fichiers. Expo écrit des chemins absolus et suppose que chaque adresse renvoie à index.html ;
 * ici, tout est relatif et la route vit dans l'historique, sans toucher à l'adresse visible.
 *
 *   npm run export:web && npm run export:demo
 */
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, extname, join, relative } from 'node:path';

const FROM = process.argv[2] ?? 'dist';
const TO = process.argv[3] ?? 'dist-demo';
const WIDE = '(min-width: 700px) and (min-height: 560px)';

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
  );

rmSync(TO, { recursive: true, force: true });

/** Adresse absolue d'origine → chemin relatif, sans crochets ni « + » : certains hébergeurs les refusent. */
const places = new Map();
for (const file of walk(FROM)) {
  const url = `/${relative(FROM, file)}`;
  const type = extname(file);
  const [, stem, hash] = /^(.+?)[.-]([0-9a-f]{32})\.\w+$/.exec(basename(file)) ?? [, basename(file, type), ''];
  if (type === '.html' || type === '.json') continue;
  const folder = { '.js': 'js', '.mp3': 'audio', '.ttf': 'fonts', '.ico': '' }[type] ?? 'img';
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

/** Avant tout script : l'adresse de base, un historique qui garde la route pour lui, et un écran de téléphone sur ordinateur. */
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

  // Le corps de la page prend la taille d'un téléphone : l'application doit lire cette taille, pas celle de la fenêtre.
  var real = self.visualViewport;
  var wide = matchMedia('${WIDE}');
  Object.defineProperty(self, 'visualViewport', {
    get: function () {
      if (!wide.matches) return real;
      return {
        width: document.body.clientWidth, height: document.body.clientHeight, scale: 1,
        addEventListener: function (type, f) { addEventListener(type, f); },
        removeEventListener: function (type, f) { removeEventListener(type, f); },
      };
    },
  });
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
<meta name="claude:search" content="HKEYA, application mobile pour écouter et raconter des histoires tunisiennes, version de démonstration">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#173D52">
<link rel="icon" href="favicon.ico">
<style>
html, body { height: 100%; margin: 0; }
body { overflow: hidden; background: #F8F5EF; }
#root { display: flex; height: 100%; flex: 1; }
@media ${WIDE} {
  html { display: grid; place-items: center; overflow: hidden; background: #E8D9C3; }
  /* « transform » fait du corps le repère des éléments fixes : feuilles et messages restent dans le téléphone. */
  body { width: 402px; height: min(874px, 100vh - 56px); border-radius: 40px; transform: translate(0);
    box-shadow: 0 0 0 10px #252525, 0 24px 48px -16px rgb(37 37 37 / .45); }
}
</style>
<script>${BOOT}</script>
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
