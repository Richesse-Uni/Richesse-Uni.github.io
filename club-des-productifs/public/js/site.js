// Améliorations facultatives : sans JavaScript, le site reste entièrement utilisable.
document.documentElement.classList.add('js');

const bouton = document.querySelector('.menu-bouton'), menu = document.getElementById('menu'), voile = document.querySelector('.menu-voile');
const derriere = document.querySelectorAll('main, .pied, .marque, .menu-bouton');
function basculer(ouvert) {
  menu.classList.toggle('ouvert', ouvert); voile.classList.toggle('ouvert', ouvert);
  bouton.setAttribute('aria-expanded', String(ouvert));
  for (const el of derriere) el.inert = ouvert; // le clavier reste dans le menu
  if (ouvert) menu.querySelector('.menu-fermer').focus(); else bouton.focus();
}
bouton?.addEventListener('click', () => basculer(true));
voile?.addEventListener('click', () => basculer(false));
menu?.querySelector('.menu-fermer').addEventListener('click', () => basculer(false));
menu?.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.classList.contains('ouvert')) basculer(false); });
matchMedia('(min-width: 1041px)').addEventListener('change', (e) => { if (e.matches && menu?.classList.contains('ouvert')) basculer(false); });

const dire = (b, texte) => { const avant = b.textContent; b.textContent = texte; setTimeout(() => { b.textContent = avant; }, 2200); };
async function copier(b, texte) {
  try { await navigator.clipboard.writeText(texte); dire(b, 'Copié'); } catch { window.prompt('Copiez ce texte :', texte); }
}
document.addEventListener('click', async (e) => {
  const c = e.target.closest('[data-copier]'), p = e.target.closest('[data-partager]');
  if (c) copier(c, c.dataset.copier);
  if (p) {
    if (navigator.share) { try { await navigator.share({ title: p.dataset.titre, url: p.dataset.partager }); } catch { /* partage fermé */ } } else copier(p, p.dataset.partager);
  }
});

// L'heure de l'événement convertie pour qui se trouve dans un autre fuseau.
for (const el of document.querySelectorAll('[data-debut]')) {
  const d = new Date(el.dataset.debut), o = { weekday: 'long', hour: '2-digit', minute: '2-digit' };
  const ici = d.toLocaleString('fr-FR', o);
  if (ici !== d.toLocaleString('fr-FR', { ...o, timeZone: el.dataset.fuseau })) { el.textContent = `Chez vous : ${ici}`; el.hidden = false; }
}

document.querySelector('[data-focus]')?.focus();

// Un seul envoi par clic.
for (const f of document.querySelectorAll('form[method=post]')) f.addEventListener('submit', (e) => { if (f.dataset.envoye) e.preventDefault(); f.dataset.envoye = '1'; });
window.addEventListener('pageshow', () => { for (const f of document.querySelectorAll('form')) delete f.dataset.envoye; });

// La barre d'inscription mobile s'efface quand un autre bouton d'inscription est à l'écran.
const barre = document.querySelector('.barre-mobile'), visibles = new Set();
if (barre) {
  const o = new IntersectionObserver((l) => {
    for (const x of l) visibles[x.isIntersecting ? 'add' : 'delete'](x.target);
    barre.classList.toggle('cachee', visibles.size > 0);
  });
  for (const el of document.querySelectorAll('.billet-bas, #inscription, .pied')) o.observe(el);
}
