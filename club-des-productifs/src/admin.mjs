import { config } from './config.mjs';
import { requete, une } from './bd.mjs';
import { autorise, connecter, deconnecter, sessionValide, cheminInscription } from './securite.mjs';
import { DEVISES, FUSEAUX, lireMontant, depuisChampDate, versChampDate, texteCourt, slugifier, estUuid, normaliserTelephone, normaliserIban, montantDecimal, nomPays, dateHeure, journaliser } from './outils.mjs';
import * as ev from './evenements.mjs';
import * as ins from './inscriptions.mjs';
import { ErreurPaiement, MOYENS } from './prestataires.mjs';
import { REGLAGES, lireReglages, ecrireReglage, reglagesManquants } from './reglages.mjs';
import * as vue from './vues/admin.mjs';
import { pageHtml, rediriger, lireCookies, formulaire, ajouterCookie } from './http.mjs';

const COOKIE = 'cdp_admin';
const FUSEAU_ADMIN = 'Europe/Paris';
const noter = (action, objet, detail = '') => requete('INSERT INTO journal (auteur, action, objet, detail) VALUES ($1,$2,$3,$4)', [config().adminIdentifiant, action, objet, detail]);
const estConnecte = (req) => sessionValide(lireCookies(req)[COOKIE]);

// Messages affichés après une action : seule une clé connue circule dans l'adresse.
const MESSAGES = {
  enregistre: 'Modifications enregistrées.', cree: 'Événement créé en brouillon. Complétez-le puis publiez-le.', duplique: 'Copie créée en brouillon, avec sa propre adresse. Choisissez une nouvelle date.',
  publier: 'Événement publié. Son lien peut être partagé.', depublier: 'Événement dépublié : la page n’est plus visible.', cloturer: 'Inscriptions closes.', archiver: 'Événement archivé. L’historique est conservé.',
  annulee: 'Inscription annulée, la place est libérée. Pensez à retirer la personne du groupe WhatsApp.', remboursee: 'Remboursement demandé au prestataire. Pensez à retirer la personne du groupe WhatsApp.',
  virement: 'Virement reçu : l’inscription est confirmée. Prévenez la personne avec le bouton WhatsApp.', rendu: 'Remboursement noté, la place est libérée. Pensez à retirer la personne du groupe WhatsApp.',
  verifiee: 'État du paiement vérifié auprès du prestataire.', anonymisee: 'Identité effacée.',
};
const ERREURS = { complet: 'La place avait été rendue et l’événement est maintenant complet. Ajoutez une place à l’événement puis confirmez, ou renvoyez le virement.', action: 'Cette action n’est pas possible dans l’état actuel.', prestataire: 'Le prestataire de paiement n’a pas accepté la demande. Rien n’a été modifié : réessayez ou consultez son tableau de bord.' };
const lireMessage = (url) => {
  const ok = MESSAGES[url.searchParams.get('ok')], err = ERREURS[url.searchParams.get('erreur')];
  return err ? { texte: err, erreur: true } : ok ? { texte: ok } : null;
};

// --- Images : type vérifié sur le contenu, pas sur le nom du fichier ----------------------------
async function enregistrerImage(fichier) {
  if (!(fichier instanceof File) || fichier.size === 0) return { vide: true };
  if (fichier.size > 4 * 1024 * 1024) return { erreur: 'L’image dépasse 4 Mo. Choisissez une image plus légère.' };
  const o = Buffer.from(await fichier.arrayBuffer());
  const mime = o.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ? 'image/jpeg'
    : o.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? 'image/png'
    : o.toString('latin1', 0, 4) === 'RIFF' && o.toString('latin1', 8, 12) === 'WEBP' ? 'image/webp' : null;
  if (!mime) return { erreur: 'Ce fichier n’est pas une image JPEG, PNG ou WebP.' };
  return { chemin: `/media/${(await une('INSERT INTO images (mime, contenu) VALUES ($1,$2) RETURNING id', [mime, o])).id}` };
}
export function lienWhatsAppValide(t) {
  try {
    const u = new URL(t);
    return u.protocol === 'https:' && ((u.hostname === 'chat.whatsapp.com' && u.pathname.length > 8) || (/^(www\.)?whatsapp\.com$/.test(u.hostname) && u.pathname.startsWith('/channel/')));
  } catch { return false; }
}

