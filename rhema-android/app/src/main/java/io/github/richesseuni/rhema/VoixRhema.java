package io.github.richesseuni.rhema;

import android.app.ActivityManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.net.ConnectivityManager;
import android.util.Log;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.security.NoSuchAlgorithmException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Les fichiers de la voix de Rhema (145 Mo) : trop lourds pour être livrés avec l'application, ils sont téléchargés une seule fois,
 * puis tout se passe dans le téléphone, sans Internet. Tant qu'ils n'y sont pas, la voix d'Android la remplace.
 */
final class VoixRhema {
    /** À changer avec la voix ou le modèle, comme dans voix.sh. */
    static final String ID = "voix1";
    /** Modèle Supertonic 3 de Supertone (OpenRAIL-M), tel quel : nom, taille, empreinte. Voir voix.sh. */
    private static final Object[][] FICHIERS = {
            {"reglages.json", 8253L, "42078d3aef1cd43ab43021f3c54f47d2d75ceb4e75f627f118890128b06a0d09"},
            {"caracteres.bin", 262144L, "8402ca48e5189a8950138580b0fff64db6f072f24ac07cd54ba8b2fbb9883b30"},
            {"duree.onnx", 3700147L, "c3eb91414d5ff8a7a239b7fe9e34e7e2bf8a8140d8375ffb14718b1c639325db"},
            {"vocodeur.onnx", 25991073L, "e923d60f53f95eb1ce235f1dc33ec56d9c057823c96fa6f8acf98f32b0da6152"},
            {"texte.onnx", 36416150L, "c7befd5ea8c3119769e8a6c1486c4edc6a3bc8365c67621c881bbb774b9902ff"},
            {"estimateur.onnx", 78400833L, "20cd86fa5c6effedfda0e7cffe5b0569ca401c440a0c3a1d72bf39286c0db3fd"},
    };
    /** Le timbre de Rhema, fabriqué par donnees/voix.py et livré avec l'application. */
    static final String TIMBRE = "rhema.bin";
    private static final long SIX_HEURES = 6 * 3600_000L;
    private static final ExecutorService FIL = Executors.newSingleThreadExecutor();

    /** telecharge | erreur, ou vide. */
    private static volatile String etat = "", message = "";
    private static volatile int pourcent;

