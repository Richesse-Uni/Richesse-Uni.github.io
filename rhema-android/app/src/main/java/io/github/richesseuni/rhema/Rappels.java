package io.github.richesseuni.rhema;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Les messages de Rhema, préparés par l'interface pour sept jours au plus. Rien n'est envoyé si la personne ne l'a pas demandé. */
public class Rappels extends BroadcastReceiver {
    static final String VERSET = "verset";
    private static final String CANAL = "messages";
    private static final int ID = 5;
    /** Un message en retard (téléphone éteint, par exemple) ne sert plus à rien. */
    private static final long RETARD = 20 * 60_000, DUREE = 3 * 3_600_000;

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("rappels", Context.MODE_PRIVATE); }

    static void programmer(Context c, String json) {
        prefs(c).edit().putString("l", json).apply();
        planifier(c, System.currentTimeMillis());
    }

    private static JSONArray liste(Context c) {
        try {
            return new JSONArray(prefs(c).getString("l", "[]"));
        } catch (JSONException e) {
            Log.e(Etat.TAG, "Rappels illisibles", e);
            return new JSONArray();
        }
    }

    static void planifier(Context c, long maintenant) {
        JSONArray l = liste(c);
        long t = Long.MAX_VALUE;
        for (int i = 0; i < l.length(); i++) {
            long x = l.optJSONObject(i).optLong("t");
            if (x > maintenant) t = Math.min(t, x);
        }
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent pi = PendingIntent.getBroadcast(c, 4, new Intent(c, Rappels.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (t == Long.MAX_VALUE) am.cancel(pi);
        else if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms()) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, pi);
        else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, pi);
    }

    static void effacer(Context c) { c.getSystemService(NotificationManager.class).cancel(ID); }

    @Override
    public void onReceive(Context c, Intent i) {
        long maintenant = System.currentTimeMillis();
        JSONArray l = liste(c);
        JSONObject du = null;
        for (int k = 0; k < l.length(); k++) {
            JSONObject m = l.optJSONObject(k);
            long t = m.optLong("t");
            if (t <= maintenant && t > maintenant - RETARD && t > prefs(c).getLong("dernier", 0) && (du == null || t > du.optLong("t"))) du = m;
        }
        if (du != null) {
            prefs(c).edit().putLong("dernier", du.optLong("t")).apply();
            if (!Etat.verrou(c) && !MainActivity.devant) montrer(c, du); // ni pendant le blocage, ni quand l'appli est déjà ouverte
        }
        planifier(c, maintenant);
    }

    private static void montrer(Context c, JSONObject m) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(CANAL, "Messages de Rhema", NotificationManager.IMPORTANCE_DEFAULT));
        String texte = m.optString("texte");
        // Sur l'écran verrouillé : seulement qu'il y a un message, pas ce que la personne a confié.
        Notification publique = base(c).setContentTitle(m.optString("titre")).setContentText("Un mot pour toi").build();
        Notification.Builder b = base(c).setContentTitle(m.optString("titre")).setContentText(texte)
                .setStyle(new Notification.BigTextStyle().bigText(texte))
                .setLargeIcon(Icon.createWithResource(c, R.drawable.colombe))
                .setVisibility(Notification.VISIBILITY_PRIVATE).setPublicVersion(publique);
        String ref = m.optString("ref");
        if (!ref.isEmpty()) b.addAction(new Notification.Action.Builder(null, m.optString("lire"),
                PendingIntent.getActivity(c, 5, new Intent(c, MainActivity.class).putExtra(VERSET, ref), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)).build());
        nm.notify(ID, b.build());
    }

    private static Notification.Builder base(Context c) {
        return new Notification.Builder(c, CANAL).setSmallIcon(R.drawable.notif).setColor(0xFFB86E00).setAutoCancel(true).setTimeoutAfter(DUREE)
                .setCategory(Notification.CATEGORY_REMINDER)
                .setContentIntent(PendingIntent.getActivity(c, 4, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE));
    }
}
