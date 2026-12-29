'use strict';
const test = require('node:test'), assert = require('node:assert'), M = require('./messages.js');
const c = (jour, serie = 1, prenom = 'Léa') => ({ jour, serie, prenom });
test('elle écrit après 3, 7, 14 et 30 jours, une seule fois chacun, puis se tait', () => {
  const partis = []; let e = null;
  for (let k = 0; k < 90; k++) { const auj = new Date(Date.UTC(2027, 0, 1 + k)).toISOString().slice(0, 10), d = M.decider(c('2027-01-01'), e, auj); if (d) { partis.push([k, d.n]); e = { cle: d.cle, le: auj }; } }
  assert.deepEqual(partis, [[3, 3], [7, 7], [14, 14], [30, 30]]);
});
test('une reprise remet le compteur à zéro', () => { const e = { cle: 'absence:2027-01-01:7', le: '2027-01-08' }; assert.equal(M.decider(c('2027-01-10'), e, '2027-01-11'), null); assert.equal(M.decider(c('2027-01-10'), e, '2027-01-13').n, 3); });
test('elle fête 7 jours une seule fois, même si le téléphone prévient en retard', () => {
  assert.equal(M.decider(c('2027-01-06', 6), null, '2027-01-06'), null); const d = M.decider(c('2027-01-07', 7), null, '2027-01-08'); assert.equal(d.quoi, 'serie'); assert.equal(d.n, 7);
  assert.equal(M.decider(c('2027-01-09', 9), { cle: d.cle, le: '2027-01-07' }, '2027-01-09'), null); assert.equal(M.decider(c('2027-01-09', 9), null, '2027-01-09').cle, d.cle); assert.equal(M.decider(c('2027-01-12', 12), null, '2027-01-12'), null);
});
test('jamais deux jours de suite, ni sur des données étranges', () => {
  assert.equal(M.decider(c('2027-01-01'), { cle: 'serie:x:7', le: '2027-01-03' }, '2027-01-04'), null);
  for (const j of ['', undefined, 'hier', '2027-99-99', '9999-01-01', '1990-01-01']) assert.equal(M.decider(c(j), null, '2027-01-04'), null);
});
test('chaque message a sa Rhema animée, et pas trop lourde', () => {
  assert.deepEqual(Object.keys(M.DESSINS), Object.keys(M.TEXTES)); assert.equal(new Set(Object.values(M.DESSINS)).size, 8);
  for (const k of Object.keys(M.TEXTES)) { const [quoi, n] = k.split(':'), g = require('fs').readFileSync(require('path').join(__dirname, M.composer({ quoi, n: +n }, {}, 'u', 'j', '2027-02-01').image)); assert.equal(g.toString('latin1', 0, 6), 'GIF89a'); assert(g.includes('NETSCAPE2.0'), k); assert(g.length < 900e3, k + ' ' + g.length); }
});
test('chaque message : un vrai verset, un lien pour arrêter, aucun code glissé dans le prénom', () => {
  for (const k of Object.keys(M.TEXTES)) for (let i = 1; i < 29; i++) {
    const [quoi, n] = k.split(':'), m = M.composer({ quoi, n: +n }, { prenom: '<b>Léa</b> http://x.fr' }, 'uid1', 'jeton1', `2027-02-${String(i).padStart(2, '0')}`);
    assert(!/undefined|\{n\}|null/.test(m.texte + m.html), m.texte); assert.match(m.texte, /« .{15,} »\n.+ \d+\.\d+ : https:/); assert(m.texte.includes('arreter.html#uid1.jeton1') && m.html.includes('arreter.html#uid1.jeton1'));
    assert(!m.html.includes('<b>') && !/x\.fr/.test(m.html)); assert(!/arrêté|absent|déçu|méchants|pécheurs|malheur/.test(m.texte), m.texte);
  }
  assert.match(M.composer({ quoi: 'absence', n: 3 }, {}, 'u', 'j', '2027-02-01').texte, /^Coucou ! /);
});
