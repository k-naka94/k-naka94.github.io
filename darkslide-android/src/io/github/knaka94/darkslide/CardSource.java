package io.github.knaka94.darkslide;

import android.content.ContentResolver;
import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.os.Environment;
import android.os.ParcelFileDescriptor;
import android.os.storage.StorageManager;
import android.os.storage.StorageVolume;
import android.provider.DocumentsContract;
import android.provider.DocumentsContract.Document;
import java.io.EOFException;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.channels.FileChannel;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.List;

/** A memory card or folder that the person opened with Android's own folder chooser. */
final class CardSource implements Source {
    static final String STORAGE = "com.android.externalstorage.documents";
    static final String LOCKED = "The card is locked. Slide the small switch on its side up, put it back in, and try again.";
    private static final String[] WHAT = {Document.COLUMN_DOCUMENT_ID, Document.COLUMN_DISPLAY_NAME, Document.COLUMN_MIME_TYPE, Document.COLUMN_SIZE, Document.COLUMN_LAST_MODIFIED};
    private final Context context;
    private final ContentResolver files;
    private final Uri tree;
    private final String title, top, volume;
    private volatile boolean gone;
    private boolean camera;                     // it has the folders a camera makes

    CardSource(Context context, Uri tree) throws IOException {
        this.context = context;
        this.tree = tree;
        files = context.getContentResolver();
        top = DocumentsContract.getTreeDocumentId(tree);
        int colon = top.indexOf(':');
        volume = STORAGE.equals(tree.getAuthority()) && colon > 0 ? top.substring(0, colon) : null;
        StorageVolume v = card();
        String name = v != null ? v.getDescription(context) : null;
        if (name == null) name = top.substring(Math.max(top.lastIndexOf('/'), colon) + 1);
        title = name == null || name.isEmpty() ? "Folder" : name;
    }

    /** The removable card this folder is on, or null: then it is a folder on the phone, or somewhere else altogether. */
    private StorageVolume card() { return volume == null ? null : find(context, volume); }

    static StorageVolume find(Context context, String uuid) {
        for (StorageVolume v : cards(context)) if (uuid.equalsIgnoreCase(v.getUuid())) return v;
        return null;
    }

    static List<StorageVolume> cards(Context context) {
        List<StorageVolume> out = new ArrayList<>();
        for (StorageVolume v : context.getSystemService(StorageManager.class).getStorageVolumes()) {
            String state = v.getState();
            if (v.isRemovable() && !v.isPrimary() && !v.isEmulated() && v.getUuid() != null && (Environment.MEDIA_MOUNTED.equals(state) || Environment.MEDIA_MOUNTED_READ_ONLY.equals(state))) out.add(v);
        }
        return out;
    }

    public String title() { return title; }
    public boolean isCamera() { return false; }
    public int workers() { return 3; }
    public boolean there() { return !gone && (volume == null || volume.equals("primary") || volume.equals("home") || card() != null); }
    public void close() { gone = true; }

    private String inside() { return volume == null ? "" : top.substring(top.indexOf(':') + 1); }

    public List<Photo> list(Count found) throws IOException {
        List<Photo> out = new ArrayList<>();
        ArrayDeque<String[]> todo = new ArrayDeque<>();
        todo.add(new String[] {top, inside()});
        boolean first = true;
        while (!todo.isEmpty()) {
            if (gone) throw new Refused("The card was taken out.", true);
            String[] at = todo.poll();
            List<String[]> folders = new ArrayList<>();
            boolean dcim = false;
            try (Cursor c = files.query(DocumentsContract.buildChildDocumentsUriUsingTree(tree, at[0]), WHAT, null, null, null)) {
                if (c == null) throw new IOException("The card could not be read. Take it out, put it back in and try again.");
                while (c.moveToNext()) {
                    String id = c.getString(0), name = c.getString(1);
                    if (id == null || name == null) continue;
                    String way = at[1].isEmpty() ? name : at[1] + "/" + name;
                    if (Document.MIME_TYPE_DIR.equals(c.getString(2))) {
                        if (name.startsWith(".") || name.startsWith("$") || name.equals("THMBNL") || name.indexOf('/') >= 0) continue;
                        folders.add(new String[] {id, way});
                        dcim |= name.equals("DCIM");
                    } else if (Photo.wanted(name) && c.getLong(3) > 0) {
                        Photo p = new Photo(at[1], name, c.getLong(3), c.getLong(4), id);
                        camera |= p.fromCamera();
                        out.add(p);
                        found.at(out.size());
                    }
                }
            } catch (RuntimeException e) {      // the chooser's own errors, such as a card that was pulled out
                throw new IOException("The card could not be read. Take it out, put it back in and try again.");
            }
            if (first && dcim) {                // on a card only these two are the camera's
                out.clear();
                folders.removeIf(f -> !f[1].endsWith("DCIM") && !f[1].endsWith("PRIVATE"));
            }
            first = false;
            todo.addAll(folders);
        }
        return out;
    }

