package io.github.richesseuni.rhema;

import android.app.NotificationManager;
import android.app.NotificationManager.Policy;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;

/** Ne pas déranger pendant la lecture : seuls les appels et les réveils passent, et la voix de Rhema. */
final class Silence {
    private Silence() {}

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("silence", Context.MODE_PRIVATE); }

    static void activer(Context c) {
        NotificationManager n = c.getSystemService(NotificationManager.class);
        if (!n.isNotificationPolicyAccessGranted() || prefs(c).contains("filtre")) return;
        Policy p = n.getNotificationPolicy();
        prefs(c).edit().putInt("filtre", n.getCurrentInterruptionFilter())
                .putInt("categories", p.priorityCategories).putInt("appels", p.priorityCallSenders)
                .putInt("messages", p.priorityMessageSenders).putInt("effets", p.suppressedVisualEffects).commit();
        int categories = Policy.PRIORITY_CATEGORY_CALLS | Policy.PRIORITY_CATEGORY_REPEAT_CALLERS;
        int effets = 0;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            categories |= Policy.PRIORITY_CATEGORY_ALARMS | Policy.PRIORITY_CATEGORY_MEDIA; // sans MEDIA, Android rend Rhema muette
            effets = Policy.SUPPRESSED_EFFECT_PEEK | Policy.SUPPRESSED_EFFECT_LIGHTS | Policy.SUPPRESSED_EFFECT_AMBIENT;
        }
        n.setNotificationPolicy(new Policy(categories, Policy.PRIORITY_SENDERS_ANY, Policy.PRIORITY_SENDERS_ANY, effets));
        n.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_PRIORITY);
    }

    static void retablir(Context c) {
        SharedPreferences p = prefs(c);
        NotificationManager n = c.getSystemService(NotificationManager.class);
        if (!p.contains("filtre") || !n.isNotificationPolicyAccessGranted()) return;
        n.setNotificationPolicy(new Policy(p.getInt("categories", 0), p.getInt("appels", 0), p.getInt("messages", 0), p.getInt("effets", 0)));
        int f = p.getInt("filtre", NotificationManager.INTERRUPTION_FILTER_ALL);
        n.setInterruptionFilter(f == NotificationManager.INTERRUPTION_FILTER_UNKNOWN ? NotificationManager.INTERRUPTION_FILTER_ALL : f);
        p.edit().clear().commit();
    }
}
