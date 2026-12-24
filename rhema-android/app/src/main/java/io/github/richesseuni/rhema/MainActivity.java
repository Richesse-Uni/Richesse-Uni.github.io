package io.github.richesseuni.rhema;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.ActivityManager;
import android.app.NotificationManager;
import android.app.admin.DevicePolicyManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.os.SystemClock;
import android.provider.Settings;
import android.speech.SpeechRecognizer;
import android.telecom.TelecomManager;
import android.util.Log;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/** Affiche l'interface (assets/www) et lui prête les fonctions du téléphone. */
public class MainActivity extends Activity {
    private static final String ORIGINE = "https://rhema.local/";
    private static final int MICRO = 1, NOTIF = 2, IMPORT = 3, EXPORT = 4;

    /** Vrai quand la lecture est réellement à l'écran. */
    static volatile boolean devant;
    /** Moment où la fenêtre a perdu le focus, ou la première place ; 0 si elle l'a. */
    private static volatile long sansFocus, detronee;
    private static MainActivity courante;

    private WebView web;
    private Voix voix;
    private ValueCallback<Uri[]> choix;
    private String aExporter;

    /** Dans les applis récentes, Android laisse parfois la lecture « active » alors qu'elle n'est plus utilisée. */
    static boolean delaissee() {
        long t = SystemClock.elapsedRealtime();
        return devant && (sansFocus != 0 && t - sansFocus > 2000 || detronee != 0 && t - detronee > 1000);
    }

    @Override
    public void onTopResumedActivityChanged(boolean premiere) { // Android 10 et plus
        detronee = premiere ? 0 : SystemClock.elapsedRealtime();
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        sansFocus = focus ? 0 : SystemClock.elapsedRealtime();
    }

    static void signaler(String type) {
        MainActivity a = courante;
        if (a != null) a.runOnUiThread(() -> { a.envoyer(type, null); a.plein(); });
    }

