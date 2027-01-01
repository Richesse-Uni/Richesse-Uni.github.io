import { requete, une, transaction } from './bd.mjs';
import { config } from './config.mjs';
import { cheminInscription, jetonInscription, egal, nouvelleReference } from './securite.mjs';
import { parId, etatPublic, placesRestantes } from './evenements.mjs';
import { prestataire } from './prestataires.mjs';
import { estUuid, journaliser } from './outils.mjs';

export const STATUTS_INSCRIPTION = { en_attente: 'En attente', confirmee: 'Confirmée', annulee: 'Annulée' };
export const STATUTS_PAIEMENT = { sans_objet: 'Gratuit', en_attente: 'En attente', paye: 'Payé', refuse: 'Refusé', expire: 'Expiré', rembourse: 'Remboursé' };

export const inscriptionParId = (id, c) => (estUuid(id) ? une('SELECT * FROM inscriptions WHERE id = $1', [id], c) : null);
/** Une réservation que son titulaire peut reprendre : paiement non abouti, jamais annulée par l'administration. */
export const reprenable = (i) => i.montant > 0 && (i.statut === 'en_attente' || (i.statut === 'annulee' && i.statut_paiement === 'expire' && !i.annulation_definitive));
export const reservationActive = (i) => i.statut === 'en_attente' && i.reservation_jusqua > new Date();

export async function parLienPrive(id, jeton) {
  const i = await inscriptionParId(id);
  return i && egal(jeton, jetonInscription(i)) ? i : null;
}

// Toutes les écritures verrouillent d'abord l'événement : les demandes simultanées passent une par une.
const verrouillerEvenement = async (id, c) => {
  await requete('SELECT 1 FROM evenements WHERE id = $1 FOR UPDATE', [id], c);
  return parId(id, c);
};

/**
 * Inscrit une personne. Issues possibles :
 *   confirmee | a_payer | deja_confirmee | complet | ferme
 */
export async function inscrire(evenementId, d) {
  // Une réservation échue a peut-être été payée sans que la notification nous parvienne : on vérifie d'abord.
  const ancienne = await une(`SELECT id FROM inscriptions WHERE evenement_id = $1 AND telephone = $2 AND statut = 'en_attente'
    AND reservation_jusqua < now()`, [evenementId, d.telephone]);
  if (ancienne) await verifierPaiement(ancienne.id);
  return enregistrerInscription(evenementId, d);
}
const enregistrerInscription = (evenementId, d) => transaction(async (c) => {
  const ev = await verrouillerEvenement(evenementId, c);
  const etat = ev ? etatPublic(ev) : 'invisible';
  const existante = ev && await une('SELECT * FROM inscriptions WHERE evenement_id = $1 AND telephone = $2', [ev.id, d.telephone], c);
  if (existante?.statut === 'confirmee') return { issue: 'deja_confirmee', inscription: existante, ev };
  if (existante && reservationActive(existante)) return { issue: 'a_payer', inscription: existante, ev, reprise: true };
  if (etat === 'complet') return { issue: 'complet', ev };
  if (etat !== 'ouvert') return { issue: 'ferme', ev };

  const gratuit = ev.prix === 0;
  const valeurs = [ev.id, nouvelleReference(), d.prenom, d.nom, d.telephone, d.pays || null, d.difficulte || null, !!d.accord_actualites,
    gratuit ? 'confirmee' : 'en_attente', gratuit ? 'sans_objet' : 'en_attente', ev.prix, ev.devise,
    gratuit ? null : new Date(Date.now() + config().minutesReservation * 60_000)];
  // Le numéro a déjà servi mais l'inscription n'est plus active : on la réutilise, avec un nouveau lien privé.
  const inscription = await une(
    `INSERT INTO inscriptions (evenement_id, reference, prenom, nom, telephone, pays, difficulte, accord_actualites, accord_actualites_le,
       statut, statut_paiement, montant, devise, reservation_jusqua, confirmee_le)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8, CASE WHEN $8 THEN now() END, $9,$10,$11,$12,$13, CASE WHEN $9 = 'confirmee' THEN now() END)
     ON CONFLICT (evenement_id, telephone) DO UPDATE SET reference = excluded.reference, version_acces = inscriptions.version_acces + 1,
       prenom = excluded.prenom, nom = excluded.nom, pays = excluded.pays, difficulte = excluded.difficulte,
       accord_actualites = excluded.accord_actualites, accord_actualites_le = excluded.accord_actualites_le,
       statut = excluded.statut, statut_paiement = excluded.statut_paiement, montant = excluded.montant, devise = excluded.devise,
       reservation_jusqua = excluded.reservation_jusqua, confirmee_le = excluded.confirmee_le, annulee_le = NULL, annulation_definitive = false
     RETURNING *`, valeurs, c);
  return { issue: gratuit ? 'confirmee' : 'a_payer', inscription, ev };
});

