package io.github.knaka94.darkslide;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.RandomAccessFile;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** A camera on USB. Whole files come over once and are kept while the camera is open, so looking and importing cost one trip. */
final class CameraSource implements Source {
    /** What a camera can do. MtpPort is the real one. */
    interface Port {
        int[] storages();
        /** parent: -1 for the top, 0 for everything there is. */
        int[] children(int storage, int parent);
        Item info(int handle);
        byte[] part(int handle, long offset, int size);
        byte[] thumb(int handle);
        boolean fetch(int handle, File to);
        /** False when the camera says it has no way to delete over USB. */
        boolean canDelete();
        boolean delete(int handle);
        void close();
    }

    static final class Item {
        String name;
        int storage, parent;
        long size, taken;
        boolean folder, locked;
        int width, height;
    }

    private static final class At {
        final int handle, storage;
        At(int handle, int storage) { this.handle = handle; this.storage = storage; }
    }

    static final int PIECE = 128 * 1024;        // some cameras stumble over larger requests, Fujifilm among them
    private final Port port;
    private final String title;
    private final File keep;
    private final long limit;
    private final Turns turns = new Turns();
    private final LinkedHashMap<Integer, File> kept = new LinkedHashMap<>(16, .75f, true);
    private final Map<Integer, Integer> reading = new java.util.HashMap<>();
    private long held;
    private volatile boolean gone;

    CameraSource(Port port, String title, File cache) {
        this.port = port;
        this.title = title;
        keep = new File(cache, FOLDER + System.nanoTime());     // its own, so closing one camera never touches what the next one brought over
        keep.mkdirs();
        limit = Math.max(512L << 20, Math.min(6L << 30, keep.getUsableSpace() / 4));
    }

    private static final String FOLDER = "camera-";

    /** What an app that was ended in the middle left behind. Only before any camera is open. */
    static void tidy(File cache) {
        File[] old = cache.listFiles((d, n) -> n.startsWith(FOLDER));
        if (old != null) for (File f : old) empty(f);
    }

    private static void empty(File dir) {
        File[] old = dir.listFiles();
        if (old != null) for (File f : old) f.delete();
        dir.delete();
    }

    /** The camera's own number for it. The place in our list changes when the list is read again. */
    private static int key(Photo p) { return ((At) p.ref).handle; }

    public String title() { return title; }
    public boolean isCamera() { return true; }
    public int workers() { return 1; }
    public boolean there() { return !gone; }
    void unplugged() { gone = true; }

    public void close() {
        gone = true;
        turns.take(FOCUS);                      // wait for whoever is still talking to it
        try { port.close(); } finally { turns.give(); }
        empty(keep);
    }

    private void check() throws IOException { if (gone) throw new Refused("The camera was disconnected.", true); }

    private static final int MOST = 200_000;

    public List<Photo> list(Count found) throws IOException {
        List<Photo> out = new ArrayList<>();
        int[] storages = call(port::storages);
        if (storages == null || storages.length == 0) throw new IOException("The camera did not show its card. Check that there is a card in it. If it is a phone, unlock it and allow access to photos.");
        deletes = call(port::canDelete);
        for (int s : storages) {
            int before = out.size();
            Set<Integer> seen = new HashSet<>();
            walk(s, -1, "", 0, out, seen, found);
            if (out.size() == before) {         // some cameras only give everything at once, without folders
                int[] all = call(() -> port.children(s, 0));
                Map<Integer, String> names = new java.util.HashMap<>();
                if (all != null) for (int h : all) {
                    Item i = info(h);
                    if (i == null) continue;
                    if (i.folder) names.put(h, (names.containsKey(i.parent) ? names.get(i.parent) + "/" : "") + i.name);
                    else add(out, h, s, names.containsKey(i.parent) ? names.get(i.parent) : "", i, found);
                }
            }
        }
        return out;
    }

    private interface Call<T> { T go(); }
    private <T> T call(Call<T> c) throws IOException {
        check();
        turns.take(DATES);
        try { check(); return c.go(); } finally { turns.give(); }
    }

    private Item info(int h) throws IOException { return call(() -> port.info(h)); }

    private void walk(int storage, int parent, String way, int deep, List<Photo> out, Set<Integer> seen, Count found) throws IOException {
        int[] inside = call(() -> port.children(storage, parent));
        if (inside == null || deep > 8) return;
        LinkedHashMap<Integer, String> folders = new LinkedHashMap<>();
        for (int h : inside) {
            if (!seen.add(h)) continue;
            Item i = info(h);
            if (i == null || i.name == null) continue;
            if (!i.folder) add(out, h, storage, way, i, found);
            else if (!i.name.startsWith(".") && !i.name.startsWith("$") && i.name.indexOf('/') < 0 && !i.name.equals("THMBNL")) folders.put(h, i.name);
        }
        if (deep == 0 && folders.containsValue("DCIM")) folders.values().removeIf(n -> !n.equals("DCIM") && !n.equals("PRIVATE"));
        for (Map.Entry<Integer, String> f : folders.entrySet()) walk(storage, f.getKey(), way.isEmpty() ? f.getValue() : way + "/" + f.getValue(), deep + 1, out, seen, found);
    }

