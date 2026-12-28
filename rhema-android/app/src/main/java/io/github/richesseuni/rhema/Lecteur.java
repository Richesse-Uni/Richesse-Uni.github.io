package io.github.richesseuni.rhema;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.AudioManager;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.util.Log;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;

/**
 * L'écoute de la Bible continue écran éteint ou dans une autre application. La lecture reste menée par l'interface (etude.js, « parole ») :
 * ce service garde le téléphone éveillé et montre les commandes sur l'écran verrouillé, dans les notifications et sur les écouteurs.
 */
public class Lecteur extends Service {
    private static final String CANAL = "ecoute";
    private static final int ID = 3;
    private static final long EVEIL = 10 * 60_000, SECONDE = 1000;
    @SuppressLint("StaticFieldLeak") // retiré dans onDestroy
    private static Lecteur courant;
    /** Ce que l'interface lit en ce moment ; null : rien. */
    private static JSONObject etat;

    private final Handler h = new Handler(Looper.getMainLooper());
    private final Runnable veille = this::veiller;
    private MediaSession session;
    private PowerManager.WakeLock eveil;
    private Bitmap image;
    private boolean appel; // en pause à cause d'un appel : elle reprendra
    private int secondes;

    private final BroadcastReceiver debranche = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) { commander("pause"); } // écouteurs retirés : pas de voix soudain dans la pièce
    };

    static boolean actif() { return etat != null; }

    /** @param json { titre, sous, joue }, ou vide quand l'écoute est finie. Depuis le fil principal. */
    static void montrer(Ecran ecran, String json) {
        try {
            etat = json.isEmpty() || Etat.verrou(ecran.c) ? null : new JSONObject(json);
        } catch (JSONException e) {
            Log.e(Etat.TAG, "lecteur", e);
            return;
        }
        if (courant != null) {
            courant.rafraichir();
        } else if (etat != null && etat.optBoolean("joue") && MainActivity.devant) {
            try {
                ecran.c.startForegroundService(new Intent(ecran.c, Lecteur.class));
            } catch (IllegalStateException e) { // refusé par Android : l'écran reste allumé, comme avant
                Log.w(Etat.TAG, "Écoute écran éteint refusée", e);
                ecran.web.setKeepScreenOn(true);
            }
        }
    }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        courant = this;
        getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(CANAL, "Écoute de la Bible", NotificationManager.IMPORTANCE_LOW));
        eveil = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "rhema:ecoute");
        eveil.setReferenceCounted(false);
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inSampleSize = 2;
        try (InputStream f = getAssets().open("www/icone-512.png")) {
            image = BitmapFactory.decodeStream(f, null, o);
        } catch (IOException e) {
            Log.w(Etat.TAG, "Image de l'écoute", e);
        }
        session = new MediaSession(this, "rhema");
        session.setCallback(new MediaSession.Callback() {
            @Override public void onPlay() { commander("jouer"); }
            @Override public void onPause() { commander("pause"); }
            @Override public void onSkipToNext() { commander("suivant"); }
            @Override public void onSkipToPrevious() { commander("precedent"); }
            @Override public void onStop() { commander("fin"); }
        }, h);
        session.setActive(true);
        registerReceiver(debranche, new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY));
    }

    @SuppressLint("ForegroundServiceType") // déclaré dans src/main, comme pour BlocageService
    @Override
    public int onStartCommand(Intent i, int f, int id) {
        String ordre = i == null ? null : i.getAction();
        if (ordre != null) {
            commander(ordre);
            return START_NOT_STICKY;
        }
        Notification n = notification(); // exigée même si l'écoute vient de finir
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        else startForeground(ID, n);
        rafraichir();
        return START_NOT_STICKY;
    }

    /** Un bouton, les écouteurs ou un appel : l'interface obéit, puis renvoie son nouvel état. */
    private void commander(String ordre) {
        if (!"pause".equals(ordre)) appel = false;
        Ecran.obtenir(this).dire("lecteur", ordre, "");
    }

    private void rafraichir() {
        if (etat == null) {
            stopForeground(STOP_FOREGROUND_REMOVE);
            stopSelf();
            return;
        }
        boolean joue = etat.optBoolean("joue");
        session.setMetadata(new MediaMetadata.Builder()
                .putString(MediaMetadata.METADATA_KEY_TITLE, etat.optString("titre"))
                .putString(MediaMetadata.METADATA_KEY_ARTIST, etat.optString("sous"))
                .putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, image).build());
        session.setPlaybackState(new PlaybackState.Builder()
                .setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_SKIP_TO_NEXT | PlaybackState.ACTION_SKIP_TO_PREVIOUS | PlaybackState.ACTION_STOP)
                .setState(joue ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, PlaybackState.PLAYBACK_POSITION_UNKNOWN, 1).build());
        getSystemService(NotificationManager.class).notify(ID, notification());
        h.removeCallbacks(veille);
        if (joue) appel = false;
        if (joue || appel) {
            secondes = 0;
            eveil.acquire(EVEIL);
            h.postDelayed(veille, SECONDE);
        } else if (eveil.isHeld()) eveil.release();
    }

    /** Un appel met en pause ; elle reprend quand il est fini. Et le téléphone reste éveillé, même pour un verset répété des heures. */
    private void veiller() {
        if (++secondes % 60 == 0) eveil.acquire(EVEIL);
        boolean occupe = getSystemService(AudioManager.class).getMode() != AudioManager.MODE_NORMAL;
        if (occupe && !appel) {
            appel = true;
            commander("pause");
        } else if (!occupe && appel) commander("jouer");
        h.postDelayed(veille, SECONDE);
    }

    private Notification notification() {
        boolean joue = etat != null && etat.optBoolean("joue");
        return new Notification.Builder(this, CANAL)
                .setSmallIcon(R.drawable.notif)
                .setColor(0xFFB86E00)
                .setLargeIcon(image)
                .setContentTitle(etat == null ? "Rhema Bible" : etat.optString("titre"))
                .setContentText(etat == null ? "" : etat.optString("sous"))
                .setContentIntent(PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE))
                .setDeleteIntent(ordre("fin", 5))
                .setCategory(Notification.CATEGORY_TRANSPORT)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setOngoing(joue)
                .setOnlyAlertOnce(true)
                .setShowWhen(false)
                .addAction(action(android.R.drawable.ic_media_previous, "Verset précédent", "precedent", 1))
                .addAction(joue ? action(android.R.drawable.ic_media_pause, "Pause", "pause", 2) : action(android.R.drawable.ic_media_play, "Reprendre", "jouer", 3))
                .addAction(action(android.R.drawable.ic_media_next, "Verset suivant", "suivant", 4))
                .addAction(action(android.R.drawable.ic_menu_close_clear_cancel, "Arrêter", "fin", 5))
                .setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0, 1, 2))
                .build();
    }

    private Notification.Action action(int icone, String nom, String ordre, int code) {
        return new Notification.Action.Builder(android.graphics.drawable.Icon.createWithResource(this, icone), nom, ordre(ordre, code)).build();
    }

    private PendingIntent ordre(String ordre, int code) {
        return PendingIntent.getService(this, code, new Intent(this, Lecteur.class).setAction(ordre), PendingIntent.FLAG_IMMUTABLE);
    }

    /** L'application est retirée des récentes : l'écoute s'arrête avec elle. */
    @Override
    public void onTaskRemoved(Intent i) { commander("fin"); }

    @Override
    public void onDestroy() {
        h.removeCallbacksAndMessages(null);
        unregisterReceiver(debranche);
        if (eveil.isHeld()) eveil.release();
        session.release();
        courant = null;
        super.onDestroy();
    }
}
