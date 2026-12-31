/** Chaque écran, dans chaque langue : rien ne déborde, rien ne se coupe, et axe-core n'y trouve aucun défaut d'accessibilité sérieux. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { after, before, describe, it } from 'node:test';

import { device, launch, OUTING, serveDist } from './navigateur.mjs';

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

/** Un appareil neuf : les écrans vides, les comptes, les adresses mortes. */
const FRESH = [
  '/onboarding',
  '/outings',
  '/notebook',
  '/notifications',
  '/outing/new',
  '/outing/inconnue',
  '/place/atlantide',
  '/auth/sign-in',
  '/auth/sign-up',
  '/auth/forgot',
  '/auth/new-password',
  '/auth/callback?error=access_denied',
  '/nulle/part',
];
/** Un appareil qui a déjà servi. */
const USED = [
  '/',
  '/map',
  '/outings',
  '/notebook',
  '/notifications',
  '/settings',
  '/suggest',
  '/place/sidi-bou-said',
  '/place/gafsa',
  '/place/ksar-ouled-soltane',
  '/outing/new?place=djerba',
  '/outing/new?idea=1',
  `/outing/${OUTING}`,
];
const MEMBER = ['/notebook', '/settings', '/settings/profile'];

/** Éléments visibles qui dépassent de l'écran sans être dans une zone qui défile de côté. */
const overflowing = () => {
  const width = document.documentElement.clientWidth;
  const scrolls = (el) => {
    for (let p = el.parentElement; p; p = p.parentElement) {
      const { overflowX } = getComputedStyle(p);
      if (overflowX === 'auto' || overflowX === 'scroll' || overflowX === 'hidden') return true;
    }
    return false;
  };
  const found = [...document.querySelectorAll('#root *')].filter((el) => {
    const { left, right, width: w, height: h } = el.getBoundingClientRect();
    return w > 0 && h > 0 && (left < -1 || right > width + 1) && !scrolls(el);
  });
  return [
    ...(document.documentElement.scrollWidth > width ? ['la page défile de côté'] : []),
    ...found.map((el) => `${el.tagName} « ${(el.textContent ?? '').slice(0, 40)} »`),
  ];
};

/** Textes coupés par « … » : à la taille normale, tout ce qui est écrit se lit en entier. */
const cut = () =>
  [...document.querySelectorAll('#root *')]
    .filter((el) => {
      if (el.children.length || !el.textContent || !el.offsetParent || el.closest('[aria-hidden=true]')) return false;
      const { webkitLineClamp, textOverflow, lineHeight } = getComputedStyle(el);
      // Les lettres de Zain dépassent un peu de leur ligne : on compte des lignes, pas des points.
      return (
        (webkitLineClamp !== 'none' &&
          Math.round((el.scrollHeight - 4) / parseFloat(lineHeight)) > Number(webkitLineClamp)) ||
        (textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1)
      );
    })
    .map((el) => `texte coupé « ${el.textContent.slice(0, 60)} »`);

/** Un texte limité en lignes cache ce qui sort de son cadre : un accent en haut, les points d'un « ي » en bas. */
const trimmed = () => {
  const pen = document.createElement('canvas').getContext('2d');
  return [...document.querySelectorAll('#root *')]
    .filter((el) => {
      if (el.children.length || !el.textContent.trim() || !el.offsetParent) return false;
      const { font, lineHeight, overflowY, paddingTop, paddingBottom } = getComputedStyle(el);
      if (overflowY === 'visible') return false;
      pen.font = font;
      const ink = pen.measureText(el.textContent);
      const line = parseFloat(lineHeight);
      const baseline = (line + ink.fontBoundingBoxAscent - ink.fontBoundingBoxDescent) / 2;
      return (
        ink.actualBoundingBoxAscent - baseline > parseFloat(paddingTop) + 0.5 ||
        baseline + ink.actualBoundingBoxDescent - line > parseFloat(paddingBottom) + 0.5
      );
    })
    .map((el) => `lettres rognées « ${el.textContent.slice(0, 60)} »`);
};

/** Une feuille descend jusqu'au bord de l'écran : une bande vide couperait sa liste en l'air. */
const hanging = () => {
  const sheet = [...document.querySelectorAll('[role=dialog]')].at(-1);
  if (!sheet) return [];
  const lists = [...sheet.querySelectorAll('*')].filter(
    (el) => el.tagName !== 'TEXTAREA' && el.clientHeight > 60 && /auto|scroll/.test(getComputedStyle(el).overflowY),
  );
  if (!lists.length) return [];
  const floor = sheet.getBoundingClientRect().bottom;
  const gap = Math.round(floor - Math.max(...lists.map((el) => el.getBoundingClientRect().bottom)));
  return Math.abs(gap) > 1 ? [`${gap} points vides sous la liste`] : [];
};

let server, browser;
before(async () => {
  server = await serveDist();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  server?.close();
});

async function inspect(phone, path, options) {
  await phone.open(path);
  await phone.page.waitForTimeout(350);
  return look(phone, path, options);
}

