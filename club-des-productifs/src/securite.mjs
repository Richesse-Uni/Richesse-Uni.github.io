import { createHmac, createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { config } from './config.mjs';
import { requete, une } from './bd.mjs';

const hmac = (usage, texte) => createHmac('sha256', config().secret).update(`${usage}:${texte}`).digest();
export const egal = (a, b) => {
  const x = createHash('sha256').update(String(a)).digest();
  const y = createHash('sha256').update(String(b)).digest();
  return timingSafeEqual(x, y);
};

// --- Lien privé d'une inscription : impossible à deviner, recalculable, révocable -------------
export const jetonInscription = (i) => hmac('inscription', `${i.id}:${i.version_acces}`).toString('base64url');
export const cheminInscription = (i) => `/inscription/${i.id}/${jetonInscription(i)}`;

// Référence remise au participant (sans caractères ambigus) : 31^8 combinaisons.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const nouvelleReference = () =>
  'CDP-' + Array.from({ length: 8 }, (_, i) => (i === 4 ? '-' : '') + ALPHABET[randomInt(ALPHABET.length)]).join('');
export const normaliserReference = (t) => {
  const s = String(t).toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/^CDP/, '');
  return s.length === 8 ? `CDP-${s.slice(0, 4)}-${s.slice(4)}` : null;
};

// --- Session d'administration ------------------------------------------------------------------
const DUREE_SESSION_H = 12;
const hacher = (t) => createHash('sha256').update(t).digest('hex');
const empreinte = () => hmac('admin', `${config().adminIdentifiant}:${config().adminMotDePasse}`).toString('hex');

export async function connecter(identifiant, motDePasse) {
  const c = config();
  const bon = egal(identifiant, c.adminIdentifiant) & egal(motDePasse, c.adminMotDePasse);
  if (!bon) return null;
  const jeton = randomBytes(32).toString('base64url');
  await requete(
    `INSERT INTO sessions_admin (jeton_hache, empreinte, expire_le) VALUES ($1,$2, now() + make_interval(hours => $3))`,
    [hacher(jeton), empreinte(), DUREE_SESSION_H]);
  return jeton;
}
export const sessionValide = async (jeton) =>
  !!jeton && !!(await une(
    'SELECT 1 FROM sessions_admin WHERE jeton_hache=$1 AND empreinte=$2 AND expire_le > now()', [hacher(jeton), empreinte()]));
export const deconnecter = (jeton) => requete('DELETE FROM sessions_admin WHERE jeton_hache=$1', [hacher(jeton)]);

// --- Anti-abus : compteur par fenêtre de temps, sans conserver l'adresse IP en clair ------------
export async function autorise(action, cle, max, minutes) {
  const fenetre = Math.floor(Date.now() / (minutes * 60_000));
  const { compte } = await une(
    `INSERT INTO limites (cle, fenetre, expire_le) VALUES ($1,$2, now() + make_interval(mins => $3))
     ON CONFLICT (cle, fenetre) DO UPDATE SET compte = limites.compte + 1 RETURNING compte`,
    [`${action}:${hmac('ip', cle).toString('base64url').slice(0, 22)}`, fenetre, minutes * 2]);
  return compte <= max;
}

// --- Une requête qui modifie doit venir du site lui-même ----------------------------------------
export function memeOrigine(req) {
  const site = req.headers.get('sec-fetch-site');
  if (site) return site === 'same-origin' || site === 'none';
  const origine = req.headers.get('origin');
  if (!origine) return false;
  return origine === new URL(req.url).origin || origine === new URL(config().urlSite).origin;
}

export const entetesSecurite = {
  'content-security-policy': [
    "default-src 'self'", "img-src 'self' data: blob:", "style-src 'self'", "script-src 'self'", "font-src 'self'",
    "connect-src 'self'", "object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'",
    "form-action 'self' https://checkout.stripe.com",
  ].join('; '),
  'strict-transport-security': 'max-age=31536000; includeSubDomains',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'same-origin', // les liens privés ne fuitent pas vers WhatsApp ou ailleurs
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
};
