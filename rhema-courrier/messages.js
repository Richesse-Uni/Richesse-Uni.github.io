/* Les messages que Rhema envoie par e-mail : quand écrire, et quoi. Aucun réseau ici : voir envoyer.js. */
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '../rhema'), Mascotte = require(R + '/mascotte.js');
const SITE = 'https://richesse-uni.github.io/rhema/';
const ABSENCE = [3, 7, 14, 30], SERIE = [7, 30, 100, 365]; // jours sans lecture ; jours d'affilée
const numero = d => Math.round(Date.parse(d + 'T00:00:00Z') / 864e5), date = n => new Date(n * 864e5).toISOString().slice(0, 10);
const jours = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' });
const aujourdhui = (t = Date.now()) => jours.format(new Date(t));

/** @param c { jour: dernière lecture, serie, prenom } ; e : { cle, le } du dernier message, ou null. @returns null, ou { quoi, n, cle } */
function decider(c, e, auj) {
  if (!/^\d{4}-\d\d-\d\d$/.test(c.jour || '') || !Number.isFinite(numero(c.jour))) return null;
  const j = numero(auj), dernier = numero(c.jour), sans = j - dernier;
  if (e && e.le && j - numero(e.le) < 2) return null; // jamais deux jours de suite
  const serie = Math.max(0, Math.floor(+c.serie || 0)), n = SERIE.filter(x => x <= serie).pop();
  if (sans >= -1 && sans <= 1 && n && serie - n <= 2) { // les téléphones n'envoient pas toujours leur lecture le jour même
    const cle = `serie:${date(dernier - serie + 1)}:${n}`; return e && e.cle === cle ? null : { quoi: 'serie', n, cle };
  }
  const pas = ABSENCE.filter(x => x <= sans).pop();
  if (!pas || sans > 45) return null; // après quatre messages sans réponse, elle n'insiste pas
  const [quoi, depuis, avant] = ((e && e.cle) || '').split(':');
  return quoi === 'absence' && depuis === c.jour && +avant >= pas ? null : { quoi: 'absence', n: pas, cle: `absence:${c.jour}:${pas}` };
}