// --- Événements ----------------------------------------------------------------------------------
async function lireEvenement(f, avant) {
  const err = {}, t = (k, n) => texteCourt(f.get(k), n), long = (k, n) => String(f.get(k) ?? '').replace(/\r/g, '').trim().slice(0, n);
  const choix = (k, liste, defaut) => (Object.keys(liste).includes(f.get(k)) ? f.get(k) : defaut);
  const fuseau = choix('fuseau', FUSEAUX, FUSEAU_ADMIN), devise = choix('devise', DEVISES, 'EUR');
  const date = (k, nom) => {
    const x = String(f.get(k) ?? ''); if (!x) return null;
    const d = depuisChampDate(x, fuseau); if (!d) err[k] = `${nom} : date non reconnue.`;
    return d;
  };
  const d = {
    titre: t('titre', 120), slug: slugifier(t('slug', 80)), accroche: t('accroche', 200), description: long('description', 10_000), objectifs: long('objectifs', 3000),
    type: choix('type', ev.TYPES, 'masterclass'), format: choix('format', ev.FORMATS, 'en_ligne'), lieu: t('lieu', 200), fuseau, devise,
    debut: date('debut', 'Début'), fin: date('fin', 'Fin'), cloture_inscriptions: date('cloture_inscriptions', 'Clôture'),
    prix: 0, capacite: null, lien_whatsapp: t('lien_whatsapp', 300), visuel: avant?.visuel ?? '',
    demander_pays: f.get('demander_pays') === 'oui', demander_difficulte: f.get('demander_difficulte') === 'oui', choix_difficulte: long('choix_difficulte', 2000),
  };
  if (!d.titre) err.titre = 'Donnez un titre à l’événement.';
  if (d.fin && d.debut && d.fin <= d.debut) err.fin = 'La fin doit être après le début.';
  if (d.cloture_inscriptions && d.fin && d.cloture_inscriptions > d.fin) err.cloture_inscriptions = 'La clôture doit être avant la fin de l’événement.';
  const prix = lireMontant(t('prix', 15), devise);
  if (prix === null) err.prix = 'Indiquez un montant, par exemple 15 ou 15,50.';
  else if (prix > 0 && prix < lireMontant(['XAF', 'XOF'].includes(devise) ? '500' : '1', devise)) err.prix = 'Ce montant est trop faible pour un paiement en ligne.';
  else d.prix = prix;
  const cap = t('capacite', 6);
  if (cap) { if (/^[1-9]\d{0,5}$/.test(cap)) d.capacite = Number(cap); else err.capacite = 'Indiquez un nombre de places, ou laissez vide.'; }
  if (d.lien_whatsapp && !lienWhatsAppValide(d.lien_whatsapp)) err.lien_whatsapp = 'Collez un lien d’invitation qui commence par https://chat.whatsapp.com/';
  if (vue.VISUELS.some(([c]) => c === f.get('visuel')) || f.get('visuel') === '') d.visuel = f.get('visuel');
  const img = await enregistrerImage(f.get('image'));
  if (img.erreur) err.image = img.erreur; else if (img.chemin) d.visuel = img.chemin;
  if (avant && ['publie', 'cloture'].includes(avant.statut) && !Object.keys(err).length) {
    const m = ev.manques({ ...d, virement_actif: avant.virement_actif });
    if (m.length) err.general = `Cet événement est en ligne, il ne peut pas rester sans : ${m.join(', ')}.`;
  }
  // Les champs tels que saisis, pour les réafficher en cas d'erreur.
  const saisie = { ...d, ...Object.fromEntries(['prix', 'capacite', 'debut', 'fin', 'cloture_inscriptions'].map((k) => [`${k}_saisi`, String(f.get(k) ?? '')])) };
  return { d, err, saisie };
}

