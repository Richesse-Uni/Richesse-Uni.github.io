package io.github.richesseuni.rhema;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;

import org.json.JSONArray;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Lit un chapitre (hors blocage), accueille et encourage : avec la voix de Rhema si elle est là, sinon avec celle du téléphone. */
final class Parole {
    interface Sortie { void dire(String evenement, String texte); }

    private final Context c;
    private final Sortie sortie;
    private TextToSpeech tts;
    private boolean prete;
    private JSONArray attente;
    private float vitesse;
    private final Colombe colombe;

    Parole(Context c, Sortie s) {
        this.c = c;
        sortie = (e, t) -> {
            if ("fini".equals(e) || "erreur".equals(e)) couperMusique(false);
            s.dire(e, t);
        };
        colombe = new Colombe(c, sortie);
    }

    private volatile JSONArray dits; // les textes en cours, pour la voix du téléphone
    private AudioFocusRequest musique;

    /** Une musique se met en pause pendant que Rhema parle, puis reprend. */
    private synchronized void couperMusique(boolean oui) {
        AudioManager a = c.getSystemService(AudioManager.class);
        if (oui && musique == null) a.requestAudioFocus(musique = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
                .setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()).build());
        if (!oui && musique != null) {
            a.abandonAudioFocusRequest(musique);
            musique = null;
        }
    }

    /**
     * @param secours les mêmes textes, écrits pour la voix du téléphone : elle prend la suite si celle de Rhema tombe en panne.
     * @param elle Rhema parle pour elle-même ; sinon, elle lit la Bible.
     * @return vrai si c'est sa voix, et non celle du téléphone.
     */
    boolean lire(JSONArray textes, JSONArray secours, float vitesse, boolean elle) {
        interrompre();
        couperMusique(elle);
        if (!VoixRhema.active(c) || !elle && VoixRhema.prefs(c).getBoolean("lente", false)) {
            telephone(secours, elle ? .95f * vitesse : vitesse);
            return false;
        }
        List<String> l = new ArrayList<>();
        for (int i = 0; i < textes.length(); i++) l.add(textes.optString(i));
        colombe.lire(l, vitesse, elle, () -> new Handler(Looper.getMainLooper()).post(() -> telephone(secours, vitesse)));
        return true;
    }

    /** Rend la voix prête à lire ce verset sans attendre ; vide : prête à parler. */
    void preparer(String texte, float vitesse) {
        if (VoixRhema.active(c) && (texte.isEmpty() || !VoixRhema.prefs(c).getBoolean("lente", false))) colombe.preparer(texte, vitesse);
    }

    private void telephone(JSONArray versets, float vitesse) {
        attente = versets;
        this.vitesse = vitesse;
        if (tts != null) {
            if (prete) jouer();
            return;
        }
        tts = new TextToSpeech(c, etat -> {
            if (etat != TextToSpeech.SUCCESS || tts.setLanguage(Locale.FRANCE) < TextToSpeech.LANG_AVAILABLE) {
                sortie.dire("erreur", "Aucune voix française n’est installée sur ce téléphone.");
                tts.shutdown();
                tts = null;
                return;
            }
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String id) { sortie.dire("verset", id); }
                /** Chaque mot, quand il s'entend : le bec de Rhema le suit. Toutes les voix ne l'annoncent pas. */
                @Override public void onRangeStart(String id, int de, int a, int image) {
                    JSONArray l = dits;
                    String t = l == null ? "" : l.optString(Integer.parseInt(id));
                    if (de >= 0 && a > de && a <= t.length()) sortie.dire("mot", t.substring(de, a));
                }
                @Override public void onDone(String id) { sortie.dire("fini", id); }
                @Override public void onError(String id) { sortie.dire("erreur", "La voix du téléphone s’est arrêtée."); }
            });
            prete = true;
            jouer();
        });
    }

    private void jouer() {
        if (attente == null) return;
        tts.setSpeechRate(vitesse);
        dits = attente;
        for (int i = 0; i < attente.length(); i++)
            tts.speak(attente.optString(i), i == 0 ? TextToSpeech.QUEUE_FLUSH : TextToSpeech.QUEUE_ADD, null, String.valueOf(i));
        attente = null;
    }

    void arreter() {
        interrompre();
        couperMusique(false);
    }

    private void interrompre() {
        colombe.arreter();
        attente = null;
        if (prete) tts.stop();
    }

    /** Se taire et rendre la mémoire, avant d'écouter. */
    void reposer() {
        arreter();
        colombe.reposer();
    }
}