export const derniereTentative = (id, c) => une('SELECT * FROM paiements WHERE inscription_id = $1 ORDER BY tentative DESC LIMIT 1', [id], c);

/** Demande au prestataire où en est le paiement, et applique la réponse. */
export async function verifierPaiement(inscriptionId) {
  const p = await derniereTentative(inscriptionId);
  if (p?.session && ['en_attente', 'expire'].includes(p.statut)) await appliquerEtat(p, await prestataire(p.prestataire).lire(p.session));
  return inscriptionParId(inscriptionId);
}
async function appliquerEtat(p, s) {
  if (s.etat === 'payee') await enregistrerPaye({ session: p.session, ...s });
  else if (s.etat === 'expiree') await enregistrerExpire(p.session);
}

/**
 * Ouvre (ou rouvre) la page de paiement d'une réservation. Une seule page de paiement est
 * utilisable à la fois : c'est ce qui évite un double encaissement.
 * Issues : { url } | { confirmee: true } | { complet: true } | { ferme: true }
 */
export async function ouvrirPaiement(inscriptionId) {
  prestataire(); // sans paiement par carte, rien à ouvrir
  const avant = await derniereTentative(inscriptionId);
  const quasiExpiree = avant && avant.session_expire_le - Date.now() < 2 * 60_000;
  if (avant?.session && avant.statut === 'en_attente') {
    const pr = prestataire(avant.prestataire);
    let s = await pr.lire(avant.session);
    if (s.etat === 'ouverte' && quasiExpiree) s = await pr.expirer(avant.session);
    await appliquerEtat(avant, s);
  }

  const r = await transaction(async (c) => {
    const { evenement_id } = await une('SELECT evenement_id FROM inscriptions WHERE id = $1', [inscriptionId], c);
    const ev = await verrouillerEvenement(evenement_id, c);
    const i = await inscriptionParId(inscriptionId, c);
    if (i.statut === 'confirmee') return { confirmee: true };
    if (!reprenable(i)) return { ferme: true };
    const p = await derniereTentative(i.id, c);
    if (p?.statut === 'en_attente') {
      if (p.session) return { url: p.url };
      if (p.prestataire !== 'virement' && Date.now() - p.cree_le < 45_000) return { paiement: p, i, ev }; // ouverture en cours : même clé, même page
      await requete(`UPDATE paiements SET statut = 'expire' WHERE id = $1`, [p.id], c); // page jamais transmise au participant
    }
    if (!reservationActive(i)) {
      const etat = etatPublic(ev);
      if (etat === 'complet') return { complet: true };
      if (etat !== 'ouvert') return { ferme: true };
    }
    const nouveau = await une(
      `INSERT INTO paiements (inscription_id, tentative, prestataire, montant, devise, session_expire_le)
       VALUES ($1,$2,$3,$4,$5, now() + make_interval(mins => $6)) RETURNING *`,
      [i.id, i.tentative + 1, config().prestataire, i.montant, i.devise, config().minutesSession], c);
    await requete(`UPDATE inscriptions SET tentative = tentative + 1, statut = 'en_attente', statut_paiement = 'en_attente', annulee_le = NULL,
      reservation_jusqua = now() + make_interval(mins => $2) WHERE id = $1`, [i.id, config().minutesReservation], c);
    return { paiement: nouveau, i, ev };
  });
  if (!r.paiement) return r;

  const { session, url } = await prestataire(r.paiement.prestataire).creer({
    paiement: r.paiement, titre: r.ev.titre,
    succes: `${config().urlSite}${cheminInscription(r.i)}?retour=paiement`,
    // Sans lien privé : abandonner ne doit donner aucun accès.
    abandon: `${config().urlSite}/evenements/${r.ev.slug}?paiement=abandonne`,
  });
  await requete('UPDATE paiements SET session = $2, url = $3 WHERE id = $1', [r.paiement.id, session, url]);
  return { url };
}

