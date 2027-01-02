/* Rhema : étudier la Bible. Lecteur, versets choisis, notes, étiquettes, mots d'origine, références,
   versions, recherche, écoute, récitation et progression. S'appuie sur app.js. */
'use strict';

/* ---------- Affichage ---------- */
const THEMES = { auto: 'Comme le téléphone', clair: 'Clair', sepia: 'Papier', nuit: 'Nuit', noir: 'Noir' };
function appliquerTheme() {
  document.documentElement.dataset.theme = S.vue.theme;
  document.documentElement.style.setProperty('--taille', S.vue.taille / 16 + 'rem');
}
function blocAffichage(el, fini) {
  const v = S.vue;
  el.innerHTML = `<div class="themes" role="group" aria-label="Thème">${Object.entries(THEMES).map(([k, t]) => `<button data-t="${k}" aria-pressed="${v.theme === k}"><i class="apercu ${k}" aria-hidden="true">Aa</i>${t}</button>`).join('')}</div>
    <div class="rang entre"><strong>Taille du texte</strong><span class="pas"><button data-z="-1" aria-label="Plus petit" ${v.taille <= 15 ? 'disabled' : ''}>−</button><output>${v.taille}</output><button data-z="1" aria-label="Plus grand" ${v.taille >= 30 ? 'disabled' : ''}>+</button></span></div>
    <label class="bascule"><span><strong>Versets à la suite</strong><span class="aide">Comme dans un livre, sans retour à la ligne.</span></span><input type="checkbox" role="switch" id="continu" ${v.continu ? 'checked' : ''}></label>`;
  const maj = () => { sauver(); appliquerTheme(); blocAffichage(el, fini); fini && fini(); };
  el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { v.theme = b.dataset.t; maj(); });
  el.querySelectorAll('[data-z]').forEach(b => b.onclick = () => { v.taille += +b.dataset.z; maj(); });
  $('#continu', el).onchange = e => { v.continu = e.target.checked; maj(); };
}
function ouvrirFeuille(html) {
  feuille.innerHTML = `<div class="poignee" aria-hidden="true"></div>${html}<button class="large fermer" data-a="fermer">Fermer</button>`;
  $('[data-a=fermer]', feuille).onclick = () => feuille.close();
  if (!feuille.open) feuille.showModal();
  feuille.scrollTop = 0;
}
feuille.addEventListener('close', () => { if (voix.active && location.hash !== '#/lecture') { voix.pauser(); moi.bouton(); } });
feuille.addEventListener('click', e => { if (e.target === feuille) feuille.close(); });

/* ---------- Données d'étude ---------- */
const VERSIONS = { lsg: ['LSG', 'Louis Segond, 1910'], darby: ['DBY', 'J. N. Darby, 1885'], martin: ['MAR', 'David Martin, 1744'] };
const garde = new Map();
function charger(url) {
  if (!garde.has(url)) garde.set(url, json(url).catch(e => { garde.delete(url); throw e; }));
  return garde.get(url);
}
const chapVersion = async (ver, l, c) => ver === 'lsg' ? chapitre(l, c) : (await charger(`versions/${ver}/${l}.json`))[c - 1];
const mots = l => charger(`etude/mots-${l}.json`);
const lexique = () => charger('etude/lexique.json');
const langue = l => l < 40 ? 'H' : 'G';
const nomLangue = s => s[0] === 'H' ? 'hébreu' : 'grec';
const origine = (s, t) => `<bdi lang="${s[0] === 'H' ? 'he' : 'el'}" class="origine">${esc(t)}</bdi>`;
const MOT = /[\p{L}\p{N}_]+/gu;
// Entoure les mots du verset : f(indice, mot) renvoie du HTML, ou rien pour laisser le mot tel quel.
function parMots(t, f) {
  let i = 0, fin = 0, h = '';
  for (const m of t.matchAll(MOT)) { h += esc(t.slice(fin, m.index)) + (f(i++, m[0]) || esc(m[0])); fin = m.index + m[0].length; }
  return h + esc(t.slice(fin));
}
const lienVerset = r => { const [l, c, v] = r.split('.'); return `#/bible/${l}/${c}/${v}`; };
const triRef = (a, b) => { const x = a.split('.'), y = b.split('.'); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; };
function titreSel(rs) { // « Jean 3.16-18, 20 »
  const l = [...rs].sort(triRef), g = [];
  for (const r of l) { const v = +r.split('.')[2], d = g[g.length - 1]; if (d && d.b === v - 1) d.b = v; else g.push({ a: v, b: v }); }
  return titreVerset(l[0]).replace(/\.\d+$/, '.') + g.map(x => x.a === x.b ? x.a : `${x.a}-${x.b}`).join(', ');
}
const texteSel = async rs => (await Promise.all([...rs].sort(triRef).map(texteVerset))).join(' ');

/* ---------- Versets choisis : une barre d'outils, comme un surligneur qu'on garde en main ---------- */
// S.marques[verset] : la couleur du verset entier. S.traits['version|verset'][n° du mot] : celle d'un mot, qui passe devant (0 = sans couleur).
const COULEURS = ['jaune', 'vert', 'bleu', 'rose', 'rouge', 'violet', 'orange'];
const traitsDe = (r, ver) => S.traits[`${ver}|${r}`] || {};
const traitsPresents = r => Object.keys(VERSIONS).filter(v => S.traits[`${v}|${r}`]);
let feuillet = null; // le chapitre affiché : { r, ver, vs, mot } ; null pendant la lecture à voix haute, où les mots suivent la voix
/** Le texte d'un verset avec ses couleurs ; g(indice, mot) peut habiller un mot (mots d'origine). */
function colorer(r, t, ver, g) {
  const base = S.marques[r] || 0, traits = traitsDe(r, ver);
  let h = '', bout = '', c = base, k = 0, fin = 0;
  const fermer = () => { h += bout && c ? `<span class="surl m${c}">${bout}</span>` : bout; bout = ''; };
  for (const m of t.matchAll(MOT)) {
    const n = traits[k] ?? base, entre = esc(t.slice(fin, m.index)), mot = (g && g(k, m[0])) || esc(m[0]);
    if (n === c) bout += entre; else { fermer(); h += entre; c = n; }
    bout += crayon.actif ? `<span data-k="${k}">${mot}</span>` : mot;
    k++; fin = m.index + m[0].length;
  }
  if (c !== base) { fermer(); c = 0; }
  bout += esc(t.slice(fin)); fermer();
  return h;
}
const classeDit = r => S.marques[r] ? `dit surl m${S.marques[r]}` : 'dit';
const version = () => feuillet ? feuillet.ver : 'lsg';
function repeindre(r) {
  const p = enVue(r), i = r.split('.')[2] - 1;
  if (p && !feuillet) $('.dit', p).className = classeDit(r);
  else if (p) $('.dit', p).innerHTML = colorer(r, feuillet.vs[i] || '—', feuillet.ver, feuillet.mot && feuillet.mot(i));
}
function marquerVersets(rs, c) {
  for (const r of rs) { if (c) S.marques[r] = c; else delete S.marques[r]; delete S.traits[`${version()}|${r}`]; repeindre(r); }
}
/** @param mots liste de [verset, n° du mot] */
function marquerMots(mots, c) {
  const { ver, vs } = feuillet, par = new Map();
  for (const [r, k] of mots) par.set(r, [...(par.get(r) || []), k]);
  for (const [r, ks] of par) {
    const cle = `${ver}|${r}`, base = S.marques[r] || 0, tr = { ...S.traits[cle] }, n = (vs[r.split('.')[2] - 1].match(MOT) || []).length;
    for (const k of ks) if (c === base) delete tr[k]; else tr[k] = c;
    const tous = Array.from({ length: n }, (_, k) => tr[k] ?? base);
    if (tous.every(x => x === tous[0])) { delete S.traits[cle]; if (tous[0]) S.marques[r] = tous[0]; else delete S.marques[r]; } // tout le verset est de la même couleur
    else S.traits[cle] = tr;
    repeindre(r);
  }
}
const palette = (choix, dit) => `<div class="couleurs" role="group" aria-label="Surligner">${COULEURS.map((n, i) => `<button class="m${i + 1}" aria-label="${dit} ${n}" aria-pressed="${choix === i + 1}" data-m="${i + 1}"></button>`).join('')}<button class="gomme" aria-label="Effacer la couleur" aria-pressed="${choix === 0}" data-m="0"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8.500 19-4-4a1.500 1.500 0 0 1 0-2.100l8.400-8.400a1.500 1.500 0 0 1 2.100 0l4.500 4.500a1.500 1.500 0 0 1 0 2.100L11.500 19zM8.700 8.700l6.600 6.600M8.500 19H20"/></svg></button></div>`;

