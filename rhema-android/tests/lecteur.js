// Lecteur simulé, partagé par les tests.
const path = require('node:path');
const { Suivi, definirNoms } = require('../../rhema/ecoute.js');
const LISTE = require('../../rhema/bible/noms.json'); definirNoms(LISTE);
const RARES = new Set(LISTE), nu = m => m.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const livre = l => require(path.join(__dirname, `../../rhema/bible/${l}.json`));
const chap = (l, c) => livre(l)[c - 1];
let g = 7; const alea = () => (g = (g * 16807) % 2147483647) / 2147483647;
const BRUIT = 'alors donc bien plus voila comme cette maison grand petit faire aller venir temps homme rouge'.split(' ');
// Imite une transcription : minuscules, sans ponctuation, mots perdus ou déformés, noms propres rares souvent faux.
function transcrire(v, err) {
  return v.split(/[^\p{L}\d’]+/u).filter(Boolean).map((m, i) => {
    const e = RARES.has(nu(m.replace(/^.*’/, ''))) ? Math.max(err, 0.6) : err, r = alea();
    return r < e * 0.4 ? '' : r < e ? BRUIT[Math.floor(alea() * BRUIT.length)] : m.toLowerCase();
  }).filter(Boolean).join(' ');
}
// Lit un chapitre par phrases de `n` versets, puis relit les versets où il manque un mot, comme l'écran le demande.
function lire(vs, { err = 0.03, n = 3, max = 25, partiels = false } = {}) {
  const s = new Suivi(vs); let passes = 0, dits = 0;
  const dire = texte => {
    const t = transcrire(texte, err).split(' '); dits += texte.split(/\s+/).length;
    if (partiels) for (let k = 4; k < t.length; k += 4) s.entendre(t.slice(0, k).join(' '), false);
    s.entendre(t.join(' '), true);
  };
  for (let i = 0; i < vs.length; i += n) dire(vs.slice(i, i + n).join(' '));
  const premier = s.versets.filter((_, i) => !s.complet(i)).length;
  while (!s.fini && passes < max) { passes++; for (let i = 0; i < vs.length; i++) if (!s.complet(i)) { s.vers(i); dire(vs[i]); } }
  return { fini: s.fini, passes, premier, n: vs.length, ratio: dits / vs.join(' ').split(/\s+/).length };
}
module.exports = { livre, chap, transcrire, lire };
