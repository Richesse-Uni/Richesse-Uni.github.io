// R02 et R14 dans un vrai navigateur : petit écran, clavier, partage. Ignoré si Playwright est absent.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { baseNeuve, configurer } from './aide.mjs';

let chromium; try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { /* absent */ }
const o = { skip: chromium ? false : 'Playwright n’est pas installé' };
let nav, serveur, U, bd;
before(async () => {
  if (!chromium) return;
  await baseNeuve('navigateur'); configurer({ PAIEMENT_SIMULATION: 'oui', STRIPE_SECRET_KEY: '' });
  bd = await import('../src/bd.mjs'); await (await import('../scripts/migrer.mjs')).migrer(); await (await import('../scripts/exemples.mjs')).creerExemples(true);
  // Des dates toujours à venir, quel que soit le jour où la recette est lancée.
  await bd.requete(`UPDATE evenements SET debut = debut + interval '50 years', fin = fin + interval '50 years'`);
  serveur = await (await import('../scripts/serveur.mjs')).demarrer(0); U = `http://localhost:${serveur.address().port}`; process.env.URL_SITE = U;
  nav = await chromium.launch();
});
after(async () => { await nav?.close(); serveur?.closeAllConnections(); serveur?.close(); await bd?.obtenirBassin().end(); });
const mobile = async (o2) => (await nav.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, ...o2 })).newPage();
const remplir = async (p, t) => { await p.fill('#prenom', 'Awa'); await p.fill('#nom', 'Diop'); await p.fill('#telephone', t); await p.click('#inscription button.bouton'); };