/** Le crayon : toucher un mot, ou glisser le doigt sur plusieurs. Le doigt qui monte ou descend fait toujours défiler la page. */
const crayon = {
  actif: false, c: 1, trait: null, avant: [],
  prendre() {
    deselectionner(); this.actif = true; this.avant = []; vue.classList.add('crayon');
    feuillet.vs.forEach((_, i) => repeindre(`${feuillet.r}.${i + 1}`)); this.montrer();
  },
  poser() {
    if (!this.actif) return;
    this.lacher(); this.actif = false; vue.classList.remove('crayon'); outils.hidden = true;
    if (vue.querySelector('.dit [data-k]')) feuillet.vs.forEach((_, i) => repeindre(`${feuillet.r}.${i + 1}`));
  },
  montrer() {
    outils.hidden = false;
    outils.innerHTML = `<div><p class="petit">${this.c ? 'Touche un mot, ou glisse le doigt sur plusieurs mots.' : 'Touche ou glisse sur ce que tu veux effacer.'}</p>${palette(this.c, 'Crayon')}
      <div class="rang"><button class="grandir" data-o="annuler" ${this.avant.length ? '' : 'disabled'}>Annuler le trait</button><button class="grandir principal" data-o="fini">Terminé</button></div></div>`;
    outils.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { this.c = +b.dataset.m; this.montrer(); });
    $('[data-o=fini]', outils).onclick = () => this.poser();
    $('[data-o=annuler]', outils).onclick = () => {
      const x = this.avant.pop(); if (!x) return;
      for (const [r, m, t] of x) { if (m) S.marques[r] = m; else delete S.marques[r]; if (t) S.traits[`${feuillet.ver}|${r}`] = t; else delete S.traits[`${feuillet.ver}|${r}`]; repeindre(r); }
      sauver(); this.montrer();
    };
  },
  debut(e) {
    const m = e.isPrimary && e.button === 0 && e.target.closest('.dit [data-k]'); if (!m) return;
    const tous = [...vue.querySelectorAll('.dit [data-k]')], i = tous.indexOf(m);
    this.trait = { tous, i, j: i, id: e.pointerId };
  },
  suivre(e) {
    const t = this.trait; if (!t || e.pointerId !== t.id) return;
    const m = document.elementFromPoint(e.clientX, e.clientY)?.closest('.dit [data-k]'), j = m ? t.tous.indexOf(m) : -1;
    if (j < 0 || j === t.j) return;
    t.j = j; t.glisse = true;
    const [a, b] = [Math.min(t.i, j), Math.max(t.i, j)];
    t.tous.forEach((x, k) => { const dedans = k >= a && k <= b; if (dedans !== x.classList.contains('trace')) x.className = dedans ? `trace m${this.c}` : ''; });
  },
  finir(e) {
    const t = this.trait; if (!t || e.pointerId !== t.id) return;
    this.trait = null;
    const lire = x => [x.closest('.verset').dataset.r, +x.dataset.k], mots = t.tous.slice(Math.min(t.i, t.j), Math.max(t.i, t.j) + 1).map(lire), [r0, k0] = mots[0];
    const deja = !t.glisse && (traitsDe(r0, feuillet.ver)[k0] ?? (S.marques[r0] || 0)) === this.c; // retoucher un mot retire sa couleur
    const ici = [...new Set(mots.map(x => x[0]))].map(r => [r, S.marques[r], S.traits[`${feuillet.ver}|${r}`]]);
    marquerMots(mots, deja ? 0 : this.c);
    this.avant.push(ici); sauver(); this.montrer();
  },
  lacher() { if (this.trait) this.trait.tous.forEach(x => { x.className = ''; }); this.trait = null; }, // le doigt faisait défiler la page
};
vue.addEventListener('pointerdown', e => crayon.actif && crayon.debut(e));
vue.addEventListener('pointermove', e => crayon.suivre(e));
addEventListener('pointerup', e => crayon.finir(e));
addEventListener('pointercancel', () => crayon.lacher());

const choisis = new Set();
const enVue = r => vue.querySelector(`.verset[data-r="${r}"]`);
function deselectionner() { crayon.poser(); for (const r of choisis) enVue(r)?.classList.remove('choisi'); choisis.clear(); outils.hidden = true; }
function choisir(p) {
  const r = p.dataset.r;
  if (choisis.has(r)) choisis.delete(r); else choisis.add(r);
  p.classList.toggle('choisi', choisis.has(r));
  if (choisis.size) montrerOutils(); else outils.hidden = true;
}
function montrerOutils() {
  const rs = [...choisis].sort(triRef), tous = rs.every(r => S.retenus.some(x => x.r === r));
  const commune = rs.every(r => S.marques[r] === S.marques[rs[0]] && !S.traits[`${version()}|${r}`]) ? S.marques[rs[0]] || -1 : -1, verrou = S.encours?.verrou;
  outils.hidden = false;
  outils.innerHTML = `<div><div class="rang entre"><strong>${titreSel(rs)}</strong><button class="nu" data-o="fermer" aria-label="Annuler le choix">✕</button></div>
    ${palette(commune, 'Surligner en')}
    ${feuillet && !verrou && rs.every(r => r.startsWith(feuillet.r + '.')) ? `<div class="rang deux"><button data-o="ecouter">${rs.length > 1 ? 'Écouter' : 'Écouter d’ici'}</button><button data-o="boucle">Répéter en boucle</button></div><button class="large" data-o="moi">Lire à voix haute ${rs.length > 1 ? `à partir du verset ${rs[0].split('.')[2]}` : 'd’ici'}</button>` : ''}
    <div class="rang">${feuillet ? '<button class="grandir" data-o="mots">Choisir les mots</button>' : ''}<button class="grandir ${tous ? '' : 'principal'}" data-o="retenir">${tous ? '★ Retenu' : 'Retenir'}</button></div>
    ${verrou ? '' : `<div class="actions">${[['note', 'Note'], ['tags', 'Étiquettes'], ['etudier', 'Étudier'], ['copier', 'Copier'], ['image', 'Image'], ['partager', 'Partager']].map(([k, t]) => `<button data-o="${k}">${t}</button>`).join('')}</div>`}</div>`;
  outils.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { const k = +b.dataset.m; marquerVersets(rs, commune === k ? 0 : k); sauver(); deselectionner(); });
  outils.querySelectorAll('[data-o]').forEach(b => b.onclick = () => ACTIONS[b.dataset.o](rs, tous));
}
const rafraichirSignes = rs => rs.forEach(r => { const s = enVue(r)?.querySelector('.signes'); if (s) s.innerHTML = signes(r); });
const ACTIONS = {
  fermer: deselectionner,
  mots: () => crayon.prendre(),
  ecouter(rs, _, boucle = '') { const [l, c] = rs[0].split('.').map(Number), p = rs.map(r => r.split('.')[2] - 1); deselectionner(); parole.lancer(l, c, p[0], boucle || p.length > 1 ? { boucle, partie: p } : {}); },
  moi(rs) { deselectionner(); moi.lancer(rs[0].split('.')[2] - 1); },
  boucle(rs) { ACTIONS.ecouter(rs, null, 'partie'); },
  retenir(rs, tous) {
    S.retenus = S.retenus.filter(x => !(tous && rs.includes(x.r)));
    if (!tous) for (const r of rs) if (!S.retenus.some(x => x.r === r)) S.retenus.push({ r, d: jour(), b: 0, p: jour() });
    sauver(); rafraichirSignes(rs); deselectionner();
    if (tous) return dire('Retiré de tes versets');
    const n = retenusDuJour().length; dire(n >= VERSETS_JOUR ? `${pluriel(n, 'verset')} retenus aujourd’hui` : `Retenu, encore ${VERSETS_JOUR - n} aujourd’hui`);
  },
  note(rs) { ecrireNote(S.notes.find(x => x.v.some(r => rs.includes(r))) || { id: 'n' + Date.now(), v: rs, t: '', d: jour() }); },
  tags: choisirTags,
  etudier(rs) { etudier(rs[0]); },
  async copier(rs) { const t = `${await texteSel(rs)}\n${titreSel(rs)}`; await copier(t); dire('Copié'); deselectionner(); },
  async image(rs) { const t = await texteSel(rs), o = titreSel(rs); if (t.length > 600) return dire('Choisis moins de versets pour une image'); deselectionner(); imageVerset(t, o); },
  async partager(rs) { const t = `${await texteSel(rs)}\n${titreSel(rs)}`; deselectionner(); partager(t); },
};
async function copier(t) {
  try { await navigator.clipboard.writeText(t); } catch (_) { // certains WebView refusent le presse-papiers moderne
    const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); document.execCommand('copy'); a.remove();
  }
}
vue.addEventListener('click', e => {
  if (crayon.actif) return;
  const s = e.target.closest('[data-s]');
  if (s && !choisis.size) return ouvrirMot(s.dataset.s);
  const p = e.target.closest('.verset'); if (p) choisir(p);
});
vue.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.verset') && !crayon.actif) { e.preventDefault(); choisir(e.target); } });

