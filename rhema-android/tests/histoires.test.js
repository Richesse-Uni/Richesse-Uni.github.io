// Les histoires de la Bible : des passages réels, une réponse prouvée par un verset, des personnages et des tableaux qui existent.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '../../rhema'), H = require('../../rhema/histoires.js'), memo = {};
const livre = l => memo[l] = memo[l] || JSON.parse(fs.readFileSync(`${R}/bible/${l}.json`));
/** Les versets d'un passage : [« 1.2.4 », texte]. */
const versets = p => { const [l, c, v] = p.split('.'), ch = livre(l)[c - 1]; assert(ch, p); const [a, b] = v ? v.split('-').map(Number) : [1, ch.length]; assert(a >= 1 && a <= (b || a) && (b || a) <= ch.length, p); return ch.slice(a - 1, b || a).map((t, i) => [`${l}.${c}.${a + i}`, t]); };
const AILLEURS = ['1.12.5', '43.3.14', '40.1.5']; // trois réponses se lisent hors du passage : Lot part avec Abram, Jésus explique le serpent de bronze, Rahab est l'ancêtre de David
const INTERDIT = /(Dieu|Jésus|je) (est|suis) déç|tu es coupable|tu n’as pas lu|tu aurais dû|Dieu est triste|en retard|échou|Rhémie|Rémi\b/i;

test('213 histoires, dans l’ordre des parties, chacune avec un passage réel et sa vraie longueur', () => {
  assert.equal(H.TOUTES.length, 213); assert.equal(new Set(H.TOUTES.map(h => h.id)).size, 213); assert.equal(new Set(H.TOUTES.map(h => h.titre)).size, 213);
  let nt = false; for (const p of H.PARTIES) { const n = H.nouveau(p.l[0]); assert(n || !nt, p.titre); nt = n; assert(p.l.every(h => H.nouveau(h) === n), p.titre); }
  for (const h of H.TOUTES) {
    const mots = h.p.flatMap(versets).reduce((n, [, t]) => n + t.split(/\s+/).filter(Boolean).length, 0);
    assert.equal(h.n, mots, h.id); assert(mots >= 60 && mots <= 2600, `${h.id} ${mots}`); assert(/^[a-z0-9-]+$/.test(h.id), h.id); assert(h.dit.length > 60 && /[.!?»]$/.test(h.dit) && /[.?](\s»)?$/.test(h.toi), h.id);
  }
});
test('chaque question a une bonne réponse, deux autres, et un verset qui la montre', () => {
  for (const h of H.TOUTES) {
    assert(h.q.length >= 3, h.id); const l = new Set(h.p.flatMap(versets).map(x => x[0]));
    for (const q of h.q) { assert(/\?(\s»)?$/.test(q.q), q.q); assert.equal(new Set(q.r).size, 3, q.q); const [b, c, v] = q.v.split('.'); assert(l.has(q.v) || AILLEURS.includes(q.v), q.v); assert(livre(b)[c - 1]?.[v - 1]?.length > 8, q.v); assert(q.e.length > 15 && /[.!?»]$/.test(q.e), q.q); }
    for (const t of [h.dit, h.toi, ...h.q.flatMap(q => [q.q, q.e])]) assert(!INTERDIT.test(t), t);
  }
});
test('chaque personnage a son nom, sa présentation et au moins une histoire', () => {
  const vus = new Set(H.TOUTES.flatMap(h => h.qui)); assert.deepEqual([...vus].filter(k => !H.PERSOS[k]), []); assert.deepEqual(Object.keys(H.PERSOS).filter(k => !vus.has(k)), []);
  for (const [k, [nom, bio]] of Object.entries(H.PERSOS)) { assert(nom && bio.length > 20 && /[.!?»]$/.test(bio) && !INTERDIT.test(bio), k); assert(H.de(k).length, k); }
});
test('les tableaux annoncés sont là, et aucun autre', () => {
  const dir = `${R}/personnages`, la = fs.existsSync(dir) ? fs.readdirSync(dir).sort() : [], dits = [...H.IMAGES.h.filter(Boolean).map(x => `h-${x}.webp`), ...H.IMAGES.p.filter(Boolean).map(x => `p-${x}.webp`)].sort();
  assert.deepEqual(la, dits); for (const x of H.IMAGES.h.filter(Boolean)) assert(H.PAR_ID[x], x); for (const x of H.IMAGES.p.filter(Boolean)) assert(H.PERSOS[x], x);
  for (const f of la) { const n = fs.statSync(`${dir}/${f}`).size; assert(n > 1500 && n < 90000, `${f} ${n}`); } for (const f of Object.keys(H.IMAGES.autres)) assert(la.includes(f + '.webp'), f);
});
test('on les retrouve par un nom ou par leurs mots, et une détresse n’en propose pas', () => {
  for (const [q, t] of [['David et Goliath', /Goliath/], ['noé', /Noé/], ['l’histoire de Joseph', /Joseph/], ['le fils prodigue', /prodigue/], ['Pâques', /tombeau vide/], ['la baleine', /Jonas/], ['Bethsabée', /Bath/], ['la Pentecôte', /Pentecôte/]]) assert(t.test(H.chercher(q)[0]?.titre), q);
  for (const q of ['la peur', '', '  ', 'j’ai besoin d’argent', 'je suis malade', 'mon mari me frappe', 'je veux mourir', 'la semaine prochaine', 'c’est mon tour']) assert.deepEqual(H.chercher(q), [], q);
  assert.equal(H.qui('Qui est David ?'), 'david'); assert.equal(H.qui('Marie de Magdala'), Object.keys(H.PERSOS).find(k => H.PERSOS[k][0] === 'Marie de Magdala')); assert.equal(H.qui('la joie'), undefined);
});
