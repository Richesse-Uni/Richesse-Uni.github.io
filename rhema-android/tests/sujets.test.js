// Chercher par situation : des versets réels, le bon sujet pour la demande, et une vraie aide quand il le faut.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const S = require('../../rhema/sujets.js'), C = require('../../rhema/coeur.js'), R = path.join(__dirname, '../../rhema'), memo = {};
const texte = (r, d = 'bible') => { const [l, c, v] = r.split('.'); return (memo[d + l] = memo[d + l] || JSON.parse(fs.readFileSync(path.join(R, d, `${l}.json`))))[c - 1]?.[v - 1]; };
const INTERDIT = /déç|coupable|punir|puni\b|tu n’as pas lu|tu aurais dû|tu dois|Dieu est triste|en retard|échou/i;

test('chaque verset existe dans les trois versions, avec son contexte et les mots de Rhema', () => {
  const dites = new Set(); assert(S.NOUVEAUX.masturbation[2].length >= 10);
  for (const [k, [titre, accueil, l]] of Object.entries(S.NOUVEAUX)) {
    assert(!C.THEMES[k], k); assert(titre && accueil.length > 40 && /[.!?]$/.test(accueil) && !INTERDIT.test(accueil), k); assert(l.length >= 7, k); assert.equal(new Set(l.map(x => x[0])).size, l.length, k);
    for (const [r, contexte, parole] of l) {
      for (const d of ['bible', 'versions/darby', 'versions/martin']) assert(texte(r, d)?.length > 8, `${d} ${r}`);
      assert(contexte.length > 15 && /[.!]$/.test(contexte) && !/["']/.test(contexte), `${r} ${contexte}`); assert(parole.length > 35 && parole.length < 190 && /[.!?]$/.test(parole) && !/[«»"']/.test(parole), `${r} ${parole.length}`);
      assert.doesNotMatch(parole, INTERDIT, r); assert.doesNotMatch(texte(r), /Pause\.|chef des chantres|^(De|Psaume de) David/, r); assert(!dites.has(parole), parole); dites.add(parole);
    }
  }
});
test('les versets disent ce que leur sujet annonce', () => { // un mot du texte, pour repérer une référence décalée
  const mots = { '19.34.5': 'honte', '19.51.10': 'cœur pur', '19.40.2': 'boue', '46.6.18': 'Fuyez', '46.10.13': 'tentation', '19.37.8': 'colère', '19.34.18': 'cœur brisé', '19.19.14': 'paroles de ma bouche', '19.141.3': 'garde à ma bouche', '19.73.3': 'envie', '19.130.5': 'espère', '19.68.5': 'orphelins', '20.28.13': 'transgressions', '49.6.11': 'armes de Dieu', '23.38.5': 'larmes', '21.4.12': 'trois fils', '40.6.6': 'pries', '58.6.19': 'ancre', '60.1.15': 'saint', '1.39.9': 'pécherais-je', '59.5.14': 'malade' };
  const refs = new Set(Object.values(S.NOUVEAUX).flatMap(x => x[2].map(y => y[0]))); for (const [r, m] of Object.entries(mots)) { assert(refs.has(r), r); assert(texte(r).includes(m), `${r} ${m}`); }
});
test('tous les sujets sont rangés une seule fois, avec un accueil', () => {
  const l = S.FAMILLES.flatMap(x => x[1]); assert.equal(new Set(l).size, l.length); for (const k in S.NOUVEAUX) assert(l.includes(k), k);
  for (const k of l) { const s = S.TOUS[k]; assert(s.titre && s.accueil && s.versets.length >= 6, k); for (const v of s.versets) assert(v.ref && v.contexte && v.parole, k); }
});
test('elle comprend une demande écrite ou dite avec ses mots', () => {
  for (const [q, k] of Object.entries({ 'la peur': 'peur', 'J’ai honte': 'honte', 'la honte': 'honte', masturbation: 'masturbation', 'je me masturbe': 'masturbation', 'se donner du plaisir à soi-même': 'masturbation', 'Comment arrêter la pornographie ?': 'pornographie', 'l’impureté sexuelle': 'purete', 'la pureté': 'purete', 'j’ai trompé ma femme': 'adultere', 'être fort en Christ': 'force', 'le mariage': 'mariage', 'la sainteté': 'saintete', 'l’amour de Dieu': 'amour', 'je suis en colère contre ma femme': 'colere',
    'le Saint-Esprit': 'esprit', 'est-ce que Dieu peut me pardonner': 'pardon', 'pardonner à mon père': 'pardonner', 'l’amour de l’argent': 'argent', 'je me sens seule': 'solitude', 'je veux arrêter de fumer': 'dependance', 'ma mère est décédée': 'deuil', 'mon fils est malade': 'maladie', 'comment prier': 'priere', 'je suis jaloux de mon ami': 'jalousie', 'sexe avant le mariage': 'avantmariage', 'je ne crois plus': 'foi', 'les démons': 'combat', MARIAGE: 'mariage' })) assert.equal(S.trouver(q)[0], k, `${q} ${S.trouver(q)}`);
  for (const q of ['', '  ', 'Jean 3.16', 'lumière', 'Nabuchodonosor']) assert.deepEqual(S.trouver(q), [], q);
  for (const [k, s] of Object.entries(S.TOUS)) assert.equal(S.trouver(s.titre)[0], k, s.titre);
  for (const q of ['peur honte mariage argent colère deuil prière']) assert(S.trouver(q).length <= 5);
});
test('les histoires existent, et on les retrouve par un nom', () => {
  for (const h of S.HISTOIRES) for (const r of [h.de, h.a]) { const [l, c] = r.split('.'); assert(texte(`${l}.${c}.1`), h.titre); assert.equal(l, h.de.split('.')[0]); assert(+h.a.split('.')[1] >= +h.de.split('.')[1]); }
  for (const [q, t] of [['David et Goliath', /Goliath/], ['noé', /Noé/], ['l’histoire de Joseph', /Joseph/], ['le fils prodigue', /prodigue/], ['Pâques', /résurrection/]]) assert(S.histoires(q).some(h => t.test(h.titre)), q);
  assert.deepEqual(S.histoires('la peur'), []); assert.deepEqual(S.histoires(''), []);
});
test('des violences subies : une vraie aide d’abord', () => {
  for (const q of ['mon mari me frappe', 'il m’a violée', 'je suis harcelé à l’école', 'mon père me bat', 'j’ai été agressée', 'violence conjugale']) assert(S.violence(q), q);
  for (const q of ['la violence dans la Bible', 'le combat spirituel', 'je me bats contre le péché', 'David frappe Goliath', 'je suis abattu', '']) assert(!S.violence(q), q);
  for (const q of ['mon mari me frappe', 'mon père me bat', 'je veux mourir']) { const l = S.proposer(q); assert(l.length); for (const k of l) assert(!['mariage', 'pardonner', 'famille', 'autres'].includes(k), `${q} ${k}`); }
});
test('ce que l’on cherche ne sert ni au message du jour ni aux rappels', () => {
  for (const k in S.NOUVEAUX) assert(!C.THEMES[k] && !C.PROPOSES.includes(k), k);
});
