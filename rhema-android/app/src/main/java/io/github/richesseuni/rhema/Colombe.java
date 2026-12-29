package io.github.richesseuni.rhema;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioTimestamp;
import android.media.AudioTrack;
import android.media.PlaybackParams;
import android.os.Handler;
import android.os.Looper;
import android.os.Process;
import android.os.SystemClock;
import android.util.Log;

import com.k2fsa.sherpa.onnx.GenerationConfig;
import com.k2fsa.sherpa.onnx.OfflineTts;
import com.k2fsa.sherpa.onnx.OfflineTtsConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsSupertonicModelConfig;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/**
 * La voix de Rhema : elle dit n'importe quel texte, dans le téléphone, sans Internet.
 * Un fil compose les phrases d'avance pendant qu'un autre les fait entendre.
 */
final class Colombe {
    /** Ce qui la rend légère : dite plus lentement, puis jouée plus vite, trois demi-tons plus haut. Comme dans donnees/voix.py. */
    private static final double LEGER = Math.pow(2, 3 / 12.0);
    private static final float DEBIT = 1; // plus lent, elle bégaie (« je peux je peux ») ; plus vite, elle avale des mots
    private static final int PAS = 8, PAS_VITE = 5, SOUFFLE = 190, GROUPE = 110;
    private static final float SEUIL = .012f;
    private static final String ELAN = "Écoute bien. . "; // le second point rend le silence net

    /** Prévenue si la voix ne marche pas sur ce téléphone : la voix d'Android dit alors le texte à sa place. */
    interface Panne { void remplacer(); }

    private static final class Son {
        final float[] x;
        final int texte;
        final boolean debut, fin;
        Son(float[] x, int texte, boolean debut, boolean fin) { this.x = x; this.texte = texte; this.debut = debut; this.fin = fin; }
    }

    private static final Son BOUT = new Son(new float[0], -1, false, false);

    private final Context c;
    private final Parole.Sortie sortie;
    private final ExecutorService tete = Executors.newSingleThreadExecutor(), bec = Executors.newSingleThreadExecutor();
    private final Handler h = new Handler(Looper.getMainLooper());
    private final Runnable repos = () -> tete.execute(this::liberer);
    private volatile int tour; // une prise de parole ; la suivante fait taire la précédente
    private OfflineTts voix;   // seulement depuis « tete »
    private int hz;
    private volatile int prevu; // le dernier texte à préparer ; les précédents ne servent plus
    /** Ce qu'elle vient de composer, pour le redire aussitôt. Seulement depuis « tete ». */
    private final LinkedHashMap<String, short[]> memoire = new LinkedHashMap<>(16, .75f, true);
    private static final int MEMOIRE = 5_000_000; // une minute et demie de son, 10 Mo

    Colombe(Context c, Parole.Sortie s) {
        this.c = c;
        this.sortie = s;
    }

    /** @param roucoule elle parle en son nom : un petit roucoulement d'abord, et ses phrases par petits groupes. */
    void lire(List<String> textes, float vitesse, boolean roucoule, Panne panne) {
        int n = ++tour;
        h.removeCallbacks(repos);
        BlockingQueue<Son> file = new ArrayBlockingQueue<>(4);
        tete.execute(() -> composer(n, textes, vitesse, roucoule, file, panne));
        bec.execute(() -> chanter(n, file, vitesse, roucoule));
    }

    /** Se tient prête : charge la voix et compose d'avance le début du texte, s'il y en a un. */
    void preparer(String texte) {
        int n = ++prevu;
        h.removeCallbacks(repos);
        tete.execute(() -> {
            if (n != prevu) return;
            try {
                List<String> l = phrases(texte);
                if (!l.isEmpty()) composer(l.get(0), 1, false, l.size() == 1);
                charger();
                VoixRhema.innocenter(c);
            } catch (RuntimeException | UnsatisfiedLinkError e) {
                echouer(e);
            }
            bientotRepos();
        });
    }

    void arreter() {
        tour++;
        bientotRepos();
    }

    /** Une minute sans parler : la mémoire est rendue. */
    private void bientotRepos() {
        h.removeCallbacks(repos);
        h.postDelayed(repos, 60_000);
    }

    /** Rend la mémoire : le moteur d'écoute en a besoin. */
    void reposer() {
        tour++;
        prevu++;
        h.removeCallbacks(repos);
        tete.execute(() -> {
            memoire.clear();
            liberer();
        });
    }

    private void liberer() {
        if (voix == null) return;
        voix.release();
        voix = null;
        VoixRhema.innocenter(c); // chargée puis libérée sans incident
    }