/** Paiement prouvé par le prestataire. Peut être appelé plusieurs fois sans effet supplémentaire. */
export const enregistrerPaye = ({ session, paiementExterne, montant, devise }) => transaction(async (c) => {
  const lien = await une('SELECT i.evenement_id FROM paiements p JOIN inscriptions i ON i.id = p.inscription_id WHERE p.session = $1', [session], c);
  if (!lien) return false;
  const ev = await verrouillerEvenement(lien.evenement_id, c);
  const p = await une('SELECT * FROM paiements WHERE session = $1', [session], c);
  if (p.encaisse_le) return false;
  const i = await inscriptionParId(p.inscription_id, c);
  let anomalie = null;
  if (montant !== p.montant || devise !== p.devise) anomalie = 'Le montant encaissé ne correspond pas au tarif : à vérifier.';
  else if (i.statut === 'confirmee') anomalie = 'Deuxième paiement pour une inscription déjà confirmée : à rembourser.';
  else if (!reprenable(i)) anomalie = 'Paiement reçu après l’annulation de l’inscription : à rembourser.';
  else if (!reservationActive(i) && placesRestantes(ev) < 1) anomalie = 'Paiement reçu alors que l’événement est complet : à rembourser.';
  await requete(`UPDATE paiements SET statut = 'paye', encaisse_le = now(), paiement_externe = $2, montant = $3, devise = $4, a_traiter = $5 WHERE id = $1`,
    [p.id, paiementExterne, montant, devise, anomalie], c);
  if (!anomalie) await requete(`UPDATE inscriptions SET statut = 'confirmee', statut_paiement = 'paye', confirmee_le = now(), annulee_le = NULL,
    reservation_jusqua = NULL WHERE id = $1`, [i.id], c);
  if (!anomalie) await fermerVirements(i.id, c);
  journaliser(anomalie ? 'alerte' : 'info', { evenement: 'paiement_recu', inscription: i.id, anomalie });
  return true;
});

// --- Virement : le site ne voit pas le compte bancaire, c'est l'administration qui confirme la réception ---
const fermerVirements = (id, c) => requete(`UPDATE paiements SET statut = 'expire' WHERE inscription_id = $1 AND statut = 'en_attente' AND session IS NULL`, [id], c);
const fermerPageCarte = async (id) => {
  const p = await derniereTentative(id);
  if (p?.session && p.statut === 'en_attente') await appliquerEtat(p, await prestataire(p.prestataire).expirer(p.session));
};
const verrouillerInscription = async (id, c) => {
  const { evenement_id } = await une('SELECT evenement_id FROM inscriptions WHERE id = $1', [id], c);
  const ev = await verrouillerEvenement(evenement_id, c);
  return { ev, i: await inscriptionParId(id, c) };
};

/** Tient la place le temps du virement. Issues : { attente } | { confirmee } | { complet } | { ferme } */
export async function choisirVirement(inscriptionId, jours) {
  await fermerPageCarte(inscriptionId); // un seul moyen de paiement ouvert à la fois
  return transaction(async (c) => {
    const { ev, i } = await verrouillerInscription(inscriptionId, c);
    if (i.statut === 'confirmee') return { confirmee: true };
    if (!reprenable(i) || i.devise !== 'EUR' || !ev.virement_actif) return { ferme: true };
    const p = await derniereTentative(i.id, c);
    if (p?.prestataire === 'virement' && p.statut === 'en_attente' && p.session_expire_le > new Date()) return { attente: true };
    if (!reservationActive(i)) {
      const etat = etatPublic(ev);
      if (etat === 'complet') return { complet: true };
      if (etat !== 'ouvert') return { ferme: true };
    }
    await fermerVirements(i.id, c);
    const fin = new Date(Math.min(Date.now() + jours * 86400_000, ev.fin ?? ev.debut)); // jamais au-delà de l'événement
    await requete(`INSERT INTO paiements (inscription_id, tentative, prestataire, montant, devise, session_expire_le) VALUES ($1,$2,'virement',$3,$4,$5)`, [i.id, i.tentative + 1, i.montant, i.devise, fin], c);
    await requete(`UPDATE inscriptions SET tentative = tentative + 1, statut = 'en_attente', statut_paiement = 'en_attente', annulee_le = NULL, reservation_jusqua = $2 WHERE id = $1`, [i.id, fin], c);
    return { attente: true };
  });
}

