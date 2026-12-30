/* Compte facultatif : les données suivent la personne, pas le téléphone. Sans compte ou sans Internet, tout marche pareil.
   Identité et stockage : Firebase, par ses adresses web (aucune bibliothèque à charger).
   Ces trois valeurs sont publiques par nature ; ce qui protège les données, ce sont les règles (rhema-android/firestore.rules). */
'use strict';

const FIREBASE = { cle: 'AIzaSyCiK_OKF_HV0bX07SGcivKC0uz8cfQO7Vw', projet: 'rhema-bible-e704a', google: '1088203642929-q20k2o8fevi27oce28m08n30shpva8a5.apps.googleusercontent.com',
  courriel: true }; // les e-mails de Rhema : voir rhema-courrier/README.md

/** Abandonner une requête trop longue. (AbortSignal.timeout manque aux moteurs web d'avant 2022.) */
const auBoutDe = ms => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; };
const Compte = (() => {
  /* ---------- Fusion : ce qui a changé ici, ce qui a changé ailleurs, par rapport à la dernière synchronisation ---------- */
  const LISTES = {
    lectures: [x => `${x.t || ''}|${x.d}|${x.ch}`, (a, b) => (a.t || 0) - (b.t || 0)],
    journal: [x => x.id, (a, b) => b.id.slice(1) - a.id.slice(1)],
    notes: [x => x.id, (a, b) => (b.d || '').localeCompare(a.d || '')],
    retenus: [x => x.r, (a, b) => (a.d || '').localeCompare(b.d || '')],
  };
  const OBJETS = ['marques', 'traits', 'tags', 'hist', 'vue', 'profil'];
  const VALEURS = ['nom', 'photo', 'pret', 'exiger3', 'guide', 'rdvs', 'parcours', 'pos', 'histo', 'histSuite', 'courriel', 'courrielVu']; // le reste dépend du téléphone (autorisations, lecture en cours)
  const objet = x => x && typeof x === 'object' && !Array.isArray(x);
  const canon = x => Array.isArray(x) ? x.map(canon) : objet(x) ? Object.fromEntries(Object.keys(x).sort().filter(k => x[k] !== undefined).map(k => [k, canon(x[k])])) : x;
  const pareil = (a, b) => a === b || JSON.stringify(canon(a)) === JSON.stringify(canon(b));

  function extraire(s) {
    const r = {};
    for (const k of [...Object.keys(LISTES), ...OBJETS, ...VALEURS]) if (s[k] !== undefined) r[k] = s[k];
    return JSON.parse(JSON.stringify(r));
  }
  // Une valeur : si un seul côté a changé, il gagne. Si les deux ont changé, rien d'écrit ne se perd.
  const TEXTES = ['compris', 'rhema', 'pas', 't'];
  function trois(b, ici, la, k) {
    if (pareil(ici, la) || pareil(la, b)) return ici;
    if (pareil(ici, b)) return la;
    if (ici === undefined) return la; // modifié là-bas, supprimé ici : on garde
    if (la === undefined) return ici;
    if (objet(ici) && objet(la)) return cles(b, ici, la);
    if (TEXTES.includes(k) && typeof ici === 'string' && typeof la === 'string') return ici.includes(la) ? ici : la.includes(ici) ? la : `${ici}\n\n${la}`;
    if (Array.isArray(ici) && Array.isArray(la) && ici.every(x => typeof x === 'string')) return [...new Set([...ici, ...la])];
    return ici;
  }
  function cles(b, ici, la) {
    const r = {};
    for (const k of new Set([...Object.keys(ici || {}), ...Object.keys(la || {})])) {
      const v = trois((b || {})[k], (ici || {})[k], (la || {})[k], k);
      if (v !== undefined) r[k] = v;
    }
    return r;
  }
  /** @param base la dernière version commune, ou null à la première connexion de ce téléphone : les réglages du compte passent alors devant. */
  function fusion(base, ici, la) {
    const r = {}, b = base || {};
    for (const [k, [cle, ordre]] of Object.entries(LISTES)) {
      const m = l => Object.fromEntries((l || []).map(x => [cle(x), x]));
      r[k] = Object.values(cles(m(b[k]), m(ici[k]), m(la[k]))).sort(ordre);
    }
    // Absent là-bas : écrit par une version de l'appli qui ne le connaît pas encore, et non effacé.
    for (const k of OBJETS) r[k] = la[k] === undefined ? ici[k] : base || k !== 'vue' && k !== 'profil' ? cles(b[k], ici[k], la[k]) : Object.keys(la[k] || {}).length ? la[k] : ici[k];
    for (const k of VALEURS) {
      const v = la[k] === undefined ? ici[k] : ici[k] === undefined || !base ? la[k] : pareil(ici[k], b[k]) ? la[k] : ici[k];
      if (v !== undefined) r[k] = v;
    }
    return r;
  }

  /* ---------- Transport ---------- */
  const enBase64 = o => { let s = ''; for (let i = 0; i < o.length; i += 32768) s += String.fromCharCode(...o.subarray(i, i + 32768)); return btoa(s); };
  const passer = async (o, flux) => new Uint8Array(await new Response(new Blob([o]).stream().pipeThrough(flux)).arrayBuffer());
  const serrer = async x => enBase64(await passer(new TextEncoder().encode(JSON.stringify(x)), new CompressionStream('gzip')));
  const ouvrir = async t => JSON.parse(new TextDecoder().decode(await passer(Uint8Array.from(atob(t), c => c.charCodeAt(0)), new DecompressionStream('gzip'))));

  const MESSAGES = [
    [/EMAIL_EXISTS/, 'Un compte existe déjà avec cette adresse. Connecte-toi, ou touche « Mot de passe oublié ».'],
    [/INVALID_LOGIN|INVALID_PASSWORD|EMAIL_NOT_FOUND/, 'Adresse ou mot de passe incorrect.'],
    [/INVALID_EMAIL|MISSING_EMAIL/, 'Cette adresse e-mail n’est pas valide.'],
    [/WEAK_PASSWORD|MISSING_PASSWORD/, 'Choisis un mot de passe d’au moins 8 caractères.'],
    [/TOO_MANY_ATTEMPTS/, 'Trop d’essais. Attends quelques minutes, puis recommence.'],
    [/USER_DISABLED/, 'Ce compte a été désactivé.'],
    [/TOKEN_EXPIRED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN|INVALID_ID_TOKEN|CREDENTIAL_TOO_OLD/, 'Reconnecte-toi pour continuer.'],
  ];
  class Souci extends Error { constructor(code, statut) { super((MESSAGES.find(([r]) => r.test(code)) || [])[1] || 'Le compte ne répond pas. Vérifie Internet, puis réessaie.'); this.code = code; this.statut = statut; } }
  async function appeler(url, o = {}) {
    let r;
    try { r = await fetch(url, { ...o, signal: auBoutDe(30000) }); } catch (e) { throw new Souci('RESEAU ' + e.message, 0); }
    const t = await r.text(); let d = null; try { d = JSON.parse(t); } catch (_) {}
    if (!r.ok) throw new Souci(d?.error?.message || d?.error?.status || 'HTTP ' + r.status, r.status);
    return d;
  }
  const config = FIREBASE, hote = (nom, chemin) => config.essai ? nom === 'donnees' ? config.essai.donnees : `${config.essai.auth}/${chemin}` : `https://${chemin}`;
  const auth = (quoi, corps) => appeler(`${hote('auth', 'identitytoolkit.googleapis.com')}/v1/accounts:${quoi}?key=${config.cle}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(quoi === 'sendOobCode' ? { 'x-firebase-locale': 'fr' } : {}) }, body: JSON.stringify(corps) });

  /* ---------- Compte ouvert sur ce téléphone ---------- */
  let c = null, jeton = '', jusqua = 0; // c : { uid, email, verifie, par, renouveau, base, vu, expire }
  let ranger = () => {};
  const garder = () => ranger(c ? JSON.stringify(c) : '');
  const lireJeton = j => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(j.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')), x => x.charCodeAt(0))));

  // La photo et le prénom que Google joint à la connexion.
  const identite = t => ({ google: /^https:\/\/[\w-]+\.googleusercontent\.com\//.test(t.picture || '') ? t.picture : '', prenom: (t.name || '').trim().split(/\s+/)[0] });

  async function entrer(r, par) {
    // Les notes d'une personne ne passent jamais dans le compte d'une autre.
    if (c && c.uid !== r.localId) throw Object.assign(new Error(`Ce téléphone garde les notes de ${c.email}. Reconnecte-toi avec ce compte, ou déconnecte-le d’abord.`), { code: 'AUTRE_COMPTE' });
    jeton = r.idToken; jusqua = Date.now() + 50 * 60000;
    const t = lireJeton(jeton);
    c = { base: null, vu: 0, ...c, uid: r.localId, email: t.email || r.email, verifie: !!t.email_verified, par, renouveau: r.refreshToken, expire: false, ...identite(t) };
    garder();
    return c;
  }
  async function frais(force) {
    if (!force && jeton && Date.now() < jusqua) return jeton;
    try {
      const r = await appeler(`${hote('auth', 'securetoken.googleapis.com')}/v1/token?key=${config.cle}`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(c.renouveau)}` });
      jeton = r.id_token; jusqua = Date.now() + 50 * 60000; c.renouveau = r.refresh_token; c.verifie = !!lireJeton(jeton).email_verified; Object.assign(c, identite(lireJeton(jeton))); garder();
      return jeton;
    } catch (e) { if (e.statut >= 400 && e.statut < 500 && e.statut !== 429) { c.expire = true; garder(); } throw e; }
  }
  const base = () => `projects/${config.projet}/databases/(default)/documents`, api = () => `${hote('donnees', 'firestore.googleapis.com')}/v1/`;
  const doc = () => `${api()}${base()}/comptes/${c.uid}`;
  const entetes = async () => ({ authorization: 'Bearer ' + await frais(), 'content-type': 'application/json' });

  let enCours = null;
  /** @param lire donne l'état actuel de l'application ; poser y remet le résultat et répond false si elle est occupée. */
  function synchroniser(lire, poser) {
    return enCours || (enCours = (async () => {
      for (let essai = 0; ; essai++) {
        let d = null;
        try { d = await appeler(doc(), { headers: await entetes() }); } catch (e) { if (e.statut !== 404) throw e; }
        const ici = extraire(lire()), la = d ? await ouvrir(d.fields.d.bytesValue) : null, tout = la ? fusion(c.base, ici, la) : ici;
        if (!la || !pareil(tout, la)) {
          const paquet = await serrer(tout);
          if (paquet.length > 1.3e6) throw new Error('Tes notes dépassent la place d’un compte. Enregistre une copie dans les réglages.');
          try {
// Refusé si un autre téléphone a écrit entre-temps : on relit et on fusionne de nouveau.
            await appeler(`${api()}${base()}:commit`, { method: 'POST', headers: await entetes(), body: JSON.stringify({ writes: [{ update: { name: `${base()}/comptes/${c.uid}`, fields: { d: { bytesValue: paquet }, v: { integerValue: '1' } } }, currentDocument: d ? { updateTime: d.updateTime } : { exists: false } }] }) });
          } catch (e) { if (essai < 4 && (e.statut === 409 || e.statut === 412 || /PRECONDITION|ALREADY_EXISTS|does not match|already exists/i.test(e.code))) continue; throw e; }
        }
        const apres = extraire(lire()), final = pareil(apres, ici) ? tout : fusion(ici, apres, tout); // ce qui a été écrit pendant l'envoi
        if (!pareil(final, apres) && poser(extraire(final)) === false) return false; // une copie : la référence ne doit pas bouger avec les notes
        c.base = tout; c.vu = Date.now(); garder();
        return true;
      }
    })().finally(() => { enCours = null; }));
  }

  return {
    config, extraire, fusion, pareil,
    ouvert: () => !!(config.cle && config.projet),
    lire: () => c,
    noter(o) { if (c) { Object.assign(c, o); garder(); } },
    reprendre(t, r) { ranger = r; try { c = JSON.parse(t || 'null'); } catch (_) { c = null; } jeton = ''; jusqua = 0; },
    async creer(email, mdp) {
      if (mdp.length < 8) throw new Souci('WEAK_PASSWORD');
      await entrer(await auth('signUp', { email, password: mdp, returnSecureToken: true }), 'email');
      await this.renvoyer();
    },
    entrer: async (email, mdp) => entrer(await auth('signInWithPassword', { email, password: mdp, returnSecureToken: true }), 'email'),
    google: async j => entrer(await auth('signInWithIdp', { postBody: `id_token=${encodeURIComponent(j)}&providerId=google.com`, requestUri: 'https://richesse-uni.github.io/rhema/', returnSecureToken: true, returnIdpCredential: false }), 'google'),
    renvoyer: async () => { await auth('sendOobCode', { requestType: 'VERIFY_EMAIL', idToken: await frais() }); },
    oublie: async email => { try { await auth('sendOobCode', { requestType: 'PASSWORD_RESET', email }); } catch (e) { if (!/EMAIL_NOT_FOUND/.test(e.code)) throw e; } },
    verifie: async () => { await frais(true); return c.verifie; },
    synchroniser,
    /** Encouragements par e-mail. x : { jour, serie, prenom }, ou null pour ne plus en recevoir. neuf : la personne vient de le demander.
        @returns false si elle les a arrêtés depuis un message. */
    async courrier(x, neuf) {
      const d = c => `${api()}${base()}/${c}/${Compte.lire().uid}`, t = JSON.stringify(x); if (!neuf && t === (c.courrier || 'null')) return true;
      const oter = async q => appeler(d(q), { method: 'DELETE', headers: await entetes() });
      if (neuf) await oter('arrets');
      else if (x) { let arret = true; try { await appeler(d('arrets'), { headers: await entetes() }); } catch (e) { if (e.statut !== 404) throw e; arret = false; } if (arret) { c.courrier = 'null'; garder(); return false; } }
      if (x) await appeler(d('courriers'), { method: 'PATCH', headers: await entetes(), body: JSON.stringify({ fields: { jour: { stringValue: x.jour }, serie: { integerValue: String(x.serie) }, prenom: { stringValue: x.prenom } } }) });
      else await oter('courriers');
      c.courrier = t; garder(); return true;
    },
    quitter() { c = null; jeton = ''; garder(); },
    /** Firebase n'accepte la suppression que peu après une connexion. */
    recent: () => !!jeton && Date.now() / 1000 - lireJeton(jeton).auth_time < 240,
    async supprimer() {
      const t = await frais();
      if (c.verifie) for (const q of ['comptes', ...(config.courriel ? ['courriers', 'envois', 'arrets'] : [])]) await appeler(doc().replace('/comptes/', `/${q}/`), { method: 'DELETE', headers: await entetes() });
      await auth('delete', { idToken: t });
      this.quitter();
    },
  };
})();
if (typeof module !== 'undefined') module.exports = Compte;

