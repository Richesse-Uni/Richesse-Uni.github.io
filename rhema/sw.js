// Lecture hors connexion : réseau d'abord pour l'application, cache d'abord pour la Bible et les polices.
// Les outils d'étude (mots d'origine, références, autres versions) et les tableaux des histoires sont gardés à la première utilisation.
const CACHE = 'rhema-31';
const BASE = ['./', 'confidentialite.html', 'licence-voix.txt', 'supprimer-compte.html', 'style.css', 'ecoute.js', 'diction.js', 'plume.js', 'compte.js', 'mascotte.js', 'coeur.js', 'sujets.js', 'histoires.js', 'colombe.js', 'app.js', 'compagne.js', 'etude.js', 'haute.js', 'recits.js', 'manifest.webmanifest', 'icone-192.png', 'logo-rhema.webp', ...'becs accueil celebre clin invite joie lecture priere question rappel repos tendre'.split(' ').map(p => `mascotte/${p}.webp`), 'fonts/literata.woff2', 'fonts/cinzel.woff2', 'fonts/instrument-sans.woff2',
  'bible/index.json', 'bible/noms.json', 'bible/cles.json', ...Array.from({ length: 66 }, (_, i) => `bible/${i + 1}.json`)];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting())));
// On ne supprime que les anciens caches de Rhema : d'autres pages du site ont les leurs.
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('rhema-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const stable = /\/(bible|fonts|etude|versions|personnages)\/|\/voix\/.*\.mp3$/.test(e.request.url);
  const reseau = () => fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; });
  e.respondWith(stable ? caches.match(e.request).then(r => r || reseau()) : reseau().catch(() => caches.match(e.request, { ignoreSearch: true })));
});
