// Toute la configuration vient des variables d'environnement : aucun secret dans le code.
const lire = (nom) => (globalThis.Netlify?.env?.get(nom) ?? process.env[nom] ?? '').trim();

export class ErreurConfiguration extends Error {}

export function config() {
  const secret = lire('SECRET_APPLICATION');
  const motDePasse = lire('ADMIN_MOT_DE_PASSE');
  if (secret.length < 32) throw new ErreurConfiguration('SECRET_APPLICATION doit contenir au moins 32 caractères.');
  if (motDePasse.length < 12) throw new ErreurConfiguration('ADMIN_MOT_DE_PASSE doit contenir au moins 12 caractères.');
  const cleStripe = lire('STRIPE_SECRET_KEY');
  const simulation = lire('PAIEMENT_SIMULATION') === 'oui';
  return {
    secret,
    adminIdentifiant: lire('ADMIN_IDENTIFIANT') || 'admin',
    adminMotDePasse: motDePasse,
    urlSite: (lire('URL_SITE') || lire('URL') || 'http://localhost:8888').replace(/\/+$/, ''),
    prestataire: cleStripe ? 'stripe' : simulation ? 'simulation' : null,
    stripe: {
      cle: cleStripe,
      secretWebhook: lire('STRIPE_WEBHOOK_SECRET'),
      api: lire('STRIPE_API') || 'https://api.stripe.com',
    },
    // Stripe impose 30 minutes au minimum. La place reste tenue un peu plus longtemps que la page
    // de paiement, pour qu'aucun encaissement n'arrive sur une place déjà rendue.
    minutesSession: 31,
    minutesReservation: 36,
  };
}
