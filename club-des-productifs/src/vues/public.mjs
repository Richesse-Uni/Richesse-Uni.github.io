import { html, brut, texteMisEnForme, lignes, montant, quand, jourMois, dateHeure, telephoneLisible, PAYS, nomPays, FUSEAUX } from '../outils.mjs';
import { config } from '../config.mjs';
import { TYPES, FORMATS, etatPublic, placesRestantes, finInscriptions, virementPossible, cartePossible } from '../evenements.mjs';
import { reservationActive, reprenable } from '../inscriptions.mjs';
import { lienAssistance, lienAssistancePrive, lienWhatsApp, joursVirement } from '../reglages.mjs';
import { page, arc, NOM } from './commun.mjs';
import { icone } from './icones.mjs';
import { calendrier } from './calendrier.mjs';

const visuel = (ev) => ev.visuel || '/img/partage.jpg';
const prix = (ev) => (ev.prix === 0 ? 'Gratuit' : montant(ev.prix, ev.devise));
const ou = (ev) => (ev.format === 'en_ligne' || !ev.lieu ? FORMATS[ev.format] : `${FORMATS[ev.format]} · ${ev.lieu}`);
export function places(ev) {
  const etat = etatPublic(ev), n = placesRestantes(ev);
  if (etat === 'complet') return 'Complet';
  if (etat === 'clos') return 'Inscriptions closes';
  if (etat === 'termine') return 'Terminé';
  if (n === Infinity) return 'Places disponibles';
  return n === 1 ? 'Dernière place' : `${n} places restantes`;
}
const ACTION = { ouvert: 'Je m’inscris', complet: 'Complet', clos: 'Voir la fiche', termine: 'Voir la fiche' };

const dateBloc = (ev) => {
  if (!ev.debut) return '';
  const { jour, mois } = jourMois(ev.debut, ev.fuseau);
  return html`<span class="date-bloc" aria-hidden="true"><b>${jour}</b>${mois}</span>`;
};

const carte = (ev, { titre = 'h3', vedette = false } = {}) => {
  const q = quand(ev), etat = etatPublic(ev), H = brut(titre);
  return html`<article class="carte ${vedette ? 'carte-vedette' : ''} etat-${etat}">
<div class="carte-visuel"><img src="${visuel(ev)}" alt="" width="1200" height="675" loading="${vedette ? 'eager' : 'lazy'}">${dateBloc(ev)}</div>
<div class="carte-corps"><p class="carte-type">${TYPES[ev.type]} <span>${ou(ev)}</span></p>
<${H} class="carte-titre"><a href="/evenements/${ev.slug}">${ev.titre}</a></${H}>
<p class="carte-date">${q.date}${q.heures && html`<br>${q.heures}`}</p>
<div class="carte-bas"><p><b class="prix">${prix(ev)}</b><span class="places">${places(ev)}</span></p><span class="bouton ${etat === 'ouvert' ? '' : 'bouton-discret'}" aria-hidden="true">${ACTION[etat]}</span></div></div></article>`;
};

const infos = (ev, q = quand(ev)) => html`<ul class="infos"><li>${icone('date')}<span>${q.date}</span></li>${q.heures && html`<li>${icone('heure')}<span>${q.heures}</span></li>`}<li>${icone(ev.format === 'en_ligne' ? 'en_ligne' : 'lieu')}<span>${ou(ev)}</span></li><li class="places-restantes">${icone('places')}<span>${places(ev)}</span></li></ul>`;

// Fiche horizontale du programme, en forme de billet : le visuel est le talon, la date y est imprimée.
function ligne(ev, inscrit) {
  const etat = etatPublic(ev);
  return html`<article class="ligne etat-${etat}"><div class="ligne-talon"><img src="${visuel(ev)}" alt="" width="1200" height="675" loading="lazy">${dateBloc(ev)}</div>
<div class="ligne-corps"><p class="carte-type">${TYPES[ev.type]}</p>${inscrit && html`<p class="badge">Vous êtes inscrit(e)</p>`}<h3><a href="/evenements/${ev.slug}">${ev.titre}</a></h3>${ev.accroche && html`<p class="ligne-accroche">${ev.accroche}</p>`}
${infos(ev)}
<div class="ligne-bas"><b class="prix">${prix(ev)}</b><span class="bouton ${etat === 'ouvert' && !inscrit ? 'bouton-marine' : 'bouton-discret'}" aria-hidden="true">${inscrit ? 'Voir la fiche' : ACTION[etat]}</span></div></div></article>`;
}

const FAMILLES = [
  ['masterclass', 'Masterclass', 'Un sujet, un direct, un temps de questions à la fin.'],
  ['atelier', 'Ateliers', 'En petit groupe, chacun travaille sur son propre planning.'],
  ['challenge', 'Challenges', 'Une action par jour, tenue ensemble dans le groupe.'],
  ['formation', 'Formations', 'Le temps de comprendre une méthode et de la pratiquer.'],
];

