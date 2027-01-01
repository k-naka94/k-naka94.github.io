package io.github.knaka94.darkslide;

import java.text.SimpleDateFormat;
import java.util.Arrays;
import java.util.Date;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/** One file on the camera or card. */
final class Photo {
    static final int JPG = 0, RAW = 1, HEIC = 2, OTHER = 3, VIDEO = 4;
    static final String[] KINDS = {"JPG", "RAW", "HEIC", "Other", "Video"};
    private static final Map<String, Integer> BY = new HashMap<>();
    static {
        for (String e : "cr2 cr3 crw nef nrw arw srf sr2 raf orf rw2 rwl dng pef srw x3f iiq 3fr fff erf mrw kdc dcr raw gpr".split(" ")) BY.put(e, RAW);
        for (String e : "jpg jpeg jpe".split(" ")) BY.put(e, JPG);
        for (String e : "heic heif hif".split(" ")) BY.put(e, HEIC);
        for (String e : "png tif tiff webp avif jxl".split(" ")) BY.put(e, OTHER);
        for (String e : "mp4 mov avi mts m2ts mkv mpg 3gp m4v crm r3d braw".split(" ")) BY.put(e, VIDEO);
    }

    int id = -1;
    final String folder, name, ext, stem;       // folder: as it is on the card, such as DCIM/102_FUJI
    final long size, modified;
    final int kind;
    final Object ref;                           // how its source finds it again
    volatile boolean read;                      // its first bytes were looked at
    boolean locked;                             // protected in the camera
    volatile Exif info = new Exif();
    Date taken;
    String day;

    Photo(String folder, String name, long size, long modified, Object ref) {
        this.folder = folder;
        this.name = name;
        this.size = size;
        this.modified = modified;
        this.ref = ref;
        int dot = name.lastIndexOf('.');
        ext = name.substring(dot + 1).toLowerCase(Locale.ROOT);
        stem = name.substring(0, dot);
        kind = BY.get(ext);
        date(new Date(Math.max(0, modified)));
    }

    void date(Date when) {
        taken = when;
        day = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(when);
    }

    String shot() { return folder + "/" + stem; }

    float aspect() {
        float w = info.width, h = info.height;
        if (w <= 0 || h <= 0) return kind == VIDEO ? 16 / 9f : 1.5f;
        return Math.max(.4f, Math.min(3.2f, info.turn >= 5 ? h / w : w / h));
    }

    /** Recognizes a photo that was imported before, whichever reader or cable it comes through. */
    String key() { return name + "|" + size + "|" + new SimpleDateFormat("yyyyMMddHHmmss", Locale.US).format(taken); }

    /**
     * Whether a camera put it there. Cameras name their folders 100CANON, 102_FUJI and so on, in DCIM, and some keep video in PRIVATE.
     * A phone keeps its own photos in DCIM/Camera on the same card, and those are never cleared.
     */
    boolean fromCamera() {
        String[] way = folder.split("/");
        if (way.length >= 2 && way[0].equalsIgnoreCase("DCIM")) return way[1].matches("[1-9][0-9]{2}[A-Za-z0-9_]{5}");
        return way.length >= 2 && way[0].equalsIgnoreCase("PRIVATE") && Arrays.asList("M4ROOT", "AVCHD", "SONY", "PANA_GRP").contains(way[1].toUpperCase(Locale.ROOT));
    }

    static boolean wanted(String name) {
        if (name == null || name.startsWith(".") || name.indexOf('/') >= 0 || name.indexOf('\0') >= 0) return false;
        int dot = name.lastIndexOf('.');
        return dot > 0 && BY.containsKey(name.substring(dot + 1).toLowerCase(Locale.ROOT));
    }
}
