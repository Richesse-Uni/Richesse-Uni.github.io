package io.github.richesseuni.rhema;

import android.content.Context;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;

import org.json.JSONArray;

import java.util.Locale;

/** La voix du téléphone : lit un chapitre (hors blocage), accueille et encourage. */
final class Parole {
    interface Sortie { void dire(String evenement, String texte); }

    private final Context c;
    private final Sortie sortie;
    private TextToSpeech tts;
    private boolean prete;
    private JSONArray attente;
    private float vitesse;

    Parole(Context c, Sortie s) {
        this.c = c;
        this.sortie = s;
    }

    void lire(JSONArray versets, float vitesse) {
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
        for (int i = 0; i < attente.length(); i++)
            tts.speak(attente.optString(i), i == 0 ? TextToSpeech.QUEUE_FLUSH : TextToSpeech.QUEUE_ADD, null, String.valueOf(i));
        attente = null;
    }

    void arreter() {
        attente = null;
        if (prete) tts.stop();
    }
}
