package io.github.knaka94.darkslide;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.text.ParsePosition;
import java.text.SimpleDateFormat;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Date;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Reads what a photo says about itself from its first bytes. The same reading the desktop app does, in exif.py.
 * Everything here comes from a card that could be broken or tampered with, so every offset is checked and nothing is thrown to the caller.
 */
final class Exif {
    static final int HEAD = 128 * 1024;

    Date taken;
    int turn = 1;
    int width, height;
    byte[] thumb;
    long[] big;                                     // {offset, size} of a screen-sized preview further on in the file
    final List<long[]> previews = new ArrayList<>();  // the JPEGs inside a RAW file, smallest first
    long[] more;                                    // where a HEIF file keeps its EXIF, when it lies further on
    String make = "", model = "";
    double shutter, aperture, focal;
    int iso;
    int film = -1, mono = -1;

    private static final int[] SIZES = {0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8, 4};

    private byte[] d;
    private int end;

    static Exif parse(byte[] data) {
        Exif e = new Exif();
        e.d = data;
        e.end = data.length;
        try {
            if (data.length > 12) e.read();
        } catch (RuntimeException broken) {
            // whatever was found before the broken part still counts
        }
        e.d = null;
        return e;
    }

    private void read() {
        if (u8(0) == 0xFF && u8(1) == 0xD8) jpeg(0);
        else if (is(0, "II") || is(0, "MM")) {
            tiff(0);
            rawPreviews();
        } else if (is(0, "FUJIFILMCCD-RAW")) {
            long at = u32(84, false), size = u32(88, false);
            if (at > 0 && size > 0) previews.add(new long[] {at, size});
            if (at > 0 && at < end) jpeg((int) at);
        } else if (is(4, "ftyp")) {
            int one = find("CMT1"), two = find("CMT2"), screen = find("PRVW");
            if (one > 0 && screen > 0) previews.add(new long[] {screen + 20, u32(screen + 16, false)});
            if (one > 0) {                          // Canon CR3
                tiff(one + 4);
                if (two > 0) {
                    boolean little = is(two + 4, "II");
                    details(ifd(two + 4, u32(two + 8, little), little).tags);
                }
            } else heif();
        }
    }

    // ---- bytes ----
    private int u8(long p) { if (p < 0 || p >= end) throw new IndexOutOfBoundsException(); return d[(int) p] & 255; }
    private int u16(long p, boolean little) { return little ? u8(p) | u8(p + 1) << 8 : u8(p) << 8 | u8(p + 1); }
    private long u32(long p, boolean little) {
        long a = u16(p, little), b = u16(p + 2, little);
        return little ? a | b << 16 : a << 16 | b;
    }
    private boolean is(long p, String s) {
        if (p < 0 || p + s.length() > end) return false;
        for (int i = 0; i < s.length(); i++) if (d[(int) p + i] != (byte) s.charAt(i)) return false;
        return true;
    }
    private int find(String s) {
        for (int i = 0; i + s.length() <= end; i++) if (is(i, s)) return i;
        return -1;
    }

    // ---- EXIF directories ----
    private static final class Ifd {
        final Map<Integer, Object> tags = new HashMap<>();
        final Map<Integer, long[]> places = new HashMap<>();
        long next;
        long num(int tag) {
            Object v = tags.get(tag);
            return v instanceof long[] && ((long[]) v).length > 0 ? ((long[]) v)[0] : v instanceof Double ? Math.round((Double) v) : 0;
        }
        double real(int tag) { Object v = tags.get(tag); return v instanceof Double ? (Double) v : v instanceof long[] ? num(tag) : 0; }
        String text(int tag) { Object v = tags.get(tag); return v instanceof String ? (String) v : ""; }
    }

    private Ifd ifd(long base, long at, boolean little) {
        Ifd out = new Ifd();
        long start = base + at;
        if (at <= 0 || start + 2 > end) return out;
        int count = u16(start, little);
        for (int i = 0; i < Math.min(count, 400); i++) {
            long p = start + 2 + i * 12L;
            if (p + 12 > end) return out;
            int tag = u16(p, little), kind = u16(p + 2, little);
            long n = u32(p + 4, little), size = (kind < SIZES.length ? SIZES[kind] : 0) * n;
            if (size > 4) out.places.put(tag, new long[] {base + u32(p + 8, little), size});
            if (size <= 0 || size > 65536) continue;
            long q = size <= 4 ? p + 8 : base + u32(p + 8, little);
            if (q + size > end) continue;
            if (kind == 2) {
                int z = 0;
                while (z < size && d[(int) q + z] != 0) z++;
                out.tags.put(tag, new String(d, (int) q, z, StandardCharsets.UTF_8));
            } else if (kind == 3 || kind == 4 || kind == 13) {
                long[] v = new long[(int) n];
                for (int k = 0; k < v.length; k++) v[k] = kind == 3 ? u16(q + k * 2L, little) : u32(q + k * 4L, little);
                out.tags.put(tag, v);
            } else if (kind == 5 || kind == 10) {
                long a = u32(q, little), b = u32(q + 4, little);
                if (kind == 10) { a = (int) a; b = (int) b; }
                if (b != 0) out.tags.put(tag, (double) a / b);
            }
        }
        long p = start + 2 + count * 12L;
        if (p + 4 <= end) out.next = u32(p, little);
        return out;
    }