export function accueil({ evenements, reglages: r }) {
  const aVenir = evenements.filter((e) => ['ouvert', 'complet', 'clos'].includes(etatPublic(e)));
  const vedette = aVenir.find((e) => etatPublic(e) === 'ouvert') ?? aVenir[0];
  const autres = aVenir.filter((e) => e !== vedette).slice(0, 3);
  const gratuits = aVenir.some((e) => e.prix === 0 && etatPublic(e) === 'ouvert');
  return page({
    reglages: r, chemin: '/', actif: '/',
    description: 'Masterclass, ateliers, challenges et formations pour mieux gérer votre temps, avancer sur vos projets et prendre soin de votre repos.',
    contenu: html`
<section class="ouverture">${arc()}<div class="cadre ouverture-grille">
<div><h1>Reprenez la main sur votre <em>temps</em>.</h1>
<p class="chapo">Le Club des Productifs organise des masterclass, ateliers, challenges et formations pour avancer sur vos projets sans sacrifier votre repos.</p>
<p class="actions"><a class="bouton bouton-marine" href="/evenements">Voir les événements${icone('fleche')}</a><a class="bouton bouton-clair" href="#etapes">Comment ça se passe</a></p></div>
${calendrier(aVenir, { prix })}</div></section>
${vedette ? html`<section class="prochain"><div class="cadre prochain-grille">
<div><p class="etiquette">${icone('ticket')}Prochain rendez-vous</p><h2>${vedette.titre}</h2>${vedette.accroche && html`<p class="chapo">${vedette.accroche}</p>`}${infos(vedette)}
<p class="actions"><a class="bouton" href="/evenements/${vedette.slug}">${etatPublic(vedette) === 'ouvert' ? 'Je m’inscris' : 'Voir la fiche'}${icone('fleche')}</a><a class="bouton bouton-contour" href="/evenements">Tout le programme</a></p></div>
<div class="prochain-visuel"><img src="${visuel(vedette)}" alt="" width="1200" height="675"><b class="prix">${prix(vedette)}</b></div></div></section>`
      : html`<section class="bande"><div class="cadre vide vide-cadre"><h2>Le programme arrive</h2><p>Aucun événement n’est ouvert pour le moment. Revenez bientôt.</p></div></section>`}
${autres.length > 0 && html`<section class="bande"><div class="cadre"><div class="titre-ligne"><h2>Aussi au programme</h2><a href="/evenements">Tous les événements</a></div><div class="cartes">${autres.map((e) => carte(e))}</div></div></section>`}
<section class="bande bande-or"><div class="cadre"><h2>Quatre façons d’avancer</h2><p class="chapo">Selon le temps que vous avez, seul devant votre agenda ou porté par le groupe.</p>
<ul class="familles">${FAMILLES.map(([k, n, t]) => html`<li>${icone(k)}<div><h3>${n}</h3><p>${t}</p></div></li>`)}</ul>
<div class="tarifs"><p><b class="prix">${gratuits ? 'Dès 0 €' : 'Prix affiché'}</b><span>${gratuits ? 'des rendez-vous gratuits au programme' : 'sur chaque fiche, avant l’inscription'}</span></p><ul class="objectifs"><li>Paiement sur une page sécurisée</li><li>Confirmation immédiate</li></ul><a class="bouton" href="/evenements">Choisir un événement</a></div></div></section>
<section class="bande" id="etapes"><div class="cadre"><div class="parcours"><h2>De l’inscription au groupe WhatsApp</h2><ol class="etapes">
<li><h3>Choisissez un événement</h3><p>Date, horaires, format, tarif et places restantes sont sur chaque fiche.</p></li>
<li><h3>Inscrivez-vous</h3><p>Prénom, nom et numéro WhatsApp suffisent. Un événement payant se règle sur une page sécurisée.</p></li>
<li><h3>Rejoignez le groupe</h3><p>Un bouton ouvre WhatsApp. Vous y recevez le lien de connexion, les rappels et les ressources.</p></li></ol>
${r.chaine_whatsapp && html`<p class="parcours-chaine">Pas encore décidé(e) ? <a href="${r.chaine_whatsapp}" rel="noopener">Suivez la chaîne WhatsApp du Club</a>.</p>`}</div>
<dl class="piliers"><div>${icone('heure')}<dt>Le temps</dt><dd>Choisir ses priorités et leur réserver une vraie place dans la semaine.</dd></div>
<div>${icone('eclair')}<dt>La productivité</dt><dd>Des méthodes simples, à appliquer sur vos propres tâches dès le lendemain.</dd></div>
<div>${icone('lune')}<dt>Le repos</dt><dd>Le planifier comme le reste, pour que l’effort dure.</dd></div>
<div>${icone('fusee')}<dt>Les projets</dt><dd>Passer de l’idée au premier pas, puis aller jusqu’au bout.</dd></div></dl></div></section>
<section class="appel"><div class="cadre"><h2>Votre prochaine semaine commence ici</h2><p class="chapo">Un club porté par ${r.fondatrice_nom}, pour celles et ceux qui veulent produire mieux et se reposer vraiment.</p><p class="actions"><a class="bouton" href="/evenements">Voir les événements${icone('fleche')}</a><a class="bouton bouton-contour" href="/a-propos">Découvrir le Club</a></p></div></section>`,
  });
}

export function catalogue({ evenements, filtres: f, inscrits = new Set(), reglages: r }) {
  const garde = (e) => (!f.type || e.type === f.type) && (!f.tarif || (f.tarif === 'gratuit') === (e.prix === 0)) && (!f.format || e.format === f.format || (e.format === 'hybride'));
  const tri = evenements.filter(garde);
  const aVenir = tri.filter((e) => etatPublic(e) !== 'termine'), passes = tri.filter((e) => etatPublic(e) === 'termine').reverse().slice(0, 9);
  const choix = (nom, legende, options) => html`<fieldset><legend>${legende}</legend>${[['', 'Tous'], ...options].map(([v, n]) => {
    const p = new URLSearchParams({ ...f, [nom]: v }); for (const [k, x] of [...p]) if (!x) p.delete(k);
    return html`<a href="/evenements${p.size ? `?${p}` : ''}"${f[nom] === v ? brut(' aria-current="true"') : ''}>${n}</a>`;
  })}</fieldset>`;
  const typesPresents = Object.entries(TYPES).filter(([k]) => evenements.some((e) => e.type === k));
  return page({
    reglages: r, chemin: '/evenements', actif: '/evenements', titre: 'Événements',
    description: 'Tous les événements du Club des Productifs : dates, horaires, formats, tarifs et places disponibles.',
    contenu: html`<section class="titre-page titre-programme"><div class="cadre"><img src="/img/embleme.webp" alt="" width="150" height="106"><h1>Masterclass <em>& événements</em></h1><p class="chapo">Masterclass, ateliers, challenges et formations, gratuits ou payants, en ligne ou en présentiel.</p></div></section>
<section class="bande bande-programme"><div class="cadre programme"><div><h2>Prochains événements</h2>
<div class="filtres" role="group" aria-label="Filtrer les événements">${choix('type', 'Type', typesPresents)}${choix('tarif', 'Tarif', [['gratuit', 'Gratuit'], ['payant', 'Payant']])}${choix('format', 'Format', [['en_ligne', 'En ligne'], ['presentiel', 'En présentiel']])}</div>
${aVenir.length ? html`<div class="lignes">${aVenir.map((e) => ligne(e, inscrits.has(e.id)))}</div>`
      : html`<div class="vide vide-cadre"><p>${f.type || f.tarif || f.format ? 'Aucun événement à venir ne correspond à ces critères.' : 'Aucun événement n’est programmé pour le moment.'}</p>${(f.type || f.tarif || f.format) && html`<a class="bouton bouton-discret" href="/evenements">Effacer les filtres</a>`}</div>`}
${passes.length > 0 && html`<h2 class="titre-passes">Déjà passés</h2><div class="lignes">${passes.map((e) => ligne(e))}</div>`}</div>
<aside class="encart-dore"><h2>${icone('info')}Bon à savoir</h2><ul class="objectifs"><li>Prénom, nom et numéro WhatsApp suffisent pour s’inscrire</li><li>Les événements payants se règlent sur une page sécurisée</li><li>Rappels, lien de connexion et ressources arrivent dans le groupe WhatsApp</li></ul>
${r.chaine_whatsapp && html`<a class="bouton" href="${r.chaine_whatsapp}" rel="noopener">Suivre la chaîne WhatsApp</a>`}<a class="bouton ${r.chaine_whatsapp ? 'bouton-discret' : ''}" href="/mon-inscription">Retrouver mon inscription</a></aside></div></section>`,
  });
}

