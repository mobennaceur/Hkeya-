/**
 * Fabrique les images de marque (icônes, écran de démarrage, logos SVG) à partir des tracés de l'application.
 * Besoin d'un Chrome local : CHROME=/chemin/vers/chrome node tools/brand/build.mjs
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { MARK, MOTIF, WORDMARK } from '../../src/design-system/brand/paths.ts';
import { palette as p } from '../../src/design-system/palette.ts';

const out = fileURLToPath(new URL('../../assets/brand/', import.meta.url));
const chrome = process.env.CHROME ?? '/usr/bin/google-chrome';
const temp = mkdtempSync(join(tmpdir(), 'hkeya-'));
mkdirSync(join(out, 'web'), { recursive: true });

/** Symbole posé dans un carré, au centre exact, sur une hauteur donnée. */
const centred = (box, height, gate, sun) => {
  const width = (MARK.width / MARK.height) * height;
  return `<g transform="translate(${(box - width) / 2} ${(box - height) / 2}) scale(${height / MARK.height})"><path d="${MARK.gate}" fill="${gate}"/><path d="${MARK.sun}" fill="${sun}"/></g>`;
};
const word = (x, y, height, color) =>
  `<g transform="translate(${x} ${y}) scale(${height / WORDMARK.height})" fill-rule="evenodd">${WORDMARK.letters
    .map((l) => `<path transform="translate(${l.x} 0)" d="${l.d}" fill="${color}"/>`)
    .join('')}<path d="${WORDMARK.sun}" fill="${p.terracotta}"/></g>`;
const svg = (w, h, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;

function png(name, size, markup, transparent = true) {
  const html = join(temp, `${name.replace('/', '-')}.html`);
  writeFileSync(
    html,
    `<style>*{margin:0}body{width:${size}px;height:${size}px;overflow:hidden}svg{display:block}</style>${markup}`,
  );
  execFileSync(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
    ...(transparent ? ['--default-background-color=00000000'] : []), `--window-size=${size},${size}`, `--screenshot=${join(out, `${name}.png`)}`, `file://${html}`],
    { stdio: 'ignore' }); // prettier-ignore
}

/** Mur blanc, porte bleue, soleil de terre cuite : trois couleurs qu'on reconnaît de loin. */
const icon = (size, height) =>
  svg(
    size,
    size,
    `<rect width="${size}" height="${size}" fill="${p.offWhite}"/>${centred(size, height, p.blue, p.terracotta)}`,
  );
png('icon', 1024, icon(1024, 620), false);
// Version web installée : iOS arrondit lui-même l'icône, Android recadre celle qui est dite « pleine ».
for (const size of [180, 192, 512]) png(`web/icone-${size}`, size, icon(size, size * 0.605), false);
png('web/icone-512-pleine', 512, icon(512, 250), false);
// Android recadre l'icône : le symbole tient dans le cercle central de 66 %.
png('adaptive-foreground', 1024, svg(1024, 1024, centred(1024, 440, p.blue, p.terracotta)));
png('adaptive-monochrome', 1024, svg(1024, 1024, centred(1024, 440, p.white, p.white)));
png('splash', 592, svg(592, 592, centred(592, 560, p.blue, p.terracotta)));
png(
  'favicon',
  96,
  svg(96, 96, `<rect width="96" height="96" rx="21" fill="${p.offWhite}"/>${centred(96, 66, p.blue, p.terracotta)}`),
);

// Logos vectoriels à remettre à un imprimeur ou à un partenaire.
const save = (name, content) => writeFileSync(join(out, `${name}.svg`), content);
save('logo-principal', svg(WORDMARK.width, WORDMARK.height, word(0, 0, 100, p.deep)));
save('logo-principal-clair', svg(WORDMARK.width, WORDMARK.height, word(0, 0, 100, p.offWhite)));
save('symbole', svg(100, 100, centred(100, 100, p.blue, p.terracotta)));
save('symbole-clair', svg(100, 100, centred(100, 100, p.offWhite, p.terracotta)));
save('symbole-monochrome', svg(100, 100, centred(100, 100, p.deep, p.deep)));
save(
  'motif',
  svg(
    MOTIF.side,
    MOTIF.side,
    `<g fill="none" stroke="${p.deep}" stroke-width="1.6" stroke-linejoin="round"><path d="${MOTIF.star}"/><path d="${MOTIF.heart}"/></g>`,
  ),
);
console.log('Images de marque écrites dans assets/brand');
