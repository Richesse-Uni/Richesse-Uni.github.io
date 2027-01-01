// Surprise temporaire de Nouvel An. Chargé dans l'en-tête : la carte est là avant le site, sans clignotement.
// Montrée une fois par onglet et par lien ; ajouter #fete à l'adresse la rejoue.
(() => {
  const racine = document.documentElement, cle = location.pathname.startsWith('/admin') ? 'voeux-admin' : 'voeux-site';
  let vus = false; try { vus = sessionStorage.getItem(cle) === 'oui'; } catch { /* stockage refusé */ }
  if (vus && location.hash !== '#fete') return;
  racine.classList.add('voeux-ouvert');

  const COULEURS = ['#ff3b3b', '#ffb703', '#ffe14d', '#2ecc71', '#22b8f0', '#4361ee', '#b35cff', '#ff5fa2', '#e2ad4c', '#ffffff'];
  const hasard = (a, b) => a + Math.random() * (b - a), calme = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function fete(x0, y0) {
    const toile = document.createElement('canvas'), c = toile.getContext('2d'), e = Math.min(devicePixelRatio || 1, 2);
    toile.className = 'voeux-confettis'; toile.setAttribute('aria-hidden', 'true'); document.body.append(toile);
    let l, h; const taille = () => { l = innerWidth; h = innerHeight; toile.width = l * e; toile.height = h * e; c.setTransform(e, 0, 0, e, 0, 0); };
    taille(); addEventListener('resize', taille);
    const bouts = [], forces = Math.sqrt(h / 800);
    const lancer = (x, y, angle, ouverture, vMin, vMax) => {
      const a = angle + hasard(-ouverture, ouverture), v = hasard(vMin, vMax) * forces;
      bouts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: hasard(6, 12), r: hasard(0, 6.3), vr: hasard(-7, 7), p: hasard(0, 6.3), vp: hasard(5, 11), o: hasard(0, 6.3), forme: Math.random() * 4 | 0, teinte: COULEURS[Math.random() * COULEURS.length | 0] });
    };
    const salve = (n, ...a) => { for (let i = 0; i < n; i++) lancer(...a); };
    // Le « pouf » depuis la carte, puis deux canons en bas de l'écran, puis la pluie.
    const programme = calme ? [] : [[0, () => salve(150, x0, y0, -Math.PI / 2, Math.PI, 250, 1050)], ...[250, 800, 1500, 2300].map((t) => [t, () => { salve(50, 0, h, -1.15, 0.32, 800, 1500); salve(50, l, h, Math.PI + 1.15, 0.32, 800, 1500); }])];
    const FIN_PLUIE = 6500, debut = performance.now(), densite = Math.min(l, 1400) / (calme ? 22 : 7);
    let avant = debut, reste = 0;
    const dessiner = (b) => {
      c.save(); c.translate(b.x, b.y); c.rotate(b.r); c.fillStyle = c.strokeStyle = b.teinte;
      const s = b.t, plat = Math.cos(b.p);
      if (b.forme === 0) { c.beginPath(); c.ellipse(0, 0, s / 2, Math.abs(plat) * s / 2 + 0.6, 0, 0, 6.3); c.fill(); }
      else if (b.forme === 1) { c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); for (let i = -2; i <= 2; i++) c.lineTo(i * s * 0.55, Math.sin(i * 1.6 + b.p) * s * 0.4); c.stroke(); }
      else if (b.forme === 2) { c.scale(1, plat || 0.1); c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? s * 0.32 : s * 0.75; c.lineTo(Math.sin(i * 0.628) * r, -Math.cos(i * 0.628) * r); } c.fill(); }
      else { c.scale(1, plat || 0.1); c.fillRect(-s / 2, -s * 0.32, s, s * 0.64); }
      c.restore();
    };
    (function image(maintenant) {
      const d = Math.min((maintenant - avant) / 1000, 0.05), t = maintenant - debut; avant = maintenant;
      while (programme.length && t >= programme[0][0]) programme.shift()[1]();
      if (t > (calme ? 0 : 900) && t < FIN_PLUIE) { reste += densite * d; while (reste >= 1) { reste--; lancer(hasard(0, l), -15, Math.PI / 2, 0.5, 60, 220); } }
      c.clearRect(0, 0, l, h);
      const frein = Math.exp(-1.5 * d);
      for (let i = bouts.length; i--;) {
        const b = bouts[i]; b.vx *= frein; b.vy = b.vy * frein + 430 * d; b.o += 3 * d;
        b.x += (b.vx + Math.sin(b.o) * 38) * d; b.y += b.vy * d; b.r += b.vr * d; b.p += b.vp * d;
        if (b.y > h + 30) bouts.splice(i, 1); else dessiner(b);
      }
      if (t < FIN_PLUIE || bouts.length) requestAnimationFrame(image); else { removeEventListener('resize', taille); toile.remove(); }
    })(debut);
  }

  document.addEventListener('DOMContentLoaded', () => {
    const fond = document.querySelector('.voeux'), carte = fond?.querySelector('.voeux-carte');
    if (!carte) { racine.classList.remove('voeux-ouvert'); return; }
    const derriere = [...document.body.children].filter((x) => x !== fond);
    for (const x of derriere) x.inert = true; // le site attend derrière
    carte.focus({ preventScroll: true });
    let ouverte = false, minuteur;
    const fermer = () => { clearTimeout(minuteur); racine.classList.remove('voeux-ouvert'); fond.remove(); for (const x of derriere) x.inert = false; };
    const partir = () => { clearTimeout(minuteur); fond.classList.add('part'); minuteur = setTimeout(fermer, 700); };
    carte.addEventListener('click', () => {
      if (ouverte) return partir(); // un second appui passe tout de suite au site
      ouverte = true; try { sessionStorage.setItem(cle, 'oui'); } catch { /* stockage refusé */ }
      const r = carte.getBoundingClientRect(); fete(r.left + r.width / 2, r.top + r.height / 2);
      carte.classList.add('pouf'); carte.querySelector('.voeux-ouvrir').textContent = 'Bonne année 2027 !';
      minuteur = setTimeout(partir, 6000);
    });
  });
})();
