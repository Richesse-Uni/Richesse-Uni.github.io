// Le cœur de Rhema : des versets réels et variés, des remarques vraies, un choix qui suit la personne, et rien d'intime dans un rappel.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const C = require('../../rhema/coeur.js'), M = require('../../rhema/mascotte.js'), { extraire } = require('../../rhema/compte.js');
const R = path.join(__dirname, '../../rhema'), lire = f => JSON.parse(fs.readFileSync(path.join(R, f)));
const LIVRES = lire('bible/index.json'), CLES = lire('bible/cles.json'), J = 20000, memo = {};
const bible = (d, l) => memo[d + l] ||= lire(`${d}/${l}.json`), texte = (r, d = 'bible') => { const [l, c, v] = r.split('.'); return bible(d, l)[c - 1]?.[v - 1]; };
const date = j => new Date(j * 864e5).toISOString().slice(0, 10), nb = l => bible('bible', l).length;
const O = { nbChap: nb, nom: l => 'Livre ' + l, resume: c => c.join(', ') };
const jours = (...l) => l.map(k => ({ d: date(J - k), ch: [`1.${k + 1}`] }));
const faits = (S, j = J) => C.observer({ lectures: [], coeur: {}, ...S }, j, O), cles = (S, j) => faits(S, j).map(f => f.cle);
const ctx = o => ({ jour: J, nom: 'Sam', ch: 'Jean 4', chs: ['43.4'], sans: 1, lu: false, soir: false, serie: 0, faits: [], ...o });
const P = { but: ['dieu'], frein: ['regularite'], ton: 'doux', vu: 'x' };
const nouveaux = Object.values(C.VERSETS).flatMap(x => x[1]), INTERDIT = /déç|honte|coupable|punir|puni|tu n’as pas lu|tu aurais dû|tu dois|Dieu (va|veut|t’attend|est triste)|en retard|échou|les autres/i;

