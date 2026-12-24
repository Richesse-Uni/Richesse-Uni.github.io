// node --test rhema-android/tests/
const test = require('node:test'), assert = require('node:assert');
const { Suivi, enLettres, jetons, petit } = require('../../rhema/ecoute.js');
const { transcrire, lire, chap } = require('./lecteur.js');

test('nombres en lettres', () => {
  assert.equal(enLettres(71), 'soixante et onze'); assert.equal(enLettres(80), 'quatre vingt');
  assert.equal(enLettres(930), 'neuf cent trente'); assert.equal(enLettres(14700), 'quatorze mille sept cent');
  assert.deepEqual(jetons('130 ans'), jetons('cent trente ans'));
  assert.deepEqual(jetons('144 000'), jetons('cent quarante quatre mille'));
});
const parfait = (vs, n = 1) => { const s = new Suivi(vs); for (let i = 0; i < vs.length; i += n) s.entendre(vs.slice(i, i + n).join(' '), true); return s; };

test('une lecture parfaite valide tout du premier coup, une phrase ou dix versets à la fois', () => {
  for (const [l, c] of [[1, 1], [43, 3], [19, 23], [19, 119], [19, 136], [45, 8], [26, 1], [66, 22], [19, 117], [4, 7], [1, 5]])
    for (const n of [1, 3, 10]) { const s = parfait(chap(l, c), n); assert.ok(s.fini, JSON.stringify([l, c, n, s.v + 1])); }
});
test('avec les erreurs de la machine, on relit un peu, jamais tout', () => {
  for (const [l, c] of [[1, 1], [43, 3], [19, 23], [45, 8], [1, 5], [13, 1], [16, 7], [40, 1]])
    for (const partiels of [false, true]) { const r = lire(chap(l, c), { partiels }); assert.ok(r.fini && r.ratio < 2.2, JSON.stringify([l, c, r])); }
  for (const [l, c] of [[1, 1], [43, 3], [45, 8]]) assert.ok(lire(chap(l, c), { err: 0.3 }).fini);
});
test('un mot long sauté bloque le chapitre : le mot seul ne suffit pas, il faut relire sa phrase', () => {
  let n = 0;
  for (const [l, c] of [[1, 1], [43, 3], [19, 23], [45, 8]]) chap(l, c).forEach((v, i, vs) => {
    const s = new Suivi(vs), V = s.versets[i], k = V.morceaux.findIndex((m, x) => x > 2 && m.j && m.t.length > 4 && !m.nom);
    if (k < 0) return;
    const mot = V.morceaux[k].t, sans = V.morceaux.filter((_, x) => x !== k).map(m => m.t).join('');
    vs.forEach((t, x) => s.entendre(x === i ? sans : t, true));
    assert.ok(!s.fini, `${l}.${c}.${i + 1} validé sans « ${mot} »`); assert.equal(s.v, i); n++;
    if (V.att.length > 5) { s.entendre(mot, true); assert.ok(!s.fini, `${l}.${c}.${i + 1} validé avec « ${mot} » seul`); }
    const p = s.phrases(i); assert.ok(p.some(x => x.includes(mot)) && p.every(x => v.includes(x)), p.join(' | '));
    p.forEach(x => s.entendre(x, true)); assert.ok(s.fini, `${l}.${c}.${i + 1} « ${p} »`);
  });
  assert.ok(n > 100);
});
test('les petits mots mal entendus ne font pas revenir, un par un ou remplacés', () => {
  let n = 0;
  for (const [l, c] of [[1, 1], [43, 3], [19, 23], [45, 8], [19, 117]]) for (const autre of ['', 'hum']) {
    const vs = chap(l, c), s = new Suivi(vs);
    vs.forEach((v, i) => {
      const V = s.versets[i], x = V.att.findIndex((a, k) => k > 1 && k < V.att.length - 2 && a.petit && !V.att[k - 1].petit && !V.att[k + 1].petit);
      if (x >= 0) n++;
      s.entendre(V.morceaux.map((m, k) => x >= 0 && k === V.att[x].k ? autre : m.t).join(''), true);
    });
    assert.ok(s.fini, `${l}.${c} ${JSON.stringify(s.oublis)}`);
  }
  assert.ok(n > 150);
  const s = new Suivi(['Dieu dit : Que la lumière soit ! Il y eut un soir, il y eut un matin.']);
  s.entendre('dieu dit que la lumière soit il eut un soir il eut un matin', true); assert.ok(s.fini);
});
test('« pas », « roi », « foi » ne sont pas des petits mots, ni un bout de phrase entier', () => {
  for (const m of ['pas', 'roi', 'foi', 'vie', 'elle', 'fait', 'mal']) assert.ok(!petit(m), m);
  for (const m of ['y', 'a', 'il', 'de', 'les', 'que']) assert.ok(petit(m), m);
  const s = new Suivi(['Tu ne tueras pas ton prochain dans la ville.']); s.entendre('tu ne tueras ton prochain dans la ville', true); assert.ok(!s.fini);
  const t = new Suivi(['La lumière brille, et il y a de la joie dans la maison.']); t.entendre('la lumière brille joie dans la maison', true); assert.ok(!t.fini);
});
test('un mot remplacé est signalé avec ce qui a été entendu', () => {
  const s = new Suivi(chap(43, 3)); s.entendre(s.versets[0].morceaux.map(m => m.t).join(''), true);
  const s2 = new Suivi(['Au commencement, Dieu créa les cieux et la terre.']);
  const r = s2.entendre('au commencement dieu créa les montagnes et la terre', true);
  assert.deepEqual(r.erreurs.map(e => [e.i, e.attendu, e.dit]), [[0, 'cieux', 'montagnes']]); assert.ok(!s2.fini);
  s2.entendre('Dieu créa les cieux et la terre', true); assert.ok(s2.fini);
});
test('hésiter, se reprendre et répéter ne gêne pas', () => {
  const s = new Suivi(['Au commencement, Dieu créa les cieux et la terre.', 'La terre était informe et vide.']);
  s.entendre('au commencement dieu dieu créa les les cieux euh et la la terre', true); s.entendre('la terre était la terre était informe et vide', true);
  assert.ok(s.fini);
});
test('lire trois ou quatre mots par verset ne valide rien', () => {
  for (const [l, c] of [[1, 1], [43, 3], [45, 8]]) {
    const vs = chap(l, c), s = new Suivi(vs);
    for (let k = 0; k < 4; k++) vs.forEach(v => s.entendre(v.split(' ').slice(0, 4).join(' '), true));
    assert.equal(s.versets.filter((_, i) => s.complet(i)).length, 0);
  }
});
test('la lecture reprend où elle en était, mots manquants compris', () => {
  const vs = chap(43, 3), s = new Suivi(vs); vs.slice(0, 5).forEach((v, i) => s.entendre(i === 2 ? v.replace('Jésus', '').replace('royaume', '') : v, true));
  const t = new Suivi(vs, JSON.parse(JSON.stringify(s.memoire())));
  assert.equal(t.v, s.v); assert.equal(t.ici, 5); assert.deepEqual(t.memoire(), s.memoire());
});
test('silence, bavardage ou autre chapitre ne débloquent rien', () => {
  const s0 = new Suivi(chap(1, 1)); s0.entendre('', true); assert.equal(s0.v, 0);
  const autres = [[43, 3], [45, 8], [2, 20], [40, 5], [20, 3]];
  for (const [l, c] of [[1, 1], [19, 23], [43, 1], [50, 4], [19, 117], [40, 1]]) for (const [a, b] of autres) {
    const vs = chap(l, c), s = new Suivi(vs);
    for (let k = 0; k < 3; k++) for (const v of chap(a, b)) s.entendre(transcrire(v, 0.1), true);
    assert.ok(s.versets.filter((_, i) => s.complet(i)).length / vs.length < 0.05, 'trop permissif');
  }
  const s = new Suivi(chap(43, 3)); for (let i = 0; i < 60; i++) s.entendre('salut ça va bien et toi oui moi je suis à la maison on va manger tout à l’heure avec les enfants et puis après on regarde un film', true);
  assert.equal(s.v, 0);
});
test('sauter des versets n’avance pas', () => {
  const vs = chap(43, 3), s = new Suivi(vs); s.entendre(vs[0], true); s.entendre(vs[5], true); s.entendre(vs[6], true); assert.equal(s.v, 1);
  assert.deepEqual(s.oublis, [1, 2, 3, 4]);
});
test('les oublis se rattrapent l’un après l’autre, puis la lecture continue', () => {
  const vs = chap(43, 3), s = new Suivi(vs), sans = (v, m) => { assert.ok(v.includes(m), m); return v.replace(m, ''); };
  vs.slice(0, 20).forEach((v, i) => s.entendre(i === 2 ? sans(v, 'royaume') : i === 15 ? sans(v, 'unique') : v, true));
  assert.deepEqual(s.oublis, [2, 15]); assert.equal(s.ici, 20);
  s.vers(2); s.entendre(vs[2], true); assert.equal(s.ici, 15);
  s.entendre(s.phrases(15)[0], true); assert.equal(s.ici, 20); assert.deepEqual(s.oublis, []);
  vs.slice(20).forEach(v => s.entendre(v, true)); assert.ok(s.fini);
});
