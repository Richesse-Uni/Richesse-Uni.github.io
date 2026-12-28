/* Rhema à l'écran : sa bulle, le questionnaire, sa page, les rappels. Ce qu'elle dit est choisi par coeur.js, avec les phrases de mascotte.js.
   S.profil = { but, frein, ton, autre, mots, maj, vu, debut: { d, but }, rappel: '' | 'jour' | 'creneaux', soir, soirH } */
'use strict';

/** Où en est la personne, d'après ce qui est vraiment enregistré. k : dans k jours, si rien n'est lu d'ici là. */
function etatRhema(k = 0) {
  const lus = [...joursLus()].sort(), dernier = lus[lus.length - 1], h = new Date(), p = S.profil;
  const crens = duJour(), reste = crens.filter(x => !fait(x.id, jour())), hm = `${String(h.getHours()).padStart(2, '0')}:${String(h.getMinutes()).padStart(2, '0')}`;
  const e = S.journal[0], j = Coeur.numJour(jour()) + k, chs = S.encours ? S.encours.ch.slice(S.encours.i || 0) : prochains(prochainRdv()?.n || 3);
  return {
    jour: j, nom: S.nom, chs, ch: resume(S.encours?.ch || chs), faits: Coeur.observer(S, j, { nbChap, nom: nomLivre, resume }),
    sans: dernier ? Math.max(0, Math.round((Date.parse(jour()) - Date.parse(dernier)) / 864e5)) + k : null,
    lu: !k && lus.includes(jour()) && !reste.length,
    soir: !!p.soir && hm >= (p.soirH || '21:00') && !reste.some(x => x.h > hm),
    serie: assiduite(), ...(e && e.d === jour() ? etapes(e) : {}),
  };
}
/** Un livre ou le parcours vient-il d'être lu en entier ? Tous ses chapitres doivent être dans les lectures. */
function etapes(e) {
  const lus = new Set(S.lectures.flatMap(x => x.ch)), l = e.ch.map(r => +r.split('.')[0]).find(l => e.ch.includes(`${l}.${nbChap(l)}`) && suite(1, nbChap(l)).every(c => lus.has(`${l}.${c}`)));
  const tout = listeParcours();
  return { livre: l ? nomLivre(l) : '', parcours: e.ch.includes(tout[tout.length - 1]) && tout.every(r => lus.has(r)) };
}
const motDeFin = e => { const c = etatRhema(), x = etapes(e); return Mascotte.message(S.profil, { ...c, ...x }, x.parcours ? 'parcours' : x.livre ? 'livre' : Mascotte.ETAPES.includes(c.serie) ? 'serie' : 'fini'); };

/* ---------- Le choix du jour ---------- */
let CLES = {}; // une phrase choisie d'avance dans chaque chapitre : { livre: [numéro du verset, ou 0] }
const chargerCles = async () => { try { CLES = await json('bible/cles.json'); } catch (e) { console.error(e); } };
const joursNum = () => new Set([...joursLus()].map(Coeur.numJour));
const outilsRhema = () => ({ coeur: S.coeur, lus: joursNum(), cles: CLES, titre: titreChap });
/** Ce que Rhema dit maintenant. Le même verset toute la journée pour une même situation, puis il repose. */
function parler(c = etatRhema(), quoi = Mascotte.situation(S.profil, c)) {
  Coeur.passer(S.coeur, Date.now());
  const co = S.coeur; if (co.carte?.j !== c.jour) co.carte = { j: c.jour };
  const g = co.carte[quoi], m = Coeur.message(S.profil, c, quoi, { ...outilsRhema(), garde: g && { ref: g[0], theme: g[1] } });
  if (m.ref && (g?.[0] !== m.ref || m.fait && co.dit?.[m.fait] !== c.jour)) { co.carte[quoi] = [m.ref, m.theme]; Coeur.retenir(co, c.jour, Coeur.DEPART.includes(quoi) && !joursNum().has(c.jour) ? m : { ...m, levier: '' }); // on n'apprend que des paroles dites avant de lire
    ecrireEtat(); }
  return m;
}

/* ---------- Sa bulle ---------- */
// D'abord ce que Rhema en dit, avec ses mots. Puis le vrai texte de la Bible, entre guillemets, avec sa référence et son contexte.
const insecable = t => t.replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
const motRhema = async m => m.ref ? `<figure class="redit">${m.parole ? `<p>${esc(insecable(m.parole))}</p>` : ''}<blockquote class="bible">«\u00a0${esc(await texteVerset(m.ref))}\u00a0»</blockquote><figcaption><a href="${lienVerset(m.ref)}">Lire ${titreVerset(m.ref)} dans la Bible</a>${m.contexte ? `<span>${m.contexte}</span>` : ''}</figcaption></figure>` : '';
const bulle = (m, suite = '') => `<div class="phare rhema"><div class="rang"><img src="mascotte/${m.pose}.webp" width="104" height="104" alt="Rhema, la colombe"><p class="bulle">${esc(insecable(m.texte))}</p></div>${suite}</div>`;

