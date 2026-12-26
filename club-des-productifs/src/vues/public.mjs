import { html, brut, texteMisEnForme, lignes, montant, quand, jourMois, dateHeure, PAYS, nomPays, FUSEAUX } from '../outils.mjs';
import { config } from '../config.mjs';
import { TYPES, FORMATS, etatPublic, placesRestantes, finInscriptions } from '../evenements.mjs';
import { reservationActive, reprenable } from '../inscriptions.mjs';
import { lienAssistance } from '../reglages.mjs';
import { page, arc, NOM } from './commun.mjs';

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

// Fiche horizontale du programme : visuel, titre, description, date, horaires, format, places, tarif, inscription.
const ICONES = {
  date: 'M7 3v4M17 3v4M4 9.5h16M5.5 5h13A1.5 1.5 0 0 1 20 6.500v12a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 18.500v-12A1.500 1.500 0 0 1 5.500 5z',
  heure: 'M12 7v5l3.500 2M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17z',
  en_ligne: 'M3.500 7.500A1.500 1.500 0 0 1 5 6h9a1.500 1.500 0 0 1 1.500 1.500v9A1.500 1.500 0 0 1 14 18H5a1.500 1.500 0 0 1-1.500-1.500zM15.500 11l5-3v8l-5-3',
  lieu: 'M12 21s7-6.200 7-11.500a7 7 0 1 0-14 0C5 14.800 12 21 12 21zM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',
  places: 'M9 11.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20c0-3.500 2.900-5.500 6.500-5.500s6.500 2 6.500 5.500M16 4.800a3.500 3.500 0 0 1 0 6.400M18 15c2.200.700 3.500 2.400 3.500 5',
};
const icone = (n) => html`<svg class="icone" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${ICONES[n]}"/></svg>`;
function ligne(ev, inscrit) {
  const q = quand(ev), etat = etatPublic(ev);
  return html`<article class="ligne etat-${etat}"><img class="ligne-visuel" src="${visuel(ev)}" alt="" width="1200" height="675" loading="lazy">
<div class="ligne-corps"><p class="carte-type">${TYPES[ev.type]}</p>${inscrit && html`<p class="badge">Vous êtes inscrit(e)</p>`}<h3><a href="/evenements/${ev.slug}">${ev.titre}</a></h3>${ev.accroche && html`<p class="ligne-accroche">${ev.accroche}</p>`}
<ul class="infos"><li>${icone('date')}<span>${q.date}</span></li>${q.heures && html`<li>${icone('heure')}<span>${q.heures}</span></li>`}<li>${icone(ev.format === 'en_ligne' ? 'en_ligne' : 'lieu')}<span>${ou(ev)}</span></li><li class="places-restantes">${icone('places')}<span>${places(ev)}</span></li></ul>
<div class="ligne-bas"><b class="prix">${prix(ev)}</b><span class="bouton ${etat === 'ouvert' && !inscrit ? '' : 'bouton-discret'}" aria-hidden="true">${inscrit ? 'Voir la fiche' : ACTION[etat]}</span></div></div></article>`;
}

