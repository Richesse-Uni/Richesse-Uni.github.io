package io.github.richesseuni.rhema;

import android.content.Context;
import android.content.Intent;
import android.media.AudioManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;

import java.util.ArrayList;

/** Écoute en continu : la reconnaissance d'Android s'arrête à chaque silence, on la relance aussitôt. */
final class Voix implements RecognitionListener {
    interface Sortie { void dire(String evenement, String texte); }

    private static final int MAX_ECHECS = 8;

    private final Context c;
    private final Sortie sortie;
    private final Handler h = new Handler(Looper.getMainLooper());
    private SpeechRecognizer r;
    private boolean active, horsLigne, muet;
    private int echecs;

    Voix(Context c, Sortie sortie) {
        this.c = c;
        this.sortie = sortie;
    }

    void demarrer() {
        if (active) return;
        if (!SpeechRecognizer.isRecognitionAvailable(c)) {
            sortie.dire("erreur", "Aucun service de reconnaissance vocale. Installe ou active l’application Google.");
            return;
        }
        active = true;
        echecs = 0;
        silence(true);
        relancer(0, false);
    }

    void arreter() {
        active = false;
        h.removeCallbacksAndMessages(null);
        if (r != null) {
            r.destroy();
            r = null;
        }
        silence(false);
    }

    // Android émet un bip à chaque relance ; on coupe le son des médias pendant l'écoute.
    private void silence(boolean oui) {
        if (oui == muet) return;
        AudioManager a = c.getSystemService(AudioManager.class);
        if (oui && a.isStreamMute(AudioManager.STREAM_MUSIC)) return;
        a.adjustStreamVolume(AudioManager.STREAM_MUSIC, oui ? AudioManager.ADJUST_MUTE : AudioManager.ADJUST_UNMUTE, 0);
        muet = oui;
    }

    private void relancer(long delai, boolean neuf) {
        h.removeCallbacksAndMessages(null);
        h.postDelayed(() -> {
            if (!active) return;
            if (neuf && r != null) {
                r.destroy();
                r = null;
            }
            if (r == null) {
                r = SpeechRecognizer.createSpeechRecognizer(c);
                r.setRecognitionListener(this);
            }
            r.startListening(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "fr-FR")
                    .putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, c.getPackageName())
                    .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                    .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, horsLigne)
                    .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 4000L));
        }, delai);
    }

    private static String premier(Bundle b) {
        ArrayList<String> l = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return l == null || l.isEmpty() || l.get(0) == null ? "" : l.get(0);
    }

    @Override
    public void onPartialResults(Bundle b) {
        String t = premier(b);
        if (!active || t.isEmpty()) return;
        echecs = 0;
        sortie.dire("partiel", t);
    }

    @Override
    public void onResults(Bundle b) {
        if (!active) return;
        echecs = 0;
        String t = premier(b);
        sortie.dire(t.isEmpty() ? "coupe" : "final", t);
        if (active) relancer(30, false);
    }

    @Override
    public void onError(int code) {
        if (!active) return;
        sortie.dire("coupe", "");
        if (code == SpeechRecognizer.ERROR_NO_MATCH || code == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) {
            relancer(30, false);
            return;
        }
        if (code == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) {
            arreter();
            sortie.dire("erreur", "Autorise le micro, puis recommence.");
            return;
        }
        if (++echecs >= MAX_ECHECS) {
            arreter();
            sortie.dire("erreur", "L’écoute ne fonctionne pas (code " + code + "). Vérifie Internet et l’application Google, puis recommence.");
            return;
        }
        switch (code) {
            case SpeechRecognizer.ERROR_NETWORK:
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
            case SpeechRecognizer.ERROR_SERVER:
                horsLigne = true;
                sortie.dire("souci", "Connexion instable, j’essaie hors ligne…");
                relancer(800, true);
                break;
            case SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED:
            case SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE:
                horsLigne = false;
                sortie.dire("souci", "Le français hors ligne n’est pas installé. Connecte-toi à Internet.");
                relancer(1500, true);
                break;
            case SpeechRecognizer.ERROR_AUDIO:
                sortie.dire("souci", "Le micro est occupé par une autre application…");
                relancer(1000, true);
                break;
            case SpeechRecognizer.ERROR_TOO_MANY_REQUESTS:
                relancer(3000, true);
                break;
            default: // occupé, déconnecté…
                relancer(400, true);
        }
    }

    @Override public void onReadyForSpeech(Bundle b) {}
    @Override public void onBeginningOfSpeech() {}
    @Override public void onRmsChanged(float v) {}
    @Override public void onBufferReceived(byte[] b) {}
    @Override public void onEndOfSpeech() {}
    @Override public void onEvent(int t, Bundle b) {}
}