    // --- Composer ---

    private void charger() {
        if (voix != null) return;
        VoixRhema.prefs(c).edit().putInt("chutes", VoixRhema.prefs(c).getInt("chutes", 0) + 1).commit(); // effacé dès qu'elle a parlé
        OfflineTtsSupertonicModelConfig m = new OfflineTtsSupertonicModelConfig();
        m.setTtsJson(VoixRhema.chemin(c, "reglages.json"));
        m.setUnicodeIndexer(VoixRhema.chemin(c, "caracteres.bin"));
        m.setDurationPredictor(VoixRhema.chemin(c, "duree.onnx"));
        m.setTextEncoder(VoixRhema.chemin(c, "texte.onnx"));
        m.setVectorEstimator(VoixRhema.chemin(c, "estimateur.onnx"));
        m.setVocoder(VoixRhema.chemin(c, "vocodeur.onnx"));
        m.setVoiceStyle(VoixRhema.chemin(c, VoixRhema.TIMBRE));
        OfflineTtsConfig cfg = new OfflineTtsConfig();
        cfg.getModel().setSupertonic(m);
        cfg.getModel().setNumThreads(Math.max(2, Math.min(4, Runtime.getRuntime().availableProcessors() / 2)));
        voix = new OfflineTts(null, cfg);
        hz = voix.sampleRate();
    }

    private void composer(int n, List<String> textes, float vitesse, boolean ponctue, BlockingQueue<Son> file, Panne panne) {
        if (n != tour) return;
        boolean dit = false;
        try {
            long t0 = SystemClock.elapsedRealtime();
            for (int i = 0; i < textes.size(); i++) {
                List<String> l = ponctue ? groupes(textes.get(i)) : phrases(textes.get(i));
                if (l.isEmpty() && !deposer(n, file, new Son(new float[0], i, true, true))) return; // verset absent de cette version
                for (int k = 0; k < l.size(); k++) {
                    if (n != tour) return;
                    boolean fin = k == l.size() - 1;
                    float[] x = composer(l.get(k), vitesse, ponctue, fin);
                    if (!dit) {
                        dit = true;
                        VoixRhema.innocenter(c);
                        Etat.noter(c, String.format(Locale.FRANCE, "Rhema parle après %.1f s", (SystemClock.elapsedRealtime() - t0) / 1000f));
                    }
                    if (!deposer(n, file, new Son(x, i, k == 0, fin))) return;
                }
            }
            deposer(n, file, BOUT);
            if (n == tour) bientotRepos();
        } catch (RuntimeException | UnsatisfiedLinkError e) {
            echouer(e);
            if (n == tour) { // un autre texte a pu être demandé entre-temps
                tour++;
                panne.remplacer();
            }
        }
    }

    private void echouer(Throwable e) {
        Log.e(Etat.TAG, "Voix de Rhema", e);
        Etat.noter(c, "Voix de Rhema impossible : " + e);
        VoixRhema.prefs(c).edit().putInt("chutes", 2).commit();
        Ecran.signaler("voixrhema");
    }

    /** Un morceau de texte, prêt à être entendu ; repris de sa mémoire si elle vient de le composer. */
    private float[] composer(String t, float vitesse, boolean ponctue, boolean fin) {
        String cle = (ponctue ? "p" : "") + (fin ? "f" : "") + '|' + t;
        short[] su = memoire.get(cle);
        if (su != null) {
            float[] x = new float[su.length];
            for (int i = 0; i < x.length; i++) x[i] = su[i] / 32767f;
            return x;
        }
        boolean neuve = voix == null, presse = VoixRhema.prefs(c).getBoolean("presse", false);
        long t0 = SystemClock.elapsedRealtime();
        charger();
        long t1 = SystemClock.elapsedRealtime();
        GenerationConfig g = new GenerationConfig();
        g.setSpeed(DEBIT); // la vitesse choisie s'applique au son, dans « chanter » : lui demander un autre débit abîme les mots
        g.setExtra(new HashMap<>(Collections.singletonMap("lang", "fr")));
        g.setNumSteps(presse ? PAS_VITE : PAS);
        String net = t.replace(". ", ". . "); // d'un seul point, elle s'arrêtait mal une fois sur cinq
        float[] brut = null;
        if (ponctue || !presse) brut = sansElan(voix.generateWithConfig(ELAN + net, g).getSamples(), hz);
        if (brut == null) brut = voix.generateWithConfig(net, g).getSamples();
        long mis = SystemClock.elapsedRealtime() - t1;
        float[] x = ponctuer(finir(brut, hz), t, hz * LEGER, fin && !ponctue ? .6 : 0);
        double duree = x.length / (hz * LEGER);
        if (neuve) Etat.noter(c, String.format(Locale.FRANCE, "Voix de Rhema : prête en %.1f s, %.1f s de parole composées en %.1f s", (t1 - t0) / 1000f, duree, mis / 1000f));
        else mesurer(mis / 1000.0 * vitesse / duree, presse); // la première fois ne compte pas : l'application est encore en train de s'ouvrir
        su = new short[x.length];
        for (int i = 0; i < x.length; i++) su[i] = (short) (Math.max(-1, Math.min(1, x[i])) * 32767);
        memoire.put(cle, su);
        int total = 0;
        for (short[] y : memoire.values()) total += y.length;
        for (Iterator<short[]> i = memoire.values().iterator(); total > MEMOIRE && i.hasNext(); i.remove()) total -= i.next().length; // les plus anciens d'abord
        return x;
    }

