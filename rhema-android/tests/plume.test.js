// La voix de Rhema sur le site : chaque phrase de la liste est enregistrée, et ses messages sont vraiment dits.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '../../rhema'), P = require(R + '/plume.js'), C = require(R + '/coeur.js'), M = require(R + '/mascotte.js'), LISTE = require('../donnees/voix-site.js');
const lire = f => JSON.parse(fs.readFileSync(path.join(R, f))), LIVRES = lire('bible/index.json'), NOMS = LIVRES.map(x => x[0]), CLES = lire('bible/cles.json'), memo = {};
const index = new Set(lire('voix/index.json')), textes = new Map(LISTE), dire = (t, nom = 'Sam') => P.composer(t, index, nom, NOMS), entendu = r => r.cles.map(k => textes.get(k)).join(' ');
const verset = r => { const [l, c, v] = r.split('.'); return (memo[l] = memo[l] || lire(`bible/${l}.json`))[c - 1][v - 1]; }, titre = r => { const [l, c, v] = r.split('.'); return `${l === '19' ? 'Psaume' : NOMS[l - 1]} ${c}${v ? '.' + v : ''}`; };

test('chaque phrase a son enregistrement, et rien de trop', () => {
  assert.deepEqual([...index].sort(), LISTE.map(x => x[0]).sort(), 'une phrase a changé : refaire les enregistrements avec donnees/voix-site.py');
  const f = fs.readdirSync(R + '/voix').filter(x => x.endsWith('.mp3')).map(x => x.slice(0, -4)).sort(); assert.deepEqual(f, [...index, 'roucoule'].sort());
  for (const k of f) assert(fs.statSync(`${R}/voix/${k}.mp3`).size > 3000, k);
});
test('ni le prénom, ni le chapitre ne la font taire', () => {
  assert.equal(entendu(dire('Coucou, Sam. Je suis contente de te voir.')), 'Coucou. Je suis contente de te voir.');
  assert.equal(entendu(dire('Sam, c’est ton temps de lecture. Aujourd’hui : Genèse 1 à 3. Articule et lis à ton rythme. T’entendre lire t’aide à retenir.')), 'C’est ton temps de lecture. Articule et lis à ton rythme. T’entendre lire t’aide à retenir.');
  assert.match(entendu(dire('Voici une phrase que tu vas lire aujourd’hui, dans 1 Samuel 3. Sauras-tu la repérer ?')), /aujourd’hui\. Sauras-tu/);
  assert.match(entendu(dire('Une phrase de Psaume 23 m’a arrêtée en plein vol. Que se passe-t-il autour ? Va voir.')), /ta lecture/);
  assert.equal(dire('Une phrase jamais enregistrée.').cles.length, 0);
});
test('presque tout ce qu’elle choisit de dire est entendu', () => {
  const buts = Object.keys(M.MOTIFS), freins = Object.keys(M.FREINS), tons = Object.keys(M.TONS), O = { nbChap: l => LIVRES[l - 1][1], nom: l => NOMS[l - 1], resume: c => c.map(titre).join(', ') };
  let total = 0, dites = 0, versets = 0, n = 0; const muettes = new Map();
  for (let i = 0; i < 3000; i++) {
    const j = 20000 + i, l = 1 + i * 7 % 66, chs = [`${l}.${1 + i % LIVRES[l - 1][1]}`], quoi = ['jour', 'jour', 'jour', 'retour', 'premiere', 'lu', 'soir', 'fini', 'serie', 'livre', 'parcours', 'memoire'][i % 12];
    const lus = Array.from({ length: 30 }, (_, k) => k + 1).filter(k => (i * 31 + k * k * 17) % 10 < i % 10).map(k => ({ d: new Date((j - k) * 864e5).toISOString().slice(0, 10), ch: ['1.' + k] }));
    const p = { but: [buts[i % buts.length]], frein: i % 3 ? [freins[i % freins.length]] : [], ton: tons[i % 4], vu: 'x' };
    const c = { jour: j, nom: i % 2 ? 'Sam' : '', ch: titre(chs[0]), chs, sans: 1, serie: M.ETAPES[i % M.ETAPES.length], livre: NOMS[l - 1], faits: C.observer({ lectures: lus, coeur: {} }, j, O) };
    const m = C.message(p, c, quoi, { coeur: {}, lus: new Set(), cles: CLES, titre });
    const t = [m.texte, m.parole, m.ref && `${titre(m.ref)}. ${verset(m.ref)}`].filter(Boolean).map(x => /[.!?…]\s*»?$/.test(x.trim()) ? x : x.replace(/[\s,;:]+$/, '') + '.').join(' ');
    const r = dire(t, c.nom); total += r.total; dites += r.dites; n++; assert(r.cles.length, t);
    if (m.ref) { versets++; assert(r.cles.includes(P.cle(P.phrases(`${titre(m.ref)}. ${verset(m.ref)}`).join(' '))), `verset muet : ${t}`); assert(r.cles.length > 1, t); }
    for (const s of r.tues) muettes.set(s.replace(/\d+/g, '0'), 1);
  }
  assert(versets > 1500); assert(dites / total > .9, `${(100 * dites / total).toFixed(1)} % entendus`);
  if (process.env.DETAIL) console.log((100 * dites / total).toFixed(1), '%', [...muettes.keys()].filter((_, i) => i % 40 === 0));
});