    private Uri uri(Photo p) { return DocumentsContract.buildDocumentUriUsingTree(tree, (String) p.ref); }

    private InputStream stream(Photo p) throws IOException {
        if (gone) throw new Refused("The card was taken out.", true);
        try {
            ParcelFileDescriptor f = files.openFileDescriptor(uri(p), "r");
            if (f == null) throw new IOException(p.name + " could not be opened.");
            return new ParcelFileDescriptor.AutoCloseInputStream(f);
        } catch (RuntimeException e) { throw new IOException(p.name + " could not be opened."); }
    }

    public byte[] part(Photo p, long offset, int size, int rank) throws IOException {
        size = (int) Math.min(size, Math.max(0, p.size - offset));
        try (InputStream in = stream(p)) {
            FileChannel c = ((FileInputStream) in).getChannel();
            ByteBuffer b = ByteBuffer.allocate(size);
            while (b.hasRemaining() && c.read(b, offset + b.position()) > 0) { }
            return b.hasRemaining() ? java.util.Arrays.copyOf(b.array(), b.position()) : b.array();
        }
    }

    public byte[] small(Photo p) { return null; }

    public byte[] load(Photo p, int rank, Ask wanted) throws IOException {
        if (p.size > 300_000_000) throw new IOException("too large to show");
        byte[] out = new byte[(int) p.size];
        try (InputStream in = stream(p)) {
            for (int at = 0; at < out.length; ) {
                if (!wanted.yes()) throw new Dropped();
                int n = in.read(out, at, Math.min(1 << 20, out.length - at));
                if (n < 0) throw new EOFException(p.name);
                at += n;
            }
        }
        return out;
    }

    public InputStream open(Photo p, Ask wanted) throws IOException { return stream(p); }

    public String whyNotClear() {
        StorageVolume v = card();
        if (v == null) return "This is a folder, not a memory card, so Darkslide will not clear it.";
        if (!camera) return "This card has no camera folders on it, so Darkslide will not clear it.";
        return null;
    }

    /** Deletes one photo, after making sure it is still the same file, on a removable card, in a camera's folder. */
    public void delete(Photo p) throws IOException {
        StorageVolume v = card();
        if (gone || v == null) throw new Refused("The card was taken out.", true);
        if (Environment.MEDIA_MOUNTED_READ_ONLY.equals(v.getState())) throw new Refused(LOCKED, true);
        String id = (String) p.ref;
        if (!p.fromCamera() || !id.equals(volume + ":" + p.folder + "/" + p.name)) throw new Refused(p.name + " is not in a camera folder on the card, so it was left alone.", false);
        Uri uri = uri(p);
        try (Cursor c = files.query(uri, WHAT, null, null, null)) {
            if (c == null || !c.moveToFirst()) throw new Refused(p.name + " could not be found again.", false);
            if (Document.MIME_TYPE_DIR.equals(c.getString(2)) || !p.name.equals(c.getString(1)) || c.getLong(3) != p.size) throw new Refused(p.name + " is not the photo that was shown.", false);
        } catch (RuntimeException e) { throw new Refused(p.name + " could not be found again.", false); }
        boolean done;
        try { done = DocumentsContract.deleteDocument(files, uri); } catch (RuntimeException | java.io.FileNotFoundException e) { done = false; }
        if (!done) throw new Refused("The card did not allow it. If it has a small lock switch, slide that up and try again.", false);
    }
}
