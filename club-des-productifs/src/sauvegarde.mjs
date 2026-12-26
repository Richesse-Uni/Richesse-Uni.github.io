// Sauvegarde complète et portable : un fichier JSON compressé, restaurable sur toute base PostgreSQL.
import { gzipSync, gunzipSync } from 'node:zlib';
import { requete, transaction } from './bd.mjs';

// Dans l'ordre des dépendances. Les sessions et les compteurs anti-abus n'ont pas à être conservés.
const TABLES = ['evenements', 'images', 'inscriptions', 'paiements', 'notifications_paiement', 'reglages', 'journal'];

export const sauvegarder = () => transaction(async (c) => {
  await c.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY'); // photo cohérente
  const tables = {};
  for (const t of TABLES) tables[t] = (await c.query(`SELECT row_to_json(x) AS l FROM ${t} x`)).rows.map((r) => r.l);
  return gzipSync(JSON.stringify({ format: 'club-des-productifs/1', le: new Date().toISOString(), tables }));
});

export async function restaurer(fichier) {
  const s = JSON.parse(gunzipSync(fichier));
  if (s.format !== 'club-des-productifs/1') throw new Error('Ce fichier n’est pas une sauvegarde du Club des Productifs.');
  if ((await requete('SELECT 1 FROM evenements UNION ALL SELECT 1 FROM inscriptions LIMIT 1')).length) throw new Error('La base n’est pas vide : restaurez dans une base neuve pour ne rien écraser.');
  return transaction(async (c) => {
    const bilan = {};
    for (const t of TABLES) {
      const l = s.tables[t] ?? [], pas = t === 'images' ? 1 : 500;
      for (let i = 0; i < l.length; i += pas) await c.query(`INSERT INTO ${t} OVERRIDING SYSTEM VALUE SELECT * FROM json_populate_recordset(null::${t}, $1::json)`, [JSON.stringify(l.slice(i, i + pas))]);
      bilan[t] = l.length;
    }
    await c.query(`SELECT setval(pg_get_serial_sequence('journal','id'), (SELECT coalesce(max(id), 0) + 1 FROM journal), false)`);
    return bilan;
  });
}
