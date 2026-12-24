package io.github.richesseuni.rhema;

import android.annotation.SuppressLint;
import android.app.ActivityManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.os.Handler;
import android.os.Looper;
import android.os.Process;
import android.os.SystemClock;
import android.util.Log;

import com.k2fsa.sherpa.onnx.OfflineCanaryModelConfig;
import com.k2fsa.sherpa.onnx.OfflineRecognizer;
import com.k2fsa.sherpa.onnx.OfflineRecognizerConfig;
import com.k2fsa.sherpa.onnx.OfflineStream;
import com.k2fsa.sherpa.onnx.SileroVadModelConfig;
import com.k2fsa.sherpa.onnx.SpeechSegment;
import com.k2fsa.sherpa.onnx.Vad;
import com.k2fsa.sherpa.onnx.VadModelConfig;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Locale;
import java.util.concurrent.LinkedBlockingQueue;

/**
 * Dictée intégrée, sans Internet. Le micro reste ouvert du début à la fin : le son est découpé aux silences,
 * et chaque phrase attend son tour d'être transcrite. Un téléphone lent prend du retard, il ne perd aucun mot.
 */
final class Dictee {
    private static final int HZ = 16000, BLOC = 512;
    private static final int MARGE_AVANT = HZ / 4, MARGE_APRES = HZ / 10, MEMOIRE = HZ * 40;

    private static final class Phrase {
        final int seance;
        final float[] son;
        Phrase(int seance, float[] son) { this.seance = seance; this.son = son; }
    }

    private final Context c;
    private final Voix.Sortie sortie;
    private final Handler h = new Handler(Looper.getMainLooper());
    private final LinkedBlockingQueue<Phrase> file = new LinkedBlockingQueue<>();
    private final Runnable repos = this::liberer;
    private Thread cerveau;
    private volatile int seance; // une lecture ; les phrases d'une lecture finie sont oubliées
    private volatile int prise;  // une ouverture du micro ; après une pause, la lecture continue
    private volatile boolean active;