const ECOUTER = '<button class="large" data-r="redire">Écouter Rhema</button>';
/** Après avoir posé la page : elle dit sa bulle, s'il y en a une ; sinon, elle finit de parler de la page d'avant. */
const direBulle = seule => { if ($('[data-r=redire]')) guide.presenter($('.bulle').textContent, seule); else if (guide.fin) guide.taire(); };
/** Une page encore vide : c'est elle qui explique. */
const VIDES = {
  versets: `Ici, je garde les versets que tu veux retenir. Choisis-en ${VERSETS_JOUR} par jour : touche un verset, puis « Retenir ». Je te les ferai réciter au bon moment, pour qu’ils restent.`,
  lectures: 'Après chaque lecture, une page s’ouvrira ici. Tu pourras y écrire ce que tu as compris, et la parole qui t’a touché.',
  notes: 'Tes notes arriveront ici. Dans la Bible, touche un verset, puis « Note ».',
  tags: 'Ici, tu pourras ranger tes versets par thème. Dans la Bible, touche un verset, puis « Étiquettes ».',
  marques: 'Tes versets surlignés arriveront ici. Touche un verset, puis une couleur. Pour n’en prendre qu’une partie, touche « Choisir les mots ».',
  chercher: 'Que cherches-tu ? Un mot, une référence comme Jean 3.16, ou ce que tu vis en ce moment : la peur, la honte, le mariage.',
  introuvable: 'Je n’ai rien trouvé. Essaie un seul mot, ou choisis une situation ci-dessous.',
  progres: 'Ta Bible de l’année commence ici. Chaque chapitre lu allumera une petite case.',
};
const bulleVide = k => bulle({ pose: k === 'chercher' || k === 'introuvable' ? 'question' : 'invite', texte: VIDES[k] }, ECOUTER);

/** Ce qu'elle dit à voix haute : ses mots, puis la référence et le verset. */
const aVoix = async m => [m.texte, m.parole, m.ref && `${titreVerset(m.ref)}. ${await texteVerset(m.ref)}`].filter(Boolean).map(x => /[.!?…]\s*»?$/.test(x.trim()) ? x : x.replace(/[\s,;:]+$/, '') + '.').join(' ');

const enDetresse = () => Coeur.detresse(`${S.profil.autre || ''} . ${S.profil.mots || ''}`);
let carte = null; // le message affiché, pour l'écouter
async function carteDuJour() {
  const m = carte = parler();
  if (m.quoi === 'connaissance') return bulle(m, '<div class="rang"><button class="grandir" data-r="tard">Plus tard</button><a class="bouton principal grandir" href="#/rhema/questions">Répondre</a></div><button class="large" data-r="ecouter">Écouter Rhema</button>');
  const lire = ['jour', 'premiere', 'retour'].includes(m.quoi) ? `<button class="principal large" data-a="lire">${S.encours ? 'Reprendre la lecture' : 'Lire à voix haute'}</button>` : '';
  return bulle(m, await motRhema(m) + (enDetresse() ? '<p><a class="bouton principal large" href="#/rhema">Parler à quelqu’un maintenant</a></p>' : '') + lire + `<button class="large" data-r="ecouter">Écouter Rhema</button><p class="petit"><a href="#/rhema">${m.quoi === 'parcours' ? 'Choisir une nouvelle étape' : 'Rhema et moi'}</a></p>`);
}
// Elle dit son message d'elle-même, une fois à chaque ouverture ou dès qu'il change. Ensuite, on la fait répéter.
const annonce = { dit: '', parti: 0 };
async function brancherCarte() {
  const x = $('[data-r=tard]'), b = $('[data-r=ecouter]'), t = await aVoix(carte); if (!b || !b.isConnected) return;
  if (x) x.onclick = () => { if (guide.fin) guide.taire(); S.profil.vu = jour(); sauver(); VUES.accueil(); };
  const neuf = t !== annonce.dit; if (neuf) { if (guide.fin) guide.taire(); } else b.textContent = 'Répéter';
  guide.bouton(b, () => annonce.dit = t); if (neuf) guide.desQue(b);
  if (S.guide === false && !$('[data-r=seule]')) { // on comprend pourquoi elle se tait, et on peut y revenir
    b.insertAdjacentHTML('afterend', '<p class="petit doux">Rhema ne parle pas d’elle-même : c’est coupé dans tes réglages. <button class="nu" data-r="seule">Activer sa voix</button></p>');
    $('[data-r=seule]').onclick = () => { S.guide = true; annonce.dit = ''; sauver(); VUES.accueil(); };
  }
}
/** L'application revient à l'écran, ou la page vient d'être touchée. Après une minute d'absence, elle accueille de nouveau. */
function saluer() {
  const long = annonce.parti && Date.now() - annonce.parti > 60000; annonce.parti = 0;
  if (long) annonce.dit = '';
  if (guide.fin || parole.suite) return;
  const b = guide.bulle; if (b && b.isConnected) { if (long) delete b.dataset.dit; return guide.desQue(b); }
  if (annonce.dit || !$('[data-r=ecouter]')) return;
  if (long) VUES.accueil(); else brancherCarte();
}