    static Date when(String s) {
        s = s.trim().replace('-', ':');
        if (s.length() < 19) return null;
        SimpleDateFormat f = new SimpleDateFormat("yyyy:MM:dd HH:mm:ss", Locale.US);
        f.setLenient(false);
        Date t = f.parse(s.substring(0, 19), new ParsePosition(0));
        return t != null && t.getTime() > 31536000000L ? t : null;
    }

    private void details(Map<Integer, Object> tags) {
        Ifd i = new Ifd();
        i.tags.putAll(tags);
        Date t = when(i.text(0x9003));
        if (t == null) t = when(i.text(0x9004));
        if (t != null) taken = t;
        if (i.num(0xA002) > 0) width = (int) i.num(0xA002);
        if (i.num(0xA003) > 0) height = (int) i.num(0xA003);
        if (i.real(0x829A) > 0) shutter = i.real(0x829A);
        if (i.real(0x829D) > 0) aperture = i.real(0x829D);
        if (i.num(0x8827) > 0) iso = (int) i.num(0x8827);
        if (i.real(0x920A) > 0) focal = i.real(0x920A);
    }

    private void tiff(int base) {
        boolean little = is(base, "II");
        if (!little && !is(base, "MM")) return;
        Ifd first = ifd(base, u32(base + 4, little), little);
        if (!first.text(0x010F).isEmpty()) make = first.text(0x010F).trim();
        if (!first.text(0x0110).isEmpty()) model = first.text(0x0110).trim();
        long t = first.num(0x0112);
        turn = t >= 1 && t <= 8 ? (int) t : 1;
        if (taken == null) taken = when(first.text(0x0132));
        long sub = first.num(0x8769);
        if (sub > 0) {
            Ifd inner = ifd(base, sub, little);
            details(inner.tags);
            long[] note = inner.places.get(0x927C);
            if (note != null && is(note[0], "FUJIFILM")) {      // the film simulation, in Fujifilm's own part
                try {
                    Ifd fuji = ifd(note[0], u32(note[0] + 8, true), true);
                    if (fuji.tags.containsKey(0x1401)) film = (int) fuji.num(0x1401);
                    if (fuji.tags.containsKey(0x1003)) mono = (int) fuji.num(0x1003);
                } catch (RuntimeException ignored) { }
            }
        }
        if (width == 0) {
            long w = first.num(0x0100), h = first.num(0x0101);
            if (w == 0 && first.tags.containsKey(7) && first.tags.containsKey(5)) {     // Lumix
                w = first.num(7) - first.num(5);
                h = first.num(6) - first.num(4);
            }
            if (w > 1000 && h > 0 && w < 100000 && h < 100000) { width = (int) w; height = (int) h; }
        }
        if (first.next > 0) {
            Ifd small = ifd(base, first.next, little);
            long at = base + small.num(0x0201), size = small.num(0x0202);
            if (small.num(0x0201) > 0 && size > 2 && size < 65536 && at + size <= end && u8(at) == 0xFF && u8(at + 1) == 0xD8) {
                thumb = new byte[(int) size];
                System.arraycopy(d, (int) at, thumb, 0, (int) size);
            }
        }
    }

    private void rawPreviews() {
        boolean little = is(0, "II");
        Map<Long, Long> found = new HashMap<>();
        Set<Long> seen = new HashSet<>();
        ArrayDeque<Long> todo = new ArrayDeque<>();
        todo.add(u32(4, little));
        while (!todo.isEmpty() && seen.size() < 12) {
            long at = todo.poll();
            if (!seen.add(at)) continue;
            Ifd i = ifd(0, at, little);
            if (i.next > 0) todo.add(i.next);
            Object inside = i.tags.get(0x014A);
            if (inside instanceof long[]) for (long x : (long[]) inside) if (todo.size() < 20) todo.add(x);
            add(found, i.num(0x0201), i.num(0x0202));
            long how = i.num(0x0103), kind = i.num(0x0106);
            if ((how == 6 || how == 7) && kind != 32803 && kind != 34892) add(found, i.num(0x0111), i.num(0x0117));   // a JPEG, not the sensor's data
            long[] lumix = i.places.get(0x002E);
            if (lumix != null) add(found, lumix[0], lumix[1]);
            long sub = i.num(0x8769);
            if (sub > 0) {
                long[] note = ifd(0, sub, little).places.get(0x927C);
                if (note != null) olympus(found, note[0]);
            }
        }
        for (Map.Entry<Long, Long> e : found.entrySet()) previews.add(new long[] {e.getKey(), e.getValue()});
        Collections.sort(previews, (a, b) -> Long.compare(a[1], b[1]));
    }

