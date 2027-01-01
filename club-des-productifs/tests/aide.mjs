import { createServer } from 'node:http';
import { createHmac, randomUUID } from 'node:crypto';
import pg from 'pg';

/** Base neuve pour le fichier de test courant. */
export async function baseNeuve(nom) {
  const url = new URL(process.env.DATABASE_URL), a = new pg.Client({ connectionString: url.href });
  await a.connect(); await a.query(`CREATE DATABASE ${nom}`); await a.end();
  url.pathname = `/${nom}`; process.env.DATABASE_URL = url.href;
}
export const configurer = (o = {}) => Object.assign(process.env, {
  SECRET_APPLICATION: 'secret-de-test-secret-de-test-0123456789', ADMIN_IDENTIFIANT: 'fortune', ADMIN_MOT_DE_PASSE: 'mot-de-passe-de-test', URL_SITE: 'http://club.test', VOEUX: 'non', ...o });

/** Imite les quatre appels Stripe utilisés, clés d'idempotence comprises. */
export async function fauxStripe() {
  const sessions = new Map(), idem = new Map(), appels = [];
  let panne = false;
  const s = createServer(async (q, r) => {
    let corps = ''; for await (const m of q) corps += m;
    const p = new URLSearchParams(corps), cle = q.headers['idempotency-key'], rep = (o, n = 200) => { r.writeHead(n, { 'content-type': 'application/json' }).end(JSON.stringify(o)); };
    appels.push({ methode: q.method, url: q.url, p, auth: q.headers.authorization });
    if (panne) return rep({ error: { code: 'panne' } }, 500);
    if (cle && idem.has(cle)) return rep(idem.get(cle));
    let o; const [, , , , id, action] = q.url.split('/');
    if (q.method === 'POST' && q.url === '/v1/checkout/sessions') {
      if (Number(p.get('expires_at')) < Date.now() / 1000 + 1799) return rep({ error: { code: 'expires_at' } }, 400);
      const sid = `cs_${randomUUID()}`;
      o = { id: sid, url: `https://checkout.stripe.com/c/${sid}`, status: 'open', payment_status: 'unpaid', payment_intent: null, amount_total: Number(p.get('line_items[0][price_data][unit_amount]')), currency: p.get('line_items[0][price_data][currency]'), metadata: { paiement: p.get('metadata[paiement]') }, succes: p.get('success_url'), abandon: p.get('cancel_url') };
      sessions.set(sid, o);
    } else if (action === 'expire') {
      o = sessions.get(id); if (o.status !== 'open') return rep({ error: { code: 'not_open' } }, 400); o.status = 'expired';
    } else if (q.url === '/v1/refunds') o = { id: `re_${randomUUID()}`, status: 'succeeded' };
    else o = sessions.get(id);
    if (cle) idem.set(cle, structuredClone(o));
    rep(o);
  });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  return {
    url: `http://127.0.0.1:${s.address().port}`, sessions, appels, fermer: () => s.close(), panne: (v) => { panne = v; },
    derniere: () => [...sessions.values()].at(-1),
    payer: (o) => Object.assign(o, { status: 'complete', payment_status: 'paid', payment_intent: `pi_${o.id.slice(3)}` }),
    expirer: (o) => Object.assign(o, { status: 'expired' }),
  };
}
export const notification = (type, object, { secret = process.env.STRIPE_WEBHOOK_SECRET, id = `evt_${randomUUID()}`, t = Math.floor(Date.now() / 1000) } = {}) => {
  const corps = JSON.stringify({ id, type, data: { object } });
  return new Request('http://club.test/api/stripe', { method: 'POST', body: corps, headers: { 'stripe-signature': `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${corps}`).digest('hex')}` } });
};

/** Navigateur minimal : cookies et formulaires, sans suivre les redirections. */
export class Visiteur {
  constructor(traiter, ip = `10.0.0.${Math.floor(Math.random() * 250)}`) { this.traiter = traiter; this.ip = ip; this.cookies = new Map(); }
  async aller(chemin, corps, entetes = {}) {
    const h = { cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; '), ...(corps ? { origin: 'http://club.test' } : {}), ...entetes };
    let body; if (corps) { body = corps instanceof FormData ? corps : new URLSearchParams(corps); }
    const r = await this.traiter(new Request(new URL(chemin, 'http://club.test'), { method: corps ? 'POST' : 'GET', headers: h, body }), { ip: this.ip });
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'), i = kv.indexOf('='); this.cookies.set(kv.slice(0, i), kv.slice(i + 1)); }
    const texte = await r.text();
    return { code: r.status, vers: r.headers.get('location'), texte, entetes: r.headers };
  }
  async suivre(r) { return r.vers ? this.aller(r.vers) : r; }
}
export const formulaireEvenement = (o = {}) => {
  const f = new FormData();
  const d = { titre: 'Événement test', description: 'Une description.', objectifs: 'Premier objectif', type: 'masterclass', format: 'en_ligne', fuseau: 'Europe/Paris', debut: '2099-01-16T19:00', fin: '2099-01-16T20:30', prix: '0', devise: 'EUR', capacite: '', lien_whatsapp: 'https://chat.whatsapp.com/GROUPEsecret123', visuel: '', ...o };
  for (const [k, v] of Object.entries(d)) f.set(k, v);
  return f;
};
