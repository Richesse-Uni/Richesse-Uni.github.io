// Vérifie le blocage sur un vrai Android (émulateur) : node rhema-android/tests/blocage-emulateur.mjs app-debug.apk app-debug-maj.apk
import { execFileSync, spawn } from 'node:child_process';
import { writeFileSync, readFileSync, mkdirSync, openSync } from 'node:fs';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import assert from 'node:assert';

// CANAL=play : la version du Play Store, sans mise à jour intégrée ni blocage total.
const PLAY = process.env.CANAL === 'play';
const APP = 'io.github.richesseuni.rhema', DOSSIER = process.env.CAPTURES || 'captures';
mkdirSync(DOSSIER, { recursive: true });
const adb = (args, o = {}) => {
  for (let i = 0; ; i++) try { return execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 64e6, stdio: ['pipe', 'pipe', 'pipe'], ...o }); }
  catch (e) { // la liaison avec l'émulateur saute parfois : la commande n'est pas partie, on la renvoie
    if (i > 2 || !/device offline|no devices|unable to connect for \w+: closed/.test(e.message)) throw e;
    console.log('(liaison adb perdue, nouvel essai)', args.join(' ').slice(0, 60)); execFileSync('sleep', ['3']); execFileSync('adb', ['wait-for-device'], { timeout: 60000 });
  }
};
const sh = c => adb(['shell', c], { timeout: 60000 }); // un téléphone figé ne doit pas figer l'essai
const pause = ms => new Promise(r => setTimeout(r, ms));
const touche = k => sh(`input keyevent ${k}`);
const devant = () => (sh('dumpsys activity activities').match(/(?:topResumedActivity|mResumedActivity|ResumedActivity)[:=].*?\s([\w.]+)\/[\w.]+/) || [])[1] || '';
// La fenêtre de blocage : posée par le service d'accessibilité (2032), au-dessus des barres et des notifications.
const fenetre = () => sh('dumpsys window windows').split(/\n(?=\s*Window #)/).some(w => w.includes(APP) && /ty=(ACCESSIBILITY_OVERLAY|2032)/.test(w) && /isVisible=true|isOnScreen=true/.test(w));
const kiosque = () => (sh('dumpsys activity activities').match(/mLockTaskModeState=(\w+)/) || [])[1];
// Lit l'image réellement affichée. Rhema couvre tout si le haut (heure, notifications) et le bas (barre d'accueil) ont sa couleur de nuit.
const NUIT = [11, 11, 13]; // #0b0b0d : à 2 près, un écran éteint ou une barre noire (0, 0, 0) ne passe pas pour Rhema
function couvert() {
  const b = adb(['exec-out', 'screencap'], { encoding: null }), l = b.readUInt32LE(0), h = b.readUInt32LE(4), o = b.length - l * h * 4;
  const nuit = (x, y) => NUIT.every((v, i) => Math.abs(b[o + (y * l + x) * 4 + i] - v) <= 2);
  const bords = [.1, .3, .5, .7, .9].flatMap(x => [2, 40].map(y => [Math.round(l * x), y])).concat([2, h >> 2, h >> 1, h - 200].flatMap(y => [[3, y], [l - 4, y]]));
  const ratees = bords.filter(([x, y]) => !nuit(x, y));
  return ratees.length <= 2 ? '' : 'autre chose que l’écran de nuit : ' + ratees.map(([x, y]) => `${x},${y}=${[...b.subarray(o + (y * l + x) * 4, o + (y * l + x) * 4 + 3)].join('/')}, large de ${(() => { let g = x, d = x; while (g > 0 && !nuit(g - 1, y)) g--; while (d < l - 1 && !nuit(d + 1, y)) d++; return d - g + 1; })()} points`).join(' '); // l'encoche de l'appareil peut masquer un point ou deux
}
process.on('uncaughtException', e => { console.log(e.stack); diagnostic(); process.exit(1); }); // toujours un relevé, quel que soit l'échec
let n = 0;
const photo = nom => writeFileSync(`${DOSSIER}/${String(++n).padStart(2, '0')}-${nom}.png`, adb(['exec-out', 'screencap', '-p'], { encoding: null }));
// Le journal d'Android, recopié au fur et à mesure : il reste lisible même si le téléphone disparaît.
const journal = () => { const f = openSync(`${DOSSIER}/logcat.txt`, 'a'); spawn('adb', ['logcat', '-v', 'time'], { stdio: ['ignore', f, f], detached: true }).unref(); };
// Android lui-même a planté et s'est relancé ? La cause est dans son journal, même quand l'essai passe.
function plantages() { // la mémoire « crash » du téléphone garde la pile ; le journal recopié s'arrête au redémarrage
  for (const c of ['logcat -d -b crash -v time | grep -a -A45 "FATAL EXCEPTION IN SYSTEM PROCESS" | tail -100', 'logcat -d -v time | grep -a -B70 "FATAL EXCEPTION IN SYSTEM PROCESS" | tail -75'])
    try { console.log('Plantages du système :\n' + adb(['shell', c], { timeout: 20000 }).split('\n').map(l => l.slice(0, 260)).join('\n')); } catch (e) { if (e.stderr || e.code) console.log('(aucun, ou journal illisible)', e.code || '', String(e.stderr || '').trim()); }
}
process.on('exit', plantages);
function diagnostic() {
  try { console.log(execFileSync('sh', ['-c', `df -h / | tail -1; free -m | head -2; ps -eo pid,stat,%cpu,%mem,etime,args --sort=-%cpu | cut -c1-120 | head -6; tail -n 150 ${DOSSIER}/logcat.txt | cut -c1-240`], { encoding: 'utf8' })); } catch (e) { console.log(e.message); }
  const voir = c => { try { return adb(['shell', c], { timeout: 20000 }).trim(); } catch (e) { return `(${c.slice(0, 40)} : ${e.code || e.status} ${e.stderr || ''})`; } };
  console.log(voir('uptime; top -b -n 1 -m 12 -o PID,%CPU,%MEM,S,ARGS'));
  console.log(voir('logcat -d -v time -s Rhema:* ActivityTaskManager:* | tail -40'));
  console.log(voir('logcat -d -v time "*:W" | grep -a -iE "anr|chromium|WebView|InputDispatcher|lowmemory|lmkd|FATAL|died|Watchdog|SurfaceFlinger|rhema" | tail -60'));
  console.log(voir(`logcat -d -b events -v time | grep -a ${APP} | tail -25; dumpsys activity services ${APP} | head -60; dumpsys activity processes | grep -a -iE "bad process|${APP}" | head -20; dumpsys accessibility | grep -a -iE "bound|binding|crashed|enabled services" | head -12`));
  console.log(voir('dumpsys telephony.registry | grep mCallState; dumpsys audio | grep -m3 -i "mode"'));
  console.log(voir('dumpsys window | grep -E "mCurrentFocus|mFocusedApp"'));
  console.log(voir('dumpsys activity activities | grep -E "ResumedActivity|state=|\\* Task"'));
  voir('dumpsys window windows').split(/\n(?=\s*Window #)/).filter(w => w.includes(APP)).forEach(w => console.log(w.split('\n').filter(l => /Window #|ty=|isVisible|isOnScreen|mForceHide|mPolicyVis|mHidden/.test(l)).join('\n')));
}
async function attendre(quoi, f, s = 15) {
  const fin = Date.now() + s * 1000;
  for (;;) {
    let ok = false; try { ok = await f(); } catch (e) { if (Date.now() > fin) console.log('(dernière erreur)', e.message); }
    if (ok) { console.log('✓', quoi); return; }
    if (Date.now() > fin) { diagnostic(); try { photo('echec'); console.log('devant =', devant(), 'fenetre =', fenetre()); } catch (e) { console.log(e.message); } throw new Error('Échec : ' + quoi); }
    await pause(500);
  }
}
// Un vrai toucher, là où se trouve le bouton. (« uiautomator » couperait le service d'accessibilité.)
async function toucher(texte) {
  const p = await js(`(() => { const b = [...document.querySelectorAll('button, a')].find(b => b.textContent.trim() === ${JSON.stringify(texte)}); if (!b) return null;
    b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(), d = devicePixelRatio; return [(r.x + r.width / 2) * d, (r.y + r.height / 2) * d, innerHeight * d]; })()`);
  assert(p, `« ${texte} » absent de l'écran`);
  const h = +sh('wm size').match(/x(\d+)/)[1];
  sh(`input tap ${Math.round(p[0])} ${Math.round(p[1] + h - p[2])}`);
}
async function js(expression) {
  const pid = sh(`pidof ${APP}`).trim();
  adb(['forward', 'tcp:9333', `localabstract:webview_devtools_remote_${pid}`]);
  const [page] = await (await fetch('http://127.0.0.1:9333/json', { signal: AbortSignal.timeout(5000) })).json();
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  const coupe = ko => { ws.onerror = ws.onclose = () => ko(new Error('liaison coupée')); setTimeout(() => ko(new Error('pas de réponse')), 10000); };
  await new Promise((ok, ko) => { ws.onopen = ok; coupe(ko); });
  const r = await new Promise((ok, ko) => { coupe(ko); ws.onmessage = e => ok(JSON.parse(e.data)); ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, returnByValue: true, awaitPromise: true } })); });
  ws.close();
  if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails));
  return r.result.result.value;
}
async function demarrage() {
  adb(['wait-for-device']);
  for (let i = 0; i < 120; i++) { try { if (sh('getprop sys.boot_completed').trim() === '1') break; } catch (_) {} await pause(1000); }
  await pause(4000); touche(82); sh('wm dismiss-keyguard');
  sh('settings put global hide_error_dialogs 1'); // sur un émulateur lent, « le lanceur ne répond pas » se poserait par-dessus Rhema
}

