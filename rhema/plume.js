/* La voix de Rhema sur le site. Dans l'application, elle compose n'importe quel texte ; un navigateur est trop lent pour cela.
   Ici, ses phrases et ses versets sont enregistrés d'avance (dossier voix/, fait par rhema-android/donnees/voix.py site).
   Ce qui change d'une personne à l'autre (prénom, chapitres du jour) reste écrit dans sa bulle, sans être dit. */
'use strict';
const Plume = (() => {
  const D = typeof Diction !== 'undefined' ? Diction : require('./diction.js');
  /** Le nom du fichier d'une phrase : une empreinte de ses mots, sans la ponctuation. */
  function cle(t) {
    let h = 0x811c9dc5;
    for (const c of t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()) h = Math.imul(h ^ c.codePointAt(0), 0x01000193) >>> 0;
    return h.toString(36);
  }
  const phrases = t => (D.dire(t).match(/[^.!?]+[.!?]*/g) || []).map(x => x.trim()).filter(Boolean);
  const sur = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  /** Le même texte, sans le prénom et sans le nom du chapitre. */
  function simplifier(t, nom, livres = []) {
    t = t.replace(/\u00a0/g, ' ');
    if (nom) t = t.replace(new RegExp(`(^|[.!?] )${sur(nom)}, (\\p{L})`, 'gu'), (_, a, l) => a + l.toUpperCase()).replace(new RegExp(`, ${sur(nom)}(?![\\p{L}\\p{N}])`, 'gu'), '');
    if (livres.length) {
      const chap = `(?:${['Psaume', ...livres].sort((a, b) => b.length - a.length).map(sur).join('|')})(?: \\d+)?(?![\\p{L}\\p{N}]|\\.\\d)`;
      t = t.replace(new RegExp(`, dans ${chap}`, 'gu'), '').replace(new RegExp(`(dans|Une phrase de) ${chap}`, 'gu'), '$1 ta lecture');
    }
    return t;
  }
  /** Les enregistrements qui disent ce texte, dans l'ordre. Une phrase sans enregistrement est passée. */
  function composer(t, index, nom, livres) {
    const a = phrases(t), b = phrases(simplifier(t, nom, livres)), pareil = a.length === b.length, l = [], tues = [];
    let i = 0, dites = 0;
    const x = pareil ? a : b;
    while (i < x.length) {
      let n = Math.min(12, x.length - i), k = '';
      for (; n > 0; n--) { // le plus long d'abord : dites ensemble, des phrases sonnent mieux
        k = cle(x.slice(i, i + n).join(' ')); if (index.has(k)) break;
        if (pareil && index.has(k = cle(b.slice(i, i + n).join(' ')))) break;
      }
      if (n) { l.push(k); dites += n; i += n; } else tues.push(x[i++]);
    }
    return { cles: l, dites, total: x.length, tues };
  }

  /* ---------- Faire entendre ---------- */
  let index = null, son = null, tour = 0;
  const pris = {}; // les derniers sons entendus, pour répéter aussitôt
  const charger = k => pris[k] || (pris[k] = fetch(`voix/${k}.mp3`).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(b => { mesurer(k, b); return URL.createObjectURL(b); }).catch(e => { delete pris[k]; throw e; }));
  /** Le volume de chaque son, pour que le bec de Rhema le suive. Lu à côté : le son lui-même ne passe pas par là, et marche même si cette lecture échoue. */
  const volumes = {};
  const mesurer = (k, b) => volumes[k] || (volumes[k] = (async () => {
    const A = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!A || typeof Colombe === 'undefined') return null;
    const octets = await new Promise((oui, non) => { const r = new FileReader(); r.onload = () => oui(r.result); r.onerror = non; r.readAsArrayBuffer(b); });
    const s = await new Promise((oui, non) => { const p = new A(1, 1, 44100).decodeAudioData(octets, oui, non); if (p && p.catch) p.catch(non); });
    return Colombe.niveaux(s.getChannelData(0), s.sampleRate);
  })().catch(() => null));
  const jouer = (u, n, k) => new Promise((oui, non) => {
    if (typeof Colombe !== 'undefined') { Colombe.son([], () => 0); (volumes[k] || Promise.resolve(null)).then(l => { if (n === tour && son.src === u) Colombe.son(l, () => son.currentTime * 1000); }); }
    son.onended = oui; son.onerror = non; son.onpause = () => { if (n !== tour) oui(); }; son.src = u; son.play().catch(non); });
  return {
    cle, phrases, simplifier, composer,
    async preparer() { try { index = new Set(await (await fetch('voix/index.json')).json()); charger('roucoule').catch(() => {}); } catch (_) { index = null; } },
    /** Pendant le premier toucher : les navigateurs n'autorisent le son qu'à partir de là, et pour ce lecteur seulement. */
    ouvrir() { son = son || new Audio(); son.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA='; son.play().catch(() => {}); },
    /** @returns faux si aucune phrase n'est enregistrée : la voix du navigateur prend le relais. autrement : le relais, si le son ne vient pas. */
    dire(t, { nom, livres, fin, autrement, entier }) {
      if (!index || typeof Audio === 'undefined') return false;
      const { cles, tues } = composer(t, index, nom, livres); if (!cles.length || entier && tues.length) return false;
      const n = ++tour; son = son || new Audio(); son.pause(); cles.slice(0, 2).forEach(k => charger(k).catch(() => {}));
      (async () => {
        let dit = false;
        try {
          for (const [i, k] of ['roucoule', ...cles].entries()) {
            if (cles[i]) charger(cles[i]).catch(() => {});
            const u = await charger(k); if (n !== tour) return;
            await jouer(u, n, k); if (n !== tour) return; dit = i > 0;
          }
          fin();
        } catch (e) { if (n !== tour) return; tour++; if (dit) fin(); else autrement(); }
      })();
      return true;
    },
    taire() { tour++; if (son) son.pause(); },
  };
})();
if (typeof module !== 'undefined') module.exports = Plume;
