// Paiement par virement (Wero ou RIB), moyen principal ; la carte reste le second choix.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { baseNeuve, configurer, fauxStripe, notification, Visiteur, formulaireEvenement } from './aide.mjs';

const GROUPE = 'GROUPEsecret123', IBAN = 'FR76 3000 6000 0112 3456 7890 189', WERO = '+33639981234';
let stripe, traiter, bd, ins, admin, numero = 20_000_000;
const tel = () => `+336${++numero}`;
const personne = (o = {}) => ({ prenom: 'Awa', nom: 'Diop', indicatif: 'FR', telephone: tel(), paiement: 'virement', ...o });
const regler = async (o) => { for (const [k, v] of Object.entries(o)) await bd.requete('INSERT INTO reglages VALUES ($1,$2) ON CONFLICT (cle) DO UPDATE SET valeur = excluded.valeur', [k, v]); };

before(async () => {
  await baseNeuve('virement'); stripe = await fauxStripe();
  configurer({ STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_WEBHOOK_SECRET: 'whsec_test', STRIPE_API: stripe.url });
  await (await import('../scripts/migrer.mjs')).migrer();
  ({ traiter } = await import('../src/app.mjs')); bd = await import('../src/bd.mjs'); ins = await import('../src/inscriptions.mjs');
  admin = new Visiteur(traiter, '10.1.1.2'); await admin.aller('/admin/connexion', { identifiant: 'fortune', mot_de_passe: 'mot-de-passe-de-test' });
});
beforeEach(() => regler({ virement_wero: WERO, virement_whatsapp: '+33639985678', virement_iban: '', virement_jours: '3' }));
after(async () => { stripe.fermer(); await bd.obtenirBassin().end(); });