/* ---------- Après la lecture : une question, et une petite conversation ---------- */
const questionDe = e => Mascotte.question(+e.ch[e.ch.length - 1].split('.')[0], etatRhema().jour);
const carteDeFin = e => bulle(motDeFin(e), `<div id="echange" class="pile" aria-live="polite"><p><strong>${questionDe(e)}</strong></p><div class="puces">${Mascotte.REPONSES.map((r, i) => `<button data-rep="${i}">${r[0]}</button>`).join('')}</div></div><button class="large" data-r="redire">Écouter Rhema</button>`);
function brancherFin(e) {
  const z = $('#echange'); if (!z) return;
  z.onclick = ev => {
    const b = ev.target.closest('[data-rep]'); if (!b) return;
    const n = +b.dataset.rep, [dit, pose, t, suite] = Mascotte.REPONSES[n], carte = z.parentElement;
    if (guide.fin) guide.taire(); if (suite === 'ecrire') { const c = $('[data-k=compris]'); c.scrollIntoView({ block: 'center' }); return c.focus({ preventScroll: true }); }
    S.coeur.apres = [etatRhema().jour, ['verset', 'compris', 'concentration', 'reflechir', 'merci'][n]]; ecrireEtat(); prevoirRappels(); // elle en tiendra compte la prochaine fois
    carte.querySelector('img').src = `mascotte/${pose}.webp`; carte.querySelector('.bulle').textContent = insecable(t);
    z.innerHTML = `<p class="petit doux">Tu as répondu : ${dit}.</p>${suite === 'chapitres' ? `<div class="puces">${e.ch.map(c => `<a class="bouton" href="#/bible/${c.replace('.', '/')}">${titreChap(c)}</a>`).join('')}</div>` : ''}`;
    const r = $('[data-r=redire]'); delete r.dataset.dit; guide.desQue(r); // elle répond à voix haute
  };
}

/* ---------- Un verset pour une situation ---------- */
const versetsDe = k => (Sujets.TOUS[k] || { versets: Coeur.THEMES[k][1] }).versets, titreSujet = k => (Sujets.TOUS[k] || { titre: Coeur.THEMES[k][0] }).titre;
const POSES = { joie: 'joie', tristesse: 'tendre', solitude: 'tendre', fatigue: 'tendre', peur: 'tendre', deuil: 'tendre', honte: 'tendre', maladie: 'tendre', epreuve: 'tendre', soir: 'repos', paix: 'repos' };
const puceSujet = k => `<a class="bouton" href="#/sujet/${k}">${titreSujet(k)}</a>`;
const blocSujets = () => `<section class="pile"><h2>Choisir une situation</h2>${Sujets.FAMILLES.map(([t, l]) => `<div><h3>${t}</h3><div class="puces">${l.map(puceSujet).join('')}</div></div>`).join('')}</section>
  <section class="pile"><h2>Les histoires de la Bible</h2><p class="doux">David et Goliath, Noé, Joseph, le fils prodigue…</p><a class="bouton large" href="#/histoires">Voir les ${Sujets.HISTOIRES.length} histoires</a></section>`;
const ligneHistoire = h => `<li><a class="ligne" data-conte="${Sujets.HISTOIRES.indexOf(h)}" href="#/bible/${h.de.replace('.', '/')}"><strong>${h.titre}</strong><br><span>${esc(insecable(h.parole))}</span><br><span class="doux petit">${titreChap(h.de)}${h.a !== h.de ? ` à ${h.a.split('.')[1]}` : ''}</span></a></li>`;

const NOTE_DETRESSE = debut => `<section class="note pile" role="note"><p><strong>${debut} compte beaucoup.</strong> Je suis une petite colombe dans une application : tu mérites une vraie voix. Parle dès maintenant à quelqu’un en qui tu as confiance.</p><p>En France, le <a href="tel:3114">3114</a> répond jour et nuit, gratuitement. Si tu es en danger, ou ailleurs dans le monde, appelle les secours de ton pays.</p></section>`;
const NOTE_VIOLENCE = `<section class="note pile" role="note"><p><strong>Ce que tu décris n’est pas normal, et ce n’est pas ta faute.</strong> Aucun verset ne te demande de le supporter. Mets-toi à l’abri, et parles-en à quelqu’un de confiance.</p><p>En France, gratuitement, jour et nuit : le <a href="tel:3919">3919</a> pour les violences faites aux femmes, le <a href="tel:119">119</a> pour les enfants et les adolescents. En danger maintenant : le <a href="tel:17">17</a> ou le <a href="tel:112">112</a>. Ailleurs dans le monde, appelle les secours de ton pays.</p></section>`;
/** Une vraie aide passe avant les versets. */
const aideDe = q => Coeur.detresse(q) ? NOTE_DETRESSE('Ce que tu viens d’écrire') : Sujets.violence(q) ? NOTE_VIOLENCE : '';

