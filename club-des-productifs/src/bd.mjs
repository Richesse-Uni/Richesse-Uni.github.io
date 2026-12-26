import pg from 'pg';

let bassin;
export function definirBassin(p) { bassin = p; }
export function obtenirBassin() {
  if (!bassin) {
    const url = process.env.DATABASE_URL || process.env.NETLIFY_DB_URL;
    if (!url) throw new Error('DATABASE_URL est absente : la base de données n’est pas configurée.');
    bassin = new pg.Pool({ connectionString: url, max: 10 });
    bassin.on('error', (e) => console.error(JSON.stringify({ niveau: 'erreur', ou: 'bd', message: e.message })));
  }
  return bassin;
}

export const requete = async (sql, params = [], c = obtenirBassin()) => (await c.query(sql, params)).rows;
export const une = async (sql, params = [], c) => (await requete(sql, params, c))[0] ?? null;

export async function transaction(fn) {
  const c = await obtenirBassin().connect();
  try {
    await c.query('BEGIN');
    const r = await fn(c);
    await c.query('COMMIT');
    return r;
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}
