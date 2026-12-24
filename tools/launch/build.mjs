/**
 * Visuels de lancement : captures pour l'App Store et Google Play, bannière, publications.
 * Les écrans viennent de l'application elle-même, dans sa version web.
 *
 *   npm run export:web && CHROME=/chemin/vers/chrome npm run launch
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ARABIC_WORDMARK as AR, MARK, WORDMARK } from '../../src/design-system/brand/paths.ts';
import { palette as p } from '../../src/design-system/palette.ts';
import { doorOf } from '../../src/design-system/door/door.ts';
import { layersAt, resolveTile } from '../../src/design-system/tile/glaze.ts';
import { launch, serveDist } from '../../tests/web/navigateur.mjs';

const root = new URL('../../', import.meta.url);
const out = fileURLToPath(new URL('assets/launch/', root));
mkdirSync(out, { recursive: true });

const font = (name) =>
  `@font-face{font-family:"${name}";src:url(data:font/ttf;base64,${readFileSync(new URL(`assets/fonts/${name}.ttf`, root)).toString('base64')})}`;
const FONTS = ['HkeyaKufi-SemiBold', 'ReadexPro-Regular', 'ReadexPro-Medium'].map(font).join('');

const tile = (motif, seed, size) => {
  const { glaze } = resolveTile({ motif, seed });
  const { painted } = layersAt({ motif, seed }, 1);
  return `<svg width="${size}" height="${size}" viewBox="0 0 120 120"><rect width="120" height="120" fill="${glaze[0]}"/>${painted.map(({ role, d }) => `<path d="${d}" fill="${glaze[role]}"/>`).join('')}</svg>`;
};
const door = (seed, size) => {
  const d = doorOf(seed);
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100"><path d="${d.frame.d}" fill="${d.frame.fill}"/><path d="${d.leaf.d}" fill="${d.leaf.fill}"/><path d="${d.seam.d}" stroke="${d.seam.stroke}" stroke-width="1.6"/><path d="${d.studs.d}" fill="${d.studs.fill}"/></svg>`;
};
const mark = (size, bubble = p.deep) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 60 60"><path d="${MARK.bubble}" fill="${bubble}"/><path d="${MARK.door}" fill="${p.terracotta}"/></svg>`;
const word = (height, color) =>
  `<svg height="${height}" viewBox="0 0 ${WORDMARK.width} 100" fill="${color}" fill-rule="evenodd">${WORDMARK.letters.map((l) => `<path transform="translate(${l.x} 0)" d="${l.d}"/>`).join('')}</svg>`;
const arabicWord = (height, color) =>
  `<svg height="${height}" viewBox="0 ${-AR.ascent} ${AR.width} ${AR.ascent + AR.descent}" fill="${color}"><path d="${AR.d}"/></svg>`;

const server = await serveDist();
const browser = await launch();

/** Un écran de l'application, prêt à être photographié en triple densité. */
async function screen(path, { locale = 'fr', appearance = 'light', wall = [], before } = {}) {
  const context = await browser.newContext({
    viewport: { width: 402, height: 874 },
    deviceScaleFactor: 3,
    reducedMotion: 'reduce',
    permissions: ['microphone'],
    locale: 'fr-FR',
  });
  const page = await context.newPage();
  const now = Date.now();
  await page.addInitScript(
    ([preferences, progress]) => {
      localStorage.setItem('hkeya.preferences', preferences);
      localStorage.setItem('hkeya.progress', progress);
    },
    [
      JSON.stringify({ state: { locale, appearance, textScale: 'normal', onboarded: true }, version: 1 }),
      JSON.stringify({
        state: {
          entries: wall.map((id, i) => ({
            storyId: `demo-${id}`,
            positionMs: 0,
            completedAt: new Date(now - i * 9e7).toISOString(),
            updatedAt: new Date(now - i * 9e7).toISOString(),
          })),
        },
        version: 1,
      }),
    ],
  );
  await page.goto(server.url + path);
  await page.waitForTimeout(1200);
  await before?.(page);
  const shot = await page.screenshot();
  await context.close();
  return `data:image/png;base64,${shot.toString('base64')}`;
}

