// Recette du cahier des charges, annexe A : R01 à R18 (R02 et R14 sont complétés dans navigateur.test.mjs).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { baseNeuve, configurer, fauxStripe, notification, Visiteur, formulaireEvenement } from './aide.mjs';

const SECRET_LIEN = 'GROUPEsecret123';
let stripe, traiter, bd, ins, admin, sauvegarde;
let numero = 10_000_000;
const tel = () => `+336${++numero}`;
const personne = (o = {}) => ({ prenom: 'Awa', nom: 'Diop', indicatif: 'FR', telephone: tel(), ...o });

before(async () => {
  await baseNeuve('recette');
  stripe = await fauxStripe();
  configurer({ STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_WEBHOOK_SECRET: 'whsec_test', STRIPE_API: stripe.url });
  await (await import('../scripts/migrer.mjs')).migrer();
  ({ traiter } = await import('../src/app.mjs')); bd = await import('../src/bd.mjs'); ins = await import('../src/inscriptions.mjs'); sauvegarde = await import('../src/sauvegarde.mjs');
  admin = new Visiteur(traiter, '10.1.1.1');
  const r = await admin.aller('/admin/connexion', { identifiant: 'fortune', mot_de_passe: 'mot-de-passe-de-test' });
  assert.equal(r.vers, '/admin');
});
after(async () => { stripe.fermer(); await bd.obtenirBassin().end(); });

async function evenement(o = {}, publier = true) {
  const r = await admin.aller('/admin/evenements/nouveau', formulaireEvenement({ titre: `Test ${++numero}`, ...o }));
  assert.equal(r.code, 303, r.texte);
  const id = r.vers.match(/evenements\/([^?]+)/)[1];
  if (publier) assert.match((await admin.aller(`/admin/evenements/${id}/publier`, { x: 1 })).vers, /ok=publier/);
  return bd.une('SELECT * FROM evenements WHERE id = $1', [id]);
}
const inscriptions = (ev) => bd.requete('SELECT * FROM inscriptions WHERE evenement_id = $1 ORDER BY cree_le', [ev.id]);
const inscrire = (ev, v = new Visiteur(traiter), p = personne()) => v.aller(`/evenements/${ev.slug}`, p);
/** Va jusqu'à la page Stripe, renvoie le visiteur, sa session et son adresse de retour. */
async function versStripe(ev, p = personne()) {
  const v = new Visiteur(traiter), r = await inscrire(ev, v, p);
  assert.match(r.vers ?? r.texte, /^https:\/\/checkout\.stripe\.com/);
  const s = stripe.sessions.get(r.vers.split('/').pop());
  return { v, s, p, retour: s.succes.replace('http://club.test', '') };
}

test('R01 créer un événement gratuit : fiche, adresse et publication', async () => {
  const ev = await evenement({ titre: 'Planifier l’été : édition n° 1' }, false), v = new Visiteur(traiter);
  assert.equal(ev.slug, 'planifier-l-ete-edition-n-1');
  assert.equal((await v.aller(`/evenements/${ev.slug}`)).code, 404, 'un brouillon est invisible');
  await admin.aller(`/admin/evenements/${ev.id}/publier`, { x: 1 });
  const f = await v.aller(`/evenements/${ev.slug}`);
  assert.equal(f.code, 200); assert.match(f.texte, /Gratuit/); assert.match(f.texte, /vendredi 16 janvier 2099/);
  assert.match((await v.aller('/evenements')).texte, new RegExp(ev.slug));
  assert.ok(!f.texte.includes(SECRET_LIEN), 'le lien WhatsApp n’est pas sur la fiche publique');
});

