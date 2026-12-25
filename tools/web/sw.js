/*
 * Garde l'application sur le téléphone : après une première visite, elle s'ouvre sans réseau. Les voix, dix fois plus lourdes
 * qu'un écran, suivent une à une ; coupé en route, le téléchargement reprend à l'ouverture suivante.
 * Ce que la personne crée n'est pas ici, mais dans la base du navigateur, qu'une nouvelle version ne touche pas.
 * Écrit par tools/web/installable.mjs, qui remplit la version et les listes de fichiers.
 */
const KEPT = '__VERSION__';
const SHELL = JSON.parse('__SHELL__');
const VOICES = JSON.parse('__VOICES__');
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
  // Les voix déjà reçues suivent la nouvelle version.
  for (const file of VOICES) {
    const known = await caches.match(file);
    if (known && !(await cache.match(file))) await cache.put(file, known);
  }
  const names = await caches.keys();
  await Promise.all(names.filter((n) => n.startsWith('hkeya-') && n !== KEPT).map((n) => caches.delete(n)));
  // La page de la première visite n'est pas reprise en main : elle garde son chemin direct vers le réseau, et l'application sait
  // reconnaître une ouverture venue d'ici.
}
self.addEventListener('activate', (event) => event.waitUntil(takeOver()));

/** Dit aux pages ouvertes combien de voix s'écoutent sans réseau. */
async function tell() {
  const urls = new Set((await (await caches.open(KEPT)).keys()).map((request) => request.url));
  const kept = VOICES.filter((file) => urls.has(new URL(file, self.location).href)).length;
  const pages = await self.clients.matchAll({ includeUncontrolled: true });
  pages.forEach((page) => page.postMessage({ voices: { kept, all: VOICES.length } }));
}
let keeping = null;
// La page le demande à chaque ouverture, et quand le réseau revient.
self.addEventListener('message', (event) => {
  if (event.data !== 'voices') return;
  keeping ??= keep(VOICES, tell)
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
  const found = await caches.match(request.url, { ignoreSearch: true, ignoreVary: true });
  if (!found) return fetch(request);
  // Safari lit un son par morceaux et refuse une réponse entière à la place.
  const wanted = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '');
  if (!wanted || (!wanted[1] && !wanted[2])) return found;
  const whole = await found.blob();
  const { size } = whole;
  const start = wanted[1] ? Number(wanted[1]) : Math.max(0, size - Number(wanted[2]));
  const end = wanted[1] && wanted[2] ? Math.min(Number(wanted[2]), size - 1) : size - 1;
  if (start > end) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
  return new Response(whole.slice(start, end + 1), {
    status: 206,
    headers: {
      'accept-ranges': 'bytes',
      'content-length': String(end + 1 - start),
      'content-range': `bytes ${start}-${end}/${size}`,
      'content-type': found.headers.get('content-type') ?? 'audio/mpeg',
    },
  });
}
