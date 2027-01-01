// Prestataires de paiement. Chacun fournit : creer, lire, expirer, rembourser.
// `lire` renvoie { etat: 'ouverte'|'payee'|'expiree', paiementExterne, montant, devise }.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { config } from './config.mjs';
import { requete, une } from './bd.mjs';

export class ErreurPaiement extends Error {}

// --- Stripe Checkout : la carte est saisie chez Stripe, jamais sur ce site ------------------------
const aplatir = (o, prefixe = '', p = new URLSearchParams()) => {
  for (const [k, v] of Object.entries(o)) {
    const cle = prefixe ? `${prefixe}[${k}]` : k;
    if (v !== null && typeof v === 'object') aplatir(v, cle, p); else if (v !== undefined) p.append(cle, String(v));
  }
  return p;
};
async function appel(methode, chemin, corps, idempotence) {
  const { cle, api } = config().stripe;
  let r, j;
  try {
    r = await fetch(api + chemin, {
      method: methode,
      headers: {
        authorization: `Bearer ${cle}`, 'content-type': 'application/x-www-form-urlencoded',
        ...(idempotence ? { 'idempotency-key': idempotence } : {}),
      },
      body: corps ? aplatir(corps) : undefined,
      signal: AbortSignal.timeout(15_000),
    });
    j = await r.json();
  } catch (e) { throw new ErreurPaiement(`Stripe injoignable (${e.name})`); }
  if (!r.ok) throw new ErreurPaiement(`Stripe a répondu ${r.status} (${j?.error?.code ?? j?.error?.type ?? 'inconnu'})`);
  return j;
}
const traduire = (s) => ({
  etat: s.payment_status === 'paid' ? 'payee' : s.status === 'expired' ? 'expiree' : 'ouverte',
  paiementExterne: typeof s.payment_intent === 'string' ? s.payment_intent : s.payment_intent?.id ?? null,
  montant: s.amount_total, devise: s.currency?.toUpperCase(),
});

const stripe = {
  nom: 'Stripe',
  async creer({ paiement, titre, succes, abandon }) {
    const s = await appel('POST', '/v1/checkout/sessions', {
      mode: 'payment', locale: 'fr', payment_method_types: ['card'],
      client_reference_id: paiement.inscription_id,
      metadata: { paiement: paiement.id },
      payment_intent_data: { description: titre, metadata: { paiement: paiement.id } },
      line_items: [{ quantity: 1, price_data: { currency: paiement.devise.toLowerCase(), unit_amount: paiement.montant, product_data: { name: titre } } }],
      expires_at: Math.floor(paiement.session_expire_le.getTime() / 1000),
      success_url: succes, cancel_url: abandon,
    }, `cdp-session-${paiement.id}`);
    return { session: s.id, url: s.url };
  },
  lire: async (session) => traduire(await appel('GET', `/v1/checkout/sessions/${encodeURIComponent(session)}`)),
  async expirer(session) {
    try {
      return traduire(await appel('POST', `/v1/checkout/sessions/${encodeURIComponent(session)}/expire`));
    } catch { // déjà payée ou déjà expirée : l'état réel fait foi
      return this.lire(session);
    }
  },
  async rembourser(paiement) {
    await appel('POST', '/v1/refunds', { payment_intent: paiement.paiement_externe }, `cdp-remboursement-${paiement.id}`);
    return paiement.montant;
  },
};

/** Vérifie qu'une notification vient bien de Stripe, puis la traduit. Renvoie null si elle est fausse. */
export function lireNotificationStripe(corps, signature, maintenant = Date.now()) {
  const secret = config().stripe.secretWebhook;
  if (!secret || !signature) return null;
  const parties = signature.split(',').map((x) => x.split('='));
  const t = parties.find(([k]) => k === 't')?.[1];
  if (!/^\d+$/.test(t ?? '') || Math.abs(maintenant / 1000 - Number(t)) > 300) return null;
  const attendu = createHmac('sha256', secret).update(`${t}.${corps}`).digest();
  const ok = parties.some(([k, v]) => {
    if (k !== 'v1') return false;
    const recu = Buffer.from(v ?? '', 'hex');
    return recu.length === attendu.length && timingSafeEqual(recu, attendu);
  });
  if (!ok) return null;
  const n = JSON.parse(corps), o = n.data?.object ?? {};
  const base = { id: n.id, type: n.type };
  switch (n.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
      return { ...base, effet: o.payment_status === 'paid' ? 'paye' : null, session: o.id, ...traduire(o) };
    case 'checkout.session.expired': return { ...base, effet: 'expire', session: o.id };
    case 'checkout.session.async_payment_failed': return { ...base, effet: 'expire', session: o.id };
    case 'payment_intent.payment_failed': return { ...base, effet: 'refuse', paiementId: o.metadata?.paiement };
    case 'charge.refunded': return { ...base, effet: 'rembourse', paiementExterne: o.payment_intent, rembourse: o.amount_refunded };
    default: return { ...base, effet: null };
  }
}

// --- Simulation : pour essayer le parcours payant sans argent réel (PAIEMENT_SIMULATION=oui) -------
const simulation = {
  nom: 'Simulation',
  creer: async ({ paiement }) => ({ session: `sim_${paiement.id}`, url: `${config().urlSite}/simulation/${paiement.id}` }),
  async lire(session) {
    const p = await une('SELECT * FROM paiements WHERE session = $1', [session]);
    return {
      etat: p.paiement_externe ? 'payee' : p.session_expire_le < new Date() ? 'expiree' : 'ouverte',
      paiementExterne: p.paiement_externe, montant: p.montant, devise: p.devise,
    };
  },
  async expirer(session) {
    await requete('UPDATE paiements SET session_expire_le = now() WHERE session = $1', [session]);
    return this.lire(session);
  },
  rembourser: async (paiement) => paiement.montant,
};

// --- Virement : rien à appeler. Le remboursement est fait par l'administration depuis sa banque, le site le note.
const virement = { nom: 'Virement', rembourser: async (paiement) => paiement.montant };
export const MOYENS = { stripe: 'Carte (Stripe)', simulation: 'Carte (simulation)', virement: 'Virement' };

export function prestataire(nom = config().prestataire) {
  const p = { stripe, simulation, virement }[nom];
  if (!p) throw new ErreurPaiement('Aucun prestataire de paiement n’est configuré.');
  return p;
}