    private static void add(Map<Long, Long> found, long at, long size) { if (at > 0 && size > 20000) found.put(at, size); }

    private void olympus(Map<Long, Long> found, long note) {
        int skip = is(note, "OLYMPUS\0") ? 12 : is(note, "OM SYSTEM\0") ? 16 : 0;
        if (skip == 0) return;
        boolean little = is(note + skip - 4, "II");
        Ifd top = ifd(note, skip, little);
        long at = top.num(0x2020);
        if (at == 0 && top.places.containsKey(0x2020)) at = top.places.get(0x2020)[0] - note;
        Ifd settings = ifd(note, at, little);
        if (settings.num(0x0101) > 0) add(found, note + settings.num(0x0101), settings.num(0x0102));
    }

    /** Many cameras tuck a screen-sized preview behind the photo. The MPF index says where. */
    private void mpf(int base, int stop) {
        boolean little = is(base, "II");
        if (!little && !is(base, "MM")) return;
        long at = base + u32(base + 4, little);
        if (at + 2 > stop) return;
        int count = Math.min(u16(at, little), 20);
        for (int i = 0; i < count; i++) {
            long p = at + 2 + i * 12L;
            if (p + 12 > stop) return;
            if (u16(p, little) != 0xB002) continue;
            long n = u32(p + 4, little), where = u32(p + 8, little);
            for (int k = 0; k < Math.min(n / 16, 10); k++) {
                long q = base + where + k * 16L;
                if (q + 16 > stop) break;
                long kind = u32(q, little) & 0xFFFFFF, size = u32(q + 4, little), off = u32(q + 8, little);
                if (off > 0 && (kind == 0x010001 || kind == 0x010002) && size > 40000 && size < 8000000 && (big == null || size < big[1])) big = new long[] {base + off, size};
            }
        }
    }

    private void jpeg(int base) {
        long p = base + 2;
        while (p + 4 <= end && u8(p) == 0xFF) {
            int mark = u8(p + 1);
            if (mark == 0xFF) { p++; continue; }
            if (mark == 0xD9 || mark == 0xDA) break;
            int size = u16(p + 2, false);
            long body = p + 4, stop = p + 2 + size;
            if (mark == 0xE1 && is(body, "Exif\0\0")) {
                int all = end;
                end = (int) Math.min(end, stop);
                try { tiff((int) body + 6); } catch (RuntimeException ignored) { } finally { end = all; }
            } else if (mark == 0xE2 && is(body, "MPF\0") && base == 0) mpf((int) body + 4, (int) Math.min(stop, end));
            else if (mark >= 0xC0 && mark <= 0xCF && mark != 0xC4 && mark != 0xC8 && mark != 0xCC && body + 5 <= end) {
                height = u16(body + 1, false);
                width = u16(body + 3, false);
            }
            if (size < 2) break;
            p = stop;
        }
    }

    // ---- HEIF ----
    private interface Box { void at(String kind, long start, long stop); }

    private void boxes(long at, long stop, Box each) {
        for (int i = 0; at + 8 <= stop && i < 5000; i++) {
            long size = u32(at, false), body = at + 8;
            if (size == 1) { size = u32(at + 8, false) << 32 | u32(at + 12, false); body = at + 16; }
            else if (size == 0) size = stop - at;
            if (size < 8) return;
            each.at(new String(d, (int) at + 4, 4, StandardCharsets.ISO_8859_1), body, Math.min(at + size, stop));
            at += size;
        }
    }

    private long number(long at, int n) { long v = 0; for (int i = 0; i < n; i++) v = v << 8 | u8(at + i); return v; }

