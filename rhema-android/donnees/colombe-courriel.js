/* Rhema animée pour les e-mails : rhema-courrier/*.gif, un par message (DESSINS, dans messages.js).
   Les mêmes dessins et la même marionnette que dans l'application (rhema/colombe.js), avec des mouvements qui bouclent sans à-coup.
   Outlook sur ordinateur ne montre que la première image : elle doit donc être belle.
   node rhema-android/donnees/colombe-courriel.js   (il faut Playwright et ffmpeg) */
const { chromium } = require('playwright'), { execFileSync } = require('child_process'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const R = path.join(__dirname, '../../rhema'), VERS = path.join(__dirname, '../../rhema-courrier'), FOND = '#14110c', IMAGES = 42, CADENCE = 12.5, COTE = 280;
const POSES = [...new Set(Object.values(require(VERS + '/messages.js').DESSINS))], HAUT = { celebre: 62, priere: 30, lecture: 30 }; // HAUT : où commence le cadre, pour la centrer
(async () => {
  const s = http.createServer((q, r) => { if (q.url === '/') { r.setHeader('content-type', 'text/html'); return r.end('<script src="colombe.js"></script>'); } fs.readFile(path.join(R, path.normalize(q.url)), (e, d) => { r.writeHead(e ? 404 : 200); r.end(d); }); }).listen(0);
  const b = await chromium.launch(), p = await b.newPage(); await p.goto(`http://localhost:${s.address().port}/`);
  for (const pose of POSES) {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'rhema-'));
    const vues = await p.evaluate(async ({ pose, FOND, IMAGES, COTE, haut }) => {
      const img = new Image(); img.src = `mascotte/${pose}.webp`; await img.decode();
      const m = Colombe.POSES[pose], cloche = x => x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x), r = [];
      const v = u => { // u : de 0 à 1, un tour complet. Tout revient à son point de départ.
        const s = (n, d = 0) => Math.sin(2 * Math.PI * n * u + d), calme = m.calme || 1, bat = (de, a, n) => { const k = (u - de) / (a - de); return cloche(k) * Math.sin(2 * Math.PI * n * k); }, e = cloche((u - .1) / .65);
        const x = { saut: 0, taille: 1 + .012 * s(2), penche: .013 * calme * s(1), tete: .05 * calme * s(1), hoche: 1.3 * s(2, .6), ailes: [.04 * calme * s(2), -.04 * calme * s(2)], ferme: 0, bouche: 1, autour: i => 3.5 * s(1, i * 1.9) };
        const ailes = a => { x.ailes[0] += a; x.ailes[1] -= a; };
        if (m.geste === 'salut') { ailes(.32 * bat(.1, .75, 5)); x.tete -= .07 * e; }
        if (m.geste === 'fete') { ailes(.15 * bat(.1, .75, 6)); x.saut = -15 * e * Math.abs(Math.sin((u - .1) / .65 * Math.PI * 3)); }
        if (m.geste === 'hop') { ailes(.24 * bat(.1, .6, 4)); x.saut = -11 * cloche((u - .1) / .5) * Math.abs(Math.sin((u - .1) / .5 * Math.PI * 2)); }
        if (m.geste === 'penche') { ailes(.28 * bat(.25, .8, 4)); x.tete -= .07 * cloche((u - .25) / .55); }
        if (m.yeux.length) x.ferme = [.4, .86].some(d => u >= d && u < d + .045) ? 1 : 0; // deux images, tout à fait fermés : à moitié, elle aurait l'air fâchée
        return x;
      };
      Colombe.dessin(img, 452, m, v(0)); await new Promise(f => setTimeout(f, 800)); // le temps que becs.webp arrive
      for (let i = 0; i < IMAGES; i++) {
        const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = COTE; x.fillStyle = FOND; x.fillRect(0, 0, COTE, COTE);
        x.imageSmoothingQuality = 'high'; x.drawImage(Colombe.dessin(img, 452, m, v(i / IMAGES)), 16, haut, 420, 420, 0, 0, COTE, COTE); r.push(c.toDataURL('image/png').split(',')[1]);
      }
      return r;
    }, { pose, FOND, IMAGES, COTE, haut: HAUT[pose] || 22 });
    vues.forEach((x, i) => fs.writeFileSync(path.join(d, `${String(i).padStart(3, '0')}.png`), Buffer.from(x, 'base64')));
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(CADENCE), '-i', path.join(d, '%03d.png'), '-filter_complex', 'split[a][b];[a]palettegen=max_colors=96:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', '-loop', '0', path.join(VERS, pose + '.gif')]);
    fs.rmSync(d, { recursive: true }); console.log(pose, Math.round(fs.statSync(path.join(VERS, pose + '.gif')).size / 1024), 'Ko');
  }
  await b.close(); s.close();
})();
