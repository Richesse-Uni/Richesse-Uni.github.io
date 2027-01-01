import { parsePhoneNumberFromString, getCountries, getCountryCallingCode } from 'libphonenumber-js';

// --- HTML : tout ce qui est interpolé est échappé, sauf un fragment html`` déjà construit --------
class Brut { constructor(t) { this.t = t; } toString() { return this.t; } }
export const brut = (t) => new Brut(t);
export const echapper = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rendre = (v) => v == null || v === false || v === true ? '' : v instanceof Brut ? v.t : Array.isArray(v) ? v.map(rendre).join('') : echapper(v);
export const html = (m, ...v) => new Brut(m.reduce((s, x, i) => s + x + (i < v.length ? rendre(v[i]) : ''), ''));

// Texte saisi par l'administration : paragraphes et listes à tirets.
export function texteMisEnForme(texte) {
  return texte.replace(/\r/g, '').split(/\n{2,}/).map((b) => b.trim()).filter(Boolean).map((bloc) => {
    const lignes = bloc.split('\n').map((l) => l.trim());
    if (lignes.every((l) => /^[-•]\s+/.test(l))) return html`<ul>${lignes.map((l) => html`<li>${l.replace(/^[-•]\s+/, '')}</li>`)}</ul>`;
    return html`<p>${lignes.map((l, i) => html`${i ? brut('<br>') : ''}${l}`)}</p>`;
  });
}
export const lignes = (t) => t.replace(/\r/g, '').split('\n').map((l) => l.trim().replace(/^[-•]\s+/, '')).filter(Boolean);

// --- Montants (le franc CFA n'a pas de centimes) ------------------------------------------------
export const DEVISES = { EUR: 'Euro (€)', USD: 'Dollar US ($)', CAD: 'Dollar canadien', CHF: 'Franc suisse', GBP: 'Livre sterling (£)', XAF: 'Franc CFA (Afrique centrale)', XOF: 'Franc CFA (Afrique de l’Ouest)' };
const decimales = (d) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: d }).resolvedOptions().maximumFractionDigits;
export function montant(n, devise) {
  const d = decimales(devise), v = n / 10 ** d;
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: devise, minimumFractionDigits: Number.isInteger(v) ? 0 : d }).format(v);
}
export const montantDecimal = (n, devise) => (n / 10 ** decimales(devise)).toFixed(decimales(devise)).replace('.', ',');
export function lireMontant(t, devise) {
  const s = String(t).replace(/[\s\u202f\u00a0]/g, '').replace(',', '.');
  if (s === '') return 0;
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(s)) return null;
  const v = Number(s) * 10 ** decimales(devise);
  return Math.abs(v - Math.round(v)) < 1e-6 ? Math.round(v) : null;
}

// --- Dates : saisies dans le fuseau de l'événement, conservées en UTC -----------------------------
export const FUSEAUX = {
  'Europe/Paris': 'heure de Paris', 'Africa/Libreville': 'heure de Libreville', 'Africa/Douala': 'heure de Douala',
  'Africa/Kinshasa': 'heure de Kinshasa', 'Africa/Abidjan': 'heure d’Abidjan', 'Africa/Dakar': 'heure de Dakar',
  'Europe/London': 'heure de Londres', 'America/Toronto': 'heure de Montréal', 'America/Guadeloupe': 'heure des Antilles',
  'Indian/Reunion': 'heure de La Réunion',
};
const morceaux = (date, fuseau) => Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
  timeZone: fuseau, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
}).formatToParts(date).map((p) => [p.type, p.value]));
export function versChampDate(date, fuseau) {
  if (!date) return '';
  const p = morceaux(date, fuseau);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
export function depuisChampDate(texte, fuseau) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(texte)) return null;
  const vise = Date.parse(texte.slice(0, 16) + ':00Z');
  if (Number.isNaN(vise)) return null;
  let t = vise;
  for (let i = 0; i < 2; i++) t += vise - Date.parse(versChampDate(new Date(t), fuseau) + ':00Z');
  return new Date(t);
}
const format = (date, fuseau, o) => new Intl.DateTimeFormat('fr-FR', { timeZone: fuseau, ...o }).format(date).replace(/(^|\s)1 (?=\p{L})/u, '$11er ');
export const jourLong = (d, f) => format(d, f, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const jourCourt = (d, f) => format(d, f, { day: 'numeric', month: 'short', year: 'numeric' });
export const heure = (d, f) => format(d, f, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).replace(/^0(?=\d)/, '').replace(':', '\u00a0h\u00a0').replace(/\u00a000$/, '');
export const jourMois = (d, f) => ({ jour: format(d, f, { day: 'numeric' }), mois: format(d, f, { month: 'short' }) });
export const dateHeure = (d, f = 'Europe/Paris') => `${jourCourt(d, f)} à ${heure(d, f)}`;
const memeJour = (a, b, f) => versChampDate(a, f).slice(0, 10) === versChampDate(b, f).slice(0, 10);
export function quand(ev) {
  if (!ev.debut) return { date: 'Date à confirmer', heures: '' };
  const f = ev.fuseau, zone = FUSEAUX[f] ?? f;
  if (ev.fin && !memeJour(ev.debut, ev.fin, f))
    return { date: `Du ${jourLong(ev.debut, f)} au ${jourLong(ev.fin, f)}`, heures: `Début à ${heure(ev.debut, f)} (${zone})` };
  return { date: jourLong(ev.debut, f), heures: `${heure(ev.debut, f)}${ev.fin ? ` – ${heure(ev.fin, f)}` : ''} (${zone})` };
}

// --- Téléphone et pays ---------------------------------------------------------------------------
const noms = new Intl.DisplayNames(['fr'], { type: 'region' });
const FREQUENTS = ['FR', 'GA', 'BE', 'CH', 'CA', 'CM', 'CI', 'SN', 'CG', 'CD', 'BJ', 'TG'];
const reste = getCountries().filter((c) => !FREQUENTS.includes(c)).sort((a, b) => noms.of(a).localeCompare(noms.of(b), 'fr'));
export const PAYS = [...FREQUENTS, ...reste].map((code) => ({ code, nom: noms.of(code), indicatif: getCountryCallingCode(code), frequent: FREQUENTS.includes(code) }));
const CODES = new Set(PAYS.map((p) => p.code));
export const nomPays = (c) => (CODES.has(c) ? noms.of(c) : c || '');
export const paysConnu = (c) => CODES.has(c);
export function normaliserTelephone(numero, pays) {
  const brutNumero = String(numero).trim().replace(/^00/, '+');
  if (!/^[+\d][\d\s().\-/]{4,24}$/.test(brutNumero)) return null;
  const p = parsePhoneNumberFromString(brutNumero, paysConnu(pays) ? pays : undefined);
  return p?.isValid() ? p.number : null;
}
export const telephoneLisible = (n) => parsePhoneNumberFromString(n)?.formatInternational() ?? n;

/** IBAN groupé par quatre s'il est valide (clé de contrôle comprise), sinon null. */
export function normaliserIban(t) {
  const s = String(t).replace(/[\s.-]/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s)) return null;
  const chiffres = (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, (c) => c.charCodeAt(0) - 55);
  return BigInt(chiffres) % 97n === 1n ? s.match(/.{1,4}/g).join(' ') : null;
}

export const slugifier = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70).replace(/-+$/, '');
export const estUuid = (t) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(t ?? '');
export const texteCourt = (t, max) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
export const journaliser = (niveau, o) => console[niveau === 'erreur' ? 'error' : 'log'](JSON.stringify({ quand: new Date().toISOString(), niveau, ...o }));