await demarrage();
const adbd = async q => { adb([q]); await pause(3000); adb(['wait-for-device']); };
async function memeJour() { // les créneaux de l'essai doivent tenir dans la même journée : on change de fuseau horaire
  if (+sh('date +%H') < 22) return;
  await adbd('root'); sh('settings put global auto_time_zone 0'); sh('service call alarm 3 s16 America/New_York'); await pause(2000);
  await adbd('unroot'); console.log('(fuseau horaire de l’essai)', sh('date').trim());
}
await memeJour();
adb(['install', '-r', '-g', process.argv[2]]);
// Comme dans les réglages du téléphone : accessibilité et « Ne pas déranger » accordés.
// Juste après l'installation, Android 16 peut oublier le service : on vérifie qu'il l'a vraiment lancé.
await attendre('Android a lancé le service d’accessibilité', async () => {
  const lance = () => sh('dumpsys accessibility').split(/Bound services/)[1]?.split(/Enabled services/)[0].includes('Rhema');
  if (lance()) return true;
  sh(`settings put secure enabled_accessibility_services ${APP}/${APP}.Garde`); sh('settings put secure accessibility_enabled 1'); await pause(4000);
  if (lance()) return true;
  console.log('(service pas encore lancé)', sh('settings get secure enabled_accessibility_services').trim(), '|', sh('dumpsys accessibility | grep -E "Bound services|Enabled services|Binding services|Crashed services"').trim().slice(0, 500));
}, 60);
journal();
sh(`cmd notification allow_dnd ${APP}`);
const [h, m] = sh('date +%H:%M').trim().split(':').map(Number), t = h * 60 + m + 2;
assert(t < 1439, 'trop près de minuit');
const heure = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
const etat = { nom: 'Test', pret: true, tuto: true, arme: true, voixOk: true, rdvs: [{ id: 'r1', h: heure, n: 1, j: [0, 1, 2, 3, 4, 5, 6] }], pos: [19, 117] };
adb(['shell', `run-as ${APP} sh -c 'mkdir -p files && cat > files/etat.json'`], { input: JSON.stringify(etat) });
sh(`am start -n ${APP}/.MainActivity`);
await attendre('l’application s’ouvre', async () => (await js('S.nom + location.hash')).startsWith('Test'), 40);
photo('accueil');
if (PLAY) { // sans l'accord pour l'heure exacte, la première lecture doit quand même s'imposer à l'heure
  const e = JSON.parse(await js('Natif.etat()')), u = JSON.parse(await js('Natif.maj()'));
  assert.equal(e.alarme, false); assert.equal(e.garde, true); assert.equal(u.magasin, true);
  const demandes = sh(`dumpsys package ${APP}`).split('requested permissions:')[1].split('install permissions:')[0];
  assert(!/INSTALL_PACKAGES|WITHOUT_USER_ACTION|USE_EXACT_ALARM|IGNORE_BATTERY/.test(demandes)); console.log('✓ aucune autorisation réservée par Google Play');
  assert(await js('(screen.height - innerHeight) * devicePixelRatio') > 40); console.log('✓ l’interface ne passe pas sous les barres d’Android');
}
await js('location.hash = "#/bible"');
await attendre('la Bible est affichée', async () => await js('location.hash === "#/bible" && !!document.querySelector("#vue").children.length'), 40); await pause(1000);
await attendre('Rhema reçoit les touches', () => {
  const f = sh('dumpsys window | grep mCurrentFocus'); if (f.includes(`${APP}/`)) return true;
  if (f.includes('Not Responding') && !f.includes(`Not Responding: ${APP}`)) { console.log('(message d’une autre appli fermé)', f.trim().slice(0, 200)); sh('am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS'); const p = f.match(/Not Responding: ([\w.]+)/)?.[1]; if (p && p !== 'com.android.systemui') sh(`am force-stop ${p}`); } // l'écran d'accueil de l'émulateur se fige parfois : son message ne part qu'avec lui
}, 60);
try { touche(4); } catch (e) { console.log('(la touche Retour n’a pas abouti)', e.code || e.status, e.stderr); }
await attendre('la touche Retour revient en arrière dans l’application', async () => /^(#\/)?$/.test(await js('location.hash')) && devant() === APP, 30);
await attendre('le blocage est resté armé', async () => (await js('S.arme')) === true);
touche(3);
await attendre('avant l’heure, le téléphone est libre', () => devant() !== APP && !fenetre());

await attendre(`à ${heure}, la lecture s’impose toute seule`, () => fenetre() && !couvert(), 200);
await pause(2500); photo('verrou');
assert.match(sh('settings get global zen_mode'), /1/); console.log('✓ les autres notifications sont en silence');
assert.match(sh('dumpsys notification').split('\n').filter(l => /ConsolidatedPolicy/.test(l)).join(' '), /MEDIA/); console.log('✓ le silence laisse passer la voix de Rhema');
assert(await js('S.encours.salue > Date.now() - 60000')); console.log('✓ elle accueille quand la lecture est à l’écran :', await js('guide.accueil(S.encours)'));

// Il ne suffit pas que Rhema revienne : pendant et après chaque tentative, rien d'autre ne doit apparaître, pas même un instant.
async function evasion(nom, action) {
  const p = action();
  for (let i = 0; i < 10; i++) {
    const vu = couvert();
    if (vu) { photo('echec-' + nom.replace(/\W+/g, '-')); diagnostic(); console.log(await js('document.body.className + location.hash + " fond " + getComputedStyle(document.body).backgroundColor').catch(e => e.message)); throw new Error(`${nom} : ${vu}`); }
    await pause(120);
  }
  await p; assert(fenetre(), nom); console.log('✓', nom, ': rien d’autre n’apparaît');
}
const [L, H] = sh('wm size').match(/(\d+)x(\d+)/).slice(1).map(Number), X = L >> 1;
await evasion('Retour', () => touche(4));
await evasion('Accueil', () => touche(3));
await evasion('Applis récentes', () => touche(187));
await evasion('Accueil, dix fois de suite', () => sh('for i in 1 2 3 4 5 6 7 8 9 10; do input keyevent 3; done'));
await evasion('Geste depuis le bas', () => sh(`input swipe ${X} ${H - 5} ${X} ${H >> 2} 150`));
await evasion('Volet des notifications (geste)', () => sh(`input swipe ${X} 3 ${X} ${H >> 1} 200`));
await evasion('Volet des notifications (commande)', () => sh('cmd statusbar expand-notifications'));
await evasion('Réglages rapides', () => sh('cmd statusbar expand-settings'));
await evasion('Notification d’une autre appli', () => sh(`cmd notification post -S bigtext -t Autre autre 'Regarde ceci'`));
await evasion('Réglages', () => sh('am start -a android.settings.SETTINGS'));
await evasion('Fiche de l’appli', () => sh(`am start -a android.settings.APPLICATION_DETAILS_SETTINGS -d package:${APP}`));
await evasion('Réglages d’accessibilité', () => sh('am start -a android.settings.ACCESSIBILITY_SETTINGS'));
await evasion('Autre application', () => sh('am start -a android.intent.action.VIEW -d https://example.com'));
await evasion('Assistant', () => touche(219));
await evasion('Menu Marche/arrêt', () => sh('input keyevent --longpress 26'));
touche(223); await pause(1500); touche(224); await pause(800); sh('wm dismiss-keyguard');
await attendre('écran éteint puis rallumé : toujours bloqué', () => fenetre() && !couvert());

adb(['root']); await pause(3000); adb(['wait-for-device']);
sh(`kill -9 $(pidof ${APP})`);
await attendre('processus tué : le blocage revient', () => sh(`pidof ${APP}`).trim() && fenetre() && !couvert(), 60);

adb(['reboot']); await pause(8000); await demarrage();
await attendre('après redémarrage : toujours bloqué', () => fenetre() && !couvert(), 90); photo('apres-redemarrage');
await evasion('Accueil après redémarrage', () => touche(3));

// Sonnerie coupée : le cas le plus difficile à reconnaître. Le réseau simulé met un moment à revenir après un redémarrage.
try { sh('cmd media_session volume --stream 2 --set 0'); } catch (e) { console.log('volume :', e.message); }
const appel = () => (sh('dumpsys telephony.registry').match(/mCallState=(\d)/) || [])[1];
await attendre('(émulateur) le téléphone sonne', async () => { if (appel() === '1') return true; adb(['emu', 'gsm', 'call', '5551234']); await pause(2500); return appel() === '1'; }, 90);
await attendre('un appel entrant n’est pas recouvert', () => !fenetre(), 15); await pause(1500); photo('appel');
await pause(1500); assert(!fenetre());
adb(['emu', 'gsm', 'cancel', '5551234']);
await attendre('le blocage reprend après l’appel', () => fenetre() && !couvert(), 30); await pause(1500);

await attendre('page prête', async () => await js('document.readyState === "complete" && !!S.encours && S.encours.verrou && !!document.querySelector("[data-a=urgence]")'), 30);
// Le téléphone vient de redémarrer : tant qu'il est saturé, c'est Android qui annonce l'accueil en retard, et les délais ci-dessous ne mesurent plus Rhema.
for (let i = 0, libre = 0; i < 40 && libre < 2; i++) {
  const lire = () => sh('head -1 /proc/stat').trim().split(/\s+/).slice(1).map(Number), a = lire(); await pause(3000); const d = lire().map((x, k) => x - a[k]), repos = Math.round(100 * (d[3] + d[4]) / d.slice(0, 8).reduce((x, y) => x + y, 0));
  libre = repos >= 50 ? libre + 1 : 0; if (libre === 2 || i === 39) console.log(`(téléphone libre à ${repos} %, après ${(i + 1) * 3} s)`);
}
await attendre('le blocage a tenu pendant ce temps', () => fenetre() && !couvert(), 10);
// Trois fois : Android peut annoncer le téléphone en retard, après le retour à l'accueil. La dernière fois, on y reste un moment.
for (const reste of [800, 1200, 5000]) {
  await toucher('Appel d’urgence');
  await attendre('l’appel d’urgence ouvre le téléphone', () => !fenetre() && /dialer|contacts|phone/.test(devant()), 20);
  if (reste > 2500) await js('programmer()'); // réveille le verrou, comme un créneau qui sonnerait pendant l'appel
  await pause(reste); if (reste === 800) photo('urgence');
  if (reste > 2500) { assert(!fenetre() && /dialer|contacts|phone/.test(devant())); console.log('✓ le téléphone reste utilisable'); }
  touche(3); await attendre('sortir du téléphone ne libère pas le reste', () => fenetre() && !couvert(), 5);
  await pause(4000); assert(fenetre(), 'le blocage a lâché après coup');
}
await pause(62000);
await attendre('page prête', async () => await js('document.readyState === "complete" && !!S.encours && S.encours.verrou'), 30);
// Une vraie voix enregistrée, transcrite par le moteur embarqué. D'abord avec un mot sauté (« bonté »), puis entière.
const voixEnregistree = f => adb(['shell', `run-as ${APP} sh -c 'cat > files/micro.wav'`], { input: readFileSync(new URL(f, import.meta.url)) });
const verrouille = async () => JSON.parse(await js('Natif.etat()')).verrou;
assert.equal(await js('JSON.parse(Natif.etat()).moteur'), true, 'moteur embarqué indisponible');
await pause(2000); voixEnregistree('psaume117-mot-saute.wav'); await js('S.encours.etape = "lire"; VUES.lecture()'); await pause(1500);
await js('document.querySelector("#micro").click()');
await attendre('la voix est transcrite dans le téléphone', async () => await js('suivi.complet(0)'), 120);
await attendre('le mot sauté est repéré', async () => (await js('suivi.versets[1].lu.length - suivi.versets[1].lu.reduce((a, b) => a + b, 0) > 0 && motsManquants(suivi.versets[1]).join(" ")')).includes?.('bonté'), 60);
await pause(3000); assert(await verrouille() && fenetre()); console.log('✓ un mot sauté ne débloque pas :', await js('document.querySelector("#entendu").textContent')); photo('mot-saute');
await js('Rhema.natif("voix", { e: "final", t: "bonjour je ne lis pas la bible je parle d autre chose" })');
assert(await verrouille()); console.log('✓ parler d’autre chose ne débloque pas'); photo('lecture');
await js('document.querySelector("#micro").click()'); await pause(2500); voixEnregistree('psaume117.wav');
await js('document.querySelector("#micro").click()');
await attendre('lire le Psaume 117 débloque', async () => !await verrouille(), 120); await pause(1500); photo('debloque');
touche(3); await pause(3000); assert(!fenetre() && devant() !== APP); assert.match(sh('settings get global zen_mode'), /0/); console.log('✓ le téléphone est libre');
photo('libre');
// Lire à voix haute dans la Bible, sans blocage : la même voix, le chapitre entier sous les yeux.
sh(`am start -n ${APP}/.MainActivity`); await pause(2000); await js('location.hash = "#/bible/19/117"'); await attendre('(le psaume est ouvert)', async () => await js('!!document.querySelector("[data-b=moi]")'), 30);
{ const n = await js('S.lectures.length'); voixEnregistree('psaume117.wav'); await js('document.querySelector("[data-b=moi]").click()'); await attendre('lire dans la Bible : les mots s’allument', async () => await js('document.querySelectorAll(".verset .lu").length > 3'), 120); photo('lire-libre');
  await attendre('lire dans la Bible : le chapitre est fini et compté', async () => await js(`!!moi.s && moi.s.fini && S.lectures.length === ${n + 1} && !voix.active`), 120); assert(!await verrouille() && !fenetre() && await js('!S.encours')); console.log('✓ lire dans la Bible ne bloque rien'); }
await js('moi.arreter(); location.hash = "#/"'); touche(3); await pause(1500);
const alarme = sh(`dumpsys alarm`).includes(APP); assert(alarme); console.log('✓ le rendez-vous de demain est programmé');

await memeJour(); // au redémarrage, l'émulateur a repris son fuseau d'origine
// La lecture du jour est faite, puis l'heure est changée : le téléphone doit se bloquer de nouveau, depuis une autre appli.
if (PLAY) { sh(`appops set ${APP} SCHEDULE_EXACT_ALARM allow`); await pause(3000); sh(`am start -n ${APP}/.MainActivity`); await attendre('l’heure exacte est accordée', async () => JSON.parse(await js('Natif.etat()')).alarme === true, 30); }
const plus = k => { const [h, m] = sh('date +%H:%M').trim().split(':').map(Number), t = (h * 60 + m + k) % 1440; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
const regler = async h => { sh(`am start -n ${APP}/.MainActivity`); await pause(1500); await js('location.hash = "#/reglages"'); await pause(1500); await js(`(() => { const i = document.querySelector('[data-h] + input'); i.value = '${h}'; i.dispatchEvent(new Event('change')); })()`); await pause(800); };
let h2 = plus(2); await regler(h2);
assert.match(await js('annonceProchain()'), /aujourd’hui/); console.log('✓', await js('annonceProchain()'));
sh('am start -a android.settings.SETTINGS'); await pause(1500); assert(!fenetre());
await attendre(`heure changée à ${h2} après une lecture déjà faite : le blocage revient`, () => fenetre() && !couvert(), 200); photo('heure-changee');
await js('Natif.debloquer(S.encours.rdv)'); await attendre('libéré', () => !fenetre());
// Régler l'heure sur la minute en cours bloque tout de suite, au lieu d'attendre le lendemain.
await regler(plus(30)); assert(!fenetre());
while (+sh('date +%S') > 40) await pause(1000);
await regler(plus(0)); await attendre('heure réglée sur la minute en cours : blocage immédiat', () => fenetre() && !couvert(), 10);
await js('Natif.debloquer(S.encours.rdv)'); await attendre('libéré', () => !fenetre());

// Plusieurs créneaux dans la journée. Le deuxième sonne pendant la lecture du premier ; le troisième, plus tard, sur un téléphone libre.
while (+sh('date +%S') > 30) await pause(1000);
const [ca, cb, cc] = [1, 2, 4].map(plus);
sh(`am start -n ${APP}/.MainActivity`); await pause(1500);
await js(`S.rdvs = ${JSON.stringify([ca, cb, cc].map((h, i) => ({ id: 'c' + i, h, n: 1, j: [0, 1, 2, 3, 4, 5, 6] })))}; programmer()`);
touche(3); await pause(1500); assert(!fenetre());
await attendre(`premier créneau, ${ca}`, () => fenetre() && !couvert(), 100);
const rdvActif = async () => JSON.parse(await js('Natif.etat()')).rdv;
assert.equal(await rdvActif(), 'c0');
while (sh('date +%H:%M').trim() < cb) await pause(1000);
await pause(4000); assert.equal(await rdvActif(), 'c0'); console.log('✓ le deuxième créneau n’interrompt pas la lecture en cours');
await attendre('page prête', async () => await js('!!S.encours && S.encours.rdv === "c0"'), 20);
await js('S.encours.i = S.encours.ch.length; terminer()');
for (let i = 0; i < 12; i++) { const vu = couvert(); assert(!vu, 'entre deux créneaux : ' + vu); await pause(120); }
assert.equal(await rdvActif(), 'c1'); assert(await verrouille() && fenetre());
await attendre(`créneau de ${cb} : il commence juste après, sans libérer le téléphone`, async () => await js('!!S.encours && S.encours.rdv === "c1" && S.encours.verrou && location.hash === "#/lecture"')); photo('creneau-suivant');
await js('S.encours.i = S.encours.ch.length; terminer()'); await attendre('puis le téléphone se débloque', () => !fenetre());
await js('location.hash = "#/"'); try { await attendre('l’accueil montre les deux créneaux faits', async () => await js('document.querySelectorAll(".creneaux .fait").length') === 2); } catch (e) { console.log(await js('location.hash + " | passage " + passage + " | " + JSON.stringify(S.lectures.slice(-3)) + " | " + document.querySelector("#vue").innerText.slice(0, 400)')); throw e; } photo('creneaux-du-jour');
touche(3); await attendre(`troisième créneau, ${cc}`, () => fenetre() && !couvert(), 200); assert.equal(await rdvActif(), 'c2');
await js('Natif.sortir("c2")'); await attendre('la sortie de secours libère le téléphone', () => !fenetre());
await js(`S.rdvs = [{ id: 'r1', h: '${plus(-5)}', n: 1, j: [0, 1, 2, 3, 4, 5, 6] }]; programmer()`);

// Les messages de Rhema : à l'heure prévue sur un téléphone libre, jamais pendant le blocage, et effacés si la personne n'en veut plus.
const rappel = (texte, s) => js(`Natif.rappels(JSON.stringify([{ t: Date.now() + ${s * 1000}, titre: 'Rhema', texte: '${texte}', ref: '6.1.9', lire: 'Lire Josué 1.9' }]))`);
const affiche = texte => sh('dumpsys notification --noredact').split('Notification List')[1]?.split(/\n {2}\S/)[0].includes(texte);
await rappel('petit mot un', 8); touche(3);
await attendre('le message de Rhema arrive à l’heure', () => affiche('petit mot un'), 60); sh('cmd statusbar expand-notifications'); await pause(1500); photo('message-de-rhema'); assert(/actions=\{[^}]*Lire Josué 1\.9/s.test(sh('dumpsys notification --noredact'))); sh('cmd statusbar collapse');
sh(`am start -n ${APP}/.MainActivity --es verset 6.1.9`); await attendre('le message ouvre son verset dans la Bible', async () => await js('location.hash === "#/bible/6/1/9" && !!document.querySelector(".vise")'), 20);
await js('location.hash = "#/"'); await pause(500); assert.equal(await js('Natif.versetVoulu()'), '');
await js('Natif.essayer()'); await attendre('(essai de blocage)', () => fenetre() && !couvert(), 20);
await rappel('petit mot deux', 6); await pause(20000); assert(!affiche('petit mot deux')); console.log('✓ aucun message de Rhema pendant le blocage');
await js('Natif.debloquer("essai")'); await attendre('libéré', () => !fenetre());
await js('S.profil = { but: ["dieu"], ton: "doux", rappel: "creneaux", soir: true }; programmer()'); await pause(4000);
const prevus = () => JSON.parse((sh(`run-as ${APP} cat shared_prefs/rappels.xml`).match(/name="l">(.*?)<\/string>/s) || [])[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
assert(prevus().length >= 7 && prevus().every(x => /\n«\u00a0.+\u00a0»\n\S.* \d+\.\d+$|\n\n\S.* \d+\.\d+$/s.test(x.texte) && x.ref && x.lire)); console.log('✓ les messages des 7 prochains jours sont prêts :', prevus()[0].texte.replace(/\s+/g, ' '));
await js('S.profil = {}; programmer()'); await pause(2500); assert.equal(prevus().length, 0); console.log('✓ rappels coupés : plus aucun message prévu');

// Sa voix : téléchargée une seule fois depuis un serveur local, puis composée dans le téléphone.
const VOIX = new URL('../voix/', import.meta.url); let voixAbimee = true;
const serveurVoix = createServer((q, r) => {
  let b; try { b = readFileSync(new URL('.' + q.url, VOIX)); } catch { r.statusCode = 404; return r.end(); }
  if (voixAbimee && q.url.includes('duree')) { b = Buffer.from(b); b[1000] ^= 1; }
  const de = +(q.headers.range || '').match(/\d+/)?.[0] || 0; r.statusCode = de ? 206 : 200; r.end(b.subarray(de));
}).listen(8098);
adb(['reverse', 'tcp:8098', 'tcp:8098']); adb(['shell', `run-as ${APP} sh -c 'cat > files/maj-source.txt'`], { input: 'http://127.0.0.1:8098/' });
const voixRhema = async () => JSON.parse(await js('Natif.voixRhema()'));
assert.equal((await voixRhema()).possible, true, 'voix de Rhema indisponible'); assert.equal((await voixRhema()).prete, false);
await js('Natif.voixChercher()'); await attendre('un fichier de voix abîmé est refusé', async () => { const v = await voixRhema(); return v.etat === 'erreur' && !v.prete; }, 60);
voixAbimee = false; await js('Natif.voixChercher()'); await attendre('la voix de Rhema est téléchargée', async () => (await voixRhema()).prete, 120);
sh(`am start -n ${APP}/.MainActivity`); await pause(1500);
await js('S.guide = false; guide.taire()'); await pause(500); // elle ne parle que sur commande, pour mesurer
const espion = 'window.__v = []; parole.recu = (r => function (e, t) { __v.push([Date.now(), e, t]); return r.call(this, e, t); })(parole.recu); window.__b = []; Colombe.recu = (r => (e, t) => { __b.push([performance.now(), e, t]); r(e, t); })(Colombe.recu);'; // note tout ce que dit la voix ; à remettre si l'application repart
await js(espion + 'guide.dire("Coucou ! Moi, c’est Rhema. On lit ensemble ?", () => {})');
await attendre('Rhema parle avec sa voix', async () => await js('__v.some(x => x[1] === "fini") && !guide.fin'), 120);
{ // Son bec suit le son : Android dit où l'on en est, et deux annonces d'une même phrase doivent s'accorder.
  const b = await js('__b'), ecarts = b.map((x, i) => { const [ou, v, l] = x[2].split(' '); if (l || !i) return null; const [de] = b[i - 1][2].split(' '); return Math.round(+ou - (+de + (x[0] - b[i - 1][0]) * v)); }).filter(x => x !== null);
  assert(b.length && b.every(x => x[1] === 'bouche')); assert(b.some(x => /[t-z]/.test(x[2].split(' ')[2] || '')), 'aucun volume'); console.log('✓ le bec de Rhema suit le son,', b.length, 'annonces, écarts en ms :', ecarts.join(' ') || 'aucun', '| débuts :', b.filter(x => x[2].split(' ')[2]).map(x => x[2].split(' ')[0]).join(' ')); }
const duree = await js('__v.find(x => x[1] === "fini")[0] - __v.find(x => x[1] === "verset")[0]'); assert(duree > 1500 && duree < 60000, `durée ${duree}`);
assert.match(await js('Natif.journal()'), /Voix de Rhema : prête en/); assert.doesNotMatch(await js('Natif.journal()'), /Voix de Rhema impossible/); console.log('✓ elle a parlé', duree / 1000, 's :', JSON.stringify(await voixRhema()));
await js('__v = []; window.__t = Date.now(); guide.dire("Coucou ! Moi, c’est Rhema. On lit ensemble ?", () => {})'); await attendre('elle répète', async () => await js('__v.some(x => x[1] === "verset")'), 30);
const attente = await js('__v[0][0] - __t'); assert(attente < 4000, `elle répète après ${attente} ms`); console.log('✓ elle répète sans recalculer, après', attente, 'ms, roucoulement compris'); await js('guide.taire()');
await js('__v = []; guide.dire("Ta parole est une lampe à mes pieds, et une lumière sur mon sentier.", () => {})'); await attendre('(elle parle encore)', async () => await js('__v.some(x => x[1] === "verset")'), 30);
await js('__v = []; S.guide = true; location.hash = "#/versets"'); await attendre('page vide : elle parle d’elle-même, même si on lui coupe la parole', async () => await js('!!guide.fin && guide.bulle.textContent === "Arrêter" && __v.some(x => x[1] === "verset")'), 30); await js('__v = []; location.hash = "#/sujet/peur"'); await attendre('situation touchée : elle parle aussitôt, ses mots puis le texte', async () => await js('!!guide.fin && guide.mots.length > 150 && __v.some(x => x[1] === "verset")'), 60);
await js('guide.taire(); location.hash = "#/chercher/masturbation/tout"'); await attendre('sujet intime cherché : elle parle aussi', async () => await js('!!guide.fin && !!document.querySelector("#res .liste a.ligne")'), 60);
await js('guide.taire(); __v = []; document.querySelector("#res .liste a.ligne").click()'); await attendre('verset touché : il s’ouvre et elle le lit, lui seul', async () => await js('location.hash.startsWith("#/bible/") && !parole.suite && __v.filter(x => x[1] === "fini").length === 1'), 120);
// L'écoute de la Bible : avancer, répéter en boucle, et le minuteur.
await js('S.guide = false; __v = []; parole.voulu = { r: "19.117" }; location.hash = "#/bible/19/117"'); await attendre('elle lit le chapitre', async () => await js('__v.some(x => x[1] === "verset")'), 60);
await js('__v = []; document.querySelector("[data-e=\\"vers+\\"]").click()'); await attendre('verset suivant', async () => await js('parole.i === 1 && __v.some(x => x[1] === "verset")'), 60);
await js('__v = []; parole.repeter("verset")'); await attendre('un verset en boucle', async () => await js('parole.i === 1 && parole.suite.boucle === "verset" && __v.filter(x => x[1] === "fini").length >= 2'), 120);
await js('parole.minuter(1000)'); await attendre('le minuteur arrête l’écoute', async () => await js('!parole.suite && document.querySelector("#lecteur").hidden'), 60);
{ const n = await js('__v.length'); await pause(5000); assert.equal(await js('__v.length'), n); console.log('✓ et elle ne reprend pas'); }
// Écran éteint : elle continue d'un chapitre à l'autre, et les boutons des écouteurs commandent.
const lecteur = () => /Lecteur[^]*?isForeground=true/.test(sh(`dumpsys activity services ${APP}/.Lecteur`)), media = k => { // le chemin des écouteurs : « input keyevent » attendrait une fenêtre, et il n'y en a pas
    try { sh(`cmd media_session dispatch ${k}`); } catch (e) {
      if (!/packageName may not be empty/.test(e.message + e.stderr)) throw e; // défaut d'Android 12 : la commande échoue avant l'envoi. On appuie sur la touche du téléphone simulé.
      const c = k === 'next' ? 163 : 164, d = (sh('getevent -p').split(/add device/).find(x => new RegExp(`\\b00${c.toString(16)}\\b`).test(x)) || '').match(/\/dev\/input\/event\d+/); console.log('(touche d’écouteurs)', k, d && d[0]);
      if (d) sh([1, 0].map(v => `sendevent ${d[0]} 1 ${c} ${v}; sendevent ${d[0]} 0 0 0`).join('; ')); else adb(['emu', 'event', 'send', `EV_KEY:${c}:1`, 'EV_SYN:0:0', `EV_KEY:${c}:0`, 'EV_SYN:0:0']);
    }
  },
  eteint = () => /mWakefulness=(Asleep|Dozing)/.test(sh('dumpsys power | grep mWakefulness='));
await attendre('le service d’écoute s’arrête avec elle', () => !lecteur(), 20);
await adbd('root'); // pour appuyer sur une touche et arrêter l'application ; rendu plus bas
await js('__v = []; parole.voulu = { r: "19.117" }; location.hash = "#/"; setTimeout(() => { parole.voulu = { r: "19.117" }; location.hash = "#/bible/19/117"; }, 500)'); await attendre('le service d’écoute démarre', async () => lecteur() && await js('__v.some(x => x[1] === "verset")'), 60);
touche(223); await attendre('(écran éteint)', eteint, 20);
await attendre('écran éteint : elle passe au chapitre suivant', async () => await js('!!parole.suite && parole.suite.c === 118 && parole.i >= 2'), 180); assert(eteint(), 'l’écran s’est rallumé');
media('pause'); await attendre('écouteurs : pause', async () => await js('!!parole.suite && !parole.joue'), 20); { const n = await js('__v.length'); await pause(5000); assert.equal(await js('__v.length'), n); }
{ const i = await js('parole.i'); media('play'); await attendre('écouteurs : reprise', async () => await js('parole.joue && __v[__v.length - 1][1] === "verset"'), 60); await js('__v = []'); media('next'); await attendre('écouteurs : verset suivant', async () => await js(`parole.i > ${i} && __v.some(x => x[1] === "verset")`), 60); }
assert(eteint(), 'l’écran s’est rallumé'); touche(224); await pause(1000); sh('wm dismiss-keyguard'); await pause(1000);
await js('parole.arreter()'); await attendre('fin de l’écoute : plus de service', () => !lecteur(), 20);
// Les animations du téléphone sont coupées pendant ces essais : elle parle sans bouger. Une fois remises, elle bouge.
{ let vue = ''; const elle = async (quoi, f) => { await js('S.guide = true; location.hash = "#/sujet/peur"'); try { await attendre(quoi, async () => { vue = await js('JSON.stringify({ ...Colombe.etat(), vit: !!document.querySelector(".colombe.vit canvas"), image: document.querySelector(".colombe img")?.naturalWidth > 0, calme: matchMedia("(prefers-reduced-motion: reduce)").matches, cache: document.hidden })'); const e = JSON.parse(vue); return e.image && e.parle === 'guide' && f(e); }, 30); } finally { console.log('  ', vue); } };
  await elle('animations coupées : Rhema parle sans bouger', e => e.calme && !e.vit && !e.marche); await js('guide.taire(); S.guide = false; sauver(); location.hash = "#/"'); await pause(1000);
  sh('settings put global animator_duration_scale 1'); touche(3); await pause(2000); sh(`kill ${sh(`pidof ${APP}`).trim()}`); await pause(3000); sh(`am start -n ${APP}/.MainActivity`); // le moteur web lit ce réglage à son démarrage
  await attendre('(l’application repart)', async () => await js('!!window.Colombe || typeof Colombe !== "undefined"'), 40); await pause(1500);
  await elle('Rhema bouge en parlant, ou reste une image', e => !e.calme && (e.vit && e.marche || e.panne)); photo('colombe'); await js('guide.taire(); ' + espion); sh('settings put global animator_duration_scale 0'); await adbd('unroot'); }
await js('S.guide = false; location.hash = "#/"'); await pause(1000);
await js('__v = []; Natif.lire(JSON.stringify(["Louez l’Éternel, vous toutes les nations.", "", "Louez l’Éternel !"]), 1.25)');
if (!(await voixRhema()).lente) await attendre('elle lit les versets l’un après l’autre', async () => (await js('__v.map(x => x[1] + x[2]).join(" ")')) === 'verset0 fini0 verset1 fini1 verset2 fini2', 120);
await js('__v = []; Natif.lire(JSON.stringify(Array(8).fill("Ta parole est une lampe à mes pieds, et une lumière sur mon sentier.")), 1)'); await attendre('(elle commence)', async () => await js('__v.length > 0'), 60);
await js('Natif.seTaire()'); await pause(1000); const tu = await js('__v.length'); await pause(9000); assert.equal(await js('__v.length'), tu); console.log('✓ elle se tait aussitôt');
for (const c of ['cmd audio set-ringer-mode SILENT', 'cmd notification set_dnd alarms']) try { sh(c); } catch (e) { console.log('(sans', c + ')'); }
console.log('(sonnerie coupée)', sh('dumpsys audio | grep -iE -m3 "ringer mode|mode \\(external"').trim().replace(/\s+/g, ' '), '| zen', sh('settings get global zen_mode').trim());
await js('S.guide = true; sauver(); location.hash = "#/"; setTimeout(() => location.reload(), 200)'); await pause(2000);
await attendre('à l’ouverture, elle parle d’elle-même, même en silencieux', async () => await js('!!guide.fin && document.querySelector("[data-r=ecouter]").textContent === "Arrêter"'), 30);
try { sh('cmd notification set_dnd off'); sh('cmd audio set-ringer-mode NORMAL'); } catch (_) {}
await js('guide.taire(); Natif.voixVouloir(false)'); await attendre('sa voix peut être retirée', async () => !(await voixRhema()).prete && !/voix-voix1/.test(sh(`run-as ${APP} ls no_backup`)), 20);
serveurVoix.close(); sh(`run-as ${APP} rm files/maj-source.txt`);
console.log('Journal du téléphone :\n' + await js('Natif.journal()'));

if (PLAY) { console.log('Version Play Store : tout passe'); process.exit(0); }

// Mise à jour par l'application elle-même, depuis un serveur local.
// La même mise à jour, signée par une nouvelle clé qui prend la suite de l'ancienne, puis par la clé d'un imposteur.
const signer = nom => {
  const o = { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] };
  execFileSync('keytool', ['-genkeypair', '-keystore', `${nom}.p12`, '-storetype', 'PKCS12', '-storepass', 'essai123', '-alias', 'rhema', '-keyalg', 'RSA', '-keysize', '3072', '-validity', '9000', '-dname', `CN=${nom}`], o);
  execFileSync('sh', [new URL('../signer.sh', import.meta.url).pathname, process.argv[3], `${nom}.apk`], { ...o, env: { ...process.env, RHEMA_CLE: 'essai123:' + readFileSync(`${nom}.p12`, 'base64') } });
  return `${nom}.apk`;
};
const nouvelleCle = signer('nouvelle'), imposteur = signer('imposteur');
let MAJ = readFileSync(process.argv[3]); const code = () => +sh(`dumpsys package ${APP}`).match(/versionCode=(\d+)/)[1], avant = code();
let empreinte = 'faux';
const serveur = createServer((q, r) => {
  if (q.url === '/version.json') return r.end(JSON.stringify({ code: avant + 1, nom: 'essai-maj', moteur: 'canary-1', complete: { fichier: 'complete.apk', taille: 1, sha256: '' }, legere: { fichier: 'legere.apk', taille: MAJ.length, sha256: empreinte } }));
  const de = +(q.headers.range || '').match(/\d+/)?.[0] || 0;
  if (q.url !== '/legere.apk') { r.statusCode = 404; return r.end(); }
  r.statusCode = de ? 206 : 200; r.end(MAJ.subarray(de));
}).listen(8099);
adb(['reverse', 'tcp:8099', 'tcp:8099']);
adb(['shell', `run-as ${APP} sh -c 'cat > files/maj-source.txt'`], { input: 'http://127.0.0.1:8099/' });
await attendre('le moteur d’écoute est rangé à part', () => /complet/.test(sh(`run-as ${APP} ls no_backup/moteur-canary-1`)), 60);
sh(`appops set ${APP} REQUEST_INSTALL_PACKAGES allow`);
sh(`am start -n ${APP}/.MainActivity`); await pause(1500); await js('location.hash = "#/reglages"');
await attendre('la page Réglages reste affichée', async () => await js('!!document.querySelector("#maj-b")'), 10);
const bouton = () => js('document.querySelector("#maj-b").textContent');
await js('document.querySelector("#maj-b").click()');
await attendre('un fichier modifié en route est refusé', async () => JSON.parse(await js('Natif.maj()')).etat === 'erreur' && !JSON.parse(await js('Natif.maj()')).prete, 60);
empreinte = createHash('sha256').update(MAJ).digest('hex');
if (+sh('getprop ro.build.version.sdk') >= 31) {
  touche(3); await pause(3000);
  // Seule, la mise à jour attend le Wi-Fi. Sur un émulateur, Android ne valide pas toujours ce Wi-Fi et reste sur les données mobiles : on les coupe, comme chez quelqu'un qui est en Wi-Fi.
  const reseau = () => { const d = sh('dumpsys connectivity'), n = (d.match(/Active default network: (\d+)/) || [])[1]; return (d.match(new RegExp(`network\\{${n}\\}.*?ni\\{(\\w+)`)) || [])[1] || 'aucun'; };
  console.log('(réseau avant)', reseau()); sh('svc data disable; svc wifi enable');
  for (let i = 0; i < 40 && reseau() !== 'WIFI'; i++) { if (i === 15) { sh('svc wifi disable'); await pause(2000); sh('svc wifi enable'); } await pause(1000); }
  console.log('(réseau pour la mise à jour)', reseau());
  // Android fait cette vérification deux fois par jour. Ici on la demande ; s'il ne la lance pas, ou sans réseau, on relève pourquoi et on la redemande, comme le ferait la suivante.
  const verifier = () => { try { return sh(`cmd jobscheduler run -f ${APP} 1 2>&1`).trim(); } catch (e) { return `refusée : ${e.stdout || ''}${e.stderr || e.message}`.trim(); } };
  let demande = Date.now(); console.log('(vérification demandée)', verifier());
  await attendre('la mise à jour s’installe seule, sans ouvrir l’application', () => {
    if (code() === avant + 1) return true;
    if (Date.now() - demande > 35000) {
      console.log(sh(`logcat -d -v time -s Rhema:* | tail -5; dumpsys jobscheduler ${APP} | grep -E "JOB #|Required constraints|Satisfied constraints|Unsatisfied constraints|Ready:|Stop|START|Last successful" | head -30; dumpsys connectivity | grep -E "Active default network|NetworkAgentInfo" | cut -c1-300 | head -4`));
      demande = Date.now(); console.log('(vérification redemandée)', verifier());
    }
  }, 120);
  sh('svc data enable');
  // Retour à l'ancienne version, puis mise à jour voulue, par le bouton.
  adb(['install', '-r', '-d', process.argv[2]]); await pause(4000); assert.equal(code(), avant);
  sh(`appops set ${APP} REQUEST_INSTALL_PACKAGES allow`); sh(`am start -n ${APP}/.MainActivity`);
  await attendre('la mise à jour est proposée', async () => { await js('location.hash = "#/reglages"'); return /installer/i.test(await bouton()); }, 40);
  // Celle-ci change de clé : l'application la télécharge de nouveau.
  MAJ = readFileSync(nouvelleCle); empreinte = createHash('sha256').update(MAJ).digest('hex'); sh(`run-as ${APP} rm no_backup/maj.apk`);
  await pause(45000); // Android ne laisse pas deux mises à jour silencieuses se suivre à moins de 30 secondes
  await js('setTimeout(() => document.querySelector("#maj-b").click()), 1'); // l'installation peut fermer l'application avant la réponse
  await attendre('la mise à jour demandée s’installe, avec la nouvelle clé', () => code() === avant + 1, 90);
} else {
  await js('document.querySelector("#maj-b").click()');
  await attendre('Android demande de confirmer la mise à jour', () => /packageinstaller/.test(devant()), 90); await pause(1000); photo('maj-confirmation');
  touche(4); await pause(1500); assert.equal(code(), avant); sh(`am start -n ${APP}/.MainActivity`); await pause(1500); console.log('✓ annulée, elle reste proposée :', await bouton());
  adb(['install', '-r', nouvelleCle]); console.log('✓ la nouvelle clé prend la suite de l’ancienne');
}
for (const [quoi, apk] of [['l’ancienne clé publique', process.argv[3]], ['la clé d’un imposteur', imposteur]]) {
  let refus = '';
  for (let i = 0; i < 3; i++) {
    refus = ''; try { adb(['install', '-r', apk]); } catch (e) { refus = e.message + e.stderr + e.stdout; }
    // Android 11 plante parfois de lui-même après une installation (RoleControllerService, sans rapport avec Rhema) : il n'a alors rien répondu. On attend son retour et on repose la question.
    if (!/Broken pipe|Can't find service|DeadSystem|DeadObject/.test(refus)) break;
    console.log('(Android a redémarré pendant l’installation, on recommence)'); await pause(5000);
    await attendre('(Android est revenu)', () => sh('getprop sys.boot_completed').trim() === '1' && /package:/.test(sh(`pm path ${APP}`)), 120); await pause(10000);
  }
  assert.match(refus, /INSTALL_FAILED_UPDATE_INCOMPATIBLE|signatures do not match/); console.log(`✓ une mise à jour signée par ${quoi} est refusée`);
}
serveur.close(); await pause(4000);
assert.match(sh(`run-as ${APP} cat files/etat.json`), /"nom":"Test"/); assert(sh('dumpsys alarm').includes(APP)); console.log('✓ notes et rendez-vous gardés');
sh(`am start -n ${APP}/.MainActivity`);
await attendre('la nouvelle version s’ouvre', async () => JSON.parse(await js('Natif.maj()')).version === 'essai-maj', 40);
voixEnregistree('psaume117.wav'); await js('Natif.essayer()');
await attendre('après la mise à jour, le blocage tient toujours', () => fenetre() && !couvert(), 30);
await attendre('page prête', async () => await js('!!S.encours && S.encours.verrou'), 20);
await js('S.encours.etape = "lire"; VUES.lecture()'); await pause(1500); await js('document.querySelector("#micro").click()');
await attendre('et la lecture est entendue avec le moteur déjà rangé', async () => !await verrouille(), 120);

// Blocage total : Rhema propriétaire de l'appareil (mode kiosque d'Android).
console.log(sh(`dpm set-device-owner ${APP}/.Proprietaire`).trim());
sh(`am start -n ${APP}/.MainActivity`); await pause(1500); await js('Natif.essayer()');
await attendre('blocage total : Android verrouille l’appareil sur Rhema', () => kiosque() === 'LOCKED' && fenetre());
touche(3); touche(187); await pause(1000); assert.equal(devant(), APP); assert.equal(kiosque(), 'LOCKED'); console.log('✓ blocage total : Accueil et applis récentes sont sans effet'); photo('kiosque');
await js('Natif.debloquer("essai")');
await attendre('blocage total : libéré après la lecture', () => kiosque() === 'NONE' && !fenetre());
