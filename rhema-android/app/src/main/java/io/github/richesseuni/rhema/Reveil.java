package io.github.richesseuni.rhema;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Heure du rendez-vous, démarrage du téléphone, mise à jour ou changement d'heure. */
public class Reveil extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        String a = i.getAction();
        Etat.noter(c, a == null ? "L’heure a sonné" : "Android : " + a.substring(a.lastIndexOf('.') + 1));
        Etat.verifier(c, System.currentTimeMillis());
        if (a != null) Rappels.planifier(c, System.currentTimeMillis());
    }
}
