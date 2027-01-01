package io.github.knaka94.darkslide;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Matrix;
import android.os.Handler;
import android.os.Looper;
import android.util.LruCache;
import java.io.IOException;
import java.util.HashSet;
import java.util.PriorityQueue;
import java.util.Set;

/** Makes the pictures on screen, on its own threads. What is on screen goes first, and pictures nobody waits for any more are skipped. */
final class Pictures {
    static final int TINY = 0, VIEW = 1, TILE = 2;

    private static final class Job implements Comparable<Job> {
        final int level, id;
        final long when;
        final Photo p;
        final Source.Ask wanted;
        final Runnable ready;
        Job(int level, Photo p, long when, Source.Ask wanted, Runnable ready) { this.level = level; this.p = p; id = p.id; this.when = when; this.wanted = wanted; this.ready = ready; }
        long key() { return (long) id << 2 | level; }
        public int compareTo(Job o) { return level != o.level ? level - o.level : Long.compare(o.when, when); }
    }

    private final Source source;
    private final int edge, screen;
    private final Handler home = new Handler(Looper.getMainLooper());
    private final LruCache<Long, Bitmap> kept, views;
    private final PriorityQueue<Job> wants = new PriorityQueue<>();
    private final Set<Long> asked = new HashSet<>(), failed = new HashSet<>();
    private int at;
    private long count;
    private boolean closed, resting;
    volatile boolean sparing;                   // while importing: no whole files just for a tile

    Pictures(Source source, int edge, int screen) {
        this.source = source;
        this.edge = edge;
        this.screen = screen;
        int heap = (int) (Runtime.getRuntime().maxMemory() / 1024);
        kept = cache(heap / 5);
        views = cache(heap / 4);
        for (int i = 0; i < source.workers() + 1; i++) {
            boolean large = i == 0;             // one that never gets stuck behind tiles
            Thread t = new Thread(() -> work(large), "pictures");
            t.setDaemon(true);
            t.start();
        }
    }

    private static LruCache<Long, Bitmap> cache(int kb) {
        return new LruCache<Long, Bitmap>(Math.max(1, kb)) { @Override protected int sizeOf(Long k, Bitmap b) { return Math.max(1, b.getByteCount() / 1024); } };
    }

    Bitmap get(Photo p, int level) { return (level == VIEW ? views : kept).get((long) p.id << 2 | level); }
    synchronized boolean hopeless(Photo p, int level) { return failed.contains((long) p.id << 2 | level); }

    synchronized void ask(Photo p, int level, Source.Ask wanted, Runnable ready) {
        if (closed || resting || p.kind == Photo.VIDEO) return;
        Job j = new Job(level, p, count++, wanted, ready);
        if (failed.contains(j.key()) || !asked.add(j.key())) return;
        wants.add(j);
        notifyAll();
    }

    /** Read nothing more, and wait until nobody is reading. */
    synchronized void rest() {
        resting = true;
        wants.clear();
        asked.clear();
        while (at > 0) try { wait(); } catch (InterruptedException e) { return; }
    }

    synchronized void close() { closed = true; wants.clear(); notifyAll(); }

    private synchronized Job next(boolean large) throws InterruptedException {
        while (true) {
            if (closed) return null;
            if (!resting) {
                Job j = wants.peek();
                if (large) { j = null; for (Job k : wants) if (k.level != TILE && (j == null || k.compareTo(j) < 0)) j = k; }
                if (j != null) { wants.remove(j); at++; return j; }
            }
            wait();
        }
    }

