package io.github.richesseuni.rhema;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.ActivityManager;
import android.app.admin.DevicePolicyManager;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.provider.Settings;
import android.telecom.TelecomManager;
import android.util.Log;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.ValueCallback;
import android.widget.FrameLayout;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;

/** Accueille l'interface en temps normal, et pose les questions d'Android (autorisations, fichiers). */
public class MainActivity extends Activity {
    private static final int MICRO = 1, NOTIF = 2, IMPORT = 3, EXPORT = 4, APPELS = 5;

    /** Vrai quand l'activité est au premier plan (éventuellement sous la fenêtre de blocage). */
    static volatile boolean devant;
    /** Moment où la fenêtre a perdu le focus, ou la première place ; 0 si elle l'a. */
    private static volatile long sansFocus, detronee;
    @SuppressLint("StaticFieldLeak") // remis à null dans onDestroy
    static MainActivity courante;

    /** Le verset à ouvrir, demandé depuis un message de Rhema. */
    static final AtomicReference<String> versetVoulu = new AtomicReference<>("");

    FrameLayout racine;
    private ValueCallback<Uri[]> choix;
    private String aExporter;

    /**
     * Dans les applis récentes, Android laisse parfois l'activité « active » alors qu'elle n'est plus utilisée.
     * Sous la fenêtre de blocage, l'absence de focus est normale.
     */
    static boolean delaissee(boolean sousFenetre) {
        long t = SystemClock.elapsedRealtime();
        return devant && (!sousFenetre && sansFocus != 0 && t - sansFocus > 2000 || detronee != 0 && t - detronee > 1000);
    }

    static boolean micro(Context c) {
        return c.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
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

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        courante = this;
        if (b == null) lireDemande(getIntent());
        racine = new FrameLayout(this);
        racine.setBackgroundColor(getColor(R.color.nuit));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) racine.setOnApplyWindowInsetsListener((v, i) -> { // Android 15 et plus dessine sous les barres et le clavier
            Insets m = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            v.setPadding(m.left, m.top, m.right, m.bottom);
            return WindowInsets.CONSUMED;
        });
        setContentView(racine);
        Ecran e = Ecran.obtenir(this);
        if (!e.auDessus()) e.decouvrir();
        MiseAJour.veiller(this);
        new Thread(() -> Moteur.ranger(getApplicationContext()), "rangement").start();
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        lireDemande(i);
    }

    /** Rouverte depuis les applis récentes, l'activité reçoit encore son ancienne demande : on l'ignore. */
    private static void lireDemande(Intent i) {
        String r = i == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0 ? null : i.getStringExtra(Rappels.VERSET);
        versetVoulu.set(r != null && r.matches("\\d{1,2}\\.\\d{1,3}\\.\\d{1,3}") ? r : "");
    }

    @Override
    protected void onResume() {
        super.onResume();
        devant = true;
        Rappels.effacer(this);
        if (Etat.verrou(this) && BlocageService.arrete()) BlocageService.demarrer(this);
        BlocageService.reveiller();
        plein();
        Ecran.obtenir(this).envoyer("etat", null);
        MiseAJour.chercher(getApplicationContext(), false, null);
        VoixRhema.chercher(getApplicationContext(), false);
    }

    @Override
    protected void onPause() {
        devant = false;
        VoixRhema.innocenter(this);
        Ecran e = Ecran.obtenir(this);
        if (!e.auDessus()) { // au-dessus du système, la lecture continue sans s'interrompre
            e.taire(true);
            e.envoyer("pause", null);
        }
        BlocageService.reveiller();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        Ecran.obtenir(this).quitter(this);
        if (courante == this) courante = null;
        super.onDestroy();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        Ecran.obtenir(this).retour(r -> {
            if (!"true".equals(r) && !Etat.verrou(this)) moveTaskToBack(true);
        });
    }

    /** Plein écran pendant le blocage ; mode kiosque si l'appli est propriétaire de l'appareil. */
    @SuppressWarnings("deprecation")
    void plein() {
        boolean v = Etat.verrou(this);
        racine.setSystemUiVisibility(v ? View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY : 0);
        DevicePolicyManager d = getSystemService(DevicePolicyManager.class);
        if (!d.isDeviceOwnerApp(getPackageName())) return;
        boolean kiosque = getSystemService(ActivityManager.class).getLockTaskModeState() == ActivityManager.LOCK_TASK_MODE_LOCKED;
        if (v && !kiosque && devant) {
            List<String> permis = new ArrayList<>();
            permis.add(getPackageName());
            String tel = getSystemService(TelecomManager.class).getDefaultDialerPackage();
            if (tel != null) permis.add(tel);
            d.setLockTaskPackages(Pont.proprietaire(this), permis.toArray(new String[0]));
            startLockTask();
        } else if (!v && kiosque) {
            stopLockTask();
        }
    }

    boolean lancer(Intent i, int code) {
        try {
            if (code == 0) startActivity(i); else startActivityForResult(i, code);
            return true;
        } catch (ActivityNotFoundException e) {
            Log.w(Etat.TAG, "Écran introuvable : " + i, e);
            return false;
        }
    }

    void demanderMicro() { requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MICRO); }

    @SuppressLint("BatteryLife")
    @SuppressWarnings("deprecation")
    void demander(String quoi) {
        Uri moi = Uri.parse("package:" + getPackageName());
        switch (quoi) {
            case "garde": lancer(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS), 0); break;
            case "superpo": lancer(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, moi), 0); break;
            case "silence": lancer(new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS), 0); break;
            case "micro": demanderMicro(); break;
            case "appels": requestPermissions(new String[]{Manifest.permission.READ_PHONE_STATE}, APPELS); break;
            case "batterie": // le Play Store n'admet pas la question directe : on ouvre la liste des réglages
                if (checkSelfPermission(Manifest.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS) == PackageManager.PERMISSION_GRANTED) lancer(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, moi), 0);
                else lancer(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS), 0);
                break;
            case "alarme": if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) lancer(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, moi), 0); break;
            case "notif":
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIF);
                else lancer(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()), 0);
                break;
            case "sources": lancer(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, moi), 0); break;
            case "fiche": fiche(); break;
            case "rendre":
                getSystemService(DevicePolicyManager.class).clearDeviceOwnerApp(getPackageName());
                Ecran.signaler("etat");
                break;
            default: Log.w(Etat.TAG, "Demande inconnue : " + quoi);
        }
    }

    private void fiche() { lancer(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())), 0); }

    @Override
    public void onRequestPermissionsResult(int code, String[] p, int[] r) {
        boolean ok = r.length > 0 && r[0] == PackageManager.PERMISSION_GRANTED;
        // Refusé deux fois : Android n'affiche plus la question, il faut passer par la fiche de l'appli.
        if (!ok && p.length > 0 && !shouldShowRequestPermissionRationale(p[0]) && !Etat.verrou(this)) fiche();
        if (code == MICRO) BlocageService.suspendre(0);
        Ecran.signaler("etat");
    }

    boolean choisirFichier(ValueCallback<Uri[]> cb, String type) {
        if (choix != null) choix.onReceiveValue(null);
        choix = cb;
        if (lancer(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type), IMPORT)) return true;
        choix = null;
        return false;
    }

    void exporter(String nom, String json) {
        aExporter = json;
        lancer(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE, nom), EXPORT);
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
}
