/* Android 11 est livré avec un moteur web de 2020 (Chrome 83). Une écriture plus récente y empêche tout le fichier d'être lu, et le blocage se retire. Même chose sur le site pour « (?<= » avec un iPhone d'avant 2023. */
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '../../rhema');
const RECENT = [/\(\?<[=!]/, /\|\|=/, /&&=/, /\?\?=/, /\.at\(/, /\.replaceAll\(/, /\.findLast(Index)?\(/, /\.to(Sorted|Reversed|Spliced)\(/, /Object\.(hasOwn|groupBy)\(/, /structuredClone\(/, /Promise\.any\(/, /\bstatic\s*\{/, /\.replaceChildren\(/, /AbortSignal\.(timeout|any)\(/, /randomUUID\(/];
test('pas d’écriture trop récente pour Android 11', () => {
  for (const f of fs.readdirSync(R).filter(f => /\.(js|html)$/.test(f))) fs.readFileSync(path.join(R, f), 'utf8').split('\n').forEach((l, i) => {
    for (const x of RECENT) assert(!x.test(l), `${f}:${i + 1} ${x} ${l.trim().slice(0, 100)}`);
  });
});