    private VoixRhema() {}

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("voix", Context.MODE_PRIVATE); }

    private static File dossier(Context c) { return new File(c.getNoBackupFilesDir(), "voix-" + ID); }

    static String chemin(Context c, String f) { return new File(dossier(c), f).getPath(); }

    static long taille() {
        long t = 0;
        for (Object[] f : FICHIERS) t += (Long) f[1];
        return t;
    }

    /** Elle demande environ 500 Mo de mémoire. Si elle a déjà fait tomber l'application deux fois, on garde la voix d'Android. */
    static boolean possible(Context c) {
        ActivityManager.MemoryInfo m = new ActivityManager.MemoryInfo();
        c.getSystemService(ActivityManager.class).getMemoryInfo(m);
        return m.totalMem > 3_300_000_000L && prefs(c).getInt("chutes", 0) < 2;
    }

    /** « chutes » compte les chargements qui ont fait tomber l'application. Tout va bien, ou la personne est partie : on repart de zéro. */
    static void innocenter(Context c) { if (prefs(c).getInt("chutes", 0) == 1) prefs(c).edit().putInt("chutes", 0).apply(); }

    static boolean prete(Context c) { return new File(dossier(c), "complet").exists(); }

    /** La personne peut préférer la voix du téléphone, et récupérer la place. */
    static boolean voulue(Context c) { return prefs(c).getBoolean("voulue", true); }

    static boolean active(Context c) { return voulue(c) && prete(c) && possible(c); }

    static JSONObject lire(Context c) throws JSONException {
        return new JSONObject().put("possible", possible(c)).put("voulue", voulue(c)).put("prete", prete(c)).put("lente", prefs(c).getBoolean("lente", false))
                .put("etat", etat).put("message", message).put("pourcent", pourcent).put("taille", taille());
    }

    private static void dire(String e, String m) {
        etat = e;
        message = m;
        Ecran.signaler("voixrhema");
    }

    static void vouloir(Context c, boolean oui) {
        prefs(c).edit().putBoolean("voulue", oui).apply();
        if (oui) chercher(c, true);
        else FIL.execute(() -> {
            Moteur.effacer(dossier(c));
            dire("", "");
        });
    }

    /** @param demandee par la personne : tout de suite, quel que soit le réseau. Sinon, en Wi-Fi seulement, et jamais pendant une lecture. */
    static void chercher(Context c, boolean demandee) {
        if (!voulue(c) || prete(c) || !possible(c) || !etat.equals("") && !etat.equals("erreur")) return;
        if (!demandee && (!Telechargement.seul(c) || Etat.verrou(c) || System.currentTimeMillis() - prefs(c).getLong("vue", 0) < SIX_HEURES
                || c.getSystemService(ConnectivityManager.class).isActiveNetworkMetered())) return;
        prefs(c).edit().putLong("vue", System.currentTimeMillis()).apply();
        pourcent = 0;
        dire("telecharge", "");
        FIL.execute(() -> {
            try {
                prendre(c);
                dire("", "");
                Etat.noter(c, "Voix de Rhema : téléchargée");
            } catch (IOException | NoSuchAlgorithmException e) {
                Log.w(Etat.TAG, "Voix de Rhema", e);
                boolean place = "place".equals(e.getMessage());
                boolean montrer = demandee && voulue(c);
                dire(montrer ? "erreur" : "", montrer ? place ? "Il n’y a pas assez de place sur ce téléphone pour sa voix." : "Sa voix n’a pas pu être téléchargée. Vérifie Internet, puis réessaie." : "");
            }
        });
    }

    private static void prendre(Context c) throws IOException, NoSuchAlgorithmException {
        File d = dossier(c);
        File[] anciens = c.getNoBackupFilesDir().listFiles((x, n) -> n.startsWith("voix-") && !n.equals(d.getName()));
        if (anciens != null) for (File a : anciens) Moteur.effacer(a);
        if (!d.isDirectory() && !d.mkdirs()) throw new IOException(d.getPath());
        long total = taille(), reste = total;
        for (Object[] f : FICHIERS) { // ce qui est déjà téléchargé occupe déjà sa place
            File fini = new File(d, (String) f[0]);
            reste -= Math.min((Long) f[1], fini.length() == (Long) f[1] ? fini.length() : new File(d, f[0] + ".partiel").length());
        }
        if (d.getUsableSpace() < reste + 100_000_000L) throw new IOException("place");
        long[] recu = {0};
        for (Object[] f : FICHIERS) {
            String nom = (String) f[0];
            long t = (Long) f[1];
            File fini = new File(d, nom);
            if (fini.length() != t) Telechargement.prendre(c, ID + "-" + nom, new File(d, nom + ".partiel"), fini, t, (String) f[2], n -> {
                if (!voulue(c)) throw new IOException("refusée");
                avancer(recu, n, total);
            });
            else avancer(recu, t, total);
        }
        try (InputStream i = c.getAssets().open("voix/" + TIMBRE); FileOutputStream o = new FileOutputStream(new File(d, TIMBRE))) {
            Moteur.copier(i, o, new byte[1 << 14]);
            o.getFD().sync();
        }
        if (voulue(c) && !new File(d, "complet").createNewFile()) throw new IOException("complet");
    }

    private static void avancer(long[] recu, long n, long total) {
        recu[0] += n;
        int p = (int) Math.min(100, 100 * recu[0] / total);
        if (p == pourcent) return;
        pourcent = p;
        Ecran.signaler("voixrhema");
    }
}