/* ---------- Notes et étiquettes ---------- */
function ecrireNote(n) {
  const neuve = !S.notes.includes(n);
  ouvrirFeuille(`<div class="pile"><h2>${titreSel(n.v)}</h2><p class="bible" id="n-t"></p><label><span>Ma note</span><textarea id="n" rows="6">${esc(n.t)}</textarea></label>
    <p class="doux petit">Elle s’enregistre toute seule.</p>${neuve ? '' : '<button class="large" data-a="oter">Supprimer la note</button>'}</div>`);
  texteSel(n.v).then(t => { $('#n-t', feuille).textContent = t; });
  dicter($('#n'));
  $('#n').oninput = e => {
    n.t = e.target.value;
    S.notes = S.notes.filter(x => x !== n); if (n.t.trim()) S.notes.unshift(n);
    sauver(); rafraichirSignes(n.v);
  };
  const o = $('[data-a=oter]', feuille); if (o) o.onclick = () => { S.notes = S.notes.filter(x => x !== n); sauver(); rafraichirSignes(n.v); feuille.close(); if (location.hash.startsWith('#/journal')) afficher(); };
  deselectionner(); if (neuve) $('#n').focus();
}
const toutesTags = () => [...new Set(Object.values(S.tags).flat())].sort((a, b) => a.localeCompare(b, 'fr'));
function choisirTags(rs) {
  const dessiner = () => {
    const mis = t => rs.every(r => (S.tags[r] || []).includes(t));
    const proposes = [...new Set([...toutesTags(), 'Promesse', 'Prière', 'Foi', 'Saint-Esprit'])];
    ouvrirFeuille(`<div class="pile"><h2>Étiquettes, ${titreSel(rs)}</h2><div class="puces">${proposes.map(t => `<button aria-pressed="${mis(t)}">${esc(t)}</button>`).join('')}</div>
      <form class="rang"><input type="text" id="t" class="grandir" maxlength="40" placeholder="Nouvelle étiquette" aria-label="Nouvelle étiquette"><button>Ajouter</button></form></div>`);
    const basculer = (t, oui) => {
      for (const r of rs) { const l = (S.tags[r] || []).filter(x => x !== t); if (oui) l.push(t); if (l.length) S.tags[r] = l; else delete S.tags[r]; }
      sauver(); dessiner();
    };
    feuille.querySelectorAll('.puces button').forEach((b, i) => b.onclick = () => basculer(proposes[i], !mis(proposes[i])));
    $('form', feuille).onsubmit = e => { e.preventDefault(); const t = $('#t').value.trim(); if (t) basculer(t, true); };
  };
  deselectionner(); dessiner();
}

async function vueNotes(quoi = S.vue.notes || 'lectures') {
  const p0 = passage;
  S.vue.notes = quoi;
  const onglets = { lectures: 'Lectures', notes: 'Notes', tags: 'Étiquettes', marques: 'Surlignés' };
  const ligne = async (r, plus = '') => `<li><a class="ligne" href="${lienVerset(r)}"><strong>${titreVerset(r)}</strong><br><span class="bible">${esc(await texteVerset(r))}</span></a>${plus}</li>`;
  let h = '';
  if (quoi === 'lectures') h = S.journal.length ? `<ul class="liste">${S.journal.map(e => `<li><a class="ligne" href="#/journal/${e.id}">
      <span class="doux petit">${dateLongue(e.d)}</span><br><strong>${esc(resume(e.ch))}</strong><br><span class="doux">${esc((e.rhema || e.compris).slice(0, 140)) || 'Rien d’écrit pour l’instant'}</span></a></li>`).join('')}</ul>`
    : bulleVide('lectures');
  if (quoi === 'notes') h = S.notes.length ? `<ul class="liste">${S.notes.map((n, i) => `<li><button class="ligne" data-n="${i}"><strong>${titreSel(n.v)}</strong><br>${esc(n.t.slice(0, 240))}<br><span class="doux petit">${dateLongue(n.d)}</span></button></li>`).join('')}</ul>`
    : bulleVide('notes');
  if (quoi === 'tags') {
    const ts = toutesTags();
    h = ts.length ? (await Promise.all(ts.map(async t => { const rs = Object.keys(S.tags).filter(r => S.tags[r].includes(t)).sort(triRef); return `<details><summary><strong>${esc(t)}</strong> <span class="doux">${pluriel(rs.length, 'verset')}</span></summary><ul class="liste">${(await Promise.all(rs.map(r => ligne(r)))).join('')}</ul></details>`; }))).join('')
      : bulleVide('tags');
  }
  if (quoi === 'marques') { 
    const rs = [...new Set([...Object.keys(S.marques), ...Object.keys(S.traits).map(k => k.split('|')[1])])].sort(triRef);
    // Des mots choisis dans une autre version se montrent dans cette version.
    const surligne = async r => { const ver = traitsPresents(r)[0] || 'lsg', [l, c, v] = r.split('.').map(Number); return `<li><a class="ligne" href="${lienVerset(r)}"><strong>${titreVerset(r)}</strong>${ver === 'lsg' ? '' : ` <span class="doux petit">${VERSIONS[ver][0]}</span>`}<br><span class="bible">${colorer(r, (await chapVersion(ver, l, c))[v - 1] || '—', ver)}</span></a></li>`; };
    h = rs.length ? `<ul class="liste">${(await Promise.all(rs.map(surligne))).join('')}</ul>` : bulleVide('marques');
  }
  if (p0 !== passage) return;
  poser(`<div class="pile"><h1>Journal</h1><div class="onglets" role="group" aria-label="Afficher">${Object.entries(onglets).map(([k, t]) => `<button data-q="${k}" aria-pressed="${k === quoi}">${t}</button>`).join('')}</div>${h}</div>`, { actif: 'journal' });
  direBulle();
  vue.querySelectorAll('[data-q]').forEach(b => b.onclick = () => vueNotes(b.dataset.q));
  vue.querySelectorAll('[data-n]').forEach(b => b.onclick = () => ecrireNote(S.notes[b.dataset.n]));
}

/* ---------- Étudier un verset ---------- */
async function etudier(r, onglet = 'liens') {
  const [l, c, v] = r.split('.').map(Number), t = await texteVerset(r), noms = { liens: 'Références', mots: 'Mots d’origine', versions: 'Comparer' };
  deselectionner();
  ouvrirFeuille(`<div class="pile"><h2>${titreVerset(r)}</h2><p class="bible">${esc(t)}</p>
    <div class="onglets" role="group" aria-label="Étudier">${Object.entries(noms).map(([k, n]) => `<button data-q="${k}" aria-pressed="${k === onglet}">${n}</button>`).join('')}</div><div id="etude"><p class="doux">Chargement…</p></div></div>`);
  feuille.querySelectorAll('[data-q]').forEach(b => b.onclick = () => etudier(r, b.dataset.q));
  const el = $('#etude', feuille); let h;
  try {
    if (onglet === 'liens') {
      const ls = (await charger(`etude/liens-${l}.json`))[`${c}.${v}`] || [];
      const items = await Promise.all(ls.map(async x => {
        const [a, fin] = x.split('-'), [L, C, V] = a.split('.').map(Number), vs = (await chapitre(L, C)).slice(V - 1, fin ? Math.min(+fin, V + 3) : V);
        return `<li><a class="ligne" href="${lienVerset(a)}"><strong>${titreVerset(a)}${fin ? '-' + fin : ''}</strong><br><span class="bible">${esc(vs.join(' '))}${fin && +fin > V + 3 ? ' …' : ''}</span></a></li>`;
      }));
      h = items.length ? `<ul class="liste">${items.join('')}</ul>` : '<p class="doux">Pas de référence pour ce verset.</p>';
    } else if (onglet === 'mots') {
      const [ms, lex] = await Promise.all([mots(l).then(m => m[c - 1][v - 1]), lexique()]), fr = t.match(MOT);
      h = `<p class="doux petit">Dans l’ordre du texte ${l < 40 ? 'hébreu' : 'grec'}. Touche un mot pour voir son sens et tous ses versets.</p><div class="interligne">${ms.map(([n, i]) => { const s = langue(l) + n, [o, tr] = lex[s]; return `<button data-s="${s}">${origine(s, o)}<span class="petit doux">${esc(tr.split(',')[0])}</span><strong>${i === undefined ? '·' : esc(fr[i])}</strong></button>`; }).join('')}</div>`;
    } else {
      h = (await Promise.all(Object.keys(VERSIONS).map(async k => `<li><strong>${VERSIONS[k][1]}</strong><br><span class="bible">${esc((await chapVersion(k, l, c))[v - 1] || 'Verset absent ou numéroté autrement.')}</span></li>`))).join('');
      h = `<ul class="liste">${h}</ul>`;
    }
  } catch (e) { console.error(e); h = '<p>Ces données n’ont pas pu se charger. Vérifie ta connexion, puis réessaie.</p>'; }
  if (!el.isConnected) return;
  el.innerHTML = h;
  el.querySelectorAll('[data-s]').forEach(b => b.onclick = () => ouvrirMot(b.dataset.s));
}
const entete = (s, [o, tr, en, n, fr]) => `<p class="grand">${origine(s, o)}</p><p><strong>${esc(tr.split(',')[0])}</strong> <span class="doux">${nomLangue(s)}, Strong ${s}</span></p>
  <dl><dt>Traduit dans la Segond par</dt><dd>${fr.length ? fr.map(([m, k]) => `${esc(m)} <span class="doux">(${k})</span>`).join(', ') : 'Rarement par un mot précis'}</dd><dt>Sens (glose anglaise)</dt><dd lang="en">${esc(en) || '—'}</dd><dt>Présent</dt><dd>${n.toLocaleString('fr-FR')} fois</dd></dl>`;
