/* Rhema : interface commune au site (navigateur) et à l'application Android (WebView).
   Dans l'application, window.Natif fournit le blocage, la reconnaissance vocale et le stockage. */
'use strict';

const N = window.Natif || null;
const $ = (s, r = document) => r.querySelector(s);
const vue = $('#vue'), nav = $('#nav'), feuille = $('#feuille'), outils = $('#outils');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const APK = 'https://github.com/Richesse-Uni/Richesse-Uni.github.io/releases/download/rhema/rhema.apk';
const OBJECTIF = 3, CHAPITRES = 1189, VERSETS_JOUR = 3;

/* ---------- État ---------- */
const DEFAUT = {
  nom: '', photo: '', courriel: '', courrielVu: false, pret: false, arme: false, voixOk: false, exiger3: false,
  rdvs: [{ id: 'r1', h: '06:00', n: 3, j: [1, 2, 3, 4, 5, 6, 0] }],
  parcours: 'bible', pos: [1, 1], encours: null,
  lectures: [], hist: {}, histSuite: '', journal: [], marques: {}, traits: {}, retenus: [], notes: [], tags: {}, histo: [],
  profil: {}, // ce que la personne a confié à Rhema : voir compagne.js
  coeur: {}, // ce que Rhema remarque et retient : voir coeur.js. Jamais synchronisé
  vue: { theme: 'auto', taille: 19, continu: false, mots: false, version: 'lsg', vitesse: 1 },
};
let S = lireEtat();
function lireEtat() {
  let brut = null;
  try { brut = JSON.parse((N ? N.charger() : localStorage.getItem('rhema')) || 'null'); } catch (e) { console.error(e); }
  return { ...JSON.parse(JSON.stringify(DEFAUT)), ...brut };
}
function sauver() { ecrireEtat(); compte.bientot(); }
function ecrireEtat() {
  const t = JSON.stringify(S);
  if (N) N.sauver(t); else localStorage.setItem('rhema', t);
}
function programmer() {
  S.rdvs.sort((a, b) => a.h.localeCompare(b.h));
  sauver();
  if (N) N.programmer(JSON.stringify({ arme: S.arme, rdvs: S.rdvs }));
  prevoirRappels();
}
const etatNatif = () => N ? JSON.parse(N.etat()) : { verrou: false };

/* ---------- Dates ---------- */
const jour = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dateLongue = j => new Date(j + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: j.slice(0, 4) === jour().slice(0, 4) ? undefined : 'numeric' });
const heure = h => h.replace(':', ' h ');
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

/* ---------- Bible ---------- */
let LIVRES = [];
const memo = new Map();
async function json(url) { const r = await fetch(url); if (!r.ok) throw new Error(url); return r.json(); }
function livre(l) {
  if (!memo.has(l)) memo.set(l, json(`bible/${l}.json`).catch(e => { memo.delete(l); throw e; }));
  return memo.get(l);
}
const chapitre = async (l, c) => (await livre(l))[c - 1];
const nomLivre = l => LIVRES[l - 1][0];
const nbChap = l => LIVRES[l - 1][1].length;
const titreChap = r => { const [l, c] = r.split('.').map(Number); return l === 19 ? `Psaume ${c}` : nbChap(l) === 1 ? nomLivre(l) : `${nomLivre(l)} ${c}`; };
const titreVerset = r => { const [l, c, v] = r.split('.').map(Number); return `${l === 19 ? 'Psaume' : nomLivre(l)} ${c}.${v}`; };
async function texteVerset(r) { const [l, c, v] = r.split('.').map(Number); return (await chapitre(l, c))[v - 1]; }
function resume(ch) {
  // « Genèse 1 à 3 », « Genèse 50, Exode 1 »
  const groupes = [];
  for (const r of ch) {
    const [l, c] = r.split('.').map(Number), g = groupes[groupes.length - 1];
    if (g && g.l === l && (g.b === c - 1 || g.b === c)) g.b = c; else groupes.push({ l, a: c, b: c });
  }
  return groupes.map(g => g.a === g.b ? titreChap(`${g.l}.${g.a}`) : `${g.l === 19 ? 'Psaumes' : nomLivre(g.l)} ${g.a} à ${g.b}`).join(', ');
}

/** Un passage : un chapitre entier (« 1.6 ») ou une partie (« 1.2.4-25 »). b = 0 : jusqu'à la fin du chapitre. */
const morceau = p => { const [l, c, v] = p.split('.'), [a, b] = v ? v.split('-').map(Number) : [1, 0]; return { l: +l, c: +c, r: `${l}.${c}`, a, b: v ? b || a : 0 }; };
function titrePassage(ps) {
  // « Genèse 1 ; 2.1 à 3 », « Genèse 6 à 8 »
  const g = [];
  for (const p of ps) { const m = morceau(p), d = g[g.length - 1]; if (d && !d.b && !m.b && d.l === m.l && d.f === m.c - 1) d.f = m.c; else g.push({ ...m, f: m.c }); }
  return g.map((m, i) => `${i && g[i - 1].l === m.l ? '' : (m.l === 19 ? 'Psaume' : nomLivre(m.l)) + ' '}${m.c}${m.b ? `.${m.a}${m.b > m.a ? ` à ${m.b}` : ''}` : m.f > m.c ? ` à ${m.f}` : ''}`).join(' ; ');
}
/** Ce qu'une lecture contient : ses chapitres, ou le titre de son histoire. */
const nomLecture = c => c.hist ? titreRecit(c.hist) : resume(c.ch);

const suite = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const chapitresDe = ls => ls.flatMap(l => suite(1, nbChap(l)).map(c => `${l}.${c}`));
// Mélange plusieurs parties en avançant dans chacune à la même allure : elles se terminent ensemble.
const tresser = (...ps) => ps.flatMap((p, k) => p.map((r, i) => [(i + .5) / p.length + k * 1e-9, r])).sort((a, b) => a[0] - b[0]).map(x => x[1]);
const PARCOURS = {
  bible: ['Toute la Bible, dans l’ordre', 'la Bible', () => chapitresDe(suite(1, 66))],
  mixte: ['Toute la Bible, Ancien et Nouveau Testament mêlés', 'la Bible', () => tresser(chapitresDe(suite(1, 39).filter(l => l !== 19)), chapitresDe([19]), chapitresDe(suite(40, 66)))],
  nt: ['Nouveau Testament', 'le Nouveau Testament', () => chapitresDe(suite(40, 66))],
  evangiles: ['Évangiles et Actes', 'les Évangiles et les Actes', () => chapitresDe(suite(40, 44))],
  lettres: ['Lettres et Apocalypse', 'les Lettres et l’Apocalypse', () => chapitresDe(suite(45, 66))],
  psaumes: ['Psaumes et Proverbes', 'Psaumes et Proverbes', () => chapitresDe([19, 20])],
  prophetes: ['Prophètes', 'les Prophètes', () => chapitresDe(suite(23, 39))],
};
const memoParcours = {};
const listeParcours = () => memoParcours[S.parcours] || (memoParcours[S.parcours] = PARCOURS[S.parcours][2]());
const chapDuParcours = () => listeParcours().length;
function apres(p) {
  const l = listeParcours();
  return l[(l.indexOf(p.join('.')) + 1) % l.length].split('.').map(Number);
}
function prochains(n) {
  let p = S.pos; const r = [];
  for (let i = 0; i < n; i++) { r.push(p.join('.')); p = apres(p); }
  return r;
}

/* ---------- Rendez-vous ---------- */
// Un créneau d'histoire (hist) bloque comme les autres, mais ne compte pas dans les chapitres.
const rdvsChap = () => S.rdvs.filter(r => !r.hist);
const parJour = () => rdvsChap().reduce((s, r) => s + r.n * r.j.length / 7, 0);
const fait = (id, d) => S.lectures.some(x => x.rdv === id && (x.du || x.d) === d);
const duJour = (d = new Date()) => S.rdvs.filter(r => r.j.includes(d.getDay()));
const MINUTES_CHAPITRE = 4; // lecture à voix haute, en moyenne
const minutes = h => h.slice(0, 2) * 60 + +h.slice(3);
const memeJour = (a, b) => a.j.some(d => b.j.includes(d));
const occupe = (r, h = r.h, j = r.j) => S.rdvs.some(x => x !== r && x.h === h && memeJour(x, { j }));
// Une heure éloignée des autres créneaux : matin, midi, soir, puis entre les deux.
const heureLibre = () => ['06:00', '12:30', '20:00', '17:00', '09:00', '22:00', '15:00'].find(h => S.rdvs.every(r => Math.abs(minutes(r.h) - minutes(h)) >= 90))
  || Array.from({ length: 48 }, (_, i) => `${String(i >> 1).padStart(2, '0')}:${i % 2 ? '30' : '00'}`).find(h => S.rdvs.every(r => r.h !== h)) || '20:00';
function prochainRdv() {
  for (let k = 0; k < 8; k++) {
    const d = new Date(); d.setDate(d.getDate() + k);
    const r = S.rdvs.find(r => r.j.includes(d.getDay()) && !fait(r.id, jour(d)));
    if (r) return { ...r, d: jour(d), k };
  }
  return null;
}

