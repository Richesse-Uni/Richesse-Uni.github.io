/* Les histoires de la Bible à l'écran : la liste, une histoire à écouter ou à lire à voix haute, les personnages, les questions de Rhema,
   et le créneau d'histoire, seulement si la personne l'active. Les histoires et les questions sont dans histoires.js.
   S.hist = { histoire: { d: le dernier jour où elle a été lue ou écoutée, s: ses bonnes réponses } } ; S.histSuite : l'histoire choisie pour le prochain créneau. */
'use strict';
const RECIT = id => Histoires.PAR_ID[id], titreRecit = id => RECIT(id).titre;
const CREDIT_IMAGES = 'Tableaux des histoires : James Tissot, Gustave Doré et d’autres peintres du passé (domaine public), par <a href="https://commons.wikimedia.org">Wikimedia Commons</a>. Personne ne connaît le vrai visage de ces personnages : ces peintres les ont imaginés.';
const dureeRecit = h => `${Math.max(1, Math.round(h.n / 130))} min`; // à voix haute, en moyenne
const refRecit = h => titrePassage(h.p);
const premierVerset = h => { const m = morceau(h.p[0]); return `${m.r}.${m.a}`; };

/* ---------- Où en est-on ? ---------- */
const recitLu = id => !!S.hist[id]?.d;
/** L'histoire est lue ou écoutée jusqu'au bout. L'appelant enregistre. */
function recitFait(id) { S.hist[id] = { ...S.hist[id], d: jour() }; if (S.histSuite === id) S.histSuite = ''; }
/** Celle qui a été choisie, sinon la première pas encore lue. Quand tout est lu, la plus ancienne revient. */
const recitSuivant = () => RECIT(S.histSuite) || Histoires.TOUTES.find(h => !recitLu(h.id)) || Histoires.TOUTES.reduce((a, h) => S.hist[h.id].d < S.hist[a.id].d ? h : a);

/* ---------- Images ---------- */
const peintre = f => Histoires.IMAGES.autres[f] || 'James Tissot';
const imageRecit = (h, t = 480) => Histoires.IMAGES.h.includes(h.id) ? `<img src="personnages/h-${h.id}.webp" width="${t}" height="${Math.round(t * .75)}" alt="" loading="lazy">` : pochette(morceau(h.p[0]).l);
const tableau = id => Histoires.IMAGES.h.includes(id) ? `<figure class="tableau"><img src="personnages/h-${id}.webp" width="480" height="360" alt="Tableau : ${esc(titreRecit(id))}"><figcaption>${peintre('h-' + id)}</figcaption></figure>` : '';
/** Le portrait d'un personnage ; sans tableau, l'initiale de son nom. */
const portrait = k => `<span class="portrait">${Histoires.IMAGES.p.includes(k) ? `<img src="personnages/p-${k}.webp" width="240" height="240" alt="" loading="lazy">` : `<b aria-hidden="true">${esc(Histoires.PERSOS[k][0].replace(/^(La|Le|Les|Un|Une) /, '')[0].toUpperCase())}</b>`}</span>`;
const vignette = h => `<span class="vignette">${imageRecit(h)}${recitLu(h.id) ? '<i class="lue" role="img" aria-label="Déjà lue">✓</i>' : ''}</span>`;

