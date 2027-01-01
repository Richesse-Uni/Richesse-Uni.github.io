// Point d'entrée unique : une Request entre, une Response sort. Aucune dépendance à un hébergeur.
import { config, ErreurConfiguration } from './config.mjs';
import { requete, une } from './bd.mjs';
import { autorise, memeOrigine, entetesSecurite, normaliserReference, cheminInscription } from './securite.mjs';
import { normaliserTelephone, texteCourt, paysConnu, lignes, estUuid, journaliser } from './outils.mjs';
import * as ev from './evenements.mjs';
import * as ins from './inscriptions.mjs';
import { lireNotificationStripe, ErreurPaiement } from './prestataires.mjs';
import { lireReglages, joursVirement } from './reglages.mjs';
import * as vue from './vues/public.mjs';
import { admin } from './admin.mjs';
import { pageHtml, rediriger, lireCookies, formulaire, ajouterCookie } from './http.mjs';

const COOKIE = 'cdp_inscriptions';

// Le navigateur se souvient de ses propres inscriptions (cookie inaccessible au JavaScript).
const memoriser = (req, rep, i) => {
  const lien = `${i.id}.${cheminInscription(i).split('/').pop()}`;
  const autres = (lireCookies(req)[COOKIE] ?? '').split('~').filter((x) => x && !x.startsWith(i.id)).slice(0, 9);
  return ajouterCookie(rep, req, COOKIE, [lien, ...autres].join('~'), 180 * 86400);
};
async function mesInscriptions(req) {
  const l = [];
  for (const x of (lireCookies(req)[COOKIE] ?? '').split('~').slice(0, 10)) {
    const [id, jeton] = x.split('.');
    const i = jeton && await ins.parLienPrive(id, jeton);
    if (i) l.push(i);
  }
  return l;
}
const mienne = async (req, evenementId) => (await mesInscriptions(req)).find((i) => i.evenement_id === evenementId) ?? null;

const introuvable = async () => pageHtml(vue.erreurPage({ titre: 'Page introuvable', texte: 'Cette adresse ne correspond à aucune page. L’événement a peut-être été retiré du programme.', r: await lireReglages() }), 404);
const tropDeDemandes = async () => pageHtml(vue.erreurPage({ titre: 'Trop de demandes', texte: 'De nombreuses demandes viennent de votre connexion. Patientez quelques minutes, puis réessayez.', r: await lireReglages() }), 429);

async function voirFiche(req, slug, url) {
  const e = await ev.parSlug(slug);
  if (!e) return introuvable();
  let apercu = false;
  if (ev.etatPublic(e) === 'invisible') {
    if (!(await admin.estConnecte(req))) return introuvable();
    apercu = true;
  }
  const m = await mienne(req, e.id);
  return pageHtml(vue.fiche({ ev: e, reglages: await lireReglages(), mienne: m && (m.statut === 'confirmee' || ins.reprenable(m)) ? m : null,
    lienMien: m && cheminInscription(m), abandon: url.searchParams.get('paiement') === 'abandonne', apercu }));
}

function lireInscription(f, e) {
  const v = {
    prenom: texteCourt(f.get('prenom'), 60), nom: texteCourt(f.get('nom'), 80), indicatif: texteCourt(f.get('indicatif'), 2), telephone: texteCourt(f.get('telephone'), 25),
    pays: e.demander_pays ? texteCourt(f.get('pays'), 2) : '', difficulte: e.demander_difficulte ? texteCourt(f.get('difficulte'), 500) : '',
    accord_actualites: f.get('accord_actualites') === 'oui',
    paiement: f.get('paiement') === 'carte' ? 'carte' : 'virement',
  };
  const err = {};
  if (!v.prenom) err.prenom = 'Indiquez votre prénom.';
  if (!v.nom) err.nom = 'Indiquez votre nom.';
  const tel = normaliserTelephone(v.telephone, v.indicatif);
  if (!v.telephone) err.telephone = 'Indiquez votre numéro WhatsApp.';
  else if (!tel) err.telephone = 'Ce numéro n’est pas valide pour le pays choisi. Vérifiez l’indicatif et le nombre de chiffres.';
  if (v.pays && !paysConnu(v.pays)) v.pays = '';
  const choix = lignes(e.choix_difficulte);
  if (choix.length && !choix.includes(v.difficulte)) v.difficulte = '';
  return { v, err, tel };
}

async function versPaiement(i, e, r) {
  const p = await ins.ouvrirPaiement(i.id);
  if (p.url) return rediriger(p.url);
  if (p.confirmee) return null;
  return pageHtml(vue.erreurPage(p.complet
    ? { titre: 'Cet événement est complet', texte: `Votre réservation pour « ${e.titre} » avait expiré et les dernières places ont été prises. Rien n’a été débité.`, r }
    : { titre: 'Les inscriptions sont closes', texte: `Il n’est plus possible de régler l’inscription à « ${e.titre} ». Rien n’a été débité.`, r }), 409);
}

