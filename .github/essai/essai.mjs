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
    if (i > 2 || !/device offline|no devices/.test(e.message)) throw e;
    console.log('(liaison adb perdue, nouvel essai)', args.join(' ').slice(0, 60)); execFileSync('adb', ['wait-for-device'], { timeout: 60000 });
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
  return ratees.length <= 2 ? '' : 'autre chose que l’écran de nuit : ' + ratees.map(([x, y]) => `${x},${y}=${[...b.subarray(o + (y * l + x) * 4, o + (y * l + x) * 4 + 3)].join('/')}`).join(' '); // l'encoche de l'appareil peut masquer un point ou deux
}
process.on('uncaughtException', e => { console.log(e.stack); diagnostic(); process.exit(1); }); // toujours un relevé, quel que soit l'échec
let n = 0;
const photo = nom => writeFileSync(`${DOSSIER}/${String(++n).padStart(2, '0')}-${nom}.png`, adb(['exec-out', 'screencap', '-p'], { encoding: null }));
// Le journal d'Android, recopié au fur et à mesure : il reste lisible même si le téléphone disparaît.
const journal = () => { const f = openSync(`${DOSSIER}/logcat.txt`, 'a'); spawn('adb', ['logcat', '-v', 'time'], { stdio: ['ignore', f, f], detached: true }).unref(); };
function diagnostic() {
  try { console.log(execFileSync('sh', ['-c', `df -h / | tail -1; free -m | head -2; ps -eo pid,stat,%cpu,%mem,etime,args --sort=-%cpu | cut -c1-120 | head -6; tail -n 150 ${DOSSIER}/logcat.txt | cut -c1-240`], { encoding: 'utf8' })); } catch (e) { console.log(e.message); }
  const voir = c => { try { return adb(['shell', c], { timeout: 20000 }).trim(); } catch (e) { return `(${c.slice(0, 40)} : ${e.code || e.status} ${e.stderr || ''})`; } };
  console.log(voir('uptime; top -b -n 1 -m 12 -o PID,%CPU,%MEM,S,ARGS'));
  console.log(voir('logcat -d -v time -s Rhema:* ActivityTaskManager:* | tail -40'));
  console.log(voir('logcat -d -v time "*:W" | grep -iE "anr|chromium|WebView|InputDispatcher|lowmemory|lmkd|FATAL|died|Watchdog|SurfaceFlinger|rhema" | tail -60'));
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
if (+sh('date +%H') >= 22) { // les créneaux de l'essai doivent tenir dans la même journée : on change de fuseau horaire
  adb(['root']); await pause(3000); adb(['wait-for-device']);
  sh('settings put global auto_time_zone 0'); sh('service call alarm 3 s16 America/New_York'); await pause(2000);
  adb(['unroot']); await pause(3000); adb(['wait-for-device']); console.log('(fuseau horaire de l’essai)', sh('date').trim());
}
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

await js('Natif.essayer()'); await attendre('bloqué', () => fenetre(), 30); await pause(3000);
const etats = () => sh("logcat -d -v time -s Rhema:* | tail -25");
let rates = 0;
for (let i = 1; i <= 14; i++) {
  await attendre('bouton', async () => await js('!!document.querySelector("[data-a=urgence]")'), 30);
  await toucher('Appel d’urgence');
  try { await attendre('téléphone ouvert ' + i, () => !fenetre() && /dialer|contacts|phone/.test(devant()), 20); } catch (e) { rates++; console.log('RATÉ ouverture', i, e.message); console.log(etats()); continue; }
  if (i % 2) await js('programmer()');
  const t0 = Date.now(); let ko = '';
  while (Date.now() - t0 < 6000 && !ko) { const f = fenetre(), d = devant(); if (f || !/dialer|contacts|phone/.test(d)) ko = `${Date.now() - t0} ms fenetre=${f} devant=${d}`; await pause(150); }
  if (ko) { rates++; await pause(1500); console.log('RATÉ', i, ko, '| 1,5 s après : fenetre=', fenetre(), 'devant=', devant()); console.log(etats()); }
  touche(3); try { await attendre('recouvert ' + i, () => fenetre() && !couvert(), 8); } catch (e) { console.log('RATÉ retour', i); console.log(etats()); rates++; }
  await pause([300, 1500, 4000][i % 3]);
}
console.log('BILAN ratés', rates, 'sur 14'); process.exit(rates ? 1 : 0);
