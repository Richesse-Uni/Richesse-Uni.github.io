// Surprise temporaire de Nouvel An, sur l'accueil et l'entrée de l'administration.
// Elle n'existe que sur le site de démonstration et disparaît seule à la date ci-dessous.
// Pour la retirer avant : VOEUX=non dans les variables d'environnement, ou supprimer ce fichier,
// public/js/voeux.js, public/css/voeux.css et les appels dans commun.mjs.
import { html } from '../outils.mjs';
import { config } from '../config.mjs';

const FIN = Date.parse('2027-01-06T00:00:00+01:00');
export const voeuxActifs = (maintenant = Date.now()) => process.env.VOEUX !== 'non' && config().prestataire === 'simulation' && maintenant < FIN;

export const voeuxTete = (v) => html`<link rel="stylesheet" href="/css/voeux.css?v=${v}"><script src="/js/voeux.js?v=${v}"></script>`;
const MOTS = {
  site: 'Ce site montre déjà l’impact que tu auras en cette année.',
  admin: 'Et parce que ton impact va devoir être bien géré, voici le lien d’administration pour la gestion de ton site.',
};
export const voeux = (lieu) => html`<div class="voeux" role="dialog" aria-modal="true" aria-label="Message de bonne année"><button type="button" class="voeux-carte">
<span class="voeux-an">2027</span>
<span class="voeux-titre">Très bonne année à toi,</span>
<span class="voeux-texte">ma tutrice préférée et ma seule tutrice</span>
<span class="voeux-suite">Cette année, nous sommes <b>insaisissables</b></span>
<span class="voeux-mot">${MOTS[lieu]}</span>
<span class="voeux-ouvrir">Touche pour ouvrir</span></button></div>`;
