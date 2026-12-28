'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '../../rhema'), C = require(R + '/colombe.js'), M = require(R + '/mascotte.js');

test('chaque dessin de Rhema sait bouger', () => {
  const dessins = fs.readdirSync(R + '/mascotte').filter(f => f !== 'becs.webp').map(f => f.replace('.webp', '')).sort();
  assert.deepEqual(Object.keys(C.POSES).sort(), dessins);
  for (const p of Object.values(M.POSES)) assert(C.POSES[p], p);
  assert(fs.existsSync(R + '/mascotte/becs.webp'));
  for (const [n, p] of Object.entries(C.POSES)) { assert(p.ailes.length <= 2 && p.yeux.length <= 2 && p.autour.length <= 5, n); assert(p.ailes.every(a => a.length === 7), n); assert(!p.bec || p.bec.length === 5, n); }
});
test('ses mouvements restent dans ce que ses dessins supportent', () => {
  for (const m of Object.values(C.POSES)) for (const geste of ['', 'salut', 'fete', 'hop', 'penche']) for (const voix of [0, 1]) for (let t = 0; t < 30; t += .11) {
    const v = C.mouvements(m, t, voix, geste, t % 3);
    assert(Math.abs(v.tete) < .3 && Math.abs(v.saut) < 30 && Math.abs(v.taille - 1) < .08 && v.ailes.every(a => Math.abs(a) < .75), JSON.stringify([geste, t, v]));
    assert(v.ferme >= 0 && v.ferme <= 1 && v.bouche > 0 && v.bouche <= 1.06, JSON.stringify(v));
    assert(Object.values(v).flat().every(x => typeof x === 'function' || Number.isFinite(x)));
  }
});
test('son bec ne remue que lorsqu’elle parle, et elle cligne des yeux', () => {
  const suite = voix => Array.from({ length: 400 }, (_, i) => C.mouvements(C.POSES.accueil, i / 20, voix, '', 0));
  assert.equal(new Set(suite(0).map(v => v.bouche)).size, 1);
  const b = suite(1).map(v => v.bouche); assert(Math.max(...b) > .8 && Math.min(...b) < .3);
  assert(suite(0).some(v => v.ferme > .5) && suite(0).filter(v => v.ferme === 0).length > 300);
});
test('elle fête les jours de suite', () => { assert(M.ETAPES.includes(7)); assert.equal(M.POSES.serie, 'celebre'); assert.equal(C.POSES.celebre.geste, 'fete'); });