async function versVirement(i, e, r) {
  const p = await ins.choisirVirement(i.id, joursVirement(r));
  if (p.attente || p.confirmee) return rediriger(cheminInscription(i));
  return pageHtml(vue.erreurPage(p.complet
    ? { titre: 'Cet événement est complet', texte: `Votre réservation pour « ${e.titre} » avait expiré et les dernières places ont été prises. Ne faites pas de virement.`, r }
    : { titre: 'Le virement n’est pas possible', texte: `L’inscription à « ${e.titre} » ne peut plus être réglée par virement.`, r }), 409);
}

async function sInscrire(req, slug, ip) {
  const e = await ev.parSlug(slug);
  if (!e || ev.etatPublic(e) === 'invisible') return introuvable();
  if (!(await autorise('inscription', ip, 40, 10))) return tropDeDemandes();
  const r = await lireReglages(), f = await formulaire(req);
  if (f.get('site_web')) return rediriger(`/evenements/${e.slug}`); // piège à robots
  const { v, err, tel } = lireInscription(f, e);
  if (Object.keys(err).length) return pageHtml(vue.fiche({ ev: e, reglages: r, valeurs: v, erreurs: err }), 422);

  const s = await ins.inscrire(e.id, { ...v, telephone: tel });
  if (s.issue === 'complet' || s.issue === 'ferme') return pageHtml(vue.fiche({ ev: await ev.parId(e.id), reglages: r }), 409);
  const i = s.inscription;
  const proprietaire = (await mienne(req, e.id))?.id === i.id;
  if (s.issue === 'deja_confirmee')
    // Connaître un numéro ne suffit pas pour voir l'inscription d'une autre personne.
    return proprietaire ? rediriger(cheminInscription(i)) : pageHtml(vue.dejaInscrit({ ev: s.ev, reglages: r }));
  if (s.issue === 'confirmee') return memoriser(req, rediriger(cheminInscription(i)), i);
  const virement = ev.virementPossible(s.ev) && (f.get('paiement') !== 'carte' || !ev.cartePossible());
  // Avec le seul numéro d'une autre personne, on ne peut ni voir ni changer sa réservation par virement.
  if (s.reprise && !proprietaire && (virement || (await ins.derniereTentative(i.id))?.prestataire === 'virement')) return pageHtml(vue.dejaEnCours({ ev: s.ev, reglages: r }));
  let rep;
  try { rep = virement ? await versVirement(i, e, r) : await versPaiement(i, e, r); } catch (x) {
    if (!(x instanceof ErreurPaiement)) throw x;
    journaliser('erreur', { ou: 'paiement', inscription: i.id, message: x.message });
    rep = pageHtml(vue.fiche({ ev: e, reglages: r, valeurs: v, erreurs: { general: 'La page de paiement ne répond pas pour le moment. Rien n’a été débité et votre place est tenue : réessayez dans un instant.' } }), 502);
  }
  if (!rep) return pageHtml(vue.dejaInscrit({ ev: s.ev, reglages: r }));
  return s.reprise ? rep : memoriser(req, rep, i);
}

async function voirInscription(req, id, jeton, url) {
  let i = await ins.parLienPrive(id, jeton);
  if (!i) return introuvable();
  const retour = url.searchParams.get('retour') === 'paiement';
  // Le retour du navigateur ne prouve rien : seul le prestataire dit si le paiement est validé.
  if (i.statut !== 'confirmee' && ins.reprenable(i)) {
    try { i = await ins.verifierPaiement(i.id); } catch (x) { journaliser('erreur', { ou: 'verification', inscription: i.id, message: x.message }); }
  }
  return memoriser(req, pageHtml(vue.monInscription({ i, paiement: await ins.derniereTentative(i.id), ev: await ev.parId(i.evenement_id), reglages: await lireReglages(), lien: cheminInscription(i), retour })), i);
}

async function virement(req, id, jeton, etape) {
  const i = await ins.parLienPrive(id, jeton);
  if (!i) return introuvable();
  if (etape === 'virement-fait') { await ins.annoncerVirement(i.id); return rediriger(cheminInscription(i)); }
  return versVirement(i, await ev.parId(i.evenement_id), await lireReglages());
}

