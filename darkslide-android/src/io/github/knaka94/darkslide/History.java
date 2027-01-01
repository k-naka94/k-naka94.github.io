package io.github.knaka94.darkslide;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/** What was imported, and where each copy is. One line a photo: where, size, fingerprint, photo. */
final class History {
    static final class Copy {
        final String uri;
        final long size;
        final String look;
        Copy(String uri, long size, String look) { this.uri = uri; this.size = size; this.look = look; }
    }

    private final File file;
    private final Map<String, Copy> known = new HashMap<>();

    History(File file) {
        this.file = file;
        if (file.exists()) try (BufferedReader r = new BufferedReader(new InputStreamReader(new FileInputStream(file), StandardCharsets.UTF_8))) {
            for (String line; (line = r.readLine()) != null; ) {
                String[] s = line.split("\t", 4);
                if (s.length == 4) try { known.put(s[3], new Copy(s[0], Long.parseLong(s[1]), s[2])); } catch (NumberFormatException ignored) { }
            }
        } catch (IOException ignored) { }
    }

    synchronized Map<String, Copy> all() { return new HashMap<>(known); }
    synchronized Copy get(Photo p) { return known.get(p.key()); }

    synchronized void add(Photo p, Copy c) throws IOException {
        String key = p.key().replace('\n', ' ').replace('\t', ' ');
        try (FileOutputStream out = new FileOutputStream(file, true)) {
            out.write((c.uri + "\t" + c.size + "\t" + c.look + "\t" + key + "\n").getBytes(StandardCharsets.UTF_8));
            out.getFD().sync();
        }
        known.put(key, c);
    }
}