    /** Sur un téléphone lent, elle compose plus vite, avec un peu moins de finesse. S'il reste trop lent, la Bible est lue par la voix d'Android. */
    private void mesurer(double r, boolean presse) {
        VoixRhema.prefs(c).edit().putBoolean("presse", presse || r > .7).putBoolean("lente", presse && r > .95).apply();
    }

    private boolean deposer(int n, BlockingQueue<Son> file, Son s) {
        try {
            while (n == tour) if (file.offer(s, 100, TimeUnit.MILLISECONDS)) return true;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        return false;
    }

    /** Un verset se dit d'un seul souffle : coupé en petits morceaux, il est mal articulé. Seul un texte long est partagé, à la ponctuation, en morceaux de taille voisine. */
    static List<String> phrases(String t) {
        List<String> l = new ArrayList<>();
        t = t.trim();
        while (t.length() > SOUFFLE) {
            int but = t.length() / (t.length() / SOUFFLE + 1), ou = -1;
            double mieux = Double.MAX_VALUE;
            for (int i = 40; i < t.length() - 40; i++) {
                if (t.charAt(i) != ' ') continue;
                char p = t.charAt(i - 1);
                double x = Math.abs(i - but) + (".!?".indexOf(p) >= 0 ? 0 : ";:".indexOf(p) >= 0 ? 25 : p == ',' ? 60 : 200) + (i > SOUFFLE ? 300 : 0);
                if (x < mieux) {
                    mieux = x;
                    ou = i;
                }
            }
            if (ou < 0) break;
            l.add(t.substring(0, ou).trim());
            t = t.substring(ou).trim();
        }
        if (!t.isEmpty()) l.add(t);
        return l;
    }

    /** Ses messages enchaînent des phrases courtes : elle les dit par petits groupes de phrases entières. Plus long, elle se répète ; plus court, elle articule mal. */
    static List<String> groupes(String t) {
        List<String> l = new ArrayList<>();
        String g = "";
        for (String p : t.trim().split("(?<=[.!?])\\s+")) {
            if (g.length() >= 45 && (l.isEmpty() || g.length() + p.length() > GROUPE)) { // le premier est court, pour parler plus tôt
                l.add(g);
                g = "";
            }
            g = (g + " " + p).trim();
        }
        int d = l.size() - 1;
        if (g.length() < 45 && d >= 0 && l.get(d).length() + g.length() < SOUFFLE) l.set(d, l.get(d) + " " + g);
        else l.add(g);
        List<String> r = new ArrayList<>();
        for (String x : l) r.addAll(phrases(x));
        return r;
    }

    /** La voix articule mal ses tout premiers mots (« Allez » devient « Alice »). Elle dit donc d'abord ELAN, que l'on coupe au silence qui le suit. Rien si ce silence est introuvable. */
    static float[] sansElan(float[] x, int hz) {
        int w = hz / 100, n = x.length / w, i = 0;
        while (i < n && calme(x, i * w, w)) i++;
        int debut = i, trop = debut + 85; // plus loin, ce serait un silence du texte, et son premier mot serait perdu
        for (i += 45; i < Math.min(n, trop); i++) {
            int j = i;
            while (j < n && calme(x, j * w, w)) j++;
            if (j - i >= 15) return j < n - 20 ? Arrays.copyOfRange(x, (j - 3) * w, x.length) : null;
            i = j;
        }
        return null;
    }

    /** Enlève les blancs du début et de la fin, égalise le volume. */
    static float[] finir(float[] x, int hz) {
        float max = 0;
        for (float v : x) max = Math.max(max, Math.abs(v));
        if (max == 0) return new float[hz / 10];
        float k = .8f / max;
        int a = 0, b = x.length - 1;
        while (a < b && Math.abs(x[a]) * k < SEUIL) a++;
        while (b > a && Math.abs(x[b]) * k < SEUIL) b--;
        a = Math.max(0, a - hz / 55);
        b = Math.min(x.length, b + hz / 12);
        int fondu = Math.min(b - a, hz / 30);
        float[] y = new float[b - a];
        for (int i = a; i < b; i++) y[i - a] = x[i] * k * (b - i < fondu ? (b - i) / (float) fondu : 1);
        return y;
    }

    /** La durée d'une pause, en secondes, selon le signe. */
    private static double pause(char p) { return p == '.' || p == '!' || p == '?' ? .5 : p == ';' || p == ':' ? .35 : p == ',' ? .22 : 0; }

    /**
     * Livrée à elle-même, la voix s'arrête au hasard en fin de phrase, de rien du tout à plus d'une seconde. Chaque silence prend ici la durée du signe
     * le plus proche ; les points choisissent d'abord. Les phrases restent composées ensemble, car une phrase courte seule est mal articulée.
     * @param f échantillons par seconde, tels qu'on les entend.
     * @param ligne la pause en fin de verset, comme à la ligne ; 0 sinon.
     */
    static float[] ponctuer(float[] x, String t, double f, double ligne) {
        int w = (int) (.01 * f), n = x.length / w;
        List<int[]> s = new ArrayList<>();
        for (int i = 6; i < n; i++) {
            int j = i;
            while (j < n && calme(x, j * w, w)) j++;
            if (j - i >= 6 && j < n - 3) s.add(new int[]{i * w, j * w});
            i = j;
        }
        double[] veut = new double[s.size()];
        for (double rang : new double[]{.5, .35, .22}) for (int i = 0; i < t.length() - 1; i++) {
            if (t.charAt(i + 1) != ' ' || pause(t.charAt(i)) != rang) continue;
            int choix = -1;
            double mieux = .1;
            for (int k = 0; k < veut.length; k++) {
                double ecart = Math.abs((s.get(k)[0] + s.get(k)[1]) / 2. / x.length - (double) i / t.length());
                if (veut[k] == 0 && ecart < mieux) {
                    mieux = ecart;
                    choix = k;
                }
            }
            if (choix >= 0) veut[choix] = rang;
        }
        double fin = pause(t.charAt(t.length() - 1)), apres = Math.max(fin > 0 ? fin : .12, ligne); // coupé sans signe, un long verset s'enchaîne
        float[] y = new float[x.length + (int) ((s.size() * .5 + apres) * f)];
        int de = 0, a = 0;
        for (int k = 0; k < veut.length; k++) {
            int u = s.get(k)[0], v = s.get(k)[1], garde = Math.min(v - u, (int) ((veut[k] > 0 ? veut[k] : .15) * f)), g = garde / 2;
            System.arraycopy(x, de, y, a, u + g - de);
            a += u + g - de;
            if (veut[k] > 0) a += Math.max(0, (int) (veut[k] * f) - garde);
            de = v - (garde - g);
        }
        System.arraycopy(x, de, y, a, x.length - de);
        return Arrays.copyOf(y, a + x.length - de + (int) ((apres - .08) * f));
    }

    private static boolean calme(float[] x, int de, int n) {
        for (int i = de; i < de + n; i++) if (Math.abs(x[i]) >= .016f) return false;
        return true;
    }

    // --- Faire entendre ---

    private void chanter(int n, BlockingQueue<Son> file, float vitesse, boolean roucoule) {
        if (n != tour) return;
        Process.setThreadPriority(Process.THREAD_PRIORITY_AUDIO);
        AudioTrack p = null;
        try {
            int f = (int) Math.round(44100 * LEGER), min = AudioTrack.getMinBufferSize(f, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_FLOAT), tampon = Math.max(2 * min, f); // un quart de seconde
            p = new AudioTrack.Builder()
                    .setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
                    .setAudioFormat(new AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_FLOAT).setSampleRate(f).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
                    .setBufferSizeInBytes(tampon).setTransferMode(AudioTrack.MODE_STREAM).build();
            if (vitesse != 1) ralentir(p, vitesse);
            Son s = null;
            p.play();
            if (roucoule) jouer(n, p, roucoulement()); // aussitôt, pendant qu'elle compose sa première phrase
            int dernier = -1;
            while (n == tour) {
                if (s == null) {
                    s = file.poll(100, TimeUnit.MILLISECONDS);
                    continue;
                }
                if (s == BOUT) break;
                if (dernier >= 0) sortie.dire("fini", String.valueOf(dernier));
                dernier = -1;
                if (s.debut) sortie.dire("verset", String.valueOf(s.texte));
                jouer(n, p, s.x);
                if (s.fin) dernier = s.texte;
                s = null;
            }
            if (n != tour) return;
            jouer(n, p, new float[tampon / 4 + 1024]); // pousse les derniers mots hors du tampon
            p.stop();
            if (n == tour && dernier >= 0) sortie.dire("fini", String.valueOf(dernier));
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (IOException | RuntimeException e) {
            Log.e(Etat.TAG, "Son", e);
            if (n == tour) {
                tour++;
                sortie.dire("erreur", "Le son n’a pas pu être joué. Réessaie.");
            }
        } finally {
            if (p != null) {
                if (n != tour && p.getPlayState() == AudioTrack.PLAYSTATE_PLAYING) {
                    p.pause();
                    p.flush();
                }
                p.release();
            }
        }
    }

    /** Le son va plus ou moins vite, sans changer de hauteur. Refusé par le téléphone, elle lit à sa vitesse normale. */
    private void ralentir(AudioTrack p, float vitesse) {
        try {
            p.setPlaybackParams(new PlaybackParams().allowDefaults().setPitch(1).setSpeed(vitesse));
        } catch (IllegalArgumentException | IllegalStateException e) {
            Etat.noter(c, "Vitesse de lecture refusée : " + vitesse);
        }
    }

    private AudioTrack piste;
    private long ecrit; // échantillons déjà confiés à cette piste

    /** Par petits morceaux, pour se taire dès qu'on le lui demande. L'interface reçoit le volume du son, et où l'on en est : le bec de Rhema le suit. */
    private void jouer(int n, AudioTrack p, float[] x) throws IOException {
        if (p != piste) {
            piste = p;
            ecrit = 0;
        }
        long debut = ecrit, seconde = p.getSampleRate();
        for (int i = 0, vu = -1; i < x.length && n == tour; ) {
            if (vu < 0 || i - vu >= seconde) { // au début, puis chaque seconde pour rester bien calé
                float v = p.getPlaybackParams().getSpeed();
                sortie.dire("bouche", (entendu(p, v) - debut) * 1000 / seconde + " " + v + (vu < 0 ? " " + niveaux(x, (int) seconde) : ""));
                vu = i;
            }
            int k = p.write(x, i, Math.min(2400, x.length - i), AudioTrack.WRITE_BLOCKING);
            if (k < 0) throw new IOException("son " + k);
            i += k;
            ecrit += k;
        }
    }

    /** L'échantillon que l'on entend en ce moment : ce qui attend encore dans les tampons, ou dans des écouteurs sans fil, ne compte pas. */
    private long entendu(AudioTrack p, float vitesse) {
        AudioTimestamp t = new AudioTimestamp();
        long f = p.getSampleRate(), k = p.getTimestamp(t) && t.framePosition > 0
                ? t.framePosition + (long) ((System.nanoTime() - t.nanoTime) / 1e9 * f * vitesse)
                : (p.getPlaybackHeadPosition() & 0xffffffffL) - f / 20;
        return Math.min(ecrit, k);
    }

    /** Le volume toutes les 40 ms, de 0 à z. Le même calcul que « niveaux » dans rhema/colombe.js. */
    static String niveaux(float[] x, int f) {
        int w = Math.round(f * .04f), n = (x.length + w - 1) / w;
        double[] l = new double[n];
        for (int i = 0; i < n; i++) {
            int a = i * w, b = Math.min(x.length, a + w);
            for (int j = a; j < b; j++) l[i] += x[j] * x[j];
            l[i] = Math.sqrt(l[i] / (b - a));
        }
        double[] tri = l.clone();
        Arrays.sort(tri);
        double fort = Math.max(.03, n > 0 ? tri[(int) (n * .9)] : 0);
        StringBuilder s = new StringBuilder(n);
        for (double v : l) s.append(Character.forDigit((int) Math.round(35 * Math.pow(Math.max(0, Math.min(1, (v / fort - .1) / .9)), .6)), 36));
        return s.toString();
    }

    private float[] roucoulement() throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        try (InputStream i = c.getAssets().open("voix/roucoule.pcm")) { Moteur.copier(i, o, new byte[1 << 14]); }
        byte[] b = o.toByteArray();
        float[] x = new float[b.length / 2];
        for (int i = 0; i < x.length; i++) x[i] = (short) (b[2 * i] & 255 | b[2 * i + 1] << 8) / 32768f;
        return x;
    }
}
