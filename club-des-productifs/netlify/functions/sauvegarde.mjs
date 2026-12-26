import { getStore } from '@netlify/blobs';
import '../../src/netlify.mjs';
import { sauvegarder } from '../../src/sauvegarde.mjs';
import { journaliser } from '../../src/outils.mjs';

const CONSERVEES = 30;
export default async () => {
  const coffre = getStore('sauvegardes'), nom = `club-${new Date().toISOString().slice(0, 10)}.json.gz`, f = await sauvegarder();
  await coffre.set(nom, new Blob([f]));
  const { blobs } = await coffre.list();
  for (const { key } of blobs.sort((a, b) => b.key.localeCompare(a.key)).slice(CONSERVEES)) await coffre.delete(key);
  journaliser('info', { tache: 'sauvegarde', nom, octets: f.length });
};
export const config = { schedule: '0 3 * * *' }; // 3 h UTC, soit 4 h ou 5 h à Paris