async function payer(req, id, jeton) {
  const i = await ins.parLienPrive(id, jeton);
  if (!i) return introuvable();
  const r = await lireReglages();
  try { return (await versPaiement(i, await ev.parId(i.evenement_id), r)) ?? rediriger(cheminInscription(i)); } catch (x) {
    if (!(x instanceof ErreurPaiement)) throw x;
    journaliser('erreur', { ou: 'paiement', inscription: i.id, message: x.message });
    return pageHtml(vue.erreurPage({ titre: 'La page de paiement ne répond pas', texte: 'Rien n’a été débité. Réessayez dans quelques instants.', r }), 502);
  }
}

async function retrouver(req, ip) {
  if (!(await autorise('retrouver', ip, 15, 15))) return tropDeDemandes();
  const f = await formulaire(req), v = { reference: texteCourt(f.get('reference'), 20), indicatif: texteCourt(f.get('indicatif'), 2), telephone: texteCourt(f.get('telephone'), 25) };
  const ref = normaliserReference(v.reference), tel = normaliserTelephone(v.telephone, v.indicatif);
  const i = ref && tel && await une('SELECT * FROM inscriptions WHERE reference = $1 AND telephone = $2', [ref, tel]);
  if (i) return memoriser(req, rediriger(cheminInscription(i)), i);
  return pageHtml(vue.retrouver({ reglages: await lireReglages(), valeurs: v, erreurs: { general: 'Aucune inscription ne correspond à cette référence et à ce numéro. Vérifiez les deux, puis réessayez.' } }), 404);
}

async function seDesinscrire(req, ip) {
  if (!(await autorise('desinscription', ip, 15, 15))) return tropDeDemandes();
  const f = await formulaire(req), v = { indicatif: texteCourt(f.get('indicatif'), 2), telephone: texteCourt(f.get('telephone'), 25) }, r = await lireReglages();
  const tel = normaliserTelephone(v.telephone, v.indicatif);
  if (!tel) return pageHtml(vue.desinscription({ reglages: r, valeurs: v, erreurs: { telephone: 'Ce numéro n’est pas valide pour le pays choisi.' } }), 422);
  await requete('UPDATE inscriptions SET accord_actualites = false, accord_actualites_le = now() WHERE telephone = $1 AND accord_actualites', [tel]);
  return pageHtml(vue.desinscription({ reglages: r, fait: true }));
}

async function notificationStripe(req) {
  const corps = await req.text();
  const n = lireNotificationStripe(corps, req.headers.get('stripe-signature'));
  if (!n) return new Response('signature invalide', { status: 400 });
  if (await une('SELECT 1 FROM notifications_paiement WHERE id = $1', [n.id])) return new Response('déjà traitée');
  if (n.effet === 'paye') await ins.enregistrerPaye(n);
  if (n.effet === 'expire') await ins.enregistrerExpire(n.session);
  if (n.effet === 'refuse') await ins.enregistrerRefus(n.paiementId);
  if (n.effet === 'rembourse') await ins.enregistrerRemboursement(n.paiementExterne, n.rembourse);
  // Enregistrée après traitement : en cas de panne, Stripe la renvoie et rien n'est perdu.
  await requete('INSERT INTO notifications_paiement (id, type) VALUES ($1,$2) ON CONFLICT DO NOTHING', [n.id, n.type]);
  return new Response('ok');
}

async function simulation(req, id) {
  if (config().prestataire !== 'simulation' || !estUuid(id)) return introuvable();
  const p = await une('SELECT * FROM paiements WHERE id = $1', [id]);
  if (!p) return introuvable();
  const i = await ins.inscriptionParId(p.inscription_id), e = await ev.parId(i.evenement_id);
  if (req.method === 'GET') return pageHtml(vue.simulationPage({ p, ev: e, r: await lireReglages() }));
  const choix = (await formulaire(req)).get('choix');
  if (choix === 'payer') { await requete(`UPDATE paiements SET paiement_externe = 'sim_paye_' || id WHERE id = $1 AND session_expire_le > now()`, [id]); return rediriger(`${cheminInscription(i)}?retour=paiement`); }
  if (choix === 'refuser') await ins.enregistrerRefus(id);
  return rediriger(`/evenements/${e.slug}?paiement=abandonne`);
}