test('R02 inscription valide : confirmée, référence et bouton WhatsApp', async () => {
  const ev = await evenement(), v = new Visiteur(traiter), r = await inscrire(ev, v, personne({ telephone: '06 11 22 33 44' }));
  const page = await v.suivre(r);
  assert.match(page.texte, /C’est confirmé, Awa/); assert.match(page.texte, /CDP-[0-9A-Z]{4}-[0-9A-Z]{4}/); assert.ok(page.texte.includes(SECRET_LIEN));
  assert.match((await v.aller('/evenements')).texte, /Vous êtes inscrit/); assert.ok(!(await new Visiteur(traiter).aller('/evenements')).texte.includes('Vous êtes inscrit'));
  const [i] = await inscriptions(ev);
  assert.equal(i.telephone, '+33611223344'); assert.equal(i.statut, 'confirmee');
});

test('R03 champs manquants ou téléphone invalide : erreur explicite, rien d’enregistré', async () => {
  const ev = await evenement();
  for (const [p, message] of [[{ prenom: '' }, /Indiquez votre prénom/], [{ nom: '  ' }, /Indiquez votre nom/], [{ telephone: '' }, /Indiquez votre numéro/], [{ telephone: '0612' }, /pas valide/], [{ telephone: 'abcdefgh' }, /pas valide/]]) {
    const r = await inscrire(ev, undefined, personne(p)); assert.equal(r.code, 422); assert.match(r.texte, message);
  }
  assert.equal((await inscriptions(ev)).length, 0);
});

test('R04 s’inscrire deux fois : pas de doublon, confirmation existante proposée', async () => {
  const ev = await evenement(), v = new Visiteur(traiter), p = personne({ telephone: '06 22 33 44 55' });
  const premier = await inscrire(ev, v, p);
  assert.equal((await inscrire(ev, v, { ...p, telephone: '+33 6 22 33 44 55' })).vers, premier.vers, 'même appareil : même confirmation');
  const autre = await inscrire(ev, new Visiteur(traiter), p);
  assert.match(autre.texte, /déjà inscrit/); assert.ok(!autre.texte.includes('Diop') && !autre.texte.includes('CDP-'), 'aucune donnée personnelle révélée');
  assert.equal((await inscriptions(ev)).length, 1);
  const simultane = personne(); await Promise.all(Array.from({ length: 8 }, () => inscrire(ev, undefined, simultane)));
  assert.equal((await inscriptions(ev)).length, 2, 'huit envois simultanés : une seule inscription');
});

test('R05 événement payant : lien WhatsApp seulement après vérification serveur', async () => {
  const ev = await evenement({ prix: '15' }), { v, s, retour } = await versStripe(ev);
  assert.equal(s.amount_total, 1500); assert.equal(s.currency, 'eur');
  assert.ok(!s.abandon.includes('/inscription/'), 'l’adresse d’abandon ne contient pas le lien privé');
  const avant = await v.aller(retour);
  assert.match(avant.texte, /Paiement en attente/); assert.ok(!avant.texte.includes(SECRET_LIEN), 'revenir sur le site ne prouve pas le paiement');
  stripe.payer(s);
  const apres = await v.aller(retour); // la notification n'est pas arrivée : le serveur interroge Stripe
  assert.match(apres.texte, /C’est confirmé/); assert.ok(apres.texte.includes(SECRET_LIEN));
  const autre = await versStripe(ev); stripe.payer(autre.s);
  assert.equal((await traiter(notification('checkout.session.completed', autre.s))).status, 200);
  assert.equal((await inscriptions(ev)).filter((i) => i.statut === 'confirmee').length, 2, 'confirmation par notification seule');
});

