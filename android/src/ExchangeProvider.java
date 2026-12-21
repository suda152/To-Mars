package app.quantum.practice;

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
import java.io.IOException;
import java.util.UUID;

// Not exported. Only individually granted temporary URIs can be opened by other apps.
public final class ExchangeProvider extends ContentProvider {
    static final String APK_TYPE = "application/vnd.android.package-archive";
    private static final String AUTHORITY = "app.quantum.practice.exchange";

    private static File directory(Context context) {
        return new File(context.getCacheDir(), "exchange");
    }

    static File create(Context context, String suffix) throws IOException {
        File dir = directory(context);
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("Cache unavailable");
        File file = new File(dir, UUID.randomUUID() + suffix);
        if (!file.createNewFile()) throw new IOException("Cache allocation failed");
        return file;
    }

    static Uri uri(File file) {
        return new Uri.Builder().scheme("content").authority(AUTHORITY)
            .appendPath(file.getName()).build();
    }

    static void expire(Context context) {
        File[] files = directory(context).listFiles();
        if (files == null) return;
        long cutoff = System.currentTimeMillis() - 12 * 3600_000L;
        for (File file : files) if (file.lastModified() < cutoff) file.delete();
    }

    private File resolve(Uri uri) {
        String name = uri.getLastPathSegment();
        if (!AUTHORITY.equals(uri.getAuthority()) || uri.getPathSegments().size() != 1 ||
                name == null || !name.matches("[0-9a-f-]{36}\\.(png|jpg|apk)")) {
            throw new IllegalArgumentException("Invalid temporary URI");
        }
        return new File(directory(getContext()), name);
    }

    @Override public boolean onCreate() { return true; }

    @Override public String getType(Uri uri) {
        String name = resolve(uri).getName();
        if (name.endsWith(".apk")) return APK_TYPE;
        return name.endsWith(".jpg") ? "image/jpeg" : "image/png";
    }

    @Override public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        File file = resolve(uri);
        if (!file.isFile()) throw new FileNotFoundException();
        int flags = ParcelFileDescriptor.parseMode(mode);
        if (!file.getName().endsWith(".jpg") && flags != ParcelFileDescriptor.MODE_READ_ONLY)
            throw new SecurityException("Read only");
        return ParcelFileDescriptor.open(file, flags);
    }

    @Override public Cursor query(Uri uri, String[] projection, String where, String[] args, String sort) {
        File file = resolve(uri);
        if (projection == null)
            projection = new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE };
        MatrixCursor cursor = new MatrixCursor(projection, 1);
        if (file.isFile()) {
            MatrixCursor.RowBuilder row = cursor.newRow();
            for (String column : projection) {
                if (OpenableColumns.DISPLAY_NAME.equals(column)) row.add(file.getName());
                else if (OpenableColumns.SIZE.equals(column)) row.add(file.length());
                else if ("mime_type".equals(column)) row.add(getType(uri));
                else row.add(null);
            }
        }
        return cursor;
    }

    @Override public Uri insert(Uri uri, ContentValues values) { throw new UnsupportedOperationException(); }
    @Override public int update(Uri uri, ContentValues values, String s, String[] a) { throw new UnsupportedOperationException(); }
    @Override public int delete(Uri uri, String s, String[] a) { throw new UnsupportedOperationException(); }
}