const boutonRetenir = r => { const g = S.retenus.some(x => x.r === r); return `<button data-retenir="${r}" ${g ? 'disabled' : ''}>${g ? 'Retenu' : 'Retenir'}</button>`; };
const brancherRetenir = el => el.querySelectorAll('[data-retenir]').forEach(b => b.onclick = () => { S.retenus.push({ r: b.dataset.retenir, d: jour(), b: 0, p: jour() }); sauver(); b.disabled = true; b.textContent = 'Retenu'; dire('Verset retenu. Tu peux le réciter dans Versets'); });
/** Dans z : Rhema donne un verset sur ce sujet, puis un autre si on le demande. seule : elle le dit d'elle-même. */
async function donnerVerset(z, k, n, { seule = true, texte } = {}) {
  const l = versetsDe(k), m = { ...l[((n % l.length) + l.length) % l.length], pose: POSES[k] || 'priere', texte: texte || Sujets.TOUS[k]?.accueil || 'J’ai cherché dans la Bible, et j’ai trouvé ceci pour toi.' };
  const demande = z.dataset.demande = `${k}|${n}`, mot = await motRhema(m); if (!z.isConnected || z.dataset.demande !== demande) return;
  const [li, ch] = m.ref.split('.');
  z.innerHTML = bulle(m, `${mot}<div class="puces"><button data-r="dire">Écouter</button><button data-r="autre">Un autre verset</button>${boutonRetenir(m.ref)}<a class="bouton" href="#/bible/${li}/${ch}">Lire le chapitre</a></div>${Sujets.TOUS[k] ? `<a class="bouton large" href="#/sujet/${k}">Voir les ${l.length} versets : ${titreSujet(k)}</a>` : ''}`);
  if (guide.fin) guide.taire(); const b = $('[data-r=dire]', z); guide.bouton(b, () => aVoix(texte ? { ...m, texte: '' } : m), false); if (seule) guide.desQue(b);
  $('[data-r=autre]', z).onclick = () => { if (guide.fin) guide.taire(); donnerVerset(z, k, n + 1, { seule, texte: 'En voici un autre.' }); };
  brancherRetenir(z);
}

/** Ce qu'elle a trouvé sans sujet : un verset précis, un mot, une histoire. Elle le dit aussitôt, avec le texte. */
async function donnerMot(z, m, { seule = true, suite = '' } = {}) {
  const mot = await motRhema(m), dit = await aVoix(m); if (!z.isConnected) return;
  const [li, ch] = (m.ref || '').split('.');
  z.innerHTML = bulle(m, `${mot}<div class="puces"><button data-r="dire">Écouter</button>${m.ref ? `${boutonRetenir(m.ref)}<a class="bouton" href="#/bible/${li}/${ch}">Lire le chapitre</a>` : ''}</div>${suite}`);
  if (guide.fin) guide.taire(); const b = $('[data-r=dire]', z); guide.bouton(b, () => dit, false, true); if (seule) guide.desQue(b);
  brancherRetenir(z);
}
const motHistoire = h => ({ pose: 'invite', texte: `${h.titre}. ${h.parole}` });

/** Un verset ou une histoire touchés depuis une recherche : la page de la Bible s'ouvre, et la lecture commence. La barre d'écoute permet de l'arrêter. */
vue.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#/bible/"]'); if (!a || !/^#\/(chercher|sujet|histoires|rhema)/.test(location.hash) || $('.note[role=note]', vue) || !guide.libre()) return; // après une violence ou une détresse : en silence
  const [, , l, c, v] = a.getAttribute('href').split('/'), h = Sujets.HISTOIRES[a.dataset.conte];
  if (h) parole.voulu = { r: h.de, a: h.a, avant: motHistoire(h).texte }; else if (v) parole.voulu = { r: `${l}.${c}`, de: v - 1, fin: +v };
});

/** Le champ où l'on écrit, ou dit, ce que l'on cherche. */
const champDemande = (q = '', aide = 'J’ai peur, Jean 3.16') => `<form class="pile demande"><div class="rang"><input type="search" id="q" class="grandir" value="${esc(q)}" placeholder="${aide}" aria-label="Un mot, une référence ou une situation" enterkeyhint="search" maxlength="200"><button class="principal">Chercher</button></div>${voix.possible() ? '<button type="button" class="large" data-r="parler">Le dire à voix haute</button>' : ''}</form>`;
function brancherDemande(lancer) {
  const f = $('.demande'), q = $('#q'), b = $('[data-r=parler]', f), fini = () => { if (b) b.textContent = 'Le dire à voix haute'; };
  f.onsubmit = e => { e.preventDefault(); if (voix.active) voix.arreter(); fini(); const t = q.value.trim(); if (t) lancer(t); };
  if (!b) return;
  const stop = () => { voix.arreter(); fini(); };
  b.onclick = () => {
    if (voix.active) { stop(); if (q.value.trim()) lancer(q.value.trim()); return; }
    if (N && !etatNatif().micro) return N.demander('micro');
    if (guide.fin) guide.taire(); q.value = ''; b.textContent = 'J’écoute… Touche quand tu as fini';
    voix.demarrer({
      entendu(t, sur) { if (!q.isConnected) return; q.value = t.trim(); if (sur && q.value) { stop(); lancer(q.value); } },
      message: dire, arret: fini,
    });
  };
}