/** Examine l'écran affiché, tel quel. */
async function look({ page }, path, { audit = true, whole = true } = {}) {
  const seen = [
    ...(await page.evaluate(overflowing)),
    ...(await page.evaluate(hanging)),
    ...(await page.evaluate(trimmed)),
    ...(whole ? await page.evaluate(cut) : []),
  ];
  const problems = seen.map((p) => `${path} : ${p}`);
  if (audit) {
    await page.evaluate(axe);
    const { violations } = await page.evaluate(() =>
      window.axe.run(document, {
        runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
        resultTypes: ['violations'],
        // Règle expérimentale d'axe, désactivée d'origine : elle compare mot à mot le texte visible d'une ligne entière
        // (« El Jem 2 h 30 de route ») à son annonce (« El Jem, L'amphithéâtre géant…, 2 h 30 de route »).
        rules: { 'label-content-name-mismatch': { enabled: false } },
      }),
    );
    for (const { nodes, ...rest } of violations.filter((x) => x.impact === 'serious' || x.impact === 'critical')) {
      // Quand deux feuilles se superposent, React Native Web retire le rôle de celle du dessous et lui laisse « aria-modal ».
      const v = { ...rest, nodes: nodes.filter(({ html }) => !/^<div aria-modal="true" class/.test(html)) };
      if (!v.nodes.length) continue;
      problems.push(
        `${path} : ${v.id} (${v.nodes.length}) ${v.nodes[0].html.slice(0, 160)} ${v.nodes[0].any[0]?.message ?? ''}`,
      );
    }
  }
  return problems;
}

async function signUp({ page, open }) {
  await open('/auth/sign-up');
  const fields = page.locator('input');
  await fields.nth(0).fill('Leila Ben Ammar');
  await fields.nth(1).fill('leila@exemple.tn');
  await fields.nth(2).fill('couscous1');
  await fields.nth(2).press('Enter');
  await page.waitForURL((u) => !u.pathname.startsWith('/auth'));
}

const cases = [
  { locale: 'fr', appearance: 'light', audit: true },
  { locale: 'ar', appearance: 'light', audit: true },
  { locale: 'tn', appearance: 'night', audit: true },
  { locale: 'fr', width: 360, height: 740 },
  { locale: 'fr', appearance: 'night', textScale: 'larger', width: 320, height: 568 },
  { locale: 'ar', textScale: 'larger', width: 320, height: 568 },
  { locale: 'tn', textScale: 'larger', width: 320, height: 568 },
  { locale: 'fr', width: 820, height: 1180 },
  { locale: 'ar', appearance: 'night', width: 820, height: 1180 },
];

describe('tous les écrans', () => {
  for (const { audit = false, ...options } of cases) {
    const name = `${options.locale}, ${options.appearance ?? 'light'}, ${options.width ?? 390} points${options.textScale ? ', texte très grand' : ''}${audit ? ', avec audit axe' : ''}`;
    it(name, async () => {
      const check = { audit, whole: !options.textScale };
      const problems = [];
      const errors = [];
      const fresh = await device(browser, server.url, options);
      for (const path of FRESH) problems.push(...(await inspect(fresh, path, check)));
      const phone = await device(browser, server.url, { ...options, full: true });
      for (const path of USED) problems.push(...(await inspect(phone, path, check)));
      await signUp(phone);
      for (const path of MEMBER) problems.push(...(await inspect(phone, path, check)));
      errors.push(...fresh.errors, ...phone.errors);
      assert.deepEqual([...new Set(problems)], []);
      assert.deepEqual([...new Set(errors)], []);
      await fresh.close();
      await phone.close();
    });
  }
});

const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true }); // prettier-ignore
const dialog = (page, name) => page.getByRole('dialog', { name }).last();

