package io.github.knaka94.darkslide;

import java.io.*;
import java.nio.file.*;
import java.util.*;

/** The rules that matter most, against a pretend camera. Run with test/logic.sh. */
public final class LogicTest {
    static final class Fake implements CameraSource.Port {
        static final class Node { String name; byte[] data; int parent; boolean folder, locked; }
        final TreeMap<Integer, Node> all = new TreeMap<>();
        boolean flat, refuse, cut, closed;
        int next = 100, biggest;
        int dir(int parent, String name) { Node n = new Node(); n.name = name; n.parent = parent; n.folder = true; all.put(++next, n); return next; }
        int file(int parent, String name, int size) { Node n = new Node(); n.name = name; n.parent = parent; n.data = new byte[size]; new Random(next).nextBytes(n.data); all.put(++next, n); return next; }
        public int[] storages() { return new int[] {65537}; }
        public int[] children(int s, int parent) {
            if (flat && parent != 0) return null;
            List<Integer> l = new ArrayList<>();
            for (Map.Entry<Integer, Node> e : all.entrySet()) if (parent == 0 || e.getValue().parent == parent) l.add(e.getKey());
            int[] r = new int[l.size()]; for (int i = 0; i < r.length; i++) r[i] = l.get(i); return r;
        }
        public CameraSource.Item info(int h) { Node n = all.get(h); if (n == null) return null; CameraSource.Item i = new CameraSource.Item(); i.name = n.name; i.storage = 65537; i.parent = n.parent; i.size = n.folder ? 0 : n.data.length; i.folder = n.folder; i.locked = n.locked; i.taken = 1790000000000L + h * 1000L; return i; }
        public byte[] part(int h, long o, int size) { biggest = Math.max(biggest, size); byte[] d = all.get(h).data; return o >= d.length ? null : Arrays.copyOfRange(d, (int) o, (int) Math.min(d.length, o + Math.min(size, 50000))); }
        public byte[] thumb(int h) { return null; }
        public boolean fetch(int h, File to) { try { byte[] d = all.get(h).data; Files.write(to.toPath(), cut ? Arrays.copyOf(d, d.length / 2) : d); return true; } catch (IOException e) { return false; } }
        boolean unable;
        public boolean canDelete() { return !unable; }
        public boolean delete(int h) { return !refuse && all.remove(h) != null; }
        public void close() { closed = true; }
    }

    static int count;
    static void ok(boolean b, String what) { count++; if (!b) throw new AssertionError(what); }
    interface Act { void go() throws Exception; }
    static String refused(Act a) throws Exception { try { a.go(); } catch (IOException e) { return String.valueOf(e.getMessage()); } throw new AssertionError("was not refused"); }

    static Photo photo(String folder, String name, String when) { Photo p = new Photo(folder, name, 1000, 0, null); p.date(java.sql.Timestamp.valueOf(when)); return p; }

