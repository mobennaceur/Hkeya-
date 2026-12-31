/**
 * Le moteur de Safari, par WebKitGTK : ce que Chrome ne voit pas. Ce n'est pas Safari lui-même, ni un iPhone.
 *
 *   sudo apt install webkit2gtk-driver xvfb
 *   npm run export:web && npm run export:pages && npm run test:webkit
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { after, before, it } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';

import { serveDist, servePages } from './navigateur.mjs';

const PORT = 4567;
const BROWSER = process.env.MINIBROWSER ?? '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser';
let driver, server, session;

/** Protocole WebDriver du W3C, réduit à ce dont ces essais ont besoin. */
async function call(method, path, body) {
  const response = await fetch(`http://127.0.0.1:${PORT}${path}`, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const { value } = await response.json();
  if (!response.ok) throw new Error(`${value.error} : ${value.message}`);
  return value;
}
const run = (script, ...args) =>
  call('POST', `${session}/execute/sync`, { script: `return (${script}).apply(null, arguments)`, args });
const visit = (url) => call('POST', `${session}/url`, { url });
const open = (path) => visit(server.url + path);

/** Commandes visibles, hors des écrans recouverts. */
const FIND = `(name) => [...document.querySelectorAll('[role=button],[role=tab],[role=radio],[role=checkbox],[role=search],textarea,input')]
  .filter((e) => e.offsetParent && !e.closest('[inert]') && ((e.getAttribute('aria-label') || e.textContent || '').trim()).startsWith(name))[0]`;
const until = async (what, test, seconds = 8) => {
  for (let i = 0; i < seconds * 10; i++) {
    const value = await test();
    if (value) return value;
    await wait(100);
  }
  assert.fail(`${what} : rien après ${seconds} secondes`);
};
const see = (name, seconds) => until(name, () => run(FIND, name), seconds);
const reads = (text, seconds) =>
  until(text, () => run(`(text) => document.body.innerText.includes(text)`, text), seconds);
const id = (element) => Object.values(element)[0];
/** Appui et frappe réels : le navigateur les compte comme des gestes. */
const press = async (name) => call('POST', `${session}/element/${id(await see(name))}/click`, {});
const type = async (name, text) => call('POST', `${session}/element/${id(await see(name))}/value`, { text });

before(async () => {
  server = await serveDist();
  driver = spawn('WebKitWebDriver', [`--port=${PORT}`], { stdio: 'ignore' });
  await wait(800);
  const value = await call('POST', '/session', {
    capabilities: { alwaysMatch: { 'webkitgtk:browserOptions': { binary: BROWSER, args: ['--automation'] } } },
  });
  session = `/session/${value.sessionId}`;
  await call('POST', `${session}/window/rect`, { width: 402, height: 874 });
});
after(async () => {
  if (session) await call('DELETE', session).catch(() => undefined);
  driver?.kill();
  server?.close();
});

const preferences = (change) =>
  run(
    `(change) => { const key = 'hkeya.preferences', saved = JSON.parse(localStorage.getItem(key)); Object.assign(saved.state, change); localStorage.setItem(key, JSON.stringify(saved)); }`,
    change,
  );
const meet = async () => {
  await press('Trouver une sortie');
  await press('Continuer');
  await press('Voir mes idées');
  await reads('L’idée du jour');
};

it('ouvre l’application, montre ses images et mène à l’accueil', async () => {
  await open('/');
  await meet();
  await until('les images', () =>
    run(`() => [...document.images].filter((i) => i.complete && i.naturalWidth > 300).length > 3`),
  );
});

it('organise une sortie, garde la note lettre pour lettre, et la retrouve après un redémarrage', async () => {
  await open('/place/zaghouan');
  await press('Organiser la sortie');
  await press('Créer la sortie');
  await reads('Départ de Tunis');
  const note = 'Rendez-vous à 8 h 45 devant la pharmacie. Code 4512.';
  await type('Note', note);
  await wait(900);
  const { pathname } = new URL(await call('GET', `${session}/url`));
  await open(pathname);
  assert.equal(await until('la note', () => run(`() => document.querySelector('textarea')?.value`)), note);
});

it('dessine la carte et ses repères, et une recherche depuis l’accueil ouvre le champ', async () => {
  await open('/map');
  await until('31 lieux sur la carte', () =>
    run(`() => {
      const map = document.querySelector('[aria-label="Carte de la Tunisie"]');
      const labels = [...(map?.querySelectorAll('[role=button]') ?? [])].map((e) => e.getAttribute('aria-label') ?? '');
      return labels.reduce((sum, l) => sum + (/sur la carte$/.test(l) ? 1 : Number(/^(\\d+) lieux$/.exec(l)?.[1] ?? 0)), 0) === 31;
    }`),
  );
  await open('/');
  await press('Un lieu, une ville, une envie');
  await until('le champ', () => run(`() => document.activeElement?.getAttribute('aria-label') === 'Chercher un lieu'`));
});

it('se lit de droite à gauche en arabe, sans rien qui dépasse', async () => {
  await preferences({ locale: 'ar' });
  for (const path of [
    '/',
    '/map',
    '/outings',
    '/notebook',
    '/settings',
    '/place/el-jem',
    '/outing/new',
    '/auth/sign-up',
  ]) {
    await open(path);
    await wait(700);
    const { over, rtl } = await run(`() => {
      const width = document.documentElement.clientWidth;
      const cut = (e) => { for (let p = e.parentElement; p; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') return true; return false; };
      const over = [...document.querySelectorAll('#root *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height && (r.left < -1 || r.right > width + 1) && !cut(e); });
      return { over: over.map((e) => e.textContent.slice(0, 40)), rtl: [...document.querySelectorAll('#root div')].some((e) => getComputedStyle(e).direction === 'rtl') };
    }`);
    assert.deepEqual(over, [], path);
    assert.ok(rtl, path);
  }
});

it('la version installable s’ouvre et sert à organiser une sortie une fois le serveur arrêté', async () => {
  const pages = await servePages();
  try {
    await visit(`${pages.url}/`);
    await meet();
    await visit(`${pages.url}/settings`);
    await reads('Prête', 30);
  } finally {
    pages.close();
  }
  // Page vide entre les deux : l'accueil de tout à l'heure ne doit pas passer pour le nouveau.
  await visit('about:blank');
  await visit(`${pages.url}/place/djerba`);
  await until('la grande image', () =>
    run(`() => [...document.images].some((i) => /djerba/.test(i.src) && i.naturalWidth === 960)`),
  );
  await press('Organiser la sortie');
  await press('Créer la sortie');
  await reads('Départ de Tunis');
});