test('R02 inscription sur mobile, au doigt', o, async () => {
  const p = await mobile(), erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
  await p.goto(`${U}/evenements/planification-2027`); await p.tap('.billet .bouton'); await remplir(p, '0612345678');
  await p.waitForSelector('.bouton-whatsapp'); assert.match(await p.textContent('h1'), /confirmé, Awa/);
  assert.equal(await p.getAttribute('.bouton-whatsapp', 'href'), 'https://chat.whatsapp.com/ExempleARemplacer'); assert.deepEqual(erreurs, []);
});
test('R05 parcours payant complet sur mobile : refus, reprise, confirmation', o, async () => {
  const p = await mobile(); await p.goto(`${U}/evenements/gestion-du-temps`); await remplir(p, '0612345679');
  await p.click('text=Refuser la carte'); await p.click('text=Reprendre le paiement'); await p.click('text=Accepter le paiement'); await p.waitForSelector('.bouton-whatsapp');
});
test('accueil : l’agenda mène à l’événement, le menu mobile se pilote au clavier', o, async () => {
  const p = await mobile(); await p.goto(U);
  const jour = p.locator('.agenda-jours a').first(), lien = await jour.getAttribute('href');
  assert.equal(lien, await p.locator('.agenda-liste a').first().getAttribute('href'));
  await p.click('.menu-bouton'); assert.equal(await p.evaluate(() => document.activeElement.className), 'menu-fermer');
  await p.keyboard.press('Escape'); assert.equal(await p.isVisible('#menu'), false); assert.equal(await p.evaluate(() => document.activeElement.className), 'menu-bouton');
  await p.click('.menu-bouton'); await p.click('#menu >> text=Contact'); await p.waitForURL(/contact$/); assert.match(await p.textContent('h1'), /Une question/);
});
test('R14 aucun débordement, de 320 à 1440 px', o, async () => {
  const pages = ['/', '/evenements', '/evenements/gestion-du-temps', '/a-propos', '/contact', '/mon-inscription', '/confidentialite', '/conditions'];
  await Promise.all([320, 390, 768, 1024, 1440].map(async (width) => {
    const p = await (await nav.newContext({ viewport: { width, height: 800 } })).newPage();
    for (const u of pages) { await p.goto(U + u); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${u} à ${width}px`); }
  }));
});
test('R14 inscription entière au clavier, champs tous étiquetés', o, async () => {
  const p = await (await nav.newContext()).newPage(); await p.goto(`${U}/evenements/challenge-21-jours`);
  const sans = await p.evaluate(() => [...document.querySelectorAll('input,select,textarea')].filter((e) => !e.labels?.length && !e.getAttribute('aria-label')).map((e) => e.name)); assert.deepEqual(sans, []);
  await p.keyboard.press('Tab'); assert.equal(await p.evaluate(() => document.activeElement.className), 'evitement');
  await p.focus('#prenom'); await p.keyboard.type('Awa'); await p.keyboard.press('Tab'); await p.keyboard.type('Diop'); await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); await p.keyboard.type('0612345670');
  for (let n = 0; n < 4; n++) await p.keyboard.press('Tab');
  assert.match(await p.evaluate(() => document.activeElement.textContent), /Continuer vers le paiement/); await p.keyboard.press('Enter'); await p.waitForURL(/simulation/);
});
test('R14 aperçu social : titre, description et image accessibles', o, async () => {
  const p = await (await nav.newContext()).newPage(); await p.goto(`${U}/evenements/productivite-et-repos`);
  const m = (k) => p.getAttribute(`meta[property="og:${k}"]`, 'content');
  assert.equal(await m('title'), 'Productivité et repos'); assert.match(await m('description'), /récupérer/); assert.equal(await m('url'), `${U}/evenements/productivite-et-repos`);
  const i = await p.request.get(await m('image')); assert.equal(i.status(), 200); assert.match(i.headers()['content-type'], /image/);
});
test('Contraste des textes conforme (4,5:1 ou 3:1 en grand)', o, async () => {
  const p = await (await nav.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  for (const u of ['/', '/evenements', '/evenements/gestion-du-temps', '/a-propos', '/contact', '/conditions']) {
    await p.goto(U + u);
    const faibles = await p.evaluate(() => {
      const c = (s) => s.match(/[\d.]+/g).map(Number), L = ([r, g, b]) => [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0), r = [];
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) {
        const e = w.currentNode.parentElement; if (!w.currentNode.textContent.trim() || !e.checkVisibility() || e.closest('script,.piege,.marque,option')) continue;
        let f = e, fond; while (f) { const s = getComputedStyle(f); if (s.backgroundImage !== 'none') { fond = null; break; } const k = c(s.backgroundColor); if (k[3] !== 0) { fond = k; break; } f = f.parentElement; }
        if (!f) fond = [255, 255, 255]; if (!fond) continue;
        const s = getComputedStyle(e), a = L(c(s.color)), b = L(fond), t = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), grand = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.7 && s.fontWeight >= 700);
        if (t < (grand ? 3 : 4.5)) r.push(`${e.className || e.tagName} ${t.toFixed(2)} ${w.currentNode.textContent.trim().slice(0, 30)}`);
      } return r;
    });
    assert.deepEqual(faibles, [], u);
  }
});
test('virement sur mobile : choix par défaut, consignes lisibles, annonce, confirmation', o, async () => {
  await bd.requete(`INSERT INTO reglages VALUES ('virement_wero','+33639981234'), ('virement_whatsapp','+33639985678')`);
  try {
    const p = await mobile({ viewport: { width: 320, height: 640 } }), erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
    await p.goto(`${U}/evenements/gestion-du-temps`); assert.equal(await p.isChecked('[value=virement]'), true); await remplir(p, '0612345699');
    await p.waitForSelector('.virement'); assert.match(await p.textContent('h1'), /le virement/); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const contenu = await p.textContent('main'); assert.match(contenu, /39 98 12 34/); assert.match(contenu, /N’envoyez pas d’argent/);
    await p.click('text=J’ai fait le virement'); assert.match(await p.textContent('h1'), /vérification/); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); assert.deepEqual(erreurs, []);
    const a = await mobile(); a.on('dialog', (d) => d.accept()); await a.goto(`${U}/admin`); await a.fill('#identifiant', 'fortune'); await a.fill('#mdp', 'mot-de-passe-de-test'); await a.click('.connexion button');
    await a.click('text=Virement reçu'); await a.waitForSelector('text=Prévenir sur WhatsApp'); await p.reload(); await p.waitForSelector('.bouton-whatsapp');
  } finally { await bd.requete(`DELETE FROM reglages WHERE cle LIKE 'virement%'`); }
});
test('surprise de Nouvel An : sur les deux liens, une fois, puis le site est libre', o, async () => {
  const { voeuxActifs } = await import('../src/vues/voeux.mjs');
  process.env.VOEUX = '';
  try {
    assert.equal(voeuxActifs(Date.parse('2027-01-02T23:59:00+01:00')), true); assert.equal(voeuxActifs(Date.parse('2027-01-03T00:00:00+01:00')), false);
    process.env.STRIPE_SECRET_KEY = 'sk_x'; assert.equal(voeuxActifs(Date.parse('2027-01-02T23:59:00+01:00')), false); process.env.STRIPE_SECRET_KEY = '';
    if (!voeuxActifs()) return; // la surprise est terminée
    const p = await mobile(), erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
    for (const [u, mot] of [['/', /montre déjà l’impact/], ['/admin', /impact va devoir être bien géré/]]) {
      await p.goto(U + u); const texte = await p.textContent('.voeux-carte'); assert.match(texte, /insaisissables/); assert.match(texte, mot);
      assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('.voeux-suite b')).color), 'rgb(255, 59, 59)');
      await p.touchscreen.tap(180, 370); await p.waitForSelector('.voeux-confettis', { state: 'attached' });
      await p.touchscreen.tap(180, 370); await p.waitForSelector('.voeux', { state: 'detached' });
      assert.equal(await p.evaluate(() => !document.querySelector('main').inert), true);
      await p.reload(); assert.equal(await p.isVisible('.voeux'), false);
    }
    await p.goto(`${U}/evenements`); assert.equal(await p.locator('.voeux').count(), 0); assert.deepEqual(erreurs, []);
  } finally { process.env.VOEUX = 'non'; process.env.STRIPE_SECRET_KEY = ''; }
});
test('démonstration : exemples publiés une seule fois, hors des moteurs de recherche', o, async () => {
  const { preparerDemonstration } = await import('../src/exemples.mjs');
  await bd.requete('TRUNCATE evenements CASCADE');
  assert.deepEqual((await Promise.all([preparerDemonstration(), preparerDemonstration()])).sort(), [false, true]);
  assert.equal((await bd.requete('SELECT 1 FROM evenements')).length, 4);
  await bd.requete(`DELETE FROM evenements WHERE slug = 'productivite-et-repos'`);
  assert.equal(await preparerDemonstration(), false); // un exemple supprimé ne revient pas
  assert.equal((await fetch(U)).headers.get('x-robots-tag'), 'noindex');
});
