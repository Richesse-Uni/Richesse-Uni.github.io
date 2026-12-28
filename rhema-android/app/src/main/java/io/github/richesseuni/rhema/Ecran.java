package io.github.richesseuni.rhema;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.Intent;
import android.content.MutableContextWrapper;
import android.content.pm.ApplicationInfo;
import android.graphics.PixelFormat;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.Process;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.Log;
import android.view.DisplayCutout;
import android.view.KeyEvent;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;

/**
 * L'interface (assets/www), unique pour toute l'application. D'ordinaire elle est dans l'activité ;
 * pendant le blocage elle passe, telle quelle, dans une fenêtre posée au-dessus du système.
 */
final class Ecran {
    static final String ORIGINE = "https://rhema.local/";
    private static final Handler H = new Handler(Looper.getMainLooper());
    @SuppressLint("StaticFieldLeak") // contexte d'application, remplacé pendant que l'activité est là
    private static Ecran unique;

    final Context c;
    final WebView web;
    private final Voix voix;
    private final Dictee dictee;
    final Parole parole;
    private final MutableContextWrapper contexte;
    private FrameLayout fenetre;
    private WindowManager gestion;
    private Garde garde;
    /** Moment du chargement ; 0 quand l'interface répond. */
    private volatile long charge;

    static Ecran obtenir(Context c) {
        if (unique == null) unique = new Ecran(c.getApplicationContext());
        return unique;
    }