// L'heure vient d'Android lui-même : c'est ce qui est réellement programmé, pas ce qui est affiché.
function annonceProchain(e = etatNatif()) {
  if (!N) return 'Heure enregistrée';
  if (!S.arme) return 'Le blocage est éteint : le téléphone ne se bloquera pas.';
  if (!e.prochain) return 'Aucun blocage prévu.';
  const d = new Date(e.prochain), j = jour(d), k = new Date(); k.setDate(k.getDate() + 1);
  return `Prochain blocage : ${j === jour() ? 'aujourd’hui' : j === jour(k) ? 'demain' : dateLongue(j)} à ${heure(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`)}${e.garde ? '' : ', mais tu pourras encore en sortir'}.`;
}

/* ---------- Marcher avec le Saint-Esprit ---------- */
const SOUFFLE = [
  ['43.14.26', 'Avant de lire, demande-lui de t’enseigner. Après, demande-lui ce qu’il veut te rappeler aujourd’hui.'],
  ['48.5.25', 'Choisis un moment de ta journée et demande-lui : « Comment veux-tu que je marche ici ? »'],
  ['43.16.13', 'Pose-lui la question que tu portes en ce moment, puis lis lentement.'],
  ['45.8.26', 'Si tu ne sais pas comment prier, commence en silence avec lui.'],
  ['49.4.30', 'Y a-t-il une parole ou une attitude à lui remettre ce matin ?'],
  ['45.8.14', 'Avant ta prochaine décision, arrête-toi un instant et demande-lui son avis.'],
  ['44.1.8', 'Demande-lui à qui rendre témoignage aujourd’hui.'],
  ['46.3.16', 'Tu es sa demeure. Honore sa présence dans ce que tu vas regarder, dire et faire.'],
  ['42.11.13', 'Demande simplement : le Père aime donner le Saint-Esprit.'],
  ['38.4.6', 'Nomme ce que tu veux réussir par tes seules forces, et confie-le-lui.'],
  ['45.5.5', 'Reçois son amour avant de lire la première ligne.'],
  ['26.36.27', 'Demande-lui de mettre en toi l’envie d’obéir à ce que tu vas lire.'],
  ['52.5.19', 'Quelle pensée te revient souvent dans la prière ? Ne l’éteins pas, écris-la.'],
  ['23.11.2', 'Demande-lui la sagesse et le conseil dont tu as besoin aujourd’hui.'],
  ['47.13.14', 'Salue-le comme une personne : il est avec toi, ici, maintenant.'],
];
const souffleDuJour = () => SOUFFLE[Math.floor(Date.parse(jour()) / 864e5) % SOUFFLE.length];

/* ---------- Rhema te parle : à l'heure de lire et à la fin ---------- */
const CONSEILS = [
  'Suis la ponctuation : une petite pause à la virgule, une plus longue au point. Le sens vient mieux.',
  'Ne lis pas pour finir. Lis pour comprendre ce que Dieu te dit.',
  'Ce temps nourrit ta relation avec Dieu. Rien ne presse.',
  'C’est en revenant chaque jour à la Parole que tu grandis.',
  'Si une phrase te touche, arrête-toi et relis-la.',
  'Demande au Saint-Esprit de t’éclairer, puis commence.',
  'Cherche une chose en lisant : qu’est-ce que ce texte montre de Dieu ?',
  'Même les jours de fatigue, la Parole travaille en toi. Lis doucement.',
  'Articule et lis à ton rythme. T’entendre lire t’aide à retenir.',
  'Demande-toi en lisant : qu’est-ce que je peux vivre dès aujourd’hui ?',
];
const tour = l => l[S.lectures.length % l.length];
/** La voix du navigateur annonce chaque mot, sur beaucoup d'appareils : le bec de Rhema le suit. */
const suivreMots = u => { Colombe.son(null); u.onboundary = e => { if (e.name !== 'sentence') Colombe.mot((u.text.slice(e.charIndex).match(/^\s*\S+/) || ['a'])[0], u.rate); }; };
const guide = {
  fin: null, page: null, ou: null, bulle: null, mots: '', // d'où elle parle : la page, et le bouton ; la bulle de la page, et son texte
  /** fin : appelé quand elle a terminé, ou qu'on la fait taire. entier : sur le site, rien ne doit manquer ; ce qui n'est pas enregistré en entier est dit par le navigateur. */
  dire(t, fin, entier) {
    this.finir();
    if (S.guide === false && !fin) return;
    this.fin = fin || null; Colombe.voix('guide');
    if (N) return N.parler(this.diction()(t), Diction.dire(t)); // le second texte : pour la voix du téléphone, si celle de Rhema s'arrête
    if (window.speechSynthesis) speechSynthesis.cancel();
    if (!Plume.dire(t, { nom: S.nom, livres: LIVRES.map(x => x[0]), entier, fin: () => this.finir(), autrement: () => this.navigateur(t) })) this.navigateur(t);
  },
  /** La façon d'écrire pour la voix qui va parler sur Android : celle de Rhema, ou celle du téléphone. */
  diction(bible) {
    const v = N && N.voixRhema ? JSON.parse(N.voixRhema()) : {};
    return v.possible && v.voulue && v.prete && !(bible && v.lente) ? Diction.rhema : Diction.dire;
  },
  /** La voix du navigateur, pour ce qui n'est pas enregistré. */
  navigateur(t) {
    const fin = this.fin; t = Diction.dire(t);
    if (window.speechSynthesis) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'fr-FR'; this.u = u; suivreMots(u); u.onend = u.onerror = () => { if (this.u === u) this.finir(); }; speechSynthesis.speak(u); }
    else { this.finir(); if (fin) dire('Ce navigateur ne sait pas lire à voix haute.'); }
  },
  finir() { const f = this.fin; this.fin = this.u = null; Colombe.voix(''); if (f) f(); },
  taire() { this.finir(); if (N) return N.seTaire(); Plume.taire(); if (window.speechSynthesis) speechSynthesis.cancel(); },
  recu(e, t) { if (e === 'erreur' && this.fin) dire(t); if (e !== 'verset') this.finir(); },
  /** Les mots de Rhema quand le téléphone se bloque. Ils changent à chaque lecture. */
  verrou: () => Mascotte.phrase('verrou', enDetresse() ? { ...S.profil, ton: 'doux' } : S.profil, etatRhema(), etatRhema().jour + S.lectures.length),
  accueil: c => c.hist ? accueilRecit(c) : c.verrou ? `${guide.verrou()} Aujourd’hui, on lit ${resume(c.ch)}. Lis à voix haute, à ton rythme : je t’écoute. À la fin, ton téléphone se débloque.` : `${S.nom ? S.nom + ', c' : 'C'}’est ton temps de lecture. Aujourd’hui : ${resume(c.ch)}. ${tour(CONSEILS)}`,
  /** Peut-elle parler sans qu'on le lui demande ? Un navigateur l'interdit tant qu'on n'a pas touché la page. */
  libre: () => S.guide !== false && (N ? !!N.peutParler() : touche && !voix.active),
  /** Elle parle d'elle-même par ce bouton, une seule fois. Le micro ou sa phrase d'avant mettent parfois un instant à s'arrêter : elle attend un peu. */
  desQue(b, n = 10) {
    if (!b || !b.isConnected || b.dataset.dit || this.fin || S.guide === false) return;
    if (this.libre()) b.click(); else if (n) setTimeout(() => this.desQue(b, n - 1), 300);
  },
  /** La page montre une bulle avec son bouton : elle la dit d'elle-même. seule = false : seulement si on le lui demande. */
  presenter(texte, seule = true) {
    const b = this.bulle = $('[data-r=redire]'), meme = this.fin && this.ou === location.hash + 'redire' && this.mots === texte;
    if (this.fin && !meme) this.taire();
    this.mots = texte; this.bouton(b, () => texte); if (seule && !meme) this.desQue(b);
  },
  /** Un bouton qui la fait parler, se taire, puis répéter. seule : elle commence d'elle-même. */
  bouton(b, texte, seule, entier) {
    if (!b) return; const nom = b.textContent, ou = location.hash + b.dataset.r; let joue = false;
    const debut = () => { joue = true; b.dataset.dit = 1; b.textContent = 'Arrêter'; }, fin = () => { joue = false; b.textContent = 'Répéter'; };
    const parler = async () => {
      const p0 = passage; parole.arreter(); debut();
      const t = await texte(); if (!joue || p0 !== passage) return;
      this.dire(t, fin, entier); if (this.fin) { this.ou = ou; this.page = location.hash; }
    };
    b.onclick = () => { if (!joue) return parler(); if (this.fin) return this.taire(); joue = false; b.textContent = nom; };
    if (!seule && this.fin && this.ou === ou) { debut(); this.fin = fin; } // la page a été redessinée pendant qu'elle parle
    if (seule) parler();
  },
};
let touche = false;
if (!N) document.addEventListener('click', () => {
  touche = true; Plume.ouvrir(); if (window.speechSynthesis) speechSynthesis.speak(new SpeechSynthesisUtterance('')); // Safari n'accepte la suite qu'après une première parole pendant le toucher
  setTimeout(() => saluer(), 300);
}, { capture: true, once: true });
let voixPrete = null; // redessine le bloc quand le téléchargement avance
function blocGuide(el) {
  const lire = () => N?.voixRhema ? JSON.parse(N.voixRhema()) : null;
  el.innerHTML = `<label class="bascule"><span><strong>Rhema te parle</strong><span class="aide">Elle parle d’elle-même dès qu’elle a quelque chose à te dire. ${N ? 'Le volume est celui de la musique, même quand ton téléphone est en silencieux. Une musique se met en pause pendant qu’elle parle.' : 'Ton navigateur attend que tu aies touché la page une première fois.'}</span></span><input type="checkbox" role="switch" id="g-parle" ${S.guide === false ? '' : 'checked'}></label><div id="g-voix" class="pile"></div><button class="large" id="g-essai">Écouter un exemple</button>`;
  $('#g-parle', el).onchange = e => { S.guide = e.target.checked; sauver(); if (!S.guide) guide.taire(); };
  guide.bouton($('#g-essai', el), () => guide.accueil({ ch: prochains(3) }));
  const dessiner = () => {
    const v = lire(), z = $('#g-voix', el);
    if (!N) z.innerHTML = '<p class="doux petit">Sur le site, Rhema parle avec sa voix de colombe, une voix de synthèse enregistrée d’avance. Ton prénom et tes chapitres du jour restent écrits. La Bible est lue par la voix de ton navigateur. Dans l’application Android, sa voix dit tout.</p>';
    if (!v) return;
    if (!v.possible) { z.innerHTML = '<p class="doux petit">Ce téléphone a trop peu de mémoire pour la voix de colombe de Rhema : elle parle avec la voix du téléphone.</p>'; return; }
    const charge = v.etat === 'telecharge';
    z.innerHTML = `<label class="bascule"><span><strong>Sa voix de colombe</strong><span class="aide">Une voix de synthèse créée pour elle. Elle parle et lit la Bible dans ton téléphone, sans Internet. Sans elle, Rhema prend la voix du téléphone.</span></span><input type="checkbox" role="switch" id="g-colombe" ${v.voulue ? 'checked' : ''}></label>
      ${v.message ? `<p class="note" aria-live="polite">${esc(v.message)}</p>` : ''}
      ${!v.voulue ? '' : v.prete ? (v.lente ? '<p class="doux petit">Ce téléphone est un peu lent pour elle : Rhema te parle avec sa voix, et la Bible est lue par la voix du téléphone.</p>' : '')
        : `<button class="large principal" id="g-charger" ${charge ? 'disabled' : ''}>${charge ? `Téléchargement, ${v.pourcent} %` : `Télécharger sa voix (${enMo(v.taille)})`}</button><p class="doux petit">Une seule fois. En Wi-Fi, elle se télécharge aussi toute seule.</p>`}`;
    $('#g-colombe', z).onchange = async e => {
      if (!e.target.checked && lire().prete && !await confirmer('Retirer sa voix', `Rhema parlera avec la voix du téléphone. Cela libère ${enMo(v.taille)}. Tu pourras la télécharger de nouveau.`, 'Retirer')) { e.target.checked = true; return; }
      guide.taire(); N.voixVouloir(e.target.checked); setTimeout(dessiner, 300);
    };
    const b = $('#g-charger', z); if (b) b.onclick = () => N.voixChercher();
  };
  voixPrete = () => { if (el.isConnected) dessiner(); }; dessiner();
}

/* ---------- Voix ---------- */
const Reco = window.SpeechRecognition || window.webkitSpeechRecognition;
const voix = {
  active: false, parle: false, attente: 0, dernier: '', sur: null, panne: 0, r: null,
  possible: () => N ? etatNatif().voix : !!Reco,
  demarrer(sur) {
    this.sur = sur; this.active = true; this.parle = false; this.attente = 0; this.dernier = '';
    if (N) { N.ecouter(); return; }
    const r = this.r = new Reco();
    r.lang = 'fr-FR'; r.continuous = true; r.interimResults = true;
    r.onresult = e => {
      let partiel = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) this.recu('final', t); else partiel += t + ' ';
      }
      if (partiel) this.recu('partiel', partiel);
    };
    r.onerror = e => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      this.active = false;
      this.recu('erreur', e.error === 'not-allowed' ? 'Autorise le micro pour ce site, puis recommence.' : e.error === 'network' ? 'La reconnaissance vocale a besoin d’Internet.' : 'La reconnaissance vocale ne répond pas (' + e.error + ').');
    };
    r.onend = () => { if (this.active && this.r === r) { this.recu('coupe'); setTimeout(() => { if (this.active && this.r === r) try { r.start(); } catch (_) {} }, 150); } };
    r.start();
  },
  // Pause : ce qui vient d'être dit est encore transcrit.
  pauser() {
    if (!this.active) return;
    if (N) { this.active = false; N.taire(true); } else { this.recu('coupe'); this.arreter(); }
  },
  arreter() {
    this.active = false; this.parle = false; this.attente = 0;
    if (N) N.taire(false); else if (this.r) { this.r.onend = null; try { this.r.abort(); } catch (_) {} this.r = null; }
  },
  recu(e, t) {
    if (!this.sur) return;
    if (e === 'parle') this.parle = true;                                              // la voix est captée, les mots suivent
    else if (e === 'cherche') { this.parle = false; this.attente++; }
    else if (e === 'final' || e === 'coupe') this.attente = Math.max(0, this.attente - 1);
    this.sur.etat && this.sur.etat();
    if (e === 'partiel') { this.panne = 0; this.dernier = t; this.sur.entendu(t, false); }
    else if (e === 'final') { this.panne = 0; this.dernier = ''; this.sur.entendu(t, true); }
    else if (e === 'coupe') { if (this.dernier) { const d = this.dernier; this.dernier = ''; this.sur.entendu(d, true); } }
    else if (e === 'souci') { this.panne++; this.sur.message(t); }                      // l'écoute se relance seule
    else if (e === 'erreur') { this.panne += 3; this.active = false; this.sur.message(t); this.sur.arret(); }
  },
};

/* ---------- Session de lecture ---------- */
let suivi = null;
const sansAvant = c => { const { avant, ...x } = c; return { ...x, verrou: false }; };
/** hist : l'histoire à lire ; absent, ce sont les chapitres, sauf si le créneau est un créneau d'histoire.
    Une lecture commencée de l'autre genre attend dans « avant » : elle n'est pas perdue. */
function nouvelleSession(rdv, verrou, hist) {
  const c = S.encours, r = S.rdvs.find(r => r.id === rdv);
  if (rdv === 'essai') S.encours = { ch: ['19.117'], i: 0, rdv, verrou, etape: 'seuil', t: Date.now() };
  else {
    if (!hist && r && r.hist) hist = c && c.hist || c && c.avant && c.avant.hist || recitSuivant().id;
    const attend = [c, c && c.avant].filter(x => x && x.rdv !== 'essai').map(sansAvant), meme = attend.find(x => hist ? x.hist === hist : !x.hist), autre = attend.find(x => !!x.hist !== !!hist);
    S.encours = { ...(meme || (hist ? { hist, ch: RECIT(hist).p, i: 0, t: Date.now() } : { ch: prochains((r || { n: 3 }).n), i: 0, t: Date.now() })), rdv, verrou, etape: 'seuil', ...(autre && { avant: autre }) };
  }
  sauver();
}
/** Ce que l'accueil propose de reprendre. Une histoire commencée ne cache pas les chapitres du prochain créneau. */
const enCours = () => { const c = S.encours; return c && c.hist && !c.verrou && !prochainRdv()?.hist ? c.avant || null : c; };
const estHist = rdv => S.rdvs.some(r => r.id === rdv && r.hist);
function synchroniserVerrou() {
  const e = etatNatif();
  if (e.verrou) {
    const c = S.encours;
    if (!c || (c.rdv === 'essai') !== (e.rdv === 'essai') || !!c.hist !== estHist(e.rdv)) nouvelleSession(e.rdv, true);
    else if (!c.verrou || c.rdv !== e.rdv) { c.verrou = true; c.rdv = e.rdv; sauver(); }
    S.encours.du = jour(new Date(e.debut)); sauver(); // après minuit, la lecture compte pour la veille
    if (!autorise(location.hash)) location.replace('#/lecture');
  } else if (S.encours && S.encours.verrou) {
    if (S.encours.rdv === 'essai') S.encours = null; else S.encours.verrou = false;
    sauver();
  }
}
const autorise = h => !S.encours?.verrou || /^#\/(lecture|sortie)$/.test(h) || (S.encours.etape === 'choisir' && /^#\/bible\/\d+\/\d+$/.test(h));

let feliciter = false;
function terminer() {
  const c = S.encours, essai = c.rdv === 'essai';
  voix.arreter();
  if (!essai && !c.hist && S.exiger3 && retenusDuJour().length < VERSETS_JOUR) { c.etape = 'choisir'; sauver(); return aller('#/lecture'); }
  let id = null;
  if (c.hist) { // seuls les chapitres lus en entier comptent dans la progression
    S.lectures.push({ d: jour(), du: c.verrou ? c.du : jour(), t: Date.now(), ch: c.ch.filter(r => !morceau(r).b), rdv: c.rdv, hist: c.hist }); recitFait(c.hist);
  } else if (!essai) {
    id = 'j' + Date.now();
    S.lectures.push({ d: jour(), du: c.verrou ? c.du : jour(), t: Date.now(), ch: c.ch, rdv: c.rdv });
    S.journal.unshift({ id, d: jour(), ch: c.ch, compris: '', rhema: '', pas: '' });
  }
  S.encours = !essai && c.avant || null; suivi = null; sauver(); prevoirRappels();
  if (N) N.debloquer(c.rdv || '');
  if (c.verrou && etatNatif().verrou) { // un autre créneau a sonné pendant cette lecture : il prend la suite
    synchroniserVerrou(); dire('Lecture terminée. Ton créneau suivant commence.');
    return aller('#/lecture');
  }
  dire(c.verrou ? 'Téléphone débloqué' : 'Lecture terminée');
  if (c.hist) return aller(`#/histoire/${c.hist}/questions`);
  feliciter = !essai;
  aller(essai ? '#/reglages' : '#/journal/' + id);
}
const retenusDuJour = () => S.retenus.filter(x => x.d === jour());

