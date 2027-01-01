package io.github.knaka94.darkslide;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

/** The photos on screen: what is shown, what is picked, and how the rows are laid out. A pick is a fact about a photo, not about the view. */
final class Shelf {
    static final class Row {
        String day;                     // a heading when there are no photos in it
        Photo[] photos = new Photo[0];
        int[] x, w;
        int tall;
    }

    final List<Photo> photos;
    final Set<Integer> picked = new HashSet<>();
    final Set<Integer> old = new HashSet<>();       // imported before
    private final Map<String, Photo> raws = new HashMap<>();
    int type = -1;                      // -1: every type
    int only;                           // 1: not imported yet, 2: picked
    boolean oldest;
    List<Photo> order = new ArrayList<>();
    Map<Integer, Integer> place = new HashMap<>();
    LinkedHashMap<String, List<Photo>> days = new LinkedHashMap<>();

    Shelf(List<Photo> all, Collection<String> history) {
        photos = all;
        for (int i = 0; i < all.size(); i++) {
            Photo p = all.get(i);
            p.id = i;
            if (history.contains(p.key())) old.add(i);
            if (p.kind == Photo.RAW) raws.put(p.shot(), p);
        }
        for (int k = 0; k < Photo.KINDS.length && type < 0; k++) if (count(k) > 0) type = k;
        refresh();
    }

    int count(int kind) { int n = 0; for (Photo p : photos) if (p.kind == kind) n++; return n; }

    private boolean fits(Photo p) {
        if (only == 2) return picked.contains(p.id);
        return (type < 0 || p.kind == type) && (only != 1 || !old.contains(p.id));
    }

    void refresh() {
        TreeMap<String, List<Photo>> by = new TreeMap<>(oldest ? Comparator.<String>naturalOrder() : Comparator.<String>reverseOrder());
        for (Photo p : photos) if (fits(p)) by.computeIfAbsent(p.day, k -> new ArrayList<>()).add(p);
        order = new ArrayList<>();
        place = new HashMap<>();
        days = new LinkedHashMap<>(by);
        for (List<Photo> day : by.values()) {
            Collections.sort(day, (a, b) -> { int c = a.taken.compareTo(b.taken); return c != 0 ? c : a.name.compareTo(b.name); });
            for (Photo p : day) { place.put(p.id, order.size()); order.add(p); }
        }
    }

    void pick(Collection<Photo> some, Boolean on) {
        boolean add = on != null ? on : !all(some);
        for (Photo p : some) if (add) picked.add(p.id); else picked.remove(p.id);
    }

    boolean all(Collection<Photo> some) { for (Photo p : some) if (!picked.contains(p.id)) return false; return !some.isEmpty(); }

    /** RAW files that belong to picked photos and are not picked themselves. */
    List<Photo> partners() {
        List<Photo> out = new ArrayList<>();
        for (int i : picked) {
            Photo raw = raws.get(photos.get(i).shot());
            if (raw != null && !picked.contains(raw.id)) out.add(raw);
        }
        return out;
    }

    List<Photo> toBring(boolean raw) {
        Set<Photo> out = new HashSet<>();
        for (int i : picked) out.add(photos.get(i));
        if (raw) out.addAll(partners());
        List<Photo> l = new ArrayList<>(out);
        Collections.sort(l, (a, b) -> { int c = a.taken.compareTo(b.taken); return c != 0 ? c : a.name.compareTo(b.name); });
        return l;
    }

    /** What clearing would delete: only files in a camera's own folders. */
    List<Photo> fromCamera() { List<Photo> out = new ArrayList<>(); for (Photo p : photos) if (p.fromCamera()) out.add(p); return out; }

    /** Rows of whole photos that share a height and fill the width. */
    List<Row> layout(int width, int tall, int gap) {
        List<Row> rows = new ArrayList<>();
        for (Map.Entry<String, List<Photo>> d : days.entrySet()) {
            Row head = new Row();
            head.day = d.getKey();
            rows.add(head);
            List<Photo> line = new ArrayList<>(), ids = d.getValue();
            float shape = 0, last = tall;
            for (int n = 0; n < ids.size(); n++) {
                line.add(ids.get(n));
                shape += ids.get(n).aspect();
                float free = width - gap * (line.size() - 1);
                boolean full = shape * tall >= free;
                if (!full && n < ids.size() - 1) continue;
                float h = full ? free / shape : Math.min(Math.min(tall, last), free / shape);
                last = h;
                Row r = new Row();
                r.day = d.getKey();
                r.photos = line.toArray(new Photo[0]);
                r.x = new int[line.size()];
                r.w = new int[line.size()];
                r.tall = Math.round(h);
                float x = 0;
                for (int i = 0; i < r.x.length; i++) {
                    float w = r.photos[i].aspect() * h;
                    r.x[i] = Math.round(x);
                    r.w[i] = Math.round(x + w) - r.x[i];
                    x += w + gap;
                }
                rows.add(r);
                line.clear();
                shape = 0;
            }
        }
        return rows;
    }
}
