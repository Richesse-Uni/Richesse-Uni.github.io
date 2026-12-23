// node --test rhema-android/tests/
const test = require('node:test'), assert = require('node:assert');
const { Suivi, enLettres, jetons } = require('../../rhema/ecoute.js');
const { transcrire, lire, chap } = require('./lecteur.js');

test('nombres en lettres', () => {
  assert.equal(enLettres(71), 'soixante et onze'); assert.equal(enLettres(80), 'quatre vingt');
  assert.equal(enLettres(930), 'neuf cent trente'); assert.equal(enLettres(14700), 'quatorze mille sept cent');
  assert.deepEqual(jetons('130 ans'), jetons('cent trente ans'));
  assert.deepEqual(jetons('144 000'), jetons('cent quarante quatre mille'));
});
test('une lecture normale valide le chapitre du premier coup', () => {
  for (const [l, c] of [[1, 1], [43, 3], [19, 23], [19, 119], [45, 8], [26, 1], [66, 22], [19, 117]]) {
    const r = lire(chap(l, c));
    assert.ok(r.fini && r.ratio < 1.2, JSON.stringify([l, c, r]));
  }
});
test('même les généalogies passent, sans répéter à l’infini', () => {
  for (const [l, c] of [[1, 5], [13, 1], [13, 6], [16, 7], [40, 1], [4, 7], [1, 10]]) {
    const r = lire(chap(l, c));
    assert.ok(r.fini && r.ratio < 1.8, JSON.stringify([l, c, r]));
  }
});
test('reconnaissance médiocre (30 % d’erreurs) : on relit un peu, jamais tout', () => {
  for (const [l, c] of [[1, 1], [43, 3], [45, 8]]) {
    const r = Array.from({ length: 25 }, () => lire(chap(l, c), { err: 0.3, partiels: false, max: 10 }));
    assert.ok(r.every(x => x.fini));
    const mediane = r.map(x => x.ratio).sort((a, b) => a - b)[12];
    assert.ok(mediane < 1.6, `${l}.${c} : ${mediane}`);
  }
});
test('silence, bavardage ou autre chapitre ne débloquent rien', () => {
  const s0 = new Suivi(chap(1, 1)); s0.entendre('', true); assert.equal(s0.v, 0);
  const autres = [[43, 3], [45, 8], [2, 20], [40, 5], [20, 3]];
  const cibles = [[1, 1], [19, 23], [43, 1], [50, 4], [19, 117], [40, 1]];
  for (const [l, c] of cibles) for (const [a, b] of autres) {
    const vs = chap(l, c), s = new Suivi(vs);
    let dits = 0; for (let k = 0; k < 3; k++) for (const v of chap(a, b)) { const t = transcrire(v, 0.1); dits += t.split(' ').length; s.entendre(t, true); }
   
    assert.ok(s.v / vs.length < 0.25, 'trop permissif');
  }
  const s = new Suivi(chap(43, 3)); for (let i = 0; i < 60; i++) s.entendre('salut ça va bien et toi oui moi je suis à la maison on va manger tout à l’heure avec les enfants et puis après on regarde un film', true);
  assert.ok(s.v < 5);
});
test('sauter des versets n’avance pas', () => {
  const vs = chap(43, 3), s = new Suivi(vs); s.entendre(vs[0], true); s.entendre(vs[5], true); s.entendre(vs[6], true); assert.equal(s.v, 1);
});
