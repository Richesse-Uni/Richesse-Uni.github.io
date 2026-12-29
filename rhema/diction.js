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
  /** Jusqu'à 999 999 999, en toutes lettres. */
  function nombre(n) {
    if (n >= 1e6) { const m = Math.floor(n / 1e6), r = n % 1e6; return `${centaine(m, true)} million${m > 1 ? 's' : ''}${r ? ' ' + nombre(r) : ''}`; }
    if (n < 1000) return centaine(n, true);
    const m = Math.floor(n / 1000), r = n % 1000;
    return (m > 1 ? centaine(m, false) + ' ' : '') + 'mille' + (r ? ' ' + centaine(r, true) : '');
  }
  /** « 3e » se dit « troisième ». */
  function rang(n, fem) {
    if (n === 1) return fem ? 'première' : 'premier';
    return nombre(n).replace(/s$/, m => /trois$/.test(nombre(n)) ? m : '').replace(/cinq$/, 'cinqu').replace(/neuf$/, 'neuv').replace(/(e)$/, '') + 'ième';
  }
  const romain = r => { const V = { I: 1, V: 5, X: 10 }; let n = 0; for (let i = 0; i < r.length; i++) n += V[r[i]] < (V[r[i + 1]] || 0) ? -V[r[i]] : V[r[i]]; return n; };
  const ROMAIN = '(?=[IVX])X{0,3}(?:IX|IV|V?I{0,3})'; // sans L ni C : « Le » et « Ce » sont des mots

  // Ce que l'on abrège à l'écrit, mais jamais à l'oral.
  const LIVRES = 'Genèse Exode Lévitique Nombres Deutéronome Josué Juges Ruth Samuel Rois Chroniques Esdras Néhémie Esther Job Psaumes? Proverbes Ecclésiaste Cantique Ésaïe Jérémie Lamentations Ézéchiel Daniel Osée Joël Amos Abdias Jonas Michée Nahum Habacuc Sophonie Aggée Zacharie Malachie Matthieu Marc Luc Jean Actes Romains Corinthiens Galates Éphésiens Philippiens Colossiens Thessaloniciens Timothée Tite Philémon Hébreux Jacques Pierre Jude Apocalypse'.split(' ').join('|');
  const COURT = { Gn: 'Genèse', Gen: 'Genèse', Ex: 'Exode', Lv: 'Lévitique', Lev: 'Lévitique', Nb: 'Nombres', Dt: 'Deutéronome', Deut: 'Deutéronome', Jos: 'Josué', Jg: 'Juges', Rt: 'Ruth', S: 'Samuel', Sam: 'Samuel', R: 'Rois', Ch: 'Chroniques', Chr: 'Chroniques', Esd: 'Esdras', Né: 'Néhémie', Est: 'Esther', Jb: 'Job', Ps: 'Psaumes', Pr: 'Proverbes', Prov: 'Proverbes', Ec: 'Ecclésiaste', Ct: 'Cantique', És: 'Ésaïe', Es: 'Ésaïe', Jr: 'Jérémie', Jér: 'Jérémie', Lm: 'Lamentations', Ez: 'Ézéchiel', Éz: 'Ézéchiel', Dn: 'Daniel', Dan: 'Daniel', Os: 'Osée', Jl: 'Joël', Am: 'Amos', Mi: 'Michée', Ha: 'Habacuc', So: 'Sophonie', Ag: 'Aggée', Za: 'Zacharie', Ml: 'Malachie', Mt: 'Matthieu', Matt: 'Matthieu', Mc: 'Marc', Lc: 'Luc', Jn: 'Jean', Ac: 'Actes', Rm: 'Romains', Ro: 'Romains', Rom: 'Romains', Co: 'Corinthiens', Cor: 'Corinthiens', Ga: 'Galates', Gal: 'Galates', Ep: 'Éphésiens', Ép: 'Éphésiens', Ph: 'Philippiens', Phil: 'Philippiens', Col: 'Colossiens', Th: 'Thessaloniciens', Tm: 'Timothée', Tim: 'Timothée', Tt: 'Tite', Phm: 'Philémon', Hé: 'Hébreux', He: 'Hébreux', Héb: 'Hébreux', Jc: 'Jacques', Jac: 'Jacques', P: 'Pierre', Pi: 'Pierre', Ap: 'Apocalypse', Apoc: 'Apocalypse' };
  const ABREGE = new RegExp(`(^|[^\\p{L}])(${Object.keys(COURT).sort((a, b) => b.length - a.length).join('|')})\\.? ?(?=\\d{1,3}[.:]\\d)`, 'gu'), HEURE_NON = new RegExp(`((?:${LIVRES}) \\d{1,3}):(?=\\d)`, 'g');
  const MOIS = 'janvier février mars avril mai juin juillet août septembre octobre novembre décembre'.split(' ');
  const UNITE = { km: 'kilomètre', m: 'mètre', cm: 'centimètre', kg: 'kilo', g: 'gramme', min: 'minute', '€': 'euro', '%': 'pour cent' };
  const FEM = '(?=(?: \\p{L}+)? (?:fois|semaines?|années?|minutes?|secondes?|pages?|nuits?|personnes?|églises?|lectures?|phrases?|femmes?|filles?|brebis|villes?|coudées?|paroles?|choses?)(?!\\p{L}))';
  const UNE = new RegExp(`(^|[^\\p{L}])((?:\\p{L}+-)*(?:\\p{L}+ et )?un)${FEM}`, 'gu');
  /** Remet en toutes lettres ce qui est abrégé, et change en pause ce qui se voit sans s'entendre : un retour à la ligne, une puce. */
  function deplier(t) {
    return t
      .replace(/\r/g, '').replace(/(^|\n)[ \t]*[-–—•*][ \t]+/g, '$1').replace(/([^\s.!?:;,…])([ \u00a0]*[»”"]?)[ \t]*\n\s*/g, '$1$2. ')
      .replace(/(?:\p{Extended_Pictographic}|[\u200d\ufe0f\u{1f3fb}-\u{1f3ff}])+/gu, '').replace(/(\p{L})'(?=\p{L})/gu, '$1’')
      .replace(/[\u00a0\u202f\s]+/g, ' ')
      .replace(/([!?])(?: ?[!?])+/g, (m, a) => /\?/.test(m) ? '?' : a)
      .replace(/(^|[^\p{L}])(\p{Lu}{4,})(?!\p{L})/gu, (m, a, x) => new RegExp(`^${ROMAIN}$`).test(x) ? m : a + x[0] + x.slice(1).toLowerCase())
      .replace(/(^|[^\p{L}])av\. J\.-C\./gu, '$1avant Jésus-Christ').replace(/(^|[^\p{L}])apr?\. J\.-C\./gu, '$1après Jésus-Christ').replace(/J\.-C\.(?= \p{Lu}|$)/gu, 'Jésus-Christ.').replace(/J\.-C\./g, 'Jésus-Christ')
      .replace(/(^|[^\p{L}])M\. (?=\p{Lu})/gu, '$1monsieur ').replace(/(^|[^\p{L}])Mme(?!\p{L})/gu, '$1madame').replace(/(^|[^\p{L}])Mlle(?!\p{L})/gu, '$1mademoiselle').replace(/(^|[^\p{L}])St(e?)[ -](?=\p{Lu})/gu, (_, a, e) => `${a}saint${e} `)
      .replace(/(^|[^\p{L}])etc(?:\.|…|(?!\p{L}))(?= \p{Lu}|$)/gu, '$1et cétéra.').replace(/(^|[^\p{L}])etc(?:\.|…|(?!\p{L}))/gu, '$1et cétéra').replace(/(^|[^\p{L}])p\. ?ex\./gu, '$1par exemple').replace(/(^|[^\p{L}])cf\.? /giu, '$1voir ')
      .replace(/(^|[^\p{L}])(?:chap|ch)\. ?(?=\d)/giu, '$1chapitre ').replace(/(^|[^\p{L}])vv?\. ?(?=\d+ ?[-–à])/gu, '$1versets ').replace(/(^|[^\p{L}])v\. ?(?=\d)/gu, '$1verset ').replace(/(^|[^\p{L}])[nN]° ?(?=\d)/gu, '$1numéro ')
      .replace(/(versets \d+) ?[-–] ?(?=\d)/g, '$1 à ').replace(ABREGE, (_, a, x) => `${a}${COURT[x]} `).replace(HEURE_NON, '$1.')
      .replace(/(^|[^\d/])(\d{1,2})\/(\d{1,2})\/(\d{4})(?![\d/])/g, (m, a, j, k, n) => MOIS[k - 1] ? `${a}${+j === 1 ? '1er' : +j} ${MOIS[k - 1]} ${n}` : m)
      .replace(/(\p{L})\/(?=\p{L})/gu, '$1 ou ').replace(/ou ou(?!\p{L})/gu, 'ou').replace(/ & /g, ' et ')
      .replace(new RegExp(`(^|[^\\p{L}])(${ROMAIN})(?:e|ème)(?!\\p{L})`, 'gu'), (m, a, r) => r ? a + rang(romain(r)) : m).replace(new RegExp(`(\\p{Lu}\\p{Ll}+ )(?=[IVX]{2})(${ROMAIN})(?![\\p{L}’])`, 'gu'), (_, a, r) => a + nombre(romain(r)))
      .replace(/(^|\D)1(?:re|ère)(?!\p{L})/gu, '$1première').replace(/(^|[^\d.,])(\d{1,3})(?:e|è|ème|eme|ième)(?!\p{L})/gu, (_, a, n) => a + rang(+n))
      .replace(/(\d) ?(km|cm|kg|min|m|g|€|%)(?![\p{L}\d’])/gu, (_, n, u) => `${n} ${UNITE[u]}${u === '%' ? '' : 's'}`).replace(/(^|[^\d.,])([01]) (kilomètre|mètre|centimètre|kilo|gramme|minute|euro)s/g, (_, a, n, u) => `${a}${n === '1' && u === 'minute' ? 'une' : n} ${u}`);
  }

  // « 1 Corinthiens » s'annonce « première aux Corinthiens ».
  const LIVRE = /(^|[^\d.,])([123]) (Samuel|Rois|Chroniques|Corinthiens|Thessaloniciens|Timothée|Pierre|Jean)(?!\p{L})/gu;
  const RANG = { m: ['', 'premier', 'deuxième'], f: ['', 'première', 'deuxième', 'troisième'] };
  const LIEN = { Corinthiens: 'aux ', Thessaloniciens: 'aux ', Timothée: 'à ', Pierre: 'de ', Jean: 'de ' };

  // « Ils rassurent » se dit « rassure », mais la machine lit « rassurant ». On lui écrit le mot comme il se prononce, sauf s'il finit vraiment par « -ant » ou « -ien ».
  const EN_ANT = new Set('absent accident adjacent affluent antécédent apparent ardent argent arpent adolescent cent cinquante-cent client confident conséquent content continent convalescent couvent croissant décent dent différent diligent dissident divergent escient évident éloquent éminent équivalent excellent expédient fervent fréquent gent grandiloquent imminent impatient impénitent impertinent impotent imprudent impudent incident incontinent inconvénient indécent indifférent indigent indolent indulgent influent innocent insolent intelligent intermittent lent mécontent négligent occident onguent opulent orient parent patient pénitent permanent pertinent précédent prééminent présent président prudent récent régent repent ressent sent consent sergent serpent souvent supplément talent torrent transparent turbulent urgent vent violent virulent abstinent accent adhérent afférent agent ambivalent astringent auvent avent bivalent chiendent coefficient cohérent coïncident compétent concupiscent concurrent confluent conscient contingent contrevent convent convergent corpulent décadent déférent déficient déliquescent détergent dolent effervescent efficient effluent émergent émollient entregent évanescent évent excédent excipient féculent fluorescent gradient immanent incandescent incohérent incompétent inconscient inconséquent ingrédient inhérent insurgent latent luminescent omnipotent omniprésent omniscient paravent patent phosphorescent polyvalent pourcent préadolescent prescient proéminent pubescent purulent récipient récurrent référent relent rémanent résilient réticent sanguinolent somnolent strident subconscient subséquent succulent supercontinent tangent trident truculent florent kent laurent lorient vincent'.split(' '));
  const MENT_MUET = new Set('acclament affament affirment aiment alarment allument animent arment assomment blasphèment blâment calment chôment clament comblent confirment conforment consomment consument déclament déforment désarment diffament dorment embaument endorment enferment enflamment enrhument entament escriment estiment expriment ferment forment fument germent hument impriment infirment informent nomment oppriment parfument parsèment proclament priment pâment raniment réclament reforment renferment répriment résument sèment suppriment surnomment trament transforment écument abiment abîment accoutument amalgament arriment assument brument charment compriment crament déciment dénomment dépriment désinforment embrument enfument enthousiasment enveniment essaiment exclament exhument filment friment gomment intiment lament légitiment liment miment performent périment plument présument programment rallument rament réaffirment réaniment referment réforment renomment riment rythment slaloment somment subliment surestiment triment'.split(' '));
  // Les mêmes lettres, deux mots : « un homme violent », mais « ils violent ma loi ».
  const DOUBLE = /((?:^|[^\p{L}])(?:ils|elles|qui|se|ne|les) )(violent|couvent|président|excellent|précédent|content|parent|négligent|affluent|convergent|divergent|émergent|somnolent|coïncident|influent|insurgent|équivalent)(?!\p{L})/giu, VIOLENT = /(^|[^\p{L}])(violent)(?= (?:ma|mes|la|le|les|leur|leurs|ses|son|sa) )/giu;
  // Les vers des psaumes commencent par une majuscule au milieu de la phrase : la machine y voit un nom propre et trébuche. « A cause » est un « à ».
  const MILIEU = /([,;:] )(Et|Je|Ils?|Tu|Car|Voici|Que?|C|Les?|Mais|Qui|La?|J|Pour|Vous|Ainsi|Si|Comme|Ne?|Nous|Qu|De|Quand|Pourquoi|Parce|Ce|Elles?|Mon|Ma|Mes|Tous|Une?|On|Celui|Ceux|Afin|Où|En|Aux?|Des|Du|Dans|Ses|Son|Sa|Sur|Avec|Par|Jusqu|Ton|Ta|Tes|Ni|Sans|Leurs?|D|S|Me|Lorsque?|Avant|Contre|Puisque)(?!\p{L})/gu;
  const verbe = (_, a, m) => a + m.slice(0, -2);
  const muet = m => {
    const w = m.toLowerCase();
    if (/ment$/.test(w) ? !MENT_MUET.has(w) : EN_ANT.has(w) || /[vt]ient$/.test(w) && !/^(châtient|balbutient)$/.test(w)) return m;
    return /aient$/.test(w) ? m.slice(0, -3) + 't' : m.slice(0, -2);
  };

  function dire(t) {
    return deplier(String(t))
      .replace(/\brhema\b/gi, 'Réma')
      .replace(/(^|[^\p{L}])A(?= \p{Ll})/gu, '$1À').replace(/([,;:] )À(?= )/g, '$1à').replace(MILIEU, (_, a, m) => a + m.toLowerCase())
      .replace(DOUBLE, verbe).replace(VIOLENT, verbe).replace(/\p{L}+ent(?!\p{L})/gu, muet)
      .replace(LIVRE, (_, a, n, l) => `${a}${RANG[LIEN[l] ? 'f' : 'm'][n] || n} ${LIEN[l] || ''}${l}`)
      .replace(/Psaumes (?=\d+(?! à| et|, \d|\d))/g, 'Psaume ')
      .replace(/(\p{L}+) (\d+)\.(\d+)(?:[-–](\d+))?((?:, ?\d+(?:[-–]\d+)?(?![.\d]))*)/gu, (_, a, c, v, f, l) => {
        const s = l.split(',').slice(1).map(x => x.trim().replace(/[-–]/, ' à ')), d = s.pop(); // « 3.16,18 » : versets 16 et 18
        return `${a}${a === 'Psaume' ? ' ' : ', chapitre '}${c}, verset${f || d ? 's' : ''} ${v}${f ? ` à ${f}` : ''}${s.map(x => ', ' + x).join('')}${d ? ` et ${d}` : ''}`;
      })
      .replace(/\b(\d{1,2})(?:(?::| ?h ?)(\d{2})| ?h)(?!\p{L}|\d)/gu, (_, h, m) => `${+h} heure${+h > 1 ? 's' : ''}${+(m || 0) ? ' ' + +m : ''}`)
      .replace(/\b1er\b/g, 'premier').replace(/\b1re\b/g, 'première')
      .replace(/(\d) (?=\d{3}(?!\d))/g, '$1')
      .replace(/(\d+)[,.](\d{1,3})(?!\d)/g, (_, a, b) => `${a} virgule ${b.replace(/^0+(?=\d)/, z => 'zéro '.repeat(z.length))}`)
      .replace(/\d+/g, n => n.length > 9 ? [...n].map(x => UN[x]).join(' ') : nombre(+n)).replace(/un (heures?)(?!\p{L})/gu, 'une $1').replace(UNE, '$1$2e')
      .replace(/ ?[«»“”"()[\]] ?/g, ' ').replace(/ ?[–—] ?/g, ', ').replace(/…|\.{3}/g, '.')
      .replace(/ +([,;:.!?])/g, '$1').replace(/([,;:.!?]) ?,/g, '$1').replace(/([.!?] )(\p{Ll})/gu, (_, a, l) => a + l.toUpperCase()).replace(/ {2,}/g, ' ').trim();
  }

  /* La voix de Rhema se trompe sur certains mots : « huit » s'entend « oui », « Jéricho » finit par « chaud ». On les lui écrit comme ils se prononcent.
     Chaque écriture a été choisie en la faisant lire puis réécouter par deux modèles (donnees/voix-mots.py). La voix du téléphone, elle, reçoit le texte de « dire ». */
  const SONS = Object.assign(Object.create(null), {
    face: 'façe', faces: 'façes', chœur: 'cœur', chœurs: 'cœurs', écho: 'éko', échos: 'ékos', chaos: 'kao', outil: 'outi', outils: 'outis', torrent: 'torrant', torrents: 'torrants', éphod: 'éfode', amer: 'amère', amers: 'amères', festin: 'festain', festins: 'festains',
    fille: 'fiye', filles: 'fiyes', coqs: 'coq', satan: 'satant', jéricho: 'jériko', canaan: 'cana-an', baal: 'bahale', baals: 'bahales', antioche: 'enntioche', achaïe: 'akaï', roboam: 'roboâme', jéroboam: 'jéroboâme', ésaü: 'ésa-u', esther: 'estère', ather: 'atère', jéther: 'jétère', hépher: 'héfère', épher: 'éfère', sépher: 'séfère', nun: 'noune', lot: 'lotte', ézéchiel: 'ézékiel', ézéchias: 'ézékiasse', barnabas: 'barnabasse', joas: 'joasse', naaman: 'nahaman', nachor: 'nakor', jochanan: 'jokanan',
    maïs: 'ma-ïsse', fief: 'fièfe', fiefs: 'fièfes', tram: 'trame', trams: 'trames', chienne: 'chiène', chiennes: 'chiènes', daim: 'dain', daims: 'dains', deniers: 'deniés', habacuc: 'abakuk', zacharie: 'zakari', saül: 'sa-ule', dan: 'dane',
    oignon: 'ognon', oignons: 'ognons', ennuyeux: 'ennui-yeux', ennuyeuse: 'ennui-yeuse', yaourt: 'ya-ourte', yaourts: 'ya-ourtes', steak: 'stèk', steaks: 'stèks', poney: 'ponet', poneys: 'ponets', villa: 'vila', villas: 'vilas', mail: 'mèl', mails: 'mèls', jazz: 'djaze',
    archange: 'arkange', archanges: 'arkanges', orchestre: 'orkestre', orchestres: 'orkestres', choral: 'koral', chorale: 'korale', chorales: 'korales', chaotique: 'kaotique', chaotiques: 'kaotiques', archéologue: 'arkéologue', archéologues: 'arkéologues', archéologie: 'arkéologie', archéologique: 'arkéologique', tychique: 'tikique', nabuchodonosor: 'nabukodonosor', chaldée: 'kaldée', chaldéen: 'kaldéen', chaldéens: 'kaldéens', chorazin: 'korazin', cham: 'came', achan: 'akan',
    porc: 'pore', porcs: 'pores', bœufs: 'beus', œufs: 'eux', nerf: 'nère', nerfs: 'nères', cerf: 'cère', cerfs: 'cères', clef: 'clé', clefs: 'clés', net: 'nète', nets: 'nète', dot: 'dote', brut: 'brute', direct: 'directe', directs: 'directes', suspect: 'suspè', suspects: 'suspès', amen: 'amène', éden: 'édène', thomas: 'toma', thessaloniciens: 'tessaloniciens', thessalonique: 'tessalonique', sixième: 'sizième', sixièmes: 'sizièmes', second: 'segon', seconds: 'segons',
    baptême: 'batême', baptêmes: 'batêmes', aiguille: 'aigu-ille', aiguilles: 'aigu-illes', équateur: 'écouateur', faisant: 'feusant', faisait: 'feusait', faisaient: 'feusait', faisais: 'feusais', faisons: 'feusons', sculpteur: 'sculteur', sculpteurs: 'sculteurs', sculpture: 'sculture', sculptures: 'scultures',
  });
  const NOM_ER = /(^|[^\p{L}])(Abn|As|Hé?b|Éb|Éliéz|Guéz|Jaez|Hadaréz|Hadadéz|Abiéz|Ahiéz|Éz|Guéb|Imm|Gom|Scharets|Kedorlaom|Éd|Éts|Bék|Bets|Schém|Pilnés|Pilés|An|Jets)er(?!\p{L})/gu; // sinon : « gommé », « abné »
  // « berger » s'entendait « bergère » : la fin en -er s'écrit « é », sauf là où le R s'entend, et devant une voyelle pour « premier », « dernier »…
  const R_DIT = new Set('amer enfer fer fier cher hier hiver mer ver tier cancer super hyper inter ber cuiller éther ether laser leader hamburger burger poker joker scooter revolver container computer master hacker docker hamster gangster thriller server driver speaker starter bunker carter center cutter cyber flyer hipster liner number outsider over panzer paper player power reporter roadster rocker scanner sneaker sphincter sprinter streamer teaser timer tracker tuner tweeter under winner setter boxer mister sister peter esther jupiter lucifer ester abner aser'.split(' '));
  // En début de phrase, la majuscule ne dit pas si c'est un verbe ou un nom propre (Jupiter, Guéter) : seuls ces mots-là. « Aimer, » s'entendait « MR ».
  const DEBUT_ER = new Set('March Arrêt Répét Écout Télécharg Retir Ajout Récit Cherch Continu Pass Prépar Commenc Partag Enregistr Restaur Termin Débloqu Valid Chang Annul Supprim Ferm Autoris Gard Activ Essay Laiss Sonn Fonctionn Affich Bloqu Exig Désactiv Recommenc Touch Dict Install Premi Derni Surveill Trac Délivr Dress Opprim Conseill Donn Publi Courb Dérob Jur All Prophétis Troubl Port Travaill Mendi Roch Pri Demeur Aim Pardonn Observ Parl Effac Abandonn Gér Cré Renvoy Utilis Synchronis Déconnect Papi Surlign Étudi Copi Compar Enlev Gliss Fortifi Retrouv Persévér Trouv Rest Cach Avou Quitt Honor Berg Pratiqu Mang Paneti Sem Centeni Messag Chant Lou Médit Jeûn Rappel Oubli Avanc Tomb Entr Mont Ador Appel Demand Espér Célébr Remerci Vol Tu Jug Condamn Sauv Lav Baptis Batis Not Lev Relev Pens Confi Racont Témoign Enseign Écart Respect Accept Profit Imagin Jou Pleur Consol Encourag Moissonn'.split(' '));
  const E_FERME = (m, a, w, x, suite) => R_DIT.has(w.toLowerCase() + 'er') || /^(?:p|div|env|perv|rev|trav|univ|conv|s|ress|dess|acqui|requi|conqui|enqui)$/.test(w) || (!x && /^(?:premi|derni|lég|enti|singuli|particuli)$/i.test(w) && /^ [aeiouyhàâéèêëîïôûœ]/i.test(suite)) ? m : a + w + 'é' + x;
  // « six » et « dix » : « sisse » à la fin, « si » devant une consonne, « size » devant une voyelle.
  const SIX = (m, a, w, suite) => a + w + (/^ (?:verset|chapitre|et|à|au|aux|avec|ou|où|on|en|est|de|du|des|dans|par|pour|sur|sont|que|qui|puis|mais|comme|virgule|pour)(?!\p{L})/iu.test(suite) || !/^ \p{L}/u.test(suite) ? 'sse' : /^ (?:[aeiouyàâéèêëîïôûœ]|h(?:eure|omme|abit|ectare|iver|istoire|uile|erbe))/i.test(suite) ? 'ze' : '');
  const COMME = (m, s) => /^\p{Lu}/u.test(m) ? s[0].toUpperCase() + s.slice(1) : s;
  const rhema = t => sons(dire(t));
  function sons(t) {
    return t
      .replace(/(^|[^\p{L}])Rois(?!\p{L})/gu, '$1Roi').replace(/quatre-vingt-/g, 'quatre-vint-')
      .replace(/\p{L}+/gu, m => { const s = SONS[m.toLowerCase()]; return s && (m !== 'lot') ? COMME(m, s) : m; })
      .replace(/(\p{L}+[iï])as(?!\p{L})/gu, (m, a) => /^\p{Lu}/u.test(m) ? a + 'asse' : m)
      .replace(/(^|[^\p{L}])(Jo)?([Aa])ch(?=(?:ab|az|azia|ija|itophel|ikam|imaats|imélec|ithub|inoam)(?!\p{L}))/gu, '$1$2$3k')
      .replace(NOM_ER, '$1$2ère').replace(/(^|[^\p{L}])(Zér|Tér|Karé|Zéb|Pék|Jo|Schél|Tappu|Mano)ach(?!\p{L})/gu, '$1$2ak')
      .replace(/(^|[^\p{L}])(\p{Ll}\p{L}*|\p{Lu}\p{L}+)er(s?)(?!\p{L})/gu, (m, a, w, x, i, t) => /^\p{Lu}/u.test(w) && !DEBUT_ER.has(w) ? m : E_FERME(m, a, w, x, t.slice(i + m.length)))
      .replace(/(^|[^\p{L}])(baptis)(?=\p{L})/giu, (_, a, w) => a + w.replace(/p/i, ''))
      .replace(/(^|[^\p{L}-])([Ii])ls (?=[bcdfgjklmnpqrstvxz])/gu, '$1$2le ') // « ils marchaient » s'entendait « y marchaient »
      .replace(/((?:^|[^\p{L}])(?:tu |je )?(?:un|des|le|les|du|aux|de) )lis(?!\p{L})/giu, (m, a) => /(?:tu|je) /i.test(a) ? m : a + 'lisse')
      .replace(/((?:^|[^\p{L}])(?:un|cet|quelque|aucun|chaque|son|mon|ton) |[ld]’)os(?!\p{L})/giu, '$1osse').replace(/((?:^|[^\p{L}])(?:un|des|quatre) )as(?!\p{L})/gu, '$1asse')
      .replace(/([Dd])ix-sept(?!\p{L})/gu, '$1isse-sept').replace(/([Dd])ix-huit(?!\p{L})/gu, '$1izuite').replace(/(^|[^\p{L}])([Hh])uit(?!\p{L})/gu, '$1$2uite')
      .replace(/(^|[^\p{L}])([Dd]i)x-neuf/gu, '$1$2ze-neuf')
      .replace(/(^|[^\p{L}])([SsDd]i)x(?![\p{L}-])/gu, (m, a, w, i, t) => SIX(m, a, w, t.slice(i + m.length)));
  }
  return { dire, rhema, sons, nombre };
})();
if (typeof module !== 'undefined') module.exports = Diction;
