package io.github.richesseuni.rhema;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.util.Log;

import org.json.JSONException;
import org.json.JSONObject;

/** Version du Play Store : c'est lui qui met l'application à jour. Rhema se contente d'ouvrir sa fiche. */
final class MiseAJour {
    private MiseAJour() {}

    static JSONObject lire(Context c) throws JSONException {
        String nom = "";
        try {
            nom = c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionName;
        } catch (PackageManager.NameNotFoundException impossible) {
            Log.w(Etat.TAG, impossible);
        }
        return new JSONObject().put("version", nom).put("magasin", true);
    }

    static void veiller(Context c) {}

    static void auto(Context c, boolean oui) {}

    static void installer(Context c) { chercher(c, true, null); }

    static void chercher(Context c, boolean voulue, Runnable fin) {
        MainActivity a = MainActivity.courante;
        if (!voulue || a == null || Etat.verrou(c)) return;
        a.runOnUiThread(() -> a.lancer(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + c.getPackageName())), 0));
    }
}
