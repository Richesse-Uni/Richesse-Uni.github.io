// Rhema ne doit jamais inventer : ses références existent, ses messages suivent la situation, ses rappels restent mesurés.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const M = require('../../rhema/mascotte.js'), Coeur = require('../../rhema/coeur.js'), { fusion, extraire } = require('../../rhema/compte.js');
const R = path.join(__dirname, '../../rhema'), lire = f => JSON.parse(fs.readFileSync(path.join(R, f)));
const VERS = { lsg: 'bible', darby: 'versions/darby', martin: 'versions/martin' };
const C = o => ({ jour: 20000, nom: 'Sam', ch: 'Genèse 4 à 6', sans: 1, lu: false, soir: false, serie: 1, ...o });
const P = { but: ['dieu', 'memoire'], frein: ['temps'], ton: 'doux', vu: '2026-01-01' };
const phrases = Object.values(M.DIRE).flatMap(x => Object.values(x).flat()), tout = [...phrases, ...Object.values(M.MOTIFS).flatMap(x => x[2]), ...Object.values(M.FREINS).map(x => x[2]), ...M.REPONSES.map(x => x[2]), ...Object.values(M.PAROLES)];

test('chaque verset de Rhema existe dans les trois versions, avec son contexte', () => {
  const memo = {}; let n = 0;
  for (const [k, [titre, vs]] of Object.entries(M.THEMES)) { assert(titre && vs.length >= 3, k); for (const [r, contexte] of vs) {
    const [l, c, v] = r.split('.').map(Number); assert(contexte.length > 15 && contexte.endsWith('.'), r);
    for (const [ver, d] of Object.entries(VERS)) { const t = (memo[ver + l] ||= lire(`${d}/${l}.json`))[c - 1]?.[v - 1]; assert(t && t.length > 20, `${ver} ${r}`); } n++;
  } }
  assert(n > 80);
});
test('les versets disent bien ce que leur thème annonce', () => { // un mot du texte de la Segond, pour repérer une référence décalée d'un verset
  const mots = { '59.4.8': 'Approchez-vous', '48.6.9': 'Ne nous lassons', '28.6.3': 'connaître', '19.119.11': 'dans mon cœur', '6.1.8': 'médite', '20.3.5': 'Confie-toi', '41.9.23': 'Tout est possible', '58.11.1': 'la foi', '58.12.1': 'persévérance', '50.4.6': 'inquiétez', '19.34.18': 'cœur brisé', '19.46.1': 'refuge', '19.119.18': 'Ouvre mes yeux', '19.4.8': 'en paix', '43.14.27': 'ma paix', '40.6.33': 'premièrement', '19.90.12': 'compter nos jours', '25.3.23': 'chaque matin', '24.9.24': 'connaître', '19.103.2': 'bienfaits', '46.6.12': 'asservir', '43.14.26': 'consolateur' };
  const refs = new Set(Object.values(M.THEMES).flatMap(x => x[1].map(y => y[0])));
  for (const [r, m] of Object.entries(mots)) { const [l, c, v] = r.split('.'); assert(refs.has(r), r); assert(lire(`bible/${l}.json`)[c - 1][v - 1].includes(m), `${r} ${m}`); }
});
test('Rhema redit chaque verset avec ses mots, sans le faire passer pour le texte de la Bible', () => {
  const refs = new Set(Object.values(M.THEMES).flatMap(x => x[1].map(y => y[0]))); assert.deepEqual(Object.keys(M.PAROLES).sort(), [...refs].sort());
  const nu = t => t.toLowerCase().replace(/[^a-zà-ÿœ]+/g, ' ').trim();
  for (const [r, t] of Object.entries(M.PAROLES)) {
    const [l, c, v] = r.split('.'); assert(t.length > 20 && t.length < 130 && /[.!?]$/.test(t), t); assert.doesNotMatch(t, /[«»"]/, r);
    assert(!nu(lire(`bible/${l}.json`)[c - 1][v - 1]).includes(nu(t)), `${r} : mot pour mot, il faudrait des guillemets`);
  }
});
test('motivations et freins mènent à des thèmes qui existent, chaque situation a son image', () => {
  for (const [, t] of [...Object.values(M.MOTIFS), ...Object.values(M.FREINS)]) for (const x of t.split(' ')) assert(Coeur.THEMES[x], x);
  for (const k of M.PROPOSES) assert(M.THEMES[k], k);
  for (const p of [...Object.values(M.POSES), ...M.REPONSES.map(r => r[1])]) assert(fs.existsSync(path.join(R, `mascotte/${p}.webp`)), p);
  for (const k of Object.keys(M.DIRE)) { assert(M.POSES[k], k); for (const t of ['doux', 'direct', 'taquin']) assert(M.DIRE[k][t]?.length, `${k} ${t}`); }
});
test('jamais de honte, de peur ni de promesse au nom de Dieu', () => {
  for (const t of tout) assert.doesNotMatch(t, /déç|honte|coupable|punir|puni|tu n’as pas lu|tu aurais dû|tu dois|Dieu (va|veut|t’attend|est triste)|en retard|échou|les autres/i, t);
});
test('la bonne parole au bon moment', () => {
  const s = (o, p = P) => M.situation(p, C(o));
  assert.equal(M.situation({}, C()), 'connaissance'); assert.equal(s({}, { vu: 'x' }), 'jour');
  assert.equal(s({ sans: null }), 'premiere'); assert.equal(s({ sans: 2 }), 'jour'); assert.equal(s({ sans: 3 }), 'retour');
  assert.equal(s({ lu: true, serie: 7 }), 'serie'); assert.equal(s({ lu: true, serie: 8 }), 'lu'); assert.equal(s({ lu: true, serie: 7, livre: 'Ruth' }), 'livre'); assert.equal(s({ lu: true, soir: true }), 'soir');
});
test('les messages suivent les motivations, le ton et le prénom, sans trou dans le texte', () => {
  const vus = new Set();
  for (let j = 0; j < 60; j++) for (const quoi of Object.keys(M.DIRE)) for (const p of [P, { vu: 'x' }, { but: ['foi'], ton: 'melange' }, { frein: ['telephone'], ton: 'taquin' }]) for (const nom of ['Sam', '', '$& {ch}']) {
    const m = M.message(p, C({ jour: 20000 + j, nom, serie: 7, livre: 'Ruth' }), quoi);
    assert(m.texte && !/undefined|\{(n|livre|serie)\}/.test(m.texte), m.texte); if (nom === 'Sam') assert.doesNotMatch(m.texte, /\{/); if (m.ref) assert(m.contexte && m.parole);
    if (p === P && quoi === 'jour') vus.add(m.theme);
  }
  assert.deepEqual([...vus].sort(), ['memoire', 'proximite', 'temps']);
});
test('les rappels : rien sans accord, sept jours au plus, un seul par jour après une pause', () => {
  const t0 = new Date(2026, 0, 5, 7, 0).getTime(), rdvs = [{ id: 'a', h: '06:00', n: 3, j: [0, 1, 2, 3, 4, 5, 6] }, { id: 'b', h: '12:30', n: 3, j: [0, 1, 2, 3, 4, 5, 6] }, { id: 'c', h: '20:00', n: 3, j: [1] }];
  const o = { maintenant: t0, rdvs, arme: true, fait: () => false, contexte: k => C({ jour: 20000 + k, sans: 1 + k }) };
  assert.deepEqual(M.rappels({}, o), []); assert.deepEqual(M.rappels(P, o), []);
  const l = M.rappels({ ...P, rappel: 'creneaux' }, o), h = l.map(x => new Date(x.t)).map(d => `${d.getDate()} ${d.getHours()}:${d.getMinutes()}`);
  assert.deepEqual(h, ['5 12:20', '5 19:50', '6 5:50', '6 12:20', '7 5:50', '8 5:50', '9 5:50', '10 5:50', '11 5:50']);
  assert.match(l[0].texte, /10 minutes/); assert.doesNotMatch(l[8].texte, /10 minutes/);
  const s = M.rappels({ ...P, rappel: 'jour', soir: true, soirH: '21:15' }, { ...o, arme: false }); assert.equal(s.length, 6 + 7); assert(s.every((x, i) => !i || x.t >= s[i - 1].t));
  assert.equal(M.rappels({ ...P, rappel: 'creneaux' }, { ...o, fait: () => true }).filter(x => new Date(x.t).getDate() === 5).length, 0);
  for (const x of M.rappels({ ...P, mots: 'mon secret', autre: 'mon frein', rappel: 'creneaux', soir: true }, o)) assert.doesNotMatch(x.texte, /secret|mon frein/);
});
test('une question pour chaque livre', () => { for (let l = 1; l <= 66; l++) for (const k of [0, 1, 7]) assert.match(M.question(l, k), /\?$/); });
test('le profil suit le compte, et une vieille version ne l’efface pas', () => {
  const S = p => { const e = extraire({ profil: p, lectures: [], journal: [], notes: [], retenus: [] }); if (!p) delete e.profil; return e; };
  assert.deepEqual(fusion(null, S({ ton: 'doux' }), S(undefined)).profil, { ton: 'doux' });
  assert.deepEqual(fusion(null, S({}), S({ ton: 'taquin' })).profil, { ton: 'taquin' }); assert.deepEqual(fusion(null, S({ ton: 'doux' }), S({})).profil, { ton: 'doux' });
  assert.deepEqual(fusion(S({ ton: 'doux', mots: 'a' }), S({ vu: 'x' }), S({ ton: 'doux', mots: 'a' })).profil, { vu: 'x' }); // effacé ici : effacé partout
});
