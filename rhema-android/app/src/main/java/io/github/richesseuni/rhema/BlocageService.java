package io.github.richesseuni.rhema;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.KeyguardManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.ActivityNotFoundException;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.AudioPlaybackConfiguration;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.telecom.TelecomManager;
import android.util.Log;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.regex.Pattern;

/**
 * Tant que le verrou est actif, garde la lecture au-dessus de tout. Elle ne s'efface que pour l'écran
 * de verrouillage, un appel, un réveil qui sonne ou une urgence, et seulement devant ces applications-là.
 */
public class BlocageService extends Service {
    private static final String CANAL = "rendez-vous";
    private static final int ID = 1;
    private static final Pattern TELEPHONE = Pattern.compile("dialer|incallui|telecom|contacts|\\.phone$|emergency|safetyhub|cellbroadcast|permissioncontroller|packageinstaller");
    private static final Pattern URGENCE = Pattern.compile("emergency|safetyhub|cellbroadcast");
    private static final Pattern APPELS = Pattern.compile("whatsapp|telegram|facebook\\.orca|securesms|skype|viber|teams|tachyon|\\.meet|zoom|discord|imo");
    private static final Pattern REVEIL = Pattern.compile("clock|alarm");
    /** Fenêtres d'Android lui-même (« l'application ne répond pas », par exemple) : elles se posent sur le téléphone sans le quitter. */
    private static final String SYSTEME = "android";
    private static BlocageService courant;
    /** telephoneVu : moment où l'écran demandé est apparu pendant la pause, 0 avant. */
    private static volatile long pauseDebut, pauseFin, telephoneVu;
    /** Une application qui n'est pas le téléphone est passée devant pendant la pause. */
    private static volatile boolean autreVue;

    private final Handler h = new Handler(Looper.getMainLooper());
    private final Runnable tic = this::tic;
    private long dernierRappel;
    private String dernierEtat = "";
    private boolean microDeclare, appel;

    /** La lecture est vraiment sous les yeux : écran allumé, déverrouillé, sans appel ni réveil. */
    static volatile boolean enFace;
    private AudioFocusRequest musique;

