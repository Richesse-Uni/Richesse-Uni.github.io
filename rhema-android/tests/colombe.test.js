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
test('son bec suit le son : ouvert quand elle prononce, fermé dans ses pauses', () => {
  const hz = 8000, x = Float32Array.from({ length: hz * 3 }, (_, i) => i > hz && i < 2 * hz ? 0 : .5 * Math.sin(i)), l = C.niveaux(x, hz);
  assert.equal(l.length, 75); assert(l.slice(0, 24).every(v => v > .9) && l.slice(26, 49).every(v => v === 0) && l.slice(51).every(v => v > .9));
  const b = n => C.mouvements(C.POSES.accueil, 1, 1, '', 0, 0, [n, n]).bouche; assert(b(0) < .25 && b(1) > 1 && b(.5) > b(.2));
  assert(C.niveaux(new Float32Array(400), hz).every(v => v === 0));
  const bosses = l => l.filter((v, i) => v > (l[i - 1] || 0) && v >= (l[i + 1] || 0)).length; assert.equal(bosses(C.syllabes('Dieu')), 1); assert.equal(bosses(C.syllabes('Éternel')), 3); assert.equal(bosses(C.syllabes('aimé')), 2);
});
test('ce qu’Android annonce tombe au bon moment', t => {
  let h = 0; t.mock.method(performance, 'now', () => h); C.recu('bouche', '0 1 zzzz'); h = 100; assert.equal(C.entendu(), 1);
  C.recu('bouche', '-60 1 0z0'); assert.equal(C.entendu(), 1); h = 145; assert.equal(C.entendu(), 0); h = 180; assert.equal(C.entendu(), 1); h = 400; assert.equal(C.entendu(), 0); // la phrase d'avant finit d'abord
  C.recu('bouche', '30 1'); assert.equal(C.entendu(), 1); C.voix && C.recu('mot', 'Dieu'); assert(C.entendu() > 0); h = 900; assert.equal(C.entendu(), 0);
});
test('elle fête les jours de suite', () => { assert(M.ETAPES.includes(7)); assert.equal(M.POSES.serie, 'celebre'); assert.equal(C.POSES.celebre.geste, 'fete'); });