export function accueil({ evenements, reglages: r }) {
  const aVenir = evenements.filter((e) => ['ouvert', 'complet', 'clos'].includes(etatPublic(e)));
  const vedette = aVenir.find((e) => etatPublic(e) === 'ouvert') ?? aVenir[0];
  const autres = aVenir.filter((e) => e !== vedette).slice(0, 6);
  return page({
    reglages: r, chemin: '/', actif: '/',
    description: 'Masterclass, ateliers, challenges et formations pour mieux gérer votre temps, avancer sur vos projets et prendre soin de votre repos.',
    contenu: html`
<section class="hero">${arc()}<div class="cadre hero-grille ${vedette ? '' : 'hero-seul'}">
<div><h1>Reprenez la main sur votre <em>temps</em>.</h1>
<p class="chapo">Le Club des Productifs organise des masterclass, ateliers, challenges et formations pour mieux gérer votre temps, avancer sur vos projets et prendre soin de votre repos.</p>
<p class="actions"><a class="bouton" href="/evenements">Voir les événements</a>${r.chaine_whatsapp && html`<a class="bouton bouton-contour" href="${r.chaine_whatsapp}" rel="noopener">Suivre la chaîne WhatsApp</a>`}</p></div>
${vedette && html`<div class="hero-prochain"><p class="hero-legende">Prochain rendez-vous</p>${carte(vedette, { titre: 'h2', vedette: true })}</div>`}
</div></section>
${autres.length > 0 ? html`<section class="bande"><div class="cadre"><div class="titre-ligne"><h2>Aussi au programme</h2><a href="/evenements">Tous les événements</a></div><div class="cartes">${autres.map((e) => carte(e))}</div></div></section>`
      : !vedette && html`<section class="bande"><div class="cadre vide"><h2>Le programme arrive</h2><p>Aucun événement n’est ouvert pour le moment. Revenez bientôt.</p></div></section>`}
<section class="bande bande-claire"><div class="cadre"><h2>Produire mieux, se reposer vraiment</h2><dl class="piliers">
<div><dt>Le temps</dt><dd>Choisir ses priorités et leur réserver une vraie place dans la semaine.</dd></div>
<div><dt>La productivité</dt><dd>Des méthodes simples, à appliquer sur vos propres tâches dès le lendemain.</dd></div>
<div><dt>Le repos</dt><dd>Le planifier comme le reste, pour que l’effort dure.</dd></div>
<div><dt>Les projets</dt><dd>Passer de l’idée au premier pas, puis aller jusqu’au bout.</dd></div></dl></div></section>
<section class="bande"><div class="cadre etapes-grille"><h2>De l’inscription au groupe WhatsApp</h2><ol class="etapes">
<li><h3>Choisissez un événement</h3><p>Chaque fiche indique la date, les horaires, le format, le tarif et les places restantes.</p></li>
<li><h3>Inscrivez-vous</h3><p>Prénom, nom et numéro WhatsApp suffisent. Pour un événement payant, le règlement se fait sur une page sécurisée.</p></li>
<li><h3>Rejoignez le groupe</h3><p>Un bouton ouvre WhatsApp. Vous y recevez le lien de connexion, les rappels et les ressources.</p></li></ol></div></section>
<section class="bande bande-nuit"><div class="cadre appel"><div><h2>Un club porté par ${r.fondatrice_nom}</h2><p>Organisation, discipline, efficacité, impact : quatre mots qui guident chaque rendez-vous.</p></div><a class="bouton bouton-contour" href="/a-propos">Découvrir le Club</a></div></section>`,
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
    contenu: html`<section class="titre-page titre-programme"><div class="cadre"><img src="/img/embleme.webp" alt="" width="150" height="106"><h1>Événements</h1><p class="chapo">Masterclass, ateliers, challenges et formations, gratuits ou payants, en ligne ou en présentiel.</p></div></section>
<section class="bande bande-programme"><div class="cadre programme"><div><h2>Prochains événements</h2>
<div class="filtres" role="group" aria-label="Filtrer les événements">${choix('type', 'Type', typesPresents)}${choix('tarif', 'Tarif', [['gratuit', 'Gratuit'], ['payant', 'Payant']])}${choix('format', 'Format', [['en_ligne', 'En ligne'], ['presentiel', 'En présentiel']])}</div>
${aVenir.length ? html`<div class="lignes">${aVenir.map((e) => ligne(e, inscrits.has(e.id)))}</div>`
      : html`<div class="vide vide-cadre"><p>${f.type || f.tarif || f.format ? 'Aucun événement à venir ne correspond à ces critères.' : 'Aucun événement n’est programmé pour le moment.'}</p>${(f.type || f.tarif || f.format) && html`<a class="bouton bouton-discret" href="/evenements">Effacer les filtres</a>`}</div>`}
${passes.length > 0 && html`<h2 class="titre-passes">Déjà passés</h2><div class="lignes">${passes.map((e) => ligne(e))}</div>`}</div>
<aside class="encart-dore"><h2>Bon à savoir</h2><ul class="objectifs"><li>Prénom, nom et numéro WhatsApp suffisent pour s’inscrire</li><li>Les événements payants se règlent sur une page sécurisée</li><li>Rappels, lien de connexion et ressources arrivent dans le groupe WhatsApp</li></ul>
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

function formulaire(ev, v, erreurs) {
  const choix = lignes(ev.choix_difficulte), payant = ev.prix > 0;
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
<button class="bouton bouton-large">${payant ? `Continuer vers le paiement · ${prix(ev)}` : 'Valider mon inscription'}</button>
${payant && html`<p class="aide">Vous réglez sur la page sécurisée de notre prestataire, qui peut demander votre e-mail pour le reçu. Votre place est tenue 30 minutes. <a href="/conditions">Conditions et remboursement</a></p>`}</form>`;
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
<section class="titre-page titre-fiche"><div class="cadre"><p class="fil"><a href="/evenements">Événements</a></p><h1>${ev.titre}</h1>${ev.accroche && html`<p class="chapo">${ev.accroche}</p>`}</div></section>
<div class="cadre fiche"><div class="fiche-corps"><img class="fiche-visuel" src="${visuel(ev)}" alt="" width="1200" height="675">
<div class="texte">${texteMisEnForme(ev.description)}</div>
${objectifs.length > 0 && html`<h2>Ce que vous allez en retirer</h2><ul class="objectifs">${objectifs.map((o) => html`<li>${o}</li>`)}</ul>`}</div>
<aside class="billet" aria-label="Informations pratiques"><dl>
<div><dt>Date</dt><dd>${q.date}</dd></div>
${q.heures && html`<div><dt>Horaires</dt><dd>${q.heures}${ev.debut && html`<span class="heure-locale" data-debut="${ev.debut.toISOString()}" data-fuseau="${ev.fuseau}" hidden></span>`}</dd></div>`}
<div><dt>Format</dt><dd>${ou(ev)}</dd></div><div><dt>Places</dt><dd>${places(ev)}${limite && html`<br><small>${limite}</small>`}</dd></div></dl>
<div class="billet-bas"><b class="prix">${prix(ev)}</b>${etat === 'ouvert' && !mienne && html`<a class="bouton" href="#inscription">Je m’inscris</a>`}<button class="bouton bouton-contour" type="button" data-partager="${url}" data-titre="${ev.titre}">Partager</button></div></aside></div>
<section class="bande bande-claire" id="inscription"><div class="cadre cadre-etroit">
${mienne && mienne.statut === 'confirmee' ? html`<h2>Vous êtes déjà inscrit(e)</h2><p>Votre place est confirmée. Votre page personnelle contient votre référence et l’accès au groupe WhatsApp.</p><p><a class="bouton" href="${lienMien}">Voir mon inscription</a></p>`
    : reprise && (etat === 'ouvert' || reservationActive(mienne)) ? html`<h2>${reservationActive(mienne) ? 'Votre place vous attend' : 'Votre réservation a expiré'}</h2><p>${abandon ? 'Le paiement n’a pas été finalisé : rien n’a été débité. ' : ''}${reservationActive(mienne) ? 'Terminez le paiement pour confirmer votre inscription.' : 'Des places sont encore disponibles, vous pouvez relancer le paiement.'}</p>${repriseBouton(lienMien)}`
    : etat === 'ouvert' ? html`<h2>Inscription</h2>${abandon && html`<p class="alerte" role="status">Le paiement n’a pas été finalisé : rien n’a été débité. Pour reprendre, remplissez le formulaire avec le même numéro.</p>`}${formulaire(ev, valeurs, erreurs)}`
    : html`<h2>${messages[etat][0]}</h2><p>${messages[etat][1]}</p><p><a class="bouton bouton-discret" href="/evenements">Voir le programme</a></p>`}
</div></section>${etat === 'ouvert' && !mienne && html`<div class="barre-mobile"><span><b class="prix">${prix(ev)}</b>${places(ev)}</span><a class="bouton" href="#inscription">Je m’inscris</a></div>`}`,
  });
}
const repriseBouton = (lien) => html`<form method="post" action="${lien}/payer"><button class="bouton">Reprendre le paiement</button></form>`;

const blocWhatsApp = (ev, r, reference) => {
  const aide = lienAssistance(r, `Bonjour, je n’arrive pas à rejoindre le groupe WhatsApp de « ${ev.titre} ».${reference ? ` Ma référence : ${reference}.` : ''}`);
  return html`<div class="whatsapp"><h2>Dernière étape : le groupe WhatsApp</h2>
<p>Les informations pratiques, les rappels et le lien de connexion y sont envoyés. Le bouton ouvre WhatsApp ; c’est vous qui confirmez votre entrée dans le groupe.</p>
<a class="bouton bouton-whatsapp" href="${ev.lien_whatsapp}" target="_blank" rel="noopener noreferrer">Rejoindre le groupe WhatsApp</a>
<details><summary>Le bouton ne fonctionne pas ?</summary><p>Réessayez avec le bouton ci-dessus, ou copiez le lien et ouvrez-le dans WhatsApp sur votre téléphone.</p><p><button class="bouton bouton-discret" type="button" data-copier="${ev.lien_whatsapp}">Copier le lien du groupe</button>${aide && html` <a href="${aide}" target="_blank" rel="noopener">Demander de l’aide sur WhatsApp</a>`}</p></details></div>`;
};
const aideContact = (r, texte) => { const l = lienAssistance(r, texte); return l && html`<p><a href="${l}" target="_blank" rel="noopener">Contacter le Club sur WhatsApp</a></p>`; };

export function monInscription({ i, ev, reglages: r, lien, retour }) {
  const q = quand(ev);
  const recap = html`<dl class="recap"><div><dt>Événement</dt><dd>${ev.titre}</dd></div><div><dt>Date</dt><dd>${q.date}${q.heures && html`<br>${q.heures}`}</dd></div><div><dt>Format</dt><dd>${ou(ev)}</dd></div>
<div><dt>Participant</dt><dd>${i.prenom} ${i.nom}</dd></div>${i.montant > 0 && html`<div><dt>Tarif</dt><dd>${montant(i.montant, i.devise)}</dd></div>`}<div><dt>Référence</dt><dd class="reference">${i.reference} <button class="lien" type="button" data-copier="${i.reference}">Copier</button></dd></div></dl>`;
  let titre, corps;
  if (i.statut === 'confirmee') {
    titre = `C’est confirmé, ${i.prenom}.`;
    corps = html`${blocWhatsApp(ev, r, i.reference)}${recap}<p class="aide">Conservez votre référence : avec votre numéro, elle permet de <a href="/mon-inscription">retrouver cette page</a> à tout moment.</p>`;
  } else if (i.statut_paiement === 'rembourse') {
    titre = 'Inscription annulée et remboursée'; corps = html`<p>Le remboursement a été demandé. Selon votre banque, il peut mettre quelques jours à apparaître.</p>${recap}${aideContact(r, `Bonjour, une question sur mon remboursement ${i.reference}.`)}`;
  } else if (reprenable(i)) {
    const active = reservationActive(i), refus = i.statut_paiement === 'refuse';
    titre = refus ? 'Paiement refusé' : active ? 'Paiement en attente' : 'Réservation expirée';
    corps = html`<p>${refus ? 'Votre banque a refusé le paiement : rien n’a été débité. Vous pouvez réessayer, avec une autre carte si besoin.'
      : active ? (retour ? 'Nous n’avons pas encore reçu la confirmation du paiement. Si vous venez de payer, actualisez cette page dans un instant : ne payez pas une seconde fois.' : 'Votre place est tenue pendant le paiement. L’accès au groupe WhatsApp s’affichera ici dès que le paiement sera validé.')
      : 'Le paiement n’a pas été finalisé à temps et la place a été remise à disposition. Vous pouvez relancer le paiement s’il reste de la place.'}</p>
<div class="actions">${retour && !refus && html`<a class="bouton" href="${lien}?retour=paiement">Actualiser</a>`}${(!retour || refus) && repriseBouton(lien)}</div>${recap}${aideContact(r, `Bonjour, une question sur mon paiement ${i.reference}.`)}`;
  } else {
    titre = 'Inscription annulée'; corps = html`<p>Cette inscription n’est plus active.</p>${recap}${aideContact(r, `Bonjour, une question sur mon inscription ${i.reference}.`)}`;
  }
  return simple({ titre, onglet: 'Mon inscription', corps, r, classe: `suivi-${i.statut}` });
}

export const dejaInscrit = ({ ev, reglages: r }) => simple({
  titre: 'Ce numéro est déjà inscrit', r,
  corps: ev.prix === 0
    ? html`<p>Votre place pour « ${ev.titre} » est bien confirmée, il n’y a rien à refaire.</p>${blocWhatsApp(ev, r)}`
    : html`<p>Une inscription confirmée existe déjà pour « ${ev.titre} » avec ce numéro. Rien n’a été débité. Pour retrouver l’accès au groupe WhatsApp, utilisez votre référence.</p><p><a class="bouton" href="/mon-inscription">Retrouver mon inscription</a></p>${aideContact(r, `Bonjour, je suis inscrit(e) à « ${ev.titre} » et je n’ai plus ma référence.`)}`,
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
  contenu: html`<section class="titre-page"><div class="cadre cadre-etroit"><h1>${titre}</h1></div></section><section class="bande"><div class="cadre cadre-etroit texte ${classe}">${corps}</div></section>`,
});
export const erreurPage = ({ titre, texte, r }) => simple({ titre, r, corps: html`<p>${texte}</p><p><a class="bouton" href="/evenements">Voir les événements</a></p>` });

export const simulationPage = ({ p, ev, r }) => simple({
  titre: 'Paiement simulé', r,
  corps: html`<p>Cette page remplace celle du prestataire de paiement pendant les essais. Aucun argent n’est échangé.</p><dl class="recap"><div><dt>Événement</dt><dd>${ev.titre}</dd></div><div><dt>Montant</dt><dd>${montant(p.montant, p.devise)}</dd></div></dl>
<form method="post" class="actions"><button class="bouton" name="choix" value="payer">Accepter le paiement</button><button class="bouton bouton-discret" name="choix" value="refuser">Refuser la carte</button><button class="bouton bouton-discret" name="choix" value="abandonner">Abandonner</button></form>`,
});

export const aPropos = ({ reglages: r }) => page({
  reglages: r, titre: 'À propos', chemin: '/a-propos', actif: '/a-propos', description: `La vision du Club des Productifs et sa fondatrice, ${r.fondatrice_nom}.`,
  contenu: html`<section class="hero hero-apropos">${arc()}<div class="cadre hero-grille"><div><h1>Un temps pour chaque chose</h1><p class="chapo">Le Club des Productifs accompagne les personnes qui souhaitent mieux gérer leur temps, augmenter leur productivité, prendre soin de leur repos et concrétiser leurs projets.</p></div><img src="/img/logo.webp" alt="" width="420" height="381"></div></section>
<section class="bande"><div class="cadre deux"><div class="texte"><h2>Ce que le Club organise</h2><p>Des masterclass, des ateliers, des challenges et des formations. Certains rendez-vous sont gratuits, d’autres payants ; ils ont lieu en ligne ou en présentiel.</p><p>Entre deux événements, tout se passe sur WhatsApp : informations pratiques, rappels, ressources et échanges entre participants.</p></div>
<dl class="mots"><div><dt>Organisation</dt><dd>Voir clair dans sa semaine avant qu’elle ne commence.</dd></div><div><dt>Discipline</dt><dd>Tenir ce que l’on a décidé, un jour après l’autre.</dd></div><div><dt>Efficacité</dt><dd>Mettre l’énergie là où elle compte.</dd></div><div><dt>Impact</dt><dd>Mener ses projets jusqu’au résultat.</dd></div></dl></div></section>
<section class="bande bande-claire"><div class="cadre ${r.fondatrice_photo ? 'deux fondatrice' : 'cadre-etroit'}">${r.fondatrice_photo && html`<img src="${r.fondatrice_photo}" alt="${r.fondatrice_nom}" loading="lazy">`}<div class="texte"><h2>${r.fondatrice_nom}</h2><p class="role">Fondatrice du Club des Productifs</p>${r.fondatrice_texte ? texteMisEnForme(r.fondatrice_texte) : html`<p>${r.fondatrice_nom} porte le projet du Club des Productifs : un espace permanent où se retrouvent celles et ceux qui veulent mieux gérer leur temps, sans sacrifier leur repos.</p>`}<p><a class="bouton" href="/evenements">Voir les événements</a></p></div></div></section>`,
});

const info = (v) => v || html`<mark>À compléter</mark>`;
const legale = (r, titre, chemin, corps) => simple({ titre, r, chemin, indexer: true, description: `${titre} du site ${NOM}.`, corps });
export const mentions = ({ reglages: r }) => legale(r, 'Mentions légales', '/mentions-legales', html`<h2>Éditeur du site</h2><p>${info(r.responsable_nom)}<br>${info(r.responsable_statut)}<br>${info(r.responsable_adresse)}</p><h2>Contact</h2><p>WhatsApp : ${info(r.contact_whatsapp)}<br>E-mail : ${info(r.contact_email)}</p><h2>Hébergement</h2><p>${info(r.hebergeur)}</p>`);
export const conditions = ({ reglages: r }) => legale(r, 'Conditions', '/conditions', html`${r.conditions ? texteMisEnForme(r.conditions) : html`<p><mark>À compléter</mark> : conditions de participation, d’annulation et de remboursement.</p>`}<h2>Paiement</h2><p>Les paiements sont traités par un prestataire sécurisé. Le Club ne reçoit et ne conserve aucune donnée de carte bancaire. L’inscription est confirmée uniquement lorsque le paiement est validé.</p>`);
export const confidentialite = ({ reglages: r }) => legale(r, 'Confidentialité', '/confidentialite', html`
<h2>Responsable</h2><p>${info(r.responsable_nom)}, ${info(r.responsable_adresse)}. Contact : ${info(r.contact_email)}</p>
<h2>Données et finalités</h2><ul><li>Prénom, nom et numéro WhatsApp : gérer votre inscription, éviter les doublons et vous donner accès au groupe de l’événement.</li><li>Pays de résidence et difficulté principale, si vous les indiquez : adapter le contenu de l’événement.</li><li>Montant et état du paiement : confirmer votre place et tenir la comptabilité. Aucune donnée de carte bancaire n’est conservée par le Club.</li><li>Accord pour les actualités, s’il est donné : vous annoncer les prochains événements sur WhatsApp.</li></ul>
<h2>Bases légales</h2><p>L’inscription repose sur l’exécution de votre demande, la comptabilité sur une obligation légale, et les actualités sur votre consentement, que vous pouvez <a href="/desinscription">retirer à tout moment</a>.</p>
<h2>Groupes WhatsApp</h2><p>Selon le type de groupe, votre numéro et certains éléments de votre profil peuvent être visibles par les autres membres. WhatsApp applique sa propre politique de confidentialité.</p>
<h2>Destinataires</h2><p>L’équipe du Club, l’hébergeur du site et, pour les événements payants, le prestataire de paiement.</p>
<h2>Durée de conservation</h2><p>${r.conservation_mois ? `Votre identité est effacée ${r.conservation_mois} mois après la fin de l’événement. Les montants encaissés sont conservés pour la durée légale applicable à la comptabilité.` : html`<mark>À compléter</mark>`}</p>
<h2>Vos droits</h2><p>Vous pouvez demander l’accès, la rectification, l’effacement ou la limitation de vos données, ou vous opposer à leur traitement, en écrivant au contact ci-dessus. Vous pouvez aussi saisir l’autorité de protection des données de votre pays (en France, la CNIL).</p>
<h2>Cookies</h2><p>Le site utilise uniquement un cookie technique, qui permet de retrouver votre inscription depuis le même appareil. Aucun cookie publicitaire ni de mesure d’audience.</p>`);
export { nomPays, FUSEAUX };