/** La personne dit avoir envoyé l'argent : la place reste tenue jusqu'à la réponse de l'administration. */
export const annoncerVirement = (inscriptionId) => transaction(async (c) => {
  const { ev, i } = await verrouillerInscription(inscriptionId, c), p = await derniereTentative(inscriptionId, c);
  if (p?.prestataire !== 'virement' || p.statut !== 'en_attente' || p.annonce_le || !reservationActive(i)) return false;
  const fin = ev.fin ?? ev.debut;
  await requete('UPDATE paiements SET annonce_le = now(), session_expire_le = $2 WHERE id = $1', [p.id, fin], c);
  await requete('UPDATE inscriptions SET reservation_jusqua = $2 WHERE id = $1', [i.id, fin], c);
  return true;
});

/** L'administration a vu l'argent sur le compte. Issues : 'confirmee' | 'complet' | null */
export async function confirmerVirement(inscriptionId) {
  await fermerPageCarte(inscriptionId);
  return transaction(async (c) => {
    const { ev, i } = await verrouillerInscription(inscriptionId, c);
    const p = await une(`SELECT * FROM paiements WHERE inscription_id = $1 AND prestataire = 'virement' ORDER BY tentative DESC LIMIT 1`, [i.id], c);
    if (!p || p.encaisse_le || !reprenable(i)) return null;
    if (!reservationActive(i) && placesRestantes(ev) < 1) return 'complet';
    await requete(`UPDATE paiements SET statut = 'paye', encaisse_le = now(), paiement_externe = 'virement_' || id WHERE id = $1`, [p.id], c);
    await requete(`UPDATE inscriptions SET statut = 'confirmee', statut_paiement = 'paye', confirmee_le = now(), annulee_le = NULL, reservation_jusqua = NULL WHERE id = $1`, [i.id], c);
    await fermerVirements(i.id, c);
    journaliser('info', { evenement: 'virement_recu', inscription: i.id });
    return 'confirmee';
  });
}

/** Carte refusée : la page de paiement reste ouverte, la personne peut réessayer. */
export async function enregistrerRefus(paiementId) {
  if (!estUuid(paiementId)) return;
  await requete(`UPDATE inscriptions i SET statut_paiement = 'refuse' FROM paiements p
    WHERE p.id = $1 AND p.inscription_id = i.id AND p.statut = 'en_attente' AND p.tentative = i.tentative AND i.statut = 'en_attente'`, [paiementId]);
}

/** Page de paiement expirée : la place est rendue. */
export const enregistrerExpire = (session) => transaction(async (c) => {
  const lien = await une('SELECT i.evenement_id FROM paiements p JOIN inscriptions i ON i.id = p.inscription_id WHERE p.session = $1', [session], c);
  if (!lien) return;
  await verrouillerEvenement(lien.evenement_id, c);
  const p = await une(`UPDATE paiements SET statut = 'expire' WHERE session = $1 AND statut = 'en_attente' RETURNING *`, [session], c);
  if (p) await requete(`UPDATE inscriptions SET statut = 'annulee', statut_paiement = 'expire', annulee_le = now(), reservation_jusqua = NULL
    WHERE id = $1 AND tentative = $2 AND statut = 'en_attente'`, [p.inscription_id, p.tentative], c);
});

export const enregistrerRemboursement = (paiementExterne, totalRembourse) => transaction(async (c) => {
  const lien = await une('SELECT i.evenement_id FROM paiements p JOIN inscriptions i ON i.id = p.inscription_id WHERE p.paiement_externe = $1', [paiementExterne], c);
  if (!lien) return false;
  await verrouillerEvenement(lien.evenement_id, c);
  const p = await une('SELECT * FROM paiements WHERE paiement_externe = $1', [paiementExterne], c);
  if (totalRembourse <= p.rembourse) return false;
  const complet = totalRembourse >= p.montant;
  await requete(`UPDATE paiements SET rembourse = $2, rembourse_le = now(), statut = $3, a_traiter = CASE WHEN $4 THEN NULL ELSE a_traiter END WHERE id = $1`,
    [p.id, totalRembourse, complet ? 'rembourse' : 'paye', complet], c);
  // Rembourser un paiement en double ne retire pas l'inscription payée par ailleurs.
  if (complet && !p.a_traiter) await requete(`UPDATE inscriptions SET statut = 'annulee', statut_paiement = 'rembourse', annulee_le = now() WHERE id = $1`, [p.inscription_id], c);
  return true;
});