// Ni honte, ni peur, ni promesse au nom de Dieu. {n} : « , Prénom » ou rien.
const TEXTES = {
  'absence:3': ['Un verset pour toi', 'Coucou{n} ! Je pense à toi. Quelques jours sans lire, cela arrive à tout le monde. Un seul chapitre suffit pour reprendre.', 'retour'],
  'absence:7': ['On reprend ensemble ?', 'Coucou{n} ! Tu n’as rien à rattraper : on reprend là où tu en étais, un chapitre à la fois.', 'proximite'],
  'absence:14': ['Ta place est toujours là', 'Coucou{n} ! Deux semaines ont passé, et ta place est toujours là. Lis un verset, celui-ci par exemple, et vois ce qu’il te dit.', 'paix'],
  'absence:30': ['Je te laisse ce verset', 'Coucou{n} ! C’est mon dernier message pour le moment : je ne veux pas remplir ta boîte. Je te laisse ce verset. Quand tu voudras reprendre, je serai là.', 'confiance'],
  'serie:7': ['7 jours avec la Parole !', 'Bravo{n} ! 7 jours de suite avec la Parole. Je bats des ailes de joie !', 'joie'],
  'serie:30': ['30 jours avec la Parole !', 'Bravo{n} ! 30 jours de suite. Lire est devenu une habitude, et elle est précieuse.', 'perseverance'],
  'serie:100': ['100 jours avec la Parole !', 'Bravo{n} ! 100 jours de suite. Regarde tout le chemin parcouru, chapitre après chapitre.', 'joie'],
  'serie:365': ['Une année avec la Parole !', 'Bravo{n} ! Une année entière, jour après jour. Merci à Dieu pour ce chemin.', 'joie'],
};
// Ce que fait Rhema dans chaque message : un GIF par message, fabriqué par rhema-android/donnees/colombe-courriel.js.
const DESSINS = {
  'absence:3': 'tendre', 'absence:7': 'lecture', 'absence:14': 'invite', 'absence:30': 'accueil', // elle pense à toi, lit avec toi, t'ouvre son aile, puis te salue
  'serie:7': 'celebre', 'serie:30': 'clin', 'serie:100': 'joie', 'serie:365': 'priere', // elle bat des ailes, lève le pouce, saute de joie, puis remercie Dieu
};
// Lus seuls par quelqu'un qui s'est éloigné, ces versets sonneraient comme un reproche (« les méchants », « pécheurs »).
const DURS = ['20.24.16', '59.4.8'];
const LIVRES = JSON.parse(fs.readFileSync(R + '/bible/index.json', 'utf8'));
const esc = t => String(t).replace(/ (?=[:;!?»])/g, '\u00a0').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const prenomPropre = p => String(p || '').replace(/[^\p{L}\p{M}' ’-]/gu, '').trim().slice(0, 30); // jamais de lien ni de code dans un prénom

/** Le message complet. jeton : celui du lien d'arrêt. */
function composer(d, c, uid, jeton, auj) {
  const [objet, mots, theme] = TEXTES[`${d.quoi}:${d.n}`], prenom = prenomPropre(c.prenom), t = mots.replace('{n}', prenom ? ', ' + prenom : '');
  let k = numero(auj), v; do v = Mascotte.verset(theme, k++); while (DURS.includes(v.ref));
  const [l, ch, vs] = v.ref.split('.').map(Number);
  const verset = JSON.parse(fs.readFileSync(`${R}/bible/${l}.json`, 'utf8'))[ch - 1][vs - 1], ou = `${LIVRES[l - 1][0].replace(/^Psaumes$/, 'Psaume')} ${ch}.${vs}`;
  const lien = `${SITE}#/bible/${l}/${ch}/${vs}`, lire = `${SITE}#/`, stop = `${SITE}arreter.html#${uid}.${jeton}`;
  const texte = `${t}\n\n${v.parole}\n\n« ${verset} »\n${ou} : ${lien}\n\nLire maintenant : ${lire}\n\nRhema\n\n--\nTu reçois ce message parce que tu as un compte Rhema Bible.\nNe plus en recevoir : ${stop}\n`;
  const html = `<!DOCTYPE html><html lang="fr"><body style="margin:0;padding:16px;background:#f4f2ec;font-family:Arial,Helvetica,sans-serif;color:#201400"><table role="presentation" width="100%" style="max-width:520px;margin:0 auto;border-collapse:collapse"><tr><td style="background:#14110c;border-radius:20px;padding:20px">
<img src="cid:rhema" width="200" height="200" alt="Rhema, la colombe" style="display:block;margin:0 auto 12px">
<div style="background:#fff4d9;border-radius:16px;padding:16px;font-size:17px;line-height:1.5">${esc(t)}</div>
<div style="background:#fff4d9;border-radius:16px;padding:16px;margin-top:12px;line-height:1.5"><p style="margin:0 0 12px;font-size:18px;font-weight:bold">${esc(v.parole)}</p><p style="margin:0 0 12px;padding-left:12px;border-left:3px solid #e0a63a;font-family:Georgia,serif;font-size:17px">« ${esc(verset)} »</p><a href="${lien}" style="color:#7a4300;font-weight:bold">Lire ${esc(ou)} dans la Bible</a></div>
<p style="margin:20px 0 4px;text-align:center"><a href="${lire}" style="display:inline-block;background:#f0b429;color:#201400;font-size:17px;font-weight:bold;text-decoration:none;border-radius:12px;padding:14px 28px">Lire maintenant</a></p></td></tr>
<tr><td style="padding:16px 8px;font-size:14px;line-height:1.5;color:#5c5344;text-align:center">Tu reçois ce message parce que tu as un compte Rhema Bible.<br><a href="${stop}" style="color:#5c5344">Ne plus recevoir ces messages</a></td></tr></table></body></html>`;
  return { objet, texte, html, image: DESSINS[`${d.quoi}:${d.n}`] + '.gif', stop };
}
module.exports = { decider, composer, aujourdhui, prenomPropre, TEXTES, DESSINS, ABSENCE, SERIE };
