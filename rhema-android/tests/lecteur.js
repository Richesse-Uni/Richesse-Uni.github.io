// Lecteur simulé, partagé par les tests.
const path = require('node:path');
const { Suivi, definirNoms } = require('../../rhema/ecoute.js');
definirNoms(require('../../rhema/bible/noms.json'));
const livre = l => require(path.join(__dirname, `../../rhema/bible/${l}.json`));
const chap = (l, c) => livre(l)[c - 1];
let g = 7; const alea = () => (g = (g * 16807) % 2147483647) / 2147483647;
const BRUIT = 'alors donc bien plus voila comme cette maison grand petit faire aller venir temps homme rouge'.split(' ');
// Imite une transcription : minuscules, sans ponctuation, mots perdus ou déformés, noms propres souvent faux.
function transcrire(v, err) {
  return v.split(/[^\p{L}\d’]+/u).filter(Boolean).map((m, i) => {
    const e = i && /^\p{Lu}/u.test(m) ? Math.max(err, 0.6) : err, r = alea();
    return r < e * 0.4 ? '' : r < e ? BRUIT[Math.floor(alea() * BRUIT.length)] : m.toLowerCase();
  }).filter(Boolean).join(' ');
}
// Lit un chapitre par phrases de `n` versets, avec des résultats partiels cumulatifs, relisant le verset bloqué.
function lire(vs, { err = 0.15, n = 3, max = 6, partiels = true } = {}) {
  const s = new Suivi(vs); let passes = 0, dits = 0;
  while (!s.fini && passes < max) {
    passes++;
    for (let i = s.v; i < vs.length && !s.fini; i += n) {
      const t = transcrire(vs.slice(i, i + n).join(' '), err).split(' '); dits += t.length;
      if (partiels) for (let k = 4; k < t.length; k += 4) s.entendre(t.slice(0, k).join(' '), false);
      s.entendre(t.join(' '), true);
    }
  }
  return { fini: s.fini, passes, v: s.v, n: vs.length, ratio: dits / vs.join(' ').split(/\s+/).length };
}
module.exports = { livre, chap, transcrire, lire };
