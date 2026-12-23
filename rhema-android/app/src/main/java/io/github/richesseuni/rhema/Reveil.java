package io.github.richesseuni.rhema;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Heure du rendez-vous, démarrage du téléphone, mise à jour ou changement d'heure. */
public class Reveil extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        Etat.verifier(c, System.currentTimeMillis());
    }
}
