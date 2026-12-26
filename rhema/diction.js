/* Diction : prépare un texte écrit pour qu'il soit bien dit à voix haute. Les nombres en toutes lettres, les références comme on les annonce,
   le nom de Rhema comme il se prononce. Sert à la voix de Rhema et à celle du téléphone. Aucun accès au réseau ni à la page. */
'use strict';
const Diction = (() => {
  const UN = 'zéro un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf'.split(' ');
  const DIZ = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante', 'quatre-vingt', 'quatre-vingt'];
  function centaine(n, fin) {
    if (n < 20) return UN[n];
    if (n < 100) {
      const d = Math.floor(n / 10), sur20 = d === 7 || d === 9, u = n % 10 + (sur20 ? 10 : 0);
      if (!u) return DIZ[d] + (d === 8 && fin ? 's' : '');
      return DIZ[d] + ((u === 1 || u === 11) && d < 8 ? ' et ' : '-') + UN[u];
    }
    const c = Math.floor(n / 100), r = n % 100;
    return (c > 1 ? UN[c] + ' ' : '') + 'cent' + (r ? ' ' + centaine(r, fin) : c > 1 && fin ? 's' : '');
  }
  /** 0 à 999 999, en toutes lettres. */
  function nombre(n) {
    if (n < 1000) return centaine(n, true);
    const m = Math.floor(n / 1000), r = n % 1000;
    return (m > 1 ? centaine(m, false) + ' ' : '') + 'mille' + (r ? ' ' + centaine(r, true) : '');
  }
  // « 1 Corinthiens » s'annonce « première aux Corinthiens ».
  const LIVRE = /(^|[^\d.,])([123]) (Samuel|Rois|Chroniques|Corinthiens|Thessaloniciens|Timothée|Pierre|Jean)(?!\p{L})/gu;
  const RANG = { m: ['', 'premier', 'deuxième'], f: ['', 'première', 'deuxième', 'troisième'] };
  const LIEN = { Corinthiens: 'aux ', Thessaloniciens: 'aux ', Timothée: 'à ', Pierre: 'de ', Jean: 'de ' };

  function dire(t) {
    return String(t)
      .replace(/[\u00a0\u202f\s]+/g, ' ')
      .replace(/\brhema\b/gi, 'Réma')
      .replace(LIVRE, (_, a, n, l) => `${a}${RANG[LIEN[l] ? 'f' : 'm'][n] || n} ${LIEN[l] || ''}${l}`)
      .replace(/Psaumes (?=\d+(?! à| et|, \d|\d))/g, 'Psaume ')
      .replace(/(\p{L}+) (\d+)\.(\d+)(?:-(\d+))?/gu, (_, a, c, v, f) => `${a}${a === 'Psaume' ? ' ' : ', chapitre '}${c}, ${f ? `versets ${v} à ${f}` : `verset ${v}`}`)
      .replace(/\b(\d{1,2})(?:(?::| ?h ?)(\d{2})| ?h)(?!\p{L}|\d)/gu, (_, h, m) => `${+h} heure${+h > 1 ? 's' : ''}${+(m || 0) ? ' ' + +m : ''}`)
      .replace(/\b1er\b/g, 'premier').replace(/\b1re\b/g, 'première')
      .replace(/(\d) (?=\d{3}(?!\d))/g, '$1')
      .replace(/\d+/g, n => n.length > 6 ? [...n].map(x => UN[x]).join(' ') : nombre(+n)).replace(/un (heures?)(?!\p{L})/gu, 'une $1')
      .replace(/ ?[«»“”"()[\]] ?/g, ' ').replace(/ ?[–—] ?/g, ', ').replace(/…|\.{3}/g, '.')
      .replace(/ +([,.])/g, '$1').replace(/([,;:.!?]) ?,/g, '$1').replace(/ {2,}/g, ' ').trim();
  }
  return { dire, nombre };
})();
if (typeof module !== 'undefined') module.exports = Diction;
