package io.github.richesseuni.rhema;

import android.content.Context;
import android.util.Log;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;

/**
 * Les fichiers du moteur d'écoute (200 Mo). Livrés avec la première installation, ils sont rangés à part :
 * les mises à jour suivantes n'ont plus à les transporter.
 */
final class Moteur {
    /** À changer avec le modèle : les téléphones qui ont l'ancien recevront alors l'application complète. */
    static final String ID = "canary-1";
    static final String[] FICHIERS = {"encodeur.onnx", "decodeur.onnx", "mots.txt"};

    private Moteur() {}

    private static File dossier(Context c) { return new File(c.getNoBackupFilesDir(), "moteur-" + ID); }

    static boolean range(Context c) { return new File(dossier(c), "complet").exists(); }

    static boolean embarque(Context c) {
        try (InputStream i = c.getAssets().open("moteur/" + FICHIERS[0])) {
            return i.read() >= 0;
        } catch (IOException absent) {
            return false;
        }
    }

    /** Emplacement d'un fichier : rangé sur le téléphone, ou encore dans l'application. */
    static String chemin(Context c, String f) { return range(c) ? new File(dossier(c), f).getPath() : "moteur/" + f; }

    static synchronized void ranger(Context c) {
        if (range(c) || !embarque(c) || c.getNoBackupFilesDir().getUsableSpace() < 500_000_000L) return;
        File d = dossier(c);
        File[] anciens = c.getNoBackupFilesDir().listFiles((x, n) -> n.startsWith("moteur-"));
        if (anciens != null) for (File a : anciens) effacer(a);
        try {
            if (!d.mkdirs()) throw new IOException(d.getPath());
            byte[] b = new byte[1 << 18];
            for (String f : FICHIERS) {
                try (InputStream i = c.getAssets().open("moteur/" + f); FileOutputStream o = new FileOutputStream(new File(d, f))) {
                    copier(i, o, b);
                    o.getFD().sync();
                }
            }
            if (!new File(d, "complet").createNewFile()) throw new IOException("complet");
        } catch (IOException e) {
            Log.e(Etat.TAG, "Moteur non rangé", e); // l'écoute marche quand même, depuis l'application
            effacer(d);
        }
    }

    static void copier(InputStream i, OutputStream o, byte[] b) throws IOException {
        for (int n; (n = i.read(b)) > 0; ) o.write(b, 0, n);
    }

    private static void effacer(File d) {
        File[] l = d.listFiles();
        if (l != null) for (File f : l) f.delete();
        d.delete();
    }
}
