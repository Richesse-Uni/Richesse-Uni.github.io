---
layout: null
permalink: /creperie/sw.js
---
/* So'Crêpes — service worker : rend le site installable et l'ouvre même avec un réseau faible.
   Pages : réseau d'abord (toujours la carte à jour), copie en cache si hors ligne.
   Images, styles, scripts du site : cache d'abord, mis à jour en arrière-plan.
   Rien n'est mis en cache en dehors du site (Firebase, WhatsApp, PayPal…). */
var VERSION = 'socrepes-{{ site.time | date: "%s" }}';
var BASE = '{{ "/creperie/" | relative_url }}';
var ASSETS = '{{ "/assets/" | relative_url }}';
var PRECACHE = [BASE, ASSETS + 'imgs/socrepes/logo-socrepes.png', ASSETS + 'imgs/socrepes/icon-192.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(PRECACHE); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('socrepes-') === 0 && k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(function (res) {
      var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(req, copy); });
      return res;
    }).catch(function () {
      return caches.match(req).then(function (r) { return r || caches.match(BASE); });
    }));
    return;
  }
  if (url.pathname.indexOf(ASSETS) !== 0 || url.pathname.indexOf('/videos/') >= 0) return;
  e.respondWith(caches.match(req).then(function (cached) {
    var net = fetch(req).then(function (res) {
      if (res.ok) { var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(req, copy); }); }
      return res;
    }).catch(function () { return cached; });
    return cached || net;
  }));
});