const champ = ({ nom, libelle, v, erreurs, aide, ...a }) => html`<div class="champ"><label for="${nom}">${libelle}${!a.required && html` <span class="facultatif">facultatif</span>`}</label>
<input id="${nom}" name="${nom}" value="${v[nom]}" ${brut(Object.entries(a).filter(([, x]) => x !== false).map(([k, x]) => (x === true ? k : `${k}="${x}"`)).join(' '))}${erreurs[nom] ? brut(` aria-invalid="true" aria-describedby="${nom}-erreur"`) : ''}>
${aide && html`<p class="aide">${aide}</p>`}${erreurs[nom] && html`<p class="erreur" id="${nom}-erreur">${erreurs[nom]}</p>`}</div>`;
const optionsPays = (choisi, avecIndicatif) => {
  const o = (p) => html`<option value="${p.code}"${p.code === choisi ? brut(' selected') : ''}>${p.nom}${avecIndicatif ? ` (+${p.indicatif})` : ''}</option>`;
  return html`<optgroup label="Fréquents">${PAYS.filter((p) => p.frequent).map(o)}</optgroup><optgroup label="Tous les pays">${PAYS.filter((p) => !p.frequent).map(o)}</optgroup>`;
};
export const champTelephone = (v, erreurs) => html`<div class="champ"><label for="telephone">Numéro WhatsApp</label><div class="telephone">
<select name="indicatif" aria-label="Indicatif du pays">${optionsPays(v.indicatif || 'FR', true)}</select>
<input id="telephone" name="telephone" type="tel" inputmode="tel" autocomplete="tel" required maxlength="25" value="${v.telephone}"${erreurs.telephone ? brut(' aria-invalid="true" aria-describedby="telephone-erreur"') : ''}></div>
${erreurs.telephone && html`<p class="erreur" id="telephone-erreur">${erreurs.telephone}</p>`}</div>`;

const enJours = (n) => `${n} jour${n > 1 ? 's' : ''}`;
const nomVirement = (r) => (r.virement_wero ? (r.virement_iban || r.virement_whatsapp ? 'Wero ou RIB' : 'Wero') : 'avec le RIB');
const choixPaiement = (r, v) => html`<fieldset class="moyens"><legend>Comment souhaitez-vous payer ?</legend>
<label><input type="radio" name="paiement" value="virement"${v.paiement === 'carte' ? '' : brut(' checked')}><span><b>Par virement</b>${nomVirement(r)}. Votre place est tenue ${enJours(joursVirement(r))}.</span></label>
<label><input type="radio" name="paiement" value="carte"${v.paiement === 'carte' ? brut(' checked') : ''}><span><b>Par carte bancaire</b>Place confirmée tout de suite.</span></label></fieldset>`;

function formulaire(ev, v, erreurs, r) {
  const choix = lignes(ev.choix_difficulte), payant = ev.prix > 0, virement = virementPossible(ev), carteOk = cartePossible();
  return html`<form class="formulaire" method="post" action="/evenements/${ev.slug}#inscription">
${Object.keys(erreurs).length > 0 && html`<p class="alerte" role="alert" tabindex="-1" data-focus>${erreurs.general ?? 'Votre inscription n’est pas encore enregistrée. Corrigez les champs signalés ci-dessous.'}</p>`}
<div class="champs-2">${champ({ nom: 'prenom', libelle: 'Prénom', v, erreurs, required: true, maxlength: 60, autocomplete: 'given-name' })}${champ({ nom: 'nom', libelle: 'Nom', v, erreurs, required: true, maxlength: 80, autocomplete: 'family-name' })}</div>
${champTelephone(v, erreurs)}
${ev.demander_pays && html`<div class="champ"><label for="pays">Pays de résidence <span class="facultatif">facultatif</span></label><select id="pays" name="pays"><option value="">Choisir un pays</option>${optionsPays(v.pays, false)}</select></div>`}
${ev.demander_difficulte && (choix.length
    ? html`<div class="champ"><label for="difficulte">Votre difficulté principale <span class="facultatif">facultatif</span></label><select id="difficulte" name="difficulte"><option value="">Choisir une réponse</option>${choix.map((c) => html`<option${v.difficulte === c ? brut(' selected') : ''}>${c}</option>`)}</select></div>`
    : html`<div class="champ"><label for="difficulte">Votre difficulté principale <span class="facultatif">facultatif</span></label><textarea id="difficulte" name="difficulte" rows="3" maxlength="500">${v.difficulte}</textarea></div>`)}
<div class="piege" aria-hidden="true"><label for="site_web">Ne pas remplir</label><input id="site_web" name="site_web" tabindex="-1" autocomplete="off"></div>
<div class="info-donnees"><p>Votre nom et votre numéro servent à gérer votre inscription à cet événement. En rejoignant le groupe WhatsApp, votre numéro et des éléments de votre profil peuvent être visibles par les autres membres. <a href="/confidentialite">Politique de confidentialité</a></p></div>
<label class="case"><input type="checkbox" name="accord_actualites" value="oui"${v.accord_actualites ? brut(' checked') : ''}><span>J’accepte de recevoir sur WhatsApp les prochaines actualités du Club. Facultatif, sans effet sur votre inscription.</span></label>
${virement && carteOk && choixPaiement(r, v)}
<button class="bouton bouton-large">${payant ? `Continuer vers le paiement · ${prix(ev)}` : 'Valider mon inscription'}</button>
${payant && html`<p class="securise">${icone('cadenas')}<span>${virement && html`<b>Virement.</b> ${carteOk ? 'Les indications s’affichent' : `Votre place est tenue ${enJours(joursVirement(r))}. Les indications pour payer s’affichent`} juste après ce formulaire. `}${carteOk && html`<b>${virement ? 'Carte.' : 'Paiement sécurisé.'}</b> Vous réglez sur la page de notre prestataire, qui peut demander votre e-mail pour le reçu. Votre place est tenue 30 minutes. `}<a href="/conditions">Conditions et remboursement</a></span></p>`}</form>`;
}