async function media(id) {
  const m = estUuid(id) && await une('SELECT mime, contenu FROM images WHERE id = $1', [id]);
  if (!m) return new Response('introuvable', { status: 404 });
  return new Response(m.contenu, { headers: { 'content-type': m.mime, 'cache-control': 'public, max-age=31536000, immutable' } });
}
async function planDuSite() {
  const u = config().urlSite, es = await ev.catalogue();
  const l = ['/', '/evenements', '/a-propos', '/contact', '/mentions-legales', '/conditions', '/confidentialite', ...es.map((e) => `/evenements/${e.slug}`)];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${l.map((c) => `<url><loc>${u}${c}</loc></url>`).join('')}</urlset>`, { headers: { 'content-type': 'application/xml' } });
}

async function router(req, ip) {
  const url = new URL(req.url), chemin = url.pathname.replace(/(.)\/+$/, '$1'), s = chemin.split('/').slice(1), GET = req.method === 'GET', POST = req.method === 'POST';
  if (!GET && !POST) return new Response('méthode non autorisée', { status: 405, headers: { allow: 'GET, HEAD, POST' } });
  if (chemin === '/api/stripe') return POST ? notificationStripe(req) : introuvable();
  if (POST && !memeOrigine(req)) return new Response('Demande refusée : elle ne vient pas du site.', { status: 403 });
  if (s[0] === 'admin') return admin.router(req, s.slice(1), url, ip);

  if (s[0] === 'evenements' && s.length === 2) return GET ? voirFiche(req, s[1], url) : sInscrire(req, s[1], ip);
  if (s[0] === 'inscription' && s.length === 3 && GET) return voirInscription(req, s[1], s[2], url);
  if (s[0] === 'inscription' && s[3] === 'payer' && s.length === 4 && POST) return payer(req, s[1], s[2]);
  if (s[0] === 'inscription' && ['virement', 'virement-fait'].includes(s[3]) && s.length === 4 && POST) return virement(req, s[1], s[2], s[3]);
  if (s[0] === 'simulation' && s.length === 2) return simulation(req, s[1]);
  if (chemin === '/mon-inscription') return GET ? pageHtml(vue.retrouver({ reglages: await lireReglages() })) : retrouver(req, ip);
  if (chemin === '/desinscription') return GET ? pageHtml(vue.desinscription({ reglages: await lireReglages() })) : seDesinscrire(req, ip);
  if (!GET) return introuvable();
  if (s[0] === 'media' && s.length === 2) return media(s[1]);
  switch (chemin) {
    case '/': return pageHtml(vue.accueil({ evenements: await ev.catalogue(), reglages: await lireReglages() }));
    case '/evenements': {
      const q = (k, ok) => (ok.includes(url.searchParams.get(k)) ? url.searchParams.get(k) : '');
      return pageHtml(vue.catalogue({ evenements: await ev.catalogue(), reglages: await lireReglages(),
        inscrits: new Set((await mesInscriptions(req)).filter((i) => i.statut === 'confirmee').map((i) => i.evenement_id)),
        filtres: { type: q('type', Object.keys(ev.TYPES)), tarif: q('tarif', ['gratuit', 'payant']), format: q('format', ['en_ligne', 'presentiel']) } }));
    }
    case '/a-propos': return pageHtml(vue.aPropos({ reglages: await lireReglages() }));
    case '/contact': return pageHtml(vue.contact({ reglages: await lireReglages() }));
    case '/mentions-legales': return pageHtml(vue.mentions({ reglages: await lireReglages() }));
    case '/conditions': return pageHtml(vue.conditions({ reglages: await lireReglages() }));
    case '/confidentialite': return pageHtml(vue.confidentialite({ reglages: await lireReglages() }));
    case '/sitemap.xml': return planDuSite();
    case '/robots.txt': return new Response(`User-agent: *\nDisallow: /admin\nDisallow: /inscription/\nSitemap: ${config().urlSite}/sitemap.xml\n`, { headers: { 'content-type': 'text/plain' } });
    default: return introuvable();
  }
}

export async function traiter(req, { ip = 'inconnue' } = {}) {
  let rep, demo = false;
  try {
    demo = config().prestataire === 'simulation';
    const tete = req.method === 'HEAD';
    rep = await router(tete ? new Request(req.url, { headers: req.headers }) : req, ip);
    if (tete) rep = new Response(null, rep);
  } catch (e) {
    const chemin = new URL(req.url).pathname.replace(/^(\/inscription\/[^/]+\/).*/, '$1…'); // pas de lien privé dans les journaux
    journaliser('erreur', { ou: chemin, message: e.message, pile: e.stack?.split('\n').slice(1, 4).join(' | ') });
    rep = new Response(e instanceof ErreurConfiguration ? 'Le site n’est pas encore configuré. Consultez la documentation de déploiement.'
      : 'Une erreur est survenue. Rien n’a été perdu : réessayez dans quelques instants.', { status: 500, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  }
  for (const [k, v] of Object.entries(entetesSecurite)) rep.headers.set(k, v);
  if (demo) rep.headers.set('x-robots-tag', 'noindex'); // une démonstration ne doit pas sortir dans les moteurs de recherche
  if (!rep.headers.has('cache-control')) rep.headers.set('cache-control', 'private, no-store');
  return rep;
}