test('R06 refus, abandon, notification répétée : ni accès, ni double réservation', async () => {
  const ev = await evenement({ prix: '10', capacite: '5' }), { v, s, p, retour } = await versStripe(ev);
  await traiter(notification('payment_intent.payment_failed', { metadata: s.metadata }));
  let page = await v.aller(retour); assert.match(page.texte, /Paiement refusé/); assert.ok(!page.texte.includes(SECRET_LIEN));
  page = await v.aller(`/evenements/${ev.slug}?paiement=abandonne`); assert.match(page.texte, /Reprendre le paiement/); assert.ok(!page.texte.includes(SECRET_LIEN));
  const nb = stripe.sessions.size;
  assert.equal((await v.aller(`${retour.split('?')[0]}/payer`, { x: 1 })).vers, s.url, 'la reprise utilise la même page de paiement');
  assert.equal((await inscrire(ev, new Visiteur(traiter), p)).vers, s.url, 'reprise possible depuis un autre appareil');
  assert.equal(stripe.sessions.size, nb);
  stripe.payer(s);
  const n = () => notification('checkout.session.completed', s, { id: 'evt_repete' });
  await Promise.all([traiter(n()), traiter(n()), traiter(n()), v.aller(retour)]); await traiter(n());
  await traiter(notification('checkout.session.expired', s)); await traiter(notification('payment_intent.payment_failed', { metadata: s.metadata }));
  const l = await inscriptions(ev); assert.equal(l.length, 1); assert.equal(l[0].statut, 'confirmee'); assert.equal(l[0].statut_paiement, 'paye');
  const [{ total }] = await bd.requete('SELECT count(*)::int AS total FROM paiements WHERE inscription_id = $1 AND encaisse_le IS NOT NULL', [l[0].id]); assert.equal(total, 1);
});

test('R06 bis réservation expirée : place rendue, reprise possible, paiement tardif signalé', async () => {
  const ev = await evenement({ prix: '10', capacite: '1' }), a = await versStripe(ev);
  assert.match((await inscrire(ev)).texte, /complet/, 'la place est tenue pendant le paiement');
  stripe.expirer(a.s); await traiter(notification('checkout.session.expired', a.s));
  assert.match((await a.v.aller(a.retour)).texte, /Réservation expirée/);
  const b = await versStripe(ev); stripe.payer(b.s); await traiter(notification('checkout.session.completed', b.s));
  assert.match((await a.v.aller(`${a.retour.split('?')[0]}/payer`, { x: 1 })).texte, /complet/);
  stripe.payer(a.s); await traiter(notification('checkout.session.completed', a.s));
  assert.equal((await inscriptions(ev)).filter((i) => i.statut === 'confirmee').length, 1, 'jamais de survente');
  assert.ok(!(await a.v.aller(a.retour)).texte.includes(SECRET_LIEN));
  assert.match((await admin.aller('/admin')).texte, /Paiements à traiter[\s\S]*complet/);
});

test('R07 deux inscriptions pour la dernière place : capacité respectée', async () => {
  for (const prix of ['0', '12']) {
    const ev = await evenement({ capacite: '3', prix });
    const r = await Promise.all(Array.from({ length: 12 }, () => inscrire(ev)));
    assert.equal(r.filter((x) => x.code === 303).length, 3); assert.equal(r.filter((x) => x.code === 409 && /Cet événement est complet/.test(x.texte)).length, 9);
    assert.equal((await inscriptions(ev)).length, 3);
  }
});

test('R08 ouvrir une confirmation premium sans autorisation : aucun lien divulgué', async () => {
  const ev = await evenement({ prix: '20' }), { v, s, p, retour } = await versStripe(ev), [i] = await inscriptions(ev);
  const intrus = new Visiteur(traiter);
  for (const u of [`/inscription/${i.id}`, `/inscription/${i.id}/${'A'.repeat(43)}`, `/inscription/${i.id}/`, `/evenements/${ev.slug}?paiement=abandonne`]) assert.ok(!(await intrus.aller(u)).texte.includes(SECRET_LIEN), u);
  assert.ok(!(await v.aller(retour)).texte.includes(SECRET_LIEN), 'même le titulaire, avant paiement');
  stripe.payer(s); await traiter(notification('checkout.session.completed', s));
  const doublon = await inscrire(ev, intrus, p);
  assert.ok(!doublon.texte.includes(SECRET_LIEN), 'connaître le numéro d’un inscrit ne donne pas l’accès'); assert.match(doublon.texte, /référence/);
  const fausse = notification('checkout.session.completed', s, { secret: 'whsec_faux' }), vieille = notification('checkout.session.completed', s, { t: 1_000_000 });
  assert.equal((await traiter(fausse)).status, 400); assert.equal((await traiter(vieille)).status, 400);
});

