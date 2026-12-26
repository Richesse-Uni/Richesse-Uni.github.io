// npm run sauvegarder [-- dossier]   À programmer chaque jour hors de Netlify.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { sauvegarder } from '../src/sauvegarde.mjs';
import { obtenirBassin } from '../src/bd.mjs';
const dossier = process.argv[2] ?? 'sauvegardes';
await mkdir(dossier, { recursive: true });
const f = join(dossier, `club-${new Date().toISOString().slice(0, 16).replace(':', 'h')}.json.gz`);
await writeFile(f, await sauvegarder(), { mode: 0o600 });
console.log(`Sauvegarde écrite : ${f} (contient des données personnelles, à garder en lieu sûr)`);
await obtenirBassin().end();
