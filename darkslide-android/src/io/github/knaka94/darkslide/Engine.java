package io.github.knaka94.darkslide;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.hardware.usb.UsbDevice;
import android.hardware.usb.UsbManager;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.StatFs;
import java.io.File;
import java.io.IOException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

/** Everything the app knows and does, apart from drawing it. Lives as long as the app, so turning the phone or leaving it changes nothing. */
final class Engine {
    static final int IDLE = 0, OPENING = 1, READING = 2, READY = 3, TROUBLE = 4;
    interface Watcher { void changed(); void progress(); }
    static final class Report {
        final String title, text;
        final boolean afterImport;
        Report(String title, String text, boolean afterImport) { this.title = title; this.text = text; this.afterImport = afterImport; }
    }
    /** What clearing would do, counted before asking. */
    static final class ClearFacts {
        int total, safe, fresh, moved, others, session;
        List<Photo> all;
    }

    final Context context;
    final History history;
    final SharedPreferences settings;
    private final UsbManager usb;
    private final Handler home = new Handler(Looper.getMainLooper());
    private final Importer importer;
    private final String ASK;
    Watcher watcher;

    int state = IDLE, found;
    String trouble = "";
    Source source;
    Shelf shelf;
    Pictures pictures;
    boolean copying, clearing;
    int busyCount, doneCount;
    float part;
    Report report;
    volatile boolean halt;
    private UsbDevice device;
    private int session;

    Engine(Context context) {
        this.context = context;
        usb = context.getSystemService(UsbManager.class);
        history = new History(new File(context.getFilesDir(), "imported.txt"));
        settings = context.getSharedPreferences("settings", Context.MODE_PRIVATE);
        importer = new Importer(context);
        ASK = context.getPackageName() + ".USB";
        CameraSource.tidy(context.getCacheDir());
        BroadcastReceiver hear = new BroadcastReceiver() {
            @Override public void onReceive(Context c, Intent i) { heard(i); }
        };
        IntentFilter plug = new IntentFilter(ASK);
        plug.addAction(UsbManager.ACTION_USB_DEVICE_ATTACHED);
        plug.addAction(UsbManager.ACTION_USB_DEVICE_DETACHED);
        IntentFilter cards = new IntentFilter();
        for (String a : new String[] {Intent.ACTION_MEDIA_MOUNTED, Intent.ACTION_MEDIA_EJECT, Intent.ACTION_MEDIA_UNMOUNTED, Intent.ACTION_MEDIA_REMOVED, Intent.ACTION_MEDIA_BAD_REMOVAL}) cards.addAction(a);
        cards.addDataScheme("file");
        if (Build.VERSION.SDK_INT >= 33) {
            context.registerReceiver(hear, plug, Context.RECEIVER_NOT_EXPORTED);
            context.registerReceiver(hear, cards, Context.RECEIVER_NOT_EXPORTED);
        } else {
            context.registerReceiver(hear, plug);
            context.registerReceiver(hear, cards);
        }
    }

    private void heard(Intent i) {
        String a = i.getAction();
        UsbDevice d = i.getParcelableExtra(UsbManager.EXTRA_DEVICE);
        if (ASK.equals(a)) {
            UsbDevice c = camera();             // ask Android itself, not the message
            if (c != null && usb.hasPermission(c)) open(c);
            else if (state == IDLE && c != null) fail("Darkslide needs your permission to read the camera. Connect it again, and tap OK when Android asks.");
        } else if (UsbManager.ACTION_USB_DEVICE_DETACHED.equals(a)) {
            if (d != null && device != null && d.getDeviceName().equals(device.getDeviceName())) {
                if (source instanceof CameraSource) ((CameraSource) source).unplugged();
                left();
            }
        } else if (source != null && !source.isCamera() && !source.there()) left();
        tell();
    }

    /** The camera or card went away. An import or clearing that is running notices by itself and finishes its report. */
    private void left() {
        if (!copying && !clearing) shut();
    }

    UsbDevice camera() {
        if (usb == null) return null;
        try { for (UsbDevice d : usb.getDeviceList().values()) if (MtpPort.isCamera(d)) return d; } catch (RuntimeException none) { }
        return null;
    }

