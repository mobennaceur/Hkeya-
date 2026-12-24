/**
 * Fabrique les images de marque (icônes, écran de démarrage, logos SVG) à partir des tracés de l'application.
 * Besoin d'un Chrome local : CHROME=/chemin/vers/chrome node tools/brand/build.mjs
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ARABIC_WORDMARK as AR, MARK, WORDMARK } from '../../src/design-system/brand/paths.ts';
import { palette as p } from '../../src/design-system/palette.ts';

const out = fileURLToPath(new URL('../../assets/brand/', import.meta.url));
const chrome = process.env.CHROME ?? '/usr/bin/google-chrome';
const temp = mkdtempSync(join(tmpdir(), 'hkeya-'));
mkdirSync(out, { recursive: true });

const mark = (x, y, size, bubble, door) =>
  `<g transform="translate(${x} ${y}) scale(${size / 60})"><path d="${MARK.bubble}" fill="${bubble}"/><path d="${MARK.door}" fill="${door}"/></g>`;
const word = (x, y, height, color) =>
  `<g transform="translate(${x} ${y}) scale(${height / 100})" fill="${color}" fill-rule="evenodd">${WORDMARK.letters.map((l) => `<path transform="translate(${l.x} 0)" d="${l.d}"/>`).join('')}</g>`;
const arabic = (x, baseline, height, color) =>
  `<path transform="translate(${x} ${baseline}) scale(${height / AR.ascent})" d="${AR.d}" fill="${color}"/>`;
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

const full = (bg, size) =>
  svg(
    1024,
    1024,
    `<rect width="1024" height="1024" fill="${bg}"/>${mark((1024 - size) / 2, (1024 - size) / 2 - 6, size, p.offWhite, p.terracotta)}`,
  );
png('icon', 1024, full(p.blue, 640), false);
// Version web installée : iOS arrondit lui-même l'icône, Android recadre celle qui est dite « pleine ».
mkdirSync(join(out, 'web'), { recursive: true });
const small = (markup, size) => markup.replace('width="1024" height="1024"', `width="${size}" height="${size}"`);
for (const size of [180, 192, 512]) png(`web/icone-${size}`, size, small(full(p.blue, 640), size), false);
png('web/icone-512-pleine', 512, small(full(p.blue, 520), 512), false);
// Android recadre l'icône : le symbole tient dans le cercle central de 66 %.
png('adaptive-foreground', 1024, svg(1024, 1024, mark(292, 286, 440, p.offWhite, p.terracotta)));
const cutout = `<path fill-rule="evenodd" d="${MARK.bubble}${MARK.door}" fill="#fff"/>`;
png('adaptive-monochrome', 1024, svg(1024, 1024, `<g transform="translate(292 286) scale(${440 / 60})">${cutout}</g>`));
png('splash', 592, svg(592, 592, mark(16, 16, 560, p.offWhite, p.terracotta)));
png(
  'favicon',
  96,
  svg(96, 96, `<rect width="96" height="96" rx="21" fill="${p.blue}"/>${mark(17, 16, 62, p.offWhite, p.terracotta)}`),
);

// Logos vectoriels à remettre à un imprimeur ou à un partenaire.
const save = (name, content) => writeFileSync(join(out, `${name}.svg`), content);
const ww = (h) => (WORDMARK.width / 100) * h;
const aw = (h) => (AR.width / AR.ascent) * h;
save('logo-principal', svg(620, 132, mark(0, 6, 120, p.blue, p.terracotta) + word(148, 22, 86, p.deep)));
save('logo-principal-clair', svg(620, 132, mark(0, 6, 120, p.offWhite, p.terracotta) + word(148, 22, 86, p.offWhite)));
save(
  'logo-arabe',
  svg(
    Math.round(aw(92) + 150),
    132,
    mark(Math.round(aw(92)) + 26, 6, 120, p.blue, p.terracotta) + arabic(0, 104, 92, p.deep),
  ),
);
save(
  'logo-bilingue',
  svg(
    Math.round(148 + ww(64) + 40 + aw(74)),
    132,
    mark(0, 6, 120, p.blue, p.terracotta) +
      word(148, 34, 64, p.deep) +
      `<path d="M${148 + ww(64) + 20} 30V104" stroke="${p.sand}" stroke-width="2"/>` +
      arabic(148 + ww(64) + 40, 98, 74, p.deep),
  ),
);
save('symbole', svg(60, 60, mark(0, 0, 60, p.blue, p.terracotta)));
save('symbole-monochrome', svg(60, 60, `<path fill-rule="evenodd" d="${MARK.bubble}${MARK.door}" fill="${p.deep}"/>`));
console.log('Images de marque écrites dans assets/brand');