export async function rembourser(paiementId) {
  const p = estUuid(paiementId) && await une('SELECT * FROM paiements WHERE id = $1', [paiementId]);
  if (!p || p.statut !== 'paye' || !p.paiement_externe) return false;
  // Un remboursement partiel déjà fait chez le prestataire : celui-ci rembourse le solde.
  await prestataire(p.prestataire).rembourser(p);
  return enregistrerRemboursement(p.paiement_externe, p.montant);
}

export async function annuler(inscriptionId) {
  await fermerPageCarte(inscriptionId);
  const annulee = await une(`UPDATE inscriptions SET statut = 'annulee', annulee_le = now(), reservation_jusqua = NULL, annulation_definitive = true,
      statut_paiement = CASE WHEN statut_paiement IN ('en_attente','refuse') THEN 'expire' ELSE statut_paiement END
    WHERE id = $1 AND NOT annulation_definitive AND statut_paiement <> 'rembourse' RETURNING *`, [inscriptionId]);
  if (annulee) await fermerVirements(inscriptionId);
  return annulee;
}

/** Efface l'identité, conserve la ligne pour les statistiques et la comptabilité. */
export const anonymiser = (id, c) => une(`UPDATE inscriptions SET prenom = 'Données', nom = 'effacées', telephone = 'efface-' || id, pays = NULL, difficulte = NULL,
  accord_actualites = false, anonymisee_le = now(), version_acces = version_acces + 1 WHERE id = $1 AND anonymisee_le IS NULL RETURNING id`, [id], c);

/** Tâche régulière : rend les places expirées, applique la durée de conservation, purge le technique. */
export async function entretien() {
  const perimees = await requete(`SELECT id FROM inscriptions WHERE statut = 'en_attente' AND reservation_jusqua < now() LIMIT 200`);
  let erreurs = 0;
  for (const { id } of perimees) {
    try {
      const i = await verifierPaiement(id);
      if (i.statut === 'en_attente') { // aucune page de paiement n'a jamais été ouverte
        await requete(`UPDATE paiements SET statut = 'expire' WHERE inscription_id = $1 AND statut = 'en_attente' AND session IS NULL`, [id]);
        await requete(`UPDATE inscriptions i SET statut = 'annulee', statut_paiement = 'expire', annulee_le = now(), reservation_jusqua = NULL
          WHERE id = $1 AND statut = 'en_attente' AND reservation_jusqua < now()
            AND NOT EXISTS (SELECT 1 FROM paiements p WHERE p.inscription_id = i.id AND p.statut = 'en_attente')`, [id]);
      }
    } catch (e) { erreurs++; journaliser('erreur', { ou: 'entretien', inscription: id, message: e.message }); }
  }
  const mois = Number((await une(`SELECT valeur FROM reglages WHERE cle = 'conservation_mois'`))?.valeur) || 0;
  let anonymisees = 0;
  if (mois > 0) {
    const vieux = await requete(`SELECT i.id FROM inscriptions i JOIN evenements e ON e.id = i.evenement_id
      WHERE i.anonymisee_le IS NULL AND i.statut <> 'en_attente' AND coalesce(e.fin, e.debut) < now() - make_interval(months => $1)`, [mois]);
    for (const { id } of vieux) if (await anonymiser(id)) anonymisees++;
  }
  await requete('DELETE FROM limites WHERE expire_le < now()');
  await requete('DELETE FROM sessions_admin WHERE expire_le < now()');
  await requete(`DELETE FROM notifications_paiement WHERE recue_le < now() - interval '90 days'`);
  await requete(`DELETE FROM images WHERE cree_le < now() - interval '2 days' AND NOT EXISTS (SELECT 1 FROM evenements e WHERE e.visuel = '/media/' || images.id)
    AND NOT EXISTS (SELECT 1 FROM reglages r WHERE r.valeur = '/media/' || images.id)`);
  return { placesRendues: perimees.length - erreurs, anonymisees, erreurs };
}
