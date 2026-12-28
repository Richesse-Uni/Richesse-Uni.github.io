package io.github.richesseuni.rhema;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.NotificationManager;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.AudioManager;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;
import android.speech.SpeechRecognizer;
import android.util.Base64;
import android.util.Log;
import android.webkit.JavascriptInterface;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;

/** window.Natif : ce que le téléphone prête à l'interface. */
final class Pont {
    private final Ecran ecran;
    private final Context c;
    private final Handler h = new Handler(Looper.getMainLooper());

    Pont(Ecran e) {
        ecran = e;
        c = e.c;
    }

    private interface Avec { void faire(MainActivity a); }

    private void activite(Avec f) {
        h.post(() -> {
            MainActivity a = MainActivity.courante;
            if (a != null) f.faire(a);
        });
    }

    @JavascriptInterface public String charger() { return Etat.charger(c); }

    @JavascriptInterface public void sauver(String json) { Etat.sauver(c, json); }

    @JavascriptInterface public void programmer(String json) { h.post(() -> Etat.programmer(c, json, System.currentTimeMillis())); }

    /** Les prochains messages de Rhema : [{ t, titre, texte, ref, lire }], vide si la personne n'en veut pas. */
    @JavascriptInterface public void rappels(String json) { h.post(() -> Rappels.programmer(c, json)); }

    /** Le verset demandé depuis un message de Rhema, rendu une seule fois ; vide sinon. */
    @JavascriptInterface public String versetVoulu() { return MainActivity.versetVoulu.getAndSet(""); }

    /** Le compte ouvert sur ce téléphone, hors des sauvegardes : il contient de quoi se reconnecter. */
    @JavascriptInterface public String compte() { return Etat.lireCompte(c); }

    @JavascriptInterface public void garderCompte(String json) { Etat.garderCompte(c, json); }

    @JavascriptInterface
    public void google(String client) {
        activite(a -> CompteGoogle.demander(a, client, (cle, valeur) -> {
            try {
                ecran.envoyer("google", new JSONObject().put(cle, valeur));
            } catch (JSONException e) {
                Log.e(Etat.TAG, "google", e);
            }
        }));
    }

    @JavascriptInterface public String journal() { return Etat.journal(c); }

    @JavascriptInterface public String maj() throws JSONException { return MiseAJour.lire(c).toString(); }

    @JavascriptInterface public void majChercher() { MiseAJour.chercher(c, true, null); }

    @JavascriptInterface public void majInstaller() { MiseAJour.installer(c); }

    @JavascriptInterface public void majAuto(boolean oui) { MiseAJour.auto(c, oui); }

    @JavascriptInterface public void pret() { ecran.prete(); h.post(() -> ecran.envoyer("etat", null)); }

    @JavascriptInterface
    public String etat() throws JSONException {
        long prochain = Etat.prochain(c, System.currentTimeMillis());
        return new JSONObject()
                .put("verrou", Etat.verrou(c))
                .put("rdv", Etat.rdv(c))
                .put("debut", Etat.debut(c))
                .put("garde", Garde.permise(c))
                .put("prochain", prochain == Long.MAX_VALUE ? 0 : prochain)
                .put("superpo", Settings.canDrawOverlays(c))
                .put("silence", c.getSystemService(NotificationManager.class).isNotificationPolicyAccessGranted())
                .put("micro", MainActivity.micro(c))
                .put("appels", c.checkSelfPermission(Manifest.permission.READ_PHONE_STATE) == PackageManager.PERMISSION_GRANTED)
                .put("voix", Dictee.possible(c) || SpeechRecognizer.isRecognitionAvailable(c))
                .put("moteur", Dictee.possible(c))
                .put("notif", c.getSystemService(NotificationManager.class).areNotificationsEnabled())
                .put("batterie", c.getSystemService(PowerManager.class).isIgnoringBatteryOptimizations(c.getPackageName()))
                .put("alarme", Etat.heureExacte(c))
                .put("proprio", c.getSystemService(DevicePolicyManager.class).isDeviceOwnerApp(c.getPackageName()))
                .toString();
    }

    @JavascriptInterface
    public void debloquer(String rdv) { liberer(rdv, true); }

    /** Sortie de secours : elle vaut aussi pour un rendez-vous qui aurait sonné entre-temps. */
    @JavascriptInterface public void sortir(String rdv) { liberer(rdv, Etat.ESSAI.equals(rdv)); }

    private void liberer(String rdv, boolean suite) {
        Etat.debloquer(c, rdv, System.currentTimeMillis(), suite);
        h.post(() -> ecran.envoyer("etat", null));
    }

    @JavascriptInterface public void essayer() { h.post(() -> Etat.verrouiller(c, Etat.ESSAI)); }

    @JavascriptInterface public void appel() { h.post(() -> BlocageService.retourAppel(c)); }

    @JavascriptInterface public void urgence() { h.post(() -> BlocageService.appelUrgence(c)); }

    @JavascriptInterface
    public void ecouter() {
        h.post(() -> {
            if (MainActivity.micro(c)) {
                ecran.parole.reposer();
                ecran.web.setKeepScreenOn(true);
                ecran.ecouter();
            } else if (MainActivity.courante != null) {
                BlocageService.suspendre(30_000);
                MainActivity.courante.demanderMicro();
            }
        });
    }

