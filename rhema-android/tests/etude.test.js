// Les données d'étude doivent rester alignées sur le texte de la Segond.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '../../rhema'), lire = f => JSON.parse(fs.readFileSync(path.join(R, f)));
const LIVRES = Array.from({ length: 66 }, (_, i) => i + 1), BIBLE = LIVRES.map(l => lire(`bible/${l}.json`));

test('chaque mot d’origine a sa fiche et pointe un vrai mot du verset', () => {
  const lex = lire('etude/lexique.json'); let relies = 0;
  for (const l of LIVRES) {
    const m = lire(`etude/mots-${l}.json`); assert.equal(m.length, BIBLE[l - 1].length);
    m.forEach((c, i) => {
      assert.equal(c.length, BIBLE[l - 1][i].length);
      c.forEach((v, j) => {
        const n = (BIBLE[l - 1][i][j].match(/[\p{L}\p{N}_]+/gu) || []).length;
        for (const [s, k] of v) { assert(lex[(l < 40 ? 'H' : 'G') + s], `${l}.${i + 1}.${j + 1} ${s}`); if (k !== undefined) { relies++; assert(k < n, `${l}.${i + 1}.${j + 1}`); } }
      });
    });
  }
  assert(relies > 250000);
});
test('les références croisées mènent à des versets qui existent', () => {
  for (const l of LIVRES) for (const [r, xs] of Object.entries(lire(`etude/liens-${l}.json`))) {
    const [c, v] = r.split('.'); assert(BIBLE[l - 1][c - 1]?.[v - 1], `${l}.${r}`);
    for (const x of xs) { const [L, C, V] = x.split('-')[0].split('.'); assert(BIBLE[L - 1]?.[C - 1]?.[V - 1], `${l}.${r} -> ${x}`); }
  }
});
test('les autres versions ont les mêmes livres et chapitres', () => {
  for (const ver of ['darby', 'martin']) for (const l of LIVRES) assert.equal(lire(`versions/${ver}/${l}.json`).length, BIBLE[l - 1].length, `${ver} ${l}`);
});