test('R09 aide WhatsApp et récupération par référence', async () => {
  await bd.requete(`INSERT INTO reglages VALUES ('contact_whatsapp','+33600000000') ON CONFLICT DO NOTHING`);
  const ev = await evenement(), v = new Visiteur(traiter), p = personne(), page = await v.suivre(await inscrire(ev, v, p)), [i] = await inscriptions(ev);
  assert.match(page.texte, /Le bouton ne fonctionne pas/); assert.match(page.texte, /https:\/\/wa\.me\/33600000000/); assert.match(page.texte, /c’est vous qui confirmez/);
  const ailleurs = new Visiteur(traiter);
  assert.equal((await ailleurs.aller('/mon-inscription', { reference: i.reference, indicatif: 'FR', telephone: '+33699999999' })).code, 404);
  const ok = await ailleurs.suivre(await ailleurs.aller('/mon-inscription', { reference: i.reference.toLowerCase().replaceAll('-', ' '), indicatif: 'FR', telephone: p.telephone }));
  assert.ok(ok.texte.includes(SECRET_LIEN));
});

test('R10 dépublier ou clôturer : inscription impossible', async () => {
  const ev = await evenement();
  await admin.aller(`/admin/evenements/${ev.id}/cloturer`, { x: 1 });
  assert.match((await new Visiteur(traiter).aller(`/evenements/${ev.slug}`)).texte, /inscriptions sont closes/); assert.equal((await inscrire(ev)).code, 409);
  await admin.aller(`/admin/evenements/${ev.id}/depublier`, { x: 1 }); assert.equal((await inscrire(ev)).code, 404);
  const limite = await evenement({ cloture_inscriptions: '2020-01-01T10:00' }); assert.equal((await inscrire(limite)).code, 409, 'date limite dépassée');
  assert.equal((await inscriptions(ev)).length + (await inscriptions(limite)).length, 0);
});

test('R11 modifier et dupliquer : copie indépendante, adresse distincte et stable', async () => {
  const ev = await evenement({ titre: 'Atelier du matin' });
  await admin.aller(`/admin/evenements/${ev.id}`, formulaireEvenement({ titre: 'Atelier du soir', slug: 'autre-adresse' }));
  const f = await new Visiteur(traiter).aller('/evenements/atelier-du-matin'); assert.match(f.texte, /Atelier du soir/, 'le lien déjà partagé fonctionne toujours');
  const id = (await admin.aller(`/admin/evenements/${ev.id}/dupliquer`, { x: 1 })).vers.match(/evenements\/([^?]+)/)[1];
  const c = await bd.une('SELECT * FROM evenements WHERE id = $1', [id]);
  assert.equal(c.statut, 'brouillon'); assert.notEqual(c.slug, ev.slug); assert.equal(c.debut, null);
  await admin.aller(`/admin/evenements/${id}`, formulaireEvenement({ titre: 'Copie modifiée' }));
  assert.match((await new Visiteur(traiter).aller('/evenements/atelier-du-matin')).texte, /Atelier du soir/);
});

