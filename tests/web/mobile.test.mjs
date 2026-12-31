/**
 * Les parcours du téléphone (tests/mobile) joués dans un navigateur. L'émulateur ne dit qu'au bout d'une demi-heure qu'un texte
 * a changé ou qu'un motif ne correspond à rien ; ici, cela prend quelques secondes.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, it } from 'node:test';

import { launch, serveDist } from './navigateur.mjs';

/** Les commandes de Maestro que nos parcours emploient, une par ligne. Une autre écriture arrête la lecture. */
const stepsOf = (name) =>
  readFileSync(new URL(`../mobile/${name}.yaml`, import.meta.url), 'utf8')
    .split(/^---$/m)[1]
    .split('\n')
    .filter((line) => line.trim() && !line.trim().startsWith('#') && !/^ {4}/.test(line))
    .map((line) => {
      const [, command, rest = ''] = /^- (\w+)(?:: *(.*))?$/.exec(line) ?? assert.fail(`ligne inconnue : ${line}`);
      const id = /id: '([^']+)'/.exec(rest)?.[1];
      return { command, text: id ? `#${id}` : (/'([^']+)'/.exec(rest)?.[1] ?? rest) };
    });

/**
 * Comme Maestro : un motif qui couvre tout le nom ou tout le texte d'un élément visible, sans tenir compte des majuscules, ou un
 * identifiant précédé d'un dièse.
 */
const find = (pattern) => {
  const match = pattern.startsWith('#') ? null : new RegExp(`^(?:${pattern})$`, 'is');
  for (const el of document.querySelectorAll('#root *, [role=dialog] *')) {
    const own = [...el.childNodes].filter((node) => node.nodeType === 3).map((node) => node.data).join(''); // prettier-ignore
    const names = [el.getAttribute('aria-label'), el.placeholder, el.value, own];
    if (match ? !names.some((name) => name && match.test(name.trim())) : el.dataset.testid !== pattern.slice(1))
      continue;
    const { left, top, width, height } = el.getBoundingClientRect();
    const [x, y] = [left + width / 2, top + height / 2];
    const front = width && height ? document.elementFromPoint(x, y) : null;
    if (front && (el.contains(front) || front.contains(el))) return { x, y };
  }
  return null;
};

let browser;
let server;
before(async () => {
  server = await serveDist();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await server?.close();
});

for (const name of ['decouvrir', 'organiser'])
  it(`le parcours « ${name} » du téléphone correspond à l'application`, async () => {
    const context = await browser.newContext({ viewport: { width: 393, height: 852 }, reducedMotion: 'reduce', locale: 'fr-FR' }); // prettier-ignore
    let page;
    const see = async (text) => {
      const found = await page.waitForFunction(find, text, { timeout: 8000 }).catch(() => null);
      assert.ok(found, `rien à l'écran ne correspond à « ${text} »`);
      return found.jsonValue();
    };
    const play = {
      launchApp: async () => {
        page = await context.newPage();
        await page.goto(`${server.url}/`);
      },
      stopApp: () => page.waitForTimeout(700).then(() => page.close()),
      extendedWaitUntil: see,
      tapOn: async (text) => {
        const { x, y } = await see(text);
        await page.mouse.click(x, y);
      },
      scrollUntilVisible: async (text) => {
        await page.mouse.move(196, 400);
        for (let turn = 0; turn < 40 && !(await page.evaluate(find, text)); turn++) {
          await page.mouse.wheel(0, 200);
          await page.waitForTimeout(60);
        }
        await see(text);
      },
      inputText: (text) => page.keyboard.type(text),
      pressKey: (key) => page.keyboard.press(key),
      waitForAnimationToEnd: () => page.waitForTimeout(300),
      takeScreenshot: () => undefined,
    };
    for (const { command, text } of stepsOf(name)) {
      assert.ok(play[command], `commande inconnue : ${command}`);
      await play[command](text);
    }
    await context.close();
  });