/* ---------- Dans l'interface ---------- */
const compte = {
  minuteur: 0, etat: '',
  demarrer() {
    if (!Compte.ouvert()) return;
    Compte.reprendre(N ? N.compte() : localStorage.getItem('rhema-compte'), t => N ? N.garderCompte(t) : t ? localStorage.setItem('rhema-compte', t) : localStorage.removeItem('rhema-compte'));
    this.bientot(1500);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.bientot(1500); });
  },
  actif: () => { const c = Compte.lire(); return !!c && c.verifie && !c.expire; },
  bientot(ms = 12000) { if (Compte.ouvert() && this.actif()) { clearTimeout(this.minuteur); this.minuteur = setTimeout(() => this.synchroniser(), ms); } },
  // Jamais sous les doigts de quelqu'un : ni pendant une lecture, ni pendant qu'on écrit.
  occupe: () => !!S.encours?.verrou || voix.active || feuille.open || !outils.hidden || /^(TEXTAREA|INPUT|SELECT)$/.test(document.activeElement?.tagName || '') || location.hash.startsWith('#/lecture'),
  async synchroniser(voulue) {
    if (!this.actif()) return false;
    if (!voulue && this.occupe()) { this.bientot(30000); return false; }
    try {
      const ok = await Compte.synchroniser(() => S, final => {
        if (!voulue && this.occupe()) return false;
        const rdvs = JSON.stringify(S.rdvs);
        Object.assign(S, final); ecrireEtat();
        if (JSON.stringify(S.rdvs) !== rdvs) programmer();
        appliquerTheme(); afficher();
      });
      this.etat = ''; if (!ok) this.bientot(30000);
      photoGoogle();
      if (ok) await this.courrier().catch(e => console.info('Courrier', e.code || e.message)); // ses e-mails ne doivent jamais gêner les notes
      return ok;
    } catch (e) { console.info('Compte', e.code || e.message); this.etat = e.message; return false; }
    finally { this.montrer(); }
  },
  /** Rhema écrit par e-mail à qui a un compte. S.courriel : '' = pas encore commencé, le jour où elle a commencé, ou 'non' si la personne n'en veut plus. */
  ecrit: () => !!S.courriel && S.courriel !== 'non',
  async courrier(neuf) {
    if (!Compte.config.courriel) return;
    if (!S.courriel) { S.courriel = jour(); sauver(); }
    const dernier = [...joursLus()].sort().pop() || '', x = this.ecrit() ? { jour: dernier > S.courriel ? dernier : S.courriel, serie: assiduite(), prenom: [...S.nom].slice(0, 40).join('').slice(0, 40) } : null;
    if (!await Compte.courrier(x, neuf)) { S.courriel = 'non'; sauver(); }
  },
  /** @param oui les reprendre, ou les arrêter. Lève une erreur sans Internet : le choix d'avant reste. */
  async choisirCourrier(oui) {
    const avant = S.courriel; S.courriel = oui ? jour() : 'non';
    try { await this.courrier(oui); } catch (e) { S.courriel = avant; throw e; }
    S.courrielVu = true; sauver(); dire(oui ? 'Rhema t’écrira' : 'Rhema ne t’écrira plus');
  },
  /** Sur l'accueil, une seule fois : personne ne doit découvrir ces messages dans sa boîte. */
  prevenir(el) {
    if (!el) return;
    if (!Compte.config.courriel || !this.actif() || !this.ecrit() || S.courrielVu) { el.innerHTML = ''; return; }
    el.innerHTML = `<section class="carte pile"><p><strong>Rhema t’écrira aussi par e-mail</strong><br>Un verset pour t’encourager, de temps en temps. Tu peux changer d’avis dans les réglages.</p><p class="note" role="alert" hidden></p><div class="rang"><button class="grandir" data-c="non">Ne pas m’écrire</button><button class="grandir" data-c="oui">D’accord</button></div></section>`;
    el.onclick = async e => {
      const b = e.target.closest('[data-c]'); if (!b) return;
      if (b.dataset.c === 'non') { b.disabled = true; try { await this.choisirCourrier(false); } catch (x) { b.disabled = false; const p = $('.note', el); p.textContent = x.message; p.hidden = false; return; } }
      else { S.courrielVu = true; sauver(); }
      el.innerHTML = '';
    };
  },
  montrer() { const el = $('#b-compte'); if (el) blocCompte(el); this.prevenir($('#courriel-accueil')); },
  /** Après une connexion : le premier échange ajoute au compte ce que ce téléphone contient déjà. */
  async entre() {
    if (this.actif()) { await this.synchroniser(true); if (!S.nom && Compte.lire().prenom) { S.nom = Compte.lire().prenom; sauver(); } if (!this.etat) dire('Compte connecté'); }
    aller(S.pret ? '#/compte' : '#/bienvenue');
  },
};
/* ---------- Photo de profil : la photo choisie, sinon celle de Google, sinon l'initiale ---------- */
// S.photo : '' = automatique, 'non' = aucune, sinon une petite image gardée avec les notes.
const estImage = t => /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(t || '');
const photoProfil = () => S.photo === 'non' ? '' : estImage(S.photo) ? S.photo : estImage(Compte.lire()?.image) ? Compte.lire().image : '';
function avatar() {
  const p = photoProfil(), nom = S.nom || Compte.lire()?.email || '';
  return `<span class="avatar">${p ? `<img src="${p}" alt="">` : nom ? esc([...nom][0].toUpperCase()) : '<svg viewBox="0 0 24 24" width="55%" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8.500" r="3.500"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>'}</span>`;
}
/** Carrée et petite : elle reste lisible hors connexion et ne pèse presque rien dans le compte. */
async function enPhoto(blob) {
  const im = await createImageBitmap(blob, { imageOrientation: 'from-image' }), t = Math.min(im.width, im.height), c = document.createElement('canvas');
  c.width = c.height = 256;
  c.getContext('2d').drawImage(im, (im.width - t) / 2, (im.height - t) / 2, t, t, 0, 0, 256, 256); im.close();
  return c.toDataURL('image/jpeg', .85);
}
async function photoGoogle() {
  const c = Compte.lire(); if (!c || (c.google || '') === (c.imageDe || '')) return;
  const url = c.google; let image = '';
  if (url) try { const r = await fetch(url.replace(/=s\d+(-c)?$/, '=s256-c'), { referrerPolicy: 'no-referrer', signal: auBoutDe(20000) }); if (!r.ok) throw new Error(r.status); image = await enPhoto(await r.blob()); } catch (e) { return console.info('Photo', e.message); } // au prochain échange
  if (Compte.lire()?.uid !== c.uid) return;
  Compte.noter({ image, imageDe: url }); montrerPhoto();
}
function montrerPhoto() { vue.querySelectorAll('.avatar').forEach(a => { a.outerHTML = avatar(); }); const b = $('#b-photo'); if (b) blocPhoto(b); }
function blocPhoto(el) {
  const g = estImage(Compte.lire()?.image), mienne = estImage(S.photo);
  el.innerHTML = `<div class="profil">${avatar()}<div class="grandir"><button class="petit" data-p="choisir">${photoProfil() ? 'Changer de photo' : 'Ajouter une photo'}</button>
    ${g && (mienne || S.photo === 'non') ? '<button class="nu petit" data-p="google">Reprendre ma photo Google</button>' : ''}${photoProfil() ? '<button class="nu petit" data-p="retirer">Retirer</button>' : ''}</div><input type="file" accept="image/*" aria-label="Choisir une photo" hidden></div>`;
  const poser = p => { S.photo = p; sauver(); montrerPhoto(); }, f = $('input', el), b = k => $(`[data-p=${k}]`, el);
  b('choisir').onclick = () => f.click();
  f.onchange = async () => { if (f.files[0]) try { poser(await enPhoto(f.files[0])); dire('Photo enregistrée'); } catch (_) { dire('Ce fichier n’est pas une photo lisible'); } };
  if (b('google')) b('google').onclick = () => poser('');
  if (b('retirer')) b('retirer').onclick = () => poser(g ? 'non' : '');
}
function blocCompte(el) {
  const c = Compte.lire();
  el.innerHTML = c ? `<p><strong>${esc(c.email)}</strong><br><span class="${c.expire || compte.etat ? 'note' : 'doux'}">${esc(etatCompte(c))}</span></p><a class="bouton large" href="#/compte">Gérer mon compte</a>${Compte.config.courriel && c.verifie && !c.expire ? `
      <label class="bascule"><span><strong>Rhema m’écrit par e-mail</strong><span class="aide">Un verset pour t’encourager après quelques jours sans lecture, et un bravo pour 7 jours d’affilée, 30 jours ou plus.</span></span><input type="checkbox" role="switch" id="c-courriel" ${S.courriel === 'non' ? '' : 'checked'}></label><p class="note" id="c-courriel-souci" role="alert" hidden></p>` : ''}`
    : '<p>Avec un compte, tes notes, tes versets et ta progression te suivent si tu changes de téléphone.</p><a class="bouton principal large" href="#/compte">Créer mon compte ou me connecter</a>';
  if ($('#c-courriel', el)) $('#c-courriel', el).onchange = async e => {
    const b = e.target, p = $('#c-courriel-souci', el); b.disabled = true; p.hidden = true;
    try { await compte.choisirCourrier(b.checked); } catch (x) { b.checked = !b.checked; p.textContent = x.message; p.hidden = false; }
    b.disabled = false;
  };
}
const etatCompte = c => c.expire ? 'Reconnecte-toi pour continuer à synchroniser.' : !c.verifie ? 'Ton adresse e-mail reste à vérifier.' : compte.etat || (c.vu ? `Synchronisé le ${new Date(c.vu).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}` : 'Pas encore synchronisé.');

