import { requete } from './bd.mjs';

export const REGLAGES = {
  contact_whatsapp: { nom: 'Numéro WhatsApp d’assistance', aide: 'Au format international, ex. +33 6 12 34 56 78. Affiché aux participants en difficulté.', type: 'tel', groupe: 'Contact', essentiel: true },
  contact_email: { nom: 'Adresse e-mail de contact', aide: 'Affichée dans les mentions légales. Aucune campagne e-mail n’est envoyée.', type: 'email', groupe: 'Contact', essentiel: true },
  chaine_whatsapp: { nom: 'Lien de la chaîne WhatsApp', aide: 'Facultatif. Ajoute un bouton « Suivre la chaîne » sur l’accueil.', type: 'url', groupe: 'Contact' },
  instagram: { nom: 'Instagram', type: 'url', groupe: 'Contact' },
  facebook: { nom: 'Facebook', type: 'url', groupe: 'Contact' },
  tiktok: { nom: 'TikTok', type: 'url', groupe: 'Contact' },
  linkedin: { nom: 'LinkedIn', type: 'url', groupe: 'Contact' },
  fondatrice_nom: { nom: 'Nom affiché', groupe: 'Fondatrice', defaut: 'Fortune MENDOME' },
  fondatrice_texte: { nom: 'Présentation', aide: 'Parcours, convictions, raison d’être du Club. Laissez une ligne vide entre deux paragraphes.', long: true, groupe: 'Fondatrice', essentiel: true },
  fondatrice_photo: { nom: 'Photo', type: 'image', groupe: 'Fondatrice' },
  responsable_nom: { nom: 'Responsable du site', aide: 'Personne ou société qui édite le site et traite les données.', groupe: 'Mentions légales', essentiel: true, defaut: 'Fortune MENDOME' },
  responsable_statut: { nom: 'Statut et immatriculation', aide: 'Ex. entreprise individuelle, SIRET…', groupe: 'Mentions légales', essentiel: true },
  responsable_adresse: { nom: 'Adresse', groupe: 'Mentions légales', essentiel: true },
  hebergeur: { nom: 'Hébergeur', aide: 'Nom et adresse de l’hébergeur du site.', groupe: 'Mentions légales', essentiel: true },
  conservation_mois: { nom: 'Durée de conservation des inscriptions (en mois)', aide: 'Après la fin de l’événement, l’identité des inscrits est effacée automatiquement. Vide : aucun effacement automatique.', type: 'number', groupe: 'Mentions légales', essentiel: true },
  conditions: { nom: 'Conditions de participation, d’annulation et de remboursement', aide: 'Affichées sur la page « Conditions » et rappelées avant chaque paiement.', long: true, groupe: 'Mentions légales', essentiel: true },
  objectif_mensuel: { nom: 'Objectif de chiffre d’affaires mensuel (€)', type: 'number', groupe: 'Pilotage', defaut: '1000' },
};

export async function lireReglages() {
  const r = Object.fromEntries(Object.entries(REGLAGES).map(([k, v]) => [k, v.defaut ?? '']));
  for (const { cle, valeur } of await requete('SELECT cle, valeur FROM reglages')) if (cle in r) r[cle] = valeur;
  return r;
}
export const ecrireReglage = (cle, valeur) =>
  requete('INSERT INTO reglages (cle, valeur) VALUES ($1,$2) ON CONFLICT (cle) DO UPDATE SET valeur = excluded.valeur', [cle, valeur]);
export const reglagesManquants = (r) => Object.entries(REGLAGES).filter(([k, v]) => v.essentiel && !r[k]).map(([k, v]) => ({ cle: k, nom: v.nom }));
export const lienAssistance = (r, message) => (r.contact_whatsapp ? `https://wa.me/${r.contact_whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(message)}` : null);
