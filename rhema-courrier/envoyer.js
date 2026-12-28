/* Envoie les encouragements de Rhema par e-mail, une fois par jour (.github/workflows/rhema-courrier.yml).
   Le journal de GitHub est public : il ne montre que des nombres, jamais une adresse, un prénom ou un identifiant.
   Variables : RHEMA_COURRIEL (l'adresse de Rhema), RHEMA_COURRIEL_MDP (mot de passe d'application), FIREBASE_COMPTE (clé JSON du compte de service). */
'use strict';
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const M = require('./messages.js');
const MAX = 400; // Gmail refuse au-delà de 500 messages par jour

async function appeler(url, o = {}) {
  const r = await fetch(url, { ...o, signal: AbortSignal.timeout(30000) }), t = await r.text();
  if (r.status === 404 && (o.method || 'GET') === 'GET') return null;
  if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status} sur ${new URL(url).hostname}`), { statut: r.status }); // la réponse peut contenir une adresse : on ne la montre pas
  return t ? JSON.parse(t) : {};
}
async function jetonGoogle(k) {
  const b = x => Buffer.from(JSON.stringify(x)).toString('base64url'), t = Math.floor(Date.now() / 1000);
  const corps = `${b({ alg: 'RS256', typ: 'JWT' })}.${b({ iss: k.client_email, aud: 'https://oauth2.googleapis.com/token', iat: t, exp: t + 3600, scope: 'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/identitytoolkit' })}`;
  const r = await appeler('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${corps}.${crypto.sign('RSA-SHA256', Buffer.from(corps), k.private_key).toString('base64url')}` }) });
  return r.access_token;
}
const lireDoc = d => Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, v.integerValue !== undefined ? +v.integerValue : v.stringValue]));
const enDoc = o => ({ fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? { integerValue: String(v) } : { stringValue: v }])) });

/** @param o { projet, jeton, donnees, identite, poster(message), auj } */
async function tournee(o) {
  const h = { authorization: 'Bearer ' + o.jeton, 'content-type': 'application/json' }, D = `${o.donnees}/v1/projects/${o.projet}/databases/(default)/documents`;
  const lire = async c => { const d = await appeler(`${D}/${c}`, { headers: h }); return d && lireDoc(d); }, oter = c => appeler(`${D}/${c}`, { method: 'DELETE', headers: h });
  const ecrire = (c, x) => appeler(`${D}/${c}`, { method: 'PATCH', headers: h, body: JSON.stringify(enDoc(x)) });
  const bilan = { inscrits: 0, envoyes: 0, arretes: 0, partis: 0, rates: 0 };
  let suite = '';
  const liste = [];
  do {
    const p = await appeler(`${D}/courriers?pageSize=300${suite && '&pageToken=' + encodeURIComponent(suite)}`, { headers: h });
    liste.push(...((p && p.documents) || []).map(d => [d.name.split('/').pop(), lireDoc(d)])); suite = (p && p.nextPageToken) || '';
  } while (suite);
  for (const [uid, c] of liste) {
    if (bilan.envoyes >= MAX) break;
    try {
      if (await lire('arrets/' + uid)) { await oter('courriers/' + uid); bilan.arretes++; continue; }
      bilan.inscrits++;
      const e = await lire('envois/' + uid), d = M.decider(c, e, o.auj); if (!d) continue;
      // L'adresse vient de Firebase, où elle a été vérifiée, jamais de ce que l'application écrit.
      const q = await appeler(`${o.identite}/v1/projects/${o.projet}/accounts:lookup`, { method: 'POST', headers: h, body: JSON.stringify({ localId: [uid] }) }), u = q.users && q.users[0];
      if (!u) { for (const x of ['courriers/', 'envois/', 'arrets/']) await oter(x + uid); bilan.partis++; continue; }
      if (!u.email || !u.emailVerified || u.disabled) continue;
      const j = (e && e.j) || crypto.randomBytes(32).toString('base64url');
      await ecrire('envois/' + uid, { j, cle: d.cle, le: o.auj }); // noté avant l'envoi : plutôt un message perdu que deux fois le même
      await o.poster({ a: u.email, ...M.composer(d, c, uid, j, o.auj) });
      bilan.envoyes++;
    } catch (x) { bilan.rates++; console.log('Un message n’est pas parti :', x.statut || x.responseCode || x.code || 'erreur'); if (x.code === 'EAUTH') throw new Error('Gmail refuse le mot de passe d’application.'); }
  }
  return bilan;
}
function facteur(adresse, mdp) {
  const t = require('nodemailer').createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: adresse, pass: mdp.replace(/\s/g, '') } });
  return m => t.sendMail({ from: { name: 'Rhema Bible', address: adresse }, to: m.a, subject: m.objet, text: m.texte, html: m.html, headers: m.stop ? { 'List-Unsubscribe': `<${m.stop}>` } : {},
    attachments: [{ filename: 'rhema.jpg', content: fs.readFileSync(path.join(__dirname, m.image + '.jpg')), cid: 'rhema', contentDisposition: 'inline' }] });
}
async function principal(env = process.env) {
  if (!env.RHEMA_COURRIEL || !env.RHEMA_COURRIEL_MDP || !env.FIREBASE_COMPTE) return console.log('Les e-mails ne sont pas encore réglés : voir rhema-courrier/README.md.');
  const poster = facteur(env.RHEMA_COURRIEL, env.RHEMA_COURRIEL_MDP), auj = M.aujourdhui(), k = JSON.parse(env.FIREBASE_COMPTE), jeton = await jetonGoogle(k);
  if (env.ESSAI === 'oui') { // les deux messages, seulement à l'adresse de Rhema
    for (const [quoi, n] of [['absence', 3], ['serie', 7]]) await poster({ a: env.RHEMA_COURRIEL, ...M.composer({ quoi, n }, { prenom: '' }, 'essai', 'essai', auj) });
    return console.log('Deux messages d’essai envoyés à l’adresse de Rhema.');
  }
  const b = await tournee({ projet: k.project_id, jeton, donnees: 'https://firestore.googleapis.com', identite: 'https://identitytoolkit.googleapis.com', poster, auj });
  console.log(`Inscriptions : ${b.inscrits}. Messages envoyés : ${b.envoyes}. Arrêts demandés : ${b.arretes}. Comptes supprimés : ${b.partis}. Échecs : ${b.rates}.`);
  if (b.rates) process.exitCode = 1;
}
module.exports = { tournee, jetonGoogle };
if (require.main === module) principal().catch(e => { console.log('Arrêt :', e.code === 'EAUTH' ? 'Gmail refuse le mot de passe d’application.' : /HTTP|Gmail/.test(e.message) ? e.message : e.code || e.name); process.exitCode = 1; });
