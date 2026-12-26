package io.github.richesseuni.rhema;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.util.AtomicFile;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

/** Ce qui doit survivre à un redémarrage : données de l'interface, rendez-vous et verrou. */
final class Etat {
    static final String TAG = "Rhema";
    static final String ESSAI = "essai";

    private Etat() {}

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("verrou", Context.MODE_PRIVATE);
    }

    // --- Données de l'interface (notes, versets, progression) ---

    private static AtomicFile fichier(Context c) { return new AtomicFile(new File(c.getFilesDir(), "etat.json")); }

    private static AtomicFile fichierCompte(Context c) { return new AtomicFile(new File(c.getNoBackupFilesDir(), "compte.json")); }

    static String charger(Context c) { return lire(fichier(c)); }

    static void sauver(Context c, String json) { ecrire(fichier(c), json); }

    static String lireCompte(Context c) { return lire(fichierCompte(c)); }

    static void garderCompte(Context c, String json) {
        if (json.isEmpty()) fichierCompte(c).delete(); else ecrire(fichierCompte(c), json);
    }

    private static synchronized String lire(AtomicFile f) {
        try {
            return new String(f.readFully(), StandardCharsets.UTF_8);
        } catch (IOException absent) {
            return "";
        }
    }

    private static synchronized void ecrire(AtomicFile f, String json) {
        FileOutputStream s = null;
        try {
            s = f.startWrite();
            s.write(json.getBytes(StandardCharsets.UTF_8));
            f.finishWrite(s);
        } catch (IOException e) {
            Log.e(TAG, "Enregistrement impossible", e);
            if (s != null) f.failWrite(s);
        }
    }

    // --- Journal du blocage : ce que le téléphone a vraiment fait, à lire dans les réglages ---

    static synchronized void noter(Context c, String quoi) {
        Log.i(TAG, quoi);
        SharedPreferences p = c.getSharedPreferences("journal", Context.MODE_PRIVATE);
        String[] l = p.getString("l", "").split("\n");
        String ligne = new SimpleDateFormat("dd/MM HH:mm:ss", Locale.FRANCE).format(new Date()) + "  " + quoi;
        StringBuilder s = new StringBuilder(ligne);
        for (int i = 0; i < Math.min(l.length, 39); i++) s.append('\n').append(l[i]);
        p.edit().putString("l", s.toString().trim()).apply();
    }

    static String journal(Context c) { return c.getSharedPreferences("journal", Context.MODE_PRIVATE).getString("l", ""); }

    // --- Verrou ---

    static boolean verrou(Context c) { return prefs(c).getBoolean("actif", false); }

    static String rdv(Context c) { return prefs(c).getString("rdv", ""); }

    static long debut(Context c) { return prefs(c).getLong("debut", 0); }

    static void verrouiller(Context c, String rdv) {
        if (!verrou(c)) {
            prefs(c).edit().putBoolean("actif", true).putString("rdv", rdv).putLong("debut", System.currentTimeMillis()).commit();
            noter(c, "Blocage commencé");
        }
        BlocageService.demarrer(c);
    }

    /**
     * Lecture terminée (ou sortie de secours) : ce rendez-vous ne sonnera plus ce jour-là.
     * @param suite si un autre rendez-vous a sonné pendant la lecture, il commence tout de suite, sans libérer le téléphone.
     */
    static synchronized void debloquer(Context c, String rdv, long maintenant, boolean suite) {
        SharedPreferences.Editor e = prefs(c).edit();
        // Une lecture finie après minuit compte pour le jour où le blocage a commencé.
        long quand = verrou(c) ? debut(c) : maintenant;
        if (!rdv.isEmpty() && !ESSAI.equals(rdv)) {
            String jour = jour(quand), faits = prefs(c).getString("faits", "");
            e.putString("faits", (faits.startsWith(jour) ? faits : jour + ";") + rdv + ";");
        }
        e.commit();
        String du = suite && verrou(c) ? echu(c, Math.min(prefs(c).getLong("vu", maintenant), maintenant), maintenant) : null;
        e = prefs(c).edit().putLong("vu", maintenant);
        if (du != null) e.putString("rdv", du).putLong("debut", maintenant);
        else e.putBoolean("actif", false);
        if (verrou(c)) noter(c, du != null ? "Lecture terminée, le créneau suivant commence" : "Blocage terminé");
        e.commit();
        planifier(c, maintenant);
        BlocageService.reveiller();
    }

    private static boolean fait(Context c, String rdv, long quand) {
        String f = prefs(c).getString("faits", "");
        return f.startsWith(jour(quand)) && f.contains(";" + rdv + ";");
    }

    private static String jour(long t) {
        Calendar k = Calendar.getInstance();
        k.setTimeInMillis(t);
        return k.get(Calendar.YEAR) + "-" + k.get(Calendar.DAY_OF_YEAR);
    }

    // --- Rendez-vous ---

    static void programmer(Context c, String json, long maintenant) {
        if (!json.equals(prefs(c).getString("programme", ""))) {
            // Un horaire modifié ne vaut que pour la suite, minute en cours comprise : régler 12:08 à 12:08 bloque tout de suite.
            prefs(c).edit().putString("programme", json).putLong("vu", maintenant - maintenant % 60_000 - 1).commit();
            long t = prochain(c, maintenant);
            noter(c, t == Long.MAX_VALUE ? "Réglage enregistré : aucun blocage prévu" : "Réglage enregistré : prochain blocage le " + new SimpleDateFormat("dd/MM 'à' HH:mm", Locale.FRANCE).format(new Date(t)));
        }
        verifier(c, maintenant);
    }

    /** Bloque si un rendez-vous est passé depuis la dernière vérification, puis arme le suivant. */
    static void verifier(Context c, long maintenant) {
        if (verrou(c)) {
            BlocageService.demarrer(c); // « vu » ne bouge pas : un rendez-vous qui sonne maintenant suivra cette lecture
        } else {
            long vu = prefs(c).getLong("vu", maintenant);
            String du = echu(c, Math.min(vu, maintenant), maintenant);
            if (du != null) verrouiller(c, du);
            prefs(c).edit().putLong("vu", maintenant).commit();
        }
        planifier(c, maintenant);
    }

    private static JSONArray rdvs(Context c) {
        try {
            JSONObject p = new JSONObject(prefs(c).getString("programme", "{}"));
            if (p.optBoolean("arme")) return p.getJSONArray("rdvs");
        } catch (JSONException e) {
            Log.e(TAG, "Programme illisible", e);
        }
        return new JSONArray();
    }

    /** Heure du rendez-vous, décalée de {@code plus} jours, ou -1 s'il n'a pas lieu ce jour-là. */
    private static long heure(JSONObject r, int plus, long maintenant) {
        String[] hm = r.optString("h", "06:00").split(":");
        Calendar k = Calendar.getInstance();
        k.setTimeInMillis(maintenant);
        k.add(Calendar.DAY_OF_YEAR, plus);
        k.set(Calendar.HOUR_OF_DAY, Integer.parseInt(hm[0]));
        k.set(Calendar.MINUTE, Integer.parseInt(hm[1]));
        k.set(Calendar.SECOND, 0);
        k.set(Calendar.MILLISECOND, 0);
        JSONArray jours = r.optJSONArray("j");
        int jour = k.get(Calendar.DAY_OF_WEEK) - 1; // 0 = dimanche, comme en JavaScript
        for (int i = 0; jours != null && i < jours.length(); i++) if (jours.optInt(i, -1) == jour) return k.getTimeInMillis();
        return -1;
    }

    /** Le dernier rendez-vous passé depuis {@code vu} : après une longue absence, un seul est à rattraper. */
    static String echu(Context c, long vu, long maintenant) {
        JSONArray rs = rdvs(c);
        String du = null;
        for (int i = 0; i < rs.length(); i++) {
            JSONObject r = rs.optJSONObject(i);
            long t = heure(r, 0, maintenant);
            if (t > vu && t <= maintenant && !fait(c, r.optString("id"), maintenant)) du = r.optString("id");
        }
        return du;
    }

    static long prochain(Context c, long maintenant) {
        JSONArray rs = rdvs(c);
        long mini = Long.MAX_VALUE;
        for (int i = 0; i < rs.length(); i++) {
            JSONObject r = rs.optJSONObject(i);
            for (int k = 0; k < 8; k++) {
                long t = heure(r, k, maintenant);
                if (t > maintenant && !(k == 0 && fait(c, r.optString("id"), maintenant))) {
                    mini = Math.min(mini, t);
                    break;
                }
            }
        }
        return mini;
    }

    /** Sans cet accord, Android peut sonner quelques minutes en retard. */
    static boolean heureExacte(Context c) {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.S || c.getSystemService(AlarmManager.class).canScheduleExactAlarms();
    }

    private static void planifier(Context c, long maintenant) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent pi = PendingIntent.getBroadcast(c, 1, new Intent(c, Reveil.class),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        long t = prochain(c, maintenant);
        if (t == Long.MAX_VALUE) {
            am.cancel(pi);
            return;
        }
        if (heureExacte(c)) {
            // Comme un réveil : à l'heure même quand le téléphone dort.
            PendingIntent ouvrir = PendingIntent.getActivity(c, 2, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
            am.setAlarmClock(new AlarmManager.AlarmClockInfo(t, ouvrir), pi);
        } else {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, pi);
        }
    }
}
