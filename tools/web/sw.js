/*
 * Garde toute l'application sur le téléphone, voix comprises : après une première visite, elle s'ouvre sans réseau.
 * Ce que la personne crée n'est pas ici, mais dans la base du navigateur, qu'une nouvelle version ne touche pas.
 * Écrit par tools/web/installable.mjs, qui remplit la version et la liste des fichiers.
 */
const KEPT = '__VERSION__';
const FILES = JSON.parse('__FILES__');
const PAGE = './';

self.addEventListener('install', (event) => {
  const fresh = FILES.map((file) => new Request(file, { cache: 'reload' }));
  // Tout ou rien : une version à moitié reçue ne remplace pas celle qui marche.
  event.waitUntil(
    caches
      .open(KEPT)
      .then((cache) => cache.addAll(fresh))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(names.filter((n) => n.startsWith('hkeya-') && n !== KEPT).map((n) => caches.delete(n))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  // Toute adresse de l'application ouvre la même page : c'est elle qui choisit l'écran.
  if (request.mode === 'navigate') event.respondWith(caches.match(PAGE).then((page) => page ?? fetch(request)));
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