export function fiche({ ev, reglages: r, valeurs = {}, erreurs = {}, mienne, abandon, apercu, lienMien }) {
  const q = quand(ev), etat = etatPublic(ev), objectifs = lignes(ev.objectifs), url = `${config().urlSite}/evenements/${ev.slug}`;
  const reprise = mienne && reprenable(mienne);
  const limite = ev.cloture_inscriptions && etat === 'ouvert' ? `Inscriptions jusqu’au ${dateHeure(finInscriptions(ev), ev.fuseau)}` : null;
  const description = ev.accroche || `${TYPES[ev.type]} · ${q.date}, ${q.heures}`;
  const messages = {
    complet: ['Cet événement est complet', 'Toutes les places sont prises ou en cours de paiement. Une place peut se libérer : revenez un peu plus tard.'],
    clos: ['Les inscriptions sont closes', 'Il n’est plus possible de s’inscrire à cet événement.'],
    termine: ['Cet événement est terminé', 'Retrouvez les prochains rendez-vous dans le programme.'],
    invisible: ['Événement non publié', 'Le formulaire s’affichera une fois l’événement publié.'],
  };
  const donnees = ev.debut && !apercu && {
    '@context': 'https://schema.org', '@type': 'Event', name: ev.titre, description, startDate: ev.debut.toISOString(), ...(ev.fin && { endDate: ev.fin.toISOString() }),
    eventStatus: 'https://schema.org/EventScheduled', image: [`${config().urlSite}${visuel(ev)}`], url, organizer: { '@type': 'Organization', name: NOM, url: config().urlSite },
    eventAttendanceMode: `https://schema.org/${{ en_ligne: 'Online', presentiel: 'Offline', hybride: 'Mixed' }[ev.format]}EventAttendanceMode`,
    location: ev.format === 'en_ligne' ? { '@type': 'VirtualLocation', url } : { '@type': 'Place', name: ev.lieu, address: ev.lieu },
    offers: { '@type': 'Offer', url, price: ev.prix === 0 ? 0 : montant(ev.prix, ev.devise).replace(/[^\d,]/g, '').replace(',', '.'), priceCurrency: ev.devise, availability: `https://schema.org/${etat === 'ouvert' ? 'InStock' : 'SoldOut'}` },
  };
  return page({
    reglages: r, chemin: `/evenements/${ev.slug}`, titre: ev.titre, description, image: visuel(ev), donnees, indexer: !apercu && ev.statut !== 'archive', actif: '/evenements',
    contenu: html`${apercu && html`<p class="bandeau-apercu">Aperçu : ce brouillon n’est visible que depuis l’administration.</p>`}
<section class="titre-page titre-fiche"><div class="cadre"><p class="fil"><a href="/evenements">Événements</a></p><h1>${ev.titre}</h1>${ev.accroche && html`<p class="chapo">${ev.accroche}</p>`}<p class="puces"><span>${icone(ev.type)}${TYPES[ev.type]}</span><span>${icone(ev.format === 'en_ligne' ? 'en_ligne' : 'lieu')}${FORMATS[ev.format]}</span></p></div></section>
<div class="cadre fiche"><div class="fiche-corps"><img class="fiche-visuel" src="${visuel(ev)}" alt="" width="1200" height="675">
<div class="texte">${texteMisEnForme(ev.description)}</div>
${objectifs.length > 0 && html`<h2>Ce que vous allez en retirer</h2><ul class="objectifs">${objectifs.map((o) => html`<li>${o}</li>`)}</ul>`}</div>
<aside class="billet" aria-label="Informations pratiques"><dl>
<div><dt>Date</dt><dd>${q.date}</dd></div>
${q.heures && html`<div><dt>Horaires</dt><dd>${q.heures}${ev.debut && html`<span class="heure-locale" data-debut="${ev.debut.toISOString()}" data-fuseau="${ev.fuseau}" hidden></span>`}</dd></div>`}
<div><dt>Format</dt><dd>${ou(ev)}</dd></div><div><dt>Places</dt><dd>${places(ev)}${limite && html`<br><small>${limite}</small>`}</dd></div></dl>
<div class="billet-bas"><b class="prix">${prix(ev)}</b>${etat === 'ouvert' && !mienne && html`<a class="bouton" href="#inscription">Je m’inscris</a>`}<button class="bouton bouton-contour" type="button" data-partager="${url}" data-titre="${ev.titre}">Partager</button></div></aside></div>
<section class="bande bande-inscription" id="inscription"><div class="cadre cadre-etroit panneau">
${mienne && mienne.statut === 'confirmee' ? html`<h2>Vous êtes déjà inscrit(e)</h2><p>Votre place est confirmée. Votre page personnelle contient votre référence et l’accès au groupe WhatsApp.</p><p><a class="bouton" href="${lienMien}">Voir mon inscription</a></p>`
    : reprise && (etat === 'ouvert' || reservationActive(mienne)) ? html`<h2>${reservationActive(mienne) ? 'Votre place vous attend' : 'Votre réservation a expiré'}</h2><p>${abandon ? 'Le paiement n’a pas été finalisé : rien n’a été débité. ' : ''}${reservationActive(mienne) ? 'Terminez le paiement pour confirmer votre inscription.' : 'Des places sont encore disponibles, vous pouvez relancer le paiement.'}</p>${virementPossible(ev) ? html`<p><a class="bouton" href="${lienMien}">Terminer mon inscription</a></p>` : repriseBouton(lienMien)}`
    : etat === 'ouvert' ? html`<h2>Inscription</h2>${abandon && html`<p class="alerte" role="status">Le paiement n’a pas été finalisé : rien n’a été débité. Pour reprendre, remplissez le formulaire avec le même numéro.</p>`}${formulaire(ev, valeurs, erreurs, r)}`
    : html`<h2>${messages[etat][0]}</h2><p>${messages[etat][1]}</p><p><a class="bouton bouton-discret" href="/evenements">Voir le programme</a></p>`}
</div></section>${etat === 'ouvert' && !mienne && html`<div class="barre-mobile"><span><b class="prix">${prix(ev)}</b>${places(ev)}</span><a class="bouton" href="#inscription">Je m’inscris</a></div>`}`,
  });
}
const repriseBouton = (lien) => html`<form method="post" action="${lien}/payer"><button class="bouton">Reprendre le paiement</button></form>`;