    static String name(UsbDevice d) {
        String maker = d.getManufacturerName(), model = d.getProductName();
        maker = maker == null ? "" : maker.replace('_', ' ').replaceAll("(?i),?\\s*(inc\\.?|corporation|corp\\.?|co\\.?,?\\s*ltd\\.?|ltd\\.?)(?=\\s|$)", "").trim();
        model = model == null ? "" : model.replace('_', ' ').trim();
        if (maker.length() > 4 && maker.equals(maker.toUpperCase(Locale.ROOT))) maker = maker.charAt(0) + maker.substring(1).toLowerCase(Locale.ROOT);
        String all = model.toLowerCase(Locale.ROOT).startsWith(maker.toLowerCase(Locale.ROOT)) ? model : (maker + " " + model).trim();
        return all.isEmpty() ? "Camera" : all;
    }

    /** Opens the camera that is connected, asking Android for permission first if it has to. */
    void openCamera() {
        UsbDevice d = camera();
        if (d == null || busy() || source instanceof CameraSource && source.there()) return;
        if (usb.hasPermission(d)) { open(d); return; }
        Intent i = new Intent(ASK).setPackage(context.getPackageName());
        usb.requestPermission(d, PendingIntent.getBroadcast(context, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0)));
    }

    private void open(UsbDevice d) {
        if (busy() || source instanceof CameraSource && source.there() && device != null && device.getDeviceName().equals(d.getDeviceName())) return;
        open(() -> {
            IOException last = null;
            for (int wait : new int[] {0, 1000, 2000}) {        // cameras need a moment after they are switched on
                pause(wait);
                try { return new CameraSource(new MtpPort(usb, d), name(d), context.getCacheDir()); } catch (IOException e) { last = e; }
            }
            throw last;
        });
        device = d;
    }

    private static void pause(int ms) { try { Thread.sleep(ms); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } }

    void openTree(Uri tree) { if (!busy()) open(() -> new CardSource(context, tree)); }

    interface Opener { Source open() throws IOException; }

    void open(Opener opener) {
        shut();
        int mine = ++session;
        state = OPENING;
        found = 0;
        tell();
        run(() -> {
            Source s = null;
            try {
                s = opener.open();
                Source src = s;
                home.post(() -> { if (mine == session) { source = src; tell(); } });
                List<Photo> photos = src.list(n -> { if (n % 20 == 0) home.post(() -> { if (mine == session && state == OPENING) { found = n; step(); } }); });
                home.post(() -> { if (mine == session) { state = READING; found = photos.size(); doneCount = 0; tell(); } });
                dates(src, photos, mine);
                if (!src.there()) throw new IOException(src.isCamera() ? "The camera was disconnected." : "The card was taken out.");
                Map<String, History.Copy> known = history.all();
                Shelf made = new Shelf(photos, known.keySet());
                home.post(() -> {
                    if (mine != session) { src.close(); return; }
                    ready(made);
                });
            } catch (IOException | RuntimeException e) {
                Source src = s;
                if (src != null) src.close();
                home.post(() -> { if (mine == session) { source = null; device = null; fail(words(e)); } });
            }
        });
    }

    private static String words(Throwable e) { return e instanceof IOException && e.getMessage() != null ? e.getMessage() : "Something went wrong while reading. Connect it again and try once more."; }

    private void dates(Source src, List<Photo> photos, int mine) throws IOException {
        Map<String, Photo> jpgs = new HashMap<>();
        for (Photo p : photos) if (p.kind == Photo.JPG) jpgs.put(p.shot(), p);
        List<Photo> read = new ArrayList<>(), later = new ArrayList<>();
        for (int i = 0; i < photos.size(); i++) photos.get(i).id = i;
        for (Photo p : photos) if (p.kind != Photo.VIDEO) (p.kind == Photo.RAW && jpgs.containsKey(p.shot()) ? later : read).add(p);
        AtomicInteger n = new AtomicInteger();
        ExecutorService pool = Executors.newFixedThreadPool(src.workers());
        for (Photo p : read) pool.execute(() -> {
            if (mine != session || !src.there()) return;
            try {
                int w = p.info.width, h = p.info.height;
                Pictures.know(src, p, Source.DATES);
                if (p.info.width == 0) { p.info.width = w; p.info.height = h; }
                if (p.info.taken != null) p.date(p.info.taken);
            } catch (IOException | RuntimeException e) { }      // then the date of the file has to do
            int k = n.incrementAndGet();
            if (k % 10 == 0) home.post(() -> { if (mine == session) { doneCount = k; step(); } });
        });
        pool.shutdown();
        try { pool.awaitTermination(1, TimeUnit.HOURS); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        for (Photo p : later) {                 // RAW next to its JPG: the same moment
            Photo twin = jpgs.get(p.shot());
            p.date(twin.taken);
            p.info.width = twin.info.width;
            p.info.height = twin.info.height;
            p.info.turn = twin.info.turn;
        }
    }

    private void ready(Shelf made) {
        shelf = made;
        Set<String> wanted = settings.getStringSet("left", new HashSet<>());
        List<Photo> again = new ArrayList<>();
        if (!wanted.isEmpty()) for (Photo p : shelf.photos) if (wanted.contains(p.key())) again.add(p);
        shelf.pick(again, true);
        android.util.DisplayMetrics m = context.getResources().getDisplayMetrics();
        int longest = Math.max(m.widthPixels, m.heightPixels);
        pictures = new Pictures(source, Math.max(480, Math.min(900, Math.min(m.widthPixels, m.heightPixels) / 2)), Math.min(3200, longest * 5 / 4));
        state = READY;
        tell();
    }

    private void fail(String words) { state = TROUBLE; trouble = words; tell(); }

    boolean busy() { return copying || clearing; }

    void shut() {
        session++;
        if (pictures != null) pictures.close();
        Source s = source;
        if (s != null) run(s::close);
        source = null;
        pictures = null;
        shelf = null;
        device = null;
        state = IDLE;
        tell();
    }

    private void run(Runnable r) { Thread t = new Thread(r, "darkslide"); t.start(); }
    void tell() { if (watcher != null) watcher.changed(); }
    private void step() { if (watcher != null) watcher.progress(); Work.show(this); }

    // ---- importing ----
    boolean rawToo() { return settings.getBoolean("raw_too", false); }
    void rawToo(boolean on) { settings.edit().putBoolean("raw_too", on).apply(); tell(); }

    static long room() { return new StatFs(Environment.getExternalStorageDirectory().getPath()).getAvailableBytes(); }

    void bring() {
        if (busy() || state != READY || shelf.picked.isEmpty()) return;
        List<Photo> photos = shelf.toBring(rawToo());
        long total = 0, most = 0, free = room();
        for (Photo p : photos) { total += p.size; most = Math.max(most, p.size); }
        if (free < total + most + 200_000_000L) {
            report = new Report("There is not enough room.", "These photos need " + bytes(total) + " and your phone has " + bytes(free) + " free.", false);
            tell();
            return;
        }
        remember(photos);
        long all = Math.max(1, total);
        begin(true, photos.size());
        Source src = source;
        pictures.sparing = true;
        run(() -> {
            List<Photo> done = new ArrayList<>();
            int again = 0;
            String words = "";
            boolean bad = false;
            long[] moved = {0, 0};
            for (Photo p : photos) {
                if (halt) break;
                try {
                    Importer.Result r = importer.copy(src, p, n -> {
                        moved[0] += n;
                        long now = System.nanoTime();
                        if (now - moved[1] > 60_000_000L) { moved[1] = now; float f = (float) moved[0] / all; home.post(() -> { part = f; step(); }); }
                    }, () -> halt);
                    history.add(p, r.copy);
                    done.add(p);
                    if (!r.fresh) again++;
                    int k = done.size();
                    home.post(() -> { doneCount = k; step(); });
                } catch (Importer.Stopped | Source.Dropped e) { break;
                } catch (IOException | RuntimeException e) {
                    bad = true;
                    words = words(e);
                    if (!src.there()) { words = (src.isCamera() ? "The camera was disconnected." : "The card was taken out.") + " Connect it again and the rest will be picked for you."; break; }
                }
            }
            int twice = again;
            boolean failed = bad;
            String why = words;
            home.post(() -> finished(src, photos, done, twice, failed, why));
        });
    }

    private void remember(List<Photo> photos) {
        Set<String> left = new HashSet<>();
        for (Photo p : photos) left.add(p.key());
        settings.edit().putStringSet("left", left).apply();
    }

    private void begin(boolean copy, int count) {
        copying = copy;
        clearing = !copy;
        busyCount = count;
        doneCount = 0;
        part = 0;
        report = null;
        halt = false;
        Work.start(this);
        tell();
    }

    private void finished(Source src, List<Photo> photos, List<Photo> done, int again, boolean bad, String words) {
        copying = false;
        List<Photo> rest = new ArrayList<>(photos);
        rest.removeAll(done);
        remember(rest);
        if (src == source && shelf != null) {
            for (Photo p : done) { shelf.old.add(p.id); shelf.picked.remove(p.id); }       // what failed stays picked
            if (shelf.only == 2 && shelf.picked.isEmpty()) shelf.only = 0;
            shelf.refresh();
            pictures.sparing = false;
        }
        Set<String> folders = new HashSet<>();
        for (Photo p : done) folders.add(Importer.folder(p));
        String where = folders.size() == 1 ? folders.iterator().next() : "Pictures/Darkslide/";
        where = where.substring(0, where.length() - 1);
        if (rest.isEmpty()) report = new Report("Done.", plural(done.size(), "photo is", "photos are") + " in " + where + "." + (again > 0 ? " " + plural(again, "was", "were") + " there already." : ""), true);
        else report = new Report(bad ? "Some photos did not come over." : "Stopped.", plural(done.size(), "photo", "photos") + " copied, " + number(rest.size()) + " still to come." + (words.isEmpty() ? "" : " " + words), false);
        Work.stop();
        if (!src.there()) shut();
        tell();
    }

    // ---- clearing ----
    interface Facts { void are(ClearFacts f); }

    String whyNotClear() { return state != READY ? "" : source.whyNotClear(); }

    /** Counts what clearing would delete. Looks up every copy, so it does that in the background. */
    void clearFacts(Facts then) {
        if (busy() || state != READY) return;
        Shelf s = shelf;
        int mine = session;
        run(() -> {
            ClearFacts f = new ClearFacts();
            f.session = mine;
            f.all = s.fromCamera();
            f.total = f.all.size();
            f.others = s.photos.size() - f.total;
            for (Photo p : f.all) {
                History.Copy c = history.get(p);
                if (c == null) f.fresh++; else if (importer.kept(c)) f.safe++; else f.moved++;
            }
            home.post(() -> { if (mine == session && !busy()) then.are(f); });
        });
    }

    /** Deletes what is on the camera or card: everything that was counted, or only what was imported and still has its copy here. The screen has asked first. */
    void clear(ClearFacts f, boolean imported) {
        if (busy() || state != READY || f.session != session || source.whyNotClear() != null) return;      // another card since it was counted
        Source src = source;
        begin(false, imported ? f.safe : f.total);
        Pictures pics = pictures;
        run(() -> {
            pics.rest();                        // nothing may still be reading the card
            int gone = 0, kept = 0, skipped = 0;
            String words = "";
            for (Photo p : f.all) {
                if (halt) break;
                if (imported && !importer.kept(history.get(p))) { skipped++; continue; }        // looked up again, right before it goes
                try {
                    src.delete(p);
                    gone++;
                } catch (IOException | RuntimeException e) {
                    kept++;
                    words = words(e);
                    if (e instanceof Source.Refused && ((Source.Refused) e).all || !src.there() || kept >= 5 && gone == 0) break;       // locked, pulled out, or it simply does not allow this
                }
                int k = gone + kept;
                home.post(() -> { doneCount = k; part = (float) k / Math.max(1, busyCount); step(); });
            }
            int g = gone, left = (imported ? f.safe : f.total) - gone;
            String why = words;
            home.post(() -> cleared(src, g, Math.max(0, left), imported, why));
        });
    }

    private void cleared(Source src, int gone, int left, boolean imported, String words) {
        clearing = false;
        String name = src.isCamera() ? "The " + src.title() : "The card";
        if (left == 0) report = new Report(imported ? "The imported ones are gone." : name + " is clear.", plural(gone, "file", "files") + " deleted.", false);
        else report = new Report(halt ? "Stopped." : gone > 0 ? "Not everything could be deleted." : "Nothing was deleted.", plural(gone, "file", "files") + " deleted, " + number(left) + " still there." + (words.isEmpty() || halt ? "" : " " + words), false);
        Work.stop();
        if (src.there()) again(src); else shut();
        tell();
    }

    /** Look again at what is there now. */
    private void again(Source src) {
        UsbDevice d = device;
        if (pictures != null) pictures.close();
        pictures = null;
        shelf = null;
        source = null;                          // so shut() leaves it open
        open(() -> src);
        device = d;
    }

    // ---- words ----
    static String number(long n) { return String.format(Locale.US, "%,d", n); }
    static String plural(long n, String one, String many) { return number(n) + " " + (n == 1 ? one : many); }
    static String bytes(long n) { return n < 999_500 ? Math.round(n / 1e3) + " KB" : n < 999_500_000 ? Math.round(n / 1e6) + " MB" : String.format(Locale.US, "%.1f GB", n / 1e9); }
}