async function routeEvenements(req, s, url) {
  const POST = req.method === 'POST';
  if (!s.length) return pageHtml(vue.listeEvenements({ evenements: await ev.tous(), url: config().urlSite, message: lireMessage(url) }));
  if (s[0] === 'nouveau') {
    if (!POST) return pageHtml(vue.editer({ e: vue.VIDE }));
    const { d, err, saisie } = await lireEvenement(await formulaire(req), null);
    if (Object.keys(err).length) return pageHtml(vue.editer({ e: saisie, erreurs: err }), 422);
    const e = await ev.creer(d); await noter('Événement créé', e.id, e.titre);
    return rediriger(`/admin/evenements/${e.id}?ok=cree`);
  }
  const e = estUuid(s[0]) && await ev.parId(s[0]);
  if (!e) return null;
  if (!POST) return s.length === 1 ? pageHtml(vue.editer({ e, url: config().urlSite, message: lireMessage(url) })) : null;
  if (s.length === 1) {
    const { d, err, saisie } = await lireEvenement(await formulaire(req), e);
    if (Object.keys(err).length) return pageHtml(vue.editer({ e: { ...e, ...saisie, slug: e.premiere_publication ? e.slug : d.slug }, erreurs: err, url: config().urlSite }), 422);
    await ev.modifier(e.id, d); await noter('Événement modifié', e.id, d.titre);
    return rediriger(`/admin/evenements/${e.id}?ok=enregistre`);
  }
  if (s[1] === 'dupliquer') { const c = await ev.dupliquer(e.id); await noter('Événement dupliqué', c.id, `depuis ${e.slug}`); return rediriger(`/admin/evenements/${c.id}?ok=duplique`); }
  if (ev.actionsPossibles(e).includes(s[1])) {
    const r = await ev.changerStatut(e.id, s[1]);
    if (r.erreur) return pageHtml(vue.editer({ e, url: config().urlSite, message: { texte: r.erreur, erreur: true } }), 409);
    await noter(`Statut : ${ev.STATUTS[r.statut]}`, e.id, e.titre);
    return rediriger(`/admin/evenements/${e.id}?ok=${s[1]}`);
  }
  return rediriger(`/admin/evenements/${e.id}?erreur=action`);
}

// --- Inscriptions ----------------------------------------------------------------------------------
const PERIODES = { mois: 'Ce mois-ci', '30j': '30 derniers jours', trimestre: 'Ce trimestre', annee: 'Cette année', tout: 'Depuis le début' };
function periode(cle) {
  if (cle === 'tout') return null;
  if (cle === '30j') return new Date(Date.now() - 30 * 86400_000);
  const [a, m] = versChampDate(new Date(), FUSEAU_ADMIN).split('-').map(Number);
  const mois = cle === 'annee' ? 1 : cle === 'trimestre' ? Math.floor((m - 1) / 3) * 3 + 1 : m;
  return depuisChampDate(`${a}-${String(mois).padStart(2, '0')}-01T00:00`, FUSEAU_ADMIN);
}
const lirePeriode = (url, defaut) => (Object.hasOwn(PERIODES, url.searchParams.get('periode') ?? '') ? url.searchParams.get('periode') : defaut);

function filtresInscriptions(url) {
  const q = url.searchParams, dans = (k, l) => (Object.hasOwn(l, q.get(k) ?? '') ? q.get(k) : '');
  const f = { evenement: estUuid(q.get('evenement')) ? q.get('evenement') : '', statut: dans('statut', ins.STATUTS_INSCRIPTION), paiement: dans('paiement', ins.STATUTS_PAIEMENT), actualites: q.get('actualites') === 'oui' ? 'oui' : '', recherche: texteCourt(q.get('recherche'), 80), periode: lirePeriode(url, 'tout') };
  const ou = [], p = [], ajout = (sql, v) => { p.push(v); ou.push(sql.replaceAll('?', `$${p.length}`)); };
  if (f.evenement) ajout('i.evenement_id = ?', f.evenement);
  if (f.statut) ajout('i.statut = ?', f.statut);
  if (f.paiement) ajout('i.statut_paiement = ?', f.paiement);
  if (f.actualites) ou.push('i.accord_actualites');
  const d = periode(f.periode); if (d) ajout('i.cree_le >= ?', d);
  if (f.recherche) {
    const chiffres = f.recherche.replace(/\D/g, '').replace(/^0+/, '');
    const motif = `%${f.recherche.replace(/[\\%_]/g, '\\$&')}%`;
    ajout(`(i.prenom || ' ' || i.nom ILIKE ? OR i.nom || ' ' || i.prenom ILIKE ? OR i.reference ILIKE ?${chiffres.length >= 4 && !/[a-z]/i.test(f.recherche) ? ` OR i.telephone LIKE '%${chiffres}%'` : ''})`, motif);
  }
  return { f, sql: `FROM inscriptions i JOIN evenements e ON e.id = i.evenement_id ${ou.length ? `WHERE ${ou.join(' AND ')}` : ''}`, p };
}

