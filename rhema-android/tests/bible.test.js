// Chaque chapitre de la Bible doit pouvoir être validé (réparti sur 4 processus légers).
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
const { livre, lire } = require('./lecteur.js');
if (!isMainThread) {
  const r = [];
  for (let l = 1; l <= 66; l++) livre(l).forEach((vs, i) => { if ((l + i) % 4 === workerData) { const x = lire(vs, { err: 0.12, partiels: false }); r.push([`${l}.${i + 1}`, x.fini, x.ratio]); } });
  parentPort.postMessage(r);
} else {
  const test = require('node:test'), assert = require('node:assert');
  test('toute la Bible est lisible', async () => {
    const tout = (await Promise.all([0, 1, 2, 3].map(k => new Promise((ok, ko) => new Worker(__filename, { workerData: k }).on('message', ok).on('error', ko))))).flat();
    assert.equal(tout.length, 1189);
    const lents = tout.filter(x => x[2] > 1.4).sort((a, b) => b[2] - a[2]);
    console.log('à relire en partie :', lents.length, lents.slice(0, 12).map(x => x[0] + ' x' + x[2].toFixed(1)).join(', '));
    assert.deepEqual(tout.filter(x => !x[1]), []);
    assert.ok(lents.length < 30);
  });
}
