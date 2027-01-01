package io.github.knaka94.darkslide;
import java.nio.file.*;
/** Prints what Exif reads, one file a line, to compare with the desktop's exif.py. */
public final class ExifDump {
    static long hash(byte[] b) { long h = 0; for (byte x : b) h = (h * 31 + (x & 255)) & 0xffffffffL; return h; }
    public static void main(String[] a) throws Exception {
        for (String line : Files.readAllLines(Paths.get(a[0]))) {
            byte[] all = Files.readAllBytes(Paths.get(line));
            Exif e = Exif.parse(java.util.Arrays.copyOf(all, Math.min(all.length, Exif.HEAD)));
            StringBuilder s = new StringBuilder(Paths.get(line).getFileName() + "|");
            s.append(e.taken == null ? "-" : new java.text.SimpleDateFormat("yyyyMMddHHmmss").format(e.taken)).append('|').append(e.turn).append('|').append(e.width).append('x').append(e.height).append('|').append(e.thumb == null ? 0 : e.thumb.length).append('|').append(e.iso).append('|').append(Math.round(e.focal * 100)).append('|').append(Math.round(e.aperture * 100)).append('|').append(e.film).append('|').append(e.big == null ? "-" : e.big[0] + "+" + e.big[1]).append('|');
            for (long[] p : e.previews) s.append(p[0]).append('+').append(p[1]).append(' ');
            System.out.println(s);
        }
    }
}
