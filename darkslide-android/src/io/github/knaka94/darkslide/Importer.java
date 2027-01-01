package io.github.knaka94.darkslide;

import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.MediaStore;
import android.provider.MediaStore.MediaColumns;
import android.webkit.MimeTypeMap;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.text.SimpleDateFormat;
import java.util.Locale;

/** Copies photos into the phone's Pictures. Never overwrites, never leaves half a file, never touches the original. */
final class Importer {
    interface Moved { void by(long bytes); }
    static final class Stopped extends IOException { }

    static final class Result {
        final History.Copy copy;
        final boolean fresh;
        Result(History.Copy copy, boolean fresh) { this.copy = copy; this.fresh = fresh; }
    }

    private final ContentResolver media;
    Importer(Context context) { media = context.getContentResolver(); }

    static String folder(Photo p) { return "Pictures/Darkslide/" + new SimpleDateFormat("yyyy/MMMM", Locale.ENGLISH).format(p.taken) + "/"; }

    private static MessageDigest digest() {
        try { return MessageDigest.getInstance("SHA-256"); } catch (NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }
    private static String hex(byte[] b) { StringBuilder s = new StringBuilder(); for (byte x : b) s.append(String.format("%02x", x)); return s.toString(); }

    private String read(Uri uri, Source.Ask stop) throws IOException {
        MessageDigest d = digest();
        byte[] b = new byte[1 << 20];
        try (InputStream in = media.openInputStream(uri)) {
            if (in == null) throw new IOException("could not be read back");
            for (int n; (n = in.read(b)) > 0; ) { if (stop.yes()) throw new Stopped(); d.update(b, 0, n); }
        }
        return hex(d.digest());
    }

    static String mime(Photo p) {
        String kind = p.kind == Photo.VIDEO ? "video/" : "image/", m = MimeTypeMap.getSingleton().getMimeTypeFromExtension(p.ext);
        return m != null && m.startsWith(kind) ? m : kind + "x-" + p.ext;
    }

    /** One photo into the folder of its month, read back to be sure. */
    Result copy(Source source, Photo p, Moved moved, Source.Ask stop) throws IOException {
        Uri shelf = p.kind == Photo.VIDEO ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI : MediaStore.Images.Media.EXTERNAL_CONTENT_URI;
        ContentValues v = new ContentValues();
        v.put(MediaColumns.DISPLAY_NAME, p.name);
        v.put(MediaColumns.MIME_TYPE, mime(p));
        v.put(MediaColumns.RELATIVE_PATH, folder(p));
        v.put(MediaColumns.DATE_TAKEN, p.taken.getTime());
        v.put(MediaColumns.IS_PENDING, 1);
        Uri to = null;
        boolean good = false;
        try (InputStream in = source.open(p, () -> !stop.yes())) {
            try { to = media.insert(shelf, v); } catch (RuntimeException e) { throw new IOException("The phone would not take " + p.name + ": " + e.getMessage()); }
            if (to == null) throw new IOException("The phone would not take " + p.name + ".");
            MessageDigest look = digest();
            long size = 0;
            try (ParcelFileDescriptor f = media.openFileDescriptor(to, "w"); FileOutputStream out = new FileOutputStream(f.getFileDescriptor())) {
                byte[] b = new byte[1 << 20];
                for (int n; (n = in.read(b)) > 0; ) {
                    if (stop.yes()) throw new Stopped();
                    out.write(b, 0, n);
                    look.update(b, 0, n);
                    size += n;
                    moved.by(n);
                }
                out.flush();
                f.getFileDescriptor().sync();
            }
            if (size != p.size && p.size < 0xFFFFFFFFL) throw new IOException(p.name + " came over incomplete (" + size + " of " + p.size + " bytes).");
            String print = hex(look.digest());
            date(to, p);
            if (!print.equals(read(to, stop))) throw new IOException(p.name + " did not read back the way it was written.");
            Uri twin = twin(shelf, p, size, print, to, stop);
            if (twin != null) return new Result(new History.Copy(twin.toString(), size, print), false);      // and the new copy goes
            v.clear();
            v.put(MediaColumns.IS_PENDING, 0);
            v.put(MediaColumns.DATE_TAKEN, p.taken.getTime());
            if (media.update(to, v, null, null) < 1) throw new IOException(p.name + " could not be finished.");
            good = true;
            return new Result(new History.Copy(to.toString(), size, print), true);
        } catch (RuntimeException e) {
            throw new IOException("The phone would not take " + p.name + ": " + e.getMessage());
        } finally {
            if (!good && to != null) try { media.delete(to, null, null); } catch (RuntimeException ignored) { }
        }
    }

    /**
     * Gives the copy the date of the photo. Galleries sort by it, and Android only believes the date inside a photo when the date of the file agrees.
     * The copy is good without it, so nothing here may stop an import.
     */
    private void date(Uri to, Photo p) {
        long when = p.taken.getTime();
        try (ParcelFileDescriptor f = media.openFileDescriptor(to, "rw")) {
            if (new java.io.File("/proc/self/fd/" + f.getFd()).setLastModified(when)) return;
        } catch (IOException | RuntimeException e) { }
        try (Cursor c = media.query(to, new String[] {"_data"}, null, null, null)) {
            if (c != null && c.moveToFirst() && c.getString(0) != null) new java.io.File(c.getString(0)).setLastModified(when);
        } catch (RuntimeException e) { }
    }

    /** The same photo, if Darkslide put it there before. */
    private Uri twin(Uri shelf, Photo p, long size, String print, Uri not, Source.Ask stop) throws IOException {
        try (Cursor c = media.query(shelf, new String[] {MediaColumns._ID}, MediaColumns.RELATIVE_PATH + "=? AND " + MediaColumns.SIZE + "=? AND " + MediaColumns.DISPLAY_NAME + " LIKE ?",
                new String[] {folder(p), "" + size, p.stem.replace("%", "_") + "%"}, null)) {
            while (c != null && c.moveToNext()) {
                Uri u = ContentUris.withAppendedId(shelf, c.getLong(0));
                if (c.getLong(0) == ContentUris.parseId(not)) continue;
                try { if (print.equals(read(u, stop))) return u; } catch (Stopped e) { throw e; } catch (IOException | RuntimeException gone) { }
            }
        }
        return null;
    }

    /** Whether the imported copy is still on the phone, whole and not in the trash. Otherwise the one on the card may be the last there is. */
    boolean kept(History.Copy c) {
        if (c == null) return false;
        Uri uri = Uri.parse(c.uri);
        boolean bin = android.os.Build.VERSION.SDK_INT >= 30;       // asked for by number, Android also finds what is in the trash
        try (Cursor q = media.query(uri, bin ? new String[] {MediaColumns.IS_PENDING, MediaColumns.IS_TRASHED} : new String[] {MediaColumns.IS_PENDING}, null, null, null)) {
            if (q == null || !q.moveToFirst() || q.getInt(0) != 0 || bin && q.getInt(1) != 0) return false;
        } catch (RuntimeException e) { return false; }
        try (ParcelFileDescriptor f = media.openFileDescriptor(uri, "r"); FileInputStream in = new FileInputStream(f.getFileDescriptor())) {
            return f.getStatSize() == c.size && in.read() >= 0;
        } catch (IOException | RuntimeException e) { return false; }
    }
}
