// Des versets pour essayer la prononciation de Rhema : ceux où Diction.rhema change l'écriture, au plus N par mot.
//   node voix-mots.js [N] > mots.json ; python3 voix-mots.py mots.json <dossier du modèle d'écoute>
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '../../rhema'), D = require(R + '/diction.js'), N = +process.argv[2] || 3, vus = new Map(), liste = [];
for (let l = 1; l <= 66; l++) JSON.parse(fs.readFileSync(`${R}/bible/${l}.json`)).forEach((ch, c) => ch.forEach((v, i) => {
  if (!v || v.length < 50 || v.length > 150) return;
  const a = D.dire(v), b = D.rhema(v); if (a === b) return;
  const A = a.match(/[\p{L}-]+/gu), B = b.match(/[\p{L}-]+/gu); if (A.length !== B.length) return;
  A.forEach((m, k) => { const w = m.toLowerCase(); if (m === B[k] || (vus.get(w) || 0) >= N || (l * 7 + c * 3 + i) % 3) return; vus.set(w, (vus.get(w) || 0) + 1); liste.push([m, a, b, `${l}.${c + 1}.${i + 1}`]); });
}));
const chiffres = ['Jean 8.18', '2 Rois 18.8', 'Psaumes 98.8', 'Matthieu 28.18', 'Psaumes 88.18', 'Luc 8.48', '1 Rois 8.28', 'Actes 28.8'];
for (const r of chiffres) liste.push([/Rois/.test(r) ? 'Rois' : 'huit', D.dire(r) + '. Écoute cette parole.', D.rhema(r) + '. Écoute cette parole.', r]);
console.error(liste.length, 'versets,', vus.size, 'mots'); console.log(JSON.stringify(liste));
