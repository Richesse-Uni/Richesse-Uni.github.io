package io.github.richesseuni.rhema;

import android.content.Context;
import android.content.pm.ApplicationInfo;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

/** Prend un fichier publié sur GitHub avec l'application. Un téléchargement coupé reprend où il en était ; un fichier modifié est refusé. */
final class Telechargement {
    private static final String SOURCE = "https://github.com/Richesse-Uni/Richesse-Uni.github.io/releases/download/rhema/";

    interface Avance { void recu(int octets) throws IOException; }

    private Telechargement() {}

    /** Pendant les essais, un serveur local remplace GitHub. */
    static boolean essai(Context c) { return (c.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0; }

    private static File source(Context c) { return new File(c.getFilesDir(), "maj-source.txt"); }

    /** Une version d'essai ne télécharge rien d'elle-même, sauf depuis son serveur local. */
    static boolean seul(Context c) { return !essai(c) || source(c).exists(); }

    static HttpURLConnection ouvrir(Context c, String nom, long depuis) throws IOException {
        String base = SOURCE;
        if (essai(c) && source(c).exists()) base = new String(Files.readAllBytes(source(c).toPath()), StandardCharsets.UTF_8).trim();
        HttpURLConnection h = (HttpURLConnection) new URL(base + nom).openConnection();
        h.setConnectTimeout(15_000);
        h.setReadTimeout(30_000);
        h.setUseCaches(false);
        h.setRequestProperty("User-Agent", "Rhema");
        if (depuis > 0) h.setRequestProperty("Range", "bytes=" + depuis + "-");
        int r = h.getResponseCode();
        if (r != 200 && r != 206) throw new IOException(nom + " : " + r);
        return h;
    }

    static void prendre(Context c, String nom, File partiel, File fini, long taille, String sha256, Avance avance) throws IOException, NoSuchAlgorithmException {
        long deja = partiel.length();
        if (deja < taille) {
            HttpURLConnection h = ouvrir(c, nom, deja);
            boolean suite = h.getResponseCode() == 206;
            if (suite) avance.recu((int) deja);
            byte[] b = new byte[1 << 16];
            try (InputStream i = h.getInputStream(); OutputStream o = new FileOutputStream(partiel, suite)) {
                for (int n; (n = i.read(b)) > 0; ) {
                    o.write(b, 0, n);
                    avance.recu(n);
                }
            }
        }
        if (!empreinte(partiel).equals(sha256)) {
            partiel.delete();
            throw new IOException("fichier incomplet ou modifié");
        }
        fini.delete();
        if (!partiel.renameTo(fini)) throw new IOException("renommage");
    }

    private static String empreinte(File f) throws IOException, NoSuchAlgorithmException {
        MessageDigest m = MessageDigest.getInstance("SHA-256");
        byte[] b = new byte[1 << 16];
        try (InputStream i = new FileInputStream(f)) { for (int n; (n = i.read(b)) > 0; ) m.update(b, 0, n); }
        StringBuilder s = new StringBuilder();
        for (byte x : m.digest()) s.append(String.format("%02x", x));
        return s.toString();
    }
}