test('R12 export CSV et filtres conformes à la base', async () => {
  const ev = await evenement({ prix: '15,50' });
  const a = await versStripe(ev, personne({ prenom: '=1+1', nom: 'Du;pont "x"' })); stripe.payer(a.s); await traiter(notification('checkout.session.completed', a.s));
  await versStripe(ev, personne({ prenom: 'Enattente' }));
  const tout = await admin.aller(`/admin/inscriptions/export.csv?evenement=${ev.id}`), paye = await admin.aller(`/admin/inscriptions/export.csv?evenement=${ev.id}&paiement=paye`);
  assert.equal(tout.texte.trim().split('\r\n').length, 3); assert.equal(paye.texte.trim().split('\r\n').length, 2);
  assert.match(paye.texte, /"'=1\+1";"Du;pont ""x"""/, 'formule neutralisée, guillemets protégés'); assert.match(paye.texte, /"Confirmée";"Payé";"15,50"/);
  const brut = await traiter(new Request(`http://club.test/admin/inscriptions/export.csv`, { headers: { cookie: [...admin.cookies].map((c) => c.join('=')).join(';') } }));
  assert.deepEqual([...new Uint8Array(await brut.arrayBuffer()).slice(0, 3)], [0xef, 0xbb, 0xbf], 'accents lisibles dans Excel');
  const filtre = await admin.aller(`/admin/inscriptions?evenement=${ev.id}&recherche=enatt`); assert.match(filtre.texte, /1 inscription</); assert.match(filtre.texte, /Enattente/);
  assert.equal((await admin.aller(`/admin/inscriptions?recherche=${encodeURIComponent("%' OR 1=1 --")}`)).code, 200);
});

test('R13 administration sans connexion : accès refusé, aucune donnée exposée', async () => {
  const ev = await evenement(); await inscrire(ev, undefined, personne({ nom: 'Confidentiel' })); const [i] = await inscriptions(ev);
  for (const u of ['/admin', '/admin/evenements', '/admin/inscriptions', `/admin/inscriptions/${i.id}`, '/admin/inscriptions/export.csv', '/admin/reglages']) {
    const r = await new Visiteur(traiter).aller(u); assert.equal(r.vers, '/admin/connexion', u); assert.ok(!r.texte.includes('Confidentiel'));
  }
  assert.equal((await new Visiteur(traiter).aller(`/admin/evenements/${ev.id}/archiver`, { x: 1 })).code, 401);
  assert.equal((await admin.aller(`/admin/evenements/${ev.id}/archiver`, { x: 1 }, { origin: 'https://pirate.example' })).code, 403, 'demande venue d’un autre site');
  const p = new Visiteur(traiter, '10.9.9.9'); let r;
  for (let n = 0; n < 9; n++) r = await p.aller('/admin/connexion', { identifiant: 'fortune', mot_de_passe: `faux${n}` });
  assert.equal(r.code, 429, 'essais de mot de passe limités');
  const avant = process.env.ADMIN_MOT_DE_PASSE; process.env.ADMIN_MOT_DE_PASSE = 'nouveau-mot-de-passe';
  assert.equal((await admin.aller('/admin')).vers, '/admin/connexion', 'changer le mot de passe ferme les sessions'); process.env.ADMIN_MOT_DE_PASSE = avant;
});

test('R15 sauvegarde et restauration dans une base neuve', async () => {
  const img = formulaireEvenement({ titre: 'Avec image' }); img.set('image', new File([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 255, 128])], 'a.jpg'));
  await admin.aller('/admin/evenements/nouveau', img);
  const compter = async () => (await bd.requete(`SELECT (SELECT md5(string_agg(e::text, '|' ORDER BY id)) FROM evenements e) AS e, (SELECT md5(string_agg(i::text, '|' ORDER BY id)) FROM inscriptions i) AS i,
    (SELECT md5(string_agg(p::text, '|' ORDER BY id)) FROM paiements p) AS p, (SELECT md5(string_agg(m::text, '|' ORDER BY id)) FROM images m) AS m, (SELECT count(*) FROM journal) AS j`))[0];
  const avant = await compter(), fichier = await sauvegarde.sauvegarder();
  await assert.rejects(sauvegarde.restaurer(fichier), /n’est pas vide/, 'jamais d’écrasement');
  const pg = (await import('pg')).default, ancien = bd.obtenirBassin();
  await ancien.query('CREATE DATABASE restauration'); const u = new URL(process.env.DATABASE_URL); u.pathname = '/restauration';
  const neuf = new pg.Pool({ connectionString: u.href }); bd.definirBassin(neuf);
  try {
    await (await import('../scripts/migrer.mjs')).migrer(); await sauvegarde.restaurer(fichier);
    assert.deepEqual(await compter(), avant); assert.ok(avant.i && avant.p && avant.m);
    await bd.requete(`INSERT INTO journal (auteur, action) VALUES ('test','après restauration')`);
  } finally { bd.definirBassin(ancien); await neuf.end(); }
});