async function ouvrirMot(s) {
  let e; try { e = (await lexique())[s]; } catch (_) { return dire('Mot indisponible hors connexion'); }
  ouvrirFeuille(`<div class="pile">${entete(s, e)}<a class="bouton principal large" href="#/mot/${s}">Voir tous les versets</a></div>`);
}

/* ---------- Image d'un verset ---------- */
const FONDS = [['#0b0b0d', '#3a2a10', '#ffdc8a'], ['#f4ead7', '#e6d2ac', '#3a2a14'], ['#5b2333', '#b8653f', '#fff3e4'], ['#f6f4ef', '#e6d3a8', '#17150f']];
async function imageVerset(t, o) {
  await document.fonts.load('500 60px Literata');
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const x = c.getContext('2d');
  let f = 0;
  const peindre = () => {
    const [a, b, e] = FONDS[f], g = x.createLinearGradient(0, 0, 500, 1350); g.addColorStop(0, a); g.addColorStop(1, b);
    x.fillStyle = g; x.fillRect(0, 0, 1080, 1350); x.fillStyle = e; x.textBaseline = 'alphabetic';
    let lignes, z = 84;
    for (; z > 28; z -= 4) {
      x.font = `500 ${z}px Literata, serif`; lignes = ['']; 
      for (const m of t.split(' ')) { const l = lignes[lignes.length - 1], essai = l ? l + ' ' + m : m; if (x.measureText(essai).width > 860) lignes.push(m); else lignes[lignes.length - 1] = essai; }
      if (lignes.length * z * 1.4 < 960) break;
    }
    const y = 640 - lignes.length * z * .7 + z;
    lignes.forEach((l, i) => x.fillText(l, 110, y + i * z * 1.4));
    x.font = '600 40px "Instrument Sans", sans-serif'; x.fillText(o, 110, y + lignes.length * z * 1.4 + 30);
  };
  peindre();
  ouvrirFeuille(`<div class="pile"><div id="img"></div><div class="couleurs" role="group" aria-label="Fond">${FONDS.map(([a, b], i) => `<button data-f="${i}" aria-label="Fond ${i + 1}" aria-pressed="${!i}" style="background:linear-gradient(160deg,${a},${b})"></button>`).join('')}</div><button class="principal large" data-a="img">${N || navigator.canShare ? 'Partager l’image' : 'Télécharger l’image'}</button></div>`);
  c.className = 'image'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', `${t} ${o}`); $('#img').append(c);
  feuille.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { f = +b.dataset.f; feuille.querySelectorAll('[data-f]').forEach(y => y.setAttribute('aria-pressed', y === b)); peindre(); });
  $('[data-a=img]').onclick = () => {
    if (N) return N.partagerImage(c.toDataURL('image/png').split(',')[1]);
    c.toBlob(b => {
      const fi = new File([b], 'verset.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [fi] })) return navigator.share({ files: [fi] }).catch(() => {});
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'verset.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
  };
}

/* ---------- Écouter un chapitre ---------- */
const MINUTEURS = [15, 30, 45, 60, 90, 120], duree = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}`;
const parole = {
  suite: null, i: 0, joue: false, // i : le verset en cours, à partir de 0
  voulu: null, // ce qu'il faut lire à l'ouverture du chapitre : { r, partie, a, avant }
  reste: 0, depuis: 0, horloge: null, // le minuteur : temps d'écoute restant, en ms ; il ne compte que pendant qu'elle lit
  /** boucle : '' | 'verset' | 'chapitre' | 'partie'. partie : les seuls versets à lire, à partir de 0. a : le dernier chapitre à lire (« 1.9 »). avant : ce que Rhema dit d'abord.
      recit : une histoire { id, parts: [{ l, c, partie }], k: la partie en cours }, sur sa propre page (recits.js). */
  async lancer(l, c, de = 0, { boucle = '', partie, a, avant, recit } = {}) {
    if (recit) partie = recit.parts[recit.k].partie;
    moi.arreter(); guide.finir(); if (!N) Plume.taire(); this.compter(); this.i = de;
    const s = this.suite = { l, c, boucle, partie, a, recit, liste: this.numeros(l, c, de, boucle, partie, LIVRES[l - 1][1][c - 1]) }; this.joue = true; this.compter(); this.montrer();
    if (!partie && !S.vue.ecoute) { S.vue.ecoute = true; sauver(); }
    const tous = await chapVersion(recit ? 'lsg' : S.vue.version, l, c); if (this.suite !== s || !this.joue) return;
    s.liste = this.numeros(l, c, de, boucle, partie, tous.length);
    const brut = s.liste.map(i => tous[i] || ''); if (avant) brut[0] = `${avant} ${brut[0]}`;
    const vs = brut.map(guide.diction(true));
    if (N) return N.lire(JSON.stringify(vs), S.vue.vitesse, JSON.stringify(brut.map(Diction.dire)));
    if (!window.speechSynthesis) return this.recu('erreur', 'Ce navigateur ne sait pas lire à voix haute.');
    speechSynthesis.cancel(); const n = this.n = {};
    vs.forEach((t, i) => {
      const u = new SpeechSynthesisUtterance(t); u.lang = 'fr-FR'; u.rate = S.vue.vitesse; suivreMots(u);
      u.onstart = () => this.n === n && this.recu('verset', i); u.onend = () => this.n === n && this.recu('fini', i);
      speechSynthesis.speak(u);
    });
  },
  numeros: (l, c, de, boucle, partie, nb) => boucle === 'verset' ? [de] : partie ? partie.filter(i => i >= de) : Array.from({ length: nb - de }, (_, i) => de + i),
  taire() { this.n = null; if (N) N.seTaire(); else if (window.speechSynthesis) speechSynthesis.cancel(); },
  arreter() { if (!this.suite) return; this.taire(); this.suite = null; this.joue = false; this.minuter(0); this.montrer(); this.annoncer(''); vue.querySelector('.parle')?.classList.remove('parle'); },
  async recu(e, t) {
    const s = this.suite; if (!s) return guide.recu(e, t);
    if (e === 'erreur') { this.arreter(); return dire(t); }
    const i = s.liste[+t]; if (i === undefined) return;
    if (e === 'verset') { this.i = i; s.vu = true; this.viser(); this.etat(); }
    if (e !== 'fini' || !this.joue || N && !s.vu) return; // un « fini » en retard, de la lecture d'avant
    if (this.fini()) return this.sonner();
    if (+t + 1 < s.liste.length) return;
    if (s.boucle) return void setTimeout(() => { if (this.suite === s && this.joue) this.lancer(s.l, s.c, s.boucle === 'verset' ? i : s.boucle === 'partie' ? s.partie[0] : 0, s); }, 500);
    if (s.recit) return this.partie(1);
    if (s.partie) return this.arreter();
    // Avec un minuteur, elle continue d'un livre à l'autre jusqu'à l'heure choisie.
    if (!this.minute() && (s.a === `${s.l}.${s.c}` || s.c >= nbChap(s.l)) || s.l === 66 && s.c >= nbChap(66)) return this.arreter();
    this.tourner(1, 0);
  },
  viser() { const s = this.suite; vue.querySelector('.parle')?.classList.remove('parle'); const p = enVue(`${s.l}.${s.c}.${this.i + 1}`); if (p) { p.classList.add('parle'); p.scrollIntoView({ block: 'center', behavior: 'smooth' }); } },
  /** Le chapitre d'avant (-1) ou d'après (1), à partir de ce verset ; -1 : le dernier. */
  async tourner(sens, de) {
    const s = this.suite; let l = s.l, c = s.c + sens;
    if (c < 1) { if (--l < 1) return this.lancer(1, 1, 0, s); c = nbChap(l); } else if (c > nbChap(l)) { if (++l > 66) return; c = 1; }
    this.compter(); this.taire(); this.suite = null; const p0 = passage; await VUES.bible(l, c); if (p0 !== passage) return;
    history.replaceState(null, '', `#/bible/${l}/${c}`); const boucle = s.boucle === 'partie' ? '' : s.boucle;
    this.lancer(l, c, de < 0 ? LIVRES[l - 1][1][c - 1] - 1 : de, { boucle, a: s.a });
  },
  /** La partie d'après (1) ou d'avant (-1), dans une histoire. */
  partie(sens) {
    const { recit } = this.suite, k = recit.k + sens, p = recit.parts[k]; if (k < 0) return this.lancer(this.suite.l, this.suite.c, this.suite.partie[0], this.suite);
    if (!p) { this.arreter(); return finEcoute(recit.id); }
    this.lancer(p.l, p.c, p.partie[sens < 0 ? p.partie.length - 1 : 0], { recit: { ...recit, k } });
  },
  /** Un verset en arrière (-1) ou en avant (1). Dans une partie répétée, on y reste. */
  sauter(sens) {
    const s = this.suite, k = s.boucle === 'partie' ? s.partie.indexOf(this.i) + sens : 0;
    if (s.boucle === 'partie') return this.lancer(s.l, s.c, s.partie[(k + s.partie.length) % s.partie.length], s);
    if (s.recit) { const i = s.partie[s.partie.indexOf(this.i) + sens]; return i === undefined ? this.partie(sens) : this.lancer(s.l, s.c, i, s); }
    const i = this.i + sens, o = { boucle: s.boucle, a: s.a };
    if (i < 0) return s.l === 1 && s.c === 1 ? this.lancer(1, 1, 0, o) : this.tourner(-1, -1);
    if (i >= LIVRES[s.l - 1][1][s.c - 1]) return s.l === 66 && s.c === nbChap(66) ? undefined : this.tourner(1, 0);
    this.lancer(s.l, s.c, i, o);
  },
  repeter(boucle, partie) { const s = this.suite; this.lancer(s.l, s.c, partie && !partie.includes(this.i) ? partie[0] : this.i, { boucle, partie, a: s.a }); },
  // Le minuteur.
  minute() { return this.reste !== 0; },
  compter() { const t = Date.now(); if (this.reste && this.depuis) this.reste = this.reste - (t - this.depuis) || -1; this.depuis = this.joue && this.suite ? t : 0; },
  fini() { if (this.reste) this.compter(); return this.reste < 0; },
  minuter(ms) {
    clearInterval(this.horloge); this.reste = ms; this.depuis = this.joue && this.suite ? Date.now() : 0; if (!ms) return;
    this.horloge = setInterval(() => { this.compter(); this.etat(); if (this.reste < -45000) this.sonner(); }, 1000); // l'heure venue, elle finit d'abord son verset
  },
  sonner() { this.arreter(); dire('Le minuteur est terminé. L’écoute s’arrête.'); },
  // La barre d'écoute.
  etat() {
    const s = this.suite, el = $('#lecteur [data-e=ou]'); if (!s || !el) return;
    const m = Math.ceil(this.reste / 60000), mots = [{ verset: 'Répète ce verset', chapitre: 'Répète ce chapitre', partie: s.partie && `Répète ${titrePartie(s.partie)}` }[s.boucle], this.minute() && (m > 0 ? `encore ${duree(m)}` : 'bientôt fini')].filter(Boolean).join(', ');
    const titre = titreVerset(`${s.l}.${s.c}.${this.i + 1}`), sous = s.recit ? titreRecit(s.recit.id) + (mots ? ', ' + mots : '') : mots ? mots[0].toUpperCase() + mots.slice(1) : VERSIONS[S.vue.version][1].split(',')[0];
    el.innerHTML = `<strong>${titre}</strong><span class="doux">${sous}</span>`; this.annoncer(JSON.stringify({ titre, sous, joue: this.joue }));
  },
  vu: '', eveil: null,
  /** Android garde l'écoute en vie, écran éteint, et montre ses commandes sur l'écran verrouillé (Lecteur.java). Un site ne le peut pas : l'écran reste allumé. */
  annoncer(etat) {
    if (etat === this.vu) return; this.vu = etat; Colombe.voix(etat && this.joue ? 'bible' : '');
    if (N) return N.lecteur && N.lecteur(etat);
    if (!navigator.wakeLock) return;
    if (this.joue && !this.eveil) { const e = this.eveil = {}; navigator.wakeLock.request('screen').then(v => { if (this.eveil === e) { this.eveil = v; v.onrelease = () => { if (this.eveil === v) this.eveil = null; }; } else v.release(); }).catch(() => { if (this.eveil === e) this.eveil = null; }); }
    else if (!this.joue && this.eveil) { const v = this.eveil; this.eveil = null; if (v.release) v.release(); }
  },
  /** Un bouton de l'écran verrouillé, les écouteurs, ou un appel. */
  commander(ordre) {
    const s = this.suite; if (!s) { this.vu = null; return this.annoncer(''); }
    if (ordre === 'fin') this.arreter(); else if (ordre === 'suivant') this.sauter(1); else if (ordre === 'precedent') this.sauter(-1);
    else if (this.joue === (ordre === 'pause')) $('#lecteur [data-e=joue]').onclick();
  },
  montrer() {
    const el = $('#lecteur'), s = this.suite; el.hidden = !s; document.body.classList.toggle('ecoute-ouverte', !!s); if (!s) return;
    const b = (k, i, t, nom, actif) => `<button class="nu" data-e="${k}" aria-label="${nom}" ${actif === undefined ? '' : `aria-pressed="${actif}"`}>${icone(i)}<span aria-hidden="true">${t}</span></button>`;
    el.innerHTML = `<div class="rang">${Colombe.image('lecture', 52, '')}<span class="grandir petit" data-e="ou"></span><button data-e="vite" aria-label="Vitesse">${String(S.vue.vitesse).replace('.', ',')} ×</button><button class="nu" data-e="fin" aria-label="Arrêter l’écoute">✕</button></div>
      <div class="touches ${s.recit ? 'recit' : ''}">${s.recit ? '' : b('boucle', 'boucle', 'Répéter', 'Répéter en boucle', !!s.boucle) + b('chap-', 'debut', 'Chapitre', 'Chapitre précédent')}${b('vers-', 'arriere', 'Verset', 'Verset précédent')}<button data-e="joue" class="principal rond" aria-label="${this.joue ? 'Pause' : 'Reprendre l’écoute'}">${icone(this.joue ? 'pause' : 'jouer')}</button>${b('vers+', 'avant', 'Verset', 'Verset suivant')}${s.recit ? '' : b('chap+', 'bout', 'Chapitre', 'Chapitre suivant')}${b('minuteur', 'minuteur', 'Minuteur', 'Minuteur', this.minute())}</div>`;
    this.etat();
    const quand = (k, f) => { const x = $(`[data-e="${k}"]`, el); if (x) x.onclick = f; };
    quand('joue', () => { const s = this.suite; if (this.joue) { this.compter(); this.joue = false; this.depuis = 0; this.taire(); this.montrer(); } else this.lancer(s.l, s.c, this.i, s); });
    quand('vite', () => { const v = [.75, 1, 1.25, 1.5], s = this.suite; S.vue.vitesse = v[(v.indexOf(S.vue.vitesse) + 1) % v.length]; sauver(); if (this.joue) { this.taire(); this.lancer(s.l, s.c, this.i, s); } else this.montrer(); });
    quand('fin', () => this.arreter()); quand('boucle', () => this.choisirBoucle()); quand('minuteur', () => this.choisirMinuteur());
    quand('vers-', () => this.sauter(-1)); quand('vers+', () => this.sauter(1));
    quand('chap-', () => this.i > 0 && !this.suite.partie ? this.lancer(this.suite.l, this.suite.c, 0, this.suite) : this.tourner(-1, 0)); // d'abord au début du chapitre, puis au chapitre d'avant
    quand('chap+', () => { if (this.suite.l !== 66 || this.suite.c !== nbChap(66)) this.tourner(1, 0); });
  },
  choisirBoucle() {
    const s = this.suite, nb = LIVRES[s.l - 1][1][s.c - 1], p = s.partie || [this.i, Math.min(nb - 1, this.i + 2)], nums = pris => suite(1, nb).map(i => `<option ${i - 1 === pris ? 'selected' : ''}>${i}</option>`).join('');
    const b = (k, t) => `<button class="large ${s.boucle === k ? 'principal' : ''}" data-k="${k}">${t}</button>`;
    ouvrirFeuille(`<div class="pile"><h2>Répéter en boucle</h2>${b('', 'Ne pas répéter')}${b('verset', `Ce verset : ${titreVerset(`${s.l}.${s.c}.${this.i + 1}`)}`)}${b('chapitre', `Tout le chapitre : ${titreChap(`${s.l}.${s.c}`)}`)}
      <h3>Une partie du chapitre</h3><div class="rang deux"><label><span>Du verset</span><select id="b-de">${nums(p[0])}</select></label><label><span>Au verset</span><select id="b-a">${nums(p[p.length - 1])}</select></label></div>
      <button class="large ${s.boucle === 'partie' ? 'principal' : ''}" data-k="partie">Répéter cette partie</button><p class="doux petit">Tu peux aussi toucher des versets dans la page, puis « Répéter en boucle ».</p></div>`);
    feuille.querySelectorAll('[data-k]').forEach(x => x.onclick = () => {
      const k = x.dataset.k, d = +$('#b-de').value, a = +$('#b-a').value; feuille.close(); if (!this.suite) return;
      this.repeter(k, k === 'partie' ? suite(Math.min(d, a), Math.max(d, a)).map(i => i - 1) : undefined);
    });
  },
  choisirMinuteur() {
    ouvrirFeuille(`<div class="pile"><h2>Minuteur</h2><p>Combien de temps veux-tu écouter ? À la fin, Rhema termine son verset, puis s’arrête.</p><div class="deux grille-min">${MINUTEURS.map(m => `<button data-min="${m}">${duree(m)}</button>`).join('')}</div>
      <form class="rang"><label class="grandir"><span>Une autre durée, en minutes</span><input type="number" id="m-min" inputmode="numeric" min="1" max="600" placeholder="180"></label><button class="principal">Valider</button></form>
      ${this.minute() ? '<button class="large" data-min="0">Enlever le minuteur</button>' : ''}<p class="doux petit">Le temps ne passe pas quand tu mets en pause. ${N ? 'Tu peux éteindre l’écran : elle continue de lire.' : 'Garde cette page ouverte pendant l’écoute.'}</p></div>`);
    const poser = m => { if (!(m >= 0 && m <= 600)) return dire('Choisis entre 1 et 600 minutes'); feuille.close(); if (!this.suite) return; this.minuter(m * 60000); this.montrer(); dire(m ? `Écoute pendant ${duree(m)}` : 'Minuteur enlevé'); };
    feuille.querySelectorAll('[data-min]').forEach(b => b.onclick = () => poser(+b.dataset.min));
    $('form', feuille).onsubmit = e => { e.preventDefault(); poser(Math.round(+$('#m-min').value) || -1); };
  },
};
if (N && N.lecteur) N.lecteur(''); // la page vient d'être rechargée : plus rien ne se lit
const titrePartie = p => { const suivi = p.every((x, i) => !i || x === p[i - 1] + 1); return p.length === 1 ? `le verset ${p[0] + 1}` : suivi ? `les versets ${p[0] + 1} à ${p[p.length - 1] + 1}` : `${p.length} versets choisis`; };

