import '../../src/netlify.mjs';
import { traiter } from '../../src/app.mjs';
import { preparerDemonstration } from '../../src/exemples.mjs';
import { journaliser } from '../../src/outils.mjs';

let pret; // une vérification par démarrage ; sans effet hors démonstration
export default async (req, context) => {
  await (pret ??= preparerDemonstration().catch((e) => { pret = undefined; journaliser('erreur', { ou: 'demonstration', message: e.message }); }));
  return traiter(req, { ip: context.ip });
};
// Les fichiers de public/ (styles, images, polices) restent servis directement.
export const config = { path: '/*', preferStatic: true };