    private final BroadcastReceiver ecranEteint = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) { tic(); }
    };

    static void demarrer(Context c) {
        try {
            c.startForegroundService(new Intent(c, BlocageService.class));
        } catch (IllegalStateException e) {
            // Le verrou est enregistré : on ouvre la lecture, qui relancera le service une fois à l'écran.
            Etat.noter(c, "Service refusé par Android (" + e.getClass().getSimpleName() + "), ouverture directe");
            ouvrirLecture(c);
        }
    }

    /** Réexamine la situation tout de suite. */
    static void reveiller() {
        BlocageService s = courant;
        if (s != null) s.h.postAtFrontOfQueue(s.tic);
    }

    /** Laisse passer le téléphone ou une demande d'autorisation. */
    static void suspendre(long ms) {
        telephoneVu = 0;
        autreVue = false;
        pauseDebut = SystemClock.elapsedRealtime();
        pauseFin = pauseDebut + ms;
        reveiller();
    }

    /**
     * Une application passe devant. Quitter le téléphone pour l'accueil ou une autre application termine la pause pour de bon :
     * Android annonce parfois le téléphone une seconde fois, en retard, alors que l'accueil est déjà affiché.
     */
    static void passeDevant(Context c, String app) {
        long t = SystemClock.elapsedRealtime();
        if (t >= pauseFin || app.equals(c.getPackageName()) || app.equals(SYSTEME)) return;
        if (telephone(c, app)) {
            if (telephoneVu == 0) telephoneVu = t;
            return;
        }
        autreVue = true;
        if (telephoneVu != 0 && t - telephoneVu > 700) pauseFin = 0; // avant 700 ms, l'annonce peut dater d'avant l'ouverture du téléphone
    }

    private static boolean telephone(Context c, String app) {
        return TELEPHONE.matcher(app).find() || app.equals(c.getSystemService(TelecomManager.class).getDefaultDialerPackage());
    }

    static void appelUrgence(Context c) {
        suspendre(60_000);
        telephone(c, new Intent(Intent.ACTION_DIAL, Uri.parse("tel:112")));
    }

    /** Appel en cours : l'appli Téléphone propose d'y revenir (pour raccrocher, par exemple). */
    static void retourAppel(Context c) {
        suspendre(3000);
        telephone(c, new Intent(Intent.ACTION_DIAL));
    }

    private static void telephone(Context c, Intent i) {
        try {
            c.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (ActivityNotFoundException e) {
            Log.w(Etat.TAG, "Pas d'application Téléphone", e);
        }
    }

    @Override
    public IBinder onBind(Intent i) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        courant = this;
        NotificationChannel k = new NotificationChannel(CANAL, "Créneaux de lecture", NotificationManager.IMPORTANCE_HIGH);
        getSystemService(NotificationManager.class).createNotificationChannel(k);
        IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_OFF);
        f.addAction(Intent.ACTION_USER_PRESENT);
        registerReceiver(ecranEteint, f);
    }

    @Override
    public int onStartCommand(Intent i, int f, int id) {
        auPremierPlan(false);
        if (Etat.verrou(this)) Silence.activer(this);
        Ecran.obtenir(this);
        Ecran.signaler("verrou");
        if (Etat.verrou(this) && !MainActivity.devant && !laisserPasser()) ouvrirLecture(); // un créneau qui sonne ne recouvre ni un appel ni une urgence
        if (Etat.verrou(this) && MainActivity.devant && MainActivity.courante != null) MainActivity.courante.plein(); // déjà ouverte à l'heure dite
        tic();
        return START_STICKY;
    }

    @SuppressLint("ForegroundServiceType") // déclaré dans src/main ; lint ne regarde que le manifeste de la variante
    private void auPremierPlan(boolean micro) {
        Notification n = new Notification.Builder(this, CANAL)
                .setSmallIcon(R.drawable.notif)
                .setColor(0xFFB86E00)
                .setContentTitle("C’est l’heure de lire")
                .setContentText("Lis tes chapitres à voix haute pour débloquer ton téléphone.")
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setCategory(Notification.CATEGORY_ALARM)
                .setContentIntent(PendingIntent.getActivity(this, 0, lecture(this), PendingIntent.FLAG_IMMUTABLE))
                .build();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE)
            startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE | (micro ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE : 0));
        else if (micro && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE);
        else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) startForeground(ID, n, 0);
        else startForeground(ID, n);
    }

    @Override
    public void onDestroy() {
        h.removeCallbacksAndMessages(null);
        unregisterReceiver(ecranEteint);
        enFace = false;
        couperMusique(false);
        courant = null;
        super.onDestroy();
    }

    private void tic() {
        h.removeCallbacks(tic);
        Ecran e = Ecran.obtenir(this);
        if (!Etat.verrou(this)) {
            if (e.auDessus() && !MainActivity.devant) ouvrirLecture();
            e.decouvrir();
            enFace = false;
            couperMusique(false);
            if (MainActivity.courante != null) MainActivity.courante.plein();
            Silence.retablir(this);
            stopForeground(STOP_FOREGROUND_REMOVE);
            stopSelf();
            return;
        }
        boolean utilisable = ecranUtilisable(), libre = !utilisable || e.enPanne() || laisserPasser();
        if (libre) e.decouvrir(); else e.couvrir();
        annoncerAppel(e);

        // Sous la fenêtre, l'activité reste au premier plan : le micro lui est ainsi réservé, et rien
        // d'autre n'apparaît si Android retire la fenêtre un instant.
        if (enFace == libre) {
            enFace = !libre;
            if (enFace) couperMusique(true); // pas avant : un réveil peut sonner à la même heure
            annoncer(e, "face", enFace);
        }
        boolean partie = !libre && (!MainActivity.devant || MainActivity.delaissee(e.auDessus()));
        String etat = "devant=" + MainActivity.devant + " partie=" + partie + " libre=" + libre + " fenetre=" + e.auDessus() + " garde=" + (Garde.active != null) + " appel=" + enAppel() + " app=" + Garde.devant;
        if (!etat.equals(dernierEtat)) Log.i(Etat.TAG, dernierEtat = etat);
        long t = SystemClock.elapsedRealtime();
        if (partie && t - dernierRappel > 1200) {
            dernierRappel = t;
            ouvrirLecture();
        }
        if (!microDeclare && MainActivity.devant && MainActivity.micro(this)) {
            microDeclare = true;
            try {
                auPremierPlan(true);
            } catch (RuntimeException x) {
                Log.w(Etat.TAG, "Micro en arrière-plan refusé", x);
                auPremierPlan(false);
            }
        }
        h.postDelayed(tic, 300);
    }

    private boolean ecranUtilisable() {
        return getSystemService(PowerManager.class).isInteractive() && !getSystemService(KeyguardManager.class).isKeyguardLocked();
    }

    private boolean laisserPasser() {
        long t = SystemClock.elapsedRealtime();
        boolean pause = t < pauseFin, enAppel = enAppel(), sonne = reveilSonne();
        String app = Garde.active == null ? null : Garde.devant;
        // Android annonce parfois en retard l'application d'avant : si la lecture est devant, c'est elle qui compte.
        if (app != null && MainActivity.devant && !MainActivity.delaissee(true)) app = getPackageName();
        if (app != null && URGENCE.matcher(app).find()) return true;
        if (!pause && !enAppel && !sonne) return false;
        if (app == null || pause && t - pauseDebut < 2500) return true; // le temps que l'écran demandé s'ouvre
        // Téléphone lent : l'écran demandé a remplacé la lecture, mais Android n'a encore annoncé personne.
        if (pause && telephoneVu == 0 && !autreVue && !MainActivity.devant && t - pauseDebut < 10_000) return true;
        // Le téléphone est ouvert et la lecture n'est pas à l'écran : cette annonce de Rhema date d'avant lui, elle ne termine pas la pause.
        if (pause && telephoneVu != 0 && !MainActivity.devant && app.equals(getPackageName())) return true;
        // Revenu à la lecture : la pause est finie. Pendant un appel, on laisse voir de quoi répondre ou raccrocher.
        if (app.equals(getPackageName())) return enAppel || sonne;
        if (telephone(this, app) || (pause || enAppel) && app.equals(SYSTEME)) return true;
        return enAppel && APPELS.matcher(app).find() || sonne && REVEIL.matcher(app).find();
    }

    private boolean enAppel() {
        if (getSystemService(AudioManager.class).getMode() != AudioManager.MODE_NORMAL) return true;
        // Sonnerie coupée ou vibreur : Android ne change pas le mode audio quand le téléphone sonne.
        return checkSelfPermission(Manifest.permission.READ_PHONE_STATE) == PackageManager.PERMISSION_GRANTED
                && getSystemService(TelecomManager.class).isInCall();
    }

    private boolean reveilSonne() {
        for (AudioPlaybackConfiguration a : getSystemService(AudioManager.class).getActivePlaybackConfigurations())
            if (a.getAudioAttributes().getUsage() == AudioAttributes.USAGE_ALARM) return true;
        return false;
    }

    private static void annoncer(Ecran e, String quoi, boolean en) {
        try {
            e.envoyer(quoi, new JSONObject().put("en", en));
        } catch (JSONException x) {
            Log.e(Etat.TAG, quoi, x);
        }
    }

    /** La musique et les vidéos se mettent en pause pendant la lecture, puis reprennent : Rhema doit être entendue, et entendre. */
    private void couperMusique(boolean oui) {
        AudioManager a = getSystemService(AudioManager.class);
        if (oui && musique == null) a.requestAudioFocus(musique = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
                .setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()).build());
        if (!oui && musique != null) {
            a.abandonAudioFocusRequest(musique);
            musique = null;
        }
    }

    private void annoncerAppel(Ecran e) {
        if (appel == enAppel()) return;
        appel = !appel;
        annoncer(e, "appel", appel);
    }

    static boolean arrete() { return courant == null; }

    private static Intent lecture(Context c) {
        return new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_NO_ANIMATION);
    }

    private void ouvrirLecture() { ouvrirLecture(this); }

    private static void ouvrirLecture(Context defaut) {
        Context c = Garde.active != null ? Garde.active : defaut;
        try {
            c.startActivity(lecture(c));
        } catch (RuntimeException e) {
            Log.w(Etat.TAG, "Ouverture refusée", e);
        }
    }
}