    private void heif() {
        long[] meta = new long[2], iloc = new long[1], item = {-1};
        boolean[] aside = new boolean[1];
        boxes(0, end, (k, a, b) -> { if (k.equals("meta") && meta[1] == 0) { meta[0] = a + 4; meta[1] = b; } });
        boxes(meta[0], meta[1], (k, a, b) -> {
            if (k.equals("iloc")) iloc[0] = a;
            else if (k.equals("iinf")) boxes(a + (u8(a) == 0 ? 6 : 8), b, (k2, c, e) -> {
                int v = u8(c);
                if (k2.equals("infe") && (v == 2 || v == 3) && is(c + (v == 3 ? 10 : 8), "Exif")) item[0] = v == 3 ? u32(c + 4, false) : u16(c + 4, false);
            });
            else if (k.equals("iprp")) boxes(a, b, (k2, c, e) -> {
                if (k2.equals("ipco")) boxes(c, e, (k3, f, g) -> {
                    if (k3.equals("ispe")) {
                        long w = u32(f + 4, false), h = u32(f + 8, false);
                        if (w * h > (long) width * height && w < 100000 && h < 100000) { width = (int) w; height = (int) h; }
                    } else if (k3.equals("irot")) aside[0] = (u8(f) & 1) == 1;
                });
            });
        });
        if (aside[0]) { int w = width; width = height; height = w; }
        if (item[0] < 0 || iloc[0] == 0) return;
        long p = iloc[0];
        int version = u8(p), sizes = u8(p + 4), rest = u8(p + 5);
        int offset = sizes >> 4, length = sizes & 15, base = rest >> 4, index = version > 0 ? rest & 15 : 0, wide = version == 2 ? 4 : 2;
        p += 6;
        long count = number(p, wide);
        p += wide;
        for (int i = 0; i < Math.min(count, 5000); i++) {
            long id = number(p, wide);
            p += wide;
            long method = 0;
            if (version > 0) { method = number(p, 2) & 15; p += 2; }
            long first = number(p + 2, base);
            p += 2 + base;
            long pieces = number(p, 2);
            p += 2;
            if (id == item[0]) {
                long at = first + number(p + index, offset), size = number(p + index + offset, length);
                if (method == 0 && size > 16 && size < 2000000) more = new long[] {at, size};
                return;
            }
            p += pieces * (index + offset + length);
        }
    }

    /** Second step for HEIF, with the bytes that more points at. */
    void heifExif(byte[] block) {
        int w = width, h = height;
        d = block;
        end = block.length;
        try {
            long at = 4 + u32(0, false);
            if (!is(at, "II") && !is(at, "MM")) at = Math.max(find("II*\0"), find("MM\0*"));
            tiff((int) at);
        } catch (RuntimeException ignored) { }
        d = null;
        turn = 1;                                   // Android turns HEIF pictures itself
        thumb = null;
        if (w > 0 && h > 0) { width = w; height = h; }
    }

    // ---- words ----
    private static final Map<Integer, String> FILMS = new HashMap<>(), MONO = new HashMap<>();
    static {
        FILMS.put(0, "Provia");
        FILMS.put(256, "Portrait");
        FILMS.put(272, "Portrait");
        FILMS.put(288, "Astia");
        FILMS.put(304, "Portrait");
        FILMS.put(512, "Velvia");
        FILMS.put(768, "Portrait");
        FILMS.put(1024, "Velvia");
        FILMS.put(1280, "Pro Neg. Std");
        FILMS.put(1281, "Pro Neg. Hi");
        FILMS.put(1536, "Classic Chrome");
        FILMS.put(1792, "Eterna");
        FILMS.put(2048, "Classic Neg.");
        FILMS.put(2304, "Bleach Bypass");
        FILMS.put(2560, "Nostalgic Neg.");
        FILMS.put(2816, "Reala Ace");
        FILMS.put(3072, "Forte Chrome");
        MONO.put(768, "Mono");
        MONO.put(769, "Mono + R");
        MONO.put(770, "Mono + Ye");
        MONO.put(771, "Mono + G");
        MONO.put(784, "Sepia");
        MONO.put(1280, "Acros");
        MONO.put(1281, "Acros + R");
        MONO.put(1282, "Acros + Ye");
        MONO.put(1283, "Acros + G");
    }

    String facts() {
        StringBuilder s = new StringBuilder();
        if (shutter > 0) s.append(shutter >= .4 ? trim(shutter) + " s" : "1/" + Math.round(1 / shutter));
        if (aperture > 0) s.append("   f/").append(trim(aperture));
        if (iso > 0) s.append("   ISO ").append(iso);
        if (focal > 0) s.append("   ").append(Math.round(focal)).append(" mm");
        String f = MONO.containsKey(mono) ? MONO.get(mono) : FILMS.get(film);
        if (f != null) s.append("   ").append(f);
        return s.toString().trim();
    }

    private static String trim(double v) { String s = String.format(Locale.US, "%.1f", v); return s.endsWith(".0") ? s.substring(0, s.length() - 2) : s; }
}
