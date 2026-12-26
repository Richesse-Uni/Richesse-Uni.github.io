const dire = (b, texte) => { const avant = b.textContent; b.textContent = texte; setTimeout(() => { b.textContent = avant; }, 2000); };
document.addEventListener('click', async (e) => {
  const c = e.target.closest('[data-copier]');
  if (!c) return;
  try { await navigator.clipboard.writeText(c.dataset.copier); dire(c, 'Copié'); } catch { window.prompt('Copiez ce texte :', c.dataset.copier); }
});
document.addEventListener('submit', (e) => { if (e.target.dataset.confirmer && !window.confirm(e.target.dataset.confirmer)) e.preventDefault(); });

// Les photos de téléphone sont trop lourdes : on les réduit avant l'envoi.
for (const champ of document.querySelectorAll('[data-image]')) champ.addEventListener('change', async () => {
  const f = champ.files[0];
  if (!f || f.size < 350_000) return;
  try {
    const img = await createImageBitmap(f), r = Math.min(1, 1600 / img.width), c = document.createElement('canvas');
    c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.85));
    const t = new DataTransfer(); t.items.add(new File([blob], 'visuel.jpg', { type: 'image/jpeg' })); champ.files = t.files;
  } catch { /* le serveur vérifiera la taille et le format */ }
});