    @Override
    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        courante = this;
        voix = new Voix(this, (e, t) -> {
            try {
                envoyer("voix", new JSONObject().put("e", e).put("t", t));
            } catch (JSONException x) {
                Log.e(Etat.TAG, "voix", x);
            }
        });
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true); // tests
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.nuit));
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.addJavascriptInterface(new Pont(), "Natif"); // seules les pages embarquées sont chargées ici
        web.setWebViewClient(new Pages());
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (choix != null) choix.onReceiveValue(null);
                choix = cb;
                if (!lancer(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), IMPORT)) {
                    choix = null;
                    return false;
                }
                return true;
            }
        });
        setContentView(web);
        web.loadUrl(ORIGINE + "index.html");
    }

    @Override
    protected void onResume() {
        super.onResume();
        devant = true;
        BlocageService.reveiller();
        plein();
        envoyer("etat", null);
    }

    @Override
    protected void onPause() {
        devant = false;
        voix.arreter();
        envoyer("pause", null);
        BlocageService.reveiller();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        voix.arreter();
        if (courante == this) courante = null;
        web.destroy();
        super.onDestroy();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        web.evaluateJavascript("window.Rhema ? Rhema.retour() : false", r -> {
            if (!"true".equals(r) && !Etat.verrou(this)) moveTaskToBack(true);
        });
    }

    /** Plein écran pendant le blocage ; mode kiosque si l'appli est propriétaire de l'appareil. */
    @SuppressWarnings("deprecation")
    private void plein() {
        boolean v = Etat.verrou(this);
        web.setSystemUiVisibility(v ? View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY : 0);
        DevicePolicyManager d = getSystemService(DevicePolicyManager.class);
        if (!d.isDeviceOwnerApp(getPackageName())) return;
        boolean kiosque = getSystemService(ActivityManager.class).getLockTaskModeState() == ActivityManager.LOCK_TASK_MODE_LOCKED;
        if (v && !kiosque && devant) {
            List<String> permis = new ArrayList<>();
            permis.add(getPackageName());
            String tel = getSystemService(TelecomManager.class).getDefaultDialerPackage();
            if (tel != null) permis.add(tel);
            d.setLockTaskPackages(new ComponentName(this, Proprietaire.class), permis.toArray(new String[0]));
            startLockTask();
        } else if (!v && kiosque) {
            stopLockTask();
        }
    }

    private void envoyer(String type, JSONObject d) {
        web.evaluateJavascript("window.Rhema && Rhema.natif(" + JSONObject.quote(type) + "," + (d == null ? "null" : d.toString()) + ")", null);
    }

    private boolean lancer(Intent i, int code) {
        try {
            if (code == 0) startActivity(i); else startActivityForResult(i, code);
            return true;
        } catch (ActivityNotFoundException e) {
            Log.w(Etat.TAG, "Écran introuvable : " + i, e);
            return false;
        }
    }

    private boolean micro() {
        return checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
    }

    private void fiche() {
        lancer(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())), 0);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] p, int[] r) {
        boolean ok = r.length > 0 && r[0] == PackageManager.PERMISSION_GRANTED;
        // Refusé deux fois : Android n'affiche plus la question, il faut passer par la fiche de l'appli.
        if (!ok && p.length > 0 && !shouldShowRequestPermissionRationale(p[0]) && !Etat.verrou(this)) fiche();
        if (code == MICRO) BlocageService.suspendre(0);
        envoyer("etat", null);
    }

    @Override
    protected void onActivityResult(int code, int resultat, Intent d) {
        Uri u = resultat == RESULT_OK && d != null ? d.getData() : null;
        if (code == IMPORT && choix != null) {
            choix.onReceiveValue(u == null ? null : new Uri[]{u});
            choix = null;
        } else if (code == EXPORT && u != null && aExporter != null) {
            try (OutputStream s = getContentResolver().openOutputStream(u)) {
                s.write(aExporter.getBytes(StandardCharsets.UTF_8));
            } catch (IOException e) {
                Log.e(Etat.TAG, "Copie impossible", e);
            }
            aExporter = null;
        }
    }

    /** Sert les fichiers embarqués ; tout le reste s'ouvre dans le navigateur. */
    private final class Pages extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) {
            Uri u = q.getUrl();
            if (!u.toString().startsWith(ORIGINE)) return null;
            String f = u.getPath().substring(1);
            try {
                return new WebResourceResponse(type(f), "utf-8", getAssets().open("www/" + f));
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, null);
            }
        }

        private String type(String f) {
            if (f.endsWith(".html")) return "text/html";
            if (f.endsWith(".js")) return "text/javascript";
            if (f.endsWith(".css")) return "text/css";
            if (f.endsWith(".json")) return "application/json";
            if (f.endsWith(".woff2")) return "font/woff2";
            if (f.endsWith(".png")) return "image/png";
            return "text/plain";
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
            if (q.getUrl().toString().startsWith(ORIGINE)) return false;
            if (!Etat.verrou(MainActivity.this)) lancer(new Intent(Intent.ACTION_VIEW, q.getUrl()), 0);
            return true;
        }
    }

    /** window.Natif */
    private final class Pont {
        @JavascriptInterface public String charger() { return Etat.charger(MainActivity.this); }

        @JavascriptInterface public void sauver(String json) { Etat.sauver(MainActivity.this, json); }

        @JavascriptInterface public void programmer(String json) { runOnUiThread(() -> Etat.programmer(MainActivity.this, json, System.currentTimeMillis())); }

        @JavascriptInterface public void pret() { runOnUiThread(() -> envoyer("etat", null)); }

        @JavascriptInterface
        public String etat() throws JSONException {
            MainActivity a = MainActivity.this;
            return new JSONObject()
                    .put("verrou", Etat.verrou(a))
                    .put("rdv", Etat.rdv(a))
                    .put("debut", Etat.debut(a))
                    .put("superpo", Settings.canDrawOverlays(a))
                    .put("micro", micro())
                    .put("voix", SpeechRecognizer.isRecognitionAvailable(a))
                    .put("notif", getSystemService(NotificationManager.class).areNotificationsEnabled())
                    .put("batterie", getSystemService(PowerManager.class).isIgnoringBatteryOptimizations(getPackageName()))
                    .put("proprio", getSystemService(DevicePolicyManager.class).isDeviceOwnerApp(getPackageName()))
                    .toString();
        }

        @JavascriptInterface
        public void debloquer(String rdv) {
            Etat.debloquer(MainActivity.this, rdv, System.currentTimeMillis());
            runOnUiThread(() -> { plein(); envoyer("etat", null); });
        }

        @JavascriptInterface public void essayer() { runOnUiThread(() -> Etat.verrouiller(MainActivity.this, Etat.ESSAI)); }

        @JavascriptInterface public void urgence() { runOnUiThread(() -> BlocageService.appelUrgence(MainActivity.this)); }

        @JavascriptInterface
        public void ecouter() {
            runOnUiThread(() -> {
                if (!micro()) {
                    BlocageService.suspendre(30_000);
                    requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MICRO);
                    return;
                }
                getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                voix.demarrer();
            });
        }

        @JavascriptInterface
        public void taire() {
            runOnUiThread(() -> {
                getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                voix.arreter();
            });
        }

        @JavascriptInterface
        @SuppressLint("BatteryLife")
        @SuppressWarnings("deprecation")
        public void demander(String quoi) {
            Uri moi = Uri.parse("package:" + getPackageName());
            runOnUiThread(() -> {
                switch (quoi) {
                    case "superpo": lancer(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, moi), 0); break;
                    case "micro": requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MICRO); break;
                    case "batterie": lancer(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, moi), 0); break;
                    case "notif":
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIF);
                        else lancer(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()), 0);
                        break;
                    case "fiche": fiche(); break;
                    case "rendre":
                        getSystemService(DevicePolicyManager.class).clearDeviceOwnerApp(getPackageName());
                        envoyer("etat", null);
                        break;
                    default: Log.w(Etat.TAG, "Demande inconnue : " + quoi);
                }
            });
        }

        @JavascriptInterface
        public void exporter(String nom, String json) {
            runOnUiThread(() -> {
                aExporter = json;
                lancer(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE, nom), EXPORT);
            });
        }

        @JavascriptInterface
        public void partager(String t) {
            runOnUiThread(() -> lancer(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, t), null), 0));
        }
    }
}