function vueCompte(mode = 'entrer') {
  if (!Compte.ouvert()) return aller('#/reglages');
  const c = Compte.lire(), retour = S.pret ? '#/reglages' : '#/bienvenue';
  const cadre = h => poser(`<div class="pile-l">${h.replace('</div>', '<p class="note" id="c-souci" role="alert" hidden></p></div>')}<a href="${retour}">${S.pret ? 'Retour aux réglages' : 'Plus tard'}</a></div>`, { actif: S.pret ? 'reglages' : null });
  const souci = t => { const p = $('#c-souci'); if (p) { p.textContent = t; p.hidden = !t; if (t) p.scrollIntoView({ block: 'nearest' }); } };
  // Un bouton à la fois, et l'erreur en clair.
  const faire = async (b, f) => { const bs = [...vue.querySelectorAll('button')]; bs.forEach(x => { x.disabled = true; }); souci(''); try { await f(); } catch (e) { souci(e.message); } finally { bs.forEach(x => { x.disabled = false; }); } };
  const sur = (a, f) => { const b = $(`[data-a=${a}]`); if (b) b.onclick = () => faire(b, f); };

  if (c && !c.verifie && !c.expire) {
    cadre(`<div class="pile"><h1>Vérifie ton adresse</h1><p>Un message est parti vers <strong>${esc(c.email)}</strong>. Ouvre le lien qu’il contient, puis reviens ici. Regarde aussi dans les courriers indésirables.</p></div>
      <div class="pile"><button class="principal large" data-a="fait">J’ai ouvert le lien</button><button class="large" data-a="renvoyer">Renvoyer le message</button><button class="nu" data-a="autre">Utiliser une autre adresse</button></div>`);
    sur('fait', async () => { if (await Compte.verifie()) await compte.entre(); else souci('Ton adresse n’est pas encore vérifiée. Ouvre le lien reçu, puis réessaie.'); });
    sur('renvoyer', async () => { await Compte.renvoyer(); dire('Message envoyé'); });
    sur('autre', async () => { Compte.quitter(); vueCompte('creer'); });
    return;
  }
  if (c && !c.expire && mode !== 'reconnecter') {
    cadre(`<div class="pile"><h1>Mon compte</h1>${avatar()}<p><strong>${esc(c.email)}</strong><br><span class="${compte.etat ? 'note' : 'doux'}">${esc(etatCompte(c))}</span></p></div>
      <div class="pile"><button class="large" data-a="maintenant">Synchroniser maintenant</button><button class="large" data-a="quitter">Me déconnecter de ce téléphone</button></div>
      ${blocVie()}<div class="pile"><button class="nu" data-a="supprimer">Supprimer mon compte</button></div>`);
    sur('maintenant', async () => { if (await compte.synchroniser(true)) { dire('Compte à jour'); vueCompte(); } else throw new Error(compte.etat || 'Réessaie dans un instant.'); });
    sur('quitter', async () => {
      if (!await confirmer('Me déconnecter', 'Tes notes restent dans ton compte et s’effacent de ce téléphone. Le blocage s’arrête aussi.', 'Me déconnecter')) return;
      if (!await compte.synchroniser(true)) throw new Error('Tes dernières notes ne sont pas encore dans ton compte. Vérifie Internet, puis réessaie.');
      effacerIci();
    });
    sur('supprimer', async () => {
      if (!Compte.recent()) { vueCompte('reconnecter'); return souci('Par sécurité, connecte-toi de nouveau avant de supprimer ton compte.'); }
      if (!await confirmer('Supprimer mon compte', 'Ton compte et tout ce qu’il contient sont effacés pour toujours. Tes notes restent seulement sur ce téléphone.', 'Supprimer pour toujours')) return;
      await Compte.supprimer(); dire('Compte supprimé'); aller('#/reglages');
    });
    return;
  }
  const creer = mode === 'creer' && !c;
  cadre(`<div class="pile"><h1>${c ? 'Reconnecte-toi' : creer ? 'Crée ton compte' : 'Ton compte'}</h1>
      <p>${c ? `Ce téléphone garde les notes de <strong>${esc(c.email)}</strong>.` : 'Tes notes, tes versets et ta progression te suivent si tu changes de téléphone. Ce qui est déjà ici sera ajouté à ton compte.'}</p>${Compte.config.courriel && !c ? '<p class="aide">Rhema t’écrira de temps en temps par e-mail pour t’encourager. Tu peux l’arrêter à tout moment dans les réglages.</p>' : ''}</div>
    ${Compte.config.google ? `<div class="pile">${N ? '<button class="principal large" data-a="google">Continuer avec Google</button>' : '<div id="c-google"></div>'}<p class="doux petit">Ou avec une adresse e-mail :</p></div>` : ''}
    <form class="pile" id="c-form"><label><span>Adresse e-mail</span><input type="email" id="c-email" autocomplete="email" required value="${esc(c?.email || '')}" ${c ? 'readonly' : ''}></label>
      <label><span>Mot de passe</span>${creer ? '<span class="aide">8 caractères au moins.</span>' : ''}<input type="password" id="c-mdp" autocomplete="${creer ? 'new-password' : 'current-password'}" required></label>
      <button class="large ${Compte.config.google ? '' : 'principal'}">${creer ? 'Créer mon compte' : 'Me connecter'}</button></form>
    <div class="pile">${c ? '' : `<button class="nu" data-a="mode">${creer ? 'J’ai déjà un compte' : 'Créer un compte avec une adresse e-mail'}</button>`}${creer ? '' : '<button class="nu" data-a="oublie">Mot de passe oublié</button>'}${c?.expire ? '<button class="nu" data-a="oter">Déconnecter ce compte de ce téléphone</button>' : ''}</div>
    ${blocVie()}`);
  $('#c-form').onsubmit = e => { e.preventDefault(); faire(null, async () => { await Compte[creer ? 'creer' : 'entrer']($('#c-email').value.trim(), $('#c-mdp').value); if (Compte.lire().verifie) await compte.entre(); else vueCompte(); }); };
  sur('mode', async () => vueCompte(creer ? 'entrer' : 'creer'));
  sur('oublie', async () => { const a = $('#c-email').value.trim(); if (!a) throw new Error('Écris d’abord ton adresse e-mail.'); await Compte.oublie(a); dire('Si ce compte existe, un message est parti'); });
  sur('oter', async () => { if (await confirmer('Déconnecter ce compte', 'Ce qui n’a pas encore été synchronisé sera perdu. Tu peux d’abord enregistrer une copie dans les réglages.', 'Déconnecter')) effacerIci(); });
  const avecGoogle = async j => { await Compte.google(j); await compte.entre(); };
  sur('google', async () => avecGoogle(await jetonGoogle()));
  if ($('#c-google')) boutonGoogle($('#c-google'), j => faire(null, () => avecGoogle(j))).catch(() => { if ($('#c-google')) $('#c-google').textContent = 'La connexion Google n’a pas pu se charger.'; });
}
const blocVie = () => '<details><summary>Où vont mes données ?</summary><p class="doux petit">Tes notes, ta progression, tes réponses à Rhema et la photo que tu choisis sont gardées en ligne par Google Firebase, en Europe. Les autres utilisateurs n’y ont pas accès. La personne qui gère Rhema pourrait techniquement les voir : n’y écris pas ce que tu ne confierais à personne. Le son de ta voix n’y est jamais. Tu peux tout supprimer quand tu veux. <a href="#/confidentialite">Tout lire sur la confidentialité</a></p></details>';
function effacerIci() {
  Compte.quitter(); compte.etat = ''; suivi = null;
  S = { ...JSON.parse(JSON.stringify(DEFAUT)), tuto: true, version: S.version };
  programmer(); appliquerTheme(); dire('Compte déconnecté'); aller('#/bienvenue');
}
function confirmer(titre, texte, oui) {
  return new Promise(ok => {
    feuille.innerHTML = `<div class="pile"><h2>${titre}</h2><p>${texte}</p><button class="principal large" data-r="oui">${oui}</button><button class="large" data-r="non">Annuler</button></div>`;
    let r = false; feuille.onclick = e => { const b = e.target.closest('[data-r]'); if (b) { r = b.dataset.r === 'oui'; feuille.close(); } };
    feuille.addEventListener('close', () => { feuille.onclick = null; ok(r); }, { once: true }); feuille.showModal();
  });
}
// Sur Android, la fenêtre Google du téléphone ; dans un navigateur, le bouton officiel de Google.
let attenteGoogle = null;
const jetonGoogle = () => new Promise((ok, ko) => { attenteGoogle = d => { attenteGoogle = null; d.jeton ? ok(d.jeton) : ko(new Error(d.annule ? '' : 'Google ne répond pas sur ce téléphone. Utilise ton adresse e-mail.')); }; N.google(Compte.config.google); });
async function boutonGoogle(el, suite) {
  if (!window.google?.accounts) await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = ok; s.onerror = ko; document.head.append(s); });
  google.accounts.id.initialize({ client_id: Compte.config.google, callback: r => suite(r.credential) });
  google.accounts.id.renderButton(el, { theme: 'outline', size: 'large', text: 'continue_with', locale: 'fr', width: Math.min(360, el.clientWidth || 320) });
}
