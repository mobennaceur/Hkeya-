/*
 * Garde l'application sur le téléphone : après une première visite, elle s'ouvre sans réseau. Les grandes images, plus lourdes
 * que tout le reste, suivent une à une ; coupé en route, le téléchargement reprend à l'ouverture suivante.
 * Ce que la personne crée n'est pas ici, mais dans la base du navigateur, qu'une nouvelle version ne touche pas.
 * Écrit par tools/web/installable.mjs, qui remplit la version et les listes de fichiers.
 */
const KEPT = '__VERSION__';
const SHELL = JSON.parse('__SHELL__');
const IMAGES = JSON.parse('__IMAGES__');
const PAGE = './';
/** Ce nom porte l'empreinte de son contenu : le même nom est toujours le même fichier. */
const STAMPED = /[.-][0-9a-f]{32}\./;

/**
 * Range ce qui manque, quelques fichiers à la fois. Un fichier reçu avec la version d'avant se reprend sans le télécharger.
 * Un fichier qui ne vient pas n'arrête pas les autres : c'est autant de moins à demander la prochaine fois.
 */
async function keep(files, each) {
  const cache = await caches.open(KEPT);
  const missing = [];
  for (const file of files) if (!(await cache.match(file))) missing.push(file);
  let failure;
  const work = async () => {
    for (let file = missing.shift(); file; file = missing.shift()) {
      try {
        const known = STAMPED.test(file) && (await caches.match(file));
        if (known) await cache.put(file, known);
        else await cache.add(new Request(file, { cache: 'reload' }));
        await each?.();
      } catch (error) {
        failure = error;
      }
    }
  };
  await Promise.all([work(), work(), work(), work()]);
  if (failure) throw failure;
}

/** Juste après une mise en ligne, l'hébergeur peut encore rendre la page d'avant : elle chercherait des fichiers disparus. */
async function samePage() {
  const cache = await caches.open(KEPT);
  if ((await (await cache.match(PAGE)).text()).includes(KEPT)) return;
  await cache.delete(PAGE);
  throw new Error('la page vient d’une autre version');
}

self.addEventListener('install', (event) => {
  // Tout ou rien : une version à moitié reçue ne remplace pas celle qui marche. Le navigateur réessaiera.
  event.waitUntil(
    keep(SHELL)
      .then(samePage)
      .then(() => self.skipWaiting()),
  );
});

async function takeOver() {
  const cache = await caches.open(KEPT);
  // Les images déjà reçues suivent la nouvelle version.
  for (const file of IMAGES) {
    const known = await caches.match(file);
    if (known && !(await cache.match(file))) await cache.put(file, known);
  }
  const old = (await caches.keys()).filter((name) => name.startsWith('hkeya-') && name !== KEPT);
  await Promise.all(old.map((name) => caches.delete(name)));
  // La version 1 était une autre application : on n'attend pas que la personne la quitte pour montrer celle-ci.
  if (old.some((name) => name.startsWith('hkeya-1.'))) {
    await self.clients.claim();
    const pages = await self.clients.matchAll({ type: 'window' });
    // Sans attendre la fin : la page demandée passe par ce service, qui ne répond qu'une fois cette étape terminée.
    for (const page of pages) void page.navigate?.(self.registration.scope).catch(() => undefined);
  }
  // La page de la première visite n'est pas reprise en main : elle garde son chemin direct vers le réseau, et l'application sait
  // reconnaître une ouverture venue d'ici.
}
self.addEventListener('activate', (event) => event.waitUntil(takeOver()));

/** Dit aux pages ouvertes combien de grandes images se voient sans réseau. */
async function tell() {
  const urls = new Set((await (await caches.open(KEPT)).keys()).map((request) => request.url));
  const kept = IMAGES.filter((file) => urls.has(new URL(file, self.location).href)).length;
  const pages = await self.clients.matchAll({ includeUncontrolled: true });
  pages.forEach((page) => page.postMessage({ images: { kept, all: IMAGES.length } }));
}
let keeping = null;
// La page le demande à chaque ouverture, et quand le réseau revient.
self.addEventListener('message', (event) => {
  if (event.data !== 'images') return;
  keeping ??= keep(IMAGES, tell)
    .catch(() => undefined)
    .finally(() => (keeping = null));
  event.waitUntil(tell().then(() => keeping));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  // Toute adresse de l'application ouvre la même page : c'est elle qui choisit l'écran.
  if (request.mode === 'navigate')
    event.respondWith(caches.match(PAGE, { cacheName: KEPT }).then((page) => page ?? fetch(request)));
  else event.respondWith(answer(request));
});

async function answer(request) {
  return (await caches.match(request.url, { ignoreSearch: true, ignoreVary: true })) ?? fetch(request);
}
