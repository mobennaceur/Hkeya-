/** Chaque écran, dans chaque langue : rien ne déborde, rien ne casse, et axe-core n'y trouve aucun défaut d'accessibilité sérieux. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { after, before, describe, it } from 'node:test';

import { device, launch, serveDist } from './navigateur.mjs';

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

const VISITOR = [
  '/',
  '/explore',
  '/explore?theme=bhar',
  '/explore?theme=koura&region=tozeur',
  '/wall',
  '/profile',
  '/story/demo-sissi',
  '/story/demo-elyssa',
  '/story/inconnue',
  '/teller/demo-mongia',
  '/player',
  '/record',
  '/publish/inconnu',
  '/notifications',
  '/settings',
  '/settings/catalogue',
  '/auth/sign-in?why=save',
  '/auth/sign-up',
  '/auth/forgot',
  '/auth/new-password',
  '/auth/callback?error=access_denied',
  '/nulle/part',
];
const MEMBER = [
  '/',
  '/profile',
  '/notifications',
  '/settings',
  '/settings/profile',
  '/settings/blocked',
  '/following',
  '/wall',
  '/story/demo-jha',
];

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

/** Une liste descend jusqu'à la barre des onglets, ou jusqu'au bord de sa feuille : une bande vide la couperait en l'air. */
const hanging = () => {
  const sheet = [...document.querySelectorAll('[role=dialog]')].at(-1);
  const bar = document.querySelector('[role=tablist]')?.getBoundingClientRect();
  const floor = sheet ? sheet.getBoundingClientRect().bottom : bar?.width ? bar.top : null;
  const lists = [...(sheet ?? document.querySelector('#root')).querySelectorAll('*')].filter(
    (el) => el.clientHeight > 60 && /auto|scroll/.test(getComputedStyle(el).overflowY),
  );
  if (floor === null || !lists.length) return [];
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
async function look({ page }, path, { audit = true } = {}) {
  const seen = [...(await page.evaluate(overflowing)), ...(await page.evaluate(hanging))];
  const problems = seen.map((p) => `${path} : ${p}`);
  if (audit) {
    await page.evaluate(axe);
    const { violations } = await page.evaluate(() =>
      window.axe.run(document, {
        runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
        resultTypes: ['violations'],
        // Règle expérimentale d'axe, désactivée d'origine : elle compare mot à mot le texte visible d'une ligne entière
        // (« La peau de bœuf Dar HKEYA Tunis 1:06 ») à son annonce (« La peau de bœuf, par Dar HKEYA, 1 minute 6 secondes »).
        rules: { 'label-content-name-mismatch': { enabled: false } },
      }),
    );
    for (const v of violations.filter((x) => x.impact === 'serious' || x.impact === 'critical')) {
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
      const phone = await device(browser, server.url, options);
      const problems = [];
      for (const path of VISITOR) problems.push(...(await inspect(phone, path, { audit })));
      await signUp(phone);
      for (const path of MEMBER) problems.push(...(await inspect(phone, path, { audit })));
      assert.deepEqual([...new Set(problems)], []);
      assert.deepEqual([...new Set(phone.errors)], []);
      await phone.close();
    });
  }
});

const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });

