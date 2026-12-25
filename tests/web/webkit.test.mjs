/**
 * Le moteur de Safari, par WebKitGTK : ce que Chrome ne voit pas, surtout ses règles de lecture du son.
 * Ce n'est pas Safari lui-même, ni un iPhone.
 *
 *   sudo apt install webkit2gtk-driver gstreamer1.0-libav gstreamer1.0-plugins-good xvfb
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
/** Accès au haut-parleur, pour mesurer la lecture et sauter à la fin sans toucher l'écran. */
const hear = () =>
  run(
    `() => { const Real = window.Audio; window.sounds = []; window.Audio = function (s) { const a = new Real(s); sounds.push(a); return a; }; }`,
  );
const sounding = () => run(`() => sounds.some((a) => a.currentTime > 1 && !a.paused)`);

/** Commandes visibles, hors des écrans recouverts. */
const FIND = `(name) => [...document.querySelectorAll('[role=button],[role=tab],[role=radio],[role=link]')]
  .filter((e) => e.offsetParent && !e.closest('[inert]') && ((e.getAttribute('aria-label') || e.textContent || '').trim()).startsWith(name))[0]`;
const until = async (what, test, seconds = 8) => {
  for (let i = 0; i < seconds * 10; i++) {
    const value = await test();
    if (value) return value;
    await wait(100);
  }
  assert.fail(`${what} : rien après ${seconds} secondes`);
};
const see = (name) => until(name, () => run(FIND, name));
/** Appui réel : le navigateur le compte comme un geste. */
const press = async (name) => call('POST', `${session}/element/${Object.values(await see(name))[0]}/click`, {});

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

const title = () =>
  run(
    `() => [...document.querySelectorAll('[role=button]')].map((e) => e.getAttribute('aria-label') ?? '').filter((l) => l.startsWith('Ouvrir le lecteur')).pop()`,
  );
const preferences = (change) =>
  run(
    `(change) => { const key = 'hkeya.preferences', saved = JSON.parse(localStorage.getItem(key)); Object.assign(saved.state, change); localStorage.setItem(key, JSON.stringify(saved)); }`,
    change,
  );

it('ouvre l’application, fait choisir une langue et arrive à l’accueil', async () => {
  await open('/');
  await press('Continuer');
  await press('Passer');
  await press('Commencer à écouter');
  await see('Raconter');
});

it('lit une histoire, puis la suivante, sans nouveau geste', async () => {
  await preferences({ autoNext: true });
  await open('/');
  await see('Écouter');
  await hear();
  await press('Écouter');
  await until('le son avance', sounding);
  const first = await title();
  // Le navigateur oublie un geste au bout de quelques secondes.
  await wait(6000);
  await run(`() => { const a = sounds.at(-1); a.currentTime = a.duration - 1; }`);
  await until(
    'la suivante joue',
    async () =>
      (await title()) !== first && (await run(`() => sounds.at(-1).currentTime > 1 && !sounds.at(-1).paused`)),
  );
  assert.equal(await run(FIND, 'Réessayer'), null);
});

it('garde le carreau gagné après un redémarrage', async () => {
  await open('/wall');
  await until('le mur', () => run(`() => document.body.innerText.includes('1 carreau posé')`));
});

it('dit que le micro est fermé quand le navigateur le refuse', async () => {
  await open('/record');
  await press('Commencer');
  await until('le refus', () => run(`() => /micro/i.test(document.body.innerText) && document.body.innerText.length`));
});

it('se lit de droite à gauche en arabe, sans rien qui dépasse', async () => {
  await preferences({ locale: 'ar' });
  for (const path of [
    '/',
    '/explore',
    '/wall',
    '/profile',
    '/settings',
    '/story/demo-sissi',
    '/record',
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

it('la version installable s’ouvre, se lit et se parcourt une fois le serveur arrêté', async () => {
  const pages = await servePages();
  try {
    await visit(`${pages.url}/`);
    await until('l’application est gardée', () => run(`() => !!navigator.serviceWorker?.controller`), 30);
    await press('Continuer');
    await press('Passer');
    await press('Commencer à écouter');
    // Tout de suite, pendant que les voix se rangent encore.
    await hear();
    await press('Écouter');
    await until('le son avance dès la première visite', sounding);
    await visit(`${pages.url}/settings`);
    await until('les voix sont gardées', () => run(`() => document.body.innerText.includes('Prête')`), 30);
  } finally {
    pages.close();
  }
  // Page vide entre les deux : l'accueil de tout à l'heure ne doit pas passer pour le nouveau.
  await visit('about:blank');
  await visit(`${pages.url}/`);
  await see('Écouter');
  await hear();
  await press('Écouter');
  await until('le son avance', sounding);
  await run(`() => { const a = sounds.at(-1); a.currentTime = a.duration - 5; }`);
  await until('la fin de l’histoire', () => run(`() => sounds.at(-1).currentTime > sounds.at(-1).duration - 4`));
});