const boutonPost = (action, texte, classe = '') => html`<form method="post" action="${action}"><button class="bouton ${classe}">${texte}</button></form>`;

// Coordonnées de paiement : montrées seulement sur la page personnelle, après l'inscription.
function coordonnees(i, ev, r) {
  const somme = montant(i.montant, i.devise), titulaire = r.virement_titulaire || r.responsable_nom;
  const copier = (v, quoi) => html`<button class="lien" type="button" data-copier="${v}" aria-label="Copier ${quoi}">Copier</button>`;
  const demande = r.virement_whatsapp && !r.virement_iban && lienWhatsApp(r.virement_whatsapp, `Bonjour, je suis ${i.prenom} ${i.nom}. Je viens de m’inscrire à « ${ev.titre} » (référence ${i.reference}). Pouvez-vous m’envoyer le RIB pour mon virement de ${somme} ? Merci !`);
  return html`${config().prestataire === 'simulation' && html`<p class="alerte">Démonstration : ces coordonnées sont des exemples. N’envoyez pas d’argent.</p>`}
<dl class="recap recap-virement"><div><dt>Montant</dt><dd>${somme}</dd></div><div><dt>À écrire dans le message</dt><dd class="reference">${i.reference} ${copier(i.reference, 'la référence')}</dd></div></dl>
<div class="virement">
${r.virement_wero && html`<section><h3>Avec Wero</h3><p>Dans l’application de votre banque, envoyez ${somme} à ce numéro :</p><p class="coordonnee">${telephoneLisible(r.virement_wero)} ${copier(r.virement_wero, 'le numéro Wero')}</p><p class="aide">Bénéficiaire : ${titulaire}</p></section>`}
${r.virement_iban ? html`<section><h3>Avec le RIB</h3><p>Faites un virement, instantané si possible, vers ce compte :</p><p class="coordonnee">${r.virement_iban} ${copier(r.virement_iban.replaceAll(' ', ''), 'l’IBAN')}</p><p class="aide">Titulaire : ${titulaire}${r.virement_bic && html`<br>BIC : ${r.virement_bic}`}</p></section>`
    : demande && html`<section><h3>Avec le RIB</h3><p>Demandez le RIB sur WhatsApp. Le message est déjà écrit, il suffit de l’envoyer.</p><p><a class="bouton bouton-marine" href="${demande}" target="_blank" rel="noopener">Recevoir le RIB sur WhatsApp</a></p></section>`}
</div>`;
}

const blocWhatsApp = (ev, r, reference) => {
  const aide = lienAssistance(r, `Bonjour, je n’arrive pas à rejoindre le groupe WhatsApp de « ${ev.titre} ».${reference ? ` Ma référence : ${reference}.` : ''}`);
  return html`<div class="whatsapp"><h2>Dernière étape : le groupe WhatsApp</h2>
<p>Les informations pratiques, les rappels et le lien de connexion y sont envoyés. Le bouton ouvre WhatsApp ; c’est vous qui confirmez votre entrée dans le groupe.</p>
<a class="bouton bouton-whatsapp" href="${ev.lien_whatsapp}" target="_blank" rel="noopener noreferrer">Rejoindre le groupe WhatsApp</a>
<details><summary>Le bouton ne fonctionne pas ?</summary><p>Réessayez avec le bouton ci-dessus, ou copiez le lien et ouvrez-le dans WhatsApp sur votre téléphone.</p><p><button class="bouton bouton-discret" type="button" data-copier="${ev.lien_whatsapp}">Copier le lien du groupe</button>${aide && html` <a href="${aide}" target="_blank" rel="noopener">Demander de l’aide sur WhatsApp</a>`}</p></details></div>`;
};
const aideContact = (r, texte, lienAide = lienAssistance) => { const l = lienAide(r, texte); return l && html`<p><a href="${l}" target="_blank" rel="noopener">Contacter le Club sur WhatsApp</a></p>`; };