/* ---------- Chercher ---------- */
const plat = s => s.toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const ABREGES = { gn: 1, ge: 1, ex: 2, lv: 3, nb: 4, dt: 5, jos: 6, jg: 7, rt: 8, '1s': 9, '2s': 10, '1r': 11, '2r': 12, esd: 15, ne: 16, est: 17, jb: 18, ps: 19, pr: 20, ec: 21, ct: 22, es: 23, jr: 24, lm: 25, ez: 26, dn: 27, os: 28, jl: 29, am: 30, ab: 31, jon: 32, mi: 33, na: 34, ha: 35, so: 36, ag: 37, za: 38, ml: 39, mt: 40, mc: 41, lc: 42, jn: 43, ac: 44, rm: 45, ro: 45, ga: 48, ep: 49, ph: 50, tt: 56, phm: 57, he: 58, jc: 59, ja: 59, jude: 65, ap: 66 };
function trouverRef(q) {
  const m = plat(q).match(/^((?:[123] ?)?[a-z ]+?) ?(\d+)?(?: (\d+))?(?: \d+)?$/);
  if (!m) return null;
  const n = m[1].trim().replace(/ /g, ''), l = ABREGES[n] || (n.length > 2 || m[2] ? suite(1, 66).find(i => plat(nomLivre(i)).replace(/ /g, '').startsWith(n)) : 0);
  if (!l) return null;
  const c = +m[2] || 0; if (c > nbChap(l)) return null;
  const v = +m[3] || 0; if (v > LIVRES[l - 1][1][c - 1]) return { l, c };
  return { l, c, v };
}
let index = null;
async function indexer() { return index = index || (await Promise.all(suite(1, 66).map(livre))).map(b => b.map(c => c.map(t => ' ' + plat(t) + ' '))); }
async function chercher(q, ou) {
  const p = plat(q), ms = p.split(' ').filter(Boolean), ix = await indexer(), exact = [], autres = [];
  ix.forEach((b, l) => { if (ou === 'at' && l > 38 || ou === 'nt' && l < 39) return; b.forEach((c, i) => c.forEach((t, v) => { if (!ms.every(m => t.includes(' ' + m))) return; (t.includes(' ' + p) ? exact : autres).push(`${l + 1}.${i + 1}.${v + 1}`); })); });
  return { rs: [...exact, ...autres], ms };
}
const surligner = (t, tous) => { const longs = tous.filter(m => m.length > 2), ms = longs.length ? longs : tous; return parMots(t, (_, m) => { const p = plat(m); return ms.some(x => p.startsWith(x)) ? `<mark>${esc(m)}</mark>` : ''; }); };
// Longues listes : par paquets, pour que l'écran réponde tout de suite.
function parPaquets(el, rs, ligne, n = 40) {
  let i = 0; const ul = document.createElement('ul'); ul.className = 'liste'; const b = document.createElement('button'); b.className = 'large'; b.textContent = 'Voir la suite';
  const plus = async () => { const h = (await Promise.all(rs.slice(i, i += n).map(ligne))).join(''); ul.insertAdjacentHTML('beforeend', h); b.hidden = i >= rs.length; };
  el.innerHTML = ''; el.append(ul, b); b.onclick = plus; return plus();
}

