package io.github.knaka94.darkslide;

import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.util.List;

/** Where photos come from. Sources are only ever read, except by delete(), which runs after the person said yes to clearing. */
interface Source {
    interface Count { void at(int n); }
    interface Ask { boolean yes(); }

    /** Who goes first when several want the camera at once. */
    int FOCUS = 0, BRING = 1, TINY = 2, DATES = 3, TILE = 4;

    String title();
    boolean isCamera();
    /** How many threads may read from it at once. */
    int workers();
    List<Photo> list(Count found) throws IOException;
    byte[] part(Photo p, long offset, int size, int rank) throws IOException;
    byte[] small(Photo p);
    /** The whole file. Throws when nobody waits for it any more. */
    byte[] load(Photo p, int rank, Ask wanted) throws IOException;
    InputStream open(Photo p, Ask wanted) throws IOException;
    /** Null when it may be cleared, otherwise the reason it may not. */
    String whyNotClear();
    void delete(Photo p) throws IOException;
    boolean there();
    void close();

    final class Dropped extends IOException { }

    final class Refused extends IOException {
        final boolean all;                      // no use trying the others
        Refused(String words, boolean all) { super(words); this.all = all; }
    }

    /** One at a time, the most urgent first. Among equals, the latest. */
    final class Turns {
        private final java.util.PriorityQueue<long[]> waiting = new java.util.PriorityQueue<>((a, b) -> a[0] != b[0] ? Long.compare(a[0], b[0]) : Long.compare(b[1], a[1]));
        private boolean busy;
        private long count;
        synchronized void take(int rank) {
            long[] me = {rank, count++};
            waiting.add(me);
            boolean cut = false;
            while (busy || waiting.peek() != me) {
                try { wait(); } catch (InterruptedException e) { cut = true; }
            }
            waiting.remove(me);
            busy = true;
            if (cut) Thread.currentThread().interrupt();
        }
        synchronized void give() { busy = false; notifyAll(); }
    }
}
