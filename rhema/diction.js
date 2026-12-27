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

  // « Ils rassurent » se dit « rassure », mais la machine lit « rassurant ». On lui écrit le mot comme il se prononce, sauf s'il finit vraiment par « -ant » ou « -ien ».
  const EN_ANT = new Set('absent accident adjacent affluent antécédent apparent ardent argent arpent adolescent cent cinquante-cent client confident conséquent content continent convalescent couvent croissant décent dent différent diligent dissident divergent escient évident éloquent éminent équivalent excellent expédient fervent fréquent gent grandiloquent imminent impatient impénitent impertinent impotent imprudent impudent incident incontinent inconvénient indécent indifférent indigent indolent indulgent influent innocent insolent intelligent intermittent lent mécontent négligent occident onguent opulent orient parent patient pénitent permanent pertinent précédent prééminent présent président prudent récent régent repent ressent sent consent sergent serpent souvent supplément talent torrent transparent turbulent urgent vent violent virulent'.split(' '));
  const MENT_MUET = new Set('acclament affament affirment aiment alarment allument animent arment assomment blasphèment blâment calment chôment clament comblent confirment conforment consomment consument déclament déforment désarment diffament dorment embaument endorment enferment enflamment enrhument entament escriment estiment expriment ferment forment fument germent hument impriment infirment informent nomment oppriment parfument parsèment proclament priment pâment raniment réclament reforment renferment répriment résument sèment suppriment surnomment trament transforment écument'.split(' '));
  // Les mêmes lettres, deux mots : « un homme violent », mais « ils violent ma loi ».
  const DOUBLE = /((?:^|[^\p{L}])(?:ils|elles|qui|se|ne|les) )(violent|couvent|président|excellent|précédent|content|parent|négligent|affluent)(?!\p{L})/giu, VIOLENT = /(^|[^\p{L}])(violent)(?= (?:ma|mes|la|le|les|leur|leurs|ses|son|sa) )/giu;
  // Les vers des psaumes commencent par une majuscule au milieu de la phrase : la machine y voit un nom propre et trébuche. « A cause » est un « à ».
  const MILIEU = /([,;:] )(Et|Je|Ils?|Tu|Car|Voici|Que?|C|Les?|Mais|Qui|La?|J|Pour|Vous|Ainsi|Si|Comme|Ne?|Nous|Qu|De|Quand|Pourquoi|Parce|Ce|Elles?|Mon|Ma|Mes|Tous|Une?|On|Celui|Ceux|Afin|Où|En|Aux?|Des|Du|Dans|Ses|Son|Sa|Sur|Avec|Par|Jusqu|Ton|Ta|Tes|Ni|Sans|Leurs?|D|S|Me|Lorsque?|Avant|Contre|Puisque)(?!\p{L})/gu;
  const verbe = (_, a, m) => a + m.slice(0, -2);
  const muet = m => {
    const w = m.toLowerCase();
    if (/ment$/.test(w) ? !MENT_MUET.has(w) : EN_ANT.has(w) || /[vt]ient$/.test(w) && !/^(châtient|balbutient)$/.test(w)) return m;
    return /aient$/.test(w) ? m.slice(0, -3) + 't' : m.slice(0, -2);
  };

  function dire(t) {
    return String(t)
      .replace(/[\u00a0\u202f\s]+/g, ' ')
      .replace(/\brhema\b/gi, 'Réma')
      .replace(/(^|[^\p{L}])A(?= \p{Ll})/gu, '$1À').replace(/([,;:] )À(?= )/g, '$1à').replace(MILIEU, (_, a, m) => a + m.toLowerCase())
      .replace(DOUBLE, verbe).replace(VIOLENT, verbe).replace(/\p{L}+ent(?!\p{L})/gu, muet)
      .replace(LIVRE, (_, a, n, l) => `${a}${RANG[LIEN[l] ? 'f' : 'm'][n] || n} ${LIEN[l] || ''}${l}`)
      .replace(/Psaumes (?=\d+(?! à| et|, \d|\d))/g, 'Psaume ')
      .replace(/(\p{L}+) (\d+)\.(\d+)(?:-(\d+))?/gu, (_, a, c, v, f) => `${a}${a === 'Psaume' ? ' ' : ', chapitre '}${c}, ${f ? `versets ${v} à ${f}` : `verset ${v}`}`)
      .replace(/\b(\d{1,2})(?:(?::| ?h ?)(\d{2})| ?h)(?!\p{L}|\d)/gu, (_, h, m) => `${+h} heure${+h > 1 ? 's' : ''}${+(m || 0) ? ' ' + +m : ''}`)
      .replace(/\b1er\b/g, 'premier').replace(/\b1re\b/g, 'première')
      .replace(/(\d) (?=\d{3}(?!\d))/g, '$1')
      .replace(/\d+/g, n => n.length > 6 ? [...n].map(x => UN[x]).join(' ') : nombre(+n)).replace(/un (heures?)(?!\p{L})/gu, 'une $1')
      .replace(/ ?[«»“”"()[\]] ?/g, ' ').replace(/ ?[–—] ?/g, ', ').replace(/…|\.{3}/g, '.')
      .replace(/ +([,;:.!?])/g, '$1').replace(/([,;:.!?]) ?,/g, '$1').replace(/([.!?] )(\p{Ll})/gu, (_, a, l) => a + l.toUpperCase()).replace(/ {2,}/g, ' ').trim();
  }

  /* La voix de Rhema se trompe sur certains mots : « huit » s'entend « oui », « Jéricho » finit par « chaud ». On les lui écrit comme ils se prononcent.
     Chaque écriture a été choisie en la faisant lire puis réécouter par deux modèles (donnees/voix-mots.py). La voix du téléphone, elle, reçoit le texte de « dire ». */
  const SONS = Object.assign(Object.create(null), {
    face: 'façe', faces: 'façes', chœur: 'cœur', chœurs: 'cœurs', écho: 'éko', échos: 'ékos', chaos: 'kao', outil: 'outi', outils: 'outis', torrent: 'torrant', torrents: 'torrants', éphod: 'éfode', amer: 'amère', amers: 'amères', festin: 'festain', festins: 'festains',
    fille: 'fiye', filles: 'fiyes', coqs: 'coq', satan: 'satant', jéricho: 'jériko', canaan: 'cana-an', baal: 'bahale', baals: 'bahales', antioche: 'enntioche', achaïe: 'akaï', roboam: 'roboâme', jéroboam: 'jéroboâme', ésaü: 'ésa-u', esther: 'estère', ather: 'atère', jéther: 'jétère', hépher: 'héfère', épher: 'éfère', sépher: 'séfère', nun: 'noune', lot: 'lotte', ézéchiel: 'ézékiel', ézéchias: 'ézékiasse', barnabas: 'barnabasse', joas: 'joasse', naaman: 'nahaman', nachor: 'nakor', jochanan: 'jokanan',
  });
  const NOM_ER = /(^|[^\p{L}])(Abn|As|Hé?b|Éb|Éliéz|Guéz|Jaez|Hadaréz|Hadadéz|Abiéz|Ahiéz|Éz|Guéb|Imm|Gom|Scharets|Kedorlaom|Éd|Éts|Bék|Bets|Schém|Pilnés|Pilés|An|Jets)er(?!\p{L})/gu; // sinon : « gommé », « abné »
  const COMME = (m, s) => /^\p{Lu}/u.test(m) ? s[0].toUpperCase() + s.slice(1) : s;
  const rhema = t => sons(dire(t));
  function sons(t) {
    return t
      .replace(/(^|[^\p{L}])Rois(?!\p{L})/gu, '$1Roi').replace(/quatre-vingt-/g, 'quatre-vint-')
      .replace(/\p{L}+/gu, m => { const s = SONS[m.toLowerCase()]; return s && (m !== 'lot') ? COMME(m, s) : m; })
      .replace(/(\p{L}+[iï])as(?!\p{L})/gu, (m, a) => /^\p{Lu}/u.test(m) ? a + 'asse' : m)
      .replace(/(^|[^\p{L}])(Jo)?([Aa])ch(?=(?:ab|az|azia|ija|itophel|ikam|imaats|imélec|ithub|inoam)(?!\p{L}))/gu, '$1$2$3k')
      .replace(NOM_ER, '$1$2ère').replace(/(^|[^\p{L}])(Zér|Tér|Karé|Zéb|Pék|Jo|Schél|Tappu|Mano)ach(?!\p{L})/gu, '$1$2ak')
      .replace(/([Dd])ix-sept(?!\p{L})/gu, '$1isse-sept').replace(/([Dd])ix-huit(?!\p{L})/gu, '$1izuite').replace(/(^|[^\p{L}])([Hh])uit(?!\p{L})/gu, '$1$2uite')
      .replace(/(^|[^\p{L}])([SsDd]i)x(?= (?:heure|an|homme|enfant|autre)s?(?!\p{L}))/gu, '$1$2ze').replace(/(^|[^\p{L}])([Dd]i)x-neuf/gu, '$1$2ze-neuf');
  }
  return { dire, rhema, sons, nombre };
})();
if (typeof module !== 'undefined') module.exports = Diction;