    private void work(boolean large) {
        android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_BACKGROUND);
        while (true) {
            Job j;
            try { j = next(large); } catch (InterruptedException e) { return; }
            if (j == null) return;
            Bitmap b = null;
            boolean dropped = false;
            try {
                if (!j.wanted.yes()) dropped = true;
                else b = j.level == TINY ? tiny(j.p) : j.level == TILE ? tile(j.p, j.wanted) : view(j.p, j.wanted);
            } catch (Source.Dropped e) { dropped = true;
            } catch (IOException | RuntimeException | OutOfMemoryError e) { dropped = !source.there(); }
            if (b != null) (j.level == VIEW ? views : kept).put(j.key(), b);
            synchronized (this) {
                at--;
                asked.remove(j.key());
                if (b == null && !dropped) failed.add(j.key());
                notifyAll();
            }
            if (!dropped) home.post(j.ready);
        }
    }

    /** What the first bytes of the photo say, if they were not read yet. */
    static void know(Source source, Photo p, int rank) throws IOException {
        if (p.read) return;
        byte[] head = source.part(p, 0, Exif.HEAD, rank);
        if (head.length == 0) { p.read = true; return; }        // a camera that only gives whole files: see learn()
        Exif e = Exif.parse(head);
        if (e.more != null) e.heifExif(source.part(p, e.more[0], (int) e.more[1], rank));
        take(p, e);
    }

    private static void take(Photo p, Exif e) {
        if (e.width <= 0 || e.height <= 0) { e.width = p.info.width; e.height = p.info.height; }
        p.info = e;
        p.read = true;
    }

    /** The same from a whole photo, when the camera would not give its first bytes alone. */
    private byte[] learn(Photo p, byte[] all) {
        if (p.kind != Photo.HEIC && p.info.make.isEmpty() && p.info.thumb == null) take(p, Exif.parse(all.length > Exif.HEAD ? java.util.Arrays.copyOf(all, Exif.HEAD) : all));
        return all;
    }

    private Bitmap tiny(Photo p) throws IOException {
        know(source, p, Source.TINY);
        byte[] b = p.info.thumb;
        if (b == null) b = source.small(p);
        return b == null ? null : decode(b, 400, p.info.turn);
    }

    private Bitmap tile(Photo p, Source.Ask wanted) throws IOException {
        know(source, p, Source.TILE);
        if (p.info.big != null) {
            Bitmap b = decode(source.part(p, p.info.big[0], (int) p.info.big[1], Source.TILE), edge, p.info.turn);
            if (b != null) return b;
        }
        if (p.kind == Photo.RAW) return raw(p, true, edge, Source.TILE);
        if (sparing && source.isCamera()) throw new Source.Dropped();
        byte[] all = learn(p, source.load(p, Source.TILE, wanted));
        return decode(all, edge, p.info.turn);
    }

    private Bitmap raw(Photo p, boolean small, int box, int rank) throws IOException {
        byte[] b = rawBytes(p, small, rank);
        return b == null ? null : decode(b, box, p.info.turn);
    }

    private byte[] rawBytes(Photo p, boolean small, int rank) throws IOException {
        int n = p.info.previews.size();
        if (n == 0) return null;
        long[] at = p.info.previews.get(small ? 0 : n - 1);
        return at[1] > 100_000_000 ? null : source.part(p, at[0], (int) at[1], rank);
    }

    /** The JPEG or HEIF to show full size, for a close look. */
    byte[] whole(Photo p, Source.Ask wanted) throws IOException {
        know(source, p, Source.FOCUS);
        return p.kind == Photo.RAW ? rawBytes(p, false, Source.FOCUS) : learn(p, source.load(p, Source.FOCUS, wanted));
    }

    private Bitmap view(Photo p, Source.Ask wanted) throws IOException {
        byte[] b = whole(p, wanted);
        return b == null ? null : decode(b, screen, p.info.turn);
    }

    static Bitmap decode(byte[] b, int box, int turn) {
        if (b == null || b.length < 4) return null;
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(b, 0, b.length, o);
        int most = Math.max(o.outWidth, o.outHeight);
        if (most <= 0) return null;
        o.inJustDecodeBounds = false;
        o.inSampleSize = 1;
        while (most / (o.inSampleSize * 2) >= box) o.inSampleSize *= 2;
        o.inPreferredColorSpace = android.graphics.ColorSpace.get(android.graphics.ColorSpace.Named.SRGB);
        Bitmap full = BitmapFactory.decodeByteArray(b, 0, b.length, o);
        if (full == null) return null;
        float s = Math.min(1f, (float) box / Math.max(full.getWidth(), full.getHeight()));
        Matrix m = turn(turn);
        m.postScale(s, s);
        return m.isIdentity() ? full : Bitmap.createBitmap(full, 0, 0, full.getWidth(), full.getHeight(), m, true);
    }

    static Matrix turn(int turn) {
        Matrix m = new Matrix();
        if (turn == 2 || turn == 5 || turn == 7) m.postScale(-1, 1);
        if (turn == 4) m.postScale(1, -1);
        m.postRotate(turn == 3 ? 180 : turn == 6 || turn == 7 ? 90 : turn == 8 || turn == 5 ? 270 : 0);
        return m;
    }
}
