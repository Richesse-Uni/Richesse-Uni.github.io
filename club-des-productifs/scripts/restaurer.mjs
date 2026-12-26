// npm run restaurer -- fichier.json.gz   La base visée (DATABASE_URL) doit être vide.
import { readFile } from 'node:fs/promises';
import { restaurer } from '../src/sauvegarde.mjs';
import { obtenirBassin } from '../src/bd.mjs';
import { migrer } from './migrer.mjs';
if (!process.argv[2]) { console.error('Indiquez le fichier à restaurer.'); process.exit(1); }
await migrer();
console.log('Restauré :', await restaurer(await readFile(process.argv[2])));
await obtenirBassin().end();
