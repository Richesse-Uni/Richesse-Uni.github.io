// Fusion des données entre deux téléphones : node --test rhema-android/tests/
const test = require('node:test'), assert = require('node:assert');
const { fusion, extraire, pareil } = require('../../rhema/compte.js');
const S = o => extraire({ nom: 'A', pret: true, rdvs: [{ id: 'r1', h: '06:00', n: 3, j: [1] }], pos: [1, 4], lectures: [], journal: [], notes: [], retenus: [], marques: {}, tags: {}, vue: { taille: 19 }, encours: { ch: [] }, arme: true, voixOk: true, ...o });
const L = (t, ch) => ({ t, d: '2026-01-01', ch: [ch], rdv: 'r1' }), J = (n, o) => ({ id: 'j' + n, d: '2026-01-01', ch: ['1.1'], compris: '', rhema: '', pas: '', ...o });

test('ce qui dépend du téléphone ne part pas', () => { const e = S({}); for (const k of ['encours', 'arme', 'voixOk']) assert.ok(!(k in e)); });
test('deux téléphones hors ligne : les lectures et les notes des deux côtés restent', () => {
  const b = S({ lectures: [L(1, '1.1')], journal: [J(1)] });
  const r = fusion(b, S({ lectures: [L(1, '1.1'), L(3, '1.3')], journal: [J(3), J(1)] }), S({ lectures: [L(1, '1.1'), L(2, '1.2')], journal: [J(2), J(1)] }));
  assert.deepEqual(r.lectures.map(x => x.t), [1, 2, 3]); assert.deepEqual(r.journal.map(x => x.id), ['j3', 'j2', 'j1']);
});
test('la même note modifiée des deux côtés garde les deux textes, champ par champ', () => {
  const r = fusion(S({ journal: [J(1)] }), S({ journal: [J(1, { compris: 'ici', rhema: 'R' })] }), S({ journal: [J(1, { compris: 'là-bas', pas: 'P' })] }));
  assert.deepEqual(r.journal, [J(1, { compris: 'ici\n\nlà-bas', rhema: 'R', pas: 'P' })]);
});
test('une suppression passe d’un téléphone à l’autre, sauf si l’autre a modifié', () => {
  const n = { id: 'n1', v: ['1.1.1'], t: 'a', d: '2026-01-01' }, b = S({ notes: [n], marques: { '1.1.1': 1, '1.1.2': 2 } });
  assert.deepEqual(fusion(b, S({ marques: { '1.1.1': 1 } }), b).notes, []); assert.deepEqual(fusion(b, S({ marques: { '1.1.1': 1 } }), b).marques, { '1.1.1': 1 });
  assert.equal(fusion(b, S({}), S({ notes: [{ ...n, t: 'ab' }] })).notes[0].t, 'ab');
});
test('versets retenus : dates et étapes ne se collent pas comme du texte', () => {
  const x = { r: '1.1.1', d: '2026-01-01', b: 0, p: '2026-01-01' };
  assert.deepEqual(fusion(S({ retenus: [x] }), S({ retenus: [{ ...x, b: 1, p: '2026-01-02' }] }), S({ retenus: [{ ...x, b: 2, p: '2026-01-04' }] })).retenus, [{ ...x, b: 1, p: '2026-01-02' }]);
});
test('nouveau téléphone : les réglages du compte passent devant, ses notes à lui s’ajoutent', () => {
  const r = fusion(null, S({ nom: '', pos: [1, 1], rdvs: [], notes: [{ id: 'n9', v: ['1.1.1'], t: 'x', d: '2026-01-02' }] }), S({ nom: 'Léa', pos: [5, 2] }));
  assert.equal(r.nom, 'Léa'); assert.deepEqual(r.pos, [5, 2]); assert.equal(r.rdvs.length, 1); assert.equal(r.notes.length, 1);
});
test('réglage changé d’un seul côté, et fusion stable', () => {
  const b = S({}), i = S({ pos: [1, 7] }), l = S({ rdvs: [{ id: 'r2', h: '20:00', n: 1, j: [0] }] }), r = fusion(b, i, l);
  assert.deepEqual(r.pos, [1, 7]); assert.equal(r.rdvs[0].id, 'r2'); assert.ok(pareil(fusion(r, r, r), r)); assert.ok(pareil(fusion(b, r, l), r));
});
test('mots surlignés : les deux téléphones s’ajoutent, un effacement passe, une ancienne version de l’appli n’efface rien', () => {
  const k = 'lsg|43.3.16', b = S({ traits: { [k]: { 1: 5, 2: 3 } } });
  assert.deepEqual(fusion(b, S({ traits: { [k]: { 1: 5, 2: 3, 7: 1 } } }), S({ traits: { [k]: { 2: 3, 9: 2 } } })).traits, { [k]: { 2: 3, 7: 1, 9: 2 } });
  assert.deepEqual(fusion(b, b, S({})).traits, b.traits); assert.equal(fusion(S({ photo: 'x' }), S({ photo: 'x' }), S({})).photo, 'x');
});
