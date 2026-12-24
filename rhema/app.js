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
  nom: '', pret: false, arme: false, voixOk: false, exiger3: false, secours: true, sorties: [],
  rdvs: [{ id: 'r1', h: '06:00', n: 3, j: [1, 2, 3, 4, 5, 6, 0] }],
  parcours: 'bible', pos: [1, 1], encours: null,
  lectures: [], journal: [], marques: {}, retenus: [], notes: [], tags: {}, histo: [],
  vue: { theme: 'auto', taille: 19, continu: false, mots: false, version: 'lsg', vitesse: 1 },
};
let S = lireEtat();
function lireEtat() {
  let brut = null;
  try { brut = JSON.parse((N ? N.charger() : localStorage.getItem('rhema')) || 'null'); } catch (e) { console.error(e); }
  return { ...JSON.parse(JSON.stringify(DEFAUT)), ...brut };
}
function sauver() {
  const t = JSON.stringify(S);
  if (N) N.sauver(t); else localStorage.setItem('rhema', t);
}
function programmer() {
  S.rdvs.sort((a, b) => a.h.localeCompare(b.h));
  sauver();
  if (N) N.programmer(JSON.stringify({ arme: S.arme, rdvs: S.rdvs }));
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
    if (g && g.l === l && g.b === c - 1) g.b = c; else groupes.push({ l, a: c, b: c });
  }
  return groupes.map(g => g.a === g.b ? titreChap(`${g.l}.${g.a}`) : `${g.l === 19 ? 'Psaumes' : nomLivre(g.l)} ${g.a} à ${g.b}`).join(', ');
}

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
const parJour = () => S.rdvs.reduce((s, r) => s + r.n * r.j.length / 7, 0);
const fait = (id, d) => S.lectures.some(x => x.rdv === id && (x.du || x.d) === d);
function prochainRdv() {
  for (let k = 0; k < 8; k++) {
    const d = new Date(); d.setDate(d.getDate() + k);
    const r = S.rdvs.find(r => r.j.includes(d.getDay()) && !fait(r.id, jour(d)));
    if (r) return { ...r, d: jour(d), k };
  }
  return null;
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

/* ---------- Voix ---------- */
const Reco = window.SpeechRecognition || window.webkitSpeechRecognition;
const voix = {
  active: false, dernier: '', sur: null, panne: 0, r: null,
  possible: () => N ? etatNatif().voix : !!Reco,
  demarrer(sur) {
    this.sur = sur; this.active = true; this.dernier = '';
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
  arreter() {
    if (!this.active && !this.r) return;
    this.active = false;
    if (N) N.taire(); else if (this.r) { this.r.onend = null; try { this.r.abort(); } catch (_) {} this.r = null; }
  },
  recu(e, t) {
    if (!this.sur) return;
    if (e === 'partiel') { this.panne = 0; this.dernier = t; this.sur.entendu(t, false); }
    else if (e === 'final') { this.panne = 0; this.dernier = ''; this.sur.entendu(t, true); }
    else if (e === 'coupe') { if (this.dernier) { const d = this.dernier; this.dernier = ''; this.sur.entendu(d, true); } }
    else if (e === 'souci') { this.panne++; this.sur.message(t); }                      // l'écoute se relance seule
    else if (e === 'erreur') { this.panne += 3; this.active = false; this.sur.message(t); this.sur.arret(); }
  },
};

/* ---------- Session de lecture ---------- */
let suivi = null;
function nouvelleSession(rdv, verrou) {
  S.encours = rdv === 'essai'
    ? { ch: ['19.117'], i: 0, v: 0, rdv, verrou, etape: 'seuil', t: Date.now() }
    : { ch: prochains((S.rdvs.find(r => r.id === rdv) || { n: 3 }).n), i: 0, v: 0, rdv, verrou, etape: 'seuil', t: Date.now() };
  sauver();
}
function synchroniserVerrou() {
  const e = etatNatif();
  if (e.verrou) {
    const c = S.encours;
    if (!c || (c.rdv === 'essai') !== (e.rdv === 'essai')) nouvelleSession(e.rdv, true);
    else if (!c.verrou) { c.verrou = true; c.rdv = e.rdv; sauver(); }
    S.encours.du = jour(new Date(e.debut)); sauver(); // après minuit, la lecture compte pour la veille
    if (!autorise(location.hash)) location.replace('#/lecture');
  } else if (S.encours && S.encours.verrou) {
    if (S.encours.rdv === 'essai') S.encours = null; else S.encours.verrou = false;
    sauver();
  }
}
const autorise = h => !S.encours?.verrou || /^#\/(lecture|sortie)$/.test(h) || (S.encours.etape === 'choisir' && /^#\/bible\/\d+\/\d+$/.test(h));

function terminer() {
  const c = S.encours, essai = c.rdv === 'essai';
  voix.arreter();
  if (!essai && S.exiger3 && retenusDuJour().length < VERSETS_JOUR) { c.etape = 'choisir'; sauver(); return aller('#/lecture'); }
  let id = null;
  if (!essai) {
    id = 'j' + Date.now();
    S.lectures.push({ d: jour(), du: c.verrou ? c.du : jour(), t: Date.now(), ch: c.ch, rdv: c.rdv });
    S.journal.unshift({ id, d: jour(), ch: c.ch, compris: '', rhema: '', pas: '' });
  }
  S.encours = null; suivi = null; sauver();
  if (N) N.debloquer(c.rdv || '');
  dire(c.verrou ? 'Téléphone débloqué' : 'Lecture terminée');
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
  reglages: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
};
function barre(actif) {
  nav.hidden = !actif;
  nav.innerHTML = [['jour', '#/', 'Aujourd’hui'], ['bible', '#/bible', 'Bible'], ['journal', '#/journal', 'Journal'], ['versets', '#/versets', 'Versets'], ['reglages', '#/reglages', 'Réglages']]
    .map(([k, h, t]) => `<a href="${h}" ${k === actif ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[k]}</svg>${t}</a>`).join('');
}
function poser(html, { actif = null, classe = '' } = {}) {
  vue.className = classe; vue.innerHTML = html; barre(actif); window.scrollTo(0, 0);
}
const signes = r => (S.retenus.some(x => x.r === r) ? '<span class="cle" aria-label="retenu">★</span>' : '')
  + (S.notes.some(x => x.v.includes(r)) ? '<span class="cle" aria-label="avec une note">✎</span>' : '');
const htmlVerset = (r, i, texte, contenu) => {
  const id = `${r}.${i + 1}`, m = S.marques[id];
  return `<p class="verset ${m ? 'm' + m : ''}" data-r="${id}" role="button" tabindex="0"><sup>${i + 1}</sup><span class="dit">${contenu || esc(texte)}</span><span class="signes">${signes(id)}</span></p>`;
};

/* ---------- Vues ---------- */
const VUES = {
  async accueil() {
    const r = prochainRdv(), an = jour().slice(0, 4);
    const lus = S.lectures.filter(x => x.d.startsWith(an)).reduce((n, x) => n + x.ch.length, 0);
    const retenus = retenusDuJour(), [sr, invitation] = souffleDuJour(), c = S.encours;
    const ch = c ? c.ch : prochains(r ? r.n : 3);
    const [verset, textes] = [await texteVerset(sr), await Promise.all(retenus.map(x => texteVerset(x.r)))];
    const e = etatNatif(), revoir = aRevoir().length;
    const quand = !r ? 'Aucun rendez-vous' : r.k === 0 ? 'Aujourd’hui' : r.k === 1 ? 'Demain' : new Date(r.d + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long' });
    poser(`<div class="pile-l">
      <h1>${S.nom ? `Bonjour ${esc(S.nom)}` : 'Bonjour'}</h1>
      <section class="carte pile">
        <div class="rang entre" style="align-items:flex-end">
          <div><p class="doux">${quand}</p>${r ? `<p class="heure">${heure(r.h)}</p>` : ''}</div>
          ${N && r ? `<p class="petit ${S.arme ? 'ok' : 'doux'}">${S.arme ? 'Blocage actif' : '<a href="#/reglages">Blocage inactif</a>'}</p>` : ''}
        </div>
        <p>${pluriel(ch.length, 'chapitre')} : <strong>${esc(resume(ch))}</strong></p>
        <button class="principal large" data-a="lire">${c ? 'Reprendre la lecture' : 'Lire à voix haute'}</button>
      </section>
      ${N && S.arme && !e.garde ? '<a class="note bloc" href="#/reglages"><strong>Rends la sortie impossible</strong><br>Il reste une autorisation à donner pour que la lecture recouvre tout le téléphone.</a>' : ''}
      <section class="pile">${htmlSemaine()}</section>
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
      <section class="pile">
        <h2>Marcher avec le Saint-Esprit</h2>
        <p class="parole">${esc(verset)}</p>
        <p class="doux">${titreVerset(sr)}. ${invitation}</p>
      </section>
    </div>`, { actif: 'jour' });
    $('[data-a=lire]').onclick = () => { if (!S.encours) nouvelleSession(r && r.k === 0 ? r.id : null, false); aller('#/lecture'); };
  },

  bienvenue() {
    let e = 0;
    const etapes = [
      () => `<h1>Lis la Bible à voix haute, avant tout le reste</h1>
        <p>À l’heure que tu choisis, ${N ? 'ton téléphone se bloque. Il se débloque' : 'Rhema t’attend. Ta lecture est validée'} quand tu as lu tes chapitres à voix haute : l’application écoute et suit chaque mot.</p>
        <label><span>Ton prénom</span><input type="text" id="nom" autocomplete="given-name" value="${esc(S.nom)}"></label>`,
      () => `<h1>À quelle heure veux-tu rencontrer Dieu ?</h1><div id="b-rdv" class="pile"></div>`,
      () => `<h1>Par où commences-tu ?</h1><div id="b-parcours" class="pile"></div>`,
      ...(N ? [() => `<h1>Prépare le blocage</h1><div id="b-blocage" class="pile"></div>`] : []),
    ];
    const montrer = () => {
      poser(`<div class="pile-l">${`<div class="pile">${etapes[e]()}</div>`}
        <div class="rang">${e ? '<button data-a="retour">Retour</button>' : ''}<button class="principal grandir" data-a="suite">${e === etapes.length - 1 ? 'Commencer' : 'Continuer'}</button></div></div>`);
      if ($('#b-rdv')) blocRdv($('#b-rdv'));
      if ($('#b-parcours')) blocParcours($('#b-parcours'));
      if ($('#b-blocage')) blocBlocage($('#b-blocage'));
      if (e) $('[data-a=retour]').onclick = () => { e--; montrer(); };
      $('[data-a=suite]').onclick = () => {
        if ($('#nom')) S.nom = $('#nom').value.trim();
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
    if (id) {
      const e = S.journal.find(x => x.id === id);
      if (!e) return aller('#/journal');
      const ret = S.retenus.filter(x => x.d >= e.d && e.ch.some(c => x.r.startsWith(c + '.')));
      const textes = await Promise.all(ret.map(x => texteVerset(x.r)));
      const champ = (k, t, aide) => `<label><span>${t}</span><span class="aide">${aide}</span><textarea data-k="${k}">${esc(e[k])}</textarea></label>`;
      const manque = VERSETS_JOUR - ret.length;
      poser(`<div class="pile-l">
        <div><p class="doux">${dateLongue(e.d)}</p><h1>${esc(resume(e.ch))}</h1></div>
        <section class="pile"><h2>Versets retenus</h2>
          ${ret.length ? `<ul class="liste">${ret.map((x, i) => `<li><strong>${titreVerset(x.r)}</strong> <span class="bible">${esc(textes[i])}</span></li>`).join('')}</ul>` : ''}
          ${manque > 0 ? `<p class="doux">Choisis encore ${pluriel(manque, 'verset')} dans ce que tu as lu.</p><div class="rang" style="flex-wrap:wrap">${e.ch.map(c => `<a class="bouton" href="#/bible/${c.replace('.', '/')}">${titreChap(c)}</a>`).join('')}</div>` : ''}
        </section>
        ${champ('compris', 'Ce que j’ai compris', 'Avec tes mots, en quelques phrases.')}
        ${champ('rhema', 'Le rhema de Dieu pour moi', 'La parole qu’il t’a adressée personnellement pendant cette lecture.')}
        ${champ('pas', 'Mon pas avec le Saint-Esprit', 'Ce que tu veux vivre ou faire avec lui aujourd’hui.')}
        <p class="doux petit" id="garde">Tes notes s’enregistrent toutes seules, sur ce téléphone.</p>
        <div class="rang entre"><a class="bouton" href="#/journal">Toutes mes notes</a><button class="nu" data-a="partager">Partager</button></div>
      </div>`, { actif: 'journal' });
      vue.querySelectorAll('textarea').forEach(t => t.oninput = () => { e[t.dataset.k] = t.value; sauver(); });
      $('[data-a=partager]').onclick = () => partager([resume(e.ch) + ', ' + dateLongue(e.d), ...ret.map((x, i) => `${titreVerset(x.r)} : ${textes[i]}`), e.compris && 'Ce que j’ai compris : ' + e.compris, e.rhema && 'Rhema : ' + e.rhema, e.pas && 'Mon pas avec le Saint-Esprit : ' + e.pas].filter(Boolean).join('\n\n'));
      return;
    }
    return vueNotes();
  },

  reglages() {
    poser(`<div class="pile-l"><h1>Réglages</h1>
      <section class="pile"><h2>Mes rendez-vous</h2><div id="b-rdv" class="pile"></div></section>
      <section class="pile"><h2>Mon parcours</h2><div id="b-parcours" class="pile"></div></section>
      <section class="pile"><h2>Blocage du téléphone</h2><div id="b-blocage" class="pile"></div></section>
      <section class="pile"><h2>Affichage</h2><div id="b-affichage" class="pile"></div></section>
      <section class="pile"><h2>Mes données</h2>
        <label><span>Prénom</span><input type="text" id="nom" value="${esc(S.nom)}"></label>
        <p class="doux">Notes, versets et progression restent sur ce téléphone. Fais une copie avant d’en changer.</p>
        <div class="rang" style="flex-wrap:wrap"><button data-a="copie">Enregistrer une copie</button><button data-a="restaurer">Restaurer une copie</button><input type="file" id="fichier" accept="application/json,.json" hidden></div>
      </section>
      <section class="pile petit doux"><h2>Sources</h2><p>Textes : Louis Segond 1910, J. N. Darby, D. Martin (domaine public). Mots hébreux et grecs : <a href="https://www.stepbible.org">STEPBible.org</a>, CC BY 4.0, reliés au français par calcul. Références : <a href="https://www.openbible.info">OpenBible.info</a>, CC BY.</p></section></div>`, { actif: 'reglages' });
    blocRdv($('#b-rdv')); blocParcours($('#b-parcours')); blocBlocage($('#b-blocage')); blocAffichage($('#b-affichage'));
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
        S = { ...JSON.parse(JSON.stringify(DEFAUT)), ...d, arme: S.arme, voixOk: S.voixOk, encours: null };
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
async function vueSeuil(c) {
  const [r, invitation] = souffleDuJour(), t = await texteVerset(r);
  poser(`<div class="seuil pile-l">
    <div class="pile"><h1>${c.rdv === 'essai' ? 'Essai du blocage' : c.verrou ? `C’est l’heure${S.nom ? ', ' + esc(S.nom) : ''}` : 'Avant de lire'}</h1>
      <p>${c.verrou ? 'Ton téléphone se débloquera quand tu auras lu à voix haute' : 'À lire à voix haute'} : <strong>${esc(resume(c.ch))}</strong>.</p></div>
    <div class="pile"><p class="parole">${esc(t)}</p><p class="doux">${titreVerset(r)}. ${invitation}</p></div>
    <div class="pile"><button class="principal large" data-a="go">Commencer à lire</button>${pied(c)}</div></div>`, { classe: 'plein' });
  $('[data-a=go]').onclick = () => { c.etape = 'lire'; c.auto = true; sauver(); VUES.lecture(); };
  brancherPied();
}
const pied = c => c.verrou
  ? `<div class="rang" style="justify-content:center;flex-wrap:wrap"><button class="nu" data-a="urgence">Appel d’urgence</button><a class="bouton nu" href="#/sortie">Je ne peux pas lire</a></div>`
  : `<div class="rang" style="justify-content:center"><a class="bouton nu" href="#/">Plus tard</a></div>`;
function brancherPied() { const b = $('[data-a=urgence]'); if (b) b.onclick = () => N.urgence(); }

async function vueLire(c) {
  const r = c.ch[c.i], [l, n] = r.split('.').map(Number), vs = await chapitre(l, n);
  suivi = new Ecoute.Suivi(vs, c.v);
  poser(`<div class="entete-lecture"><div class="rang entre"><h1 style="font-size:1.375rem">${titreChap(r)}</h1><span class="doux petit" id="ou"></span></div><div class="jauge"><i id="jauge"></i></div></div>
    <div class="texte">${suivi.versets.map((V, i) => htmlVerset(r, i, '', V.morceaux.map((m, k) => `<span data-k="${k}">${esc(m.t)}</span>`).join(''))).join('')}</div>
    <div style="margin-top:2rem">${pied(c)}</div>
    <div class="micro"><div><p class="entendu" id="entendu"></p><button class="principal large" id="micro"></button>
      ${N || Reco ? '' : '<button class="large" id="manuel" style="margin-top:.5rem">J’ai lu ce chapitre à voix haute</button>'}</div></div>`, { classe: 'lecture' });
  brancherPied();
  const ps = [...vue.querySelectorAll('.verset')], micro = $('#micro'), ent = $('#entendu');
  const peindre = (de, centrer) => {
    for (let i = Math.max(0, de); i < ps.length && i < suivi.v + 6; i++) {
      ps[i].classList.toggle('passe', i < suivi.v); ps[i].classList.toggle('actuel', i === suivi.v);
      if (i >= suivi.v) { const V = suivi.versets[i], lus = new Set(); V.att.forEach((a, k) => V.lu[k] && lus.add(a.k)); ps[i].querySelectorAll('[data-k]').forEach(s => s.classList.toggle('lu', lus.has(+s.dataset.k))); }
    }
    $('#jauge').style.width = (c.i + suivi.v / vs.length) / c.ch.length * 100 + '%';
    $('#ou').textContent = c.ch.length > 1 ? `Chapitre ${c.i + 1} sur ${c.ch.length}` : `Verset ${Math.min(suivi.v + 1, vs.length)} sur ${vs.length}`;
    if (centrer && ps[suivi.v]) ps[suivi.v].scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const bouton = () => {
    micro.classList.toggle('ecoute', voix.active);
    micro.innerHTML = voix.active ? '<span class="onde" aria-hidden="true"><i></i><i></i><i></i></span>Je t’écoute, lis à voix haute' : (c.v || c.i ? 'Reprendre à voix haute' : 'Lire à voix haute');
  };
  const message = (t, alerte) => { ent.textContent = t; ent.classList.toggle('alerte', !!alerte); };
  const oreille = {
    entendu(t, final) {
      const de = suivi.v, { avance, effort } = suivi.entendre(t, final);
      if (avance) { c.v = suivi.v; sauver(); }
      peindre(de, avance > 0);
      message(final && effort > 1.6 ? `Je n’ai pas bien entendu le verset ${suivi.v + 1}. Relis-le lentement.` : t.slice(-110));
      if (suivi.fini) chapitreFini();
    },
    message(t) { message(t, true); },
    arret() { bouton(); },
  };
  const ecouter = () => { voix.demarrer(oreille); message('Lis le verset ' + (suivi.v + 1) + '. Les mots s’allument quand je les entends.'); bouton(); };
  const chapitreFini = () => {
    c.i++; c.v = 0;
    if (c.rdv !== 'essai' && r === S.pos.join('.')) S.pos = apres(S.pos);
    if (c.i < c.ch.length) { c.auto = voix.active || !N && !Reco; voix.arreter(); sauver(); dire(`${titreChap(r)} terminé`); vueLire(c); } else terminer();
  };
  if (!voix.possible()) { message(N ? 'Aucun service de reconnaissance vocale sur ce téléphone. Installe ou active l’application Google, ou passe par « Je ne peux pas lire ».' : 'Ce navigateur ne sait pas écouter ta voix. Chrome et Safari le font.', true); micro.disabled = true; }
  else message('');
  micro.onclick = () => { if (voix.active) { voix.arreter(); message('En pause.'); bouton(); } else ecouter(); };
  if ($('#manuel')) $('#manuel').onclick = chapitreFini;
  bouton(); peindre(0, c.v > 0);
  if (c.auto && !micro.disabled) { c.auto = false; ecouter(); }
}

function vueChoisir(c) {
  const n = VERSETS_JOUR - retenusDuJour().length;
  poser(`<div class="seuil pile-l"><div class="pile"><h1>Tu as tout lu</h1>
    <p>${n > 0 ? `Retiens encore ${pluriel(n, 'verset')} pour terminer${c.verrou ? ' et débloquer ton téléphone' : ''}. Ouvre un chapitre et touche le verset qui t’a parlé.` : 'Tes versets du jour sont choisis.'}</p></div>
    <div class="pile">${n > 0 ? c.ch.map(r => `<a class="bouton large" href="#/bible/${r.replace('.', '/')}">${titreChap(r)}</a>`).join('') : '<button class="principal large" data-a="fin">Terminer</button>'}</div>
    ${n > 0 ? pied(c) : ''}</div>`, { classe: 'plein' });
  if (n <= 0) $('[data-a=fin]').onclick = terminer;
  brancherPied();
}

/* Sortie de secours : lente, écrite, et comptée. Toujours possible si l'écoute est en panne. */
const PHRASE = 'Je remets ma lecture à plus tard', ATTENTE = 120;
function vueSortie() {
  const c = S.encours;
  if (!c?.verrou) return aller('#/');
  const semaine = S.sorties.filter(t => Date.now() - t < 7 * 864e5).length;
  const panne = voix.panne >= 3 || !voix.possible() || !etatNatif().micro, essai = c.rdv === 'essai';
  const permis = essai || panne || (S.secours && semaine === 0);
  let reste = essai ? 5 : ATTENTE;
  poser(`<div class="seuil pile-l"><div class="pile"><h1>Je ne peux pas lire</h1>
    ${permis ? `<p>${panne && !essai ? 'L’écoute ne fonctionne pas en ce moment, tu peux donc sortir.' : 'Tu peux sortir une fois par semaine. Tes chapitres t’attendront.'} Touche les mots dans l’ordre pour écrire « ${PHRASE} », puis patiente jusqu’à la fin du décompte.</p>
      <p class="parole" id="phrase" aria-live="polite"></p><div class="puces" id="mots">${[...PHRASE.split(' ')].sort((a, b) => a.length % 3 - b.length % 3 || a.localeCompare(b)).map(m => `<button>${m}</button>`).join('')}</div>`
      : `<p>${S.secours ? 'Tu as déjà utilisé ta sortie cette semaine.' : 'Tu as choisi de ne pas avoir de sortie de secours.'} Reprends doucement, un verset après l’autre.</p>`}</div>
    <div class="pile">${permis ? `<button class="large" data-a="sortir" disabled></button>` : ''}<a class="bouton principal large" href="#/lecture">Revenir à la lecture</a>
    <div class="rang" style="justify-content:center"><button class="nu" data-a="urgence">Appel d’urgence</button></div></div></div>`, { classe: 'plein' });
  brancherPied();
  if (!permis) return;
  const b = $('[data-a=sortir]'), p = $('#phrase'), mots = PHRASE.split(' ');
  let k = 0;
  const maj = () => { b.textContent = reste > 0 ? `Débloquer dans ${Math.floor(reste / 60)}:${String(reste % 60).padStart(2, '0')}` : 'Débloquer sans avoir lu'; b.disabled = reste > 0 || k < mots.length; };
  const h = setInterval(() => { if (!b.isConnected) return clearInterval(h); if (!document.hidden && reste > 0) reste--; maj(); }, 1000);
  $('#mots').onclick = x => { if (x.target.textContent !== mots[k]) return; x.target.disabled = true; p.textContent = mots.slice(0, ++k).join(' '); maj(); };
  maj();
  b.onclick = () => {
    clearInterval(h);
    if (!essai) S.sorties.push(Date.now());
    c.verrou = false; if (essai) S.encours = null; else c.etape = 'seuil';
    sauver(); N.debloquer(c.rdv || ''); aller('#/');
  };
}

/* ---------- Blocs de réglages ---------- */
function blocRdv(el) {
  const J = [[1, 'L', 'lundi'], [2, 'M', 'mardi'], [3, 'M', 'mercredi'], [4, 'J', 'jeudi'], [5, 'V', 'vendredi'], [6, 'S', 'samedi'], [0, 'D', 'dimanche']];
  const but = Math.ceil(OBJECTIF * chapDuParcours() / 365);
  const dessiner = () => {
    el.innerHTML = S.rdvs.map((r, i) => `<div class="carte pile" data-i="${i}">
        <div class="rang entre"><label class="grandir"><span>Heure</span><input type="time" value="${r.h}" required></label>
          <div><span class="etiquette">Chapitres</span><span class="pas"><button data-p="-1" aria-label="Un chapitre de moins" ${r.n < 2 ? 'disabled' : ''}>−</button><output>${r.n}</output><button data-p="1" aria-label="Un chapitre de plus" ${r.n > 29 ? 'disabled' : ''}>+</button></span></div></div>
        <div class="jours">${J.map(([d, t, nom]) => `<button data-j="${d}" aria-label="${nom}" aria-pressed="${r.j.includes(d)}">${t}</button>`).join('')}</div>
        ${S.rdvs.length > 1 ? '<button class="nu petit" data-a="oter">Supprimer ce rendez-vous</button>' : ''}</div>`).join('')
      + `<button class="large" data-a="ajout">Ajouter un rendez-vous</button>
      <p class="doux">${rythme()}</p>
      ${parJour() < but - .01 ? `<div class="note pile"><p>Pour ${OBJECTIF} fois dans l’année, il faut ${pluriel(but, 'chapitre')} par jour.</p><button class="large" data-a="but">Passer à ${but} par jour, en ${but > 3 ? '3 rendez-vous' : '1 rendez-vous'}</button></div>` : ''}`;
    el.querySelectorAll('[data-i]').forEach(k => {
      const r = S.rdvs[k.dataset.i];
      $('input', k).onchange = e => { if (e.target.value) r.h = e.target.value; maj(); };
      k.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { r.n += +b.dataset.p; maj(); });
      k.querySelectorAll('[data-j]').forEach(b => b.onclick = () => { const d = +b.dataset.j; if (!r.j.includes(d)) r.j.push(d); else if (r.j.length > 1) r.j = r.j.filter(x => x !== d); maj(); });
      const o = $('[data-a=oter]', k); if (o) o.onclick = () => { S.rdvs = S.rdvs.filter(x => x !== r); maj(); };
    });
    $('[data-a=ajout]', el).onclick = () => { S.rdvs.push({ id: 'r' + Date.now(), h: '20:00', n: 3, j: [1, 2, 3, 4, 5, 6, 0] }); maj(); };
    const b = $('[data-a=but]', el);
    if (b) b.onclick = () => {
      const h1 = S.rdvs[0].h, tous = [1, 2, 3, 4, 5, 6, 0];
      if (but <= 3) S.rdvs = [{ ...S.rdvs[0], n: but, j: tous }];
      else { const t = Math.floor(but / 3); S.rdvs = [{ id: S.rdvs[0].id, h: h1 < '12:00' ? h1 : '06:00', n: but - 2 * t, j: tous }, { id: 'midi', h: '12:30', n: t, j: tous }, { id: 'soir', h: '20:00', n: t, j: tous }]; }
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
    const maj = () => { if (S.encours && !S.encours.verrou) S.encours = null; sauver(); dessiner(); };
    $('#p', el).onchange = e => { S.parcours = e.target.value; const ls = listeParcours(); if (!ls.includes(S.pos.join('.'))) S.pos = ls[0].split('.').map(Number); maj(); };
    $('#l', el).onchange = e => { S.pos = [+e.target.value, 1]; maj(); };
    $('#c', el).onchange = e => { S.pos[1] = +e.target.value; maj(); };
  };
  dessiner();
}

let blocage = null;
function blocBlocage(el) {
  if (!N) { el.innerHTML = `<p>Un site ne peut pas bloquer un téléphone. Sur Android, installe l’application Rhema : elle garde l’écran bloqué jusqu’à la fin de ta lecture.</p><a class="bouton" href="${APK}">Télécharger pour Android</a>`; return; }
  const dessiner = () => {
    const e = etatNatif(), pret = e.micro && e.garde && S.voixOk;
    if (S.arme && !(e.micro && (e.garde || e.superpo))) { S.arme = false; programmer(); }
    const ligne = (ok, t, d, k, b = 'Autoriser') => `<li class="rang"><div class="grandir"><strong>${t}</strong><br><span class="doux petit">${d}</span></div>${ok ? '<span class="ok">✓ Prêt</span>' : `<button data-d="${k}">${b}</button>`}</li>`;
    el.innerHTML = `<ul class="liste">
      ${ligne(e.garde, 'Rendre la sortie impossible', 'Dans la page Accessibilité, ouvre « Applis installées », choisis Rhema et active-le. La lecture recouvre alors tout le téléphone.', 'garde', 'Activer')}
      ${ligne(e.micro, 'Micro', 'Pour entendre ta lecture. Le service vocal de ton téléphone la transcrit, Rhema ne garde aucun son.', 'micro')}
      ${e.micro ? ligne(S.voixOk, 'Essai de ta voix', 'Lis un verset pour vérifier que je t’entends.', 'voix', 'Essayer') : ''}
      ${ligne(e.appels, 'Laisser passer les appels', 'Pour reconnaître un appel, même en silencieux. Android dit « gérer les appels » : Rhema n’appelle personne.', 'appels')}
      ${ligne(e.silence, 'Faire taire les autres notifications', 'Pendant la lecture, seuls les appels et tes réveils passent.', 'silence')}
      ${ligne(e.notif, 'Notification de Rhema', 'Pour te prévenir quand c’est l’heure.', 'notif')}
      ${ligne(e.batterie, 'Fonctionner en arrière-plan', 'Pour que l’heure soit respectée même écran éteint.', 'batterie')}
      ${ligne(e.superpo, 'Afficher par-dessus les autres applis', 'Prend le relais si Android coupe la première autorisation.', 'superpo')}</ul>
      <div id="test-voix"></div>
      ${e.garde ? '' : `<div class="note pile"><p>Si Android refuse (« paramètre restreint ») : ouvre la fiche de l’appli, touche ⋮ en haut à droite, puis « Autoriser les paramètres restreints ».</p><button data-d="fiche">Ouvrir la fiche de l’appli</button></div>`}
      <label class="bascule"><span><strong>Bloquer mon téléphone à l’heure choisie</strong>${pret ? '' : '<span class="aide">Termine d’abord les étapes ci-dessus.</span>'}</span><input type="checkbox" role="switch" id="arme" ${S.arme ? 'checked' : ''} ${pret ? '' : 'disabled'}></label>
      <label class="bascule"><span><strong>Exiger 3 versets retenus</strong><span class="aide">Le téléphone reste bloqué tant que tu ne les as pas choisis.</span></span><input type="checkbox" role="switch" id="exiger" ${S.exiger3 ? 'checked' : ''}></label>
      <label class="bascule"><span><strong>Garder une sortie de secours</strong><span class="aide">Une fois par semaine, après 2 minutes d’attente. Si l’écoute tombe en panne, elle reste toujours possible.</span></span><input type="checkbox" role="switch" id="secours" ${S.secours ? 'checked' : ''}></label>
      ${pret ? '<button class="large" data-d="essayer">Essayer maintenant avec le Psaume 117 (2 versets)</button>' : ''}
      ${e.proprio ? '<div class="note pile"><p>Blocage total actif : Rhema est propriétaire de l’appareil.</p><button data-d="rendre">Désactiver le blocage total</button></div>' : ''}`;
    $('#arme', el).onchange = x => { S.arme = x.target.checked; programmer(); };
    $('#exiger', el).onchange = x => { S.exiger3 = x.target.checked; sauver(); };
    $('#secours', el).onchange = x => { S.secours = x.target.checked; sauver(); };
    el.querySelectorAll('[data-d]').forEach(b => b.onclick = () => {
      const k = b.dataset.d;
      if (k === 'voix') return essaiVoix($('#test-voix', el), dessiner);
      if (k === 'essayer') return N.essayer();
      N.demander(k);
    });
  };
  blocage = () => { if (el.isConnected && !voix.active) dessiner(); };
  dessiner();
}

async function essaiVoix(el, fini) {
  const t = await texteVerset('19.119.105'), s = new Ecoute.Suivi([t]);
  el.innerHTML = `<div class="carte pile" style="border:1px solid var(--trait)"><p>Lis à voix haute :</p><p class="parole">${esc(t)}</p><p class="doux petit" id="te">Je t’écoute…</p></div>`;
  const dit = x => { const p = $('#te', el); if (p) p.textContent = x; };
  voix.arreter();
  if (!voix.possible()) return dit('Aucun service de reconnaissance vocale sur ce téléphone. Installe ou active l’application Google.');
  voix.demarrer({
    entendu(x, f) { s.entendre(x, f); dit('J’entends : ' + x); if (s.fini) { voix.arreter(); S.voixOk = true; sauver(); dire('Je t’entends bien'); fini(); } },
    message: dit, arret() {},
  });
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
  voix.arreter(); if (feuille.open) feuille.close();
  deselectionner(); parole.arreter();
  document.body.classList.toggle('nuit', !!S.encours?.verrou); montrerAppel();
  let h = location.hash || '#/';
  if (!S.pret && !S.encours?.verrou && h !== '#/bienvenue') return location.replace('#/bienvenue');
  if (!autorise(h)) return location.replace('#/lecture');
  const [, v, ...a] = h.split('/').map(decodeURIComponent);
  Promise.resolve((VUES[v] && v !== 'accueil' ? VUES[v](...a) : VUES.accueil())).catch(e => { console.error(e); poser(`<div class="pile"><h1>Cette page n’a pas pu s’ouvrir</h1><p>Vérifie ta connexion, puis réessaie.</p><a class="bouton principal" href="#/">Aujourd’hui</a></div>`, { actif: 'jour' }); });
}
addEventListener('hashchange', afficher);

// Appelé par Android : { verrou | etat | voix | pause | retour }
window.Rhema = {
  natif(type, d) {
    if (type === 'voix') voix.recu(d.e, d.t);
    else if (type === 'verrou') { S.encours && voix.arreter(); synchroniserVerrou(); afficher(); }
    else if (type === 'etat') { synchroniserVerrou(); blocage && blocage(); }
    else if (type === 'parole') parole.recu(d.e, d.t);
    else if (type === 'appel') { appelEnCours = d.en; montrerAppel(); }
    else if (type === 'pause') { if (voix.active) { voix.active = false; voix.sur?.message('En pause.'); voix.sur?.arret(); } }
  },
  // true si le retour a été traité ici
  retour() {
    if (feuille.open) { feuille.close(); return true; }
    if (choisis.size) { deselectionner(); return true; }
    const h = location.hash;
    if (S.encours?.verrou) { if (h !== '#/lecture') location.replace('#/lecture'); return true; }
    if (!h || h === '#/' || h === '#/bienvenue') return false;
    history.back(); setTimeout(() => { if (location.hash === h) aller('#/'); }, 200);
    return true;
  },
};