const ligneHistoire = h => `<li><a class="ligne recit-ligne" href="#/histoire/${h.id}">${vignette(h)}<span class="grandir"><strong>${esc(h.titre)}</strong><span class="doux petit">${refRecit(h)}, ${dureeRecit(h)}</span></span></a></li>`;
const carteHistoire = h => `<a class="recit" href="#/histoire/${h.id}">${vignette(h)}<strong>${esc(h.titre)}</strong><span class="doux petit">${refRecit(h)}</span></a>`;
const cartePerso = k => `<a class="perso" href="#/personnage/${k}">${portrait(k)}<strong>${esc(Histoires.PERSOS[k][0])}</strong></a>`;
const motHistoire = h => ({ pose: 'invite', texte: `Voici une histoire de la Bible pour toi. ${h.dit}` });
/** Dans une recherche : « David » montre d'abord qui il est. */
const carteQui = q => { const k = Histoires.qui(q); return k ? `<a class="bloc recit-ligne" href="#/personnage/${k}">${portrait(k)}<span class="grandir"><strong>${esc(Histoires.PERSOS[k][0])}</strong><span class="doux petit">${esc(Histoires.PERSOS[k][1])}</span></span></a>` : ''; };
/** Sur l'accueil : la prochaine histoire. */
const carteRecit = () => { const h = recitSuivant(); return `<section class="pile"><h2>Une histoire de la Bible</h2><a class="bloc carte recit-ligne" href="#/histoire/${h.id}">${vignette(h)}<span class="grandir"><strong>${esc(h.titre)}</strong><span class="doux petit">${refRecit(h)}, ${dureeRecit(h)}</span></span></a><p><a href="#/histoires">Voir les ${Histoires.TOUTES.length} histoires et les personnages</a></p></section>`; };

/* ---------- Le créneau d'histoire : seulement si on l'active ---------- */
const accueilRecit = c => `${c.verrou ? `${guide.verrou()} ${titreRecit(c.hist)}.` : 'Voici ton histoire du jour.'} ${RECIT(c.hist).dit} Lis-la à voix haute, à ton rythme : je t’écoute.${c.verrou ? ' À la fin, ton téléphone se débloque.' : ''}`;
function blocHist(el) {
  const actif = S.rdvs.some(r => r.hist), h = recitSuivant();
  el.innerHTML = `<label class="bascule"><span><strong>Un créneau pour une histoire</strong><span class="aide">${N ? 'À l’heure que tu choisis, ton téléphone se bloque. Il se débloque quand tu as lu une histoire à voix haute.' : 'À l’heure que tu choisis, une histoire t’attend, à lire à voix haute. Seule l’application Android peut bloquer le téléphone.'}</span></span><input type="checkbox" role="switch" id="h-actif" ${actif ? 'checked' : ''}></label>
    ${actif ? `<p>Prochaine histoire : <a href="#/histoire/${h.id}">${esc(h.titre)}</a>, ${dureeRecit(h)}. Pour en choisir une autre, ouvre-la et touche « Garder pour mon créneau ».</p>${N && !S.arme ? '<p class="note">Le blocage est éteint. Active-le dans <a href="#/reglages">Réglages</a>, à « Blocage du téléphone ».</p>' : ''}<div id="h-rdv" class="pile"></div><p class="doux petit">Une histoire lue plus tôt dans la journée compte aussi.</p>` : ''}`;
  if (actif) blocRdv($('#h-rdv', el), true);
  $('#h-actif', el).onchange = e => {
    if (e.target.checked) S.rdvs.push({ id: 'r' + Date.now(), h: heureLibre(), n: 1, j: [1, 2, 3, 4, 5, 6, 0], hist: 1 }); else S.rdvs = S.rdvs.filter(r => !r.hist);
    programmer(); blocHist(el); dire(e.target.checked ? 'Créneau ajouté. Tu peux changer son heure.' : 'Plus de créneau pour les histoires');
  };
}
let versCreneau = false; // ouvrir la liste sur le créneau

/* ---------- Écouter, lire ---------- */
function ecouterRecit(id) {
  const h = RECIT(id), parts = h.p.map(p => { const m = morceau(p); return { l: m.l, c: m.c, partie: suite(m.a - 1, (m.b || LIVRES[m.l - 1][1][m.c - 1]) - 1) }; });
  parole.lancer(parts[0].l, parts[0].c, parts[0].partie[0], { recit: { id, parts, k: 0 }, avant: h.dit });
}
ecouterRecit.voulu = null; // l'histoire à écouter dès que sa page s'ouvre
/** L'écoute est arrivée au bout : Rhema pose ses questions, si la personne est devant l'écran. */
function finEcoute(id) {
  recitFait(id); sauver();
  if (!document.hidden && location.hash === '#/histoire/' + id) aller(`#/histoire/${id}/questions`); else dire('Histoire terminée. Rhema a des questions pour toi.');
}
const recitEnCours = id => [S.encours, S.encours?.avant].find(c => c && c.hist === id && (c.i || c.lus));
function lireRecit(id) {
  const r = duJour().find(r => r.hist && !fait(r.id, jour()));
  nouvelleSession(r ? r.id : null, false, id); S.encours.etape = 'lire'; S.encours.auto = true; sauver(); aller('#/lecture');
}