    public static void main(String[] x) throws Exception {
        File tmp = Files.createTempDirectory("darkslide").toFile();
        Fake f = new Fake();
        int dcim = f.dir(-1, "DCIM"), fuji = f.dir(dcim, "102_FUJI"), phone = f.dir(dcim, "Camera"), misc = f.dir(-1, "MISC");
        int a = f.file(fuji, "DSCF0001.JPG", 300000), r = f.file(fuji, "DSCF0001.RAF", 900000), b = f.file(fuji, "DSCF0002.JPG", 200000);
        int own = f.file(phone, "PXL_1.jpg", 1000);
        f.file(misc, "hidden.jpg", 100); f.file(fuji, ".trash.jpg", 100); f.file(fuji, "notes.txt", 100); f.file(fuji, "../../evil.jpg", 100);
        CameraSource c = new CameraSource(f, "X100VI", tmp);
        List<Photo> l = c.list(n -> { });
        ok(l.size() == 4, "only photos in DCIM: " + l.size());
        Shelf s = new Shelf(l, new HashSet<>());
        Map<String, Photo> by = new HashMap<>(); for (Photo p : l) by.put(p.name, p);
        Photo A = by.get("DSCF0001.JPG"), R = by.get("DSCF0001.RAF"), B = by.get("DSCF0002.JPG"), P = by.get("PXL_1.jpg");
        ok(A.folder.equals("DCIM/102_FUJI"), A.folder);
        ok(Arrays.equals(c.load(A, 0, () -> true), f.all.get(a).data), "whole file");
        ok(Arrays.equals(c.part(R, 1000, 400000, 0), Arrays.copyOfRange(f.all.get(r).data, 1000, 401000)), "a part, in pieces");
        ok(f.biggest <= 128 * 1024, "no large requests");
        // partners
        s.pick(Arrays.asList(A), null);
        ok(s.partners().equals(Arrays.asList(R)), "RAW comes along");
        ok(s.toBring(true).size() == 2 && s.toBring(false).size() == 1, "only when asked");
        // what clearing covers
        ok(s.fromCamera().size() == 3 && !s.fromCamera().contains(P), "the phone's own photos are never cleared");
        ok(refused(() -> c.delete(P)).contains("not in a camera folder"), "and are refused once more");
        // the number now means another photo
        Fake.Node keep = f.all.get(b), other = new Fake.Node(); other.name = "DSCF0099.JPG"; other.parent = fuji; other.data = new byte[200000];
        f.all.put(b, other);
        ok(refused(() -> c.delete(B)).contains("not the photo"), "another name");
        other.name = B.name; other.data = new byte[200001];
        ok(refused(() -> c.delete(B)).contains("not the photo"), "another size");
        ok(f.all.get(b) == other, "and it is still there");
        f.all.put(b, keep); keep.locked = true;
        ok(refused(() -> c.delete(B)).contains("protected"), "protected ones stay");
        keep.locked = false; f.refuse = true;
        ok(refused(() -> c.delete(B)).contains("did not allow"), "a camera that refuses");
        f.refuse = false; c.delete(B);
        ok(!f.all.containsKey(b) && f.all.containsKey(a) && f.all.containsKey(r) && f.all.containsKey(own), "only that one is gone");
        ok(refused(() -> c.delete(B)).contains("could not be found"), "twice");
        // after clearing, the list is read again and every place in it changes: a photo must still be itself
        int b1 = f.file(fuji, "DSCF0003.JPG", 200000), b2 = f.file(fuji, "DSCF0004.JPG", 200000);
        List<Photo> l3 = c.list(n -> { }); new Shelf(l3, new HashSet<>());
        for (Photo p : l3) c.load(p, 0, () -> true);
        f.all.remove(b1); List<Photo> l4 = c.list(n -> { }); new Shelf(l4, new HashSet<>());
        for (Photo p : l4) for (Map.Entry<Integer, Fake.Node> n : f.all.entrySet()) if (n.getValue().name.equals(p.name)) ok(Arrays.equals(c.load(p, 0, () -> true), n.getValue().data), p.name + " is itself after a second look");
        f.all.remove(b2); new Shelf(l, new HashSet<>());
        // broken transfers
        try (InputStream in = c.open(R, () -> true)) { in.read(); }         // what was imported is not kept twice
        f.cut = true;
        ok(refused(() -> c.open(R, () -> true)).contains("incomplete"), "half a file is refused");
        f.cut = false;
        try (InputStream in = c.open(R, () -> true)) { ok(in.read() >= 0, "and comes over whole the next time"); }
        c.unplugged();
        ok(!c.there() && refused(() -> c.delete(A)).contains("disconnected"), "pulled out");
        c.close(); ok(f.closed, "let go of");
        // a camera without deleting
        Fake u = new Fake(); u.unable = true; int ud = u.dir(-1, "DCIM"), uf = u.dir(ud, "102_FUJI"), uh = u.file(uf, "A.JPG", 500);
        CameraSource us = new CameraSource(u, "Old", tmp); Photo up = us.list(n -> { }).get(0);
        ok(!us.canDelete() && refused(() -> us.delete(up)).contains("no way to delete") && u.all.containsKey(uh), "a camera that has no delete is not asked to");
        // a camera that only gives a flat list
        Fake g = new Fake(); g.flat = true; int d2 = g.dir(0, "DCIM"), g2 = g.dir(d2, "100CANON"); g.file(g2, "IMG_1.JPG", 500);
        List<Photo> l2 = new CameraSource(g, "Canon", tmp).list(n -> { });
        ok(l2.size() == 1 && l2.get(0).folder.equals("DCIM/100CANON"), "flat list");
        // camera folders
        for (String y : new String[] {"DCIM/100CANON", "DCIM/102_FUJI", "DCIM/100MSDCF/x", "PRIVATE/M4ROOT/CLIP"}) ok(photo(y, "a.jpg", "2026-01-01 00:00:00").fromCamera(), y);
        for (String n : new String[] {"DCIM", "DCIM/Camera", "DCIM/Screenshots", "", "Pictures/102_FUJI", "PRIVATE", "PRIVATE/x", "Backup/DCIM/102_FUJI"}) ok(!photo(n, "a.jpg", "2026-01-01 00:00:00").fromCamera(), n);
        // order and rows
        List<Photo> many = new ArrayList<>();
        for (int i = 0; i < 300; i++) { Photo p = photo("DCIM/102_FUJI", "D" + i + ".JPG", String.format("2026-12-%02d %02d:00:00", 1 + i % 9, i % 24)); p.info.width = i % 3 == 0 ? 2000 : 3000; p.info.height = i % 3 == 0 ? 3000 : 2000; many.add(p); }
        Shelf q = new Shelf(many, new HashSet<>());
        for (int w : new int[] {320, 1080, 2400}) {
            int seen = 0; String last = "9";
            for (Shelf.Row o : q.layout(w, 300, 8)) {
                if (o.photos.length == 0) { ok(o.day.compareTo(last) < 0, "newest day first"); last = o.day; }
                for (int i = 0; i < o.photos.length; i++) { seen++; ok(o.x[i] >= 0 && o.x[i] + o.w[i] <= w + 1, "inside the screen"); }
            }
            ok(seen == 300, "nothing lost");
        }
        // history
        File h = new File(tmp, "h.txt"); History one = new History(h);
        one.add(A, new History.Copy("content://media/1", 5, "ff")); Files.write(h.toPath(), "half a li".getBytes(), StandardOpenOption.APPEND);
        ok(new History(h).get(A).size == 5 && new History(h).get(R) == null, "history survives a torn line");
        System.out.println(count + " checks passed");
        System.exit(0);
    }
}
