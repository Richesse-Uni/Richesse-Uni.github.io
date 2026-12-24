/* Vérifie qu'un texte est lu à voix haute, mot par mot.
   Ce que la dictée a entendu est aligné sur le texte attendu. Un mot sauté ou remplacé reste à relire, avec sa phrase ;
   sont pardonnés les petits mots mal entendus dans une phrase lue (« y », « à », « de ») et les erreurs
   de la machine (homophones, terminaisons muettes, noms propres). */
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
  // Petits mots qui s'entendent pareil : la machine choisit l'un ou l'autre.
  const HOMO = {};
  ['et est es ai ait aient', 'ses ces sais sait', 'se ce', 'sa ca', 'ou', 'son sont', 'on ont', 'mes mais met mets', 'cet cette sept', 'en an', 'au aux eau eaux o oh', 'peu peux peut', 'eux oeufs', 'fait fais faits', 'dans dent', 'sans cent sang', 'leur leurs', 'tout tous', 'pere paire', 'voix voie vois voit', 'foi fois foie', 'fut fus', 'du dus', 'quand quant', 'a as']
    .forEach(g => g.split(' ').forEach(m => { HOMO[m] = '=' + g.split(' ')[0]; }));
  function cle(m) {
    let k = memoCle.get(m);
    if (k !== undefined) return k;
    k = HOMO[m] || m.replace(/ph/g, 'f').replace(/eaux?|aux?/g, 'o').replace(/oeu|eu/g, 'e')
      .replace(/(ai|ei)(ent|s|t|x)?$/, 'e').replace(/ai|ei/g, 'e')
      .replace(/(er|ez|ees?|es|et)$/, 'e').replace(/([^aeiouy])ent$/, '$1')
      .replace(/qu|q|ck/g, 'k').replace(/c([eiy])/g, 's$1').replace(/ch/g, '§').replace(/c/g, 'k')
      .replace(/g([eiy])/g, 'j$1').replace(/gu/g, 'g').replace(/h/g, '').replace(/y/g, 'i').replace(/z/g, 's')
      .replace(/([aeiou])m(?=[bp])/g, '$1n').replace(/en|an/g, 'an').replace(/ain|ein|in/g, 'in')
      .replace(/(.)\1+/g, '$1');
    const court = k.replace(/[sxtdpe]+$/, '');
    if (court.length > 1 && k[0] !== '=') k = court;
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

  // Presque pareil, à une place où l'on sait déjà quel mot est attendu.
  function proche(a, b) {
    const l = Math.max(a.length, b.length), max = Math.max(1, Math.floor(l * 0.4));
    return a === b || distance(a, b, max) <= max && (l > 2 || a[0] === b[0]);
  }

  // Mots entendus -> { m : le mot, c : son empreinte }.
  function mots(texte) {
    const t = simplifier(texte.replace(/(\d)[\s\u00a0\u202f.](?=\d{3}\b)/g, '$1').replace(/\d+/g, n => ' ' + enLettres(+n) + ' '));
    return (t.match(/[a-z]+/g) || []).filter(m => m.length > 1 || m === 'a' || m === 'o' || m === 'y').map(m => ({ m, c: cle(m) }));
  }
  const jetons = texte => mots(texte).map(x => x.c);

  // Petits mots de liaison : la voix les avale et la machine les perd. « pas », « roi » ou « foi » n'en sont pas.
  const PETITS = new Set('les des une que qui sur par mes tes ses ces mon ton son nos vos aux ils lui eux est ont car'.split(' '));
  const petit = m => m.length <= 2 || PETITS.has(m);
  const PETITS_SUITE = 3; // au-delà, c'est un bout de phrase qui manque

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
      const j = mots(m[0]);
      const poids = nom ? 0.3 : brut.length <= 2 ? 0.3 : brut.length === 3 ? 0.5 : 1;
      morceaux.push({ t: m[0], j, poids, nom });
      fin = m.index + m[0].length;
    }
    if (fin < verset.length) morceaux.push({ t: verset.slice(fin) });
    return morceaux;
  }

  // Alignement ordonné de ce qui a été dit sur une fenêtre du texte. `pres` : l'endroit où l'on attend le lecteur.
  function aligner(dit, att, pres) {
    const n = dit.length, m = att.length, L = m + 1;
    const S = new Float32Array((n + 1) * L), T = new Uint8Array((n + 1) * L);
    const SAUT_ATT = 0.09, SAUT_DIT = 0.03;
    const dit2 = dit.map((d, i) => i ? dit[i - 1].m + d.m : ''), att2 = att.map((a, j) => j ? att[j - 1].m + a.m : '');
    const colle = (deux, un) => un.m.length > 3 && Math.abs(deux.length - un.m.length) <= 1 && cle(deux) === un.c;
    for (let j = 1; j <= m; j++) S[j] = -Math.min(1, 0.02 * Math.abs(j - pres));
    let max = 0, mi = 0, mj = 0;
    for (let i = 1; i <= n; i++) {
      for (let j = 1; j <= m; j++) {
        const o = i * L + j, a = att[j - 1];
        let s = S[o - L] - SAUT_DIT, t = 1, v;
        if (S[o - 1] - SAUT_ATT > s) { s = S[o - 1] - SAUT_ATT; t = 2; }
        if (pareil(dit[i - 1].c, a.c) && (v = S[o - L - 1] + a.poids) > s) { s = v; t = 3; }
        // « quelque fois » pour « quelquefois », et l'inverse.
        if (i > 1 && colle(dit2[i - 1], a) && (v = S[o - 2 * L - 1] + a.poids) > s) { s = v; t = 4; }
        if (j > 1 && colle(att2[j - 1], dit[i - 1]) && (v = S[o - L - 2] + a.poids + att[j - 2].poids) > s) { s = v; t = 5; }
        S[o] = s; T[o] = t;
        if (s > max) { max = s; mi = i; mj = j; }
      }
    }
    const trouves = []; // [mot attendu, mot dit], du dernier au premier
    while (mi > 0 && mj > 0) {
      const t = T[mi * L + mj];
      if (t === 1) mi--;
      else if (t === 2) mj--;
      else {
        trouves.push([mj - 1, mi - 1]);
        if (t === 5) trouves.push([mj - 2, mi - 1]);
        mi -= t === 4 ? 2 : 1; mj -= t === 5 ? 2 : 1;
      }
    }
    // Un mot courant (« de », « il ») se retrouve par hasard dans n'importe quelle phrase :
    // on ne garde que les mots entourés d'autres mots reconnus, comme dans une vraie lecture.
    const gardes = trouves.filter(([j, i], x) => {
      let proches = 0, noms = 0;
      for (let y = Math.max(0, x - 4); y <= x + 4 && y < trouves.length; y++)
        if (y !== x && Math.abs(trouves[y][0] - j) <= 3 && Math.abs(trouves[y][1] - i) <= 5) proches++;
      for (let k = Math.max(0, j - 3); k <= j + 3 && k < m; k++) if (k !== j && att[k].nom) noms++;
      const voisins = Math.min(3, j) + Math.min(3, m - 1 - j);
      return proches >= Math.min(2, Math.max(att[j].nom ? 0 : 1, Math.ceil((voisins - noms) / 2)));
    }).reverse();
    return { score: gardes.length ? max : 0, trouves: gardes };
  }

  /* Suivi d'un chapitre : il n'est lu que lorsque chaque mot l'a été.
     entendre() reçoit les transcriptions, partielles (cumulatives) ou finales. */
  class Suivi {
    constructor(versets, dejaLus) {
      this.mots = [];
      this.versets = versets.map((t, i) => {
        const morceaux = decouper(t), att = [], debut = this.mots.length;
        morceaux.forEach((mo, k) => mo.j && mo.j.forEach(x => att.push({ ...x, poids: mo.poids / mo.j.length, nom: mo.nom, petit: petit(x.m), k, i, essais: 0, sauts: 0 })));
        this.mots.push(...att);
        return { morceaux, att, debut, lu: new Uint8Array(att.length) };
      });
      (dejaLus || []).forEach((x, i) => { // « 1 » : verset entier ; sinon un caractère par mot
        const V = this.versets[i]; if (V && x) V.lu.forEach((_, k) => { V.lu[k] = x === '1' || x[k] === '1' ? 1 : 0; });
      });
      this.place = 0;     // mot attendu ensuite
      this.reste = [];    // mots dits en fin de phrase, pas encore placés
      this.vers(this.v);
      const loin = this.versets.reduce((m, V, i) => V.lu.some(x => x) ? i : m, -1); // reprise après une pause
      if (loin >= 0) this.vers(this.complet(loin) ? loin + 1 : loin);
    }
    complet(i) { return this.versets[i].lu.every(x => x); }
    /** Premier verset où il manque un mot. */
    get v() { const i = this.versets.findIndex((_, k) => !this.complet(k)); return i < 0 ? this.versets.length : i; }
    /** Verset que le lecteur est en train de lire. */
    get ici() { return this.place < this.mots.length ? this.mots[this.place].i : this.versets.length; }
    get fini() { return this.v >= this.versets.length; }
    /** Versets déjà passés où il manque encore un mot. */
    get oublis() { const l = this.loin; return this.versets.map((_, i) => i).filter(i => this.versets[i].debut < l && this.versets[i].lu.some((x, k) => !x && this.versets[i].debut + k < l)); }
    /** Dernier mot entendu du chapitre : avant lui, tout mot non lu est un oubli. */
    get loin() { for (let i = this.versets.length - 1; i >= 0; i--) { const V = this.versets[i], k = V.lu.lastIndexOf(1); if (k >= 0) return V.debut + k; } return -1; }
    memoire() { return this.versets.map((V, i) => this.complet(i) ? '1' : V.lu.some(x => x) ? [...V.lu].join('') : ''); }
    vers(i) { this.place = i < this.versets.length ? this.versets[i].debut : this.mots.length; this.reste = []; this.relit = true; }
    estLu(g) { const i = this.mots[g].i, V = this.versets[i]; return V.lu[g - V.debut]; }
    marquer(g) { const i = this.mots[g].i, V = this.versets[i]; V.lu[g - V.debut] = 1; }

    /** La phrase à relire autour d'un mot : jusqu'à la ponctuation, avec assez de mots pour la reconnaître. */
    phrase(i, k) {
      const M = this.versets[i].morceaux, coupe = x => !M[x].j && /[,;:.!?»«]/.test(M[x].t);
      const compte = (a, b) => M.slice(a, b + 1).filter(m => m.j?.length).length;
      let a = k, b = k;
      const gauche = () => { while (a > 0 && !coupe(a - 1)) a--; }, droite = () => { while (b < M.length - 1 && !coupe(b + 1)) b++; };
      gauche(); droite();
      while (compte(a, b) < 5 && (a > 1 || b < M.length - 2)) { if (b < M.length - 2) { b += 2; droite(); } else { a -= 2; gauche(); } }
      return M.slice(a, b + 1).map(m => m.t).join('').trim();
    }
    /** Phrases d'un verset où il manque un mot, sans répétition. */
    phrases(i) {
      const V = this.versets[i], l = [];
      V.att.forEach((a, k) => { if (!V.lu[k]) { const p = this.phrase(i, a.k); if (!l.some(x => x.includes(p))) l.push(p); } });
      return l;
    }

    entendre(texte, final) {
      const rien = { avance: false, erreurs: [], perdu: false };
      const nouveaux = mots(texte), avant = this.v;
      if (this.fini || !nouveaux.length) return rien;
      let dit = this.reste.concat(nouveaux);
      const n = dit.length;
      if (n > 700) dit = dit.slice(-700);

      // Où est le lecteur ? Là où on l'attend, ou bien il reprend un verset incomplet.
      const essayer = (de, a, pres, bonus) => {
        const r = aligner(dit, this.mots.slice(de, a), pres - de);
        const gain = r.trouves.reduce((s, [j]) => s + (this.estLu(de + j) ? 0 : this.mots[de + j].poids), 0);
        return { de, a, trouves: r.trouves, note: r.score + 0.5 * gain + (r.score ? bonus : 0) };
      };
      const de = Math.max(0, this.place - 80);
      let ou = essayer(de, Math.min(this.mots.length, this.place + Math.ceil(n * 1.6) + 60), this.place, 0.5);
      for (const i of this.oublis) {
        const V = this.versets[i], fin = V.debut + V.att.length;
        if (V.debut >= de && ou.note > 0) continue;
        const x = essayer(Math.max(0, V.debut - 6), Math.min(this.mots.length, fin + 6), V.debut, 0);
        if (x.note > ou.note) { ou = x; ou.relit = true; }
      }
      // Le lecteur a sauté loin en avant : on le suit, et les versets sautés restent à lire.
      if (final && ou.trouves.length < Math.max(2, 0.4 * n) && n >= 8) {
        const x = essayer(this.place, this.mots.length, this.place, 0);
        if (x.trouves.length >= 0.6 * n) ou = x;
      }
      const T = ou.trouves.map(([j, i]) => [ou.de + j, i]);
      T.forEach(([g]) => this.marquer(g));

      // Un mot oublié se relit avec sa phrase. Seul un verset de quelques mots (« Jésus pleura ») se reconnaît mot à mot.
      let seuls = 0;
      if (nouveaux.length <= 5 && T.length < 2) for (const d of nouveaux) {
        if (d.m.length < 4) continue;
        const i = [...(this.ici < this.versets.length ? [this.ici] : []), ...this.oublis].find(i => this.versets[i].att.length <= 5 && this.versets[i].att.some((a, k) => !this.versets[i].lu[k] && pareil(d.c, a.c)));
        if (i !== undefined) { const V = this.versets[i]; V.lu[V.att.findIndex((a, k) => !V.lu[k] && pareil(d.c, a.c))] = 1; seuls++; this.pardonner(V.debut, V.debut + V.att.length); }
      }

      const erreurs = [], suivi = T.length >= 6 || T.length >= Math.max(1, 0.4 * dit.length);
      if (final) {
        if (T.length && suivi) {
          this.fiable = T.length >= 0.6 * dit.length;
          this.comprendre(T, dit, ou, erreurs);
          const [g, d] = T[T.length - 1];
          this.place = g + 1;
          this.reste = dit.slice(d + 1).slice(-6);
          this.finir(this.relit || ou.relit, erreurs);
          if (this.fiable) this.pardonner(T[0][0] - 4, this.place);
          this.relit = false;
        } else this.reste = [];
        // Un verset repris est complet, ou tout est passé : on va au prochain endroit où il manque quelque chose.
        if (!this.fini && (this.place >= this.mots.length || this.complet(this.ici))) {
          const i = this.versets.findIndex((_, k) => k > this.ici && !this.complet(k)); this.vers(i < 0 ? this.v : i);
        }
      } else if (T.length && suivi) this.vu = this.mots[T[T.length - 1][0]].i;
      return { avance: this.v !== avant || seuls > 0, erreurs, perdu: final && !seuls && !(T.length && suivi) };
    }

    // Petits mots mal entendus au milieu d'une phrase lue : on ne revient pas dessus.
    pardonner(a, b) {
      for (let g = Math.max(0, a); g < Math.min(b, this.mots.length); g++) {
        if (this.estLu(g)) continue;
        let d = g, f = g;
        while (d > 0 && !this.estLu(d - 1)) d--;
        while (f < this.mots.length - 1 && !this.estLu(f + 1)) f++;
        if (f < this.mots.length - 1 && f - d < PETITS_SUITE && this.mots.slice(d, f + 1).every(w => w.petit)) for (let x = d; x <= f; x++) this.marquer(x);
        g = f;
      }
    }
    // Entre deux mots reconnus : mots déformés par la machine, remplacés par le lecteur, ou sautés.
    comprendre(T, dit, ou, erreurs) {
      const [g0, d0] = T[0];
      if (d0 > 0) this.trou(Math.max(ou.de, g0 - d0 - 1), g0, dit.slice(0, d0), erreurs);
      else if (g0 > this.place && g0 - this.place <= 3) this.trou(this.place, g0, [], erreurs);
      for (let x = 1; x < T.length; x++) if (T[x][0] > T[x - 1][0] + 1) this.trou(T[x - 1][0] + 1, T[x][0], dit.slice(T[x - 1][1] + 1, T[x][1]), erreurs);
    }
    // Derniers mots d'un verset relu, ou du chapitre : aucun mot reconnu ne viendra forcément les suivre.
    finir(relit, erreurs) {
      if (this.place >= this.mots.length) return;
      const V = this.versets[this.ici], fin = V.debut + V.att.length, manque = fin - this.place, d = this.reste.length;
      if (this.place === V.debut || !(d ? manque <= d + 1 && d <= manque + 1 : relit && manque <= 3)) return;
      this.trou(this.place, fin, this.reste, erreurs); this.place = fin; this.reste = [];
    }
    trou(a, b, dit, erreurs) {
      let att = []; for (let g = a; g < b; g++) if (!this.estLu(g)) att.push(g);
      if (!att.length) return;
      // Les mots proches se correspondent, dans l'ordre.
      const n = att.length, m = dit.length, S = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1));
      for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
        S[i][j] = Math.max(S[i + 1][j], S[i][j + 1], proche(this.mots[att[i]].c, dit[j].c) ? S[i + 1][j + 1] + 1 : 0);
      const pris = new Set(), restent = [];
      let i = 0, j = 0;
      while (i < n) {
        if (j < m && proche(this.mots[att[i]].c, dit[j].c) && S[i][j] === S[i + 1][j + 1] + 1) { this.marquer(att[i]); pris.add(j); i++; j++; }
        else if (j < m && S[i][j] === S[i][j + 1]) j++;
        else restent.push(att[i++]);
      }
      const autres = dit.filter((_, k) => !pris.has(k));
      const sur = this.fiable && restent.length <= 3; // au-delà, ce n'est plus une erreur de la machine
      if (this.fiable && restent.length <= PETITS_SUITE && restent.every(g => this.mots[g].petit)) return restent.forEach(g => this.marquer(g));
      restent.forEach((g, k) => {
        const w = this.mots[g];
        if (autres.length) {
          // Quelque chose a été dit à cette place. Nom propre : la machine l'écrit mal. Sinon, on redemande une fois.
          if (sur && (w.nom || ++w.essais > 1)) return this.marquer(g);
          erreurs.push({ i: w.i, k: w.k, petit: w.petit, attendu: this.versets[w.i].morceaux[w.k].t, dit: autres.map(x => x.m).slice(k, k + 2).join(' ') });
        } else {
          // Rien n'a été entendu : le mot est sauté. La machine avale parfois un petit mot, jamais longtemps un grand.
          if (sur && ++w.sauts > (w.nom || w.petit ? 1 : 3)) return this.marquer(g);
          erreurs.push({ i: w.i, k: w.k, petit: w.petit, attendu: this.versets[w.i].morceaux[w.k].t, dit: '' });
        }
      });
    }
  }

  const API = { Suivi, petit, decouper, definirNoms, jetons, mots, enLettres, cle };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else racine.Ecoute = API;
})(typeof self !== 'undefined' ? self : this);
