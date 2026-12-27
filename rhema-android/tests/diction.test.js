/* La diction : ce qui est écrit doit être dit comme une personne le dirait. */
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { dire, rhema, nombre } = require('../../rhema/diction.js');
const R = path.join(__dirname, '../../rhema');

test('les nombres s’écrivent comme on les dit', () => {
  for (const [n, t] of [[0, 'zéro'], [1, 'un'], [16, 'seize'], [21, 'vingt et un'], [70, 'soixante-dix'], [71, 'soixante et onze'], [80, 'quatre-vingts'], [81, 'quatre-vingt-un'], [91, 'quatre-vingt-onze'], [99, 'quatre-vingt-dix-neuf'], [100, 'cent'], [117, 'cent dix-sept'], [119, 'cent dix-neuf'], [200, 'deux cents'], [203, 'deux cent trois'], [1000, 'mille'], [3114, 'trois mille cent quatorze'], [80000, 'quatre-vingt mille'], [603550, 'six cent trois mille cinq cent cinquante']])
    assert.equal(nombre(n), t);
});
test('les références s’annoncent', () => {
  for (const [a, b] of [
    ['Josué 1.9', 'Josué, chapitre un, verset neuf'], ['Psaumes 119.105', 'Psaume cent dix-neuf, verset cent cinq'], ['Psaumes 117', 'Psaume cent dix-sept'], ['Psaumes 1 à 3', 'Psaumes un à trois'],
    ['1 Corinthiens 13.4-7', 'première aux Corinthiens, chapitre treize, versets quatre à sept'], ['2 Rois 5', 'deuxième Rois cinq'], ['3 Jean 1', 'troisième de Jean un'],
    ['Aujourd’hui : Genèse 1 à 3, 1 Jean 2.', 'Aujourd’hui: Genèse un à trois, première de Jean deux.'], ['à 07:30', 'à sept heures trente'], ['à 21h', 'à vingt et une heures'],
  ]) assert.equal(dire(a), b, a);
});
test('le nom de Rhema, les guillemets et les espaces', () => {
  assert.equal(dire('Moi, c’est Rhema.'), 'Moi, c’est Réma.');
  assert.equal(dire('«\u00a0Louez l’Éternel\u00a0!\u00a0»'), 'Louez l’Éternel!');
});
test('rien d’imprononçable ne reste, dans toute la Bible', () => {
  for (const d of ['bible', 'versions/darby', 'versions/martin']) for (let l = 1; l <= 66; l++) {
    const f = path.join(R, d, `${l}.json`); if (!fs.existsSync(f)) { assert.notEqual(d, 'bible'); continue; }
    for (const c of JSON.parse(fs.readFileSync(f))) for (const v of c) { const t = dire(v); assert(!/[\d«»()[\]"\u00a0]| {2}/.test(t) && (t || !v), `${d} ${l} : ${t}`); }
  }
});

test('« ils rassurent » n’est pas lu « rassurant »', () => {
  for (const [a, b] of [['Ta houlette et ton bâton me rassurent.', 'Ta houlette et ton bâton me rassure.'], ['Ils étaient là et vinrent souvent.', 'Ils était là et vinre souvent.'], ['Ils tiennent, il tient.', 'Ils tienne, il tient.'],
    ['Un homme violent', 'Un homme violent'], ['Ils violent ma loi', 'Ils viole ma loi'], ['un moment, un serpent, le vent, le Testament', 'un moment, un serpent, le vent, le Testament'], ['Ils aiment et ferment', 'Ils aime et ferme']]) assert.equal(dire(a), b);
});

test('la majuscule au milieu d’un verset n’est pas un nom propre', () => {
  assert.equal(dire('Il restaure mon âme, Il me conduit, A cause de son nom.'), 'Il restaure mon âme, il me conduit, à cause de son nom.');
  assert.equal(dire('A toi, Éternel, Israël chante: L’Éternel est bon.'), 'À toi, Éternel, Israël chante: l’Éternel est bon.');
});

test('hors de la Bible aussi, la ponctuation touche le mot et ouvre une phrase', () => {
  assert.equal(dire('Et toi\u00a0? Écoute\u00a0: c’est beau\u00a0! je cours\u00a0; il vient…'), 'Et toi? Écoute: c’est beau! Je cours; il vient.');
});

test('la voix de Rhema reçoit les mots comme ils se prononcent', () => {
  for (const [a, b] of [['Jean 8.18', 'Jean, chapitre huite, verset dizuite'], ['Psaumes 98.17', 'Psaume quatre-vint-dizuite, verset disse-sept'], ['À 18h, puis à 6h', 'À dizuite heures, puis à size heures'], ['80 ans', 'quatre-vingts ans'], ['Le huitième jour', 'Le huitième jour'],
    ['Achab et Ézéchias, à Jéricho', 'Akab et Ézékiasse, à Jériko'], ['Achetez du vin, Hélas', 'Achetez du vin, Hélas'], ['Ses filles tirèrent au sort le lot de Lot', 'Ses fiyes tirère au sort le lot de Lotte'], ['Abner, Éliézer, Esther', 'Abnère, Éliézère, Estère'], ['1 Rois 8.2, sa face, la surface', 'premier Roi, chapitre huite, verset deux, sa façe, la surface'], ['Premier. Dernier. Aimer', 'Premier. Dernier. Aimer']]) assert.equal(rhema(a), b);
  assert.equal(dire('Jean 8.18'), 'Jean, chapitre huit, verset dix-huit'); // la voix du téléphone, elle, lit le vrai mot
});
test('dans toute la Bible, seule l’écriture change, jamais le nombre de mots', () => {
  for (let l = 1; l <= 66; l++) for (const c of JSON.parse(fs.readFileSync(path.join(R, 'bible', `${l}.json`)))) for (const v of c) assert.equal(rhema(v).split(' ').length, dire(v).split(' ').length, v);
});