async function evenement(o = {}) {
  const r = await admin.aller('/admin/evenements/nouveau', formulaireEvenement({ titre: `Virement ${++numero}`, prix: '15', ...o })), id = r.vers.match(/evenements\/([^?]+)/)[1];
  await admin.aller(`/admin/evenements/${id}/publier`, { x: 1 });
  return bd.une('SELECT * FROM evenements WHERE id = $1', [id]);
}
const lignes = (ev) => bd.requete('SELECT * FROM inscriptions WHERE evenement_id = $1 ORDER BY cree_le', [ev.id]);
async function reserver(ev, p = personne()) {
  const v = new Visiteur(traiter), r = await v.aller(`/evenements/${ev.slug}`, p);
  assert.match(r.vers ?? r.texte, /^\/inscription\//);
  return { v, p, lien: r.vers, i: (await lignes(ev)).at(-1) };
}
const echoir = (i) => bd.requete(`UPDATE inscriptions SET reservation_jusqua = now() - interval '1 minute' WHERE id = $1`, [i.id]).then(() => bd.requete(`UPDATE paiements SET session_expire_le = now() - interval '1 minute' WHERE inscription_id = $1 AND statut = 'en_attente'`, [i.id]));
const confirmer = (i) => admin.aller(`/admin/inscriptions/${i.id}/virement-recu`, { x: 1 });

test('parcours complet : consignes privées, annonce, confirmation par l’administration, remboursement noté', async () => {
  const ev = await evenement({ capacite: '1' }), fiche = await new Visiteur(traiter).aller(`/evenements/${ev.slug}`);
  assert.match(fiche.texte, /value="virement" checked/, 'le virement est proposé en premier'); assert.match(fiche.texte, /Par carte bancaire/);
  const { v, lien, i } = await reserver(ev); let page = await v.aller(lien);
  for (const u of ['/', '/evenements', `/evenements/${ev.slug}`, '/contact', '/conditions', '/mentions-legales']) assert.ok(!/39\s?98\s?12\s?34|3998 ?5678/.test((await new Visiteur(traiter).aller(u)).texte), `aucune coordonnée sur ${u}`);
  assert.match(page.texte, /Plus qu’une étape/); assert.match(page.texte, /\+33 6 39 98 12 34/); assert.ok(page.texte.includes(i.reference)); assert.ok(!page.texte.includes(GROUPE));
  const wa = page.texte.match(/https:\/\/wa\.me\/33639985678\?text=([^"]+)/); assert.match(decodeURIComponent(wa[1]), /m’envoyer le RIB/); assert.ok(decodeURIComponent(wa[1]).includes(i.reference));
  assert.match((await new Visiteur(traiter).aller(`/evenements/${ev.slug}`, personne())).texte, /complet/, 'la place est tenue');
  await v.aller(`${lien}/virement-fait`, { x: 1 }); page = await v.aller(lien);
  assert.match(page.texte, /en cours de vérification/); assert.ok(!page.texte.includes(GROUPE), 'annoncer un virement ne donne aucun accès');
  await bd.requete(`UPDATE inscriptions SET cree_le = now() - interval '9 days' WHERE id = $1`, [i.id]); await ins.entretien(); assert.equal((await lignes(ev))[0].statut, 'en_attente', 'virement annoncé : place gardée');
  assert.match((await admin.aller('/admin')).texte, /Virements à vérifier[\s\S]*Awa Diop[\s\S]*Dit l’avoir envoyé/);
  assert.equal((await new Visiteur(traiter).aller(`/admin/inscriptions/${i.id}/virement-recu`, { x: 1 })).code, 401, 'réservé à l’administration');
  const r = await admin.suivre(await confirmer(i)); assert.match(r.texte, /Virement reçu/); assert.match(r.texte, /Prévenir sur WhatsApp/); assert.match((await confirmer(i)).vers, /erreur=action/, 'une seule fois');
  assert.ok((await v.aller(lien)).texte.includes(GROUPE));
  assert.match((await admin.aller('/admin/inscriptions/export.csv')).texte, /"Confirmée";"Payé";"15,00".*"Virement"/); assert.ok(!(await admin.aller('/admin')).texte.includes('Virements à vérifier'));
  const p = await ins.derniereTentative(i.id), avant = stripe.appels.length;
  assert.match((await admin.aller(`/admin/inscriptions/${i.id}/rembourser`, { paiement: p.id })).vers, /ok=rendu/); assert.equal(stripe.appels.length, avant, 'Stripe n’est pas sollicité');
  assert.equal((await lignes(ev))[0].statut_paiement, 'rembourse'); assert.equal((await reserver(ev)).i.statut, 'en_attente', 'place libérée');
});

test('le numéro d’une autre personne ne donne ni consignes, ni pouvoir sur sa réservation', async () => {
  const ev = await evenement(), { p, i } = await reserver(ev), intrus = new Visiteur(traiter);
  for (const paiement of ['virement', 'carte']) {
    const r = await intrus.aller(`/evenements/${ev.slug}`, { ...p, paiement }); assert.match(r.texte, /déjà en cours/); assert.ok(!r.texte.includes(i.reference) && !r.texte.includes('Diop'));
  }
  for (const a of ['virement', 'virement-fait']) assert.equal((await intrus.aller(`/inscription/${i.id}/${'A'.repeat(43)}/${a}`, { x: 1 })).code, 404);
  const [j] = await lignes(ev); assert.equal(j.reservation_jusqua.getTime(), i.reservation_jusqua.getTime()); assert.equal((await ins.derniereTentative(i.id)).annonce_le, null);
});

test('délai dépassé : place rendue, virement tardif accepté s’il reste de la place, sinon signalé', async () => {
  const ev = await evenement({ capacite: '1' }), a = await reserver(ev);
  assert.ok(Math.abs(a.i.reservation_jusqua - Date.now() - 3 * 86400_000) < 60_000);
  await echoir(a.i); await ins.entretien(); assert.equal((await lignes(ev))[0].statut, 'annulee'); assert.match((await a.v.aller(a.lien)).texte, /ne le refaites pas/);
  const b = await reserver(ev); assert.match((await confirmer(a.i)).vers, /erreur=complet/); assert.equal((await lignes(ev)).filter((x) => x.statut === 'confirmee').length, 0);
  await admin.aller(`/admin/inscriptions/${b.i.id}/annuler`, { x: 1 }); assert.equal((await ins.derniereTentative(b.i.id)).statut, 'expire'); assert.match((await confirmer(b.i)).vers, /erreur=action/, 'annulée par l’administration');
  assert.match((await confirmer(a.i)).vers, /ok=virement/); assert.ok((await a.v.aller(a.lien)).texte.includes(GROUPE));
  const c = await evenement(), d = await reserver(c); await echoir(d.i);
  const e = await d.v.aller(`/evenements/${c.slug}`, d.p), [n] = await lignes(c); assert.match(e.vers, /^\/inscription\//); assert.ok(n.reservation_jusqua - Date.now() > 2 * 86400_000, 'nouvelle inscription : nouveau délai complet');
});

test('changer d’avis : un seul moyen ouvert à la fois, jamais deux confirmations', async () => {
  const ev = await evenement(), { v, lien, i } = await reserver(ev);
  const carte = await v.aller(`${lien}/payer`, { x: 1 }); assert.match(carte.vers, /checkout\.stripe/); const s = stripe.derniere();
  assert.equal((await v.aller(`${lien}/virement`, { x: 1 })).vers, lien); assert.equal(s.status, 'expired', 'la page carte est fermée'); assert.match((await v.aller(lien)).texte, /Plus qu’une étape/);
  await v.aller(`${lien}/payer`, { x: 1 }); const t = stripe.derniere(); stripe.payer(t); await traiter(notification('checkout.session.completed', t));
  assert.equal((await lignes(ev))[0].statut, 'confirmee'); assert.match((await confirmer(i)).vers, /erreur=action/);
  const [{ n }] = await bd.requete(`SELECT count(*)::int AS n FROM paiements WHERE inscription_id = $1 AND (encaisse_le IS NOT NULL OR statut = 'en_attente')`, [i.id]); assert.equal(n, 1);
  const x = await reserver(ev); await x.v.aller(`${x.lien}/payer`, { x: 1 }); const u = stripe.derniere(); assert.match((await confirmer(x.i)).vers, /ok=virement/, 'le virement arrive pendant le paiement par carte'); assert.equal(u.status, 'expired');
});

test('dernière place : douze demandes simultanées par virement', async () => {
  const ev = await evenement({ capacite: '3' }), r = await Promise.all(Array.from({ length: 12 }, () => new Visiteur(traiter).aller(`/evenements/${ev.slug}`, personne())));
  assert.equal(r.filter((x) => x.code === 303).length, 3); assert.equal((await lignes(ev)).length, 3);
  const a = await evenement({ capacite: '1' }), s = await reserver(a); await Promise.all([confirmer(s.i), confirmer(s.i), confirmer(s.i)]);
  assert.equal((await bd.requete('SELECT 1 FROM paiements WHERE inscription_id = $1 AND encaisse_le IS NOT NULL', [s.i.id])).length, 1);
});

test('sans Stripe : le virement suffit pour publier, en euros seulement', async () => {
  process.env.STRIPE_SECRET_KEY = '';
  try {
    const ev = await evenement(), f = await new Visiteur(traiter).aller(`/evenements/${ev.slug}`); assert.equal(ev.statut, 'publie'); assert.ok(!f.texte.includes('name="paiement"'), 'un seul moyen : pas de choix');
    const { v, lien } = await reserver(ev, personne({ paiement: 'carte' })); const page = await v.aller(lien); assert.match(page.texte, /Plus qu’une étape/); assert.ok(!page.texte.includes('Payer par carte')); assert.equal((await v.aller(`${lien}/payer`, { x: 1 })).code, 502);
    assert.equal((await evenement({ devise: 'XAF', prix: '5000' })).statut, 'brouillon');
    await regler({ virement_wero: '', virement_whatsapp: '' }); assert.equal((await evenement()).statut, 'brouillon');
  } finally { process.env.STRIPE_SECRET_KEY = 'sk_test_x'; }
  const cfa = await evenement({ devise: 'XAF', prix: '5000' }); assert.match((await new Visiteur(traiter).aller(`/evenements/${cfa.slug}`, personne())).vers, /checkout\.stripe/, 'franc CFA : carte');
});

test('réglages : RIB vérifié, affiché seulement aux inscrits quand il est rempli', async () => {
  const poster = (o) => { const f = new FormData(); for (const [k, v] of Object.entries({ virement_wero: '06 39 98 12 34', virement_jours: '5', ...o })) f.set(k, v); return admin.aller('/admin/reglages', f); };
  assert.match((await poster({ virement_iban: 'FR76 3000 6000 0112 3456 7890 188' })).texte, /IBAN n’est pas valide/); assert.match((await poster({ virement_iban: IBAN, virement_bic: 'ABC' })).texte, /8 ou 11/);
  assert.equal((await poster({ virement_iban: 'fr7630006000011234567890189', virement_bic: 'agrifrpp', virement_titulaire: 'Fortune M.' })).code, 303);
  const ev = await evenement(), { v, lien } = await reserver(ev), t = (await v.aller(lien)).texte; assert.ok(t.includes(IBAN) && t.includes('AGRIFRPP') && t.includes('Fortune M.')); assert.ok(!t.includes('Recevoir le RIB'));
  assert.ok(!(await new Visiteur(traiter).aller(`/evenements/${ev.slug}`)).texte.includes('3000 6000'));
});