const poster = await browser.newContext({ deviceScaleFactor: 1 });
async function draw(name, width, height, body, css = '') {
  const page = await poster.newPage();
  await page.setViewportSize({ width, height });
  await page.setContent(
    `<!doctype html><meta charset="utf-8"><style>${FONTS}*{margin:0;box-sizing:border-box}body{width:${width}px;height:${height}px;overflow:hidden;position:relative;background:${p.offWhite};color:${p.deep};font-family:"ReadexPro-Regular"}svg{display:block}h1{font:400 1em/1.12 "HkeyaKufi-SemiBold"}.band{display:flex;gap:${Math.round(width / 143)}px;background:${p.sand}}.band svg{flex:none}${css}</style>${body}`,
  );
  await page.evaluate(() => document.fonts.ready);
  mkdirSync(dirname(join(out, name)), { recursive: true });
  await page.screenshot({ path: join(out, name), ...(name.endsWith('.jpg') ? { type: 'jpeg', quality: 92 } : {}) });
  await page.close();
}

/**
 * Captures pour les magasins. Apple exige le format moyen et prend le grand pour ses plus larges iPhone ;
 * Google Play refuse une image plus de deux fois plus haute que large.
 */
const FORMATS = {
  'app-store-moyen': [1206, 2622],
  'app-store-grand': [1290, 2796],
  'google-play': [1080, 1920],
};
const WALL = [
  'elyssa',
  'jasmin',
  'charfia',
  'sissi',
  'harissa',
  'jha',
  'radio78',
  'aziza',
  'houma',
  'lotos',
  'cassette',
  'oasis',
];
/** Ouvre le lecteur et avance dans l'histoire, pour montrer un carreau à moitié peint. */
const press = (page, name) =>
  page.evaluate((name) => {
    const shown = [...document.querySelectorAll('[role=button]')].filter(
      (b) => b.offsetParent && !b.closest('[inert]'),
    );
    shown
      .filter((b) => new RegExp(name).test(b.getAttribute('aria-label')))
      .pop()
      .click();
  }, name);
const listen = async (page) => {
  await press(page, '^(Écouter|استمع)$');
  await page.waitForTimeout(700);
  await press(page, '^(Ouvrir le lecteur|افتح شاشة الاستماع)');
  await page.waitForTimeout(900);
  const slider = page.getByRole('slider').last();
  await slider.focus();
  for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowRight');
  await slider.blur();
  await page.waitForTimeout(1200);
};
const FRAMES = [
  {
    id: '1-accueil',
    path: '/',
    fr: 'Des histoires tunisiennes, à écouter',
    ar: 'حكايات تونسيّة تُسمَع',
    tiles: [
      ['khrafa', 4],
      ['bhar', 0],
      ['dhikra', 0],
    ],
  },
  {
    id: '2-lecteur',
    path: { fr: '/story/demo-elyssa', ar: '/story/demo-charfia' },
    fr: 'Le texte suit la voix',
    ar: 'النصّ يتبع الصوت',
    tiles: [
      ['ousoura', 0],
      ['ghorba', 4],
      ['houma', 0],
    ],
    before: listen,
    wall: [],
  },
  {
    id: '3-mur',
    path: '/wall',
    fr: 'Chaque histoire pose un carreau',
    ar: 'كلّ حكاية تضع زليجة',
    tiles: [
      ['koujina', 4],
      ['dohk', 0],
      ['koura', 0],
    ],
  },
  {
    id: '4-raconter',
    path: '/record',
    fr: 'Raconte la tienne, avec ta voix',
    ar: 'اِحكِ حكايتك بصوتك',
    tiles: [
      ['dhikra', 4],
      ['khrafa', 0],
      ['bhar', 4],
    ],
  },
  {
    id: '5-langues',
    path: '/',
    fr: 'En français, en arabe, en derja',
    ar: 'بالعربيّة والدارجة والفرنسيّة',
    tiles: [
      ['houma', 4],
      ['ousoura', 4],
      ['koujina', 0],
    ],
    other: true,
  },
];
for (const locale of ['fr', 'ar']) {
  for (const f of FRAMES) {
    const shown = f.other ? (locale === 'fr' ? 'tn' : 'fr') : locale;
    const image = await screen(f.path[locale] ?? f.path, {
      locale: shown,
      wall: f.wall ?? WALL,
      before: f.before,
      appearance: f.other ? 'night' : 'light',
    });
    for (const [folder, [width, height]] of Object.entries(FORMATS)) {
      const u = width / 100;
      const phone = height / width > 2 ? 79 : 66;
      await draw(`${folder}/${locale}-${f.id}.jpg`, width, height,
        `<div class="band">${f.tiles.map(([m, s]) => tile(m, s, 32.87 * u)).join('')}</div>
         <h1 dir="${locale === 'ar' ? 'rtl' : 'ltr'}">${f[locale]}</h1>
         <div class="phone"><img src="${image}"></div>`,
        `h1{font-size:${(locale === 'ar' ? 8.6 : 8) * u}px;padding:${5.4 * u}px ${7 * u}px 0;text-align:start;text-wrap:balance}
         .phone{position:absolute;left:${((100 - phone) / 2) * u}px;top:${63 * u}px;width:${phone * u}px;height:${phone * 2.17 * u}px;border-radius:${phone * 0.118 * u}px;border:${1.4 * u}px solid ${p.ink};background:${p.ink};overflow:hidden}
         .phone img{display:block;width:100%;border-radius:${phone * 0.1 * u}px}`); // prettier-ignore
    }
  }
}

