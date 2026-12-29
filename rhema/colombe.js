/* Rhema bouge : elle respire, cligne des yeux, bat des ailes, et son bec suit sa voix.
   Ses dessins (mascotte/*.webp) sont déformés en direct par la carte graphique, comme une marionnette. Sans carte graphique, sur un téléphone trop lent,
   ou si la personne a demandé moins d'animations, l'image reste simplement immobile. */
'use strict';
const Colombe = (() => {
  // Où sont sa tête, ses ailes, ses yeux ouverts et son bec, sur chaque dessin de 360 points. Les angles sont en degrés, 0 à droite, 90 en bas.
  // tete : centre, rayons, cou. ailes : épaule, longueur, direction, demi-ouverture, fondu, souplesse. yeux : centre, rayons.
  // bec : les deux coins de la bouche, sa hauteur. autour : cœurs, rayons… centre et rayon.
  const POSES = {
    accueil: { tete: [210, 100, 108, 100, 200, 200], ailes: [[118, 240, 151, 180, 45, 45, 1]], yeux: [[187, 93, 28, 32], [282, 122, 24, 28]], bec: [192, 134, 259, 158, 42], autour: [[45, 60, 62]], geste: 'salut' },
    celebre: { tete: [195, 175, 75, 62, 185, 238], ailes: [[132, 262, 151, 180, 48, 24, 1], [232, 255, 151, 0, 47, 24, 1]], yeux: [], bec: [172, 187, 221, 170, 39], autour: [[72, 137, 18], [80, 170, 14], [283, 142, 20], [40, 308, 18], [332, 288, 18]], geste: 'fete' },
    clin: { tete: [160, 140, 108, 92, 150, 225], ailes: [[90, 275, 108, 180, 42, 35, 1]], yeux: [[123, 150, 26, 28]], bec: [150, 177, 213, 148, 47], autour: [[334, 192, 30], [310, 95, 45]], geste: 'hop' },
    invite: { tete: [175, 90, 100, 92, 170, 188], ailes: [[150, 235, 200, 178, 54, 22, .55]], yeux: [[155, 93, 27, 30], [233, 70, 14, 28]], bec: [180, 127, 250, 110, 50], autour: [], geste: 'salut' },
    joie: { tete: [180, 130, 107, 90, 165, 218], ailes: [[110, 275, 136, 180, 42, 32, 1]], yeux: [], bec: [162, 156, 224, 133, 44], autour: [[47, 88, 28], [20, 140, 23], [318, 85, 28], [334, 152, 28]], geste: 'fete' },
    lecture: { tete: [185, 125, 97, 80, 185, 206], ailes: [[80, 250, 97, 182, 52, 38, 1]], yeux: [[172, 133, 32, 33], [248, 146, 18, 28]], bec: [177, 171, 237, 188, 27], autour: [[55, 125, 38]], geste: 'hop' },
    priere: { tete: [172, 145, 95, 90, 175, 218], ailes: [[85, 275, 106, 180, 45, 40, .7]], yeux: [], bec: [160, 162, 216, 178, 31], autour: [], geste: '', calme: .5 },
    question: { tete: [180, 130, 110, 95, 175, 222], ailes: [[95, 270, 133, 180, 48, 30, 1]], yeux: [[158, 130, 28, 32], [243, 107, 18, 28]], bec: [187, 166, 256, 146, 35], autour: [[325, 90, 58]], geste: 'penche' },
    rappel: { tete: [125, 115, 97, 90, 130, 202], ailes: [[75, 260, 102, 180, 46, 28, 1], [205, 215, 146, -5, 41, 8, .5]], yeux: [[103, 112, 27, 30], [183, 85, 16, 28]], bec: [128, 143, 197, 125, 46], autour: [], geste: 'salut' },
    repos: { tete: [215, 185, 100, 88, 215, 270], ailes: [], yeux: [], bec: null, autour: [[295, 62, 52]], geste: '', calme: .4 },
    tendre: { tete: [183, 95, 104, 90, 175, 188], ailes: [[100, 265, 111, 183, 55, 24, .6]], yeux: [], bec: [170, 133, 240, 115, 32], autour: [[42, 100, 26], [62, 145, 13], [281, 18, 22], [312, 62, 23], [308, 107, 14]], geste: 'penche', calme: .8 },
  };
  const COTE = 360, BORD = 46, TOUT = COTE + 2 * BORD; // un bord autour du dessin, pour que les ailes ne soient pas coupées
  const SOMMET = 'attribute vec2 a;varying vec2 p;void main(){p=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
  const FOND = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 p;uniform sampler2D dessin;uniform sampler2D becs;uniform vec4 coin;
uniform vec4 corps;uniform vec4 tete;uniform vec4 cou;uniform vec4 aile[4];uniform vec4 oeil[2];uniform float ferme;uniform vec4 bec;uniform vec2 bouche;uniform vec4 autour[5];
vec2 tourne(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(c*v.x-s*v.y,s*v.x+c*v.y);}
const vec3 PEAU=vec3(.955,.91,.96);
vec4 dansCase(vec2 k,float rang){if(k.x<.5||k.y<.5||k.x>95.5||k.y>79.5)return vec4(0.);return texture2D(becs,vec2((coin.z*96.+k.x)/coin.w,(rang*80.+k.y)/160.));}
void main(){
  vec2 q=p*${TOUT}.-${BORD}.;
  q.y-=corps.x;q=vec2(180.,350.)+tourne(q-vec2(180.,350.),-corps.z);q.y=350.+(q.y-350.)/corps.y;q.x=180.+(q.x-180.)*corps.y;
  for(int i=0;i<5;i++){float w=1.-smoothstep(.95,1.35,length(q-autour[i].xy)/max(autour[i].z,1.));q.y-=w*autour[i].w;}
  float devant=smoothstep(.94,1.1,length((q-tete.xy)/tete.zw)); // les ailes passent derrière la tête
  for(int i=0;i<2;i++){vec4 a=aile[2*i],b=aile[2*i+1];if(a.z>0.){vec2 d=q-a.xy;float r=length(d),t=atan(d.y,d.x)-b.x;t=abs(mod(t+3.14159265,6.2831853)-3.14159265);
    q=a.xy+tourne(d,-a.w*devant*smoothstep(.12,.75,r/a.z)*(1.-smoothstep(1.07,1.25,r/a.z))*(1.-smoothstep(b.y,b.y+b.z,t)));}}
  float w=1.-smoothstep(.95,1.2,length((q-tete.xy)/tete.zw));q=cou.xy+tourne(q-cou.xy,-cou.z*w);q.y-=cou.w*w;
  vec2 s=q/${COTE}.;vec4 c=s.x<0.||s.y<0.||s.x>1.||s.y>1.?vec4(0.):texture2D(dessin,s);
  // Le bec se ferme : les plumes cachées dessous (becs.webp), puis le bas du bec, resserré vers la ligne de la bouche.
  if(bouche.x>0.&&bouche.y<.995){vec2 k=q-coin.xy;vec4 plumes=dansCase(k,0.);c=plumes+c*(1.-plumes.a);
    vec2 u=normalize(bec.zw-bec.xy),n=vec2(-u.y,u.x),d=q-bec.xy;float v=dot(d,n);if(v>0.){vec4 b=dansCase(bec.xy+u*dot(d,u)+n*(v/bouche.y)-coin.xy,1.);c=b+c*(1.-b.a);}}
  // Les paupières descendent, avec leurs cils.
  if(ferme>.02)for(int i=0;i<2;i++){vec4 o=oeil[i];if(o.z>0.){vec2 e=(q-o.xy)/(o.zw*1.13);float r=length(e),bord=mix(-.35,.12,ferme)+mix(-.95,.38,ferme)*(1.-e.x*e.x);
    float dans=1.-smoothstep(.95,1.06,r),couvre=max(1.-smoothstep(bord-.03,bord+.03,e.y),smoothstep(.75,.95,ferme));
    c.rgb=mix(c.rgb,PEAU*c.a,dans*couvre);
    float trait=(1.-smoothstep(.05,.1,abs(e.y-bord)/(.35+.9*sqrt(max(0.,1.-e.x*e.x)))))*(1.-smoothstep(.98,1.08,abs(e.x)))*smoothstep(.15,.4,ferme);
    c.rgb=mix(c.rgb,vec3(.09,.05,.07)*c.a,trait);}}
  gl_FragColor=c;
}`;
  const calmeVoulu = typeof matchMedia !== 'undefined' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const AVEC_BEC = Object.keys(POSES).filter(n => POSES[n].bec); // l'ordre des cases de becs.webp : voir donnees/becs.py
  let becs = null, gl = null, toile = null, lieux = {}, panne = false, images = {}, vivantes = [], boucle = 0, avant = 0, lentes = 0, parle = ''; const fetes = new Set(); // qui parle : 'guide' (elle), 'bible' (sa lecture), ou personne

  function ouvrir() {
    if (gl || panne) return !!gl;
    try {
      toile = document.createElement('canvas'); toile.width = toile.height = 1; gl = toile.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
      if (!gl) throw new Error('sans carte graphique');
      const pr = gl.createProgram();
      for (const [t, src] of [[gl.VERTEX_SHADER, SOMMET], [gl.FRAGMENT_SHADER, FOND]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(pr, s); }
      gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr)); gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      lieux = {}; for (const n of ['corps', 'tete', 'cou', 'aile', 'oeil', 'ferme', 'bec', 'bouche', 'autour', 'coin', 'becs']) lieux[n] = gl.getUniformLocation(pr, n); gl.uniform1i(lieux.becs, 1);
      toile.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; images = {}; vivantes.forEach(v => v.immobile()); }, { once: true });
      if (!becs) { becs = new Image(); becs.onload = lancer; becs.src = 'mascotte/becs.webp'; }
    } catch (e) { console.log('Rhema reste immobile :', e.message); panne = true; gl = null; }
    return !!gl;
  }
  function texture(img) {
    const k = img.src; if (images[k]) return images[k];
    const t = images[k] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    return t;
  }

  const sin = Math.sin, rad = d => d * Math.PI / 180, borne = (x, a, b) => Math.max(a, Math.min(b, x)), cloche = x => x <= 0 || x >= 1 ? 0 : sin(Math.PI * x);
  /* ---------- Son bec suit le son ---------- */
  const PAS = 40; // une mesure du volume toutes les 40 ms
  /** Le volume d'un son, de 0 à 1, mesure par mesure. Le même calcul que dans Colombe.java. */
  function niveaux(x, hz) {
    const w = Math.round(hz * PAS / 1000), l = [];
    for (let i = 0; i < x.length; i += w) { let s = 0; const n = Math.min(w, x.length - i); for (let j = i; j < i + n; j++) s += x[j] * x[j]; l.push(Math.sqrt(s / n)); }
    const fort = Math.max(.03, [...l].sort((a, b) => a - b)[Math.floor(l.length * .9)] || 0);
    return l.map(v => Math.pow(borne((v / fort - .1) / .9, 0, 1), .6));
  }
  /** Un mot dont on ne connaît que l'instant : le bec s'ouvre une fois par syllabe. */
  function syllabes(mot, vitesse = 1) {
    const n = (mot.toLowerCase().replace(/(e|es|ent)$/, '').match(/[aeiouyàâäéèêëîïôöùûüœæ]+/g) || ['a']).length, l = [], d = 165 / vitesse / PAS;
    for (let i = 0; i < n * d; i++) l.push(.25 + .7 * sin(Math.PI * ((i + .5) / d % 1)));
    return l;
  }
  let son = null; // ce qu'on entend : { l : les volumes, ou : () => l'endroit du son qu'on entend, en ms } ; null : on sait seulement qu'elle parle
  /** Le volume entendu maintenant, ou -1 si on ne le connaît pas. */
  function entendu(s = son) { if (!s) return -1; const p = s.ou() + 25; return p < 0 && s.avant ? entendu(s.avant) : s.l[Math.floor(p / PAS)] || 0; }
  /** Des nouvelles d'Android. « bouche » : l'endroit du son qu'on entend (ms), sa vitesse, puis au début d'une phrase ses volumes, de 0 à z. « mot » : la voix du téléphone dit ce mot. */
  function recu(e, t) {
    const de = performance.now();
    if (e === 'mot') { const l = syllabes(t); son = { l, ou: () => performance.now() - de }; return; }
    const [ou, vitesse, l] = t.split(' '), neuf = l ? [...l].map(c => parseInt(c, 36) / 35) : son && son.l; if (!neuf) return;
    // La fin de la phrase d'avant s'entend encore pendant que celle-ci attend son tour.
    son = { l: neuf, ou: () => +ou + (performance.now() - de) * vitesse, avant: l ? son && { ...son, avant: null } : son.avant };
  }

  /** Tous ses mouvements à l'instant t (en secondes). voix : 0 quand elle se tait, 1 quand elle parle. geste : ce qu'elle fait en ce moment, g secondes après son début. bec : l'ouverture et l'élan venus du vrai son ; sans eux, elle fait semblant. */
  function mouvements(m, t, voix, geste, g, hasard = 0, bec = null) {
    const calme = m.calme || 1, s = (f, d = 0) => sin(t * f + d + hasard);
    let saut = 0, taille = 1 + .012 * s(1.9), penche = .012 * calme * s(.8), tete = .035 * calme * s(.9, 1), hoche = 1.2 * s(1.9, .6), a1 = .05 * calme * s(1.9, .4), a2 = -.05 * calme * s(1.9, .4), autour = 5;
    // Elle parle : la tête suit les mots, et les ailes accompagnent une phrase sur deux.
    const syllabe = .5 + .5 * sin(t * 21 + 1.7 * sin(t * 5.3)), souffle = sin(t * 1.55) > -.86 ? 1 : 0, bouche = bec ? bec[0] : souffle * syllabe * (.7 + .3 * sin(t * 3.1)), elan = voix * (bec ? bec[1] : 1);
    tete += elan * calme * (.045 * s(2.7) + .03 * s(4.3)); hoche += bec ? voix * (3.4 * bec[0] - 1.2) * calme : elan * 2.2 * sin(t * 5.3);
    const mime = elan * calme * Math.max(0, s(1.25)) * (.55 + .45 * sin(t * 6.5)); a1 += .24 * mime; a2 -= .24 * mime;
    if (geste === 'salut') { const e = cloche(g / 2.2); a1 += e * (.12 + .26 * sin(g * 13)); a2 -= e * (.1 + .26 * sin(g * 13)); tete -= .08 * e; saut -= 5 * e; }
    if (geste === 'fete') { const e = cloche(g / 2.8); a1 += e * .27 * sin(g * 17); a2 -= e * .27 * sin(g * 17); saut -= 24 * e * Math.abs(sin(g * 5.4)); taille += .035 * e * sin(g * 10.8); tete += .07 * e * sin(g * 5.4); autour += 9 * e; }
    if (geste === 'hop') { const e = cloche(g / 1.1); saut -= 20 * Math.abs(sin(g * 5.7)) * e; taille += .04 * e * sin(g * 11.4); a1 += .3 * e * sin(g * 18); a2 -= .3 * e * sin(g * 18); }
    if (geste === 'penche') { const e = cloche(g / 2.4); tete += .13 * e; a1 += .1 * e; }
    const cl = (t + hasard) % 4.3, clin = Math.max(cloche(cl / .17), (t + hasard) % 13 < 5 ? cloche((cl - .32) / .17) : 0);
    // Ses dessins ont déjà le bec ouvert : fermé, il se resserre presque jusqu'à la ligne de la bouche.
    return { saut, taille, penche, tete, hoche, ailes: [a1, a2], ferme: clin, bouche: 1 - voix * (.8 - .85 * bouche), autour: i => autour * sin(t * 1.7 + i * 1.9 + hasard) };
  }
  function peindre(img, cote, m, v) {
    if (toile.width < cote) toile.width = toile.height = cote;
    gl.viewport(0, toile.height - cote, cote, cote); gl.activeTexture(gl.TEXTURE1); if (becs.naturalWidth) gl.bindTexture(gl.TEXTURE_2D, texture(becs)); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texture(img));
    gl.uniform4f(lieux.corps, v.saut, v.taille, v.penche, 0); gl.uniform4f(lieux.tete, ...m.tete.slice(0, 4)); gl.uniform4f(lieux.cou, m.tete[4], m.tete[5], v.tete, v.hoche);
    const ailes = new Float32Array(16); m.ailes.forEach((a, i) => ailes.set([a[0], a[1], a[2], v.ailes[i] * a[6], rad(a[3]), rad(a[4]), rad(a[5]), 0], 8 * i)); gl.uniform4fv(lieux.aile, ailes);
    const yeux = new Float32Array(8); m.yeux.forEach((o, i) => yeux.set(o, 4 * i)); gl.uniform4fv(lieux.oeil, yeux); gl.uniform1f(lieux.ferme, v.ferme);
    const b = m.bec || [0, 0, 1, 0, 0]; gl.uniform4f(lieux.bec, b[0], b[1], b[2], b[3]); gl.uniform2f(lieux.bouche, b[4], becs.naturalWidth ? Math.min(1, v.bouche) : 1);
    gl.uniform4f(lieux.coin, Math.min(b[0], b[2]) - 12, Math.min(b[1], b[3]) - 16, AVEC_BEC.findIndex(n => POSES[n] === m), 96 * AVEC_BEC.length);
    const autour = new Float32Array(20); m.autour.forEach((o, i) => autour.set([o[0], o[1], o[2], v.autour(i) * Math.min(1, o[2] / 30)], 4 * i)); gl.uniform4fv(lieux.autour, autour);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Une Rhema à l'écran : l'image reste dessous, pour les lecteurs d'écran et si l'animation s'arrête. */
  class Vivante {
    constructor(boite) {
      this.boite = boite; this.img = boite.querySelector('img'); this.c = document.createElement('canvas'); this.c.setAttribute('aria-hidden', 'true'); this.hasard = Math.random() * 4; this.voix = this.bec = this.elan = 0; this.barre = !!boite.closest('#lecteur'); this.reveil = performance.now(); this.pose = '';
      boite.append(this.c); boite.addEventListener('click', e => this.toucher(e));
    }
    immobile() { this.boite.classList.remove('vit'); }
    jouer(geste) { this.geste = geste; this.debut = performance.now(); this.reveil = this.debut; }
    /** On la touche : elle sautille, et redit sa phrase si elle se tait. */
    toucher(e) {
      this.jouer('hop'); lancer(); const b = this.boite.closest('.rhema') && this.boite.closest('.rhema').querySelector('[data-r=dire], [data-r=redire], [data-r=ecouter]');
      if (b && !guide.fin && guide.libre() && !(typeof parole !== 'undefined' && parole.suite)) { e.preventDefault(); b.click(); }
    }
    dessiner(t) {
      const img = this.img, nom = (img.src.match(/(\w+)\.webp/) || [])[1], m = POSES[nom]; if (!m || !img.complete || !img.naturalWidth) return;
      if (nom !== this.pose) { this.pose = nom; if (m.geste && !this.barre) this.jouer(m.geste); this.reveil = t; if (nom === 'celebre') feter(this.boite); }
      const g = this.geste ? (t - this.debut) / 1000 : 0; if (g > 3) this.geste = '';
      this.voix += ((this.barre ? parle === 'bible' : parle === 'guide' && this.principale()) - this.voix) * .25; if (this.voix < .02) this.voix = 0; else this.reveil = t;
      const l = img.clientWidth, cote = borne(Math.round(l * TOUT / COTE * Math.min(devicePixelRatio || 1, 2)), 60, 480); if (!l) return;
      if (this.c.width !== cote) this.c.width = this.c.height = cote;
      peindre(img, cote, m, mouvements(m, t / 1000, this.voix, this.geste, g, this.hasard, this.suivre()));
      const x = this.c.getContext('2d'); x.clearRect(0, 0, cote, cote); x.drawImage(toile, 0, 0, cote, cote, 0, 0, cote, cote); this.boite.classList.add('vit');
    }
    /** Le bec s'ouvre vite et se referme un peu moins vite ; la tête et les ailes suivent l'élan de la phrase, et se posent dans ses silences. */
    suivre() {
      const n = entendu(); if (n < 0) { this.bec = this.elan = 0; return null; }
      this.bec += (n - this.bec) * (n > this.bec ? .8 : .55); this.elan += (Math.min(1, n * 1.7) - this.elan) * (n > this.elan ? .22 : .1); return [this.bec, this.elan];
    }
    /** Plusieurs Rhema sur la même page : seule celle dont on entend les mots remue le bec. */
    principale() { const b = this.boite.closest('.rhema'); return vivantes.length < 2 || !!(b && [...b.querySelectorAll('[data-dit]')].some(x => x.textContent === 'Arrêter')) || !vivantes.some(v => v !== this && v.boite.closest('.rhema') && [...v.boite.closest('.rhema').querySelectorAll('[data-dit]')].some(x => x.textContent === 'Arrêter')); }
    visible() { const r = this.boite.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight; }
  }
  /** Des plumes et des cœurs s'envolent, une seule fois pour une même nouvelle. */
  function feter(boite) {
    const carte = boite.closest('.rhema'); if (!carte) return; const nouvelle = carte.querySelector('.bulle').textContent; if (fetes.has(nouvelle)) return; fetes.add(nouvelle);
    const e = document.createElement('div'); e.className = 'envol'; e.setAttribute('aria-hidden', 'true');
    e.innerHTML = Array.from({ length: 16 }, (_, i) => `<i style="left:${(i * 37 + 5) % 97}%;animation-delay:${(i % 8) * .16}s;--x:${((i * 53) % 60) - 30}px;--r:${((i * 71) % 240) - 120}deg">${i % 3 ? '♥' : '<svg viewBox="0 0 24 24"><path d="M20 3C11 4 5 9 5 17l-2 4 4-3c8 0 12-6 13-15zM7 18c3-5 6-8 10-11"/></svg>'}</i>`).join('');
    carte.append(e); setTimeout(() => e.remove(), 4500);
  }

  function lancer() { if (!boucle && vivantes.length && !document.hidden && !calmeVoulu.matches && ouvrir()) { avant = 0; boucle = requestAnimationFrame(tour); } }
  function arreter() { cancelAnimationFrame(boucle); boucle = 0; }
  function tour(t) {
    boucle = 0; if (!gl) return;
    vivantes = vivantes.filter(v => v.boite.isConnected); if (!vivantes.length) return;
    // Le micro écoute : toute la puissance du téléphone va à la dictée.
    if (typeof voix !== 'undefined' && voix.active) return void setTimeout(lancer, 1000);
    if (t - avant >= (vivantes.every(v => v.barre) ? 50 : 38)) { // 25 images par seconde, ou 19 dans la barre d'écoute : assez pour elle, et léger pour la batterie
      if (avant && t - avant > 200) { if ((lentes += (t - avant) / 200) > 12) { panne = true; gl = null; vivantes.forEach(v => v.immobile()); return; } } else if (lentes) lentes -= .5;
      avant = t; for (const v of vivantes) if (v.visible()) v.dessiner(t);
    }
    if (vivantes.some(v => t - v.reveil < 60000)) boucle = requestAnimationFrame(tour); // après une minute sans rien, elle se pose
  }
  /** Les Rhema qui viennent d'apparaître dans la page. */
  function chercher() { vivantes = vivantes.filter(v => v.boite.isConnected); document.querySelectorAll('.colombe').forEach(b => { if (!vivantes.some(v => v.boite === b)) vivantes.push(new Vivante(b)); }); lancer(); }

  return {
    POSES, mouvements, niveaux, syllabes, recu, entendu: () => entendu(),
    /** Le son qu'on entend, sur le site : ses volumes, et sa position en ms. Sans rien : on ne sait pas. */
    son(l, ou) { son = l ? { l, ou } : null; },
    /** Un mot dit par la voix du navigateur. */
    mot(t, vitesse) { const de = performance.now(); son = { l: syllabes(t, vitesse), ou: () => performance.now() - de }; },
    /** Un seul dessin, pour les vérifications. */
    dessin(img, cote, m, v) { ouvrir(); peindre(img, cote, m, v); const c = document.createElement('canvas'); c.width = c.height = cote; c.getContext('2d').drawImage(toile, 0, 0, cote, cote, 0, 0, cote, cote); return c; },
    image: (pose, cote = 116, alt = 'Rhema, la colombe') => `<span class="colombe"><img src="mascotte/${pose}.webp" width="${cote}" height="${cote}" alt="${alt}"></span>`,
    /** Sa voix commence ('guide' ou 'bible') ou s'arrête (''). */
    voix(qui) { if (qui !== parle) son = null; parle = qui; vivantes.forEach(v => { v.reveil = performance.now(); }); lancer(); },
    demarrer(ou) { new MutationObserver(chercher).observe(ou, { childList: true, subtree: true }); document.addEventListener('visibilitychange', () => document.hidden ? arreter() : lancer()); document.addEventListener('pointerdown', () => { vivantes.forEach(v => { v.reveil = performance.now(); }); lancer(); }, { passive: true }); chercher(); },
    etat: () => ({ marche: !!boucle, panne, parle, nombre: vivantes.length }),
  };
})();
if (typeof module !== 'undefined') module.exports = Colombe;
