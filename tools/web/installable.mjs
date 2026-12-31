/**
 * Rend la version web exportée installable depuis le navigateur d'un téléphone, sans magasin ni compte : une icône sur
 * l'écran d'accueil, le plein écran, et une ouverture sans réseau.
 *
 *   npm run export:pages        dossier dist-pages, prêt pour https://<compte>.github.io/<dépôt>/
 */
import { createHash } from 'node:crypto';
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { MARK } from '../../src/design-system/brand/paths.ts';
import { palette } from '../../src/design-system/palette.ts';

import { PHONE_CSS, PHONE_JS, walk } from './page.mjs';

const OUT = process.argv[2] ?? 'dist-pages';
const root = (path) => fileURLToPath(new URL(`../../${path}`, import.meta.url));
const { version } = JSON.parse(readFileSync(root('package.json'), 'utf8'));
const write = (name, content) => writeFileSync(join(OUT, name), content);

const page = readFileSync(join(OUT, 'index.html'), 'utf8');
const scripts = [...page.matchAll(/<script src="([^"]+)"/g)].map(([, url]) => url);
const base = scripts[0].slice(0, scripts[0].indexOf('/_expo/'));

for (const icon of ['icone-180', 'icone-192', 'icone-512', 'icone-512-pleine']) {
  cpSync(root(`assets/brand/web/${icon}.png`), join(OUT, `${icon}.png`));
}
const icon = (name, size, purpose = 'any') => ({
  src: `${name}.png`,
  sizes: `${size}x${size}`,
  type: 'image/png',
  purpose,
});
write(
  'manifest.webmanifest',
  JSON.stringify(
    {
      id: './',
      name: 'HKEYA',
      short_name: 'HKEYA',
      description: 'Des idées de sorties partout en Tunisie : choisir un lieu, organiser la journée, partir.',
      lang: 'fr',
      start_url: './',
      scope: './',
      display: 'standalone',
      orientation: 'portrait',
      background_color: palette.offWhite,
      theme_color: palette.offWhite,
      categories: ['travel', 'lifestyle'],
      icons: [icon('icone-192', 192), icon('icone-512', 512), icon('icone-512-pleine', 512, 'maskable')],
    },
    null,
    2,
  ),
);

/** L'écran de démarrage du téléphone, dessiné avant tout script. L'application l'enlève quand elle est prête. */
const SPLASH = `<div id="splash" aria-hidden="true"><svg viewBox="0 0 ${MARK.width} ${MARK.height}" width="91" height="120"><path fill="${palette.blue}" d="${MARK.gate}"/><path fill="${palette.terracotta}" d="${MARK.sun}"/></svg></div>`;

/**
 * Demandés dès la page, en même temps que le code : sinon le téléphone ne les découvre qu'une fois ce code lu, et chaque découverte
 * coûte un aller et retour. Les polices, le cadre de l'application et l'accueil.
 */
const early = walk(OUT)
  .map((file) => `${base}/${relative(OUT, file)}`)
  .filter((file) => /\.woff2$|\/(_layout|index)-[0-9a-f]+\.js$/.test(file))
  .map((file) =>
    file.endsWith('.js')
      ? `<link rel="preload" href="${file}" as="script">`
      : `<link rel="preload" href="${file}" as="font" type="font/woff2" crossorigin>`,
  );

const html = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>HKEYA</title>
<meta name="description" content="HKEYA : des idées de sorties partout en Tunisie. Choisis un lieu, organise la journée, pars. En français, en arabe et en derja.">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="version" content="__VERSION__">
<meta name="theme-color" content="${palette.offWhite}">
<link rel="manifest" href="${base}/manifest.webmanifest">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="HKEYA">
<link rel="apple-touch-icon" href="${base}/icone-180.png">
<link rel="icon" href="${base}/icone-192.png">
${early.join('\n')}
<style>
html, body { height: 100%; margin: 0; }
body { overflow: hidden; overscroll-behavior: none; background: ${palette.offWhite}; -webkit-tap-highlight-color: transparent; }
#root { display: flex; height: 100%; flex: 1; }
#splash { position: fixed; inset: 0; z-index: 9; display: grid; place-items: center; background: ${palette.offWhite}; border-radius: inherit; transition: opacity 200ms;
  /* Un appui donné pendant qu'il s'efface va à l'écran qui apparaît dessous. */
  pointer-events: none; }
${PHONE_CSS}
</style>
<script>
self.hkeyaInstallable = true;
/* Chrome propose l'installation une seule fois, souvent avant que l'application soit prête : on garde sa proposition. */
addEventListener('beforeinstallprompt', function (event) { event.preventDefault(); self.hkeyaPrompt = event; dispatchEvent(new Event('hkeya-prompt')); });
if ('serviceWorker' in navigator) addEventListener('load', function () { navigator.serviceWorker.register('${base}/sw.js').catch(function () {}); });
${PHONE_JS}
</script>
${scripts.map((src) => `<script src="${src}" defer></script>`).join('\n')}
</head>
<body><div id="root"></div>${SPLASH}</body>
</html>
`;
// Sans ce fichier, GitHub Pages ignorerait les dossiers qui commencent par un tiret bas.
write('.nojekyll', '');

const skipped = ['index.html', '404.html', '.nojekyll', 'metadata.json', 'sw.js'];
const files = walk(OUT)
  .map((file) => relative(OUT, file))
  .filter((file) => !skipped.includes(file))
  .sort();
const hash = createHash('sha256').update(html);
for (const file of files) hash.update(file).update(readFileSync(join(OUT, file)));
const name = `hkeya-${version}-${hash.digest('hex').slice(0, 12)}`;
write('index.html', html.replace('__VERSION__', name));
// GitHub Pages rend cette page-ci pour une adresse qu'il ne connaît pas, /place/… par exemple : c'est la même application.
write('404.html', html.replace('__VERSION__', name));
// Écrites comme le navigateur les demandera : sinon « [id] » et « %5Bid%5D » passeraient pour deux fichiers différents.
const list = ['./', ...files.map((file) => `.${new URL(file, 'https://hkeya.app/').pathname}`)];
// Les vignettes viennent avec l'application ; les grandes images, dix fois plus lourdes, suivent une à une.
const isLarge = (file) => /\/places\/[^/]+\.webp$/.test(file);
const [images, shell] = [list.filter(isLarge), list.filter((file) => !isLarge(file))];
write(
  'sw.js',
  readFileSync(root('tools/web/sw.js'), 'utf8')
    .replace('__VERSION__', name)
    .replace('__SHELL__', JSON.stringify(shell))
    .replace('__IMAGES__', JSON.stringify(images)),
);
console.log(
  `${OUT} : ${name}, ${shell.length} fichiers et ${images.length} grandes images gardés sur le téléphone, adresse ${base || '/'}`,
);
