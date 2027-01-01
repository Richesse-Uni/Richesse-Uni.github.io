import { requete, une, transaction } from './bd.mjs';
import { config } from './config.mjs';
import { slugifier } from './outils.mjs';

export const TYPES = { masterclass: 'Masterclass', atelier: 'Atelier', challenge: 'Challenge', formation: 'Formation', autre: 'Événement' };
export const FORMATS = { en_ligne: 'En ligne', presentiel: 'En présentiel', hybride: 'En ligne et en présentiel' };
export const STATUTS = { brouillon: 'Brouillon', publie: 'Publié', cloture: 'Clôturé', archive: 'Archivé' };

// Une place est prise par une inscription confirmée, ou tenue pendant qu'un paiement est en cours.
export const PLACE_PRISE = `(i.statut = 'confirmee' OR (i.statut = 'en_attente' AND i.reservation_jusqua > now()))`;
const AVEC_PLACES = `SELECT e.*, EXISTS (SELECT 1 FROM reglages WHERE cle IN ('virement_wero','virement_whatsapp','virement_iban') AND valeur <> '') AS virement_actif, (SELECT count(*) FROM inscriptions i WHERE i.evenement_id = e.id AND ${PLACE_PRISE})::int AS occupees FROM evenements e`;

// Wero et le virement SEPA ne transportent que des euros.
export const virementPossible = (ev) => ev.prix > 0 && ev.devise === 'EUR' && !!ev.virement_actif;
export const cartePossible = () => !!config().prestataire;

export const placesRestantes = (ev) => (ev.capacite == null ? Infinity : Math.max(0, ev.capacite - ev.occupees));
export const finInscriptions = (ev) => ev.cloture_inscriptions ?? ev.debut;
export const estPasse = (ev) => !!ev.debut && (ev.fin ?? ev.debut) < new Date();

/** ouvert | complet | clos | termine | invisible : la seule source de vérité pour le public. */
export function etatPublic(ev) {
  if (ev.statut === 'brouillon') return 'invisible';
  if (ev.statut === 'archive' || estPasse(ev)) return 'termine';
  if (ev.statut === 'cloture' || !ev.debut || finInscriptions(ev) <= new Date()) return 'clos';
  return placesRestantes(ev) > 0 ? 'ouvert' : 'complet';
}

export const parSlug = (slug) => une(`${AVEC_PLACES} WHERE e.slug = $1`, [slug]);
export const parId = (id, c) => une(`${AVEC_PLACES} WHERE e.id = $1`, [id], c);
export const tous = () => requete(`${AVEC_PLACES} ORDER BY (e.statut = 'archive'), e.debut DESC NULLS FIRST, e.cree_le DESC`);
export const catalogue = () => requete(`${AVEC_PLACES} WHERE e.statut IN ('publie','cloture') ORDER BY e.debut ASC NULLS LAST`);

async function slugLibre(base, saufId = null) {
  const racine = slugifier(base) || 'evenement';
  for (let n = 1; ; n++) {
    const s = n === 1 ? racine : `${racine}-${n}`;
    if (!(await une('SELECT 1 FROM evenements WHERE slug = $1 AND id IS DISTINCT FROM $2', [s, saufId]))) return s;
  }
}

const CHAMPS = ['titre', 'accroche', 'description', 'objectifs', 'type', 'visuel', 'format', 'lieu', 'debut', 'fin', 'fuseau', 'prix', 'devise',
  'capacite', 'cloture_inscriptions', 'lien_whatsapp', 'demander_pays', 'demander_difficulte', 'choix_difficulte'];

export async function creer(d) {
  const slug = await slugLibre(d.slug || d.titre);
  return une(`INSERT INTO evenements (slug, ${CHAMPS.join(', ')}) VALUES ($1, ${CHAMPS.map((_, i) => `$${i + 2}`).join(', ')}) RETURNING *`,
    [slug, ...CHAMPS.map((c) => d[c])]);
}

/** L'adresse reste modifiable tant que l'événement n'a jamais été publié ; ensuite elle est définitive. */
export async function modifier(id, d) {
  const avant = await parId(id);
  const slug = avant.premiere_publication ? avant.slug : await slugLibre(d.slug || d.titre, id);
  return une(`UPDATE evenements SET slug = $2, ${CHAMPS.map((c, i) => `${c} = $${i + 3}`).join(', ')}, modifie_le = now() WHERE id = $1 RETURNING *`,
    [id, slug, ...CHAMPS.map((c) => d[c])]);
}

export async function dupliquer(id) {
  const o = await parId(id);
  const copie = { ...o, slug: `${o.slug}-copie`, titre: `${o.titre} (copie)`, debut: null, fin: null, cloture_inscriptions: null };
  return creer(copie);
}

/** Ce qui manque pour publier. Liste vide : l'événement peut être mis en ligne. */
export function manques(ev) {
  const m = [];
  if (!ev.description.trim()) m.push('la description');
  if (!ev.debut) m.push('la date et l’heure de début');
  if (!ev.lien_whatsapp) m.push('le lien d’invitation WhatsApp');
  if (ev.format !== 'en_ligne' && !ev.lieu.trim()) m.push('le lieu');
  if (ev.prix > 0 && !cartePossible() && !virementPossible(ev)) m.push('un moyen de paiement (virement dans les réglages, ou carte avec Stripe)');
  return m;
}

const TRANSITIONS = {
  publier: { de: ['brouillon', 'cloture', 'archive'], vers: 'publie' },
  depublier: { de: ['publie', 'cloture'], vers: 'brouillon' },
  cloturer: { de: ['publie'], vers: 'cloture' },
  archiver: { de: ['brouillon', 'publie', 'cloture'], vers: 'archive' },
};
export const actionsPossibles = (ev) => Object.keys(TRANSITIONS).filter((a) => TRANSITIONS[a].de.includes(ev.statut));

export const changerStatut = (id, action) => transaction(async (c) => {
  // Le même verrou que les inscriptions : personne ne s'inscrit pendant le changement d'état.
  await requete('SELECT 1 FROM evenements WHERE id = $1 FOR UPDATE', [id], c);
  const ev = await parId(id, c);
  const t = TRANSITIONS[action];
  if (!t || !t.de.includes(ev.statut)) return { erreur: 'Cette action n’est pas possible dans l’état actuel de l’événement.' };
  if (action === 'publier' && manques(ev).length) return { erreur: `Avant de publier, il manque : ${manques(ev).join(', ')}.` };
  await requete(`UPDATE evenements SET statut = $2, modifie_le = now(),
    premiere_publication = CASE WHEN $2 = 'publie' THEN coalesce(premiere_publication, now()) ELSE premiere_publication END WHERE id = $1`, [id, t.vers], c);
  return { statut: t.vers };
});
