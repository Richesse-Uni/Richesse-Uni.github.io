// Vérifie le blocage sur un vrai Android (émulateur) : node rhema-android/tests/blocage-emulateur.mjs app-debug.apk
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert';

const APP = 'io.github.richesseuni.rhema', DOSSIER = process.env.CAPTURES || 'captures';
mkdirSync(DOSSIER, { recursive: true });
const adb = (args, o = {}) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 64e6, stdio: ['pipe', 'pipe', 'pipe'], ...o });
const sh = c => adb(['shell', c]);
const pause = ms => new Promise(r => setTimeout(r, ms));
const touche = k => sh(`input keyevent ${k}`);
const devant = () => (sh('dumpsys activity activities').match(/(?:topResumedActivity|mResumedActivity|ResumedActivity)[:=].*?\s([\w.]+)\/[\w.]+/) || [])[1] || '';
// Le voile est la seule fenêtre de type 2038 (superposition) de l'application.
const voile = () => sh('dumpsys window windows').split(/\n(?=\s*Window #)/).some(w => w.includes(APP) && /ty=(APPLICATION_OVERLAY|2038)/.test(w) && /isVisible=true|isOnScreen=true/.test(w));
const bloque = () => devant() === APP || voile();
let n = 0;
const photo = nom => writeFileSync(`${DOSSIER}/${String(++n).padStart(2, '0')}-${nom}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 64e6 }));
function diagnostic() {
  console.log(sh('logcat -d -v time -s Rhema:* ActivityTaskManager:* | tail -40'));
  console.log(sh('dumpsys window | grep -E "mCurrentFocus|mFocusedApp"'));
  console.log(sh('dumpsys activity activities | grep -E "ResumedActivity|state=|\\* Task"'));
  sh('dumpsys window windows').split(/\n(?=\s*Window #)/).filter(w => w.includes(APP)).forEach(w => console.log(w.split('\n').filter(l => /Window #|ty=|isVisible|isOnScreen|mForceHide|mPolicyVis|mHidden/.test(l)).join('\n')));
}
async function attendre(quoi, f, s = 15) {
  const fin = Date.now() + s * 1000;
  for (;;) {
    let ok = false; try { ok = await f(); } catch (e) { if (Date.now() > fin) throw e; }
    if (ok) { console.log('✓', quoi); return; }
    if (Date.now() > fin) { photo('echec'); console.log('devant =', devant(), 'voile =', voile()); diagnostic(); throw new Error('Échec : ' + quoi); }
    await pause(500);
  }
}
function ecran() {
  sh('uiautomator dump /sdcard/u.xml');
  return sh('cat /sdcard/u.xml').replace(/&#(\d+);/g, (_, c) => String.fromCodePoint(+c));
}
async function toucher(texte) {
  let m, x;
  for (let i = 0; i < 8 && !m; i++) {
    x = ecran();
    // Bulle d'Android au premier plein écran : on la ferme comme le ferait l'utilisateur.
    if (texte !== 'Got it' && x.includes('text="Got it"')) { await toucher('Got it'); await pause(1500); continue; }
    m = x.match(new RegExp(`(?:text|content-desc)="${texte}"[^>]*bounds="\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]"`));
    if (!m) await pause(1500);
  }
  const vus = [...x.matchAll(/(?:text|content-desc)="([^"]+)"/g)].map(y => y[1]);
  console.log('  à l’écran :', vus.join(' | ').slice(0, 500));
  assert(m, `« ${texte} » absent de l'écran`);
  sh(`input tap ${(+m[1] + +m[3]) >> 1} ${(+m[2] + +m[4]) >> 1}`);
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
}

await demarrage();
adb(['install', '-r', '-g', process.argv[2]]);
sh(`appops set ${APP} SYSTEM_ALERT_WINDOW allow`);
const [h, m] = sh('date +%H:%M').trim().split(':').map(Number), t = h * 60 + m + 2;
assert(t < 1439, 'trop près de minuit');
const heure = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
const etat = { nom: 'Test', pret: true, arme: true, voixOk: true, rdvs: [{ id: 'r1', h: heure, n: 1, j: [0, 1, 2, 3, 4, 5, 6] }], pos: [19, 117] };
adb(['shell', `run-as ${APP} sh -c 'mkdir -p files && cat > files/etat.json'`], { input: JSON.stringify(etat) });
sh(`am start -n ${APP}/.MainActivity`);
await attendre('l’application s’ouvre', async () => (await js('S.nom + location.hash')).startsWith('Test'), 40);
photo('accueil');
await attendre('le blocage est resté armé', async () => (await js('S.arme')) === true);
touche(3);
await attendre('avant l’heure, le téléphone est libre', () => devant() !== APP && !voile());

await attendre(`à ${heure}, la lecture s’impose toute seule`, () => devant() === APP, 200);
await pause(2500); photo('verrou');
touche(4); await pause(1000); assert.equal(devant(), APP); console.log('✓ le bouton Retour ne sort pas');
// Rien d'autre ne doit rester utilisable : à chaque évasion, le voile ou la lecture reviennent, et y restent.
async function evasion(nom, action) {
  action(); await pause(800); await attendre(`${nom} : l'écran est repris`, bloque, 8); photo(nom.replace(/\W+/g, '-'));
  await attendre(`${nom} : la lecture revient devant`, () => devant() === APP && !voile(), 15);
}
await evasion('Accueil', () => touche(3));
await evasion('Applis récentes', () => touche(187));
await evasion('Réglages', () => sh('am start -a android.settings.SETTINGS'));
await evasion('Fiche de l’appli', () => sh(`am start -a android.settings.APPLICATION_DETAILS_SETTINGS -d package:${APP}`));
await evasion('Autorisation de superposition', () => sh(`am start -a android.settings.action.MANAGE_OVERLAY_PERMISSION -d package:${APP}`));

adb(['root']); await pause(3000); adb(['wait-for-device']);
sh(`kill -9 $(pidof ${APP})`);
await attendre('processus tué : le blocage revient', () => devant() === APP && sh(`pidof ${APP}`).trim(), 60);

adb(['reboot']); await pause(8000); await demarrage();
await attendre('après redémarrage : toujours bloqué', bloque, 90);
await attendre('après redémarrage : la lecture est devant', () => devant() === APP, 30); photo('apres-redemarrage');

adb(['emu', 'gsm', 'call', '5551234']); await pause(4000); photo('appel');
touche(3); await pause(3000); assert(!bloque(), 'l’appel doit rester accessible'); console.log('✓ un appel entrant n’est pas recouvert');
adb(['emu', 'gsm', 'cancel', '5551234']);
await attendre('le blocage reprend après l’appel', () => devant() === APP, 30); await pause(3000);

await toucher('Appel d’urgence');
await attendre('l’appel d’urgence ouvre le téléphone', () => !voile() && /dialer|contacts|phone/.test(devant()), 20); photo('urgence');
await attendre('au bout d’une minute, le blocage reprend', () => devant() === APP, 80);
await attendre('page prête', async () => await js('document.readyState === "complete" && !!S.encours && S.encours.verrou'), 30);
await pause(2000); await js('voix.possible = () => true; S.encours.etape = "lire"; VUES.lecture()'); await pause(1500);
await js('document.querySelector("#micro").click()'); await pause(1500);
await js('Rhema.natif("voix", { e: "final", t: "bonjour je ne lis pas la bible je parle d autre chose" })');
assert(JSON.parse(await js('Natif.etat()')).verrou); console.log('✓ parler d’autre chose ne débloque pas'); photo('lecture');
await js('chapitre(19, 117).then(vs => vs.forEach(t => Rhema.natif("voix", { e: "final", t: t.toLowerCase() })))');
await attendre('lire le Psaume 117 débloque', async () => !JSON.parse(await js('Natif.etat()')).verrou); await pause(1500); photo('debloque');
touche(3); await pause(5000); assert(!bloque()); console.log('✓ le téléphone est libre');
photo('libre');
const alarme = sh(`dumpsys alarm`).includes(APP); assert(alarme); console.log('✓ le rendez-vous de demain est programmé');
