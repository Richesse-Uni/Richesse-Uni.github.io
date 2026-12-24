package io.github.richesseuni.rhema;

import android.accessibilityservice.AccessibilityService;
import android.view.accessibility.AccessibilityEvent;

/**
 * Service d'accessibilité : lui seul peut placer la lecture au-dessus de tout Android (barre d'accueil,
 * notifications, Réglages). Il dit aussi quelle application est devant, sans en lire le contenu.
 */
public class Garde extends AccessibilityService {
    /** Le service s'il est activé, sinon null. */
    static volatile Garde active;
    /** Dernière application passée au premier plan. */
    static volatile String devant = "";

    @Override
    protected void onServiceConnected() {
        active = this;
        Etat.verifier(this, System.currentTimeMillis());
        BlocageService.reveiller();
        Ecran.signaler("etat");
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent e) {
        CharSequence p = e.getPackageName();
        if (p == null || "com.android.systemui".contentEquals(p)) return;
        devant = p.toString();
        BlocageService.reveiller();
    }

    @Override
    public void onInterrupt() {}

    @Override
    public void onDestroy() {
        active = null;
        BlocageService.reveiller();
        super.onDestroy();
    }
}
