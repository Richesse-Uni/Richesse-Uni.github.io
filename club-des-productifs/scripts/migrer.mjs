// Applique les migrations manquantes (hébergement Node.js classique ; Netlify le fait seul).
import { readdir, readFile } from 'node:fs/promises';
import { requete, transaction, obtenirBassin } from '../src/bd.mjs';

const DOSSIER = new URL('../netlify/database/migrations/', import.meta.url);
export async function migrer() {
  await requete('CREATE TABLE IF NOT EXISTS migrations_appliquees (nom text PRIMARY KEY, le timestamptz NOT NULL DEFAULT now())');
  const faites = new Set((await requete('SELECT nom FROM migrations_appliquees')).map((m) => m.nom));
  for (const nom of (await readdir(DOSSIER)).filter((f) => f.endsWith('.sql')).sort()) {
    if (faites.has(nom)) continue;
    const sql = await readFile(new URL(nom, DOSSIER), 'utf8');
    await transaction(async (c) => { await c.query(sql); await c.query('INSERT INTO migrations_appliquees (nom) VALUES ($1)', [nom]); });
    console.log(`Migration appliquée : ${nom}`);
  }
}
if (process.argv[1] === new URL(import.meta.url).pathname) { await migrer(); await obtenirBassin().end(); }