/* ---------- Petits outils d'interface ---------- */
let minuteur;
function dire(t) { const a = $('#annonce'); a.textContent = t; a.classList.add('vu'); clearTimeout(minuteur); minuteur = setTimeout(() => a.classList.remove('vu'), 2600); }
function aller(h) { if (location.hash === h) afficher(); else location.hash = h; }
const ICONES = {
  jour: '<path d="M12 3v2M4.6 6.6 6 8M19.4 6.6 18 8M3 15h2M19 15h2M7 15a5 5 0 0 1 10 0M3 19h18"/>',
  bible: '<path d="M12 6c-2-1.6-4.6-2-8-2v14c3.4 0 6 .4 8 2 2-1.600 4.600-2 8-2V4c-3.400 0-6 .4-8 2zM12 6v14"/>',
  journal: '<path d="M5 20h14M6 16l1-4L16 3l3 3-9 9-4 1z"/>',
  versets: '<path d="M7 3h10v18l-5-4-5 4z"/>',
  ecouter: '<path d="M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z"/>',
  reciter: '<path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21"/>',
  chercher: '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/>',
  progres: '<path d="M4 20h16M7 20v-6M12 20V9M17 20V4"/>',
  jouer: '<path d="M8 5v14l11-7z"/>', pause: '<path d="M7 5h3.500v14H7zM13.500 5H17v14h-3.500z"/>',
  debut: '<path d="M6 5v14M19 5 9.500 12l9.500 7z"/>', bout: '<path d="M18 5v14M5 5l9.500 7L5 19z"/>', arriere: '<path d="m14.500 5-7 7 7 7"/>', avant: '<path d="m9.500 5 7 7-7 7"/>',
  boucle: '<path d="M17 3l3 3-3 3M20 6H8a4 4 0 0 0-4 4v1M7 21l-3-3 3-3M4 18h12a4 4 0 0 0 4-4v-1"/>', minuteur: '<circle cx="12" cy="13" r="7.500"/><path d="M12 9v4l2.500 2M9.500 2.500h5"/>',
  reglages: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
};
const icone = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[k]}</svg>`;

/* Les livres en pochettes : l'abréviation en or, le double cercle du logo, une couleur par catégorie. */
const FAMILLES = [['La Loi', 1, 5], ['Histoire', 6, 17], ['Poésie et sagesse', 18, 22], ['Prophètes', 23, 39], ['Évangiles et Actes', 40, 44], ['Lettres de Paul', 45, 57], ['Autres lettres et Apocalypse', 58, 66]];
const SIGLES = 'Ge Ex Lé No De Jo Ju Ru 1S 2S 1R 2R 1Ch 2Ch Esd Né Est Jb Ps Pr Ec Ct És Jé La Éz Da Os Joë Am Ab Jon Mi Na Ha So Ag Za Ma Mt Mc Lc Jn Ac Ro 1Co 2Co Ga Ép Ph Col 1Th 2Th 1Ti 2Ti Tit Phm Hé Ja 1P 2P 1Jn 2Jn 3Jn Jd Ap'.split(' ');
// Une couleur par catégorie : [dernier livre, couleur]. Les Actes et l'Apocalypse, seuls de leur genre, ont la leur.
const TEINTES = [[5, '#8f5b2c'], [17, '#1f60ba'], [22, '#c23430'], [39, '#cf6a10'], [43, '#1c8c50'], [44, '#1899c6'], [57, '#7642ba'], [65, '#c4428c'], [66, '#8b9a14']];
const pochette = l => `<span class="pochette" style="--teinte:${TEINTES.find(t => l <= t[0])[1]}" aria-hidden="true"><b class="${SIGLES[l - 1].length > 2 ? 'long' : ''}">${SIGLES[l - 1]}</b></span>`;
const couverture = (l, c, part) => `<a class="couv" href="#/bible/${l}${c ? '/' + c : ''}">${pochette(l)}${part ? `<span class="avance"><i style="width:${part * 100}%"></i></span>` : ''}<strong>${nomLivre(l)}</strong>${c ? `<span class="doux petit">${l === 19 ? 'Psaume' : 'Chapitre'} ${c}</span>` : ''}</a>`;
const chapitresLus = (an = jour().slice(0, 4)) => new Set(S.lectures.filter(x => x.d.startsWith(an)).flatMap(x => x.ch));

/** Le double cercle : un fil blanc, et un arc par créneau du jour, en or quand il est lu. */
function anneau(faits, centre) {
  const n = faits.length, R = 122, vide = n > 1 ? 5 : 0, pas = 360 / Math.max(n, 1), pt = a => { const t = (a - 90) * Math.PI / 180; return `${(140 + R * Math.cos(t)).toFixed(1)} ${(140 + R * Math.sin(t)).toFixed(1)}`; };
  const parts = n < 2 ? `<circle class="part ${faits[0] ? 'fait' : ''}" cx="140" cy="140" r="${R}"/>`
    : faits.map((ok, i) => `<path class="part ${ok ? 'fait' : ''}" d="M${pt(i * pas + vide / 2)}A${R} ${R} 0 ${pas - vide > 180 ? 1 : 0} 1 ${pt((i + 1) * pas - vide / 2)}"/>`).join('');
  const etoile = (a, t) => { const r = (a - 90) * Math.PI / 180, x = 140 + 134 * Math.cos(r), y = 140 + 134 * Math.sin(r), k = t * .1; return `<path class="etoile" d="M${x} ${y - t}L${x + k} ${y - k}L${x + t} ${y}L${x + k} ${y + k}L${x} ${y + t}L${x - k} ${y + k}L${x - t} ${y}L${x - k} ${y - k}z"/>`; };
  const lus = faits.filter(Boolean).length;
  return `<div class="anneau"><svg viewBox="0 0 280 280" role="img" aria-label="${n ? `Créneaux lus aujourd’hui : ${lus} sur ${n}` : 'Aucun créneau aujourd’hui'}"><circle class="fil" cx="140" cy="140" r="134"/>${parts}${etoile(-28, 13)}${etoile(52, 17)}${etoile(226, 15)}</svg><div>${centre}</div></div>`;
}
function barre(actif) {
  nav.hidden = !actif;
  nav.innerHTML = [['jour', '#/', 'Aujourd’hui'], ['bible', '#/bible', 'Bible'], ['journal', '#/journal', 'Journal'], ['versets', '#/versets', 'Versets'], ['reglages', '#/reglages', 'Réglages']]
    .map(([k, h, t]) => `<a href="${h}" ${k === actif ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[k]}</svg>${t}</a>`).join('');
}
let passage = 0; // change à chaque navigation : une page lente à charger ne s'affiche pas par-dessus la suivante
function poser(html, { actif = null, classe = '' } = {}) {
  vue.className = classe; vue.innerHTML = html; barre(actif); window.scrollTo(0, 0);
}
const signes = r => (S.retenus.some(x => x.r === r) ? '<span class="cle" aria-label="retenu">★</span>' : '')
  + (S.notes.some(x => x.v.includes(r)) ? '<span class="cle" aria-label="avec une note">✎</span>' : '');
// La couleur suit les mots, ligne par ligne, et non tout le bloc.
const htmlVerset = (r, i, contenu, classe = 'dit') => {
  const id = `${r}.${i + 1}`;
  return `<p class="verset" data-r="${id}" role="button" tabindex="0"><sup>${i + 1}</sup><span class="${classe}">${contenu}</span><span class="signes">${signes(id)}</span></p>`;
};

/* ---------- Vues ---------- */
const VUES = {
  async accueil() {
    const p0 = passage;
    const r = prochainRdv(), an = jour().slice(0, 4);
    const lus = S.lectures.filter(x => x.d.startsWith(an)).reduce((n, x) => n + x.ch.length, 0);
    const retenus = retenusDuJour(), [sr, invitation] = souffleDuJour(), c = enCours();
    const recit = c ? c.hist : r && r.hist && recitSuivant().id, ch = c ? c.ch : recit ? RECIT(recit).p : prochains(r ? r.n : 3);
    const [verset, textes] = [await texteVerset(sr), await Promise.all(retenus.map(x => texteVerset(x.r)))];
    const e = etatNatif(), revoir = aRevoir().length, rhema = await carteDuJour();
    const quand = !r ? 'Aucun créneau' : r.k === 0 ? 'Aujourd’hui' : r.k === 1 ? 'Demain' : new Date(r.d + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long' });
    if (p0 !== passage) return;
    const crens = duJour(), mnt = new Date().getHours() * 60 + new Date().getMinutes();
    const rayon = [prochains(1)[0], ...S.histo, '19.23', '43.1', '20.1'].filter((x, i, l) => l.findIndex(y => y.split('.')[0] === x.split('.')[0]) === i).slice(0, 8);
    poser(`<div class="pile-l">
      <header class="salut"><div class="grandir"><p class="doux petit">${new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</p><h1>${S.nom ? `Bonjour ${esc(S.nom)}` : 'Bonjour'}</h1></div>
        <a class="bloc" href="#/reglages" aria-label="Mon profil">${avatar()}</a></header>
      ${N ? '<div id="maj-accueil"></div>' : ''}
      ${rhema}
      <div id="courriel-accueil"></div>
      <section class="phare">
        ${anneau(crens.map(x => fait(x.id, jour())), `<p class="doux">${quand}</p>${r ? `<p class="heure">${heure(r.h)}</p>` : ''}${N && r ? `<p class="etat ${S.arme ? 'ok' : ''}">${S.arme ? 'Blocage actif' : '<a href="#/reglages">Blocage inactif</a>'}</p>` : ''}`)}
        <p>${recit ? 'Une histoire de la Bible' : pluriel(ch.length, 'chapitre')} : <strong>${esc(recit ? RECIT(recit).titre : resume(ch))}</strong></p>
        ${rhema.includes('data-a="lire"') ? '' : `<button class="principal large" data-a="lire">${c ? 'Reprendre la lecture' : 'Lire à voix haute'}</button>`}
        <ul class="creneaux" aria-label="Créneaux d’aujourd’hui">${crens.map(x => { const ok = fait(x.id, jour()); return `<li class="${ok ? 'fait' : ''}"><span>${heure(x.h)}</span><span class="petit">${x.hist ? 'Histoire' : pluriel(x.n, 'chapitre')}</span><span class="petit">${ok ? 'Lu' : minutes(x.h) <= mnt ? 'À lire' : 'À venir'}</span></li>`; }).join('')}</ul>
        <p class="petit"><a href="#/reglages">Ajouter ou modifier un créneau</a></p>
      </section>
      ${N ? `<p class="petit ${S.arme && e.garde && e.prochain ? 'doux' : 'note'}">${annonceProchain(e)}</p>` : ''}
      ${N && S.arme && !e.garde ? '<a class="note bloc" href="#/reglages"><strong>Garde la lecture à l’écran</strong><br>Il reste une autorisation à donner pour que la lecture recouvre tout le téléphone.</a>' : ''}
      <nav class="raccourcis" aria-label="Raccourcis">${[['ecouter', recit ? '#/histoire/' + recit : '#/bible/' + ch[0].replace('.', '/'), 'Écouter'], ['reciter', '#/memoire', 'Réciter'], ['chercher', '#/chercher', 'Chercher'], ['progres', '#/progres', 'Progrès']].map(([k, h, t]) => `<a href="${h}" data-c="${k}">${icone(k)}${t}</a>`).join('')}</nav>
      ${carteRecit()}
      <section class="pile"><h2>Continuer dans la Bible</h2><div class="rayon">${rayon.map(x => couverture(...x.split('.').map(Number))).join('')}</div></section>
      <section class="carte pile">${htmlSemaine()}</section>
      <section class="pile">
        <h2>${OBJECTIF} fois la Bible en ${an}</h2>
        <div class="tours" role="img" aria-label="${lus} chapitres lus sur ${OBJECTIF * CHAPITRES}">${[0, 1, 2].map(i => `<span class="tour"><i style="width:${Math.max(0, Math.min(1, lus / CHAPITRES - i)) * 100}%"></i></span>`).join('')}</div>
        <p class="doux">${pluriel(lus, 'chapitre')} sur ${(OBJECTIF * CHAPITRES).toLocaleString('fr-FR')}. ${rythme()}</p>
        <a href="#/progres">Voir les chapitres lus</a>
      </section>
      <section class="pile">
        <h2>Tes ${VERSETS_JOUR} versets du jour</h2>
        <ul class="liste trois">${Array.from({ length: Math.max(VERSETS_JOUR, retenus.length) }, (_, i) => retenus[i]
          ? `<li><span class="puce plein"></span><span><strong>${titreVerset(retenus[i].r)}</strong> <span class="bible">${esc(textes[i])}</span></span></li>`
          : `<li class="vide"><span class="puce"></span>Touche un verset en lisant pour le retenir</li>`).join('')}</ul>
        ${revoir ? `<a class="bouton large" href="#/memoire">Réciter ${revoir > 1 ? `mes ${revoir} versets` : 'mon verset'} à revoir</a>` : ''}
      </section>
      <section class="carte pile">
        <h2>Marcher avec le Saint-Esprit</h2>
        <p class="parole">${esc(verset)}</p>
        <p class="doux">${titreVerset(sr)}. ${invitation}</p>
      </section>
    </div>`, { actif: 'jour' });
    if (N) annonceMaj($('#maj-accueil'));
    compte.prevenir($('#courriel-accueil'));
    brancherCarte();
    $('[data-c=ecouter]').onclick = () => { if (recit) ecouterRecit.voulu = recit; else parole.voulu = { r: ch[0] }; };
    $('[data-a=lire]').onclick = () => { if (!c || S.encours !== c) nouvelleSession(r && r.k === 0 ? r.id : null, false); aller('#/lecture'); };
  },

  tutoriel() {
    const demo = (t, manque = -1) => { let k = 0; return `<p class="demo${manque < 0 ? ' anime' : ''}" aria-hidden="true">${t.split(' ').map(m => `<span class="${k === manque ? 'manque' : 'lu'}" style="--k:${k++}">${m}</span>`).join(' ')}</p>`; };
    const pages = [
      `<img class="logo" src="logo-rhema.webp" width="220" height="220" alt="Rhéma Bible : Rhema, la colombe blanche, tient sa Bible"><h1>Bienvenue dans Rhema Bible</h1>
        <p>${N ? 'Une ou plusieurs fois par jour, aux heures que tu choisis, ton téléphone se bloque. Il se débloque quand tu as lu tes chapitres à voix haute.' : 'À l’heure que tu choisis, tu lis tes chapitres à voix haute. Ta lecture est validée quand tout est lu.'}</p><p>Rhema, la petite colombe, t’accompagne : elle t’accueille, t’encourage et te rappelle pourquoi tu as commencé.</p>`,
      `<h1>Lis à voix haute, chaque mot s’allume</h1>${demo('Ta parole est une lampe à mes pieds')}
        <p>Touche « Lire à voix haute », puis lis normalement. Les mots s’allument après une petite pause, quand Rhema les a compris.</p><p>Lire dans sa tête ne compte pas.</p>`,
      `<h1>S’il manque un mot, relis la phrase</h1>${demo('Et une lumière sur mon sentier', 2)}
        <p>Un mot long que Rhema n’a pas entendu se souligne. Relis toute la phrase, pas seulement le mot.</p><p>Les petits mots, comme « y », « à » ou « de », ne te retiennent pas si le reste de la phrase est lu.</p>`,
      `<h1>Garde ce que Dieu te dit</h1><ul class="points"><li><strong>Touche un verset</strong> pour le surligner, en entier ou mot par mot, le noter ou le retenir.</li><li><strong>Retiens 3 versets</strong> par jour : tu les revois dans Versets.</li><li><strong>Après la lecture</strong>, écris ou dicte ce que tu as compris et ton rhema.</li></ul>
        <p>Avec 10 chapitres par jour, tu lis toute la Bible 3 fois dans l’année.</p>`,
      ...(N ? [`<h1>En cas de besoin</h1><ul class="points"><li><strong>Appel d’urgence</strong> reste possible pendant le blocage, et tu peux répondre aux appels.</li><li><strong>Je ne peux pas lire</strong> débloque sans lecture, après 2 minutes d’attente.</li></ul>
        <p>${S.pret ? 'Pour revoir ce tutoriel, va dans Réglages.' : 'Il te reste à choisir ton heure et à donner les autorisations. Fais aussi le test de voix.'}</p>`] : []),
    ];
    let e = 0;
    const finir = () => { S.tuto = true; sauver(); aller(S.pret ? '#/' : '#/bienvenue'); };
    const montrer = () => {
      const fin = e === pages.length - 1;
      poser(`<div class="seuil pile-l"><div class="rang entre"><span class="doux petit">${e + 1} sur ${pages.length}</span>${fin ? '' : '<button class="nu" data-a="passer">Passer</button>'}</div>
        <div class="pile tuto">${pages[e]}</div>
        <div class="rang">${e ? '<button data-a="retour">Retour</button>' : ''}<button class="principal grandir" data-a="suite">${!fin ? 'Suivant' : S.pret ? 'J’ai compris' : 'Préparer Rhema'}</button></div></div>`, { classe: 'plein' });
      if (!fin) $('[data-a=passer]').onclick = finir;
      if (e) $('[data-a=retour]').onclick = () => { e--; montrer(); };
      $('[data-a=suite]').onclick = () => { if (fin) return finir(); e++; montrer(); };
    };
    montrer();
  },

  bienvenue() {
    let e = 0;
    const etapes = [
      () => `${bulle({ pose: 'accueil', texte: 'Coucou ! Moi, c’est Rhema. Je suis ravie de faire ta connaissance. Comment t’appelles-tu ?' }, ECOUTER)}<h1>Lis la Bible à voix haute, avant tout le reste</h1>
        <p>À l’heure que tu choisis, ${N ? 'ton téléphone se bloque. Il se débloque' : 'Rhema t’attend. Ta lecture est validée'} quand tu as lu tes chapitres à voix haute : l’application écoute et suit chaque mot.</p>
        <label><span>Ton prénom</span><input type="text" id="nom" autocomplete="given-name" value="${esc(S.nom)}"></label>
        ${Compte.ouvert() && !Compte.lire() ? '<a class="bouton large" href="#/compte">J’ai un compte, ou je veux en créer un</a>' : ''}`,
      ...QUESTIONNAIRE.map(q => q.html),
      () => `<h1>À quelle heure veux-tu rencontrer Dieu ?</h1><p>Tu peux choisir plusieurs créneaux dans la journée : le matin, à midi, le soir. ${N ? 'Ton téléphone se bloque à chacun.' : ''}</p><div id="b-rdv" class="pile"></div>`,
      () => `<h1>Par où commences-tu ?</h1><div id="b-parcours" class="pile"></div>`,
      ...(N ? [() => `<h1>Prépare le blocage</h1><div id="b-blocage" class="pile"></div>`] : []),
    ];
    const montrer = () => {
      poser(`<div class="pile-l">${`<div class="pile">${etapes[e]()}</div>`}
        <div class="rang">${e ? '<button data-a="retour">Retour</button>' : ''}<button class="principal grandir" data-a="suite">${e === etapes.length - 1 ? 'Commencer' : 'Continuer'}</button></div></div>`);
      direBulle(); if ($('#b-rdv')) blocRdv($('#b-rdv'));
      if ($('#b-parcours')) blocParcours($('#b-parcours'));
      if ($('#b-blocage')) blocBlocage($('#b-blocage'));
      if (e) $('[data-a=retour]').onclick = () => { QUESTIONNAIRE[e - 1]?.lire(); e--; montrer(); };
      $('[data-a=suite]').onclick = () => {
        if ($('#nom')) S.nom = $('#nom').value.trim();
        QUESTIONNAIRE[e - 1]?.lire();
        if (e === QUESTIONNAIRE.length) garderProfil();
        if (++e < etapes.length) { sauver(); return montrer(); }
        S.pret = true; programmer(); aller('#/');
      };
    };
    montrer();
  },

  async lecture() {
    const c = S.encours;
    if (!c) return location.replace('#/');
    document.body.classList.add('nuit');
    if (c.etape === 'seuil') return vueSeuil(c);
    if (c.etape === 'choisir') return vueChoisir(c);
    return vueLire(c);
  },

  sortie() { document.body.classList.toggle('nuit', !!S.encours?.verrou); vueSortie(); },

  async journal(id) {
    const p0 = passage;
    if (id) {
      const e = S.journal.find(x => x.id === id);
      if (!e) return aller('#/journal');
      const ret = S.retenus.filter(x => x.d >= e.d && e.ch.some(c => x.r.startsWith(c + '.')));
      const textes = await Promise.all(ret.map(x => texteVerset(x.r)));
      if (p0 !== passage) return;
      const champ = (k, t, aide) => `<label><span>${t}</span><span class="aide">${aide}</span><textarea data-k="${k}">${esc(e[k])}</textarea></label>`;
      const manque = VERSETS_JOUR - ret.length;
      poser(`<div class="pile-l">
        <div><p class="doux">${dateLongue(e.d)}</p><h1>${esc(resume(e.ch))}</h1></div>
        ${e.d === jour() && e === S.journal[0] ? carteDeFin(e) : ''}
        <section class="pile"><h2>Versets retenus</h2>
          ${ret.length ? `<ul class="liste">${ret.map((x, i) => `<li><strong>${titreVerset(x.r)}</strong> <span class="bible">${esc(textes[i])}</span></li>`).join('')}</ul>` : ''}
          ${manque > 0 ? `<p class="doux">Choisis encore ${pluriel(manque, 'verset')} dans ce que tu as lu.</p><div class="rang" style="flex-wrap:wrap">${e.ch.map(c => `<a class="bouton" href="#/bible/${c.replace('.', '/')}">${titreChap(c)}</a>`).join('')}</div>` : ''}
        </section>
        ${champ('compris', 'Ce que j’ai compris', 'Avec tes mots, en quelques phrases.')}
        ${champ('rhema', 'Le rhema de Dieu pour moi', 'La parole qu’il t’a adressée personnellement pendant cette lecture.')}
        ${champ('pas', 'Mon pas avec le Saint-Esprit', 'Ce que tu veux vivre ou faire avec lui aujourd’hui.')}
        <p class="doux petit" id="garde">Tes notes s’enregistrent toutes seules, sur ce téléphone${Compte.lire() ? ' et dans ton compte' : ''}.</p>
        <div class="rang entre"><a class="bouton" href="#/journal">Toutes mes notes</a><button class="nu" data-a="partager">Partager</button></div>
      </div>`, { actif: 'journal' });
      vue.querySelectorAll('textarea').forEach(t => { t.oninput = () => { e[t.dataset.k] = t.value; sauver(); }; dicter(t); });
      brancherFin(e); guide.bouton($('[data-r=redire]'), () => $('.bulle').textContent, feliciter && S.guide !== false); feliciter = false;
      $('[data-a=partager]').onclick = () => partager([resume(e.ch) + ', ' + dateLongue(e.d), ...ret.map((x, i) => `${titreVerset(x.r)} : ${textes[i]}`), e.compris && 'Ce que j’ai compris : ' + e.compris, e.rhema && 'Rhema : ' + e.rhema, e.pas && 'Mon pas avec le Saint-Esprit : ' + e.pas].filter(Boolean).join('\n\n'));
      return;
    }
    return vueNotes();
  },

  compte: () => vueCompte(),

  async confidentialite() {
    const page = new DOMParser().parseFromString(await (await fetch('confidentialite.html')).text(), 'text/html').querySelector('main');
    page.querySelector('[href="supprimer-compte.html"]').outerHTML = '<a href="#/compte">ouvrir mon compte</a>';
    poser(`<div class="pile-l">${page.innerHTML}<a class="bouton large" href="#/reglages">Revenir aux réglages</a></div>`, { actif: 'reglages' });
  },

  reglages() {
    poser(`<div class="pile-l"><h1>Réglages</h1>
      <section class="carte pile"><h2>Mon profil</h2><div id="b-photo"></div>
        <label><span>Prénom</span><input type="text" id="nom" autocomplete="given-name" value="${esc(S.nom)}"></label>
        ${Compte.ouvert() ? '<div id="b-compte" class="pile"></div>' : ''}</section>
      <a class="phare bloc ligne-rhema" href="#/rhema">${Colombe.image('clin', 72, '')}<span><strong>Rhema et moi</strong><span class="doux petit">Mes motivations, ses rappels, mon chemin</span></span></a>
      <section class="pile"><h2>Mes créneaux de lecture</h2><div id="b-rdv" class="pile"></div></section>
      <section class="pile"><h2>Histoires de la Bible</h2><div id="b-hist" class="pile"></div></section>
      <section class="pile"><h2>Mon parcours</h2><div id="b-parcours" class="pile"></div></section>
      <section class="pile"><h2>Blocage du téléphone</h2><div id="b-blocage" class="pile"></div></section>
      <section class="pile"><h2>Affichage</h2><div id="b-affichage" class="pile"></div></section>
      <section class="pile"><h2>La voix de Rhema</h2><div id="b-guide" class="pile"></div></section>
      <section class="pile"><h2>Aide</h2><a class="bouton large" href="#/tutoriel">Revoir le tutoriel</a></section>
      ${N ? '<section class="pile"><h2>Mises à jour</h2><div id="b-maj" class="pile"></div></section>' : ''}
      <section class="pile"><h2>Mes données</h2>
        <p class="doux">Notes, versets et progression restent sur ce téléphone${Compte.lire() ? ' et dans ton compte' : N ? ' et, si tu utilises la sauvegarde Google, dans ton compte à toi' : ''}. ${Compte.lire() ? '' : 'Fais une copie avant d’en changer.'}</p>
        <div class="rang" style="flex-wrap:wrap"><button data-a="copie">Enregistrer une copie</button><button data-a="restaurer">Restaurer une copie</button><input type="file" id="fichier" accept="application/json,.json" hidden></div>
        <a class="bouton large" href="#/confidentialite">Confidentialité</a>
      </section>
      <section class="pile petit doux"><h2>Sources</h2><p>Textes : Louis Segond 1910, J. N. Darby, D. Martin (domaine public). Écoute sur Android : <a href="https://huggingface.co/nvidia/canary-180m-flash">Canary 180M Flash</a> de NVIDIA, CC BY 4.0. Voix de Rhema sur Android : voix de synthèse faite avec <a href="https://github.com/supertone-inc/supertonic">Supertonic 3</a> de Supertone, <a href="https://richesse-uni.github.io/rhema/licence-voix.txt">licence OpenRAIL-M</a>. Mots hébreux et grecs : <a href="https://www.stepbible.org">STEPBible.org</a>, CC BY 4.0, reliés au français par calcul. Références : <a href="https://www.openbible.info">OpenBible.info</a>, CC BY. ${CREDIT_IMAGES}</p></section></div>`, { actif: 'reglages' });
    blocPhoto($('#b-photo')); compte.montrer(); blocRdv($('#b-rdv')); blocHist($('#b-hist')); blocParcours($('#b-parcours')); blocBlocage($('#b-blocage')); blocAffichage($('#b-affichage')); blocGuide($('#b-guide')); if (N) blocMaj($('#b-maj'));
    $('#nom').oninput = e => { S.nom = e.target.value.trim(); sauver(); };
    $('[data-a=copie]').onclick = () => {
      const t = JSON.stringify(S), nom = `rhema-${jour()}.json`;
      if (N) return N.exporter(nom, t);
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'application/json' })); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    $('[data-a=restaurer]').onclick = () => $('#fichier').click();
    $('#fichier').onchange = async e => {
      try {
        const d = JSON.parse(await e.target.files[0].text());
        if (!Array.isArray(d.rdvs) || !Array.isArray(d.journal)) throw 0;
        // Les autorisations dépendent du téléphone : on garde celles d'ici.
        S = { ...JSON.parse(JSON.stringify(DEFAUT)), ...d, arme: S.arme, voixOk: S.voixOk, tuto: S.tuto, encours: null };
        programmer(); dire('Copie restaurée'); appliquerTheme(); VUES.reglages();
      } catch (_) { dire('Ce fichier n’est pas une copie de Rhema'); }
    };
  },
};

function rythme() {
  const f = parJour() * 365 / chapDuParcours(), x = f.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
  return `À ton rythme : ${x} fois ${PARCOURS[S.parcours][1]} par an.`;
}

/* ---------- Lecture : les étapes ---------- */
// Elle attend que quelqu'un soit devant l'écran, et accueille de nouveau qui revient dix minutes plus tard.
const aSaluer = c => S.guide !== false && (!c.verrou || !N || !!N.face()) && !(Date.now() - (c.salue || 0) < 600000);
function enFace(oui) {
  const c = S.encours, b = $('[data-r=redire]'); if (!c?.verrou || c.etape !== 'seuil' || !b) return;
  if (!oui) { if (guide.fin) { guide.taire(); c.salue = 0; sauver(); } } else if (!guide.fin && aSaluer(c)) b.click();
}
async function vueSeuil(c) {
  const p0 = passage, [r, invitation] = souffleDuJour(), t = await texteVerset(r);
  if (p0 !== passage) return;
  poser(`<div class="seuil pile-l">
    <div class="pile"><h1>${c.rdv === 'essai' ? 'Essai du blocage' : c.verrou ? `C’est l’heure${S.nom ? ', ' + esc(S.nom) : ''}` : 'Avant de lire'}</h1>
      <p>${c.verrou ? 'Ton téléphone se débloquera quand tu auras lu à voix haute' : 'À lire à voix haute'} : <strong>${esc(nomLecture(c))}</strong>.</p>${c.hist ? tableau(c.hist) : ''}${bulle({ pose: 'lecture', texte: c.hist ? RECIT(c.hist).dit : c.verrou ? guide.verrou() : (Mascotte.connu(S.profil) ? Mascotte.phrase('commence', S.profil, etatRhema()) + ' ' : '') + tour(CONSEILS) })}</div>
    <div class="pile"><p class="parole">${esc(t)}</p><p class="doux">${titreVerset(r)}. ${invitation}</p></div>
    <div class="pile"><div class="rang"><button class="principal grandir" data-a="go">Commencer à lire</button><button data-r="redire">Écouter</button></div>${pied(c)}</div></div>`, { classe: 'plein' });
  guide.bouton($('[data-r=redire]'), () => { c.salue = Date.now(); sauver(); return guide.accueil(c); }, aSaluer(c));
  $('[data-a=go]').onclick = () => { guide.taire(); c.etape = 'lire'; c.auto = true; sauver(); VUES.lecture(); };
  brancherPied();
}
const pied = c => c.verrou
  ? `<div class="rang" style="justify-content:center;flex-wrap:wrap"><button class="nu" data-a="urgence">Appel d’urgence</button><a class="bouton nu" href="#/sortie">Je ne peux pas lire</a></div>`
  : `<div class="rang" style="justify-content:center"><a class="bouton nu" href="${c.hist ? '#/histoire/' + c.hist : '#/'}">Plus tard</a></div>`;
function brancherPied() { const b = $('[data-a=urgence]'); if (b) b.onclick = () => N.urgence(); }

async function vueLire(c) {
  const p0 = passage, m = morceau(c.ch[c.i]), r = m.r, o = m.a - 1, entier = await chapitre(m.l, m.c), vs = m.b || o ? entier.slice(o, m.b || undefined) : entier; // o : ce qu'il faut ajouter au rang pour avoir le numéro du verset
  if (p0 !== passage) return;
  if (N) N.preparerEcoute();
  suivi = new Ecoute.Suivi(vs, c.lus); feuillet = null;
  poser(`<div class="entete-lecture"><div class="rang entre"><h1 style="font-size:1.375rem">${c.hist ? esc(RECIT(c.hist).titre) : titreChap(r)}</h1><span class="doux petit" id="ou"></span></div>${c.hist ? `<p class="doux petit">${titrePassage([c.ch[c.i]])}</p>` : ''}<div class="jauge"><i id="jauge"></i></div></div>
    <div class="texte">${suivi.versets.map((V, i) => htmlVerset(r, i + o, V.morceaux.map((m, k) => `<span data-k="${k}">${esc(m.t)}</span>`).join(''), classeDit(`${r}.${i + 1 + o}`))).join('')}</div>
    <div style="margin-top:2rem">${pied(c)}</div>
    <div class="micro"><div><p class="entendu" id="entendu" aria-live="polite"></p><button class="large" id="oublis" hidden></button><button class="principal large" id="micro"></button>
      ${N || Reco ? '' : `<button class="large" id="manuel" style="margin-top:.5rem">J’ai lu ce ${c.hist ? 'passage' : 'chapitre'} à voix haute</button>`}</div></div>`, { classe: 'lecture' });
  brancherPied();
  const ps = [...vue.querySelectorAll('.verset')], micro = $('#micro'), ent = $('#entendu'), mots = suivi.mots.length, vus = [];
  let place = -1;
  const peindre = centrer => {
    const ici = suivi.fini ? -1 : Math.min(suivi.ici, vs.length - 1), oublis = suivi.oublis, loin = suivi.loin;
    let lus = 0;
    suivi.versets.forEach((V, i) => {
      const manque = oublis.includes(i), etat = V.lu.join('') + (i === ici) + (manque && Math.min(loin, V.debut + V.att.length));
      V.lu.forEach(x => { lus += x; });
      if (vus[i] === etat) return;
      vus[i] = etat;
      ps[i].classList.toggle('passe', suivi.complet(i)); ps[i].classList.toggle('actuel', i === ici);
      const s = motsLus(V);
      ps[i].querySelectorAll('[data-k]').forEach(x => { const k = +x.dataset.k; x.classList.toggle('lu', s.has(k)); x.classList.toggle('manque', manque && !!V.morceaux[k].j?.length && !s.has(k) && V.debut + V.att.findIndex(a => a.k === k) < loin); });
    });
    $('#jauge').style.width = (c.i + lus / mots) / c.ch.length * 100 + '%';
    $('#ou').textContent = c.ch.length > 1 ? `${c.hist ? 'Partie' : 'Chapitre'} ${c.i + 1} sur ${c.ch.length}` : `Verset ${Math.min(suivi.ici + 1, vs.length) + o}${o ? '' : ` sur ${vs.length}`}`;
    const b = $('#oublis'); b.hidden = !oublis.length || oublis.includes(suivi.ici);
    if (!b.hidden) b.textContent = oublis.length === 1 ? `Revenir au verset ${oublis[0] + 1 + o}, une phrase est à relire` : `${oublis.length} versets à compléter`;
    if ((centrer || ici !== place) && ps[ici]) ps[ici].scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    place = ici;
  };
  const bouton = () => {
    micro.classList.toggle('ecoute', voix.active);
    micro.innerHTML = voix.active ? `<span class="onde${voix.parle ? ' forte' : ''}" aria-hidden="true"><i></i><i></i><i></i></span>${voix.parle ? 'Je t’entends, continue' : voix.attente ? 'J’écris ce que tu as dit…' : 'Je t’écoute, lis à voix haute'}` : (place > 0 || c.i || c.lus ? 'Reprendre à voix haute' : 'Lire à voix haute');
  };
  const message = (t, alerte) => { ent.textContent = t; ent.classList.toggle('alerte', !!alerte); };
  const reprendre = i => { suivi.vers(i); peindre(true); message(consigne(suivi, i, o)); };
  const oreille = {
    entendu(t, final) {
      if (suivi.fini) return;
      const avant = suivi.ici, relisait = suivi.oublis.includes(avant), { erreurs, perdu } = suivi.entendre(t, final);
      if (final) { c.lus = suivi.memoire(); sauver(); }
      peindre();
      if (suivi.fini) return chapitreFini();
      const l = erreurs.filter(x => suivi.oublis.includes(x.i) || x.i === suivi.ici), e = l.find(x => !x.petit) || l[0];
      if (final && suivi.ici !== avant && suivi.oublis.includes(suivi.ici)) reprendre(suivi.ici); // retour à un oubli
      else if (e) message(`${e.dit ? `J’ai entendu « ${e.dit} » au lieu de « ${e.attendu} »` : `Je n’ai pas entendu « ${e.attendu} »`}. Relis, verset ${e.i + 1 + o} : « ${suivi.phrase(e.i, e.k)} »`, true);
      else if (final && !perdu && relisait && suivi.oublis.includes(suivi.ici)) message(consigne(suivi, suivi.ici, o));
      else message(perdu ? `J’ai entendu : ${t.slice(-110)}. Je ne retrouve pas ce passage.` : t.slice(-140), perdu);
    },
    etat: bouton,
    message(t) { message(t, true); },
    arret() { bouton(); },
  };
  const ecouter = () => { voix.demarrer(oreille); message(`Lis à partir du verset ${Math.min(suivi.ici, vs.length - 1) + 1 + o}. Chaque mot s’allume quand je l’ai entendu.`); bouton(); };
  const chapitreFini = () => {
    c.i++; delete c.lus;
    if (c.rdv !== 'essai' && !m.b && r === S.pos.join('.')) S.pos = apres(S.pos);
    if (c.i < c.ch.length) { c.auto = voix.active || !N && !Reco; voix.arreter(); sauver(); dire(`${titrePassage([c.ch[c.i - 1]])} terminé`); vueLire(c); } else terminer();
  };
  if (!voix.possible()) { message(N ? 'Aucun service de reconnaissance vocale sur ce téléphone. Installe ou active l’application Google, ou passe par « Je ne peux pas lire ».' : 'Ce navigateur ne sait pas écouter ta voix. Chrome et Safari le font.', true); micro.disabled = true; }
  else message('');
  micro.onclick = () => { if (voix.active) { voix.pauser(); message('En pause.'); bouton(); } else ecouter(); };
  $('#oublis').onclick = () => reprendre(suivi.oublis[0]);
  ps.forEach((p, i) => p.addEventListener('click', e => { if (suivi.oublis.includes(i) && i !== suivi.ici) { e.stopPropagation(); reprendre(i); } }));
  if ($('#manuel')) $('#manuel').onclick = chapitreFini;
  peindre(!!c.lus); bouton();
  if (c.auto && !micro.disabled) { c.auto = false; ecouter(); }
}
// Morceaux de texte entendus. Un « l’ » ou un « d’ » s'allume avec le mot qu'il précède.
function motsLus(V) {
  const s = new Set(V.morceaux.keys());
  V.att.forEach((a, k) => { if (!V.lu[k]) s.delete(a.k); });
  V.morceaux.forEach((m, k) => { if (!m.j) s.delete(k); else if (!m.j.length) { const n = V.morceaux.findIndex((x, y) => y > k && x.j?.length); if (n > 0 && !s.has(n)) s.delete(k); } });
  return s;
}
// Ce qu'il faut relire dans un verset : la phrase entière, pas le mot seul.
function consigne(s, i, o = 0) {
  const V = s.versets[i], p = s.phrases(i), m = motsManquants(V);
  if (p.length > 2 || m.length > 6 || !V.lu.some(x => x)) return `Lis le verset ${i + 1 + o}.`;
  return `Verset ${i + 1 + o}, relis : ${p.map(x => `« ${x} »`).join(' puis ')}`;
}
const motsManquants = V => { const s = motsLus(V); return V.morceaux.filter((m, k) => m.j?.length && !s.has(k)).map(m => m.t); };

function vueChoisir(c) {
  const n = VERSETS_JOUR - retenusDuJour().length;
  poser(`<div class="seuil pile-l"><div class="pile"><h1>Tu as tout lu</h1>
    <p>${n > 0 ? `Retiens encore ${pluriel(n, 'verset')} pour terminer${c.verrou ? ' et débloquer ton téléphone' : ''}. Ouvre un chapitre et touche le verset qui t’a parlé.` : 'Tes versets du jour sont choisis.'}</p></div>
    <div class="pile">${n > 0 ? c.ch.map(r => `<a class="bouton large" href="#/bible/${r.replace('.', '/')}">${titreChap(r)}</a>`).join('') : '<button class="principal large" data-a="fin">Terminer</button>'}</div>
    ${n > 0 ? pied(c) : ''}</div>`, { classe: 'plein' });
  if (n <= 0) $('[data-a=fin]').onclick = terminer;
  brancherPied();
}

/* Sortie de secours : lente et écrite, mais toujours possible. Google interdit d'enfermer quelqu'un dans une application. */
const PHRASE = 'Je remets ma lecture à plus tard', ATTENTE = 120;
function vueSortie() {
  const c = S.encours;
  if (!c?.verrou) return aller('#/');
  const panne = voix.panne >= 3 || !voix.possible() || !etatNatif().micro, essai = c.rdv === 'essai';
  let reste = essai ? 5 : ATTENTE;
  poser(`<div class="seuil pile-l"><div class="pile"><h1>Je ne peux pas lire</h1>
    <p>${panne && !essai ? 'L’écoute ne fonctionne pas en ce moment, tu peux donc sortir.' : `Tu peux sortir sans avoir lu. ${c.hist ? 'L’histoire t’attendra' : 'Tes chapitres t’attendront'}.`} Touche les mots dans l’ordre pour écrire « ${PHRASE} », puis patiente jusqu’à la fin du décompte.</p>
      <p class="parole" id="phrase" aria-live="polite"></p><div class="puces" id="mots">${[...PHRASE.split(' ')].sort((a, b) => a.length % 3 - b.length % 3 || a.localeCompare(b)).map(m => `<button>${m}</button>`).join('')}</div></div>
    <div class="pile"><button class="large" data-a="sortir" disabled></button><a class="bouton principal large" href="#/lecture">Revenir à la lecture</a>
    <div class="rang" style="justify-content:center"><button class="nu" data-a="urgence">Appel d’urgence</button></div></div></div>`, { classe: 'plein' });
  brancherPied();
  const b = $('[data-a=sortir]'), p = $('#phrase'), mots = PHRASE.split(' ');
  let k = 0;
  const maj = () => { b.textContent = reste > 0 ? `Débloquer dans ${Math.floor(reste / 60)}:${String(reste % 60).padStart(2, '0')}` : 'Débloquer sans avoir lu'; b.disabled = reste > 0 || k < mots.length; };
  const h = setInterval(() => { if (!b.isConnected) return clearInterval(h); if (!document.hidden && reste > 0) reste--; maj(); }, 1000);
  $('#mots').onclick = x => { if (x.target.textContent !== mots[k]) return; x.target.disabled = true; p.textContent = mots.slice(0, ++k).join(' '); maj(); };
  maj();
  b.onclick = () => {
    clearInterval(h);
    c.verrou = false; if (essai) S.encours = null; else { c.etape = 'seuil'; S.coeur.sortie = Coeur.numJour(jour()); }
    sauver(); N.sortir(c.rdv || ''); if (etatNatif().verrou) synchroniserVerrou(); aller('#/');
  };
}

/* ---------- Choisir une heure ---------- */
// L'horloge d'Android n'est pas la nôtre : ses boutons y sont peu visibles. Ici, tout tient à l'écran, et « Valider » y reste.
const champHeure = (h, id = '') => `<button type="button" class="large" data-h aria-label="Changer l’heure, ${heure(h)}">${heure(h)}</button><input type="hidden" ${id && `id="${id}"`} value="${h}">`;
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-h]'); if (!b) return;
  const i = b.nextElementSibling, h = await choisirHeure(i.value); if (!h || h === i.value) return;
  i.value = h; b.textContent = heure(h); b.setAttribute('aria-label', `Changer l’heure, ${heure(h)}`); i.dispatchEvent(new Event('change'));
});
function choisirHeure(depart) {
  return new Promise(ok => {
    let t = minutes(depart), r = null;
    const deux = x => String(x).padStart(2, '0'), cases = (n, k, pas) => `<div class="heures" data-g="${n}">${suite(0, k - 1).map(x => `<button data-v="${x * pas}">${deux(x * pas)}</button>`).join('')}</div>`;
    feuille.innerHTML = `<div class="pile choix-heure"><h2>Choisir l’heure</h2>
      <div class="rang entre"><button data-m="-1" aria-label="Une minute de moins">− 1 min</button><output class="heure" aria-live="polite"></output><button data-m="1" aria-label="Une minute de plus">+ 1 min</button></div>
      <div><span class="etiquette">Heure</span>${cases('h', 24, 1)}</div><div><span class="etiquette">Minutes</span>${cases('m', 12, 5)}</div>
      <div class="rang valider"><button data-r="non">Annuler</button><button class="principal grandir" data-r="oui"></button></div></div>`;
    const montrer = () => {
      const h = Math.floor(t / 60), m = t % 60, dit = heure(`${deux(h)}:${deux(m)}`);
      $('output', feuille).textContent = dit; $('[data-r=oui]', feuille).textContent = `Valider ${dit}`;
      feuille.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === (b.parentElement.dataset.g === 'h' ? h : m)));
    };
    feuille.onclick = e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if (d.r) { if (d.r === 'oui') r = `${deux(Math.floor(t / 60))}:${deux(t % 60)}`; return feuille.close(); }
      if (d.m) t = (t + +d.m + 1440) % 1440; else t = b.parentElement.dataset.g === 'h' ? +d.v * 60 + t % 60 : t - t % 60 + +d.v;
      montrer();
    };
    feuille.addEventListener('close', () => { feuille.onclick = null; ok(r); }, { once: true });
    montrer(); feuille.showModal(); feuille.scrollTop = 0;
  });
}

/* ---------- Blocs de réglages ---------- */
/** hist : les créneaux d'histoire, sinon ceux des chapitres. */
function blocRdv(el, hist) {
  const J = [[1, 'L', 'lundi'], [2, 'M', 'mardi'], [3, 'M', 'mercredi'], [4, 'J', 'jeudi'], [5, 'V', 'vendredi'], [6, 'S', 'samedi'], [0, 'D', 'dimanche']];
  const but = Math.ceil(OBJECTIF * chapDuParcours() / 365);
  const dessiner = () => {
    const rs = S.rdvs.filter(r => !!r.hist === !!hist);
    el.innerHTML = rs.map((r, i) => `<div class="carte pile" data-i="${i}">
        <div class="rang entre"><div class="grandir"><span class="etiquette">Heure</span>${champHeure(r.h)}</div>
          ${hist ? '' : `<div><span class="etiquette">Chapitres</span><span class="pas"><button data-p="-1" aria-label="Un chapitre de moins" ${r.n < 2 ? 'disabled' : ''}>−</button><output>${r.n}</output><button data-p="1" aria-label="Un chapitre de plus" ${r.n > 29 ? 'disabled' : ''}>+</button></span></div>`}</div>
        <div class="jours">${J.map(([d, t, nom]) => `<button data-j="${d}" aria-label="${nom}" aria-pressed="${r.j.includes(d)}">${t}</button>`).join('')}</div>
        ${rs.length > 1 ? '<button class="nu petit" data-a="oter">Supprimer ce créneau</button>' : ''}</div>`).join('')
      + (rs.some(r => S.rdvs.some(x => x !== r && minutes(x.h) >= minutes(r.h) && memeJour(x, r) && minutes(x.h) - minutes(r.h) < r.n * MINUTES_CHAPITRE)) ? '<p class="doux">Deux créneaux sont très proches. Si le second sonne pendant ta lecture, il commencera juste après.</p>' : '')
      + `<button class="large" data-a="ajout">Ajouter un créneau</button>
      ${hist ? '' : `<p class="doux">${rythme()}</p>`}
      ${!hist && parJour() < but - .01 ? `<div class="note pile"><p>Pour ${OBJECTIF} fois dans l’année, il faut ${pluriel(but, 'chapitre')} par jour.</p><button class="large" data-a="but">Passer à ${but} par jour, en ${but > 3 ? '3 créneaux' : '1 créneau'}</button></div>` : ''}`;
    el.querySelectorAll('[data-i]').forEach(k => {
      const r = rs[k.dataset.i];
      $('input', k).onchange = e => {
        // Nouvelle heure, nouveau créneau : une lecture déjà faite aujourd'hui ne l'annule pas.
        if (e.target.value && occupe(r, e.target.value)) { dessiner(); return dire('Tu as déjà un créneau à cette heure'); }
        if (e.target.value && e.target.value !== r.h) { r.h = e.target.value; r.id = 'r' + Date.now(); }
        maj(); if (S.pret) dire(annonceProchain());
      };
      k.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { r.n += +b.dataset.p; maj(); });
      k.querySelectorAll('[data-j]').forEach(b => b.onclick = () => { const d = +b.dataset.j; if (!r.j.includes(d) && occupe(r, r.h, [d])) return dire('Tu as déjà un créneau à cette heure ce jour-là'); if (!r.j.includes(d)) r.j.push(d); else if (r.j.length > 1) r.j = r.j.filter(x => x !== d); maj(); });
      const o = $('[data-a=oter]', k); if (o) o.onclick = () => { S.rdvs = S.rdvs.filter(x => x !== r); maj(); };
    });
    $('[data-a=ajout]', el).onclick = () => { S.rdvs.push({ id: 'r' + Date.now(), h: heureLibre(), n: hist ? 1 : 3, j: [1, 2, 3, 4, 5, 6, 0], ...(hist && { hist: 1 }) }); maj(); if (S.pret) dire('Créneau ajouté. Tu peux changer son heure.'); };
    const b = $('[data-a=but]', el);
    if (b) b.onclick = () => {
      const h1 = rs[0].h, tous = [1, 2, 3, 4, 5, 6, 0], histoires = S.rdvs.filter(r => r.hist);
      if (but <= 3) S.rdvs = [{ ...rs[0], n: but, j: tous }];
      else { const t = Math.floor(but / 3); S.rdvs = [{ id: rs[0].id, h: h1 < '12:00' ? h1 : '06:00', n: but - 2 * t, j: tous }, { id: 'midi', h: '12:30', n: t, j: tous }, { id: 'soir', h: '20:00', n: t, j: tous }]; }
      S.rdvs.push(...histoires);
      maj();
    };
  };
  const maj = () => { programmer(); dessiner(); };
  dessiner();
}

function blocParcours(el) {
  const dessiner = () => {
    const ls = [...new Set(listeParcours().map(r => +r.split('.')[0]))].sort((a, b) => a - b);
    el.innerHTML = `<label><span>Ce que je lis</span><select id="p">${Object.entries(PARCOURS).map(([k, [t]]) => `<option value="${k}" ${k === S.parcours ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <div class="rang"><label class="grandir"><span>Prochain livre</span><select id="l">${ls.map(l => `<option value="${l}" ${l === S.pos[0] ? 'selected' : ''}>${nomLivre(l)}</option>`).join('')}</select></label>
      <label style="width:7rem"><span>Chapitre</span><select id="c">${suite(1, nbChap(S.pos[0])).map(c => `<option ${c === S.pos[1] ? 'selected' : ''}>${c}</option>`).join('')}</select></label></div>`;
    const maj = () => { if (S.encours && !S.encours.verrou && !S.encours.hist) S.encours = null; else if (S.encours) delete S.encours.avant; sauver(); dessiner(); };
    $('#p', el).onchange = e => { S.parcours = e.target.value; const ls = listeParcours(); if (!ls.includes(S.pos.join('.'))) S.pos = ls[0].split('.').map(Number); maj(); };
    $('#l', el).onchange = e => { S.pos = [+e.target.value, 1]; maj(); };
    $('#c', el).onchange = e => { S.pos[1] = +e.target.value; maj(); };
  };
  dessiner();
}

// L'application du Play Store est mise à jour par lui.
const magasin = () => !!N && !!JSON.parse(N.maj()).magasin;
// Avant d'ouvrir l'accessibilité : dire à quoi elle sert, et attendre un oui. Fermer la fenêtre vaut un non.
function accordGarde() {
  return new Promise(ok => {
    feuille.innerHTML = `<div class="pile"><h2>Rhema Bible et l’accessibilité</h2>
      <p>Pour bloquer ton téléphone à l’heure que tu choisis, Rhema Bible utilise le service d’accessibilité d’Android (AccessibilityService API).</p>
      <p><strong>Ce qu’il fait</strong></p><ul class="puces-texte"><li>Il affiche ta lecture par-dessus les autres applications jusqu’à la fin.</li><li>Il regarde le nom de l’application ouverte, pour laisser passer les appels, les réveils et les urgences.</li></ul>
      <p><strong>Ce qu’il ne fait pas</strong></p><p>Il ne lit pas le contenu de ton écran, ni ce que tu tapes. Il n’envoie et ne partage rien.</p>
      <p>Tu peux le couper dans les réglages d’Android quand tu veux. Pendant une lecture, touche d’abord « Je ne peux pas lire » pour sortir.</p>
      <p class="doux petit">Si tu acceptes, la page Accessibilité s’ouvre : va dans « Applis installées », choisis Rhema Bible et active-la.</p>
      <button class="principal large" data-r="oui">J’accepte</button><button class="large" data-r="non">Non merci</button></div>`;
    let r = false; feuille.onclick = e => { const b = e.target.closest('[data-r]'); if (b) { r = b.dataset.r === 'oui'; feuille.close(); } };
    feuille.addEventListener('close', () => { feuille.onclick = null; ok(r); }, { once: true }); feuille.showModal(); feuille.scrollTop = 0;
  });
}
let blocage = null;
function blocBlocage(el) {
  if (!N) { el.innerHTML = `<p>Un site ne peut pas bloquer un téléphone. Sur Android, installe l’application Rhema Bible : elle garde l’écran bloqué jusqu’à la fin de ta lecture.</p><a class="bouton" href="${APK}">Télécharger pour Android</a>`; return; }
  const dessiner = () => {
    const e = etatNatif(), pret = e.micro && e.garde && S.voixOk;
    const ligne = (ok, t, d, k, b = 'Autoriser') => `<li class="rang"><div class="grandir"><strong>${t}</strong><br><span class="doux petit">${d}</span></div>${ok ? `<span class="ok">✓ Prêt</span>${k === 'voix' ? '<button data-d="voix">Refaire</button>' : ''}` : `<button data-d="${k}">${b}</button>`}</li>`;
    el.innerHTML = `<ul class="liste">
      ${ligne(e.garde, 'Garder la lecture à l’écran', 'Avec l’accessibilité d’Android, la lecture recouvre tout le téléphone jusqu’à la fin.', 'garde', 'Activer')}
      ${ligne(e.micro, 'Micro', e.moteur ? 'Pour entendre chaque mot de ta lecture. Tout reste dans ton téléphone, sans Internet, et aucun son n’est gardé.' : 'Pour entendre ta lecture. Ce téléphone a trop peu de mémoire pour l’écoute de Rhema, c’est donc celle d’Android qui transcrit, avec moins de précision.', 'micro')}
      ${e.micro ? ligne(S.voixOk, 'Essai de ta voix', S.voixOk ? 'Tu peux le refaire quand tu veux.' : 'Lis un verset, je te montre chaque mot entendu.', 'voix', 'Essayer') : ''}
      ${ligne(e.appels, 'Laisser passer les appels', 'Pour reconnaître un appel, même en silencieux. Android dit « gérer les appels » : Rhema n’appelle personne.', 'appels')}
      ${ligne(e.silence, 'Faire taire les autres notifications', 'Pendant la lecture, seuls les appels et tes réveils passent.', 'silence')}
      ${ligne(e.notif, 'Notification de Rhema', 'Pour te prévenir quand c’est l’heure.', 'notif')}
      ${e.alarme === false ? ligne(false, 'Sonner à l’heure exacte', 'Sans cet accord, Android peut lancer ta lecture avec quelques minutes de retard.', 'alarme') : ''}
      ${ligne(e.batterie, 'Fonctionner en arrière-plan', 'Pour que l’heure soit respectée même écran éteint.', 'batterie')}
      ${ligne(e.superpo, 'Afficher par-dessus les autres applis', 'Prend le relais si Android coupe la première autorisation.', 'superpo')}</ul>
      <div id="test-voix"></div>
      ${e.garde || magasin() ? '' : `<div class="note pile"><p>Si Android refuse (« paramètre restreint ») : ouvre la fiche de l’appli, touche ⋮ en haut à droite, puis « Autoriser les paramètres restreints ».</p><button data-d="fiche">Ouvrir la fiche de l’appli</button></div>`}
      <label class="bascule"><span><strong>Bloquer mon téléphone à l’heure choisie</strong>${pret ? '' : '<span class="aide">Termine d’abord les étapes ci-dessus.</span>'}</span><input type="checkbox" role="switch" id="arme" ${S.arme ? 'checked' : ''} ${pret || S.arme ? '' : 'disabled'}></label>
      <p class="${S.arme && e.garde && e.prochain ? 'ok' : 'doux'}">${annonceProchain(e)}</p>
      <label class="bascule"><span><strong>Exiger 3 versets retenus</strong><span class="aide">Le téléphone reste bloqué tant que tu ne les as pas choisis.</span></span><input type="checkbox" role="switch" id="exiger" ${S.exiger3 ? 'checked' : ''}></label>
      <p class="doux">Si tu ne peux pas lire, tu peux toujours sortir après 2 minutes d’attente.</p>
      ${pret ? '<button class="large" data-d="essayer">Essayer maintenant avec le Psaume 117 (2 versets)</button>' : ''}
      <details><summary>Ce que le blocage a fait</summary><p class="doux petit">Si le téléphone ne s’est pas bloqué à l’heure, la raison est ici.</p><pre class="petit" id="trace"></pre><button data-a="trace">Partager</button></details>
      ${e.proprio ? '<div class="note pile"><p>Blocage total actif : Rhema est propriétaire de l’appareil.</p><button data-d="rendre">Désactiver le blocage total</button></div>' : ''}`;
    $('#arme', el).onchange = x => { S.arme = x.target.checked; programmer(); dessiner(); };
    $('#trace', el).textContent = N.journal() || 'Rien pour l’instant.'; $('[data-a=trace]', el).onclick = () => N.partager(`Rhema\n${JSON.stringify(etatNatif())}\n${N.journal()}`);
    $('#exiger', el).onchange = x => { S.exiger3 = x.target.checked; sauver(); };
    el.querySelectorAll('[data-d]').forEach(b => b.onclick = () => {
      const k = b.dataset.d;
      if (k === 'voix') return essaiVoix($('#test-voix', el), dessiner);
      if (k === 'essayer') return N.essayer();
      if (k === 'garde') return accordGarde().then(oui => { if (oui) N.demander(k); });
      if (k === 'batterie' && magasin()) dire('Choisis Rhema Bible dans la liste, puis « Ne pas optimiser »');
      N.demander(k);
    });
  };
  blocage = () => { if (el.isConnected && !voix.active) dessiner(); };
  dessiner();
}

const ESSAIS = ['19.119.105', '43.3.16', '23.40.31', '19.23.4'];
let essaiNo = 0;
async function essaiVoix(el, fini) {
  const ref = ESSAIS[essaiNo++ % ESSAIS.length], t = await texteVerset(ref), s = new Ecoute.Suivi([t]), V = s.versets[0];
  voix.arreter();
  el.innerHTML = `<div class="carte pile essai"><p>Lis ce verset à voix haute, à ton rythme :</p><p class="parole trous" id="te-v"></p><p id="te" aria-live="polite"></p>
    <button class="principal large" id="te-b"></button><div class="rang"><button class="grandir" id="te-r">Recommencer</button><button class="nu grandir" id="te-f">Fermer</button></div></div>`;
  el.scrollIntoView({ block: 'nearest' });
  let dit = '', fait = false;
  const peindre = () => { const l = motsLus(V); $('#te-v', el).innerHTML = V.morceaux.map((m, k) => `<span class="${l.has(k) ? 'lu' : dit && m.j?.length ? 'manque' : ''}">${esc(m.t)}</span>`).join(''); };
  const dire2 = x => { const p = $('#te', el); if (p) p.textContent = x; };
  const bouton = () => { const b = $('#te-b', el); if (!b) return; b.hidden = fait; b.classList.toggle('ecoute', voix.active); b.textContent = !voix.active ? (dit ? 'Reprendre' : 'Commencer') : voix.parle ? 'Je t’entends, continue' : voix.attente ? 'J’écris ce que tu as dit…' : 'Je t’écoute'; };
  const oreille = {
    entendu(x, f) {
      if (fait) return;
      s.entendre(x, f); if (f) dit += (dit ? ' ' : '') + x;
      peindre();
      const m = motsManquants(V), n = V.morceaux.filter(o => o.j?.length).length;
      if (s.fini) { fait = true; voix.arreter(); S.voixOk = true; sauver(); dire2(`Tes ${n} mots sont entendus. J’ai écrit : « ${dit || x} »`); $('#te-r', el).textContent = 'Refaire avec un autre verset'; $('#te-f', el).textContent = 'Terminer'; dire('Je t’entends bien'); }
      else dire2(`J’ai écrit : « ${f ? dit : x} »${f ? ` Il manque ${m.length === 1 ? 'un mot' : m.length + ' mots'} sur ${n} : relis ${m.length > 6 || s.phrases(0).length > 2 ? 'le verset' : s.phrases(0).map(y => `« ${y} »`).join(' puis ')}.` : ''}`);
    },
    etat: bouton, message: dire2, arret: bouton,
  };
  const partir = () => { voix.demarrer(oreille); bouton(); };
  $('#te-b', el).onclick = () => { if (voix.active) { voix.pauser(); bouton(); } else partir(); };
  $('#te-r', el).onclick = () => essaiVoix(el, fini);
  $('#te-f', el).onclick = () => { voix.arreter(); el.innerHTML = ''; fini(); };
  peindre();
  if (!voix.possible()) { dire2('Aucun service de reconnaissance vocale sur ce téléphone. Installe ou active l’application Google.'); $('#te-b', el).disabled = true; return bouton(); }
  partir();
}

/* Écrire une note en parlant : la dictée ajoute les phrases, ponctuation comprise. */
function dicter(champ) {
  if (!voix.possible()) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'petit';
  const peindre = () => { const ici = voix.active && voix.sur === oreille; b.classList.toggle('ecoute', ici); b.textContent = ici ? (voix.attente && !voix.parle ? 'J’écris…' : 'Je t’écoute. Toucher pour arrêter') : 'Dicter'; };
  const oreille = {
    entendu(t, f) { if (!f || !champ.isConnected) return; champ.value += (champ.value && !/\s$/.test(champ.value) ? ' ' : '') + t; champ.dispatchEvent(new Event('input')); },
    etat: peindre, message: dire, arret: peindre,
  };
  b.onclick = e => { e.preventDefault(); if (voix.active && voix.sur === oreille) { voix.pauser(); peindre(); } else { const avant = voix.sur; voix.arreter(); avant?.arret(); voix.demarrer(oreille); peindre(); } };
  champ.closest('label').after(b); peindre();
}

/* Mises à jour : l'application se remplace elle-même, les notes et la progression restent. */
let majour = null;
const enMo = t => `${Math.max(1, Math.round(t / 1e6))} Mo`;
function actionMaj(u) {
  if (u.etat === 'cherche') return ['Je cherche…'];
  if (u.etat === 'telecharge') return [`Téléchargement, ${u.pourcent} %`];
  if (u.etat === 'installe') return ['Installation. Rhema se ferme, rouvre-la dans un instant.'];
  if (!u.nouvelle) return ['Chercher une mise à jour', 'majChercher'];
  if (!u.permise) return ['Autoriser Rhema à se mettre à jour', 'sources'];
  return u.prete ? ['Installer', 'majInstaller'] : [`Télécharger et installer (${enMo(u.taille)})`, 'majChercher'];
}
function brancherMaj(b, faire) { if (b && faire) b.onclick = () => { if (faire === 'sources') { dire('Active « Autoriser cette source », puis reviens'); N.demander('sources'); } else N[faire](); }; }
function blocMaj(el) {
  if (magasin()) { el.innerHTML = `<p>Version ${esc(JSON.parse(N.maj()).version)}. Les nouvelles versions arrivent par Google Play.</p><button class="large" id="maj-b">Voir dans Google Play</button>`; $('#maj-b', el).onclick = () => N.majChercher(); return; }
  const dessiner = () => {
    const u = JSON.parse(N.maj()), [texte, faire] = actionMaj(u);
    el.innerHTML = `<p>${u.nouvelle ? `<strong>La version ${esc(u.nouvelle)} est disponible.</strong> Tu as la ${esc(u.version)}.` : `Version ${esc(u.version)}${u.vue ? ', à jour' : ''}.`}</p>
      ${u.message ? `<p class="${u.etat === 'erreur' ? 'note' : 'doux'}" aria-live="polite">${esc(u.message)}</p>` : ''}
      <button class="large ${u.nouvelle && faire ? 'principal' : ''}" id="maj-b" ${faire ? '' : 'disabled'}>${texte}</button>
      ${u.nouvelle && !u.permise ? '<p class="doux petit">Une seule fois : Android ouvre une page, active « Autoriser cette source ». Tes notes et ta progression sont gardées à chaque mise à jour.</p>' : ''}
      <label class="bascule"><span><strong>Mettre à jour toute seule</strong><span class="aide">En Wi-Fi, jamais pendant ta lecture. Android peut te demander de confirmer.</span></span><input type="checkbox" role="switch" id="maj-auto" ${u.auto ? 'checked' : ''}></label>`;
    brancherMaj($('#maj-b', el), faire);
    $('#maj-auto', el).onchange = x => N.majAuto(x.target.checked);
  };
  majour = () => { if (el.isConnected) dessiner(); };
  dessiner();
}
// Sur l'accueil : seulement quand il y a quelque chose à toucher.
function annonceMaj(el) {
  const dessiner = () => {
    const u = JSON.parse(N.maj()), [texte, faire] = actionMaj(u);
    el.innerHTML = u.nouvelle ? `<div class="note pile"><p>Rhema Bible ${esc(u.nouvelle)} est disponible. Tes notes restent.</p><button class="large" ${faire ? '' : 'disabled'}>${texte}</button></div>` : '';
    brancherMaj($('button', el), faire);
  };
  majour = () => { if (el.isConnected) dessiner(); };
  dessiner();
}

let appelEnCours = false;
function montrerAppel() { const b = $('#appel'); b.hidden = !(appelEnCours && S.encours?.verrou); b.onclick = () => N.appel(); }

function partager(t) {
  if (N) N.partager(t);
  else if (navigator.share) navigator.share({ text: t }).catch(() => {});
  else navigator.clipboard.writeText(t).then(() => dire('Copié'));
}

/* ---------- Navigation ---------- */
function afficher() {
  const p0 = ++passage;
  voix.arreter(); if (feuille.open) feuille.close();
  deselectionner(); parole.arreter(); moi.arreter(); if (guide.fin && guide.page !== location.hash) guide.taire();
  document.body.classList.toggle('nuit', !!S.encours?.verrou); montrerAppel();
  let h = location.hash || '#/';
  if (!S.encours?.verrou) { // première ouverture : le tutoriel, puis les réglages
    if (!S.tuto && h !== '#/tutoriel' && (!S.pret || h === '#/')) return location.replace('#/tutoriel');
    if (!S.pret && !/^#\/(bienvenue|tutoriel|compte)$/.test(h)) return location.replace('#/bienvenue');
  }
  if (!autorise(h)) return location.replace('#/lecture');
  const [, v, ...a] = h.split('/').map(decodeURIComponent);
  Promise.resolve((VUES[v] && v !== 'accueil' ? VUES[v](...a) : VUES.accueil())).catch(e => { console.error(e); if (p0 === passage) poser(`<div class="pile"><h1>Cette page n’a pas pu s’ouvrir</h1><p>Vérifie ta connexion, puis réessaie.</p><a class="bouton principal" href="#/">Aujourd’hui</a></div>`, { actif: 'jour' }); });
}
addEventListener('hashchange', afficher);

// Appelé par Android : { verrou | etat | voix | pause | retour }
window.Rhema = {
  natif(type, d) {
    if (type === 'voix') voix.recu(d.e, d.t);
    else if (type === 'verrou') { S.encours && voix.arreter(); synchroniserVerrou(); afficher(); }
    else if (type === 'etat') { synchroniserVerrou(); blocage && blocage(); majour && majour(); if (LIVRES.length) { ouvrirVersetVoulu(); saluer(); } }
    else if (type === 'maj') { majour && majour(); }
    else if (type === 'voixrhema') { voixPrete && voixPrete(); }
    else if (type === 'google') { attenteGoogle && attenteGoogle(d); }
    else if (type === 'parole') d.e === 'bouche' || d.e === 'mot' ? Colombe.recu(d.e, d.t) : parole.recu(d.e, d.t);
    else if (type === 'lecteur') parole.commander(d.e);
    else if (type === 'face') enFace(d.en);
    else if (type === 'appel') { appelEnCours = d.en; montrerAppel(); }
    else if (type === 'pause') { annonce.parti = Date.now(); if (guide.fin) guide.taire(); if (voix.active) { voix.active = false; voix.parle = false; voix.sur?.message('En pause.'); voix.sur?.arret(); } }
  },
  // true si le retour a été traité ici
  retour() {
    if (feuille.open) { feuille.close(); return true; }
    if (choisis.size || crayon.actif) { deselectionner(); return true; }
    const h = location.hash;
    if (S.encours?.verrou) { if (h !== '#/lecture') location.replace('#/lecture'); return true; }
    if (!h || h === '#/' || h === '#/bienvenue' || h === '#/tutoriel' && !S.pret) return false;
    history.back(); setTimeout(() => { if (location.hash === h) aller('#/'); }, 200);
    return true;
  },
};