export function monInscription({ i, paiement, ev, reglages: r, lien, retour }) {
  const q = quand(ev), virement = i.devise === 'EUR' && ev.virement_actif, parVirement = virement && paiement?.prestataire === 'virement';
  const recap = html`<dl class="recap"><div><dt>Événement</dt><dd>${ev.titre}</dd></div><div><dt>Date</dt><dd>${q.date}${q.heures && html`<br>${q.heures}`}</dd></div><div><dt>Format</dt><dd>${ou(ev)}</dd></div>
<div><dt>Participant</dt><dd>${i.prenom} ${i.nom}</dd></div>${i.montant > 0 && html`<div><dt>Tarif</dt><dd>${montant(i.montant, i.devise)}</dd></div>`}<div><dt>Référence</dt><dd class="reference">${i.reference} <button class="lien" type="button" data-copier="${i.reference}">Copier</button></dd></div></dl>`;
  let titre, corps;
  if (i.statut === 'confirmee') {
    titre = `C’est confirmé, ${i.prenom}.`;
    corps = html`${blocWhatsApp(ev, r, i.reference)}${recap}<p class="aide">Conservez votre référence : avec votre numéro, elle permet de <a href="/mon-inscription">retrouver cette page</a> à tout moment.</p>`;
  } else if (i.statut_paiement === 'rembourse') {
    titre = 'Inscription annulée et remboursée'; corps = html`<p>Le remboursement a été demandé. Selon votre banque, il peut mettre quelques jours à apparaître.</p>${recap}${aideContact(r, `Bonjour, une question sur mon remboursement ${i.reference}.`, lienAssistancePrive)}`;
  } else if (parVirement && reservationActive(i) && paiement.annonce_le) {
    const prevenir = lienAssistancePrive(r, `Bonjour, je suis ${i.prenom} ${i.nom}. J’ai fait le virement de ${montant(i.montant, i.devise)} pour « ${ev.titre} ». Ma référence : ${i.reference}.`);
    titre = `Merci, ${i.prenom}. Virement en cours de vérification`;
    corps = html`<p>Le Club vérifie que l’argent est bien arrivé, puis confirme votre place. Elle reste tenue en attendant : ne payez pas une seconde fois.</p><p>L’accès au groupe WhatsApp s’affichera sur cette page. Gardez votre référence pour la retrouver.</p>
<div class="actions">${prevenir && html`<a class="bouton" href="${prevenir}" target="_blank" rel="noopener">Prévenir le Club sur WhatsApp</a>`}<a class="bouton bouton-discret" href="${lien}">Actualiser</a></div>${recap}`;
  } else if (parVirement && reservationActive(i)) {
    titre = `Plus qu’une étape, ${i.prenom} : le virement`;
    corps = html`<p>Votre place est tenue jusqu’au <b>${dateHeure(i.reservation_jusqua, ev.fuseau)}</b>. Elle sera confirmée dès que le Club aura reçu l’argent.</p>${coordonnees(i, ev, r)}
<div class="apres-virement"><h3>C’est envoyé ?</h3><p>Dites-le ici pour que le Club vérifie et garde votre place.</p>${boutonPost(`${lien}/virement-fait`, 'J’ai fait le virement')}</div>
${cartePossible() && html`<details class="autre-moyen"><summary>Je préfère payer par carte</summary><p>Si vous avez déjà envoyé le virement, ne payez pas aussi par carte.</p>${boutonPost(`${lien}/payer`, 'Payer par carte', 'bouton-discret')}</details>`}${recap}`;
  } else if (reprenable(i)) {
    const active = reservationActive(i), refus = i.statut_paiement === 'refuse';
    titre = refus ? 'Paiement refusé' : active ? 'Paiement en attente' : 'Réservation expirée';
    corps = html`<p>${refus ? 'Votre banque a refusé le paiement : rien n’a été débité. Vous pouvez réessayer, avec une autre carte si besoin.'
      : active ? (retour ? 'Nous n’avons pas encore reçu la confirmation du paiement. Si vous venez de payer, actualisez cette page dans un instant : ne payez pas une seconde fois.' : 'Votre place est tenue pendant le paiement. L’accès au groupe WhatsApp s’affichera ici dès que le paiement sera validé.')
      : `Le paiement n’a pas été finalisé à temps et la place a été remise à disposition. ${parVirement ? 'Si vous avez déjà envoyé le virement, ne le refaites pas : contactez le Club. Sinon, vous' : 'Vous'} pouvez relancer le paiement s’il reste de la place.`}</p>
<div class="actions">${retour && !refus && html`<a class="bouton" href="${lien}?retour=paiement">Actualiser</a>`}${(!retour || refus) && html`${virement && boutonPost(`${lien}/virement`, 'Payer par virement')}${cartePossible() && (virement ? boutonPost(`${lien}/payer`, 'Payer par carte', 'bouton-discret') : repriseBouton(lien))}`}</div>${recap}${aideContact(r, `Bonjour, une question sur mon paiement ${i.reference}.`, lienAssistancePrive)}`;
  } else {
    titre = 'Inscription annulée'; corps = html`<p>Cette inscription n’est plus active.</p>${recap}${aideContact(r, `Bonjour, une question sur mon inscription ${i.reference}.`, lienAssistancePrive)}`;
  }
  return simple({ titre, onglet: 'Mon inscription', corps, r, classe: `suivi-${i.statut}` });
}

export const dejaInscrit = ({ ev, reglages: r }) => simple({
  titre: 'Ce numéro est déjà inscrit', r,
  corps: ev.prix === 0
    ? html`<p>Votre place pour « ${ev.titre} » est bien confirmée, il n’y a rien à refaire.</p>${blocWhatsApp(ev, r)}`
    : html`<p>Une inscription confirmée existe déjà pour « ${ev.titre} » avec ce numéro. Rien n’a été débité. Pour retrouver l’accès au groupe WhatsApp, utilisez votre référence.</p><p><a class="bouton" href="/mon-inscription">Retrouver mon inscription</a></p>${aideContact(r, `Bonjour, je suis inscrit(e) à « ${ev.titre} » et je n’ai plus ma référence.`)}`,
});

export const dejaEnCours = ({ ev, reglages: r }) => simple({
  titre: 'Une inscription est déjà en cours', r,
  corps: html`<p>Une place pour « ${ev.titre} » est déjà tenue avec ce numéro, en attendant le paiement. Pour la retrouver et voir comment payer, utilisez votre référence.</p><p><a class="bouton" href="/mon-inscription">Retrouver mon inscription</a></p>${aideContact(r, `Bonjour, j’ai une inscription en cours à « ${ev.titre} » et je n’ai plus ma référence.`)}`,
});