test('chaque verset existe dans les trois versions, avec son contexte et un argument dans les mots de Rhema', () => {
  assert(nouveaux.length > 200);
  for (const [r, l, contexte, parole] of nouveaux) {
    for (const d of ['bible', 'versions/darby', 'versions/martin']) assert(texte(r, d)?.length > 8, `${d} ${r}`);
    assert('pedsr'.includes(l), r); assert(contexte.length > 15 && /[.!]$/.test(contexte), `${r} ${contexte}`);
    assert(parole.length > 35 && parole.length < 190 && /[.!?]$/.test(parole), `${r} ${parole.length}`);
    assert.doesNotMatch(parole, /[«»"']/, r); assert.doesNotMatch(parole, INTERDIT, r); assert.doesNotMatch(contexte, /["']/, r);
    assert.doesNotMatch(texte(r), /Psaume\.|Cantique|chef des chantres|Psaume de/, `${r} commence par un titre`);
  }
  for (const [t, [titre, l]] of Object.entries(C.THEMES)) { assert(titre && l.length >= 6, `${t} ${l.length}`); assert.equal(new Set(l.map(x => x.ref)).size, l.length, t); for (const f of l) assert(f.parole && C.LEVIERS[f.levier] && f.contexte, f.ref); }
  for (const t of C.PROPOSES) assert(C.THEMES[t], t);
});
test('les versets disent ce que leur thème annonce', () => { // un mot du texte, pour repérer une référence décalée
  const mots = { '24.8.4': 'sans se relever', '44.17.11': 'chaque jour', '42.10.42': 'bonne part', '27.10.12': 'comprendre', '11.19.8': 'mangea', '60.5.7': 'soucis', '43.11.35': 'pleura', '1.16.13': 'vu', '14.20.12': 'nous ne savons que faire', '42.17.5': 'la foi', '42.19.5': 'Zachée', '16.2.4': 'Je priai', '19.131.2': 'tranquille', '9.7.12': 'Jusqu’ici', '19.3.5': 'je m’endors', '58.4.12': 'vivante', '42.10.39': 'Marie', '48.5.22': 'fruit', '43.1.41': 'frère', '42.2.19': 'Marie', '18.42.5': 'mon œil', '27.3.17': 'fournaise', '1.50.20': 'en bien', '33.6.8': 'humblement', '44.17.21': 'nouvelles', '26.3.3': 'miel', '12.22.10': 'livre' };
  const refs = new Set(nouveaux.map(x => x[0])); for (const [r, m] of Object.entries(mots)) { assert(refs.has(r), r); assert(texte(r).includes(m), `${r} ${m}`); }
});
test('une phrase clé par chapitre, au plus, et elle existe', () => {
  let n = 0; for (let l = 1; l <= 66; l++) { assert.equal(CLES[l].length, nb(l), `livre ${l}`); CLES[l].forEach((v, i) => { if (!v) return; const t = texte(`${l}.${i + 1}.${v}`); assert(t && t.length > 25, `${l}.${i + 1}.${v}`); assert.doesNotMatch(t, /chef des chantres/, `${l}.${i + 1}.${v}`); n++; }); }
  assert(n > 700); assert.equal(CLES[12][5], 16); assert.equal(CLES[66][13], 0);
});
test('elle ne remarque que ce qui est vrai', () => {
  assert.deepEqual(cles({}), []); assert.deepEqual(cles({ lectures: jours(1) }), []);
  assert(cles({ lectures: jours(1, 2, 3, 4, 5) }).includes('elan')); assert(!cles({ lectures: jours(2, 3, 4, 5, 6) }).includes('elan'));
  assert(cles({ lectures: jours(1, 9) }).includes('reprise')); assert(!cles({ lectures: jours(1, 3) }).includes('reprise'));
  assert(cles({ lectures: jours(1, 5, 9, 20) }).includes('irregulier')); assert(cles({ lectures: jours(1, 2, 4, 6, 9, 20) }).includes('progres'));
  const sauf7 = jours(...Array.from({ length: 34 }, (_, i) => i + 1).filter(k => k % 7)); const f = faits({ lectures: sauf7 }).find(x => x.cle === 'jourfaible'); assert(f); assert(f.note.includes(new Date(J * 864e5).toLocaleDateString('fr-FR', { weekday: 'long', timeZone: 'UTC' })), f.note);
  assert(!cles({ lectures: sauf7 }, J - 1).includes('jourfaible'));
  const ruth = { lectures: [{ d: date(J - 1), ch: ['8.1', '8.2'] }] }; assert.match(faits(ruth).find(x => x.cle === 'presque').dire.doux, /2 chapitres.*Livre 8/); assert(!cles({ lectures: [{ d: date(J - 1), ch: ['8.1', '8.2', '8.3', '8.4'] }] }).includes('presque'));
  assert.match(faits({ encours: { ch: ['43.3', '43.4'], i: 1 } }).find(x => x.cle === 'inacheve').dire.doux, /43\.3\. Il reste 43\.4/); assert(!cles({ encours: { ch: ['43.3'], i: 0 } }).includes('inacheve'));
  assert(cles({ coeur: { sortie: J - 1 } }).includes('sortie')); assert(!cles({ coeur: { sortie: J } }).includes('sortie')); assert(!cles({ coeur: { sortie: J - 2 }, lectures: jours(1) }).includes('sortie'));
  assert(cles({ coeur: { apres: [J - 1, 'compris'] }, lectures: jours(1) }).includes('pascompris')); assert(!cles({ coeur: { apres: [J - 2, 'compris'] }, lectures: jours(1) }).includes('pascompris'));
  for (const S of [{ lectures: sauf7 }, ruth, { lectures: jours(1, 9) }, { coeur: { sortie: J - 1, apres: [J, 'concentration'] } }, { lectures: jours(1, 5, 9, 20) }]) for (const x of faits(S)) for (const t of [...Object.values(x.dire), x.note]) { assert.doesNotMatch(t, INTERDIT, t); assert.doesNotMatch(t, /undefined|NaN|\{/, t); }
});
test('elle comprend les mots confiés, et reconnaît une vraie détresse', () => {
  assert(C.comprendre('Je me sens seule le soir').solitude); assert(!C.comprendre('J’ai seulement cinq minutes').solitude); assert(C.comprendre('Je suis épuisée par mes études').fatigue && C.comprendre('Je suis épuisée par mes études').travail);
  assert(C.comprendre('j’ai du mal à être régulier').perseverance); assert(C.comprendre('Je n’aime pas lire').gout); assert(C.comprendre('ma sœur et moi, on est en conflit').autres); assert.deepEqual(C.comprendre(''), {}); assert.deepEqual(C.comprendre(undefined), {});
  for (const t of ['je veux mourir', 'J’ai envie de disparaître', 'je pense au suicide', 'je voudrais en finir', 'Plus envie de vivre']) assert(C.detresse(t), t);
  for (const t of ['', 'en finir avec le téléphone', 'ma grand-mère est morte', 'finir la Bible', 'je me sens seul']) assert(!C.detresse(t), t);
});
test('le choix suit la situation de la personne', () => {
  const part = (p, c, quoi, ts, o) => { let n = 0; for (let k = 0; k < 400; k++) n += ts.includes(C.choisir(p, ctx({ ...c, jour: J + k }), quoi, o).theme); return n / 400; };
  assert(part({ frein: ['lire'] }, {}, 'jour', ['gout']) > .35); assert(part({ but: ['dieu'] }, {}, 'jour', ['gout']) < .3);
  assert(part({ frein: ['regularite'] }, {}, 'jour', ['perseverance']) > .4); assert(part({ frein: ['fatigue'] }, {}, 'jour', ['fatigue']) > .35);
  assert(part(P, { sans: 5 }, 'retour', ['retour']) > .3); assert.equal(part({}, {}, 'soir', ['soir']), 1); assert.equal(part(P, {}, 'lu', ['joie', 'pratique']), 1);
  assert(part({ mots: 'j’ai peur de perdre mon emploi' }, {}, 'jour', ['peur', 'travail']) > .45);
  assert.equal(part({ mots: 'je veux mourir' }, {}, 'jour', ['proximite', 'solitude', 'tristesse', 'valeur']), 1);
  assert(part({}, {}, 'jour', ['fatigue'], { coeur: { aide: { fatigue: J + 400 } } }) > .3);
});
test('le même verset toute la journée, puis il se repose', () => {
  const o = { coeur: {}, lus: new Set(), cles: CLES, titre: r => 'Jean 4' }, vus = [];
  for (let k = 0; k < 40; k++) { const c = ctx({ jour: J + k }), m = C.message(P, c, 'jour', o); assert.equal(C.message(P, c, 'jour', o).ref, m.ref); assert(m.parole && m.contexte && m.pourquoi && texte(m.ref), m.ref); C.retenir(o.coeur, J + k, m); vus.push(m.ref); }
  assert.equal(new Set(vus).size, 40); assert(vus.length && o.coeur.essais.length === 40);
  const g = C.message(P, ctx(), 'jour', { ...o, garde: { ref: vus[0], theme: 'x' } }); assert(g.ref); // un choix gardé qui n'existe plus : elle en refait un
});
test('la phrase du jour vient des chapitres à lire, et le dit', () => {
  const o = { cles: CLES, titre: () => 'Jean 4', coeur: {} }; let vu = 0;
  for (let k = 0; k < 200; k++) { const m = C.message({}, ctx({ jour: J + k }), 'jour', o); if (m.levier === 'curiosite') { vu++; assert.equal(m.ref, `43.4.${CLES[43][3]}`); assert.match(m.parole, /Jean 4/); } }
  assert(vu > 10, vu); assert.doesNotThrow(() => C.message({}, ctx({ chs: [] }), 'jour', o)); assert.doesNotThrow(() => C.message({}, ctx({ chs: undefined }), 'soir', {}));
});
test('elle apprend quels arguments sont suivis d’une lecture', () => {
  const essais = [], lus = new Set(); for (let k = 1; k <= 20; k++) { essais.push([J - k, 'x', k % 2 ? 'exemple' : 'defi']); if (k % 2) lus.add(J - k); }
  const a = C.apprendre({ essais }, lus, J); assert(a.exemple.poids > 1.2 && a.defi.poids < .8 && a.sens.poids === 1); assert(a.defi.poids > .2); // jamais abandonnée
  assert.equal(C.apprendre({ essais: [[J, 'x', 'defi']] }, new Set(), J).defi.n, 0); assert.equal(C.apprendre({}, new Set(), J).defi.poids, 1);
  const n = l => { let r = 0; for (let k = 0; k < 400; k++) r += C.choisir(P, ctx({ jour: J + k }), 'jour', { coeur: { essais: essais.map(x => [x[0] + 400, x[1], x[2]]) }, lus: new Set([...lus].map(x => x + 400)) }).levier === l; return r; };
  assert(n('exemple') > n('defi')); assert(C.remarques([], { essais }, lus, J)[0].includes('exemple'));
});
test('une remarque ne revient pas chaque jour, et remplace la phrase de motivation', () => {
  const S = { lectures: jours(1, 2, 3, 4, 5, 6) }, c = ctx({ faits: faits(S) }), m = C.message(P, c, 'jour', { coeur: {} }); assert.equal(m.fait, 'elan'); assert.match(m.texte, /6 jours de suite/); assert.match(m.texte, /Sam/);
  assert.equal(C.message(P, { ...c, jour: J + 1 }, 'jour', { coeur: { dit: { elan: J } } }).fait, undefined); assert.equal(C.message(P, { ...c, jour: J + 5 }, 'jour', { coeur: { dit: { elan: J } } }).fait, 'elan');
});
test('les rappels : versets différents, rien d’intime, et un souvenir une fois montrés', () => {
  const t0 = new Date(2026, 0, 5, 7, 0).getTime(), pris = new Set(), tus = new Set(), p = { ...P, mots: 'je suis triste et seul, mon emploi me fait peur', autre: 'épuisé', rappel: 'jour', soir: true };
  const coeur = { aide: { tristesse: J, solitude: J } }, l = M.rappels(p, { maintenant: t0, rdvs: [{ id: 'a', h: '12:00', n: 1, j: [0, 1, 2, 3, 4, 5, 6] }], arme: false, fait: () => false, contexte: k => ctx({ jour: J + k, sans: 1 + k, titres: () => 'Jean 4', suivants: () => ['43.4'], faits: faits({ lectures: jours(1, 2, 3, 4, 5) }, J + k) }),
    message(p, c, quoi) { const m = C.message(p, c, quoi, { rappel: true, coeur, pris, tus }); pris.add(m.ref); if (m.fait) tus.add(m.fait); assert(!['tristesse', 'solitude', 'peur', 'travail', 'fatigue'].includes(m.theme) || (c.faits || []).some(f => f.themes[m.theme]), m.theme); return m; } });
  assert.equal(l.length, 14); assert.equal(new Set(l.map(x => x.ref)).size, 14); assert.equal(l.filter(x => x.fait === 'elan').length, 1);
  const c = { prevus: l.map(m => [m.t, m.jour, m.ref, m.levier, m.fait]) }; C.passer(c, t0 + 864e5); assert.equal(Object.keys(c.vus).length, 2); assert.equal(c.essais.length, 1); assert.equal(c.prevus.length, 12);
});
test('ce que Rhema remarque ne part jamais dans le compte', () => { assert.equal(JSON.stringify(extraire({ coeur: { sortie: 1 }, profil: {}, lectures: [], journal: [], notes: [], retenus: [] })).includes('coeur'), false); });
