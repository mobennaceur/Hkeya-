/**
 * Visuels de lancement : captures pour l'App Store et Google Play, bannière, publications.
 * Les écrans viennent de l'application elle-même, dans sa version web.
 *
 *   npm run export:web && CHROME=/chemin/vers/chrome npm run launch
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { WORDMARK } from '../../src/design-system/brand/paths.ts';
import { palette as p } from '../../src/design-system/palette.ts';
import { device, launch, OUTING, serveDist } from '../../tests/web/navigateur.mjs';

const root = new URL('../../', import.meta.url);
const out = fileURLToPath(new URL('assets/launch/', root));

const data = (path, type) => `data:${type};base64,${readFileSync(new URL(path, root)).toString('base64')}`;
const FONTS = ['Zain-Regular', 'Zain-Bold', 'Zain-Black', 'ArefRuqaa-Bold']
  .map((name) => `@font-face{font-family:"${name}";src:url(${data(`assets/fonts/${name}.ttf`, 'font/ttf')})}`)
  .join('');
const picture = (id) => data(`assets/places/${id}.webp`, 'image/webp');
const word = (height, color) =>
  `<svg height="${height}" viewBox="0 0 ${WORDMARK.width} 100" fill="${color}" fill-rule="evenodd">${WORDMARK.letters.map((l) => `<path transform="translate(${l.x} 0)" d="${l.d}"/>`).join('')}<path d="${WORDMARK.sun}" fill="${p.terracotta}"/></svg>`;

const server = await serveDist();
const browser = await launch();

/** Un écran de l'application, photographié en triple densité. */
async function screen(path, options, before) {
  const phone = await device(browser, server.url, { width: 402, height: 874, density: 3, full: true, tastes: ['sea'], ...options }); // prettier-ignore
  await phone.open(path);
  await phone.page.waitForTimeout(1200);
  await before?.(phone.page);
  const shot = await phone.page.screenshot({ type: 'jpeg', quality: 95 });
  await phone.close();
  return `data:image/jpeg;base64,${shot.toString('base64')}`;
}

