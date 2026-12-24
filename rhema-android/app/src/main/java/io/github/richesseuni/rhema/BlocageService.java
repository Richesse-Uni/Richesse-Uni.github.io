package io.github.richesseuni.rhema;

import android.app.KeyguardManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * Tant que le verrou est actif, recouvre l'écran dès que la lecture n'est plus au premier plan,
 * puis la ramène devant.
 * Les appels (entrants, en cours, d'urgence) passent toujours.
 */
public class BlocageService extends Service {
    private static final String CANAL = "rendez-vous";
    private static final int ID = 1;
    private static BlocageService courant;
    private static volatile long pauseJusqua;

    private final Handler h = new Handler(Looper.getMainLooper());
    private final Runnable tic = this::tic;
    private View voile;
    private long dernierRappel;
    private String dernierEtat = "";

    static void demarrer(Context c) {
        try {
            c.startForegroundService(new Intent(c, BlocageService.class));
        } catch (IllegalStateException e) {
            Log.e(Etat.TAG, "Service refusé par Android", e); // le verrou reste enregistré, l'appli le reprendra
        }
    }

    /** Réexamine la situation tout de suite. */
    static void reveiller() {
        BlocageService s = courant;
        if (s != null) s.h.post(s.tic);
    }

    /** Laisse voir une autre fenêtre un court instant (téléphone, demande d'autorisation). */
    static void suspendre(long ms) {
        pauseJusqua = SystemClock.elapsedRealtime() + ms;
        reveiller();
    }

    static void appelUrgence(Context c) {
        suspendre(60_000);
        try {
            c.startActivity(new Intent(Intent.ACTION_DIAL, Uri.parse("tel:112")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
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
        NotificationChannel k = new NotificationChannel(CANAL, "Rendez-vous de lecture", NotificationManager.IMPORTANCE_HIGH);
        getSystemService(NotificationManager.class).createNotificationChannel(k);
    }

    @Override
    public int onStartCommand(Intent i, int f, int id) {
        Notification n = new Notification.Builder(this, CANAL)
                .setSmallIcon(R.drawable.notif)
                .setColor(0xFFB86E00)
                .setContentTitle("C’est l’heure de lire")
                .setContentText("Lis tes chapitres à voix haute pour débloquer ton téléphone.")
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setCategory(Notification.CATEGORY_ALARM)
                .setContentIntent(PendingIntent.getActivity(this, 0, lecture(), PendingIntent.FLAG_IMMUTABLE))
                .build();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        else startForeground(ID, n);
        if (Etat.verrou(this) && !MainActivity.devant) ouvrirLecture();
        else MainActivity.signaler("verrou");
        tic();
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        h.removeCallbacksAndMessages(null);
        decouvrir();
        courant = null;
        super.onDestroy();
    }

    private void tic() {
        h.removeCallbacks(tic);
        if (!Etat.verrou(this)) {
            decouvrir();
            stopForeground(STOP_FOREGROUND_REMOVE);
            stopSelf();
            return;
        }
        boolean libre = MainActivity.devant || SystemClock.elapsedRealtime() < pauseJusqua || enAppel();
        if (libre) decouvrir(); else couvrir();
        // Certains écrans d'Android (Réglages…) masquent les voiles : on ramène aussi la lecture devant.
        long t = SystemClock.elapsedRealtime();
        boolean partie = !libre || (MainActivity.delaissee() && t >= pauseJusqua && !enAppel());
        String etat = "devant=" + MainActivity.devant + " delaissee=" + MainActivity.delaissee() + " appel=" + enAppel() + " voile=" + (voile != null);
        if (!etat.equals(dernierEtat)) Log.i(Etat.TAG, dernierEtat = etat);
        if (partie && t - dernierRappel > 1500 && ecranUtilisable()) {
            dernierRappel = t;
            ouvrirLecture();
        }
        h.postDelayed(tic, 400);
    }

    private boolean ecranUtilisable() {
        return getSystemService(PowerManager.class).isInteractive() && !getSystemService(KeyguardManager.class).isKeyguardLocked();
    }

    private boolean enAppel() {
        return getSystemService(AudioManager.class).getMode() != AudioManager.MODE_NORMAL;
    }

    private Intent lecture() {
        return new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
    }

    private void ouvrirLecture() {
        try {
            startActivity(lecture());
        } catch (RuntimeException e) {
            Log.w(Etat.TAG, "Ouverture refusée", e);
        }
    }

    private void decouvrir() {
        if (voile == null) return;
        getSystemService(WindowManager.class).removeView(voile);
        voile = null;
    }

    private void couvrir() {
        if (voile != null || !Settings.canDrawOverlays(this)) return;
        WindowManager.LayoutParams p = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                PixelFormat.OPAQUE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        View v = construire();
        try {
            getSystemService(WindowManager.class).addView(v, p);
            voile = v;
        } catch (RuntimeException e) {
            Log.e(Etat.TAG, "Voile refusé", e);
        }
    }

    @SuppressWarnings("deprecation")
    private View construire() {
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setGravity(Gravity.CENTER);
        l.setBackgroundColor(getColor(R.color.nuit));
        l.setPadding(dp(24), dp(24), dp(24), dp(24));
        l.setSystemUiVisibility(View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);

        TextView titre = texte("Ta lecture t’attend", 28, 0xFFFFE9BD);
        titre.setTypeface(android.graphics.Typeface.SERIF, android.graphics.Typeface.BOLD);
        l.addView(titre);
        TextView sous = texte("Lis tes chapitres à voix haute pour débloquer ton téléphone.", 17, 0xFFE6EEEC);
        sous.setPadding(0, dp(12), 0, dp(32));
        l.addView(sous);
        l.addView(bouton("Ouvrir ma lecture", 0xFFFFC15E, 0xFF251802, x -> { suspendre(0); ouvrirLecture(); }));
        l.addView(bouton("Appel d’urgence", Color.TRANSPARENT, 0xFFFFC15E, x -> appelUrgence(this)));
        return l;
    }

    private TextView texte(String t, int sp, int couleur) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTextSize(sp);
        v.setTextColor(couleur);
        v.setGravity(Gravity.CENTER);
        return v;
    }

    private Button bouton(String t, int fond, int couleur, View.OnClickListener a) {
        Button b = new Button(this);
        b.setText(t);
        b.setAllCaps(false);
        b.setTextSize(17);
        b.setTextColor(couleur);
        GradientDrawable g = new GradientDrawable();
        g.setColor(fond);
        g.setCornerRadius(dp(12));
        b.setBackground(g);
        b.setOnClickListener(a);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(56));
        p.topMargin = dp(12);
        b.setLayoutParams(p);
        return b;
    }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }
}
