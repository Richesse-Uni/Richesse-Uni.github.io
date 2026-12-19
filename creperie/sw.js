---
layout: null
permalink: /creperie/sw.js
---
/* So'Crêpes a déménagé sur https://socrepes.github.io : ce service worker efface l'ancien cache
   et se désinstalle, pour que l'ancienne appli installée suive la redirection. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) { return Promise.all(keys.map(function (k) { return caches.delete(k); })); })
    .then(function () { return self.registration.unregister(); })
    .then(function () { return self.clients.matchAll(); })
    .then(function (cs) { cs.forEach(function (c) { c.navigate(c.url); }); }));
});