export const retrouver = ({ valeurs = {}, erreurs = {}, reglages: r }) => simple({
  titre: 'Retrouver mon inscription', r, actif: '/mon-inscription',
  corps: html`<p>Vous avez fermé la page avant de rejoindre le groupe ? Indiquez la référence reçue à l’inscription et votre numéro WhatsApp.</p>
<form class="formulaire" method="post">${erreurs.general && html`<p class="alerte" role="alert" tabindex="-1" data-focus>${erreurs.general}</p>`}
${champ({ nom: 'reference', libelle: 'Référence', v: valeurs, erreurs, required: true, maxlength: 20, placeholder: 'CDP-XXXX-XXXX', autocomplete: 'off', autocapitalize: 'characters' })}${champTelephone(valeurs, erreurs)}<button class="bouton">Afficher mon inscription</button></form>${aideContact(r, 'Bonjour, je n’ai plus la référence de mon inscription.')}`,
});

export const desinscription = ({ fait, valeurs = {}, erreurs = {}, reglages: r }) => simple({
  titre: 'Ne plus recevoir d’actualités', r,
  corps: fait ? html`<p role="status">C’est noté. Si ce numéro figurait dans nos listes, il ne recevra plus d’actualités du Club. Vos inscriptions aux événements restent valables.</p>`
    : html`<p>Indiquez votre numéro WhatsApp pour retirer votre accord aux communications promotionnelles. Vos inscriptions aux événements ne changent pas. Pour quitter un groupe, passez par WhatsApp.</p><form class="formulaire" method="post">${champTelephone(valeurs, erreurs)}<button class="bouton">Retirer mon accord</button></form>`,
});

export const simple = ({ titre, onglet, corps, r, actif, classe = '', chemin, description, indexer = false }) => page({
  reglages: r, titre: onglet ?? titre, actif, chemin, description, indexer,
  contenu: html`<section class="titre-page titre-simple"><div class="cadre cadre-etroit"><h1>${titre}</h1></div></section><section class="bande bande-panneau"><div class="cadre cadre-etroit panneau texte ${classe}">${corps}</div></section>`,
});
export const erreurPage = ({ titre, texte, r }) => simple({ titre, r, corps: html`<p>${texte}</p><p><a class="bouton" href="/evenements">Voir les événements</a></p>` });

export const simulationPage = ({ p, ev, r }) => simple({
  titre: 'Paiement simulé', r,
  corps: html`<p>Cette page remplace celle du prestataire de paiement pendant les essais. Aucun argent n’est échangé.</p><dl class="recap"><div><dt>Événement</dt><dd>${ev.titre}</dd></div><div><dt>Montant</dt><dd>${montant(p.montant, p.devise)}</dd></div></dl>
<form method="post" class="actions"><button class="bouton" name="choix" value="payer">Accepter le paiement</button><button class="bouton bouton-discret" name="choix" value="refuser">Refuser la carte</button><button class="bouton bouton-discret" name="choix" value="abandonner">Abandonner</button></form>`,
});

export const aPropos = ({ reglages: r }) => page({
  reglages: r, titre: 'À propos', chemin: '/a-propos', actif: '/a-propos', description: `La vision du Club des Productifs et sa fondatrice, ${r.fondatrice_nom}.`,
  contenu: html`<section class="titre-page titre-programme"><div class="cadre"><h1>Un temps pour <em>chaque chose</em></h1><p class="chapo">Le Club des Productifs accompagne les personnes qui souhaitent mieux gérer leur temps, augmenter leur productivité, prendre soin de leur repos et concrétiser leurs projets.</p></div></section>
<section class="bande bande-blanche"><div class="cadre deux fondatrice"><div class="texte"><h2>${r.fondatrice_nom}</h2><p class="role">Fondatrice du Club des Productifs</p>${r.fondatrice_texte ? texteMisEnForme(r.fondatrice_texte) : html`<p>${r.fondatrice_nom} porte le projet du Club des Productifs : un espace permanent où se retrouvent celles et ceux qui veulent mieux gérer leur temps, sans sacrifier leur repos.</p>`}</div>
${r.fondatrice_photo ? html`<img class="portrait" src="${r.fondatrice_photo}" alt="${r.fondatrice_nom}" loading="lazy">` : html`<div class="portrait portrait-logo"><img src="/img/logo.webp" alt="" width="340" height="307" loading="lazy"></div>`}</div></section>
<section class="bande bande-or"><div class="cadre"><h2>Quatre mots, un cap</h2><p class="chapo">Ceux du logo. Ils guident chaque rendez-vous du Club.</p><dl class="mots">
<div>${icone('organisation')}<dt>Organisation</dt><dd>Voir clair dans sa semaine avant qu’elle ne commence.</dd></div><div>${icone('discipline')}<dt>Discipline</dt><dd>Tenir ce que l’on a décidé, un jour après l’autre.</dd></div><div>${icone('cible')}<dt>Efficacité</dt><dd>Mettre l’énergie là où elle compte.</dd></div><div>${icone('impact')}<dt>Impact</dt><dd>Mener ses projets jusqu’au résultat.</dd></div></dl></div></section>
<section class="bande bande-blanche"><div class="cadre cadre-etroit texte centre"><h2>Ce que le Club organise</h2><p>Des masterclass, des ateliers, des challenges et des formations. Certains rendez-vous sont gratuits, d’autres payants ; ils ont lieu en ligne ou en présentiel.</p><p>Entre deux événements, tout se passe sur WhatsApp : informations pratiques, rappels, ressources et échanges entre participants.</p><p><a class="bouton bouton-marine" href="/evenements">Voir les événements${icone('fleche')}</a></p></div></section>`,
});

