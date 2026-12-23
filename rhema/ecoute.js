/* Vérifie qu'un texte est réellement lu à voix haute.
   On compare ce que la reconnaissance vocale entend aux versets attendus, dans l'ordre,
   en tolérant les erreurs de transcription (homophones, terminaisons muettes, noms propres). */
(function (racine) {
  'use strict';

  // --- Nombres : la reconnaissance vocale écrit souvent « 130 » pour « cent trente ». ---
  const U = ['zero', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize'];
  const D = { 2: 'vingt', 3: 'trente', 4: 'quarante', 5: 'cinquante', 6: 'soixante', 8: 'quatre vingt' };
  function enLettres(n) {
    if (n < 17) return U[n];
    if (n < 20) return 'dix ' + U[n - 10];
    if (n < 100) {
      let d = Math.floor(n / 10), r = n % 10;
      if (d === 7 || d === 9) { d--; r += 10; }
      return D[d] + (r === 0 ? '' : (r === 1 || r === 11) && d !== 8 ? ' et ' + enLettres(r) : ' ' + enLettres(r));
    }
    if (n < 1000) {
      const c = Math.floor(n / 100), r = n % 100;
      return (c > 1 ? U[c] + ' ' : '') + 'cent' + (r ? ' ' + enLettres(r) : '');
    }
    if (n < 1000000) {
      const m = Math.floor(n / 1000), r = n % 1000;
      return (m > 1 ? enLettres(m) + ' ' : '') + 'mille' + (r ? ' ' + enLettres(r) : '');
    }
    return String(n);
  }

  function simplifier(s) {
    return s.toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  // Empreinte sonore approximative d'un mot français.
  const memoCle = new Map();
  function cle(m) {
    let k = memoCle.get(m);
    if (k !== undefined) return k;
    k = m.replace(/ph/g, 'f').replace(/eaux?|aux?/g, 'o').replace(/oeu|eu/g, 'e')
      .replace(/(ai|ei)(ent|s|t|x)?$/, 'e').replace(/ai|ei/g, 'e')
      .replace(/(er|ez|ees?|es|et)$/, 'e').replace(/([^aeiouy])ent$/, '$1')
      .replace(/qu|q|ck/g, 'k').replace(/c([eiy])/g, 's$1').replace(/ch/g, '§').replace(/c/g, 'k')
      .replace(/g([eiy])/g, 'j$1').replace(/gu/g, 'g').replace(/h/g, '').replace(/y/g, 'i').replace(/z/g, 's')
      .replace(/([aeiou])m(?=[bp])/g, '$1n').replace(/en|an/g, 'an').replace(/ain|ein|in/g, 'in')
      .replace(/(.)\1+/g, '$1');
    const court = k.replace(/[sxtdpe]+$/, '');
    if (court.length > 1) k = court;
    if (memoCle.size > 20000) memoCle.clear();
    memoCle.set(m, k);
    return k;
  }

  function distance(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const c = [i]; let mini = i;
      for (let j = 1; j <= b.length; j++) {
        c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (c[j] < mini) mini = c[j];
      }
      if (mini > max) return max + 1;
      p = c;
    }
    return p[b.length];
  }

  function pareil(a, b) {
    if (a === b) return true;
    const l = Math.min(a.length, b.length);
    if (l < 5) return false;
    const max = l >= 8 ? 2 : 1;
    return distance(a, b, max) <= max;
  }

  // Mots entendus -> empreintes comparables.
  function jetons(texte) {
    const t = simplifier(texte.replace(/(\d)[\s\u00a0\u202f.](?=\d{3}\b)/g, '$1').replace(/\d+/g, n => ' ' + enLettres(+n) + ' '));
    return (t.match(/[a-z]+/g) || []).filter(m => m.length > 1 || m === 'a' || m === 'o' || m === 'y').map(cle);
  }

  // Noms propres rares (bible/noms.json) : la machine les transcrit mal, ils comptent donc moins.
  let NOMS = new Set();
  function definirNoms(liste) { NOMS = new Set(liste); }

  // Découpe un verset en morceaux affichables ; chaque morceau porte les jetons qu'il attend.
  function decouper(verset) {
    const morceaux = [], re = /[\p{L}\d]+/gu;
    let m, fin = 0;
    while ((m = re.exec(verset))) {
      if (m.index > fin) morceaux.push({ t: verset.slice(fin, m.index) });
      const brut = simplifier(m[0]), nom = NOMS.has(brut);
      const j = jetons(m[0]);
      const poids = nom ? 0.3 : brut.length <= 2 ? 0.3 : brut.length === 3 ? 0.5 : 1;
      morceaux.push({ t: m[0], j, poids, nom });
      fin = m.index + m[0].length;
    }
    if (fin < verset.length) morceaux.push({ t: verset.slice(fin) });
    return morceaux;
  }

  // Alignement ordonné : quels mots attendus retrouve-t-on, dans l'ordre, dans ce qui a été entendu ?
  function aligner(dit, attendu) {
    const n = dit.length, m = attendu.length, L = m + 1;
    const S = new Float32Array((n + 1) * L), T = new Uint8Array((n + 1) * L);
    const SAUT_ATT = 0.09, SAUT_DIT = 0.03;
    for (let j = 1; j <= m; j++) { S[j] = -SAUT_ATT * j; T[j] = 2; }
    let max = 0, mi = 0, mj = 0;
    for (let i = 1; i <= n; i++) {
      for (let j = 1; j <= m; j++) {
        const o = i * L + j;
        let s = S[o - L] - SAUT_DIT, t = 1;
        if (S[o - 1] - SAUT_ATT > s) { s = S[o - 1] - SAUT_ATT; t = 2; }
        const a = attendu[j - 1];
        if (pareil(dit[i - 1], a.c)) {
          const v = S[o - L - 1] + a.poids;
          if (v > s) { s = v; t = 3; }
        }
        S[o] = s; T[o] = t;
        if (s > max) { max = s; mi = i; mj = j; }
      }
    }
    const trouves = [];
    while (mi > 0 && mj > 0) {
      const t = T[mi * L + mj];
      if (t === 3) { trouves.push([mj - 1, mi]); mi--; mj--; } else if (t === 1) mi--; else mj--;
    }
    // Un mot courant (« de », « il ») se retrouve par hasard dans n'importe quelle phrase :
    // on ne garde que les mots entourés d'autres mots reconnus, comme dans une vraie lecture.
    return trouves.filter(([j, i], x) => {
      const a = attendu[j];
      let proches = 0, noms = 0;
      for (let y = Math.max(0, x - 4); y <= x + 4 && y < trouves.length; y++)
        if (y !== x && Math.abs(trouves[y][0] - j) <= 3 && Math.abs(trouves[y][1] - i) <= 5) proches++;
      for (let k = Math.max(0, j - 3); k <= j + 3 && k < m; k++) if (k !== j && attendu[k].nom) noms++;
      const voisins = Math.min(3, j) + Math.min(3, m - 1 - j);
      return proches >= Math.min(2, Math.max(a.nom ? 0 : 1, Math.ceil((voisins - noms) / 2)));
    }).map(t => t[0]);
  }

  /* Suivi d'un chapitre. entendre() reçoit les transcriptions, partielles (cumulatives) ou finales. */
  class Suivi {
    constructor(versets, depart) {
      this.versets = versets.map(t => {
        const morceaux = decouper(t), att = [];
        morceaux.forEach((mo, k) => mo.j && mo.j.forEach(c => att.push({ c, poids: mo.poids / mo.j.length, nom: mo.nom, k })));
        return { morceaux, att, lu: new Uint8Array(att.length), total: att.reduce((s, a) => s + a.poids, 0),
          noms: att.length ? att.filter(a => a.nom).length / att.length : 0 };
      });
      this.v = Math.min(depart || 0, versets.length);
      this.dits = 0;      // mots prononcés dans les phrases terminées
      this.repere = 0;    // mots prononcés quand le verset courant a commencé
      this.base = null;   // verset où a commencé la phrase en cours
    }
    get fini() { return this.v >= this.versets.length; }

    score(i) {
      const V = this.versets[i];
      return V.total ? V.att.reduce((s, a, k) => s + (V.lu[k] ? a.poids : 0), 0) / V.total : 1;
    }
    // Plus le lecteur a insisté sur un verset, plus on tolère les erreurs de la machine.
    // Les listes de noms propres, que la machine transcrit mal, demandent surtout d'avoir été prononcées.
    seuil(effort, noms) {
      const s = effort < 1.3 ? 0.6 : effort < 2.2 ? 0.45 : effort < 3.5 ? 0.35 : 0.28;
      if (noms >= 0.5 && effort > 1.4) return 0;
      return noms > 0.25 && effort > 0.7 ? Math.max(0.08, s * (1 - 1.3 * noms)) : s;
    }

    // Verset prononcé mais raté par la machine : les deux suivants sont bien reconnus et le nombre
    // de mots dits correspond aux trois. On ne fait pas revenir le lecteur en arrière.
    malEntendu(total) {
      const s = this.versets.slice(this.v, this.v + 3);
      return s.length === 3 && this.score(this.v + 1) >= 0.6 && this.score(this.v + 2) >= 0.6 &&
        total - this.repere >= 0.8 * s.reduce((n, V) => n + V.att.length, 0);
    }

    entendre(texte, final) {
      if (this.fini) return { avance: 0, effort: 0 };
      let dit = jetons(texte);
      const compte = dit.length, avant = this.v;
      if (this.base === null) this.base = this.v;
      let debut = this.base;
      if (dit.length > 260) { dit = dit.slice(-260); debut = Math.max(this.base, this.v - 1); }
      const fen = [];
      for (let i = debut; i < this.versets.length && fen.length < dit.length * 1.6 + 60; i++)
        this.versets[i].att.forEach((a, k) => fen.push({ c: a.c, poids: a.poids, nom: a.nom, i, k }));
      if (dit.length) for (const x of aligner(dit, fen)) this.versets[fen[x].i].lu[fen[x].k] = 1;

      const total = this.dits + compte;
      let effort = 0;
      while (!this.fini) {
        effort = Math.max(0, total - this.repere) / Math.max(4, this.versets[this.v].att.length);
        if (this.score(this.v) < this.seuil(effort, this.versets[this.v].noms) && !this.malEntendu(total)) break;
        this.v++; this.repere = total; effort = 0;
      }
      if (final) { this.dits = total; this.base = null; }
      return { avance: this.v - avant, effort };
    }
  }

  const API = { Suivi, decouper, definirNoms, jetons, enLettres, cle };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else racine.Ecoute = API;
})(typeof self !== 'undefined' ? self : this);