/* Bannière Google Play */
await draw('google-play/banniere.jpg', 1024, 500,
  `<div class="left">${word(108, p.deep)}<p>Raconte. On t’écoute.</p></div><div class="wall">${[['khrafa', 4], ['bhar', 0], ['dhikra', 0], ['koujina', 4], ['dohk', 0], ['ousoura', 0]].map(([m, s]) => tile(m, s, 248)).join('')}</div>`,
  `.left{position:absolute;left:56px;top:150px}.left p{font-size:28px;margin-top:26px;color:${p.inkSoft}}.wall{position:absolute;left:590px;top:0;width:760px;display:flex;flex-wrap:wrap;gap:4px;background:${p.sand}}`); // prettier-ignore

/* Publications 1080 × 1350 */
const GRID = [
  ['khrafa', 4],
  ['dhikra', 0],
  ['houma', 0],
  ['koujina', 4],
  ['bhar', 0],
  ['ghorba', 4],
  ['ousoura', 0],
  ['dohk', 0],
  ['koura', 4],
];
await draw('reseaux/1-annonce.png', 1080, 1350,
  `<div class="wall">${GRID.slice(0, 6).map(([m, s]) => tile(m, s, 357)).join('')}</div><div class="names">${word(118, p.deep)}${arabicWord(150, p.terracotta)}</div><p>Des histoires tunisiennes, racontées à voix haute.</p>`,
  `.wall{display:flex;flex-wrap:wrap;gap:4.5px;background:${p.sand}}.names{display:flex;justify-content:space-between;align-items:center;padding:0 72px;position:absolute;left:0;right:0;top:838px;height:220px}p{position:absolute;left:72px;right:72px;top:1130px;font-size:46px;line-height:64px;color:${p.ink};text-wrap:balance}`); // prettier-ignore
await draw('reseaux/2-question.png', 1080, 1350,
  `<div class="door">${door(0, 560)}</div><h1>Quelle odeur te ramène chez ta grand-mère ?</h1><p dir="rtl">آش من ريحة ترجّعك لدار جدّتك؟</p><footer>${mark(76, p.offWhite)}<span>Raconte-la sur HKEYA</span></footer>`,
  `body{background:${p.blue};color:${p.offWhite}}.door{position:absolute;right:-70px;top:-40px}h1{position:absolute;left:72px;right:72px;top:560px;font-size:92px}p{position:absolute;left:72px;right:72px;top:930px;font:400 66px/1.5 "HkeyaKufi-SemiBold";color:${p.sand}}footer{position:absolute;left:72px;bottom:72px;display:flex;align-items:center;gap:24px;font:400 38px/1 "ReadexPro-Medium"}`); // prettier-ignore
await draw('reseaux/3-voix.png', 1080, 1350,
  `<h1>On cherche des voix.</h1><p>Une grand-mère, un pêcheur, un supporter, une cousine drôle. Dix minutes, un téléphone, et l’histoire reste.</p><div class="doors">${[10, 13, 34, 25, 46, 19].map((s) => door(s, 300)).join('')}</div><footer>${mark(76)}<span>HKEYA</span></footer>`,
  `h1{position:absolute;left:72px;top:84px;right:72px;font-size:112px}p{position:absolute;left:72px;right:72px;top:360px;font-size:44px;line-height:64px;color:${p.ink}}.doors{position:absolute;left:60px;top:590px;width:960px;display:flex;flex-wrap:wrap;gap:0 30px}footer{position:absolute;left:72px;bottom:52px;display:flex;align-items:center;gap:20px;font:400 38px/1 "ReadexPro-Medium"}`); // prettier-ignore
await draw('reseaux/4-carreaux.png', 1080, 1350,
  `<div class="wall">${GRID.map(([m, s]) => tile(m, s, 357)).join('')}</div><h1>Une histoire, un carreau.</h1><p>Écoute jusqu’au bout, il se pose sur ton mur.</p>`,
  `.wall{display:flex;flex-wrap:wrap;gap:4.5px;background:${p.sand}}h1{position:absolute;left:72px;top:1122px;font-size:72px}p{position:absolute;left:72px;top:1222px;font-size:40px;color:${p.inkSoft}}`); // prettier-ignore

await browser.close();
server.close();