export function contact({ reglages: r }) {
  const wa = lienAssistance(r, 'Bonjour, j’ai une question sur le Club des Productifs.');
  const virement = !!(r.virement_wero || r.virement_whatsapp || r.virement_iban);
  const question = (q, rep) => html`<details><summary>${q}</summary><p>${rep}</p></details>`;
  return page({
    reglages: r, titre: 'Contact', chemin: '/contact', actif: '/contact', description: 'Une question sur un événement, une inscription ou un paiement ? Contactez le Club des Productifs.',
    contenu: html`<section class="titre-page titre-programme"><div class="cadre"><h1>Une question ? <em>Parlons-en</em></h1><p class="chapo">Sur un événement, une inscription ou un paiement.</p></div></section>
<section class="bande"><div class="cadre programme"><div class="panneau questions"><h2>Questions fréquentes</h2>
${question('Comment rejoindre le groupe WhatsApp ?', 'Le bouton apparaît sur votre page de confirmation, une fois l’inscription validée. Il ouvre WhatsApp, et c’est vous qui confirmez votre entrée dans le groupe.')}
${question('J’ai fermé la page avant de rejoindre le groupe.', html`Votre référence et votre numéro suffisent pour <a href="/mon-inscription">retrouver votre inscription</a>.`)}
${virement && question('Comment payer par virement ?', `Après l’inscription, votre page personnelle indique comment payer (${nomVirement(r)}). Écrivez votre référence dans le message du virement, puis appuyez sur « J’ai fait le virement ». Votre place est tenue ${enJours(joursVirement(r))}, et confirmée quand le Club a reçu l’argent.`)}
${(cartePossible() || !virement) && question(virement ? 'Le paiement par carte est-il sécurisé ?' : 'Le paiement est-il sécurisé ?', 'Oui. Vous payez sur la page d’un prestataire spécialisé. Le Club ne reçoit et ne conserve aucune donnée de carte bancaire.')}
${(cartePossible() || !virement) && question(virement ? 'Mon paiement par carte a échoué. Ma place est-elle perdue ?' : 'Mon paiement a échoué. Ma place est-elle perdue ?', 'Elle reste tenue une trentaine de minutes. Reprenez le paiement depuis la page de votre inscription, sans remplir le formulaire à nouveau.')}
${question('Puis-je être remboursé(e) ?', html`Les règles d’annulation et de remboursement sont sur la page <a href="/conditions">Conditions</a>.`)}
${question('Faut-il une adresse e-mail ?', 'Non, le Club ne vous la demande pas. Pour un événement payant, le prestataire de paiement peut en demander une pour envoyer le reçu.')}</div>
<aside class="encart-dore"><h2>${icone('message')}Contact direct</h2>
${wa && html`<a class="bouton" href="${wa}" target="_blank" rel="noopener">Écrire sur WhatsApp</a>`}${r.contact_email && html`<a class="bouton ${wa ? 'bouton-discret' : ''}" href="mailto:${r.contact_email}">${icone('courrier')}Envoyer un e-mail</a>`}${!wa && !r.contact_email && html`<p>Les coordonnées du Club seront affichées ici très bientôt.</p>`}
<a class="bouton bouton-discret" href="/mon-inscription">${icone('ticket')}Retrouver mon inscription</a></aside></div></section>`,
  });
}

const info = (v) => v || html`<mark>À compléter</mark>`;
const legale = (r, titre, chemin, corps) => simple({ titre, r, chemin, indexer: true, description: `${titre} du site ${NOM}.`, corps });
export const mentions = ({ reglages: r }) => legale(r, 'Mentions légales', '/mentions-legales', html`<h2>Éditeur du site</h2><p>${info(r.responsable_nom)}<br>${info(r.responsable_statut)}<br>${info(r.responsable_adresse)}</p><h2>Contact</h2><p>WhatsApp : ${info(r.contact_whatsapp)}<br>E-mail : ${info(r.contact_email)}</p><h2>Hébergement</h2><p>${info(r.hebergeur)}</p>`);
export const conditions = ({ reglages: r }) => legale(r, 'Conditions', '/conditions', html`${r.conditions ? texteMisEnForme(r.conditions) : html`<p><mark>À compléter</mark> : conditions de participation, d’annulation et de remboursement.</p>`}<h2>Paiement</h2>${(r.virement_wero || r.virement_whatsapp || r.virement_iban) && html`<p>Le paiement se fait par virement (${nomVirement(r)}), dans un délai de ${enJours(joursVirement(r))}. L’inscription est confirmée quand le Club a reçu l’argent ; passé ce délai, la place est rendue.</p>`}<p>Les paiements par carte sont traités par un prestataire sécurisé. Le Club ne reçoit et ne conserve aucune donnée de carte bancaire. L’inscription est confirmée uniquement lorsque le paiement est validé.</p>`);
export const confidentialite = ({ reglages: r }) => legale(r, 'Confidentialité', '/confidentialite', html`
<h2>Responsable</h2><p>${info(r.responsable_nom)}, ${info(r.responsable_adresse)}. Contact : ${info(r.contact_email)}</p>
<h2>Données et finalités</h2><ul><li>Prénom, nom et numéro WhatsApp : gérer votre inscription, éviter les doublons et vous donner accès au groupe de l’événement.</li><li>Pays de résidence et difficulté principale, si vous les indiquez : adapter le contenu de l’événement.</li><li>Montant et état du paiement : confirmer votre place et tenir la comptabilité. Aucune donnée de carte bancaire n’est conservée par le Club.</li><li>Accord pour les actualités, s’il est donné : vous annoncer les prochains événements sur WhatsApp.</li></ul>
<h2>Bases légales</h2><p>L’inscription repose sur l’exécution de votre demande, la comptabilité sur une obligation légale, et les actualités sur votre consentement, que vous pouvez <a href="/desinscription">retirer à tout moment</a>.</p>
<h2>Groupes WhatsApp</h2><p>Selon le type de groupe, votre numéro et certains éléments de votre profil peuvent être visibles par les autres membres. WhatsApp applique sa propre politique de confidentialité.</p>
<h2>Destinataires</h2><p>L’équipe du Club, l’hébergeur du site et, pour les événements payants, le prestataire de paiement ou la banque du Club.</p>
<h2>Durée de conservation</h2><p>${r.conservation_mois ? `Votre identité est effacée ${r.conservation_mois} mois après la fin de l’événement. Les montants encaissés sont conservés pour la durée légale applicable à la comptabilité.` : html`<mark>À compléter</mark>`}</p>
<h2>Vos droits</h2><p>Vous pouvez demander l’accès, la rectification, l’effacement ou la limitation de vos données, ou vous opposer à leur traitement, en écrivant au contact ci-dessus. Vous pouvez aussi saisir l’autorité de protection des données de votre pays (en France, la CNIL).</p>
<h2>Cookies</h2><p>Le site utilise uniquement un cookie technique, qui permet de retrouver votre inscription depuis le même appareil. Aucun cookie publicitaire ni de mesure d’audience.</p>`);
export { nomPays, FUSEAUX };