    private static void add(List<Photo> out, int handle, int storage, String way, Item i, Count found) {
        if (!Photo.wanted(i.name) || i.size <= 0 || out.size() >= MOST) return;
        Photo p = new Photo(way, i.name, i.size, i.taken, new At(handle, storage));
        p.locked = i.locked;
        p.info.width = i.width;
        p.info.height = i.height;
        out.add(p);
        found.at(out.size());
    }

    private synchronized File here(Photo p) {
        File f = kept.get(key(p));
        if (f != null) reading.merge(key(p), 1, Integer::sum);
        return f;
    }
    private synchronized void done(Photo p) {
        reading.merge(key(p), -1, Integer::sum);
        if (reading.get(key(p)) <= 0) reading.remove(key(p));
        trim();
    }
    /** An imported photo is on the phone twice for a moment. This lets go of the first one, so an import never needs twice the room. */
    private synchronized void drop(Photo p) {
        if (reading.containsKey(key(p))) return;
        File f = kept.remove(key(p));
        if (f != null) { held -= f.length(); f.delete(); }
    }
    private void trim() {
        java.util.Iterator<Map.Entry<Integer, File>> i = kept.entrySet().iterator();
        while (held > limit && i.hasNext()) {
            Map.Entry<Integer, File> e = i.next();
            if (reading.containsKey(e.getKey())) continue;
            held -= e.getValue().length();
            e.getValue().delete();
            i.remove();
        }
    }

    /** Always the whole file in one go: that is the way every camera supports, and the quickest. Call done() after reading it. */
    private File fetch(Photo p, int rank, Ask wanted) throws IOException {
        File f = here(p);
        if (f != null) return f;
        turns.take(rank);
        try {
            f = here(p);                        // it may have come over while we waited
            if (f != null) return f;
            check();
            if (!wanted.yes()) throw new Dropped();
            File to = new File(keep, Integer.toHexString(key(p)) + "." + p.ext);
            boolean good = port.fetch(((At) p.ref).handle, to);
            if (!good || to.length() != p.size && p.size < 0xFFFFFFFFL) {       // cameras cannot tell the size of a file over 4 GB
                long size = to.length();
                to.delete();
                check();
                throw new IOException(p.name + " came over incomplete (" + size + " of " + p.size + " bytes).");
            }
            synchronized (this) {
                kept.put(key(p), to);
                held += to.length();
                reading.merge(key(p), 1, Integer::sum);
                trim();
            }
            return to;
        } finally { turns.give(); }
    }

    public byte[] load(Photo p, int rank, Ask wanted) throws IOException {
        File f = fetch(p, rank, wanted);
        try { return Files.readAllBytes(f.toPath()); } finally { done(p); }
    }

    public InputStream open(Photo p, Ask wanted) throws IOException {
        File f = fetch(p, BRING, wanted);
        try {
            return new FileInputStream(f) {
                boolean shut;
                @Override public void close() throws IOException { super.close(); if (!shut) { shut = true; done(p); drop(p); } }
            };
        } catch (IOException e) { done(p); throw e; }
    }

    /** Cameras may send less than was asked for, so ask until it is all here. */
    public byte[] part(Photo p, long offset, int size, int rank) throws IOException {
        size = (int) Math.min(size, Math.max(0, p.size - offset));
        File f = here(p);
        if (f != null) try (RandomAccessFile r = new RandomAccessFile(f, "r")) {
            byte[] b = new byte[size];
            r.seek(offset);
            r.readFully(b);
            return b;
        } finally { done(p); }
        ByteArrayOutputStream out = new ByteArrayOutputStream(size);
        while (out.size() < size) {
            check();
            byte[] more;
            turns.take(rank);
            try { check(); more = port.part(((At) p.ref).handle, offset + out.size(), Math.min(PIECE, size - out.size())); } finally { turns.give(); }
            if (more == null || more.length == 0) break;
            out.write(more, 0, more.length);
        }
        return out.toByteArray();
    }

    public byte[] small(Photo p) {
        turns.take(TINY);
        try { return gone ? null : port.thumb(((At) p.ref).handle); } finally { turns.give(); }
    }

    /** Asked while opening, so the screen never has to wait for the camera. */
    private volatile boolean deletes = true;
    boolean canDelete() { return deletes; }

    public String whyNotClear() { return null; }

    /** Deletes one photo, after making sure the camera still means the same photo by this number. */
    public void delete(Photo p) throws IOException {
        At at = (At) p.ref;
        turns.take(FOCUS);
        try {
            check();
            if (!p.fromCamera()) throw new Refused(p.name + " is not in a camera folder, so it was left alone.", false);
            Item now = port.info(at.handle);
            if (now == null) { check(); throw new Refused(p.name + " could not be found again.", false); }
            if (now.folder || now.storage != at.storage || now.size != p.size || !p.name.equals(now.name)) throw new Refused(p.name + " is not the photo that was shown.", false);
            if (now.locked) throw new Refused(p.name + " is protected in the camera.", false);
            if (!deletes) throw new Refused("This camera has no way to delete over USB.", true);
            if (!port.delete(at.handle)) { check(); throw new Refused("The camera did not allow it. You can format the card in the camera instead.", false); }
        } finally { turns.give(); }
    }
}
