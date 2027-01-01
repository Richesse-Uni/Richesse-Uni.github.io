import { html, brut } from '../outils.mjs';
import { config } from '../config.mjs';
import { icone } from './icones.mjs';
import { voeux, voeuxActifs, voeuxTete } from './voeux.mjs';

export const NOM = 'Le Club des Productifs';
const V = '6'; // à augmenter quand les fichiers CSS ou JS changent

// L'arc doré du logo, seul motif décoratif du site.
export const arc = (classe = '') => html`<svg class="arc ${classe}" viewBox="0 0 640 640" aria-hidden="true" focusable="false"><defs><linearGradient id="arc-or" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#8f5a1e"/><stop offset=".5" stop-color="#e2ad4c"/><stop offset="1" stop-color="#fbe9a6"/></linearGradient></defs><path d="M20 330A300 300 0 0 1 420 44A270 270 0 0 0 62 330Z" fill="url(#arc-or)"/><path d="M96 500A300 300 0 0 0 560 520A290 290 0 0 1 134 500Z" fill="url(#arc-or)"/></svg>`;

const RESEAUX = { instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', linkedin: 'LinkedIn' };

const tete = ({ titre, description, chemin, image, indexer, feuille, script, donnees, surprise }) => {
  const url = config().urlSite;
  return html`<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titre ? `${titre} · ${NOM}` : `${NOM} : masterclass, ateliers et challenges`}</title>
${description && html`<meta name="description" content="${description}">`}
${indexer ? html`<link rel="canonical" href="${url}${chemin}">` : html`<meta name="robots" content="noindex">`}
<meta property="og:site_name" content="${NOM}"><meta property="og:type" content="website"><meta property="og:locale" content="fr_FR">
<meta property="og:title" content="${titre ?? NOM}">${description && html`<meta property="og:description" content="${description}">`}
${indexer && html`<meta property="og:url" content="${url}${chemin}">`}
<meta property="og:image" content="${url}${image ?? '/img/partage.jpg'}"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#040e28">
<link rel="icon" href="/img/favicon-32.png" sizes="32x32"><link rel="apple-touch-icon" href="/img/icone-180.png">
<link rel="preload" href="/polices/kanit-latin-800-italic.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/css/${feuille}.css?v=${V}"><script src="/js/${script}.js?v=${V}" defer></script>${surprise && voeuxTete(V)}
${donnees && html`<script type="application/ld+json">${brut(JSON.stringify(donnees).replace(/</g, '\\u003c'))}</script>`}
</head>`;
};

export const marque = html`<a class="marque" href="/" aria-label="${NOM}, accueil"><img src="/img/embleme.webp" alt="" width="62" height="44"><span><small>Le Club des</small>Productifs</span></a>`;

// La devise du logo défile sous l'en-tête. Purement décorative, elle s'arrête au survol et si l'appareil limite les animations.
const devise = html`<span>${['Organisation', 'Discipline', 'Efficacité', 'Impact'].map((m) => html`<b>${m}</b><i></i>`)}</span>`;
const bandeDefilante = html`<div class="defilante" aria-hidden="true"><div>${Array(8).fill(devise)}</div></div>`;

/** Page publique. */
export function page({ contenu, reglages: r, actif, indexer = true, simulation = config().prestataire === 'simulation', ...t }) {
  const lien = (href, nom, ico) => html`<a href="${href}"${actif === href ? brut(' aria-current="page"') : ''}>${icone(ico)}${nom}</a>`;
  const reseaux = Object.entries(RESEAUX).filter(([k]) => r[k]);
  const surprise = actif === '/' && voeuxActifs();
  return html`<!doctype html><html lang="fr">${tete({ ...t, indexer, feuille: 'site', script: 'site', surprise })}<body>${surprise && voeux('site')}
<a class="evitement" href="#contenu">Aller au contenu</a>
${simulation && html`<p class="bandeau-demo">Site en démonstration : les paiements sont simulés, aucun argent n’est encaissé.</p>`}
<header class="entete"><div class="cadre">${marque}
<button class="menu-bouton" type="button" aria-expanded="false" aria-controls="menu"><span></span>Menu</button>
<div class="menu-voile"></div>
<div id="menu" class="menu"><p class="menu-tete"><b>Menu</b><button type="button" class="menu-fermer" aria-label="Fermer le menu">${icone('fermer')}</button></p>
<nav class="menu-liens" aria-label="Navigation principale">${lien('/', 'Accueil', 'accueil')}${lien('/evenements', 'Événements', 'date')}${lien('/a-propos', 'À propos', 'info')}${lien('/contact', 'Contact', 'message')}</nav>
<div class="menu-actions"><a class="bouton bouton-clair" href="/mon-inscription"${actif === '/mon-inscription' ? brut(' aria-current="page"') : ''}>${icone('ticket')}Mon inscription</a><a class="bouton bouton-marine" href="/evenements">Je m’inscris</a></div></div></div></header>
${bandeDefilante}
<main id="contenu">${contenu}</main>
<footer class="pied"><div class="cadre"><div class="pied-grille">
<div class="pied-club"><img src="/img/logo.webp" alt="${NOM} : organisation, discipline, efficacité, impact" width="190" height="171" loading="lazy"><p>Mieux gérer son temps, avancer sur ses projets et prendre soin de son repos.</p></div>
<nav aria-label="Liens rapides"><h2>Liens rapides</h2><a href="/">Accueil</a><a href="/evenements">Événements</a><a href="/mon-inscription">Retrouver mon inscription</a><a href="/a-propos">À propos</a></nav>
<nav aria-label="Contact"><h2>Contact</h2><a href="/contact">Nous écrire</a>${r.contact_email && html`<a href="mailto:${r.contact_email}">${r.contact_email}</a>`}${r.chaine_whatsapp && html`<a href="${r.chaine_whatsapp}" rel="noopener">Chaîne WhatsApp</a>`}${reseaux.map(([k, n]) => html`<a href="${r[k]}" rel="noopener">${n}</a>`)}<a href="/desinscription">Ne plus recevoir d’actualités</a></nav></div>
<div class="pied-bas"><p>© ${new Date().getFullYear()} ${NOM}</p><nav aria-label="Informations légales"><a href="/mentions-legales">Mentions légales</a><a href="/conditions">Conditions</a><a href="/confidentialite">Confidentialité</a></nav></div>
</div></footer></body></html>`;
}

/** Page d'administration. */
export function pageAdmin({ contenu, titre, actif, connecte = true, message }) {
  const lien = (href, nom) => html`<a href="${href}"${actif === href ? brut(' aria-current="page"') : ''}>${nom}</a>`;
  const surprise = (!connecte || actif === '/admin') && voeuxActifs();
  return html`<!doctype html><html lang="fr">${tete({ titre: `${titre} · Administration`, indexer: false, feuille: 'admin', script: 'admin', surprise })}<body class="${connecte ? '' : 'seul'}">${surprise && voeux('admin')}
${connecte && html`<header class="barre">${marque}<nav aria-label="Administration">${lien('/admin', 'Tableau de bord')}${lien('/admin/evenements', 'Événements')}${lien('/admin/inscriptions', 'Inscriptions')}${lien('/admin/reglages', 'Réglages')}</nav>
<div class="barre-bas"><a href="/" target="_blank" rel="noopener">Voir le site</a><form method="post" action="/admin/deconnexion"><button class="lien">Se déconnecter</button></form></div></header>`}
<main id="contenu">${message && html`<p class="message ${message.erreur ? 'message-erreur' : ''}" role="status">${message.texte}</p>`}${contenu}</main></body></html>`;
}
