// Espaces insécables du français, dans les textes affichés seulement (jamais dans une valeur de formulaire).
const typographie = (h) => h.replace(/(<(textarea|option|script|title|code)\b[^>]*>[\s\S]*?<\/\2>)|>[^<]+</g, (m, protege) => (protege ? m
  : m.replace(/ (?=[:;?!»€])/g, '\u00a0').replace(/« /g, '«\u00a0')));
export const pageHtml = (contenu, status = 200) => new Response(typographie(String(contenu)), { status, headers: { 'content-type': 'text/html; charset=utf-8' } });
export const rediriger = (vers) => new Response(null, { status: 303, headers: { location: vers } });
export const lireCookies = (req) => Object.fromEntries((req.headers.get('cookie') ?? '').split(/;\s*/).filter(Boolean).map((c) => { const i = c.indexOf('='); return [c.slice(0, i), c.slice(i + 1)]; }));
export function ajouterCookie(rep, req, nom, valeur, duree) {
  const https = new URL(req.url).protocol === 'https:' || req.headers.get('x-forwarded-proto') === 'https';
  rep.headers.append('set-cookie', `${nom}=${valeur}; Path=/; Max-Age=${duree}; HttpOnly; SameSite=Lax${https ? '; Secure' : ''}`);
  return rep;
}
export async function formulaire(req) {
  try { return await req.formData(); } catch { return new FormData(); }
}
