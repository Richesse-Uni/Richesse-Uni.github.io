/* Lire soi-même un chapitre à voix haute, dans la Bible, sans rien bloquer.
   La même écoute que pendant le blocage (ecoute.js) : chaque mot entendu s'allume, et le verset en cours s'éclaire comme quand Rhema lit.
   Le chapitre reste entier sous les yeux, avec ses couleurs et sa version. */
'use strict';
const moi = {
  s: null, // { l, c, r, ver, vs, de, suivi, mots, habit, eclat, place, part, fini }. de : le premier verset à lire, à partir de 0
  /** de : absent, on reprend où l'on s'était arrêté ; sinon on commence à ce verset. */
  lancer(de) {
    if (!feuillet) return;
    if (!voix.possible()) return dire(N ? 'Aucun service de reconnaissance vocale sur ce téléphone. Installe ou active l’application Google.' : 'Ce navigateur ne sait pas écouter ta voix. Chrome et Safari le font.');
    this.arreter(); parole.arreter(); guide.taire(); deselectionner(); if (N) N.preparerEcoute();
    const { r, ver, vs } = feuillet, [l, c] = r.split('.').map(Number), m = S.libre, avant = de === undefined && m && m.r === r && m.ver === ver ? m : null;
    de = avant ? avant.de : de || 0;
    const suivi = new Ecoute.Suivi(vs, avant ? avant.lus : vs.map((_, i) => i < de ? '1' : '')), habit = feuillet.mot, eclat = suivi.versets.map(() => null);
    this.s = { l, c, r, ver, vs, de, suivi, habit, eclat, place: -1, part: 0, fini: false,
      mots: suivi.versets.map(V => V.morceaux.map((x, k) => x.j ? k : -1).filter(k => k >= 0)) }; // le n-ième mot du verset, parmi ses morceaux
    // Chaque mot peut s'allumer. Les couleurs et les mots d'origine restent en place, même si on surligne pendant la lecture.
    feuillet.mot = i => { const g = habit && habit(i); return (k, m) => { const e = eclat[i] && eclat[i][k]; return `<span data-n="${k}"${e ? ` class="${e}"` : ''}>${(g && g(k, m)) || esc(m)}</span>`; }; };
    this.montrer(); this.peindre(true); vs.forEach((_, i) => repeindre(`${r}.${i + 1}`)); this.ecouter();
  },
  arreter() {
    const s = this.s; if (!s) return; this.s = null;
    voix.arreter(); $('#lecteur').hidden = true; document.body.classList.remove('ecoute-ouverte');
    if (!feuillet || feuillet.r !== s.r || feuillet.ver !== s.ver) return;
    feuillet.mot = s.habit; s.vs.forEach((_, i) => repeindre(`${s.r}.${i + 1}`)); vue.querySelector('.parle')?.classList.remove('parle', 'dit-par-moi');
  },
  ecouter() { voix.demarrer(this.oreille); const { suivi, vs } = this.s; this.message(`Lis à partir du verset ${Math.min(suivi.ici, vs.length - 1) + 1}. Chaque mot s’allume quand je l’ai entendu.`); this.bouton(); },
  oreille: {
    entendu(t, final) {
      const s = moi.s; if (!s || s.fini) return;
      const { suivi } = s, avant = suivi.ici, relisait = suivi.oublis.includes(avant), { erreurs, perdu } = suivi.entendre(t, final);
      if (final && !suivi.fini) { S.libre = { r: s.r, ver: s.ver, de: s.de, lus: suivi.memoire() }; sauver(); }
      moi.peindre();
      if (suivi.fini) return moi.finir();
      const l = erreurs.filter(x => suivi.oublis.includes(x.i) || x.i === suivi.ici), e = l.find(x => !x.petit) || l[0];
      if (final && suivi.ici !== avant && suivi.oublis.includes(suivi.ici)) moi.reprendre(suivi.ici); // retour à un oubli
      else if (e) moi.message(`${e.dit ? `J’ai entendu « ${e.dit} » au lieu de « ${e.attendu} »` : `Je n’ai pas entendu « ${e.attendu} »`}. Relis, verset ${e.i + 1} : « ${suivi.phrase(e.i, e.k)} »`, true);
      else if (final && !perdu && relisait && suivi.oublis.includes(suivi.ici)) moi.message(consigne(suivi, suivi.ici));
      else moi.message(perdu ? `J’ai entendu : ${t.slice(-110)}. Je ne retrouve pas ce passage.` : t.slice(-140), perdu);
    },
    etat() { moi.bouton(); },
    message(t) { moi.message(t, true); },
    arret() { moi.bouton(); },
  },
  reprendre(i) { this.s.suivi.vers(i); this.peindre(true); this.message(consigne(this.s.suivi, i)); },
  /** Allume les mots entendus, souligne ceux qui manquent, éclaire le verset en cours. */
  peindre(centrer) {
    const s = this.s, { suivi, r } = s, ici = suivi.fini ? -1 : Math.min(suivi.ici, s.vs.length - 1), oublis = suivi.oublis, loin = suivi.loin;
    let lus = 0, total = 0;
    suivi.versets.forEach((V, i) => {
      if (i < s.de) return;
      V.lu.forEach(x => { lus += x; }); total += V.lu.length;
      const ok = motsLus(V), manque = oublis.includes(i), avant = s.eclat[i], e = s.eclat[i] = s.mots[i].map(k => ok.has(k) ? 'lu' : manque && V.morceaux[k].j.length && V.debut + V.att.findIndex(a => a.k === k) < loin ? 'manque' : '');
      if (avant && e.some((x, n) => x !== avant[n])) enVue(`${r}.${i + 1}`)?.querySelectorAll('[data-n]').forEach(x => { x.className = e[x.dataset.n] || ''; });
    });
    if (centrer || ici !== s.place) {
      vue.querySelector('.parle')?.classList.remove('parle', 'dit-par-moi'); const p = ici < 0 ? null : enVue(`${r}.${ici + 1}`);
      if (p) { p.classList.add('parle', 'dit-par-moi'); p.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
    }
    s.place = ici; s.part = total ? lus / total : 0; this.etat();
  },
  // La barre du bas, à la place de celle de l'écoute.
  montrer() {
    const s = this.s, el = $('#lecteur'); el.hidden = false; document.body.classList.add('ecoute-ouverte');
    const suite = s.c < nbChap(s.l) ? [s.l, s.c + 1] : s.l < 66 ? [s.l + 1, 1] : null;
    el.innerHTML = `<div class="rang">${Colombe.image(s.fini ? 'celebre' : 'lecture', 52, '')}<span class="grandir petit" data-e="ou"></span><button class="nu" data-e="fin" aria-label="Arrêter de lire">✕</button></div>
      <div class="jauge"><i></i></div><p class="entendu" aria-live="polite"></p>
      ${s.fini ? (suite ? `<button class="principal large" data-e="suite">Continuer : ${titreChap(suite.join('.'))}</button>` : '') : '<button class="large" data-e="oublis" hidden></button><button class="principal large" data-e="micro"></button>'}`;
    $('[data-e=fin]', el).onclick = () => this.arreter();
    if (s.fini) { if (suite) $('[data-e=suite]', el).onclick = () => { this.voulu = suite.join('.'); aller('#/bible/' + suite.join('/')); }; }
    else {
      $('[data-e=micro]', el).onclick = () => { if (voix.active) { voix.pauser(); this.message('En pause.'); this.bouton(); } else this.ecouter(); };
      $('[data-e=oublis]', el).onclick = () => this.reprendre(this.s.suivi.oublis[0]);
    }
    this.etat(); this.bouton();
  },
  voulu: null, // le chapitre à lire dès qu'il s'affiche
  etat() {
    const s = this.s, el = $('#lecteur'), ou = $('[data-e=ou]', el), o = $('[data-e=oublis]', el); if (!ou) return;
    ou.innerHTML = s.fini ? `<strong>${titreChap(s.r)}</strong><span class="doux">Lu à voix haute</span>` : `<strong>${titreVerset(`${s.r}.${Math.min(s.suivi.ici, s.vs.length - 1) + 1}`)}</strong><span class="doux">sur ${pluriel(s.vs.length, 'verset')}</span>`;
    $('.jauge i', el).style.width = s.part * 100 + '%'; if (!o) return;
    const oublis = s.suivi.oublis; o.hidden = !oublis.length || oublis.includes(s.suivi.ici);
    if (!o.hidden) o.textContent = oublis.length === 1 ? `Revenir au verset ${oublis[0] + 1}, une phrase est à relire` : `${oublis.length} versets à compléter`;
  },
  bouton() {
    const b = $('#lecteur [data-e=micro]'); if (!b || !this.s) return;
    b.classList.toggle('ecoute', voix.active);
    b.innerHTML = voix.active ? `<span class="onde${voix.parle ? ' forte' : ''}" aria-hidden="true"><i></i><i></i><i></i></span>${voix.parle ? 'Je t’entends, continue' : voix.attente ? 'J’écris ce que tu as dit…' : 'Je t’écoute, lis à voix haute'}` : 'Reprendre à voix haute';
  },
  message(t, alerte) { const p = $('#lecteur .entendu'); if (p) { p.textContent = t; p.classList.toggle('alerte', !!alerte); } },
  /** Un chapitre lu en entier compte dans la progression. Il ne remplace pas le rendez-vous du jour. */
  finir() {
    const s = this.s; s.fini = true; voix.arreter(); S.libre = null;
    if (!s.de) {
      S.lectures.push({ d: jour(), du: jour(), t: Date.now(), ch: [s.r], rdv: null });
      if (s.r === S.pos.join('.')) S.pos = apres(S.pos);
    }
    sauver(); if (!s.de) prevoirRappels();
    this.montrer(); this.message(s.de ? 'Bravo, tu as lu jusqu’à la fin du chapitre.' : 'Bravo, chaque mot est lu. Ce chapitre compte dans ta progression.');
  },
};