/** Ces écrans n'ont pas d'adresse à ouvrir : il faut y arriver comme une personne. */
describe('feuilles et étapes, avec audit axe', () => {
  for (const [width, height, textScale] of [
    [390, 844, 'normal'],
    [320, 568, 'larger'],
  ]) {
    const check = { whole: textScale === 'normal' };
    it(`présentation, ${width} points, texte ${textScale}`, async () => {
      const phone = await device(browser, server.url, { onboarded: false, width, height, textScale });
      const { page, open } = phone;
      await open('/onboarding');
      const problems = await look(phone, 'ouverture', check);
      await button(page, 'Trouver une sortie').click();
      await page.getByRole('heading', { name: 'Tu pars d’où ?' }).waitFor();
      problems.push(...(await look(phone, 'point de départ', check)));
      await button(page, 'Continuer').click();
      await page.getByRole('heading', { name: 'Qu’est-ce qui te fait sortir ?' }).waitFor();
      problems.push(...(await look(phone, 'envies', check)));
      assert.deepEqual(problems, []);
      await phone.close();
    });

    it(`toutes les feuilles, ${width} points, texte ${textScale}`, async () => {
      const phone = await device(browser, server.url, { full: true, width, height, textScale });
      const { page, open } = phone;
      const problems = [];
      const see = async (name, title) => {
        await dialog(page, title).waitFor();
        await page.waitForTimeout(100);
        problems.push(...(await look(phone, name, check)));
      };
      const shut = async () => {
        await page.keyboard.press('Escape');
        await page.waitForTimeout(150);
      };

      await open('/map');
      await button(page, 'Liste').click();
      await page.getByText('31 lieux').waitFor();
      problems.push(...(await look(phone, 'liste', check)));
      await button(page, 'Filtres').click();
      await see('filtres', 'Filtres');
      await button(page, 'Toute la Tunisie').click();
      await see('gouvernorats', 'Gouvernorat');
      await shut();

      await open('/place/el-jem');
      await button(page, 'Y aller').click();
      await see('y aller', 'Ouvrir l’itinéraire dans');
      await shut();
      await button(page, /^J’y suis allé/).click();
      await see('visite', 'Tu y es allé quand ?');
      await shut();

      await open(`/outing/${OUTING}`);
      await button(page, /^Modifier.*Zaghouan/).click();
      await see('étape', 'Zaghouan');
      await shut();
      await button(page, 'Ajouter un lieu').click();
      await see('ajouter un lieu', 'Quel lieu ajouter ?');
      await shut();
      await button(page, 'Ajouter une pause').click();
      await see('ajouter une pause', 'Ajouter une pause');
      await shut();
      await button(page, /Changer$/).click();
      await see('jour et départ', 'Jour et départ');
      await button(page, 'Un autre jour').click();
      await see('calendrier du mois', 'Quel jour ?');
      await shut();
      await button(page, /^Départ/)
        .last()
        .click();
      await see('départ', 'Tu pars d’où ?');
      await shut();
      await shut();
      await button(page, 'Mettre au calendrier').click();
      await see('calendriers', 'Dans quel calendrier ?');
      await shut();
      await button(page, 'Supprimer la sortie').click();
      await see('supprimer', 'Supprimer cette sortie ?');
      await shut();

      await open('/settings');
      for (const [row, title] of [
        [/^Point de départ/, 'Tu pars d’où ?'],
        [/^Mes envies/, 'Mes envies'],
        [/^Langue de l’application/, 'Langue de l’application'],
        [/^Apparence/, 'Apparence'],
        [/^Taille du texte/, 'Taille du texte'],
        [/^Tout effacer sur cet appareil/, 'Tout effacer ?'],
      ]) {
        await button(page, row).click();
        await see(title, title);
        await shut();
      }
      await open('/suggest');
      await button(page, 'Envoyer ma proposition').click();
      await page.getByText('À remplir').first().waitFor();
      problems.push(...(await look(phone, 'proposition, champs en erreur', check)));
      assert.deepEqual([...new Set(problems)], []);
      assert.deepEqual([...new Set(phone.errors)], []);
      await phone.close();
    });
  }
});

it('en arabe, la page est vraiment retournée, et la Tunisie garde l’est à droite', async () => {
  const phone = await device(browser, server.url, { locale: 'ar', full: true });
  const { page, open } = phone;
  const middle = async (locator) => {
    await locator.waitFor();
    const box = await locator.boundingBox();
    return box.x + box.width / 2;
  };
  await open('/place/djerba');
  assert.ok((await middle(button(page, 'رجوع'))) > 300, 'le retour est à droite');
  assert.ok((await middle(button(page, 'مشاركة'))) < 150, 'le partage est à gauche');
  await open('/map');
  const [gafsa, kerkennah] = [button(page, /قفصة.*على الخريطة/), button(page, /قرقنة.*على الخريطة/)];
  assert.ok((await middle(gafsa.first())) < (await middle(kerkennah.first())), 'Gafsa est à l’ouest de Kerkennah');
  await phone.close();
});

it('à l’ouverture, la porte reste sous le texte, sur un écran court comme avec un texte très grand', async () => {
  for (const options of [
    { width: 375, height: 553 },
    { width: 390, height: 664, locale: 'ar' },
    { width: 320, height: 568, textScale: 'larger' },
    { width: 844, height: 390 },
  ]) {
    const phone = await device(browser, server.url, { ...options, onboarded: false });
    await phone.open('/onboarding');
    // L'image fait 780 points sur 1688, et l'arche de la porte commence à 617.
    await phone.page
      .waitForFunction(
        () => {
          const picture = document.querySelector('img[src*="opening"]')?.getBoundingClientRect();
          const words = document.querySelector('h1')?.parentElement.getBoundingClientRect();
          if (!picture || !words) return false;
          const drawnWhole = Math.abs(picture.height / picture.width - 1688 / 780) < 0.01;
          return drawnWhole && picture.top + (picture.height * 617) / 1688 >= words.bottom;
        },
        null,
        { timeout: 5000 },
      )
      .catch(() => assert.fail(`la porte passe sous le texte : ${JSON.stringify(options)}`));
    await phone.close();
  }
});