const easel = await browser.newContext({ deviceScaleFactor: 1 });
async function draw(name, width, height, body, css = '') {
  const page = await easel.newPage();
  await page.setViewportSize({ width, height });
  await page.setContent(
    `<!doctype html><meta charset="utf-8"><style>${FONTS}*{margin:0;box-sizing:border-box}body{width:${width}px;height:${height}px;overflow:hidden;position:relative;background:${p.offWhite};color:${p.deep};font-family:"Zain-Regular"}svg,img{display:block}h1{font:400 1em/1.04 "Zain-Black"}${css}</style>${body}`,
  );
  await page.evaluate(() => document.fonts.ready);
  // Un titre qui passe sous le téléphone, un nom qui sort du cadre : la fabrication s'arrête plutôt que de livrer l'image.
  const clash = await page.evaluate(() => {
    const box = (selector) => document.querySelector(selector)?.getBoundingClientRect();
    const [title, phone, sign, foot] = [box('h1 span'), box('.phone'), box('b'), box('footer')];
    return (title && phone && title.bottom > phone.top - 20) || (sign && (sign.left < 0 || sign.bottom > foot.top));
  });
  if (clash) throw new Error(`${name} : un texte ne tient pas à sa place`);
  mkdirSync(dirname(join(out, name)), { recursive: true });
  await page.screenshot({ path: join(out, name), type: 'jpeg', quality: 90 });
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
/** Chaque écran a son fond, pris dans la palette ; le titre dit ce qu'on y fait. */
const FRAMES = [
  { id: '1-idees', path: '/', ground: p.sand, ink: p.deep, fr: 'Où on va ce week-end ?', ar: 'إلى أين هذا الأسبوع؟' },
  { id: '2-lieu', path: '/place/zaghouan', ground: p.blue, ink: p.offWhite, fr: 'La route et le bon moment', ar: 'المكان وطريقه وأفضل وقت له' }, // prettier-ignore
  { id: '3-journee', path: `/outing/${OUTING}`, ground: p.deep, ink: p.offWhite, fr: 'Ta journée, heure par heure', ar: 'يومك جاهز، ساعة بساعة' }, // prettier-ignore
  {
    id: '4-carte',
    path: '/map',
    ground: p.offWhite,
    ink: p.deep,
    fr: '31 lieux, 24 gouvernorats',
    ar: '31 مكانًا في 24 ولاية',
  },
  { id: '5-carnet', path: '/notebook', ground: p.terracottaStrong, ink: p.offWhite, fr: 'Ta Tunisie se remplit', ar: 'تمتلئ خريطتك مع كلّ زيارة' }, // prettier-ignore
];
for (const locale of ['fr', 'ar']) {
  for (const { id, path, ground, ink, ...title } of FRAMES) {
    const image = await screen(path, { locale, written: locale });
    for (const [folder, [width, height]] of Object.entries(FORMATS)) {
      const u = width / 100;
      const phone = height / width > 2 ? 80 : 64;
      await draw(`${folder}/${locale}-${id}.jpg`, width, height,
        `<h1 dir="${locale === 'ar' ? 'rtl' : 'ltr'}"><span>${title[locale]}</span></h1><div class="phone"><img src="${image}"></div>`,
        `body{background:${ground};color:${ink}}
         h1{font-size:${11.4 * u}px;padding:${9 * u}px ${9 * u}px 0;text-align:start;text-wrap:balance}
         .phone{position:absolute;left:${((100 - phone) / 2) * u}px;top:${42 * u}px;width:${phone * u}px;border-radius:${phone * 0.125 * u}px;border:${1.3 * u}px solid ${p.ink};background:${p.ink};overflow:hidden}
         .phone img{width:100%;border-radius:${phone * 0.105 * u}px}`); // prettier-ignore
    }
  }
}

/* Bannière Google Play : l'aqueduc de Zaghouan, le nom, la question. */
await draw('google-play/banniere.jpg', 1024, 500,
  `<img src="${picture('zaghouan')}"><div>${word(84, p.deep)}<p>Où on va ?</p></div>`,
  `img{position:absolute;width:1024px;top:-330px}div{position:absolute;right:64px;top:56px}p{font:400 48px/1 "Zain-Bold";margin-top:24px;text-align:right}`); // prettier-ignore

/* Publications 1080 × 1350 : une image, un nom calligraphié, une phrase. */
const POSTS = [
  { name: '1-annonce', id: 'sidi-bou-said', sign: 'سيدي بوسعيد', size: 118, text: 'Où on va ce week-end ? HKEYA propose, tu choisis.', ink: p.deep },
  { name: '2-journee', id: 'el-jem', sign: 'الجم', size: 156, text: 'Départ 9 h, amphithéâtre, déjeuner, retour avant la nuit.', ink: p.offWhite },
  { name: '3-desert', id: 'douz', sign: 'دوز', size: 190, text: 'Douz se prépare : la route, l’heure, ce qu’on emporte.', ink: p.offWhite },
  { name: '4-carnet', id: 'kerkennah', sign: 'قرقنة', size: 190, text: 'Tu connais combien de gouvernorats sur vingt-quatre ?', ink: p.deep },
]; // prettier-ignore
for (const { name, id, sign, size, text, ink } of POSTS)
  await draw(`reseaux/${name}.jpg`, 1080, 1350,
    `<img src="${picture(id)}"><b dir="rtl">${sign}</b><footer><p>${text}</p>${word(58, p.offWhite)}</footer>`,
    `img{width:1080px;height:1350px;object-fit:cover}b{position:absolute;right:64px;top:24px;font:400 ${size}px/1.9 "ArefRuqaa-Bold";color:${ink};white-space:nowrap}
     footer{position:absolute;left:0;right:0;bottom:0;display:flex;align-items:flex-end;justify-content:space-between;gap:48px;padding:52px 64px;background:${p.deep};color:${p.offWhite}}
     p{font:400 50px/1.16 "Zain-Bold";max-width:640px;text-wrap:balance}svg{flex:none}`); // prettier-ignore

await browser.close();
server.close();
