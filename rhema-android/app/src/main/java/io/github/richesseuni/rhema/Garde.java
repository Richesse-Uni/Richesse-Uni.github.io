package io.github.richesseuni.rhema;

import android.accessibilityservice.AccessibilityService;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.provider.Settings;
import android.view.accessibility.AccessibilityEvent;

import java.util.Arrays;

/**
 * Service d'accessibilité : lui seul peut placer la lecture au-dessus de tout Android (barre d'accueil,
 * notifications, Réglages). Il dit aussi quelle application est devant, sans en lire le contenu.
 */
public class Garde extends AccessibilityService {
    /** Le service s'il est activé, sinon null. */
    static volatile Garde active;
    /** Dernière application passée au premier plan. */
    static volatile String devant = "";

    private boolean minuteSuivie;
    private final BroadcastReceiver minute = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            if (!Etat.verrou(c) || BlocageService.arrete()) Etat.verifier(c, System.currentTimeMillis()); // ne pas interrompre une lecture en cours
        }
    };

    /** Activé dans les réglages d'Android, même si le système ne l'a pas encore relancé. */
    static boolean permise(Context c) {
        String l = Settings.Secure.getString(c.getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        ComponentName moi = new ComponentName(c, Garde.class);
        return active != null || l != null && Arrays.asList(l.split(":")).stream().anyMatch(s -> moi.equals(ComponentName.unflattenFromString(s)));
    }

    @Override
    protected void onServiceConnected() {
        active = this;
        // Second déclencheur : certains téléphones suppriment les alarmes des applis. Ici, on regarde l'heure à chaque minute.
        if (!minuteSuivie) registerReceiver(minute, new IntentFilter(Intent.ACTION_TIME_TICK));
        minuteSuivie = true;
        Etat.verifier(this, System.currentTimeMillis());
        BlocageService.reveiller();
        Ecran.signaler("etat");
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent e) {
        CharSequence p = e.getPackageName();
        if (p == null || "com.android.systemui".contentEquals(p)) return;
        devant = p.toString();
        BlocageService.passeDevant(this, devant);
        BlocageService.reveiller();
    }

    @Override
    public void onInterrupt() {}

    @Override
    public void onDestroy() {
        active = null;
        if (minuteSuivie) unregisterReceiver(minute);
        minuteSuivie = false;
        BlocageService.reveiller();
        super.onDestroy();
    }
}