    @JavascriptInterface
    public void taire(boolean finir) {
        h.post(() -> {
            ecran.web.setKeepScreenOn(false);
            ecran.taire(finir);
        });
    }

    @JavascriptInterface public void preparerEcoute() { h.post(ecran::preparerEcoute); }

    /** Ce que l'interface lit, pour l'écran verrouillé ; vide à la fin. Voir Lecteur. */
    @JavascriptInterface public void lecteur(String etat) { h.post(() -> Lecteur.montrer(ecran, etat)); }

    @JavascriptInterface public void lire(String versets, double vitesse) { lire(versets, vitesse, versets); }

    /** secours : les mêmes versets, écrits pour la voix du téléphone. */
    @JavascriptInterface
    public void lire(String versets, double vitesse, String secours) {
        h.post(() -> {
            if (Etat.verrou(c)) return; // pendant le blocage, c'est à l'utilisateur de lire
            try {
                ecran.parole.lire(new JSONArray(versets), new JSONArray(secours), (float) vitesse, false);
            } catch (JSONException e) {
                Log.e(Etat.TAG, "lire", e);
            }
        });
    }

    /** Une phrase d'accueil ou d'encouragement, même pendant le blocage. Trop court pour lire un chapitre à la place de l'utilisateur. */
    @JavascriptInterface public void parler(String texte) { parler(texte, texte); }

    /** secours : la même phrase, écrite pour la voix du téléphone. */
    @JavascriptInterface
    public void parler(String texte, String secours) {
        h.post(() -> {
            if (ecran.enEcoute() || c.getSystemService(AudioManager.class).getMode() != AudioManager.MODE_NORMAL) { // ni dans le micro, ni pendant un appel
                ecran.dire("parole", "fini", "0");
                return;
            }
            int max = Etat.verrou(c) ? 500 : 1500;
            ecran.parole.lire(new JSONArray().put(texte.substring(0, Math.min(max, texte.length()))), new JSONArray().put(secours.substring(0, Math.min(max, secours.length()))), 1, true);
        });
    }

    /** Rhema peut parler d'elle-même : l'application est à l'écran, le téléphone n'est pas en silencieux, et on n'écoute rien d'autre. */
    @JavascriptInterface
    public boolean peutParler() {
        String non = !MainActivity.devant ? "application quittée" : Etat.verrou(c) ? "blocage" : ecran.enEcoute() ? "micro ouvert"
                : c.getSystemService(AudioManager.class).getMode() != AudioManager.MODE_NORMAL ? "appel en cours" : "";
        if (!non.equals(retenue) && !non.isEmpty()) Etat.noter(c, "Rhema attend pour parler : " + non);
        retenue = non;
        return non.isEmpty();
    }

    private volatile String retenue = "";

    /** Quelqu'un est devant l'écran : au début du blocage, le téléphone est souvent éteint dans une poche. */
    @JavascriptInterface public boolean face() { return !Etat.verrou(c) || BlocageService.enFace; }

    @JavascriptInterface
    public void preparer(String texte, double vitesse) {
        h.post(() -> {
            if (MainActivity.devant && !Etat.verrou(c) && !ecran.enEcoute()) ecran.parole.preparer(texte, (float) vitesse);
        });
    }

    @JavascriptInterface
    public void seTaire() {
        h.post(() -> {
            ecran.parole.arreter();
            if (!ecran.enEcoute()) ecran.web.setKeepScreenOn(false);
        });
    }

    /** La voix de Rhema sur ce téléphone : téléchargée ou non, et où en est le téléchargement. */
    @JavascriptInterface public String voixRhema() throws JSONException { return VoixRhema.lire(c).toString(); }

    @JavascriptInterface public void voixChercher() { VoixRhema.chercher(c, true); }

    @JavascriptInterface public void voixVouloir(boolean oui) { h.post(ecran.parole::reposer); VoixRhema.vouloir(c, oui); }

    @JavascriptInterface public void demander(String quoi) { activite(a -> a.demander(quoi)); }

    @JavascriptInterface public void exporter(String nom, String json) { activite(a -> a.exporter(nom, json)); }

    @JavascriptInterface
    public void partager(String t) {
        activite(a -> a.lancer(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, t), null), 0));
    }

    @JavascriptInterface
    @SuppressLint("WrongConstant")
    public void partagerImage(String base64) {
        activite(a -> {
            try {
                Intent i = new Intent(Intent.ACTION_SEND).setType("image/png")
                        .putExtra(Intent.EXTRA_STREAM, Images.deposer(c, Base64.decode(base64, Base64.DEFAULT)))
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                i.setClipData(android.content.ClipData.newRawUri("verset", i.getParcelableExtra(Intent.EXTRA_STREAM)));
                a.lancer(Intent.createChooser(i, null), 0);
            } catch (IOException e) {
                Log.e(Etat.TAG, "Image", e);
            }
        });
    }

    static ComponentName proprietaire(Context c) { return new ComponentName(c, Proprietaire.class); }
}