/* ---------- Les questions de Rhema ---------- */
const BRAVO = ['Oui, c’est ça !', 'Exactement !', 'Bien vu !', 'C’est bien cela !'], AUTRE = ['Ce n’est pas grave, on apprend ensemble.', 'C’était une autre réponse, regardons ensemble.', 'Pas tout à fait, et c’est comme ça qu’on apprend.'];
const motScore = (b, n) => `${b > 1 ? b : b ? 'Une' : 'Aucune'} ${b > 1 ? 'bonnes réponses' : 'bonne réponse'} sur ${n} questions. ${b === n ? 'Tu connais vraiment cette histoire !' : b * 2 >= n ? 'Tu as retenu beaucoup de choses.' : 'Cette histoire est riche. Écoute-la encore quand tu veux : elle se découvre petit à petit.'}`;
const melanger = l => { const r = [...l]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
function vueQuestions(h) {
  const n = h.q.length; let k = 0, bonnes = 0;
  /** Sa bulle change, et elle le dit. */
  const parler = (pose, texte) => {
    const b = $('[data-r=redire]'); if (guide.fin) guide.taire();
    vue.querySelector('.rhema img').src = `mascotte/${pose}.webp`; $('.bulle').textContent = insecable(texte); delete b.dataset.dit; b.textContent = 'Écouter Rhema'; direBulle();
  };
  const montrer = () => {
    const q = h.q[k];
    poser(`<div class="pile-l questions"><div class="pile"><div class="rang entre"><span class="doux petit">Question ${k + 1} sur ${n}</span><a class="bouton nu" href="#/histoire/${h.id}">Fermer</a></div><div class="jauge"><i style="width:${k / n * 100}%"></i></div></div>
      ${bulle({ pose: 'question', texte: q.q }, ECOUTER)}
      <div class="reponses" role="group" aria-label="Choisis une réponse">${melanger(q.r).map(r => `<button class="large">${esc(insecable(r))}</button>`).join('')}</div><div id="apres" class="pile" aria-live="polite"></div></div>`, { classe: 'plein' });
    direBulle();
    const p0 = passage, bs = [...vue.querySelectorAll('.reponses button')], juste = b => b.textContent === insecable(q.r[0]);
    bs.forEach(b => b.onclick = async () => {
      const ok = juste(b); if (ok) bonnes++;
      bs.forEach(x => { x.disabled = true; x.classList.toggle('juste', juste(x)); x.classList.toggle('choisie', x === b); if (juste(x)) x.insertAdjacentHTML('beforeend', '<span aria-label="la bonne réponse">✓</span>'); });
      parler(ok ? 'joie' : 'tendre', `${ok ? BRAVO[k % 4] : AUTRE[k % 3]} ${q.e}`);
      const mot = await motRhema({ ref: q.v }); if (p0 !== passage || !$('#apres')) return;
      $('.jauge i').style.width = (k + 1) / n * 100 + '%';
      $('#apres').innerHTML = `${mot}<button class="principal large" data-a="suite">${k + 1 < n ? 'Question suivante' : 'Terminer'}</button>`;
      $('[data-a=suite]').onclick = () => { if (guide.fin) guide.taire(); if (++k < n) montrer(); else finir(); };
      $('#apres').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  };
  const finir = () => {
    S.hist[h.id] = { ...S.hist[h.id], s: Math.max(bonnes, S.hist[h.id]?.s || 0) }; sauver();
    const i = Histoires.TOUTES.indexOf(h), apres = Histoires.TOUTES[i + 1], r = premierVerset(h), deja = S.notes.find(x => x.v[0] === r && x.t.startsWith(h.toi));
    poser(`<div class="pile-l"><h1>${esc(h.titre)}</h1>
      ${bulle({ pose: bonnes === n ? 'celebre' : 'joie', texte: `${motScore(bonnes, n)} Maintenant, une question rien que pour toi. ${h.toi}` }, ECOUTER)}
      <section class="pile"><label><span>${esc(insecable(h.toi))}</span><span class="aide">Écris ou dicte ce qui te vient. Personne ne corrige.</span><textarea id="h-toi">${esc(deja ? deja.t.slice(h.toi.length).trim() : '')}</textarea></label>
        <p class="doux petit">Ta réponse s’enregistre toute seule dans ton Journal, avec tes notes.</p></section>
      ${h.qui.length ? `<section class="pile"><h2>Tu as rencontré</h2><div class="rayon">${h.qui.map(cartePerso).join('')}</div></section>` : ''}
      <div class="pile">${apres ? `<a class="bouton principal large" href="#/histoire/${apres.id}">Histoire suivante : ${esc(apres.titre)}</a>` : ''}<button class="large" data-a="encore">Refaire les questions</button><a class="bouton large" href="#/histoires">Toutes les histoires</a></div></div>`, { actif: 'bible' });
    direBulle();
    let note = deja; const t = $('#h-toi');
    t.oninput = () => {
      const x = t.value.trim(); if (note) S.notes = S.notes.filter(y => y !== note);
      if (x) { note = note || { id: 'n' + Date.now(), v: [r], d: jour() }; note.t = `${h.toi}\n${x}`; S.notes.unshift(note); }
      sauver();
    };
    dicter(t);
    $('[data-a=encore]').onclick = () => { k = bonnes = 0; montrer(); };
  };
  montrer();
}

/* ---------- Vues ---------- */
/** Un champ qui filtre la page pendant qu'on écrit. groupes : ce qui se cache quand il est vide. */
const champFiltre = aide => `<input type="search" id="h-q" placeholder="${aide}" aria-label="${aide}" autocomplete="off" enterkeyhint="search">`;
function filtrer(ligne, tous, texte) {
  const q = $('#h-q'), z = $('#h-res'), reste = $('#h-tout'), ix = tous.map(x => ' ' + plat(texte(x)));
  q.oninput = () => {
    const ms = plat(q.value).split(' ').filter(Boolean), l = ms.length ? tous.filter((_, i) => ms.every(m => ix[i].includes(' ' + m))) : [];
    reste.hidden = !!ms.length; z.innerHTML = !ms.length ? '' : l.length ? ligne(l) : `<p>Rien ne correspond à « ${esc(q.value.trim())} ». <a href="#/chercher/${encodeURIComponent(q.value.trim())}">Chercher dans toute la Bible</a></p>`;
  };
}
Object.assign(VUES, {
  histoires(k) {
    const part = Histoires.PARTIES.find(p => p.k === k);
    if (part) return poser(`<div class="pile-l"><header><h1>${esc(part.titre)}</h1><p class="doux">${esc(part.ou)}, ${pluriel(part.l.length, 'histoire')}</p></header><ul class="liste">${part.l.map(ligneHistoire).join('')}</ul><a class="bouton large" href="#/histoires">Toutes les histoires</a></div>`, { actif: 'bible' });
    const tout = Histoires.TOUTES, lues = tout.filter(h => recitLu(h.id)).length, h = recitSuivant();
    const testament = (id, t, l) => `<section class="pile-l testament" id="${id}"><header><h2>${t}</h2><p class="doux petit">${pluriel(l.reduce((n, p) => n + p.l.length, 0), 'histoire')}</p></header>${l.map(p => `<section class="pile"><div class="rang entre"><div><h3>${esc(p.titre)}</h3><p class="doux petit">${esc(p.ou)}</p></div><a class="bouton nu petit" href="#/histoires/${p.k}" aria-label="Voir les ${p.l.length} histoires : ${esc(p.titre)}">Tout voir</a></div><div class="rayon">${p.l.map(carteHistoire).join('')}</div></section>`).join('')}</section>`;
    poser(`<div class="pile-l"><header class="pile"><h1>Les histoires de la Bible</h1><p class="doux">${lues ? `${lues} sur ${tout.length} ${lues > 1 ? 'lues ou écoutées' : 'lue ou écoutée'}` : `${tout.length} histoires, à écouter ou à lire à voix haute. À la fin, Rhema te pose des questions.`}</p>${lues ? `<div class="jauge" role="img" aria-label="${lues} histoires sur ${tout.length}"><i style="width:${lues / tout.length * 100}%"></i></div>` : ''}${champFiltre('Une histoire ou un personnage')}</header><div id="h-res"></div>
      <div id="h-tout" class="pile-l">
        <a class="bloc carte recit-ligne" href="#/histoire/${h.id}">${vignette(h)}<span class="grandir"><span class="doux petit">${lues ? 'Ta prochaine histoire' : 'Pour commencer'}</span><strong>${esc(h.titre)}</strong><span class="doux petit">${refRecit(h)}, ${dureeRecit(h)}</span></span></a>
        <a class="bouton large" href="#/personnages">Les ${Object.keys(Histoires.PERSOS).length} personnages</a>
        <section class="carte pile" id="b-hist"></section>
        <div class="rang deux"><button data-vers="h-ancien">Ancien Testament</button><button data-vers="h-nouveau">Nouveau Testament</button></div>
        ${testament('h-ancien', 'Ancien Testament', Histoires.PARTIES.filter(p => !Histoires.nouveau(p.l[0])))}${testament('h-nouveau', 'Nouveau Testament', Histoires.PARTIES.filter(p => Histoires.nouveau(p.l[0])))}</div></div>`, { actif: 'bible' });
    blocHist($('#b-hist')); vue.querySelectorAll('[data-vers]').forEach(b => b.onclick = () => $('#' + b.dataset.vers).scrollIntoView({ block: 'start' }));
    filtrer(l => `<ul class="liste">${l.map(ligneHistoire).join('')}</ul>`, tout, x => `${x.titre} ${x.mots.join(' ')} ${x.qui.map(k => Histoires.PERSOS[k][0]).join(' ')}`);
    if (versCreneau) { versCreneau = false; $('#b-hist').scrollIntoView({ block: 'center' }); }
  },

  async histoire(id, quoi) {
    const h = RECIT(id); if (!h) return aller('#/histoires');
    if (quoi === 'questions') return vueQuestions(h);
    const p0 = passage, textes = await Promise.all(h.p.map(async p => { const m = morceau(p), vs = await chapitre(m.l, m.c); return [p, m, vs.slice(m.a - 1, m.b || undefined)]; }));
    if (p0 !== passage) return;
    const tout = Histoires.TOUTES, i = tout.indexOf(h), part = Histoires.PARTIES.find(p => p.k === h.partie), x = S.hist[id] || {}, choisie = S.histSuite === id;
    feuillet = null;
    poser(`<div class="pile-l"><header class="pile">${tableau(id)}<p class="petit"><a href="#/histoires/${part.k}">${esc(part.titre)}</a></p><h1>${esc(h.titre)}</h1><p class="doux">${refRecit(h)}, environ ${dureeRecit(h)} à voix haute${x.d ? '. Déjà lue ou écoutée' : ''}</p></header>
      <div class="pile"><div class="rang deux voies"><button class="principal" data-a="ecouter">${icone('ecouter')}Écouter</button><button data-a="lire">${icone('reciter')}${recitEnCours(id) ? 'Reprendre la lecture' : 'Lire à voix haute'}</button></div>
        <a class="bouton large" href="#/histoire/${id}/questions">Répondre aux questions de Rhema${x.s === undefined ? '' : ` (${x.s} sur ${h.q.length})`}</a></div>
      ${bulle({ pose: 'lecture', texte: h.dit }, ECOUTER)}
      ${h.qui.length ? `<section class="pile"><h2>Les personnages</h2><div class="rayon">${h.qui.map(cartePerso).join('')}</div></section>` : ''}
      <section class="pile"><h2>Le texte de la Bible</h2><p class="doux petit">Louis Segond, 1910. Touche un verset pour l’ouvrir dans la Bible.</p><div class="texte" id="h-texte">${textes.map(([p, m, vs]) => `${h.p.length > 1 ? `<h3>${titrePassage([p])}</h3>` : ''}${vs.map((t, j) => htmlVerset(m.r, m.a - 1 + j, esc(t), classeDit(`${m.r}.${m.a + j}`))).join('')}`).join('')}</div></section>
      <div class="pile"><button class="large" data-a="garder" ${choisie ? 'disabled' : ''}>${choisie ? 'Gardée pour ton créneau' : 'Garder pour mon créneau'}</button>
        <div class="rang entre">${i ? `<a class="bouton" href="#/histoire/${tout[i - 1].id}" aria-label="Histoire précédente : ${esc(tout[i - 1].titre)}">‹ Précédente</a>` : '<span></span>'}${tout[i + 1] ? `<a class="bouton" href="#/histoire/${tout[i + 1].id}" aria-label="Histoire suivante : ${esc(tout[i + 1].titre)}">Suivante ›</a>` : ''}</div></div></div>`, { actif: 'bible' });
    $('[data-a=ecouter]').onclick = () => ecouterRecit(id);
    $('[data-a=lire]').onclick = () => lireRecit(id);
    $('[data-a=garder]').onclick = () => { S.histSuite = id; sauver(); prevoirRappels(); if (S.rdvs.some(r => r.hist)) { dire('Ce sera l’histoire de ton prochain créneau'); return VUES.histoire(id); } versCreneau = true; aller('#/histoires'); dire('Active ton créneau et choisis son heure'); };
    const ouvrir = e => { const v = e.target.closest('.verset'); if (!v || e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); e.stopPropagation(); aller(lienVerset(v.dataset.r)); };
    $('#h-texte').addEventListener('click', ouvrir); $('#h-texte').addEventListener('keydown', ouvrir);
    if (ecouterRecit.voulu === id) { ecouterRecit.voulu = null; direBulle(false); return ecouterRecit(id); }
    direBulle();
  },

  personnages() {
    const vus = new Set(), noms = Object.keys(Histoires.PERSOS), grille = l => `<div class="persos">${l.map(cartePerso).join('')}</div>`;
    const parts = Histoires.PARTIES.map(p => [p, [...new Set(p.l.flatMap(h => h.qui))].filter(k => !vus.has(k) && vus.add(k))]).filter(x => x[1].length);
    poser(`<div class="pile-l"><header class="pile"><h1>Les personnages</h1><p class="doux">Rangés selon leur première histoire. Personne ne connaît leur vrai visage : ces tableaux les imaginent.</p>${champFiltre('Un nom')}</header><div id="h-res"></div>
      <div id="h-tout" class="pile-l">${parts.map(([p, l]) => `<section class="pile"><h2>${esc(p.titre)}</h2>${grille(l)}</section>`).join('')}</div><a class="bouton large" href="#/histoires">Les histoires</a></div>`, { actif: 'bible' });
    filtrer(grille, noms, k => Histoires.PERSOS[k][0]);
  },
  personnage(k) {
    const x = Histoires.PERSOS[k]; if (!x) return aller('#/personnages');
    const l = Histoires.de(k), avec = [...new Set(l.flatMap(h => h.qui))].filter(y => y !== k).slice(0, 12), img = Histoires.IMAGES.p.includes(k);
    poser(`<div class="pile-l"><header class="fiche-perso">${portrait(k)}<h1>${esc(x[0])}</h1>${img ? `<p class="doux petit">Tableau de ${peintre('p-' + k)}</p>` : ''}</header>
      ${bulle({ pose: 'invite', texte: x[1] }, ECOUTER)}
      <section class="pile"><h2>${l.length > 1 ? `Ses ${l.length} histoires` : 'Son histoire'}</h2><ul class="liste">${l.map(ligneHistoire).join('')}</ul></section>
      ${avec.length ? `<section class="pile"><h2>Dans les mêmes histoires</h2><div class="rayon">${avec.map(cartePerso).join('')}</div></section>` : ''}
      <a class="bouton large" href="#/personnages">Tous les personnages</a></div>`, { actif: 'bible' });
    direBulle();
  },
});
