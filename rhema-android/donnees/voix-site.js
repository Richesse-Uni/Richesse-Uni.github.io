// Tout ce que Rhema peut dire sur le site : la liste des enregistrements à faire, pour voix.py.
//   node voix-site.js > phrases.json     [[nom du fichier, texte, texte écrit comme il se prononce], …]
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '../../rhema');
const M = require(R + '/mascotte.js'), C = require(R + '/coeur.js'), D = require(R + '/diction.js'), P = require(R + '/plume.js'), SU = require(R + '/sujets.js'), H = require(R + '/histoires.js');
const lire = f => JSON.parse(fs.readFileSync(`${R}/${f}`)), LIVRES = lire('bible/index.json'), CLES = lire('bible/cles.json'), memo = {};
const VIDE = '§'; // ce qui dépend de la personne : la phrase entière est laissée de côté
const textes = new Set();
const ajouter = t => { let g = []; const poser = () => { if (g.length) textes.add(g.join(' ')); g = []; }; for (const p of P.phrases(t)) if (p.includes(VIDE)) poser(); else g.push(p); poser(); };
const remplir = (t, o = {}) => t.replace(/\{(\w+)\}/g, (_, k) => k === 'n' ? '' : o[k] ?? VIDE);

for (const quoi in M.DIRE) for (const l of Object.values(M.DIRE[quoi])) for (const t of l) for (const serie of t.includes('{serie}') ? M.ETAPES : [0]) ajouter(remplir(t, { serie }));
for (const x of Object.values(M.MOTIFS)) x[2].forEach(ajouter);
for (const x of Object.values(M.FREINS)) ajouter(x[2]);
for (const x of M.REPONSES) if (x[2]) ajouter(x[2]);
ajouter(M.message({}, { jour: 0 }, 'connaissance').texte);
for (const t of C.ANNONCES) ajouter(P.simplifier(t.replace('{chap}', 'Genèse 1'), '', ['Genèse']));

// Ses remarques : on lui montre toutes sortes de lecteurs.
const J = 20000, date = j => new Date(j * 864e5).toISOString().slice(0, 10), O = { nbChap: l => l === 1 ? 5 : 90, nom: () => VIDE, resume: () => VIDE };
const voir = (S, j = J) => C.observer({ lectures: [], coeur: {}, ...S }, j, O).forEach(f => Object.values(f.dire).forEach(ajouter));
const lus = (l, j = J) => l.map(k => ({ d: date(j - k), ch: ['19.1'] })), suite = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
for (let n = 5; n <= 60; n++) voir({ lectures: lus(suite(1, n)) });
for (let j = J; j < J + 7; j++) voir({ lectures: lus(suite(1, 34).filter(k => k % 7), j) }, j);
for (let a = 0; a <= 6; a++) for (let b = 0; b <= 7; b++) voir({ lectures: lus([...suite(1, a), ...suite(8, 7 + b), 20]) });
voir({ lectures: lus([1, 9]) }); voir({ coeur: { sortie: J - 1 } }); for (const x of ['compris', 'concentration']) voir({ lectures: lus([1]), coeur: { apres: [J - 1, x] } });
for (let k = 2; k <= 4; k++) voir({ lectures: suite(1, k).map(c => ({ d: date(J - 1), ch: ['1.' + c] })) });
voir({ lectures: lus([1]), encours: { ch: ['1.1', '1.2'], i: 1, rdv: 'r' } });

// Les phrases écrites dans les pages.
const app = fs.readFileSync(R + '/app.js', 'utf8'), comp = fs.readFileSync(R + '/compagne.js', 'utf8'), etude = fs.readFileSync(R + '/etude.js', 'utf8');
const liste = (s, nom, a, b) => { const i = s.indexOf(`const ${nom} = ${a}`), t = s.slice(i + `const ${nom} = `.length, s.indexOf(`\n${b};`, i) + 1 + b.length); return new Function('VERSETS_JOUR', 'return ' + t)(+app.match(/VERSETS_JOUR = (\d+)/)[1]); };
[...liste(app, 'CONSEILS', '[', ']'), ...Object.values(liste(comp, 'VIDES', '{', '}'))].forEach(ajouter);
for (const s of [app, comp, etude]) for (const m of s.matchAll(/texte: (?:'([^'\n]+)'|`([^`\n]*?)`(?= \}))/g)) ajouter((m[1] || m[2]).replace(/\$\{S\.nom \? ', ' \+ S\.nom : ''\}/g, '').replace(/\$\{[^}]*\}/g, VIDE));
const mots = comp.match(/const mots = (p\.debut.*);\n/)[1]; for (const m of mots.matchAll(/'([^'\n]+[.!?])'|`([^`\n]+)`/g)) ajouter((m[1] || m[2]).replace(/\$\{[^}]*\}/g, VIDE));
ajouter(P.simplifier(`Sam, c’est ton temps de lecture. ${VIDE}.`, 'Sam'));

// Ses versets : ses mots, puis la référence et le texte. Et la phrase choisie dans chaque chapitre.
const verset = r => { const [l, c, v] = r.split('.').map(Number); return (memo[l] ||= lire(`bible/${l}.json`))[c - 1][v - 1]; };
const fini = x => /[.!?…]\s*»?$/.test(x.trim()) ? x : x.replace(/[\s,;:]+$/, '') + '.'; // comme aVoix, dans compagne.js
const refs = new Set(Object.values(CLES).flatMap((l, i) => l.map((v, c) => v && `${Object.keys(CLES)[i]}.${c + 1}.${v}`)).filter(Boolean));
for (const [, l] of Object.values(C.THEMES)) for (const f of l) { ajouter(f.parole); refs.add(f.ref); }
for (const s of Object.values(SU.TOUS)) { ajouter(s.accueil); for (const f of s.versets) { ajouter(f.parole); refs.add(f.ref); } }
// Les histoires : ce qu'elle en dit, ses questions, ce qu'elle explique, et les personnages.
const recits = fs.readFileSync(R + '/recits.js', 'utf8'), { BRAVO, AUTRE, motScore } = new Function(recits.match(/^const BRAVO = .*$/m)[0] + recits.match(/^const motScore = .*$/m)[0] + 'return { BRAVO, AUTRE, motScore }')();
for (const h of H.TOUTES) { ajouter(h.dit); ajouter(h.toi); for (const q of h.q) { ajouter(q.q); ajouter(q.e); } }
for (const x of Object.values(H.PERSOS)) ajouter(x[1]);
[...BRAVO, ...AUTRE, 'Maintenant, une question rien que pour toi.', 'Voici une histoire de la Bible pour toi.', 'Voici ton histoire du jour.', 'Lis-la à voix haute, à ton rythme : je t’écoute.', 'À la fin, ton téléphone se débloque.'].forEach(ajouter);
for (const n of new Set(H.TOUTES.map(h => h.q.length))) for (let b = 0; b <= n; b++) ajouter(motScore(b, n));
for (const r of refs) { const [l, c, v] = r.split('.').map(Number); ajouter(fini(`${l === 19 ? 'Psaume' : LIVRES[l - 1][0]} ${c}.${v}. ${verset(r)}`)); }

// Seuls, des mots trop courts (« Tu viens ? ») sont mal articulés : ils restent écrits.
const l = [...textes].filter(t => t.length >= 25).map(t => [P.cle(t), t]);
if (new Set(l.map(x => x[0])).size !== new Set(l.map(x => x[1].toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim())).size) throw new Error('deux phrases ont le même nom de fichier');
module.exports = [...new Map(l)];
if (require.main === module) console.log(JSON.stringify(module.exports.map(([k, t]) => [k, t, D.sons(t)])));
