import { html, versChampDate } from '../outils.mjs';

const nomMois = (a, m) => new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(a, m - 1, 1)));
const jourDe = (d, fuseau) => versChampDate(d, fuseau).slice(0, 10).split('-').map(Number);
const court = (a, m, j) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(a, m - 1, j))).replace(/^1 /, '1er ');

/** Le mois du prochain événement : chaque jour de rendez-vous est coché en or et ouvre sa fiche. */
export function calendrier(evenements, { prix }) {
  const dates = evenements.filter((e) => e.debut).map((e) => ({ e, j: jourDe(e.debut, e.fuseau) }));
  const [a, m] = dates[0]?.j ?? jourDe(new Date(), 'Europe/Paris');
  const auj = jourDe(new Date(), 'Europe/Paris');
  const vides = (new Date(Date.UTC(a, m - 1, 1)).getUTCDay() + 6) % 7, nb = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const jour = (n) => {
    const x = dates.find(({ j }) => j[0] === a && j[1] === m && j[2] === n);
    if (x) return html`<a href="/evenements/${x.e.slug}" tabindex="-1" title="${x.e.titre}">${n}</a>`;
    return html`<span class="${auj[0] === a && auj[1] === m && auj[2] === n ? 'aujourdhui' : ''}">${n}</span>`;
  };
  return html`<div class="agenda"><p class="agenda-mois">${nomMois(a, m)}</p>
<div class="agenda-jours" aria-hidden="true">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((l) => html`<b>${l}</b>`)}${Array.from({ length: vides }, () => html`<i></i>`)}${Array.from({ length: nb }, (_, i) => jour(i + 1))}</div>
${dates.length ? html`<ul class="agenda-liste">${dates.slice(0, 3).map(({ e, j }) => html`<li><a href="/evenements/${e.slug}"><time datetime="${e.debut.toISOString()}">${court(...j)}</time><span>${e.titre}</span><b>${prix(e)}</b></a></li>`)}</ul>`
    : html`<p class="agenda-vide">Les prochaines dates arrivent bientôt.</p>`}</div>`;
}