// Excel exécute une cellule qui commence par = + - @ : on la neutralise.
const cellule = (v) => { let s = v == null ? '' : String(v); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
async function exporter(url) {
  const { sql, p } = filtresInscriptions(url);
  const l = await requete(`SELECT i.*, e.titre, e.slug, e.debut, e.fuseau, (SELECT sum(rembourse) FROM paiements x WHERE x.inscription_id = i.id)::int AS rembourse,
    (SELECT max(encaisse_le) FROM paiements x WHERE x.inscription_id = i.id) AS encaisse_le,
    (SELECT prestataire FROM paiements x WHERE x.inscription_id = i.id ORDER BY (encaisse_le IS NULL), tentative DESC LIMIT 1) AS moyen ${sql} ORDER BY i.cree_le DESC`, p);
  const entetes = ['Référence', 'Événement', 'Date de l’événement', 'Prénom', 'Nom', 'Téléphone WhatsApp', 'Pays', 'Difficulté principale', 'Accord actualités', 'Statut', 'Paiement', 'Montant', 'Remboursé', 'Devise', 'Payé le', 'Inscrit le', 'Moyen de paiement'];
  const corps = l.map((i) => [i.reference, i.titre, i.debut ? dateHeure(i.debut, i.fuseau) : '', i.prenom, i.nom, i.anonymisee_le ? '' : i.telephone.replace(/^\+/, '00'), nomPays(i.pays), i.difficulte, i.accord_actualites ? 'Oui' : 'Non',
    ins.STATUTS_INSCRIPTION[i.statut], ins.STATUTS_PAIEMENT[i.statut_paiement], montantDecimal(i.montant, i.devise), montantDecimal(i.rembourse ?? 0, i.devise), i.montant ? i.devise : '', i.encaisse_le ? dateHeure(i.encaisse_le) : '', dateHeure(i.cree_le), MOYENS[i.moyen] ?? '']);
  await noter('Export des inscriptions', null, `${l.length} lignes`);
  // BOM + point-virgule : Excel en français ouvre le fichier directement en colonnes.
  return new Response('\ufeff' + [entetes, ...corps].map((r) => r.map(cellule).join(';')).join('\r\n') + '\r\n', {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="inscriptions-${versChampDate(new Date(), FUSEAU_ADMIN).slice(0, 10)}.csv"` } });
}

const PAR_PAGE = 50;
async function routeInscriptions(req, s, url) {
  if (!s.length) {
    const { f, sql, p } = filtresInscriptions(url), n = Math.max(1, Number.parseInt(url.searchParams.get('page'), 10) || 1);
    const [{ total }] = await requete(`SELECT count(*)::int AS total ${sql}`, p);
    const liste = await requete(`SELECT i.*, e.titre ${sql} ORDER BY i.cree_le DESC, i.id LIMIT ${PAR_PAGE} OFFSET ${(n - 1) * PAR_PAGE}`, p);
    return pageHtml(vue.listeInscriptions({ liste, total, page: n, pages: Math.ceil(total / PAR_PAGE), f, evenements: await ev.tous(), periodes: PERIODES }));
  }
  if (s[0] === 'export.csv') return exporter(url);
  const i = await ins.inscriptionParId(s[0]);
  if (!i) return null;
  const ici = `/admin/inscriptions/${i.id}`;
  if (req.method !== 'POST') {
    if (s.length > 1) return null;
    return pageHtml(vue.detailInscription({ i, e: await ev.parId(i.evenement_id), paiements: await requete('SELECT * FROM paiements WHERE inscription_id = $1 ORDER BY tentative DESC', [i.id]),
      journal: await requete('SELECT * FROM journal WHERE objet = $1 ORDER BY quand DESC LIMIT 20', [i.id]), lien: config().urlSite + cheminInscription(i), message: lireMessage(url) }));
  }
  try {
    if (s[1] === 'annuler') { if (!(await ins.annuler(i.id))) return rediriger(`${ici}?erreur=action`); await noter('Inscription annulée', i.id); return rediriger(`${ici}?ok=annulee`); }
    if (s[1] === 'virement-recu') {
      const x = await ins.confirmerVirement(i.id);
      if (x !== 'confirmee') return rediriger(`${ici}?erreur=${x ?? 'action'}`);
      await noter('Virement reçu', i.id); return rediriger(`${ici}?ok=virement`);
    }
    if (s[1] === 'verifier') { await ins.verifierPaiement(i.id); return rediriger(`${ici}?ok=verifiee`); }
    if (s[1] === 'rembourser') {
      const id = (await formulaire(req)).get('paiement');
      const p = await une('SELECT prestataire FROM paiements WHERE id::text = $1 AND inscription_id = $2', [id, i.id]);
      if (!p || !(await ins.rembourser(id))) return rediriger(`${ici}?erreur=action`);
      await noter('Paiement remboursé', i.id); return rediriger(`${ici}?ok=${p.prestataire === 'virement' ? 'rendu' : 'remboursee'}`);
    }
    if (s[1] === 'anonymiser') {
      if (i.statut === 'en_attente' || !(await ins.anonymiser(i.id))) return rediriger(`${ici}?erreur=action`);
      await noter('Identité effacée', i.id); return rediriger(`${ici}?ok=anonymisee`);
    }
  } catch (x) {
    if (!(x instanceof ErreurPaiement)) throw x;
    journaliser('erreur', { ou: 'admin', inscription: i.id, message: x.message });
    return rediriger(`${ici}?erreur=prestataire`);
  }
  return null;
}

// --- Tableau de bord ---------------------------------------------------------------------------------
async function tableau(url) {
  const cle = lirePeriode(url, 'mois'), depuis = periode(cle) ?? new Date(0), mois = periode('mois');
  const [compte] = await requete(`SELECT count(*)::int AS total, count(*) FILTER (WHERE statut = 'confirmee')::int AS confirmees, count(*) FILTER (WHERE statut = 'en_attente')::int AS attente,
    count(*) FILTER (WHERE statut = 'annulee')::int AS annulees FROM inscriptions WHERE cree_le >= $1`, [depuis]);
  const argent = await requete(`SELECT devise, count(*) FILTER (WHERE encaisse_le >= $1)::int AS payees, coalesce(sum(montant) FILTER (WHERE encaisse_le >= $1), 0)::int AS encaisse,
    coalesce(sum(rembourse) FILTER (WHERE rembourse_le >= $1), 0)::int AS rembourse FROM paiements WHERE encaisse_le IS NOT NULL GROUP BY devise ORDER BY devise = 'EUR' DESC, devise`, [depuis]);
  const [{ euros }] = await requete(`SELECT (coalesce(sum(montant) FILTER (WHERE encaisse_le >= $1), 0) - coalesce(sum(rembourse) FILTER (WHERE rembourse_le >= $1), 0))::int AS euros FROM paiements WHERE devise = 'EUR'`, [mois]);
  const parEvenement = await requete(`SELECT e.id, e.titre, e.debut, e.fuseau, e.capacite, e.statut, e.devise, count(i.*)::int AS total, count(i.*) FILTER (WHERE i.statut = 'confirmee')::int AS confirmees,
      count(i.*) FILTER (WHERE i.statut = 'en_attente')::int AS attente, count(i.*) FILTER (WHERE i.statut = 'annulee')::int AS annulees,
      (SELECT coalesce(sum(p.montant - p.rembourse), 0)::int FROM paiements p JOIN inscriptions x ON x.id = p.inscription_id WHERE x.evenement_id = e.id AND p.encaisse_le >= $1 AND p.devise = e.devise) AS net
    FROM evenements e LEFT JOIN inscriptions i ON i.evenement_id = e.id AND i.cree_le >= $1 WHERE e.statut <> 'brouillon' GROUP BY e.id ORDER BY (e.statut = 'archive'), e.debut DESC NULLS LAST LIMIT 30`, [depuis]);
  const alertes = await requete(`SELECT p.a_traiter, p.montant, p.devise, i.id, i.prenom, i.nom, e.titre FROM paiements p JOIN inscriptions i ON i.id = p.inscription_id JOIN evenements e ON e.id = i.evenement_id
    WHERE p.a_traiter IS NOT NULL AND p.statut = 'paye' ORDER BY p.encaisse_le DESC`);
  const virements = await requete(`SELECT p.montant, p.devise, p.annonce_le, p.session_expire_le, i.id, i.prenom, i.nom, i.reference, e.titre FROM paiements p JOIN inscriptions i ON i.id = p.inscription_id JOIN evenements e ON e.id = i.evenement_id
    WHERE p.prestataire = 'virement' AND p.statut = 'en_attente' AND i.statut = 'en_attente' ORDER BY p.annonce_le NULLS LAST, p.cree_le LIMIT 100`);
  const r = await lireReglages();
  return pageHtml(vue.tableauDeBord({ virements, virementActif: !!(r.virement_wero || r.virement_whatsapp || r.virement_iban), cle, periodes: PERIODES, compte, argent, parEvenement, alertes, objectif: Number(r.objectif_mensuel) || 0, euros, manquants: reglagesManquants(r), prestataire: config().prestataire,
    webhookAbsent: config().prestataire === 'stripe' && !config().stripe.secretWebhook }));
}

async function routeReglages(req, url) {
  if (req.method !== 'POST') return pageHtml(vue.reglages({ r: await lireReglages(), message: lireMessage(url) }));
  const f = await formulaire(req), r = await lireReglages(), err = {};
  for (const [cle, d] of Object.entries(REGLAGES)) {
    if (d.type === 'image') {
      const img = await enregistrerImage(f.get(cle));
      if (img.erreur) err[cle] = img.erreur; else if (img.chemin) r[cle] = img.chemin; else if (f.get(`${cle}_retirer`) === 'oui') r[cle] = '';
      continue;
    }
    let v = d.long ? String(f.get(cle) ?? '').replace(/\r/g, '').trim().slice(0, 8000) : texteCourt(f.get(cle), 300);
    if (v && d.type === 'url') { try { if (new URL(v).protocol !== 'https:') throw 0; } catch { err[cle] = 'Collez une adresse complète qui commence par https://'; } }
    if (v && d.type === 'number' && !/^\d{1,6}$/.test(v)) err[cle] = 'Indiquez un nombre entier.';
    if (v && d.type === 'email' && !/^\S+@\S+\.\S+$/.test(v)) err[cle] = 'Cette adresse e-mail n’est pas valide.';
    if (v && d.type === 'tel') { const n = normaliserTelephone(v, 'FR'); if (n) v = n; else err[cle] = 'Indiquez le numéro au format international, avec le +.'; }
    if (v && d.type === 'iban') { const n = normaliserIban(v); if (n) v = n; else err[cle] = 'Cet IBAN n’est pas valide. Recopiez-le exactement depuis votre RIB.'; }
    if (v && d.type === 'bic') { v = v.replace(/\s/g, '').toUpperCase(); if (!/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(v)) err[cle] = 'Un BIC compte 8 ou 11 caractères.'; }
    r[cle] = v;
  }
  if (Object.keys(err).length) return pageHtml(vue.reglages({ r, erreurs: err }), 422);
  for (const cle of Object.keys(REGLAGES)) await ecrireReglage(cle, r[cle]);
  await noter('Réglages modifiés', null);
  return rediriger('/admin/reglages?ok=enregistre');
}

async function connexion(req, ip) {
  if (req.method !== 'POST') return (await estConnecte(req)) ? rediriger('/admin') : pageHtml(vue.connexion({}));
  if (!(await autorise('connexion', ip, 8, 15)) || !(await autorise('connexion', 'global', 60, 15))) return pageHtml(vue.connexion({ erreur: 'Trop de tentatives. Patientez 15 minutes.' }), 429);
  const f = await formulaire(req), jeton = await connecter(f.get('identifiant') ?? '', f.get('mot_de_passe') ?? '');
  if (!jeton) { journaliser('alerte', { evenement: 'connexion_refusee' }); return pageHtml(vue.connexion({ erreur: 'Identifiant ou mot de passe incorrect.' }), 401); }
  await noter('Connexion', null);
  return ajouterCookie(rediriger('/admin'), req, COOKIE, jeton, 12 * 3600);
}

async function router(req, s, url, ip) {
  if (s[0] === 'connexion') return connexion(req, ip);
  if (!(await estConnecte(req))) return req.method === 'GET' ? rediriger('/admin/connexion') : new Response('Connexion requise', { status: 401 });
  if (s[0] === 'deconnexion' && req.method === 'POST') { await deconnecter(lireCookies(req)[COOKIE]); return ajouterCookie(rediriger('/admin/connexion'), req, COOKIE, '', 0); }
  const rep = !s.length ? await tableau(url) : s[0] === 'evenements' ? await routeEvenements(req, s.slice(1), url) : s[0] === 'inscriptions' ? await routeInscriptions(req, s.slice(1), url)
    : s[0] === 'reglages' && s.length === 1 ? await routeReglages(req, url) : null;
  return rep ?? pageHtml(vue.introuvable(), 404);
}
export const admin = { router, estConnecte };
