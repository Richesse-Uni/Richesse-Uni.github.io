import '../../src/netlify.mjs';
import { config as reglage } from '../../src/config.mjs';
import { entretien } from '../../src/inscriptions.mjs';
import { journaliser } from '../../src/outils.mjs';

export default async () => {
  // En démonstration, quatre passages par jour suffisent : la base reste en veille et consomme peu de crédits.
  const h = new Date();
  if (reglage().prestataire === 'simulation' && (h.getUTCHours() % 6 || h.getUTCMinutes() >= 10)) return;
  journaliser('info', { tache: 'entretien', ...(await entretien()) });
};
export const config = { schedule: '*/10 * * * *' }; // toutes les 10 minutes