/* ---------- Le questionnaire ---------- */
const choix = (type, nom, liste, pris) => `<div class="choix">${liste.map(([k, t]) => `<label><input type="${type}" name="${nom}" value="${k}" ${pris.includes(k) ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>`;
const coches = nom => [...vue.querySelectorAll(`[name=${nom}]:checked`)].map(x => x.value);
const QUESTIONNAIRE = [
  { html: () => `${bulle({ pose: 'question', texte: `J’aimerais apprendre à te connaître${S.nom ? ', ' + S.nom : ''}. Tu peux choisir plusieurs réponses, ou passer.` }, ECOUTER)}<h1>Qu’est-ce qui te donne envie de lire la Bible ?</h1>${choix('checkbox', 'but', Object.entries(Mascotte.MOTIFS).map(([k, x]) => [k, x[0]]), S.profil.but || [])}`,
    lire() { S.profil.but = coches('but'); } },
  { html: () => `<h1>Qu’est-ce qui te freine parfois ?</h1><p class="doux">Il n’y a pas de mauvaise réponse. Rhema s’en sert pour t’aider, jamais pour te juger.</p>${choix('checkbox', 'frein', Object.entries(Mascotte.FREINS).map(([k, x]) => [k, x[0]]), S.profil.frein || [])}
      <label><span>Autre chose</span><span class="aide">Dis-le avec tes mots : Rhema s’en sert, sur ce téléphone, pour choisir ses versets.</span><input type="text" id="p-autre" maxlength="200" value="${esc(S.profil.autre)}"></label>`,
    lire() { S.profil.frein = coches('frein'); S.profil.autre = $('#p-autre').value.trim(); } },
  { html: () => `<h1>Comment veux-tu que Rhema te parle ?</h1>${choix('radio', 'ton', Object.entries(Mascotte.TONS), [S.profil.ton || 'melange'])}
      <label><span>Y a-t-il un objectif ou une difficulté que tu aimerais confier à Rhema ?</span><span class="aide">Facultatif. Rhema s’en sert, sur ce téléphone, pour choisir ses versets dans l’application. Elle n’en parle jamais dans ses rappels.</span><textarea id="p-mots" maxlength="600">${esc(S.profil.mots)}</textarea></label>
      ${N?.rappels ? `<label class="bascule"><span><strong>Un petit rappel de Rhema</strong><span class="aide">Un message par jour, juste avant ta lecture. Tu peux changer d’avis quand tu veux.</span></span><input type="checkbox" role="switch" id="p-rappel" ${S.profil.rappel ? 'checked' : ''}></label>` : ''}`,
    lire() {
      const p = S.profil, r = $('#p-rappel');
      p.ton = coches('ton')[0]; p.mots = $('#p-mots').value.trim();
      if (r) p.rappel = r.checked ? p.rappel || 'jour' : '';
    } },
];
function garderProfil() {
  const p = S.profil; p.maj = p.vu = jour();
  if (!p.debut && p.but?.length) p.debut = { d: jour(), but: [...p.but] };
  sauver(); prevoirRappels();
}

/* ---------- Les rappels ---------- */
/** Prépare au plus sept jours de messages. Refait à chaque ouverture, lecture ou réglage : ils disent toujours vrai. */
let tourRappels = 0;
function prevoirRappels() {
  if (!N?.rappels || !LIVRES.length) return;
  const deja = new Set(), tus = new Set(), o = outilsRhema(), tour = ++tourRappels; Coeur.passer(S.coeur, Date.now());
  const l = Mascotte.rappels(S.profil, {
    maintenant: Date.now(), rdvs: S.rdvs, arme: S.arme, fait: id => fait(id, jour()),
    contexte: k => ({ ...etatRhema(k), titres: x => resume(prochains(x.n)), suivants: x => prochains(x.n) }),
    message(p, c, quoi) { const m = Coeur.message(p, c, quoi, { ...o, rappel: true, pris: deja, tus }); deja.add(m.ref); if (m.fait) tus.add(m.fait); return m; },
  });
  S.coeur.prevus = l.filter(m => m.ref).map(m => [m.t, m.jour, m.ref, m.levier, m.fait]); ecrireEtat();
  const envoyer = textes => N.rappels(JSON.stringify(l.map((m, i) => ({ t: m.t, titre: m.titre, texte: m.texte + (m.ref ? `\n\n${m.parole}\n\n${textes[i] ? `«\u00a0${textes[i]}\u00a0»\n` : ''}${titreVerset(m.ref)}` : ''), ...(m.ref && { ref: m.ref, lire: `Lire ${titreVerset(m.ref)}` }) }))));
  envoyer([]); // tout de suite, au cas où l'application se ferme ; puis avec le texte des versets assez courts pour tenir en entier
  Promise.all(l.map(async m => { const t = m.ref ? await texteVerset(m.ref) : ''; return t && t.length <= 200 ? t : ''; })).then(ts => { if (tour === tourRappels) envoyer(ts); }).catch(console.error);
}
function blocRappels(el) {
  if (!N?.rappels) { el.innerHTML = '<p class="doux">Les rappels de Rhema fonctionnent dans l’application Android.</p>'; return; }
  const p = S.profil, avant = S.arme ? '10 minutes avant ma lecture' : 'À l’heure de ma lecture';
  el.innerHTML = `${choix('radio', 'rappel', [['', 'Aucun rappel'], ['jour', `${avant}, une fois par jour`], ['creneaux', `${avant}, à chaque créneau`]], [p.rappel || ''])}
    <label class="bascule"><span><strong>Un verset le soir</strong><span class="aide">Un message paisible pour finir la journée.</span></span><input type="checkbox" role="switch" id="p-soir" ${p.soir ? 'checked' : ''}></label>
    <div id="p-heure" ${p.soir ? '' : 'hidden'}><span class="etiquette">À quelle heure ?</span>${champHeure(p.soirH || '21:00', 'p-soirh')}</div>
    <p class="note petit" id="p-refus" hidden>Android bloque les notifications de Rhema. <button class="nu" data-r="notif">Les autoriser</button></p>
    <p class="doux petit">Jamais pendant le blocage. Sans nouvelles de toi, Rhema se tait après 7 jours. Tes motivations peuvent apparaître dans un rappel, mais elles restent cachées sur l’écran verrouillé.</p>`;
  const garder = () => {
    const actif = p.rappel || p.soir, permis = etatNatif().notif;
    $('#p-heure', el).hidden = !p.soir; $('#p-refus', el).hidden = !actif || permis;
    sauver(); prevoirRappels(); return actif && !permis;
  };
  el.querySelectorAll('[name=rappel]').forEach(x => x.onchange = () => { p.rappel = x.value; if (garder()) N.demander('notif'); });
  $('#p-soir', el).onchange = e => { p.soir = e.target.checked; if (garder()) N.demander('notif'); };
  $('#p-soirh', el).onchange = e => { if (e.target.value) { p.soirH = e.target.value; garder(); } };
  $('[data-r=notif]', el).onclick = () => N.demander('notif');
  $('#p-refus', el).hidden = !(p.rappel || p.soir) || etatNatif().notif;
}

/** Un rappel peut ouvrir son verset : Android garde la référence, l'interface la prend une seule fois. */
function ouvrirVersetVoulu() { const r = N?.versetVoulu && N.versetVoulu(); if (r && S.pret && !S.encours?.verrou) aller(lienVerset(r)); }

/* ---------- Le bilan : seulement ce qui est enregistré ---------- */
function bilan() {
  const p = S.profil, de = dansNJours(-29), lect = S.lectures.filter(x => (x.du || x.d) >= de), ch = lect.reduce((n, x) => n + x.ch.length, 0), jours = new Set(lect.map(x => x.du || x.d)).size;
  const ret = S.retenus.filter(x => x.d >= de).length, sus = S.retenus.filter(x => x.su).length, notes = S.journal.filter(x => x.d >= de && (x.compris || x.rhema || x.pas)).length;
  const lignes = [[ch, 'chapitre lu', 'chapitres lus'], [jours, 'jour avec la Parole', 'jours avec la Parole'], [ret, 'verset retenu', 'versets retenus'], [notes, 'lecture notée', 'lectures notées']];
  const mots = p.debut?.d === jour() ? 'Merci pour ta confiance. Voici ton point de départ : on le regardera ensemble dans quelques semaines.' : p.debut ? `Le ${dateLongue(p.debut.d)}, tu m’as dit ce qui te motivait. Regardons le chemin parcouru, et ce que tu aimerais travailler maintenant.` : ch ? 'Regardons ensemble le chemin parcouru ces 30 derniers jours.' : 'Ton chemin commence ici. Un premier chapitre, et on le regardera ensemble.';
  return `${bulle({ pose: ch ? 'joie' : 'invite', texte: mots }, `<dl class="bilan">${lignes.map(([n, a, b]) => `<div><dt>${n > 1 ? b : a}</dt><dd>${n}</dd></div>`).join('')}</dl>${ECOUTER}`)}
    <p class="doux petit">Sur les 30 derniers jours.${sus ? ` En tout, ${sus > 1 ? `${sus} versets sont sus` : 'un verset est su'} par cœur.` : ''}</p>
    ${p.debut ? `<div><h3>Ton objectif du début</h3><p>${p.debut.but.filter(k => Mascotte.MOTIFS[k]).map(k => Mascotte.MOTIFS[k][0]).join(', ')}</p></div>` : ''}
    ${p.mots ? `<div><h3>Ce que tu m’as confié</h3><p class="bible">${esc(p.mots)}</p></div>` : ''}`;
}

Object.assign(VUES, {
  /** Tous les versets d'un sujet. */
  async sujet(k) {
    const s = Sujets.TOUS[k]; if (!s) return aller('#/chercher');
    const p0 = passage, l = s.versets, mots = await Promise.all(l.map(motRhema)), famille = Sujets.FAMILLES.find(x => x[1].includes(k)); if (p0 !== passage) return;
    poser(`<div class="pile-l"><h1>${s.titre}</h1>${bulle({ pose: POSES[k] || 'priere', texte: s.accueil }, ECOUTER)}
      <ul class="sujet">${l.map((m, i) => `<li>${mots[i]}<div class="puces"><button data-r="v${i}">Écouter</button>${boutonRetenir(m.ref)}</div></li>`).join('')}</ul>
      <section class="pile"><h2>${famille[0]}</h2><div class="puces">${famille[1].filter(x => x !== k).map(puceSujet).join('')}</div><a class="bouton large" href="#/chercher">Chercher une autre situation</a></section>
      <p class="doux petit">Les mots de Rhema sont les siens. Le texte de la Bible est toujours entre guillemets, avec sa référence.</p></div>`, { actif: 'bible' });
    const dit = await aVoix({ ...l[0], texte: s.accueil }); if (p0 !== passage) return;
    guide.presenter(dit); brancherRetenir(vue); // elle accueille, puis lit le premier verset
    l.forEach((m, i) => guide.bouton($(`[data-r=v${i}]`), () => aVoix({ ...m, texte: '' })));
  },
  histoires() {
    const at = Sujets.HISTOIRES.filter(h => +h.de.split('.')[0] < 40), nt = Sujets.HISTOIRES.filter(h => +h.de.split('.')[0] > 39);
    poser(`<div class="pile-l"><h1>Les histoires de la Bible</h1><p class="doux">${S.guide === false ? 'Touche une histoire pour la lire, ou pour l’écouter avec le bouton du chapitre.' : 'Touche une histoire : Rhema te la présente, puis la lit. Pour l’arrêter, touche la croix en bas.'}</p>
      <section class="pile"><h2>Ancien Testament</h2><ul class="liste">${at.map(ligneHistoire).join('')}</ul></section><section class="pile"><h2>Nouveau Testament</h2><ul class="liste">${nt.map(ligneHistoire).join('')}</ul></section></div>`, { actif: 'bible' });
  },
  async rhema(quoi) {
    const p = S.profil;
    if (quoi === 'questions') {
      let e = 0;
      const montrer = () => {
        const fin = e === QUESTIONNAIRE.length - 1;
        poser(`<div class="pile-l"><div class="rang entre"><span class="doux petit">${e + 1} sur ${QUESTIONNAIRE.length}</span><a class="bouton nu" href="#/rhema">Annuler</a></div><div class="pile">${QUESTIONNAIRE[e].html()}</div>
          <div class="rang">${e ? '<button data-a="retour">Retour</button>' : ''}<button class="principal grandir" data-a="suite">${fin ? 'Enregistrer' : 'Continuer'}</button></div></div>`, { actif: 'reglages' });
        direBulle(); if (e) $('[data-a=retour]').onclick = () => { QUESTIONNAIRE[e].lire(); e--; montrer(); };
        $('[data-a=suite]').onclick = () => { QUESTIONNAIRE[e].lire(); sauver(); if (!fin) { e++; return montrer(); } garderProfil(); if (p.rappel && !etatNatif().notif) N.demander('notif'); dire('Merci, je m’en souviendrai'); aller('#/rhema'); };
      };
      return montrer();
    }
    const c0 = etatRhema(), vu = Coeur.remarques(c0.faits, S.coeur, joursNum(), c0.jour), m0 = parler(c0), grave = enDetresse();
    if (m0.pourquoi) vu.push(`Pourquoi ${titreVerset(m0.ref)} aujourd’hui ? ${m0.pourquoi}`);
    const connu = Mascotte.connu(p), recap = [['Ce qui me motive', (p.but || []).filter(k => Mascotte.MOTIFS[k]).map(k => Mascotte.MOTIFS[k][0])], ['Ce qui me freine', [...(p.frein || []).filter(k => Mascotte.FREINS[k]).map(k => Mascotte.FREINS[k][0]), ...(p.autre ? [p.autre] : [])]], ['Sa façon de me parler', p.ton ? [Mascotte.TONS[p.ton]] : []]].filter(x => x[1].length);
    poser(`<div class="pile-l"><h1>Rhema et moi</h1>
      ${grave ? NOTE_DETRESSE('Ce que tu m’as confié') : ''}
      <section class="pile"><h2>Demande-moi un verset</h2><p class="doux">Dis-moi ce que tu vis, avec tes mots. Je n’en garde aucune trace.</p>${champDemande('', 'J’ai besoin de force')}<div id="r-demande" class="pile" aria-live="polite"></div></section>
      <section class="pile">${bilan()}</section>
      ${vu.length ? `<section class="pile"><h2>Ce que je remarque</h2><ul class="liste">${vu.map(t => `<li>${esc(insecable(t))}</li>`).join('')}</ul><p class="doux petit">Rhema regarde tes lectures, directement sur ce téléphone, pour choisir ses versets.</p></section>` : ''}
      <section class="pile"><h2>Qu’est-ce qui t’aiderait aujourd’hui ?</h2><div class="puces">${Coeur.PROPOSES.map(k => `<button data-theme-r="${k}" aria-pressed="false">${Coeur.THEMES[k][0]}</button>`).join('')}</div><div id="r-verset" aria-live="polite"></div><a class="bouton large" href="#/chercher">Toutes les situations</a></section>
      <section class="pile"><h2>Ses rappels</h2><div id="r-rappels" class="pile"></div></section>
      <section class="pile"><h2>Ce que Rhema sait de moi</h2>${connu ? recap.map(([t, l]) => `<div><h3>${t}</h3><p>${esc(l.join(', '))}</p></div>`).join('') : '<p class="doux">Rien pour l’instant. Réponds à trois questions pour qu’elle t’encourage selon tes motivations.</p>'}
        <a class="bouton large ${connu ? '' : 'principal'}" href="#/rhema/questions">${connu ? 'Changer mes réponses' : 'Répondre aux questions'}</a>${connu ? '<button class="nu" data-r="effacer">Effacer mes réponses</button>' : ''}
        <p class="doux petit">Tes réponses restent sur ce téléphone${Compte.lire() ? ' et dans ton compte' : ''}. Ce que Rhema remarque n’est jamais envoyé, même dans un compte. Elle choisit ses versets dans l’application, sans rien envoyer ailleurs.</p></section>
      <p class="doux petit">Rhema est une aide de lecture. Elle ne remplace ni Dieu, ni la prière, ni ton église, ni les personnes qui t’accompagnent. Ses mots sont les siens. Le texte de la Bible est toujours entre guillemets, avec sa référence.</p></div>`, { actif: 'reglages' });
    direBulle(!grave); // ce que la personne a confié ne regarde pas ses voisins
    blocRappels($('#r-rappels')); blocage = () => $('#r-rappels') && blocRappels($('#r-rappels'));
    brancherDemande(q => {
      const z = $('#r-demande'), l = Sujets.proposer(q), aide = aideDe(q), h = Sujets.histoires(q);
      if (guide.fin) guide.taire();
      z.innerHTML = `${aide}<div id="r-reponse"></div>${l.length > 1 ? `<div><h3>Voir aussi</h3><div class="puces">${l.slice(1).map(puceSujet).join('')}</div></div>` : ''}${h.length ? `<ul class="liste">${h.map(ligneHistoire).join('')}</ul>` : ''}`;
      if (l.length) return donnerVerset($('#r-reponse'), l[0], c0.jour, { seule: !aide });
      if (!aide && h.length) return donnerMot($('#r-reponse'), motHistoire(h[0]));
      if (!aide) return donnerMot($('#r-reponse'), { pose: 'question', texte: 'Je n’ai pas bien compris. Dis-le autrement, avec un seul mot, ou choisis dans la liste.' }, { suite: `<a class="bouton principal large" href="#/chercher/${encodeURIComponent(q)}/tout">Chercher « ${esc(q)} » dans la Bible</a><a class="bouton large" href="#/chercher">Voir toutes les situations</a>` });
    });
    const montrer = theme => donnerVerset($('#r-verset'), theme, c0.jour, { texte: 'J’ai cherché dans la Bible, et j’ai trouvé ceci pour toi.' });
    vue.querySelectorAll('[data-theme-r]').forEach(b => b.onclick = () => { vue.querySelectorAll('[data-theme-r]').forEach(x => x.setAttribute('aria-pressed', x === b)); S.coeur.aide = { ...S.coeur.aide, [b.dataset.themeR]: c0.jour }; ecrireEtat(); montrer(b.dataset.themeR); });
    if ($('[data-r=effacer]')) $('[data-r=effacer]').onclick = async () => {
      if (!await confirmer('Effacer mes réponses', 'Rhema oublie tes motivations, tes difficultés, ce que tu lui as confié et ce qu’elle a remarqué. Tes lectures et tes notes restent. Ses rappels gardent leurs réglages.', 'Effacer')) return;
      const { rappel, soir, soirH } = S.profil; S.profil = { vu: jour(), ...(rappel && { rappel }), ...(soir && { soir, soirH: soirH || '21:00' }) }; S.coeur = {};
      sauver(); prevoirRappels(); dire('Réponses effacées'); VUES.rhema();
    };
  },
});
