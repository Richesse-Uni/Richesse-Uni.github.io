// Serveur autonome : pour travailler en local, ou pour un hébergement Node.js classique.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { Readable } from 'node:stream';
import { traiter } from '../src/app.mjs';
import { entretien } from '../src/inscriptions.mjs';
import { migrer } from './migrer.mjs';

const PUBLIC = new URL('../public', import.meta.url).pathname;
const MIME = { '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const TAILLE_MAX = 6 * 1024 * 1024;

export function demarrer(port = Number(process.env.PORT) || 8888) {
  const derriereProxy = process.env.DERRIERE_PROXY === 'oui';
  const serveur = createServer(async (q, r) => {
    const chemin = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (q.method === 'GET' && /^\/(css|js|img|polices)\//.test(chemin)) {
      const f = normalize(join(PUBLIC, chemin));
      const contenu = f.startsWith(PUBLIC) && await readFile(f).catch(() => null);
      if (!contenu) { r.writeHead(404).end(); return; }
      r.writeHead(200, { 'content-type': MIME[extname(f)] ?? 'application/octet-stream', 'cache-control': 'public, max-age=3600', 'x-content-type-options': 'nosniff' }).end(contenu);
      return;
    }
    if (Number(q.headers['content-length'] ?? 0) > TAILLE_MAX) { r.writeHead(413, { connection: 'close' }).end('Fichier trop lourd'); return; }
    if (q.method === 'POST' && !q.headers['content-length']) { r.writeHead(411, { connection: 'close' }).end(); return; }
    const proto = derriereProxy ? q.headers['x-forwarded-proto'] ?? 'https' : 'http';
    const ip = (derriereProxy && q.headers['x-forwarded-for']?.split(',').pop().trim()) || q.socket.remoteAddress;
    const corps = ['GET', 'HEAD'].includes(q.method) ? undefined : Readable.toWeb(q);
    const rep = await traiter(new Request(`${proto}://${q.headers.host}${q.url}`, { method: q.method, headers: q.headers, body: corps, duplex: 'half' }), { ip });
    r.statusCode = rep.status;
    for (const [k, v] of rep.headers) if (k !== 'set-cookie') r.setHeader(k, v);
    if (rep.headers.getSetCookie().length) r.setHeader('set-cookie', rep.headers.getSetCookie());
    r.end(Buffer.from(await rep.arrayBuffer()));
  });
  return new Promise((ok) => serveur.listen(port, () => ok(serveur)));
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  await migrer();
  const s = await demarrer();
  setInterval(() => entretien().catch((e) => console.error(e.message)), 5 * 60_000).unref();
  console.log(`Le Club des Productifs : http://localhost:${s.address().port}`);
}
