/* Rhema à l'écran : sa bulle, le questionnaire, sa page, les rappels. Ce qu'elle dit est choisi par mascotte.js.
   S.profil = { but, frein, ton, autre, mots, maj, vu, debut: { d, but }, rappel: '' | 'jour' | 'creneaux', soir, soirH } */
'use strict';

/** Où en est la personne, d'après ce qui est vraiment enregistré. k : dans k jours, si rien n'est lu d'ici là. */
function etatRhema(k = 0) {
  const lus = [...joursLus()].sort(), dernier = lus[lus.length - 1], h = new Date(), p = S.profil;
  const crens = duJour(), reste = crens.filter(x => !fait(x.id, jour())), hm = `${String(h.getHours()).padStart(2, '0')}:${String(h.getMinutes()).padStart(2, '0')}`;
  const e = S.journal[0];
  return {
    jour: Math.floor(Date.parse(jour()) / 864e5) + k, nom: S.nom, ch: resume(S.encours?.ch || prochains(prochainRdv()?.n || 3)),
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

/* ---------- Sa bulle ---------- */
// Trois voix, jamais mélangées : les mots de Rhema dans la bulle, le verset entre guillemets avec sa référence, puis le contexte.
const extrait = t => t.trim().replace(/[,;:]$/, '…'); // un verset peut s'arrêter au milieu d'une phrase : on le montre
const insecable = t => t.replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
async function citation(m) {
  if (!m.ref) return '';
  const [l, c, v] = m.ref.split('.').map(Number); let ver = S.vue.version, t;
  try { t = (await chapVersion(ver, l, c))[v - 1]; } catch (_) { /* cette version n'est pas sur le téléphone, et il n'y a pas de réseau */ }
  if (!t) { ver = 'lsg'; t = await texteVerset(m.ref); }
  return `<figure class="cite"><blockquote class="bible">« ${esc(insecable(extrait(t)))} »</blockquote><figcaption><a href="${lienVerset(m.ref)}">${titreVerset(m.ref)}</a>, ${VERSIONS[ver][1].split(',')[0]}. ${m.contexte || ''}</figcaption></figure>`;
}
const bulle = (m, suite = '') => `<div class="phare rhema"><div class="rang"><img src="mascotte/${m.pose}.webp" width="104" height="104" alt="Rhema, la colombe"><p class="bulle">${esc(insecable(m.texte))}</p></div>${suite}</div>`;

async function carteDuJour() {
  const m = Mascotte.message(S.profil, etatRhema());
  if (m.quoi === 'connaissance') return bulle(m, '<div class="rang"><button class="grandir" data-r="tard">Plus tard</button><a class="bouton principal grandir" href="#/rhema/questions">Répondre</a></div>');
  const lire = ['jour', 'premiere', 'retour'].includes(m.quoi) ? `<button class="principal large" data-a="lire">${S.encours ? 'Reprendre la lecture' : 'Lire à voix haute'}</button>` : '';
  return bulle(m, await citation(m) + lire + `<p class="petit"><a href="#/rhema">${m.quoi === 'parcours' ? 'Choisir une nouvelle étape' : 'Rhema et moi'}</a></p>`);
}
function brancherCarte() { const b = $('[data-r=tard]'); if (b) b.onclick = () => { S.profil.vu = jour(); sauver(); VUES.accueil(); }; }

/* ---------- Après la lecture : une question, et une petite conversation ---------- */
const questionDe = e => Mascotte.question(+e.ch[e.ch.length - 1].split('.')[0], etatRhema().jour);
const carteDeFin = e => bulle(motDeFin(e), `<div id="echange" class="pile" aria-live="polite"><p><strong>${questionDe(e)}</strong></p><div class="puces">${Mascotte.REPONSES.map((r, i) => `<button data-rep="${i}">${r[0]}</button>`).join('')}</div></div>`);
function brancherFin(e) {
  const z = $('#echange'); if (!z) return;
  z.onclick = ev => {
    const b = ev.target.closest('[data-rep]'); if (!b) return;
    const [dit, pose, t, suite] = Mascotte.REPONSES[b.dataset.rep], carte = z.parentElement;
    if (suite === 'ecrire') { const c = $('[data-k=compris]'); c.scrollIntoView({ block: 'center' }); return c.focus({ preventScroll: true }); }
    carte.querySelector('img').src = `mascotte/${pose}.webp`; carte.querySelector('.bulle').textContent = insecable(t);
    z.innerHTML = `<p class="petit doux">Tu as répondu : ${dit}.</p>${suite === 'chapitres' ? `<div class="puces">${e.ch.map(c => `<a class="bouton" href="#/bible/${c.replace('.', '/')}">${titreChap(c)}</a>`).join('')}</div>` : ''}`;
  };
}

/* ---------- Le questionnaire ---------- */
const choix = (type, nom, liste, pris) => `<div class="choix">${liste.map(([k, t]) => `<label><input type="${type}" name="${nom}" value="${k}" ${pris.includes(k) ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>`;
const coches = nom => [...vue.querySelectorAll(`[name=${nom}]:checked`)].map(x => x.value);
const QUESTIONNAIRE = [
  { html: () => `${bulle({ pose: 'question', texte: `J’aimerais apprendre à te connaître${S.nom ? ', ' + S.nom : ''}. Tu peux choisir plusieurs réponses, ou passer.` })}<h1>Qu’est-ce qui te donne envie de lire la Bible ?</h1>${choix('checkbox', 'but', Object.entries(Mascotte.MOTIFS).map(([k, x]) => [k, x[0]]), S.profil.but || [])}`,
    lire() { S.profil.but = coches('but'); } },
  { html: () => `<h1>Qu’est-ce qui te freine parfois ?</h1><p class="doux">Il n’y a pas de mauvaise réponse. Rhema s’en sert pour t’aider, jamais pour te juger.</p>${choix('checkbox', 'frein', Object.entries(Mascotte.FREINS).map(([k, x]) => [k, x[0]]), S.profil.frein || [])}
      <label><span>Autre chose</span><input type="text" id="p-autre" maxlength="200" value="${esc(S.profil.autre)}"></label>`,
    lire() { S.profil.frein = coches('frein'); S.profil.autre = $('#p-autre').value.trim(); } },
  { html: () => `<h1>Comment veux-tu que Rhema te parle ?</h1>${choix('radio', 'ton', Object.entries(Mascotte.TONS), [S.profil.ton || 'melange'])}
      <label><span>Y a-t-il un objectif ou une difficulté que tu aimerais confier à Rhema ?</span><span class="aide">Facultatif. Tu le retrouveras dans ton bilan. Rhema ne le lit jamais à voix haute et ne l’affiche pas dans ses rappels.</span><textarea id="p-mots" maxlength="600">${esc(S.profil.mots)}</textarea></label>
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
let tourRappels = 0;
/** Prépare au plus sept jours de messages. Refait à chaque ouverture, lecture ou réglage : ils disent toujours vrai. */
async function prevoirRappels() {
  if (!N?.rappels || !LIVRES.length) return;
  const n = ++tourRappels;
  const l = Mascotte.rappels(S.profil, {
    maintenant: Date.now(), rdvs: S.rdvs, arme: S.arme, fait: id => fait(id, jour()),
    contexte: k => ({ ...etatRhema(k), titres: x => resume(prochains(x.n)) }),
  });
  const r = await Promise.all(l.map(async m => ({ t: m.t, titre: m.titre, texte: m.texte + (m.ref ? `\n\n« ${extrait(await texteVerset(m.ref))} »\n${titreVerset(m.ref)}` : '') })));
  if (n === tourRappels) N.rappels(JSON.stringify(r));
}
function blocRappels(el) {
  if (!N?.rappels) { el.innerHTML = '<p class="doux">Les rappels de Rhema fonctionnent dans l’application Android.</p>'; return; }
  const p = S.profil, avant = S.arme ? '10 minutes avant ma lecture' : 'À l’heure de ma lecture';
  el.innerHTML = `${choix('radio', 'rappel', [['', 'Aucun rappel'], ['jour', `${avant}, une fois par jour`], ['creneaux', `${avant}, à chaque créneau`]], [p.rappel || ''])}
    <label class="bascule"><span><strong>Un verset le soir</strong><span class="aide">Un message paisible pour finir la journée.</span></span><input type="checkbox" role="switch" id="p-soir" ${p.soir ? 'checked' : ''}></label>
    <label id="p-heure" ${p.soir ? '' : 'hidden'}><span>À quelle heure ?</span><input type="time" id="p-soirh" value="${p.soirH || '21:00'}"></label>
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

/* ---------- Le bilan : seulement ce qui est enregistré ---------- */
function bilan() {
  const p = S.profil, de = dansNJours(-29), lect = S.lectures.filter(x => (x.du || x.d) >= de), ch = lect.reduce((n, x) => n + x.ch.length, 0), jours = new Set(lect.map(x => x.du || x.d)).size;
  const ret = S.retenus.filter(x => x.d >= de).length, sus = S.retenus.filter(x => x.su).length, notes = S.journal.filter(x => x.d >= de && (x.compris || x.rhema || x.pas)).length;
  const lignes = [[ch, 'chapitre lu', 'chapitres lus'], [jours, 'jour avec la Parole', 'jours avec la Parole'], [ret, 'verset retenu', 'versets retenus'], [notes, 'lecture notée', 'lectures notées']];
  const mots = p.debut?.d === jour() ? 'Merci pour ta confiance. Voici ton point de départ : on le regardera ensemble dans quelques semaines.' : p.debut ? `Le ${dateLongue(p.debut.d)}, tu m’as dit ce qui te motivait. Regardons le chemin parcouru, et ce que tu aimerais travailler maintenant.` : ch ? 'Regardons ensemble le chemin parcouru ces 30 derniers jours.' : 'Ton chemin commence ici. Un premier chapitre, et on le regardera ensemble.';
  return `${bulle({ pose: ch ? 'joie' : 'invite', texte: mots }, `<dl class="bilan">${lignes.map(([n, a, b]) => `<div><dt>${n > 1 ? b : a}</dt><dd>${n}</dd></div>`).join('')}</dl>`)}
    <p class="doux petit">Sur les 30 derniers jours.${sus ? ` En tout, ${sus > 1 ? `${sus} versets sont sus` : 'un verset est su'} par cœur.` : ''}</p>
    ${p.debut ? `<div><h3>Ton objectif du début</h3><p>${p.debut.but.filter(k => Mascotte.MOTIFS[k]).map(k => Mascotte.MOTIFS[k][0]).join(', ')}</p></div>` : ''}
    ${p.mots ? `<div><h3>Ce que tu m’as confié</h3><p class="bible">${esc(p.mots)}</p></div>` : ''}`;
}

Object.assign(VUES, {
  async rhema(quoi) {
    const p = S.profil;
    if (quoi === 'questions') {
      let e = 0;
      const montrer = () => {
        const fin = e === QUESTIONNAIRE.length - 1;
        poser(`<div class="pile-l"><div class="rang entre"><span class="doux petit">${e + 1} sur ${QUESTIONNAIRE.length}</span><a class="bouton nu" href="#/rhema">Annuler</a></div><div class="pile">${QUESTIONNAIRE[e].html()}</div>
          <div class="rang">${e ? '<button data-a="retour">Retour</button>' : ''}<button class="principal grandir" data-a="suite">${fin ? 'Enregistrer' : 'Continuer'}</button></div></div>`, { actif: 'reglages' });
        if (e) $('[data-a=retour]').onclick = () => { QUESTIONNAIRE[e].lire(); e--; montrer(); };
        $('[data-a=suite]').onclick = () => { QUESTIONNAIRE[e].lire(); sauver(); if (!fin) { e++; return montrer(); } garderProfil(); if (p.rappel && !etatNatif().notif) N.demander('notif'); dire('Merci, je m’en souviendrai'); aller('#/rhema'); };
      };
      return montrer();
    }
    const connu = Mascotte.connu(p), recap = [['Ce qui me motive', (p.but || []).filter(k => Mascotte.MOTIFS[k]).map(k => Mascotte.MOTIFS[k][0])], ['Ce qui me freine', [...(p.frein || []).filter(k => Mascotte.FREINS[k]).map(k => Mascotte.FREINS[k][0]), ...(p.autre ? [p.autre] : [])]], ['Sa façon de me parler', p.ton ? [Mascotte.TONS[p.ton]] : []]].filter(x => x[1].length);
    poser(`<div class="pile-l"><h1>Rhema et moi</h1>
      <section class="pile">${bilan()}</section>
      <section class="pile"><h2>Qu’est-ce qui t’aiderait aujourd’hui ?</h2><div class="puces">${Mascotte.PROPOSES.map(k => `<button data-theme-r="${k}" aria-pressed="false">${Mascotte.THEMES[k][0]}</button>`).join('')}</div><div id="r-verset" aria-live="polite"></div></section>
      <section class="pile"><h2>Ses rappels</h2><div id="r-rappels" class="pile"></div></section>
      <section class="pile"><h2>Ce que Rhema sait de moi</h2>${connu ? recap.map(([t, l]) => `<div><h3>${t}</h3><p>${esc(l.join(', '))}</p></div>`).join('') : '<p class="doux">Rien pour l’instant. Réponds à trois questions pour qu’elle t’encourage selon tes motivations.</p>'}
        <a class="bouton large ${connu ? '' : 'principal'}" href="#/rhema/questions">${connu ? 'Changer mes réponses' : 'Répondre aux questions'}</a>${connu ? '<button class="nu" data-r="effacer">Effacer mes réponses</button>' : ''}
        <p class="doux petit">Tes réponses restent sur ce téléphone${Compte.lire() ? ' et dans ton compte' : ''}. Les messages sont choisis dans l’application, sans rien envoyer ailleurs.</p></section>
      <p class="doux petit">Rhema est une aide de lecture. Elle ne remplace ni Dieu, ni la prière, ni ton église, ni les personnes qui t’accompagnent. Ses mots sont les siens ; les versets sont cités de ta Bible, avec leur référence.</p></div>`, { actif: 'reglages' });
    blocRappels($('#r-rappels')); blocage = () => $('#r-rappels') && blocRappels($('#r-rappels'));
    let k = etatRhema().jour;
    const montrer = async theme => {
      const m = { ...Mascotte.verset(theme, k), pose: theme === 'soir' ? 'repos' : theme === 'joie' ? 'joie' : 'priere', texte: 'Lisons ce passage tranquillement, puis regarde ce qu’il y a autour.' }, c = await citation(m), z = $('#r-verset');
      if (!z) return;
      const garde = S.retenus.some(x => x.r === m.ref), [l, ch] = m.ref.split('.');
      z.innerHTML = bulle(m, `${c}<div class="puces"><a class="bouton" href="#/bible/${l}/${ch}">Lire le chapitre</a><button data-r="autre">Un autre verset</button><button data-r="retenir" ${garde ? 'disabled' : ''}>${garde ? 'Retenu' : 'Retenir'}</button></div>`);
      $('[data-r=autre]', z).onclick = () => { k++; montrer(theme); };
      $('[data-r=retenir]', z).onclick = ev => { S.retenus.push({ r: m.ref, d: jour(), b: 0, p: jour() }); sauver(); ev.target.disabled = true; ev.target.textContent = 'Retenu'; dire('Verset retenu. Tu peux le réciter dans Versets'); };
    };
    vue.querySelectorAll('[data-theme-r]').forEach(b => b.onclick = () => { vue.querySelectorAll('[data-theme-r]').forEach(x => x.setAttribute('aria-pressed', x === b)); montrer(b.dataset.themeR); });
    if ($('[data-r=effacer]')) $('[data-r=effacer]').onclick = async () => {
      if (!await confirmer('Effacer mes réponses', 'Rhema oublie tes motivations, tes difficultés et ce que tu lui as confié. Tes lectures et tes notes restent. Ses rappels gardent leurs réglages.', 'Effacer')) return;
      const { rappel, soir, soirH } = S.profil; S.profil = { vu: jour(), ...(rappel && { rappel }), ...(soir && { soir, soirH: soirH || '21:00' }) };
      sauver(); prevoirRappels(); dire('Réponses effacées'); VUES.rhema();
    };
  },
});