    Dictee(Context c, Voix.Sortie sortie) {
        this.c = c;
        this.sortie = sortie;
    }

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("moteur", Context.MODE_PRIVATE); }

    /** Le moteur demande environ 600 Mo de mémoire. S'il a déjà fait tomber l'application deux fois, on reprend celui d'Android. */
    static boolean possible(Context c) {
        ActivityManager.MemoryInfo m = new ActivityManager.MemoryInfo();
        c.getSystemService(ActivityManager.class).getMemoryInfo(m);
        return m.totalMem > 2_300_000_000L && prefs(c).getInt("chutes", 0) < 2 && (Moteur.range(c) || Moteur.embarque(c));
    }

    void demarrer() {
        if (active) return;
        active = true;
        h.removeCallbacks(repos);
        int s = seance, n = ++prise;
        preparer();
        new Thread(() -> ecouter(s, n), "micro").start();
    }

    /** @param finir transcrire encore ce qui vient d'être dit (pause), ou tout oublier (la lecture est finie). */
    void arreter(boolean finir) {
        if (!finir) {
            seance++;
            file.clear();
        }
        active = false;
        h.removeCallbacks(repos);
        h.postDelayed(repos, 90_000);
    }

    /** Charge le moteur d'avance, pour que les premiers mots s'allument vite. */
    void preparer() {
        if (cerveau != null) return;
        file.clear();
        cerveau = new Thread(this::transcrire, "dictee");
        cerveau.start();
    }

    private void liberer() {
        if (active || cerveau == null) return;
        if (Etat.verrou(c)) {
            h.postDelayed(repos, 90_000);
            return;
        }
        cerveau.interrupt();
        cerveau = null;
    }

    private void dire(int s, String e, String t) { h.post(() -> { if (s == seance) sortie.dire(e, t); }); }

    // --- Micro ---

    private interface Source { int lire(short[] b) throws IOException; }

    @SuppressLint("MissingPermission") // vérifiée dans Pont.ecouter
    private void ecouter(int s, int n) {
        Process.setThreadPriority(Process.THREAD_PRIORITY_AUDIO);
        SileroVadModelConfig silero = new SileroVadModelConfig();
        silero.setModel("moteur/silence.onnx");
        silero.setThreshold(0.35f);
        silero.setMinSilenceDuration(0.45f);
        silero.setMinSpeechDuration(0.15f);
        silero.setMaxSpeechDuration(9f);
        silero.setWindowSize(BLOC);
        VadModelConfig cfg = new VadModelConfig();
        cfg.setSileroVadModelConfig(silero);
        cfg.setSampleRate(HZ);
        cfg.setNumThreads(1);
        Vad vad = new Vad(c.getAssets(), cfg);
        AudioRecord r = null;
        InputStream essai = null;
        try {
            Source source;
            File f = new File(c.getFilesDir(), "micro.wav");
            if ((c.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0 && f.exists()) { // tests : une voix enregistrée remplace le micro
                InputStream i = essai = new FileInputStream(f);
                if (i.skip(44) != 44) throw new IOException("micro.wav");
                source = b -> lireFichier(i, b);
            } else {
                r = ouvrir(s, n);
                if (r == null) return;
                AudioRecord ar = r;
                source = b -> ar.read(b, 0, b.length);
            }
            boucle(s, n, vad, source, essai != null);
        } catch (IOException e) {
            Log.e(Etat.TAG, "Micro", e);
            dire(s, "erreur", "Le micro s’est arrêté. Touche le bouton pour reprendre.");
            h.post(() -> { if (n == prise) active = false; });
        } finally {
            if (r != null) r.release();
            if (essai != null) try { essai.close(); } catch (IOException e) { Log.w(Etat.TAG, e); }
            vad.release();
        }
    }

    private static int lireFichier(InputStream i, short[] b) throws IOException {
        byte[] o = new byte[b.length * 2];
        int n = Math.max(0, i.read(o));
        for (int k = 0; k < b.length; k++) b[k] = k * 2 + 1 < n ? (short) (o[k * 2] & 255 | o[k * 2 + 1] << 8) : 0;
        SystemClock.sleep(b.length * 1000L / HZ);
        return b.length;
    }

    @SuppressLint("MissingPermission")
    private AudioRecord ouvrir(int s, int prises) {
        int taille = Math.max(HZ * 4, AudioRecord.getMinBufferSize(HZ, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)); // 2 secondes d'avance
        for (int essai = 0; active && prises == prise; essai++) {
            for (int source : new int[]{MediaRecorder.AudioSource.VOICE_RECOGNITION, MediaRecorder.AudioSource.MIC}) {
                AudioRecord r = new AudioRecord(source, HZ, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, taille);
                if (r.getState() == AudioRecord.STATE_INITIALIZED) {
                    r.startRecording();
                    if (r.getRecordingState() == AudioRecord.RECORDSTATE_RECORDING) return r;
                }
                r.release();
            }
            dire(s, essai < 8 ? "souci" : "erreur", "Le micro est occupé par une autre application…");
            if (essai >= 8) {
                h.post(() -> { if (prises == prise) active = false; });
                return null;
            }
            SystemClock.sleep(1000);
        }
        return null;
    }

    private void boucle(int s, int prises, Vad vad, Source source, boolean essai) throws IOException {
        short[] b = new short[BLOC];
        float[] x = new float[BLOC], memoire = new float[MEMOIRE];
        long total = 0, muet = 0;
        boolean parlait = false;
        while (active && prises == prise) {
            int n = 0;
            if (essai) n = source.lire(b);
            else while (n < BLOC) {
                short[] reste = n == 0 ? b : new short[BLOC - n];
                int k = source.lire(reste);
                if (k <= 0) throw new IOException("lecture " + k);
                if (n > 0) System.arraycopy(reste, 0, b, n, k);
                n += k;
            }
            boolean zero = true;
            for (int i = 0; i < BLOC; i++) {
                zero &= b[i] == 0;
                x[i] = b[i] / 32768f;
                memoire[(int) ((total + i) % MEMOIRE)] = x[i];
            }
            total += BLOC;
            muet = zero ? muet + BLOC : 0;
            if (!essai && muet == BLOC * 156L) dire(s, "souci", "Le micro n’envoie aucun son. Vérifie qu’il n’est pas coupé dans les réglages rapides du téléphone."); // 5 secondes
            vad.acceptWaveform(x);
            boolean parle = vad.isSpeechDetected();
            if (parle && !parlait) dire(s, "parle", "");
            parlait = parle;
            vider(s, vad, memoire, total);
        }
        if (s == seance) { // pause : on garde la phrase commencée
            vad.flush();
            vider(s, vad, memoire, total);
        }
    }

    private void vider(int s, Vad vad, float[] memoire, long total) {
        while (!vad.empty()) {
            SpeechSegment p = vad.front();
            vad.pop();
            long de = Math.max(Math.max(0, total - MEMOIRE), p.getStart() - MARGE_AVANT);
            long a = Math.min(total, (long) p.getStart() + p.getSamples().length + MARGE_APRES);
            float[] son = new float[(int) (a - de)];
            for (int i = 0; i < son.length; i++) son[i] = memoire[(int) ((de + i) % MEMOIRE)];
            file.add(new Phrase(s, son));
            dire(s, "cherche", "");
        }
    }

    // --- Transcription ---

    private void transcrire() {
        OfflineRecognizer r = null;
        boolean premier = true;
        Moteur.ranger(c);
        prefs(c).edit().putInt("chutes", prefs(c).getInt("chutes", 0) + 1).commit(); // effacé dès qu'une phrase est transcrite
        try {
            long t0 = SystemClock.elapsedRealtime();
            OfflineCanaryModelConfig canary = new OfflineCanaryModelConfig();
            canary.setEncoder(Moteur.chemin(c, "encodeur.onnx"));
            canary.setDecoder(Moteur.chemin(c, "decodeur.onnx"));
            canary.setSrcLang("fr");
            canary.setTgtLang("fr");
            canary.setUsePnc(true); // majuscules, virgules et apostrophes
            OfflineRecognizerConfig cfg = new OfflineRecognizerConfig();
            cfg.getModelConfig().setCanary(canary);
            cfg.getModelConfig().setTokens(Moteur.chemin(c, "mots.txt"));
            cfg.getModelConfig().setNumThreads(Math.max(1, Math.min(4, Runtime.getRuntime().availableProcessors() / 2)));
            r = new OfflineRecognizer(Moteur.range(c) ? null : c.getAssets(), cfg);
            long charge = SystemClock.elapsedRealtime() - t0;
            while (!Thread.currentThread().isInterrupted()) {
                Phrase p = file.take();
                if (p.seance != seance) continue;
                long t = SystemClock.elapsedRealtime();
                OfflineStream f = r.createStream();
                f.acceptWaveform(p.son, HZ);
                r.decode(f);
                String texte = r.getResult(f).getText().trim();
                f.release();
                if (premier) {
                    prefs(c).edit().putInt("chutes", 0).apply();
                    Etat.noter(c, String.format(Locale.FRANCE, "Écoute intégrée : prête en %.1f s, %.1f s de voix comprises en %.1f s", charge / 1000f, p.son.length / (float) HZ, (SystemClock.elapsedRealtime() - t) / 1000f));
                    premier = false;
                }
                dire(p.seance, texte.isEmpty() ? "coupe" : "final", texte);
            }
        } catch (InterruptedException fini) {
            Thread.currentThread().interrupt();
        } catch (RuntimeException | UnsatisfiedLinkError e) {
            Log.e(Etat.TAG, "Dictée", e);
            Etat.noter(c, "Écoute intégrée impossible : " + e);
            prefs(c).edit().putInt("chutes", 2).commit();
            dire(seance, "erreur", "L’écoute intégrée ne marche pas sur ce téléphone. Touche le bouton pour utiliser celle d’Android.");
            h.post(() -> { active = false; cerveau = null; });
            return;
        } finally {
            if (r != null) r.release();
        }
        if (premier) prefs(c).edit().putInt("chutes", 0).commit(); // chargé puis libéré sans incident
    }
}