/* ---------- Réciter ---------- */
const DELAIS = [1, 2, 4, 7, 15, 30, 60];
const dansNJours = n => { const d = new Date(); d.setDate(d.getDate() + n); return jour(d); };
const aRevoir = () => S.retenus.filter(x => (x.p || jour()) <= jour()).sort((a, b) => (a.b || 0) - (b.b || 0));
function noter(x, su) { x.b = su ? Math.min((x.b || 0) + 1, DELAIS.length - 1) : 0; x.p = dansNJours(su ? DELAIS[x.b] : 1); x.su = x.b >= 4; sauver(); }

/* ---------- Progression ---------- */
const joursLus = () => new Set(S.lectures.map(x => x.du || x.d));
function assiduite() {
  const lus = joursLus(), d = new Date(); let n = 0;
  if (!lus.has(jour(d))) d.setDate(d.getDate() - 1);
  while (lus.has(jour(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function htmlSemaine() {
  const lus = joursLus(), n = assiduite();
  return `<h2>${n > 1 ? `${n} jours de suite` : n ? 'Un premier jour, continue demain' : 'Commence aujourd’hui'}</h2><div class="semaine">${suite(-6, 0).map(k => { const j = dansNJours(k), ok = lus.has(j); return `<span class="${ok ? 'lu' : ''} ${k ? '' : 'auj'}" role="img" aria-label="${dateLongue(j)} : ${ok ? 'lu' : 'pas lu'}">${new Date(j + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'narrow' })}<i></i></span>`; }).join('')}</div>`;
}

/* ---------- Vues ---------- */
Object.assign(VUES, {
  async bible(l, c, cible) {
    const p0 = passage; moi.arreter();
    if (!l) {
      const lus = chapitresLus(), part = i => suite(1, nbChap(i)).filter(c => lus.has(`${i}.${c}`)).length / nbChap(i);
      const bloc = ([t, a, b]) => `<section class="pile"><h3>${t}</h3><div class="etagere">${suite(a, b).map(i => couverture(i, 0, part(i))).join('')}</div></section>`;
      const testament = (id, t, n, f) => `<section class="pile-l testament" id="${id}" tabindex="-1"><header><h2>${t}</h2><p class="doux petit">${n} livres</p></header>${f.map(bloc).join('')}</section>`;
      poser(`<div class="pile-l"><h1>Bible</h1><a class="bouton large champ" href="#/chercher">Chercher un mot, « Jean 3.16 », une situation</a>
        <a class="bouton large" href="#/histoires">Les histoires et les personnages</a>
        ${S.histo.length ? `<section class="pile"><h2>Ouverts récemment</h2><div class="rayon">${S.histo.slice(0, 8).map(r => couverture(...r.split('.').map(Number))).join('')}</div></section>` : ''}
        <div class="rang deux"><button data-vers="ancien">Ancien Testament</button><button data-vers="nouveau">Nouveau Testament</button></div>
        ${testament('ancien', 'Ancien Testament', 39, FAMILLES.slice(0, 4))}${testament('nouveau', 'Nouveau Testament', 27, FAMILLES.slice(4))}</div>`, { actif: 'bible' });
      vue.querySelectorAll('[data-vers]').forEach(b => b.onclick = () => { const s = $('#' + b.dataset.vers); s.scrollIntoView({ block: 'start' }); s.focus({ preventScroll: true }); });
      return;
    }
    l = +l;
    if (!c) return poser(`<div class="pile-l"><div class="titre-livre">${pochette(l)}<div><h1>${nomLivre(l)}</h1><p class="doux">${pluriel(nbChap(l), 'chapitre')}</p></div></div><div class="grille">${suite(1, nbChap(l)).map(i => `<a class="bouton ${chapitresLus().has(`${l}.${i}`) ? 'lu' : ''}" href="#/bible/${l}/${i}">${i}</a>`).join('')}</div><a class="bouton nu" href="#/bible">Tous les livres</a></div>`, { actif: 'bible' });
    c = +c;
    const r = `${l}.${c}`, choix = S.encours?.verrou, ver = choix ? 'lsg' : S.vue.version, vs = await chapVersion(ver, l, c);
    if (p0 !== passage) return;
    document.body.classList.toggle('nuit', !!choix);
    const p = c > 1 ? [l, c - 1] : l > 1 ? [l - 1, nbChap(l - 1)] : null, s = c < nbChap(l) ? [l, c + 1] : l < 66 ? [l + 1, 1] : null;
    let contenu = null;
    if (!choix && S.vue.mots && ver === 'lsg') {
      const ms = (await mots(l))[c - 1];
      contenu = i => { const par = new Map(ms[i].filter(x => x.length > 1).map(([n, k]) => [k, langue(l) + n])); return (k, m) => par.has(k) ? `<span class="mot" data-s="${par.get(k)}">${esc(m)}</span>` : ''; };
    }
    if (!choix) { S.histo = [r, ...S.histo.filter(x => x !== r)].slice(0, 12); sauver(); }
    if (p0 !== passage) return;
    deselectionner(); feuillet = { r, ver, vs, mot: contenu };
    poser(`${choix ? `<div class="pile"><h1>${titreChap(r)}</h1><p>Touche le verset que tu veux retenir.</p></div>` : `<div class="tete"><a class="bouton nu titre" href="#/bible/${l}">${titreChap(r)}</a><span class="grandir"></span>
        <button data-b="version" aria-label="Version : ${VERSIONS[ver][1]}">${VERSIONS[ver][0]}</button><button data-b="mots" aria-pressed="${S.vue.mots}" aria-label="Mots d’origine">${l < 40 ? 'א' : 'α'}</button><button data-b="aa" aria-label="Affichage du texte">Aa</button></div>
        <div class="rang deux voies"><button data-b="ecouter"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h4l5 4V6l-5 4zM16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/></svg>Écouter</button><button data-b="moi">${icone('reciter')}Lire à voix haute</button></div>`}
      <div class="pile"><div class="texte ${S.vue.continu ? 'continu' : ''} ${choix ? 'choix' : ''}">${vs.map((t, i) => htmlVerset(r, i, colorer(`${r}.${i + 1}`, t || '—', ver, contenu && contenu(i)))).join(' ')}</div>
      ${choix ? '<a class="bouton principal large" href="#/lecture">Revenir</a>'
        : `<div class="rang entre">${p ? `<a class="bouton" href="#/bible/${p.join('/')}">‹ ${titreChap(p.join('.'))}</a>` : '<span></span>'}${s ? `<a class="bouton" href="#/bible/${s.join('/')}">${titreChap(s.join('.'))} ›</a>` : ''}</div>`}
    </div>`, { actif: choix ? null : 'bible', classe: choix ? '' : 'lecteur' });
    if (cible) { const v = enVue(`${r}.${+cible}`); if (v) { v.scrollIntoView({ block: 'center' }); v.classList.add('vise'); } }
    if (choix) return;
    const revoir = () => VUES.bible(l, c);
    $('[data-b=version]').onclick = () => {
      ouvrirFeuille(`<div class="pile"><h2>Version</h2>${Object.entries(VERSIONS).map(([k, [, t]]) => `<button class="large ${k === ver ? 'principal' : ''}" data-v="${k}">${t}</button>`).join('')}<p class="doux petit">Pendant le blocage, la lecture suit toujours la Segond.</p></div>`);
      feuille.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { S.vue.version = b.dataset.v; sauver(); feuille.close(); parole.arreter(); revoir(); });
    };
    $('[data-b=mots]').onclick = () => { S.vue.mots = !S.vue.mots; if (S.vue.mots) { S.vue.version = 'lsg'; dire('Touche un mot souligné pour voir son origine'); } sauver(); revoir(); };
    const voulu = parole.voulu; if (voulu?.r === r) parole.lancer(l, c, voulu.partie?.[0], voulu);
    else if (N && S.vue.ecoute && !choix) setTimeout(() => { if (p0 === passage && !parole.suite) N.preparer(guide.diction(true)(vs[0] || ''), S.vue.vitesse); }, 600); // qui écoute souvent n'attend pas
    parole.voulu = null;
    $('[data-b=moi]').onclick = () => moi.s ? moi.arreter() : moi.lancer();
    if (moi.voulu === r) moi.lancer(0); moi.voulu = null;
    $('[data-b=ecouter]').onclick = () => parole.suite ? parole.arreter() : parole.lancer(l, c);
    $('[data-b=aa]').onclick = () => { ouvrirFeuille('<div class="pile"><h2>Affichage</h2><div id="aff" class="pile"></div></div>'); blocAffichage($('#aff'), () => $('.texte').classList.toggle('continu', S.vue.continu)); };
    // Glisser à gauche ou à droite change de chapitre.
    let x0, y0; const t = $('.texte');
    t.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    t.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; if (Math.abs(dx) > 90 && Math.abs(dx) > 3 * Math.abs(dy)) { const v = dx < 0 ? s : p; if (v) location.hash = '#/bible/' + v.join('/'); } }, { passive: true });
  },

  async mot(s) {
    const p0 = passage;
    const e = (await lexique())[s]; if (!e) return aller('#/bible');
    const n = +s.slice(1), rs = [], livres = s[0] === 'H' ? suite(1, 39) : suite(40, 66), ms = await Promise.all(livres.map(mots));
    ms.forEach((b, i) => b.forEach((c, j) => c.forEach((v, k) => { const ici = v.filter(x => x[0] === n); if (ici.length) rs.push([`${livres[i]}.${j + 1}.${k + 1}`, new Set(ici.map(x => x[1]))]); })));
    if (p0 !== passage) return;
    poser(`<div class="pile">${entete(s, e)}<h2>${pluriel(rs.length, 'verset')}</h2><div id="res"></div></div>`, { actif: 'bible' });
    await parPaquets($('#res'), rs, async ([r, is]) => `<li><a class="ligne" href="${lienVerset(r)}"><strong>${titreVerset(r)}</strong><br><span class="bible">${parMots(await texteVerset(r), (i, m) => is.has(i) ? `<mark>${esc(m)}</mark>` : '')}</span></a></li>`);
  },

  async chercher(q = '', ou = 'tout') {
    const p0 = passage;
    poser(`<div class="pile"><h1>Chercher</h1>${champDemande(q)}
      <div class="onglets" role="group" aria-label="Où chercher">${[['tout', 'Toute la Bible'], ['at', 'Ancien'], ['nt', 'Nouveau']].map(([k, t]) => `<button data-q="${k}" aria-pressed="${k === ou}">${t}</button>`).join('')}</div><div id="res"></div></div>`, { actif: 'bible' });
    const lancer = o => { const t = $('#q').value.trim(); if (t) aller(`#/chercher/${encodeURIComponent(t)}/${o}`); };
    brancherDemande(() => lancer(ou));
    vue.querySelectorAll('[data-q]').forEach(b => b.onclick = () => $('#q').value.trim() ? lancer(b.dataset.q) : VUES.chercher('', b.dataset.q));
    if (!q) { $('#res').innerHTML = `<div class="pile-l">${bulleVide('chercher')}${blocSujets()}</div>`; return direBulle(); }
    const el = $('#res'), ref = trouverRef(q), sujets = Sujets.proposer(q), hist = ref?.c ? [] : Histoires.chercher(q), aide = aideDe(q);
    el.innerHTML = '<p class="doux">Recherche…</p>';
    const textes = sujets.length ? await Promise.all(versetsDe(sujets[0]).map(async v => [v.ref, await texteVerset(v.ref)])) : [];
    const { rs, ms } = plat(q) ? await chercher(q, ou) : { rs: [], ms: [] };
    if (p0 !== passage) return;
    if (!el.isConnected) return;
    const lien = ref ? `<a class="bouton principal large" href="#/bible/${[ref.l, ref.c, ref.v].filter(Boolean).join('/')}">Ouvrir ${ref.v ? titreVerset(`${ref.l}.${ref.c}.${ref.v}`) : ref.c ? titreChap(`${ref.l}.${ref.c}`) : nomLivre(ref.l)}</a>` : '';
    el.innerHTML = `<div class="pile">${lien}${aide}<div id="r-reponse"></div>
      ${sujets.length ? `<section class="pile"><h2>${titreSujet(sujets[0])} : ${versetsDe(sujets[0]).length} versets</h2><ul class="liste">${textes.map(([r, x]) => `<li><a class="ligne" href="${lienVerset(r)}"><strong>${titreVerset(r)}</strong><br><span class="bible">${esc(x)}</span></a></li>`).join('')}</ul></section>` : ''}
      ${sujets.length > 1 ? `<div><h3>Voir aussi</h3><div class="puces">${sujets.slice(1).map(puceSujet).join('')}</div></div>` : ''}${hist.length ? `<section class="pile"><h2>${hist.length > 1 ? 'Des histoires' : 'Une histoire'} à écouter ou à lire</h2>${carteQui(q)}<ul class="liste">${hist.slice(0, 5).map(ligneHistoire).join('')}</ul></section>` : ''}
      ${rs.length ? `${sujets.length || hist.length ? '<h2>Ces mots dans la Bible</h2>' : ''}<p class="doux">${pluriel(rs.length, 'verset')}</p>` : lien || sujets.length || hist.length || aide ? '' : bulleVide('introuvable') + blocSujets()}<div id="liste"></div></div>`;
    // Elle parle aussitôt : ses mots, puis le texte. Après une violence ou une détresse, seulement si on le lui demande : l'entendre pourrait mettre en danger.
    const z = $('#r-reponse'), seule = !aide;
    if (ref?.c) await donnerMot(z, ref.v ? { pose: 'joie', texte: 'Voici le verset que tu cherches.', ref: `${ref.l}.${ref.c}.${ref.v}` } : { pose: 'joie', texte: 'Voici un verset de ce chapitre, pour commencer.', ref: `${ref.l}.${ref.c}.${CLES[ref.l]?.[ref.c - 1] || 1}` }, { seule });
    else if (sujets.length) await donnerVerset(z, sujets[0], Coeur.numJour(jour()), { seule });
    else if (hist.length) await donnerMot(z, motHistoire(hist[0]), { seule });
    else if (rs.length) await donnerMot(z, { pose: 'joie', texte: 'J’ai trouvé cela dans la Bible. Écoute ce premier verset.', ref: rs[0] }, { seule });
    else direBulle();
    if (p0 !== passage) return;
    if (rs.length) await parPaquets($('#liste'), rs, async r => `<li><a class="ligne" href="${lienVerset(r)}"><strong>${titreVerset(r)}</strong><br><span class="bible">${surligner(await texteVerset(r), ms)}</span></a></li>`);
  },

  async versets() {
    const p0 = passage;
    const liste = [...S.retenus].reverse(), textes = await Promise.all(liste.map(x => texteVerset(x.r))), n = aRevoir().length; let date = '';
    if (p0 !== passage) return;
    poser(`<div class="pile"><h1>Versets retenus</h1>
      ${n ? `<a class="bouton principal large" href="#/memoire">Réciter à voix haute, ${pluriel(n, 'verset')}</a>` : liste.length ? `<p>Rien à revoir aujourd’hui. Prochain rappel : ${dateLongue(liste.map(x => x.p).sort()[0])}.</p>` : ''}
      ${liste.length ? `<ul class="liste">${liste.map((x, i) => {
        const t = x.d !== date ? `<p class="doux petit">${dateLongue(x.d)}</p>` : ''; date = x.d;
        return `<li>${t}<a class="ligne" href="${lienVerset(x.r)}"><strong>${titreVerset(x.r)}</strong>${x.su ? ' <span class="ok petit">Su par cœur</span>' : ''}<br><span class="bible">${esc(textes[i])}</span></a><div class="rang"><button class="nu petit" data-re="${x.r}">Réciter</button><button class="nu petit" data-img="${i}">Image</button><button class="nu petit" data-oter="${x.r}">Retirer</button></div></li>`;
      }).join('')}</ul>` : bulleVide('versets')}</div>`, { actif: 'versets' });
    direBulle();
    vue.querySelectorAll('[data-re]').forEach(b => b.onclick = () => aller('#/memoire/' + b.dataset.re));
    vue.querySelectorAll('[data-img]').forEach(b => b.onclick = () => imageVerset(textes[b.dataset.img], titreVerset(liste[b.dataset.img].r)));
    vue.querySelectorAll('[data-oter]').forEach(b => b.onclick = () => { S.retenus = S.retenus.filter(x => x.r !== b.dataset.oter); sauver(); VUES.versets(); });
  },

  async memoire(seul) {
    const p0 = passage;
    const file = seul ? S.retenus.filter(x => x.r === seul) : aRevoir(); let faits = 0;
    const suivant = async () => {
      const x = file[faits];
      if (!x) { poser(`<div class="seuil pile"><h1>${faits ? 'C’est fait pour aujourd’hui' : 'Rien à revoir aujourd’hui'}</h1>${bulle(faits ? Mascotte.message(S.profil, etatRhema(), 'memoire') : { pose: 'invite', texte: 'Quel verset aimerais-tu garder avec toi ? Retiens-en un pendant ta lecture, on le reverra ici ensemble.' }, ECOUTER)}<a class="bouton principal large" href="#/versets">Mes versets</a></div>`, { classe: 'plein' }); return direBulle(); }
      const t = await texteVerset(x.r), s = new Ecoute.Suivi([t]), V = s.versets[0]; let aide = (x.b || 0) < 1 ? 1 : 0;
      if (p0 !== passage) return;
      poser(`<div class="seuil pile-l"><div class="pile"><p class="doux">${file.length > 1 ? `${faits + 1} sur ${file.length}` : 'De mémoire'}</p><h1>${titreVerset(x.r)}</h1>
        <p class="parole trous" id="trous"></p><p class="doux petit" id="ent" aria-live="polite">Récite-le. Les mots apparaissent quand je les entends.</p></div>
        <div class="pile"><button class="principal large" data-a="dire">Réciter à voix haute</button>
        <div class="rang"><button class="grandir" data-a="aide">Un indice</button><button class="grandir" data-a="voir">Voir le verset</button></div>
        <div class="rang"><button class="nu grandir" data-a="non">À revoir demain</button><button class="nu grandir" data-a="oui">Je l’ai su</button></div><a class="bouton nu large" href="#/versets">Plus tard</a></div></div>`, { classe: 'plein' });
      const peindre = () => {
        const lus = motsLus(V); let m = 0;
        $('#trous').innerHTML = V.morceaux.map((o, k) => { if (!o.j) return esc(o.t); const pair = m++ % 2; return lus.has(k) || s.fini || aide === 3 ? `<span class="${lus.has(k) || s.fini ? 'lu' : ''}">${esc(o.t)}</span>` : aide === 2 || aide === 1 && pair ? `<span class="doux">${aide === 2 ? esc(o.t[0]) + '<i class="trou">' + esc(o.t.slice(1)) + '</i>' : esc(o.t)}</span>` : `<i class="trou" aria-label="mot caché">${esc(o.t)}</i>`; }).join('');
      };
      const finir = su => { voix.arreter(); noter(x, su); faits++; dire(x.su && su ? `Su par cœur, bravo ! À revoir dans ${pluriel(DELAIS[x.b], 'jour')}` : su ? `Bien. À revoir ${x.b ? 'dans ' + pluriel(DELAIS[x.b], 'jour') : 'demain'}` : 'Tu le reverras demain'); suivant(); };
      const b = $('[data-a=dire]'), ent = $('#ent');
      b.onclick = () => {
        if (voix.active) { voix.arreter(); b.textContent = 'Réciter à voix haute'; return; }
        if (!voix.possible()) { ent.textContent = 'L’écoute n’est pas disponible ici. Récite, puis touche « Je l’ai su ».'; return; }
        voix.demarrer({ entendu(d, f) { s.entendre(d, f); peindre(); if (s.fini) { voix.arreter(); b.disabled = true; setTimeout(() => b.isConnected && finir(aide < 3), 1200); } }, message(m) { ent.textContent = m; }, arret() { b.textContent = 'Réciter à voix haute'; } });
        b.textContent = 'Je t’écoute';
      };
      $('[data-a=aide]').onclick = () => { aide = aide === 1 ? 2 : 1; peindre(); };
      $('[data-a=voir]').onclick = () => { aide = 3; peindre(); };
      $('[data-a=non]').onclick = () => finir(false); $('[data-a=oui]').onclick = () => finir(true);
      peindre();
    };
    await suivant();
  },

  progres() {
    const an = jour().slice(0, 4), n = {};
    for (const x of S.lectures) if (x.d.startsWith(an)) for (const r of x.ch) n[r] = (n[r] || 0) + 1;
    const lus = Object.keys(n).length;
    const bloc = (t, a, b) => `<section class="pile"><h2>${t}</h2><div class="carte-bible">${suite(a, b).map(l => { const k = suite(1, nbChap(l)).filter(c => n[`${l}.${c}`]).length; return `<a href="#/bible/${l}" aria-label="${nomLivre(l)}, ${k} chapitres lus sur ${nbChap(l)}"><span class="rang entre petit"><span>${nomLivre(l)}</span><span class="doux">${k}/${nbChap(l)}</span></span><span class="cases">${suite(1, nbChap(l)).map(c => `<i class="n${Math.min(n[`${l}.${c}`] || 0, 3)}"></i>`).join('')}</span></a>`; }).join('')}</div></section>`;
    poser(`<div class="pile-l"><div class="pile"><h1>Ma Bible en ${an}</h1><p>${pluriel(lus, 'chapitre')} ${lus > 1 ? 'différents ' : ''}sur ${CHAPITRES.toLocaleString('fr-FR')}. Une case par chapitre, de plus en plus vive à chaque relecture.</p></div>${lus ? '' : bulleVide('progres')}${htmlSemaine()}${bloc('Nouveau Testament', 40, 66)}${bloc('Ancien Testament', 1, 39)}</div>`, { actif: 'jour' });
    direBulle();
  },
});

/* ---------- Démarrage ---------- */
window.Rhema.pret = true;
if (N) { const { version } = JSON.parse(N.maj()); if (S.version !== version) { if (S.version) setTimeout(() => dire(`Rhema Bible est passée à la version ${version}`), 1500); S.version = version; sauver(); } }
appliquerTheme();
(async () => {
  try { let noms; [LIVRES, noms] = await Promise.all([json('bible/index.json'), json('bible/noms.json')]); Ecoute.definirNoms(noms); }
  catch (e) { vue.innerHTML = '<div class="pile"><h1>Le texte de la Bible n’a pas pu se charger</h1><p>Vérifie ta connexion, puis rouvre l’application.</p></div>'; return; }
  if (N && S.guide !== false && S.pret && !S.encours) N.preparer('', 1); // sa voix se charge pendant que la page s'affiche
  await chargerCles();
  if (N) programmer(); else await Plume.preparer();
  compte.demarrer(); synchroniserVerrou(); afficher(); ouvrirVersetVoulu();
  if (N) N.pret(); else if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
})();
