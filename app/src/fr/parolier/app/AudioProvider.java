package fr.parolier.app;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;

import java.io.File;
import java.io.FileNotFoundException;

/** Expose les mémos vocaux en lecture seule pour pouvoir les partager. */
public class AudioProvider extends ContentProvider {

    static final String AUTHORITY = "fr.parolier.app.audio";
    /** Nom de l'APK de mise à jour, servie à l'installateur d'Android. */
    static final String UPDATE_NAME = "update.apk";

    @Override
    public boolean onCreate() {
        return true;
    }

    private File fileFor(Uri uri) throws FileNotFoundException {
        String name = uri.getLastPathSegment();
        if (UPDATE_NAME.equals(name)) {
            File f = new File(getContext().getCacheDir(), UPDATE_NAME);
            if (!f.exists()) throw new FileNotFoundException(name);
            return f;
        }
        if (!MainActivity.validName(name)) throw new FileNotFoundException("nom invalide");
        File f = new File(MainActivity.audioDir(getContext()), name);
        if (!f.exists()) throw new FileNotFoundException(name);
        return f;
    }

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        return ParcelFileDescriptor.open(fileFor(uri), ParcelFileDescriptor.MODE_READ_ONLY);
    }

    @Override
    public Cursor query(Uri uri, String[] projection, String selection, String[] selectionArgs, String sortOrder) {
        File f;
        try {
            f = fileFor(uri);
        } catch (FileNotFoundException e) {
            return null;
        }
        String[] cols = {OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
        MatrixCursor c = new MatrixCursor(cols);
        c.addRow(new Object[]{f.getName(), f.length()});
        return c;
    }

    @Override
    public String getType(Uri uri) {
        if (UPDATE_NAME.equals(uri.getLastPathSegment())) return "application/vnd.android.package-archive";
        return "audio/mp4";
    }

    @Override
    public Uri insert(Uri uri, ContentValues values) {
        return null;
    }

    @Override
    public int delete(Uri uri, String selection, String[] selectionArgs) {
        return 0;
    }

    @Override
    public int update(Uri uri, ContentValues values, String selection, String[] selectionArgs) {
        return 0;
    }
}