    static void signaler(String type) { H.post(() -> { if (unique != null) unique.envoyer(type, null); }); }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private Ecran(Context app) {
        c = app;
        voix = new Voix(app, (e, t) -> dire("voix", e, t));
        dictee = new Dictee(app, (e, t) -> dire("voix", e, t));
        parole = new Parole(app, (e, t) -> H.post(() -> dire("parole", e, t)));
        if ((app.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true); // tests
        contexte = new MutableContextWrapper(app);
        web = new WebView(contexte);
        web.setBackgroundColor(app.getColor(R.color.nuit));
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.addJavascriptInterface(new Pont(this), "Natif"); // seules les pages embarquées sont chargées ici
        web.setWebViewClient(new Pages());
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                MainActivity a = MainActivity.courante;
                return a != null && a.choisirFichier(cb, p.getAcceptTypes().length > 0 && p.getAcceptTypes()[0].startsWith("image/") ? "image/*" : "*/*");
            }
        });
        web.setOnLongClickListener(v -> Etat.verrou(app)); // pas de menu de sélection pendant le blocage
        charge = SystemClock.elapsedRealtime();
        web.loadUrl(ORIGINE + "index.html");
    }

    void prete() { charge = 0; }

    // --- Écoute : la dictée intégrée, ou celle d'Android si le téléphone manque de mémoire ---

    private boolean ecoute;

    boolean enEcoute() { return ecoute; }

    void ecouter() {
        ecoute = true;
        if (Dictee.possible(c)) dictee.demarrer();
        else voix.demarrer();
    }

    void taire(boolean finir) {
        ecoute = false;
        dictee.arreter(finir);
        voix.arreter();
    }

    void preparerEcoute() { if (Dictee.possible(c) && MainActivity.micro(c)) dictee.preparer(); }

    /** L'interface ne s'est pas affichée : il ne faut pas laisser quelqu'un devant un écran vide. */
    boolean enPanne() { return charge != 0 && SystemClock.elapsedRealtime() - charge > 20_000; }

    // --- Où l'interface est affichée ---

    boolean auDessus() { return fenetre != null; }

    /** Place la lecture au-dessus de tout le système. */
    void couvrir() {
        Garde g = Garde.active;
        if (fenetre != null && garde == g) return;
        if (g == null && !Settings.canDrawOverlays(c)) {
            decouvrir();
            return;
        }
        retirer();
        WindowManager.LayoutParams p = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT,
                g != null ? WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY : WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS
                        | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON,
                PixelFormat.OPAQUE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            p.setFitInsetsTypes(0);
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }
        FrameLayout f = new Cadre(g != null ? g : c);
        poser(f, c);
        gestion = (g != null ? g : c).getSystemService(WindowManager.class);
        try {
            gestion.addView(f, p);
            fenetre = f;
            garde = g;
        } catch (RuntimeException e) {
            Log.e(Etat.TAG, "Fenêtre de blocage refusée", e);
            f.removeAllViews();
            decouvrir();
        }
    }

    /** Rend l'interface à l'activité, si elle existe. */
    void decouvrir() {
        retirer();
        MainActivity a = MainActivity.courante;
        if (a != null && web.getParent() != a.racine) poser(a.racine, a);
    }

    private void retirer() {
        if (fenetre == null) return;
        fenetre.removeAllViews();
        try {
            gestion.removeViewImmediate(fenetre);
        } catch (RuntimeException e) { // le service d'accessibilité a pu disparaître avec sa fenêtre
            Log.w(Etat.TAG, "Fenêtre déjà retirée", e);
        }
        fenetre = null;
        garde = null;
    }

    void quitter(MainActivity a) {
        if (web.getParent() == a.racine) a.racine.removeAllViews();
        if (contexte.getBaseContext() == a) contexte.setBaseContext(c);
    }

    private void poser(ViewGroup ou, Context base) {
        if (web.getParent() != null) ((ViewGroup) web.getParent()).removeView(web);
        contexte.setBaseContext(base);
        web.setVerticalScrollBarEnabled(base != c); // Android la montre un instant chaque fois que la page change de fenêtre : jamais pendant le blocage
        ou.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        web.requestFocus();
    }

    /** Fenêtre de blocage : garde la touche Retour pour l'interface et laisse la place de l'encoche. */
    @SuppressLint("ViewConstructor")
    private final class Cadre extends FrameLayout {
        Cadre(Context x) {
            super(x);
            setBackgroundColor(c.getColor(R.color.nuit));
            setOnApplyWindowInsetsListener((v, i) -> {
                DisplayCutout d = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P ? i.getDisplayCutout() : null;
                if (d != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) setPadding(d.getSafeInsetLeft(), d.getSafeInsetTop(), d.getSafeInsetRight(), d.getSafeInsetBottom());
                return i;
            });
        }

        @Override
        public boolean dispatchKeyEvent(KeyEvent e) {
            if (e.getKeyCode() != KeyEvent.KEYCODE_BACK) return super.dispatchKeyEvent(e);
            if (e.getAction() == KeyEvent.ACTION_UP) retour(null);
            return true;
        }
    }

    // --- Échanges avec l'interface ---

    void retour(ValueCallback<String> suite) { web.evaluateJavascript("window.Rhema ? Rhema.retour() : false", suite); }

    void envoyer(String type, JSONObject d) {
        web.evaluateJavascript("window.Rhema && Rhema.natif(" + JSONObject.quote(type) + "," + (d == null ? "null" : d.toString()) + ")", null);
    }

    void dire(String type, String e, String t) {
        try {
            envoyer(type, new JSONObject().put("e", e).put("t", t));
        } catch (JSONException x) {
            Log.e(Etat.TAG, type, x);
        }
    }

    /** Sert les fichiers embarqués ; tout le reste s'ouvre dans le navigateur. */
    private final class Pages extends WebViewClient {
        /** Le moteur web s'est arrêté : on repart d'un processus neuf, Android relance le service et le verrou est enregistré. */
        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            Log.e(Etat.TAG, "Moteur web arrêté");
            Process.killProcess(Process.myPid());
            return true;
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) {
            Uri u = q.getUrl();
            if (!u.toString().startsWith(ORIGINE)) return null;
            String f = u.getPath().substring(1);
            try {
                return new WebResourceResponse(type(f), "utf-8", c.getAssets().open("www/" + f));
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
            if (f.endsWith(".webp")) return "image/webp";
            return "text/plain";
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
            if (q.getUrl().toString().startsWith(ORIGINE)) return false;
            MainActivity a = MainActivity.courante;
            if (a != null && !Etat.verrou(c)) a.lancer(new Intent(Intent.ACTION_VIEW, q.getUrl()), 0);
            return true;
        }
    }
}