test('R16 consentement promotionnel non coché : inscription possible ; retrait possible', async () => {
  const ev = await evenement(), sans = personne(), avec = personne({ accord_actualites: 'oui' });
  assert.equal((await inscrire(ev, undefined, sans)).code, 303); assert.equal((await inscrire(ev, undefined, avec)).code, 303);
  assert.ok(!/accord_actualites" value="oui" checked/.test((await new Visiteur(traiter).aller(`/evenements/${ev.slug}`)).texte), 'case décochée par défaut');
  assert.deepEqual((await inscriptions(ev)).map((i) => i.accord_actualites), [false, true]);
  await new Visiteur(traiter).aller('/desinscription', { indicatif: 'FR', telephone: avec.telephone });
  assert.deepEqual((await inscriptions(ev)).map((i) => [i.accord_actualites, i.statut]), [[false, 'confirmee'], [false, 'confirmee']]);
});

test('R17 rembourser et annuler : statut, montant et place à jour', async () => {
  const ev = await evenement({ prix: '30', capacite: '1' }), { v, s, retour } = await versStripe(ev); stripe.payer(s); await traiter(notification('checkout.session.completed', s));
  const [i] = await inscriptions(ev), p = await bd.une('SELECT * FROM paiements WHERE inscription_id = $1', [i.id]);
  stripe.panne(true); assert.match((await admin.aller(`/admin/inscriptions/${i.id}/rembourser`, { paiement: p.id })).vers, /erreur=prestataire/); stripe.panne(false);
  assert.equal((await inscriptions(ev))[0].statut, 'confirmee', 'panne du prestataire : rien n’a changé');
  const r = await admin.suivre(await admin.aller(`/admin/inscriptions/${i.id}/rembourser`, { paiement: p.id })); assert.match(r.texte, /retirer la personne du groupe WhatsApp/);
  await admin.aller(`/admin/inscriptions/${i.id}/rembourser`, { paiement: p.id });
  await traiter(notification('charge.refunded', { payment_intent: s.payment_intent, amount_refunded: 3000 }));
  assert.equal(stripe.appels.filter((a) => a.url === '/v1/refunds' && a.p.get('payment_intent') === s.payment_intent).length, 2, 'un essai en panne puis un seul remboursement');
  const [j] = await inscriptions(ev), q = await bd.une('SELECT * FROM paiements WHERE id = $1', [p.id]);
  assert.deepEqual([j.statut, j.statut_paiement, q.statut, q.rembourse], ['annulee', 'rembourse', 'rembourse', 3000]);
  assert.ok(!(await v.aller(retour)).texte.includes(SECRET_LIEN)); assert.match((await inscrire(ev)).vers, /checkout\.stripe/, 'la place est libérée');
  const g = await evenement({ capacite: '1' }); const gv = new Visiteur(traiter), gr = await inscrire(g, gv); const [gi] = await inscriptions(g);
  await admin.aller(`/admin/inscriptions/${gi.id}/annuler`, { x: 1 }); assert.match((await gv.aller(gr.vers)).texte, /Inscription annulée/); assert.equal((await inscrire(g)).code, 303);
});

test('R17 bis annuler pendant le paiement ferme la page de paiement', async () => {
  const ev = await evenement({ prix: '30' }), { v, s, retour } = await versStripe(ev), [i] = await inscriptions(ev);
  await admin.aller(`/admin/inscriptions/${i.id}/annuler`, { x: 1 }); assert.equal(s.status, 'expired');
  assert.match((await v.aller(retour)).texte, /Inscription annulée/); assert.equal((await v.aller(`${retour.split('?')[0]}/payer`, { x: 1 })).code, 409, 'non reprenable');
});

test('R18 clôturer puis archiver : historique conservé, inscriptions impossibles', async () => {
  const ev = await evenement(); await inscrire(ev);
  await admin.aller(`/admin/evenements/${ev.id}/cloturer`, { x: 1 }); await admin.aller(`/admin/evenements/${ev.id}/archiver`, { x: 1 });
  assert.equal((await inscrire(ev)).code, 409); assert.equal((await inscriptions(ev)).length, 1);
  assert.ok(!(await new Visiteur(traiter).aller('/evenements')).texte.includes(`/evenements/${ev.slug}"`)); assert.match((await admin.aller(`/admin/inscriptions?evenement=${ev.id}`)).texte, /1 inscription</);
});

test('Tableau de bord : montants encaissés et remboursés conformes', async () => {
  const [a] = await bd.requete(`SELECT sum(montant)::int AS e, sum(rembourse)::int AS r FROM paiements WHERE encaisse_le IS NOT NULL`);
  const { montant } = await import('../src/outils.mjs'), { echapper } = await import('../src/outils.mjs'), t = (await admin.aller('/admin?periode=tout')).texte;
  for (const n of [a.e, a.r]) assert.ok(t.includes(echapper(montant(n, 'EUR'))), montant(n, 'EUR'));
});

test('Publication refusée si la fiche est incomplète ; contenu malveillant échappé', async () => {
  const ev = await evenement({ lien_whatsapp: '', debut: '', fin: '' }, false), r = await admin.aller(`/admin/evenements/${ev.id}/publier`, { x: 1 });
  assert.equal(r.code, 409); assert.match(r.texte, /il manque\s: la date et l’heure de début, le lien d’invitation WhatsApp/i);
  assert.equal((await admin.aller('/admin/evenements/nouveau', formulaireEvenement({ lien_whatsapp: 'https://pirate.example/chat.whatsapp.com' }))).code, 422);
  const x = await evenement({ titre: '<script>alert(1)</script>', description: '<img src=x onerror=alert(1)>' }), f = await new Visiteur(traiter).aller(`/evenements/${x.slug}`);
  assert.ok(!f.texte.includes('<script>alert') && !f.texte.includes('<img src=x')); assert.match(f.entetes.get('content-security-policy'), /script-src 'self'/);
});

test('Entretien : réservations échues rendues, paiement non notifié rattrapé, conservation appliquée', async () => {
  const ev = await evenement({ prix: '10' }), a = await versStripe(ev), b = await versStripe(ev);
  await bd.requete(`UPDATE inscriptions SET reservation_jusqua = now() - interval '1 minute' WHERE evenement_id = $1`, [ev.id]);
  stripe.expirer(a.s); stripe.payer(b.s); await ins.entretien();
  assert.deepEqual((await inscriptions(ev)).map((i) => [i.statut, i.statut_paiement]), [['annulee', 'expire'], ['confirmee', 'paye']]);
  await bd.requete(`UPDATE evenements SET debut = '2020-01-01', fin = '2020-01-02' WHERE id = $1`, [ev.id]); await bd.requete(`INSERT INTO reglages VALUES ('conservation_mois','12')`);
  await ins.entretien(); assert.ok((await inscriptions(ev)).every((i) => i.nom === 'effacées' && !i.telephone.startsWith('+')));
  assert.equal((await bd.une('SELECT sum(p.montant)::int AS n FROM paiements p JOIN inscriptions i ON i.id = p.inscription_id WHERE i.evenement_id = $1 AND p.encaisse_le IS NOT NULL', [ev.id])).n, 1000, 'comptabilité conservée');
});

test('Panne de Stripe à l’inscription : message clair, reprise sans doublon', async () => {
  const ev = await evenement({ prix: '10' }), v = new Visiteur(traiter), p = personne();
  stripe.panne(true); const r = await inscrire(ev, v, p); stripe.panne(false);
  assert.equal(r.code, 502); assert.match(r.texte, /Rien n’a été débité/);
  assert.match((await inscrire(ev, v, p)).vers, /checkout\.stripe/); assert.equal((await inscriptions(ev)).length, 1);
});