/** Ces écrans n'ont pas d'adresse à ouvrir : il faut y arriver comme une personne. */
describe('écrans qui se méritent, avec audit axe', () => {
  for (const [width, height, textScale] of [
    [390, 844, 'normal'],
    [320, 568, 'larger'],
  ]) {
    it(`présentation, ${width} points, texte ${textScale}`, async () => {
      const phone = await device(browser, server.url, { onboarded: false, width, height, textScale });
      const { page, open } = phone;
      await open('/onboarding');
      const problems = await look(phone, 'présentation 1');
      await button(page, 'Continuer').click();
      await button(page, 'Appuie sur le carreau.').waitFor();
      problems.push(...(await look(phone, 'présentation 2')));
      await button(page, 'Passer').click();
      await button(page, 'Commencer à écouter').waitFor();
      problems.push(...(await look(phone, 'présentation 3')));
      assert.deepEqual(problems, []);
      await phone.close();
    });
  }

  for (const appearance of ['light', 'night']) {
    it(`lecteur en écoute, sa minuterie et sa fin, thème ${appearance}`, async () => {
      const phone = await device(browser, server.url, { appearance });
      const { page, open } = phone;
      await open('/story/demo-elyssa');
      await button(page, 'Écouter').click();
      const problems = await look(phone, 'fiche en écoute');
      await button(page, /^Ouvrir le lecteur/).click();
      const slider = page.getByRole('slider', { name: 'Position dans l’histoire' });
      await slider.waitFor();
      await page.waitForTimeout(800);
      problems.push(...(await look(phone, 'lecteur en écoute')));
      await button(page, 'Minuterie').click();
      await page.getByRole('dialog', { name: 'Minuterie' }).waitFor();
      problems.push(...(await look(phone, 'minuterie')));
      await page.getByRole('radio', { name: 'À la fin de l’histoire' }).click();
      await page.getByRole('dialog').first().waitFor({ state: 'detached' });
      await button(page, 'Minuterie active : À la fin de l’histoire').waitFor();
      await slider.focus();
      await page.keyboard.press('End');
      await page.getByRole('heading', { name: 'C’est la fin' }).waitFor({ timeout: 15_000 });
      problems.push(...(await look(phone, 'fin de l’histoire')));
      assert.deepEqual(problems, []);
      await phone.close();
    });
  }

  it('publication, fiche, menus, signalement et modification', async () => {
    const phone = await device(browser, server.url, {});
    const { page, open } = phone;
    await signUp(phone);
    await open('/record');
    await button(page, 'Commencer l’enregistrement').click();
    await page.getByText('On t’écoute').waitFor();
    const problems = await look(phone, 'enregistrement');
    await page.waitForTimeout(3500);
    await button(page, 'Fermer').first().click();
    await page.getByRole('dialog', { name: 'Quitter l’enregistrement ?' }).waitFor();
    problems.push(...(await look(phone, 'quitter une prise')));
    await button(page, 'Continuer à raconter').click();
    await button(page, 'Terminer').click();
    await page.waitForURL('**/publish/*');
    await button(page, 'Publier').click();
    await page.getByText('Choisis un thème').waitFor();
    problems.push(...(await look(phone, 'publication, champs en erreur')));
    await page.getByLabel('Titre').fill('La radio sur le toit');
    await page.getByRole('radio', { name: 'Souvenirs' }).click();
    await page.getByRole('checkbox').click();
    await button(page, 'Publier').click();
    await page.waitForURL('**/story/*');
    await button(page, 'Autres actions').click();
    await page.getByRole('dialog').first().waitFor();
    problems.push(...(await look(phone, 'menu de mon histoire')));
    await button(page, 'Modifier l’histoire').click();
    await page.waitForURL('**/story/edit/*');
    await page.getByLabel('Titre').fill('La radio sur le toit de Nabeul');
    problems.push(...(await look(phone, 'modification')));
    await button(page, 'Fermer').first().click();
    await page.getByRole('dialog', { name: 'Quitter sans enregistrer ?' }).waitFor();
    problems.push(...(await look(phone, 'quitter un formulaire')));
    await button(page, 'Quitter sans enregistrer').click();
    await page.waitForURL((u) => !u.pathname.includes('/edit/'));

    await open('/story/demo-harissa');
    await button(page, 'Autres actions').click();
    await button(page, 'Signaler cette histoire').click();
    await page.getByRole('dialog', { name: 'Quel est le problème ?' }).waitFor();
    problems.push(...(await look(phone, 'signalement')));
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').first().waitFor({ state: 'detached' });
    assert.deepEqual([...new Set(problems)], []);
    assert.deepEqual([...new Set(phone.errors)], []);
    await phone.close();
  });
});

it('en arabe, la page est vraiment retournée, et le temps va toujours de gauche à droite', async () => {
  const phone = await device(browser, server.url, { locale: 'ar' });
  const { page, open } = phone;
  const middle = async (locator) => {
    await locator.waitFor();
    const box = await locator.boundingBox();
    return box.x + box.width / 2;
  };
  await open('/story/demo-sissi');
  assert.ok((await middle(button(page, 'رجوع'))) > 300, 'le retour est à droite');
  assert.ok((await middle(button(page, 'خيارات أخرى'))) < 90, 'le menu est à gauche');
  await button(page, 'استمع').click();
  await button(page, /^افتح شاشة الاستماع/).click();
  const [back, forward] = [button(page, 'رجوع 15 ثانية'), button(page, 'تقديم 15 ثانية')];
  await back.waitFor();
  assert.ok((await middle(back)) < (await middle(forward)), 'reculer reste à gauche d’avancer');
  await phone.close();
});
