package io.github.richesseuni.rhema;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;

import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;

/** Prête l'image d'un verset à l'application choisie pour la partager. */
public class Images extends ContentProvider {
    private static final Uri URI = Uri.parse("content://io.github.richesseuni.rhema.images/verset.png");

    private static File fichier(Context c) { return new File(c.getCacheDir(), "verset.png"); }

    static Uri deposer(Context c, byte[] png) throws IOException {
        try (FileOutputStream s = new FileOutputStream(fichier(c))) {
            s.write(png);
        }
        return URI;
    }

    @Override public boolean onCreate() { return true; }

    @Override public String getType(Uri u) { return "image/png"; }

    @Override
    public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException {
        return ParcelFileDescriptor.open(fichier(getContext()), ParcelFileDescriptor.MODE_READ_ONLY);
    }

    @Override
    public Cursor query(Uri u, String[] p, String s, String[] a, String o) {
        MatrixCursor c = new MatrixCursor(new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE});
        c.addRow(new Object[]{"verset.png", fichier(getContext()).length()});
        return c;
    }

    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int delete(Uri u, String s, String[] a) { return 0; }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
