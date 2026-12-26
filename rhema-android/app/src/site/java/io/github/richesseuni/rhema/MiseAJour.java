package io.github.richesseuni.rhema;

import android.annotation.SuppressLint;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.net.ConnectivityManager;
import android.os.Build;
import android.util.Log;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Mises à jour de l'application, prises sur GitHub. Android n'accepte que la même signature.
 * À partir d'Android 12, elles s'installent seules ; avant, Android demande de confirmer.
 * Reçoit aussi la réponse de l'installateur d'Android.
 */
public class MiseAJour extends BroadcastReceiver {
    private static final String SOURCE = "https://github.com/Richesse-Uni/Richesse-Uni.github.io/releases/download/rhema/";
    private static final long SIX_HEURES = 6 * 3600_000L, CALME = 15 * 60_000L;
    private static final ExecutorService FIL = Executors.newSingleThreadExecutor();

    /** cherche | telecharge | installe | erreur, ou vide. */
    private static volatile String etat = "", message = "";
    private static volatile int pourcent;

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("maj", Context.MODE_PRIVATE); }

    private static File fichier(Context c) { return new File(c.getNoBackupFilesDir(), "maj.apk"); }

    @SuppressWarnings("deprecation")
    private static int code(Context c) {
        try {
            return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionCode;
        } catch (PackageManager.NameNotFoundException impossible) {
            return Integer.MAX_VALUE;
        }
    }

    static boolean auto(Context c) { return prefs(c).getBoolean("auto", true); }

    static void auto(Context c, boolean oui) {
        prefs(c).edit().putBoolean("auto", oui).apply();
        veiller(c);
    }

    static boolean permise(Context c) { return c.getPackageManager().canRequestPackageInstalls(); }

    private static boolean prete(Context c) { return prefs(c).getInt("prete", 0) > code(c) && fichier(c).exists(); }

    static JSONObject lire(Context c) throws JSONException {
        String nom = "";
        try {
            nom = c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionName;
        } catch (PackageManager.NameNotFoundException impossible) {
            Log.w(Etat.TAG, impossible);
        }
        SharedPreferences p = prefs(c);
        return new JSONObject().put("version", nom).put("etat", etat).put("message", message).put("pourcent", pourcent)
                .put("vue", p.getLong("vue", 0)).put("auto", auto(c)).put("permise", permise(c)).put("prete", prete(c))
                .put("nouvelle", p.getInt("code", 0) > code(c) ? p.getString("nom", "") : "").put("taille", p.getLong("taille", 0));
    }

    private static void dire(String e, String m) {
        etat = e;
        message = m;
        Ecran.signaler("maj");
    }

    // --- Vérification régulière ---

    /** Deux fois par jour, en Wi-Fi, même si l'application n'est pas ouverte. */
    static void veiller(Context c) {
        JobScheduler js = c.getSystemService(JobScheduler.class);
        if (!auto(c)) js.cancel(1);
        else if (js.getPendingJob(1) == null) js.schedule(new JobInfo.Builder(1, new ComponentName(c, Veille.class))
                .setPeriodic(12 * 3600_000L).setRequiredNetworkType(JobInfo.NETWORK_TYPE_UNMETERED).setPersisted(true).build());
    }

    /** @param voulue demandée par l'utilisateur : on télécharge tout de suite, quel que soit le réseau. */
    static void chercher(Context c, boolean voulue, Runnable fin) {
        if (!voulue && (!auto(c) || fin == null && System.currentTimeMillis() - prefs(c).getLong("vue", 0) < SIX_HEURES)) {
            if (fin != null) fin.run();
            return;
        }
        FIL.execute(() -> {
            try {
                if (!Etat.verrou(c)) travailler(c, voulue);
            } catch (IOException | JSONException | NoSuchAlgorithmException e) {
                Log.w(Etat.TAG, "Mise à jour", e);
                dire(voulue ? "erreur" : "", voulue ? "La mise à jour n’a pas pu se faire. Vérifie Internet, puis réessaie." : "");
            }
            if (fin != null) fin.run();
        });
    }

    private static void travailler(Context c, boolean voulue) throws IOException, JSONException, NoSuchAlgorithmException {
        if (voulue) dire("cherche", "");
        HttpURLConnection h = ouvrir(c, "version.json", 0);
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        try (InputStream i = h.getInputStream()) { Moteur.copier(i, o, new byte[8192]); }
        JSONObject v = new JSONObject(new String(o.toByteArray(), StandardCharsets.UTF_8));
        int code = v.getInt("code");
        // Le moteur d'écoute est déjà sur le téléphone : la version légère suffit.
        JSONObject f = v.getJSONObject(Moteur.range(c) && Moteur.ID.equals(v.getString("moteur")) ? "legere" : "complete");
        prefs(c).edit().putLong("vue", System.currentTimeMillis()).putInt("code", code).putString("nom", v.getString("nom")).putLong("taille", f.getLong("taille")).apply();
        if (code <= code(c)) {
            if (fichier(c).delete()) Log.i(Etat.TAG, "Ancienne mise à jour effacée");
            dire("", "");
            return;
        }
        if (prefs(c).getInt("prete", 0) != code || !fichier(c).exists()) {
            if (!voulue && c.getSystemService(ConnectivityManager.class).isActiveNetworkMetered()) {
                dire("", ""); // les données mobiles se paient : on attend le Wi-Fi ou ton accord
                return;
            }
            telecharger(c, f, code);
        }
        dire("", "");
        if (voulue || seule(c) && !MainActivity.devant) installer(c);
    }

    private static HttpURLConnection ouvrir(Context c, String nom, long depuis) throws IOException {
        String base = SOURCE;
        File essai = new File(c.getFilesDir(), "maj-source.txt");
        if ((c.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0 && essai.exists()) base = new String(Files.readAllBytes(essai.toPath()), StandardCharsets.UTF_8).trim(); // tests
        HttpURLConnection h = (HttpURLConnection) new URL(base + nom).openConnection();
        h.setConnectTimeout(15_000);
        h.setReadTimeout(30_000);
        h.setUseCaches(false);
        h.setRequestProperty("User-Agent", "Rhema");
        if (depuis > 0) h.setRequestProperty("Range", "bytes=" + depuis + "-");
        int r = h.getResponseCode();
        if (r != 200 && r != 206) throw new IOException(nom + " : " + r);
        return h;
    }

    private static void telecharger(Context c, JSONObject f, int code) throws IOException, JSONException, NoSuchAlgorithmException {
        File partiel = new File(c.getNoBackupFilesDir(), "maj-" + code + ".partiel");
        File[] restes = c.getNoBackupFilesDir().listFiles((d, n) -> n.endsWith(".partiel") && !n.equals(partiel.getName()));
        if (restes != null) for (File r : restes) r.delete();
        long taille = f.getLong("taille"), deja = partiel.length();
        if (c.getNoBackupFilesDir().getUsableSpace() < 2 * taille + 50_000_000L) throw new IOException("place insuffisante");
        pourcent = 0;
        dire("telecharge", "");
        if (deja < taille) {
            HttpURLConnection h = ouvrir(c, f.getString("fichier"), deja); // reprend un téléchargement interrompu
            boolean suite = h.getResponseCode() == 206;
            long recu = suite ? deja : 0;
            byte[] b = new byte[1 << 16];
            try (InputStream i = h.getInputStream(); OutputStream o = new FileOutputStream(partiel, suite)) {
                for (int n; (n = i.read(b)) > 0; ) {
                    o.write(b, 0, n);
                    recu += n;
                    int p = (int) (100 * recu / taille);
                    if (p != pourcent) {
                        pourcent = p;
                        Ecran.signaler("maj");
                    }
                }
            }
        }
        MessageDigest m = MessageDigest.getInstance("SHA-256");
        byte[] b = new byte[1 << 16];
        try (InputStream i = new FileInputStream(partiel)) { for (int n; (n = i.read(b)) > 0; ) m.update(b, 0, n); }
        StringBuilder s = new StringBuilder();
        for (byte x : m.digest()) s.append(String.format("%02x", x));
        if (!s.toString().equals(f.getString("sha256"))) {
            partiel.delete();
            throw new IOException("fichier incomplet ou modifié");
        }
        fichier(c).delete();
        if (!partiel.renameTo(fichier(c))) throw new IOException("renommage");
        prefs(c).edit().putInt("prete", code).commit();
    }

    // --- Installation ---

    /** À partir d'Android 12, une application peut se remplacer elle-même sans question. Si Android a quand même demandé, on n'insiste pas. */
    private static boolean seule(Context c) {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && permise(c) && prefs(c).getInt("question", 0) != prefs(c).getInt("prete", 0);
    }

    /** Jamais pendant une lecture, ni juste avant l'heure : l'application s'arrête un instant pour se remplacer. */
    static void installer(Context c) {
        if (!prete(c)) { // fichier effacé entre-temps : on le reprend, puis on revient ici
            chercher(c, true, null);
            return;
        }
        long t = System.currentTimeMillis();
        if (Etat.verrou(c) || Etat.prochain(c, t) - t < CALME) {
            dire("", "La mise à jour se fera après ta lecture.");
            return;
        }
        FIL.execute(() -> {
            dire("installe", "");
            PackageInstaller pi = c.getPackageManager().getPackageInstaller();
            PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
            p.setAppPackageName(c.getPackageName());
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) p.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
            int id = -1;
            try {
                id = pi.createSession(p);
                try (PackageInstaller.Session s = pi.openSession(id)) {
                    try (InputStream i = new FileInputStream(fichier(c)); OutputStream o = s.openWrite("rhema", 0, fichier(c).length())) {
                        Moteur.copier(i, o, new byte[1 << 16]);
                        s.fsync(o);
                    }
                    Etat.noter(c, "Mise à jour confiée à Android");
                    @SuppressLint("InlinedApi") int modifiable = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? PendingIntent.FLAG_MUTABLE : 0; // Android y ajoute sa réponse
                    s.commit(PendingIntent.getBroadcast(c, 3, new Intent(c, MiseAJour.class), PendingIntent.FLAG_UPDATE_CURRENT | modifiable).getIntentSender());
                }
            } catch (IOException | RuntimeException e) {
                Log.e(Etat.TAG, "Installation", e);
                if (id >= 0) try { pi.abandonSession(id); } catch (RuntimeException deja) { Log.w(Etat.TAG, deja); }
                dire("erreur", "Android n’a pas pu installer la mise à jour. Réessaie.");
            }
        });
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onReceive(Context c, Intent i) {
        int r = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (r == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            dire("", "");
            Intent question = i.getParcelableExtra(Intent.EXTRA_INTENT);
            MainActivity a = MainActivity.courante;
            if (question != null && a != null && MainActivity.devant && !Etat.verrou(c)) a.lancer(question, 0);
            else {
                prefs(c).edit().putInt("question", prefs(c).getInt("prete", 0)).apply(); // l'accueil proposera « Installer »
                try {
                    c.getPackageManager().getPackageInstaller().abandonSession(i.getIntExtra(PackageInstaller.EXTRA_SESSION_ID, -1));
                } catch (RuntimeException deja) {
                    Log.w(Etat.TAG, deja);
                }
            }
        } else if (r == PackageInstaller.STATUS_FAILURE_ABORTED) {
            dire("", ""); // « Annuler »
        } else if (r != PackageInstaller.STATUS_SUCCESS) {
            Etat.noter(c, "Mise à jour refusée par Android : " + i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
            if (r == PackageInstaller.STATUS_FAILURE_INVALID || r == PackageInstaller.STATUS_FAILURE_CONFLICT) fichier(c).delete();
            dire("erreur", "Android a refusé la mise à jour. Réessaie plus tard.");
        }
    }
}
