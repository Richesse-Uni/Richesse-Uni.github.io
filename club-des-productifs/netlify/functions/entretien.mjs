import '../../src/netlify.mjs';
import { entretien } from '../../src/inscriptions.mjs';
import { journaliser } from '../../src/outils.mjs';

export default async () => journaliser('info', { tache: 'entretien', ...(await entretien()) });
export const config = { schedule: '*/10 * * * *' }; // toutes les 10 minutes
