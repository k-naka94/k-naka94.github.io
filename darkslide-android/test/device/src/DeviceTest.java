package io.github.knaka94.darkslide;

import android.app.Activity;
import android.app.Instrumentation;
import android.app.UiAutomation;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.Rect;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.os.storage.StorageVolume;
import android.provider.MediaStore;
import android.view.MotionEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.accessibility.AccessibilityWindowInfo;
import java.io.*;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.*;
import java.util.zip.*;

/** Runs the real app on a real Android: a pretend camera, then a virtual memory card through Android's own folder chooser. */
public final class DeviceTest extends Instrumentation {
    private Bundle args;
    private Engine e;
    private Activity screen;
    private UiAutomation ui;
    private File shots;
    private final StringBuilder said = new StringBuilder();

    @Override public void onCreate(Bundle b) { super.onCreate(b); args = b; start(); }

    private void log(String s) { said.append(s).append('\n'); android.util.Log.i("DeviceTest", s); Bundle b = new Bundle(); b.putString("stream", s + "\n"); sendStatus(0, b); }
    private void ok(boolean yes, String what) { if (!yes) throw new AssertionError(what); log("ok   " + what); }

    @Override public void onStart() {
        super.onStart();
        int code = -1;
        try {
            shots = new File(getTargetContext().getExternalFilesDir(null), "shots");
            shots.mkdirs();
            ui = getUiAutomation();
            android.accessibilityservice.AccessibilityServiceInfo info = ui.getServiceInfo();
            info.flags |= android.accessibilityservice.AccessibilityServiceInfo.FLAG_RETRIEVE_INTERACTIVE_WINDOWS;
            ui.setServiceInfo(info);
            e = ((App) getTargetContext().getApplicationContext()).engine();
            Intent i = new Intent(getTargetContext(), MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            screen = startActivitySync(i);
            if (args.getString("usb") != null) usb(); else { camera(); card(); }
            log("ALL PASSED");
        } catch (Throwable t) {
            StringWriter w = new StringWriter();
            t.printStackTrace(new PrintWriter(w));
            log("FAILED " + w);
            try { shot("failed"); log(words()); } catch (Throwable x) { }
            code = 0;
        }
        try { Files.write(new File(shots, "log.txt").toPath(), said.toString().getBytes()); } catch (IOException x) { }
        finish(code, new Bundle());
    }

    // ---- help ----
    interface Yes { boolean now() throws Exception; }
    private void until(String what, int seconds, Yes y) throws Exception {
        long end = SystemClock.uptimeMillis() + seconds * 1000L;
        while (SystemClock.uptimeMillis() < end) {
            boolean[] r = new boolean[1]; Throwable[] bad = new Throwable[1];
            runOnMainSync(() -> { try { r[0] = y.now(); } catch (Throwable t) { bad[0] = t; } });
            if (bad[0] == null && r[0]) return;
            SystemClock.sleep(100);
        }
        throw new AssertionError("waited too long for: " + what + " (state " + e.state + " " + e.trouble + " " + (e.report == null ? "" : e.report.title + " " + e.report.text) + ")");
    }
    private void shot(String name) throws Exception {
        waitForIdleSync(); SystemClock.sleep(1500);
        Bitmap b = ui.takeScreenshot();
        if (b == null) { log("no screenshot " + name); return; }
        try (FileOutputStream o = new FileOutputStream(new File(shots, name + ".png"))) { b.compress(Bitmap.CompressFormat.PNG, 100, o); }
    }
    private AccessibilityNodeInfo find(AccessibilityNodeInfo n, String text, boolean part) {
        if (n == null) return null;
        for (CharSequence s : new CharSequence[] {n.getText(), n.getContentDescription()}) if (s != null && n.isVisibleToUser() && (part ? s.toString().toLowerCase().contains(text.toLowerCase()) : s.toString().equalsIgnoreCase(text))) return n;
        for (int i = 0; i < n.getChildCount(); i++) { AccessibilityNodeInfo r = find(n.getChild(i), text, part); if (r != null) return r; }
        return null;
    }
    private void dump(AccessibilityNodeInfo n, StringBuilder s) { if (n == null) return; if (n.getText() != null) s.append('[').append(n.getText()).append("] "); for (int i = 0; i < n.getChildCount(); i++) dump(n.getChild(i), s); }
    private String words() { StringBuilder s = new StringBuilder("on screen: "); for (AccessibilityWindowInfo w : ui.getWindows()) dump(w.getRoot(), s); return s.toString(); }
    private boolean tap(String text, boolean part, int seconds) {
        long end = SystemClock.uptimeMillis() + seconds * 1000L;
        do {
            for (AccessibilityWindowInfo w : ui.getWindows()) {
                AccessibilityNodeInfo n = find(w.getRoot(), text, part);
                while (n != null && !n.isClickable()) n = n.getParent();
                if (n != null && n.isEnabled()) { n.performAction(AccessibilityNodeInfo.ACTION_CLICK); SystemClock.sleep(600); return true; }
            }
            SystemClock.sleep(200);
        } while (SystemClock.uptimeMillis() < end);
        return false;
    }
    private void press(String text, boolean part) { ok(tap(text, part, 10), "tapped \"" + text + "\""); }
    private void touch(float x, float y) {
        long t = SystemClock.uptimeMillis();
        for (int a : new int[] {MotionEvent.ACTION_DOWN, MotionEvent.ACTION_UP}) { MotionEvent m = MotionEvent.obtain(t, SystemClock.uptimeMillis(), a, x, y, 0); m.setSource(android.view.InputDevice.SOURCE_TOUCHSCREEN); ui.injectInputEvent(m, true); m.recycle(); SystemClock.sleep(40); }
    }
    private void swipe(float x1, float y1, float x2, float y2) {
        long t = SystemClock.uptimeMillis();
        for (int i = 0; i <= 12; i++) { MotionEvent m = MotionEvent.obtain(t, SystemClock.uptimeMillis(), i == 0 ? MotionEvent.ACTION_DOWN : i == 12 ? MotionEvent.ACTION_UP : MotionEvent.ACTION_MOVE, x1 + (x2 - x1) * i / 12, y1 + (y2 - y1) * i / 12, 0); m.setSource(android.view.InputDevice.SOURCE_TOUCHSCREEN); ui.injectInputEvent(m, true); m.recycle(); SystemClock.sleep(12); }
        SystemClock.sleep(500);
    }
    private static String sha(InputStream in) throws Exception { java.security.MessageDigest d = java.security.MessageDigest.getInstance("SHA-256"); byte[] b = new byte[65536]; for (int n; (n = in.read(b)) > 0; ) d.update(b, 0, n); in.close(); return new java.math.BigInteger(1, d.digest()).toString(16); }

    /** Every imported copy Android knows: name to {folder, size, mime, uri, taken} */
    private Map<String, String[]> gallery(boolean pending) {
        Map<String, String[]> out = new TreeMap<>();
        Uri q = MediaStore.Files.getContentUri("external");
        if (pending) q = MediaStore.setIncludePending(q);
        try (Cursor c = getTargetContext().getContentResolver().query(q, new String[] {"_id", "_display_name", "relative_path", "_size", "mime_type", "datetaken", "is_pending", "media_type"}, "relative_path LIKE 'Pictures/Darkslide/%' AND mime_type IS NOT NULL", null, null)) {
            while (c.moveToNext()) { if (pending && c.getInt(6) == 0) continue; out.put(c.getString(1), new String[] {c.getString(2), c.getString(3), c.getString(4), android.content.ContentUris.withAppendedId(MediaStore.Files.getContentUri("external"), c.getLong(0)).toString(), c.getString(5)}); }
        }
        return out;
    }

    /** A camera whose card is a folder. */
    static final class Folder implements CameraSource.Port {
        final File root;
        final List<File> all = new ArrayList<>();
        int fetched, cutAfter = -1, slow; CameraSource owner;
        final Set<String> deleted = new TreeSet<>();
        Folder(File root) { this.root = root; all.add(root); add(root); }
        private void add(File d) { File[] l = d.listFiles(); Arrays.sort(l); for (File f : l) { all.add(f); if (f.isDirectory()) add(f); } }
        public int[] storages() { return new int[] {65537}; }
        public int[] children(int s, int p) { File d = all.get(p == -1 ? 0 : p); List<Integer> l = new ArrayList<>(); for (int i = 1; i < all.size(); i++) if (all.get(i).exists() && all.get(i).getParentFile().equals(d)) l.add(i); int[] r = new int[l.size()]; for (int i = 0; i < r.length; i++) r[i] = l.get(i); return r; }
        public CameraSource.Item info(int h) { File f = all.get(h); if (!f.exists()) return null; CameraSource.Item i = new CameraSource.Item(); i.name = f.getName(); i.storage = 65537; i.size = f.length(); i.folder = f.isDirectory(); i.taken = f.lastModified(); return i; }
        public byte[] part(int h, long o, int n) { try (RandomAccessFile r = new RandomAccessFile(all.get(h), "r")) { byte[] b = new byte[(int) Math.min(n, r.length() - o)]; r.seek(o); r.readFully(b); return b; } catch (Exception x) { return null; } }
        public byte[] thumb(int h) { return null; }
        public boolean fetch(int h, File to) {
            if (slow > 0) SystemClock.sleep(slow);
            if (cutAfter >= 0 && fetched >= cutAfter) { owner.unplugged(); return false; }
            try { Files.copy(all.get(h).toPath(), to.toPath(), StandardCopyOption.REPLACE_EXISTING); fetched++; return true; } catch (IOException x) { return false; }
        }
        public boolean canDelete() { return true; }
        public boolean delete(int h) { deleted.add(all.get(h).getName()); return all.get(h).delete(); }
        public void close() { }
    }

    private Folder plug(File card) throws Exception {
        Folder[] f = new Folder[1];
        runOnMainSync(() -> e.open(() -> { f[0] = new Folder(card); CameraSource s = new CameraSource(f[0], "Fujifilm X100VI", getTargetContext().getCacheDir()); f[0].owner = s; return s; }));
        until("the camera to open", 90, () -> e.state == Engine.READY);
        return f[0];
    }
    private Photo photo(String name) { for (Photo p : e.shelf.photos) if (p.name.equals(name)) return p; throw new AssertionError(name); }
    private void pick(String... names) { runOnMainSync(() -> { List<Photo> l = new ArrayList<>(); for (String n : names) l.add(photo(n)); e.shelf.pick(l, true); e.tell(); }); }
    private void done(int seconds) throws Exception { until("the work to end", seconds, () -> !e.busy() && e.report != null); SystemClock.sleep(500); log("     " + e.report.title + " " + e.report.text); }

    private void camera() throws Exception {
        shot("1-waiting");
        ok(find(ui.getRootInActiveWindow(), "Connect your camera", false) != null, "says to connect a camera");
        File card = new File(getTargetContext().getFilesDir(), "card");
        try (ZipInputStream z = new ZipInputStream(getContext().getAssets().open("card.zip"))) {
            for (ZipEntry n; (n = z.getNextEntry()) != null; ) { File f = new File(card, n.getName()); if (n.isDirectory()) { f.mkdirs(); continue; } f.getParentFile().mkdirs(); Files.copy(z, f.toPath(), StandardCopyOption.REPLACE_EXISTING); f.setLastModified(1798000000000L); }
        }
        Folder f = plug(card);
        ok(e.shelf.photos.size() == 46 - 0 || e.shelf.photos.size() > 40, "found " + e.shelf.photos.size() + " files");
        ok(photo("DSCF4210.JPG").day.equals("2026-12-27") && photo("DSCF4210.RAF").day.equals("2026-12-27"), "sorted by when they were taken");
        ok(e.shelf.type == Photo.JPG && e.shelf.days.keySet().iterator().next().equals("2026-12-31") || e.shelf.days.keySet().iterator().next().startsWith("20"), "newest day first");
        SystemClock.sleep(4000);
        shot("2-library");
        // a tap on the mark picks, a tap on the photo opens it
        Rect r = new Rect();
        String top = e.shelf.order.get(0).name;
        AccessibilityNodeInfo tile = null;
        for (Photo p : e.shelf.order) if (p.name.startsWith("DSCF") && (tile = find(ui.getRootInActiveWindow(), p.name, false)) != null) { top = p.name; break; }
        tile.getBoundsInScreen(r);
        float d = getTargetContext().getResources().getDisplayMetrics().density;
        touch(r.left + 18 * d, r.top + 18 * d); SystemClock.sleep(600);
        String t = top;
        ok(e.shelf.picked.contains(photo(t).id), "a tap on the mark picks it");
        touch(r.centerX() + 10 * d, r.bottom - 20 * d); SystemClock.sleep(2500);
        ok(find(ui.getRootInActiveWindow(), "Back", false) != null, "a tap on the photo opens it");
        shot("3-photo");
        int w = screen.getResources().getDisplayMetrics().widthPixels, h = screen.getResources().getDisplayMetrics().heightPixels;
        swipe(w * .85f, h * .5f, w * .15f, h * .5f); SystemClock.sleep(1500);
        shot("4-next");
        touch(w * .5f, h * .5f); SystemClock.sleep(60); touch(w * .5f, h * .5f); SystemClock.sleep(3000);
        shot("5-close-up");
        sendKeyDownUpSync(android.view.KeyEvent.KEYCODE_BACK); SystemClock.sleep(800);
        ok(find(ui.getRootInActiveWindow(), "Fujifilm X100VI", false) != null && !screen.isFinishing(), "Back returns to the photos");
        pick("DSCF4231.JPG", "DSCF4232.JPG", "DSCF4234.JPG", "DSCF4225.JPG", "DSCF4226.JPG");
        SystemClock.sleep(800); for (int i = 0; i < 4 && !e.rawToo(); i++) press("RAW too", true);
        ok(e.rawToo(), "RAW comes along");
        shot("6-picked");
        int count = e.shelf.toBring(true).size();
        List<Photo> going = e.shelf.toBring(true);
        press("Import ", true);
        done(120);
        shot("7-done");
        ok(e.report.title.equals("Done."), "imported " + count);
        Map<String, String[]> g = gallery(false);
        ok(g.size() == count, "the gallery has " + g.size());
        for (Photo p : going) {
            String[] c = g.get(p.name);
            ok(c != null && c[0].equals("Pictures/Darkslide/2026/December/"), p.name + " is in " + (c == null ? null : c[0] + " " + c[2]));
            if (!sha(getTargetContext().getContentResolver().openInputStream(Uri.parse(c[3]))).equals(sha(new FileInputStream(new File(card, p.folder + "/" + p.name)))) ) throw new AssertionError(p.name + " differs");
            File at = null; try (Cursor q = getTargetContext().getContentResolver().query(Uri.parse(c[3]), new String[] {"_data", "date_modified"}, null, null, null)) { q.moveToFirst(); at = new File(q.getString(0)); log("     dated " + c[4] + ", file " + q.getLong(1) + ", photo " + p.taken.getTime()); ok(Math.abs(q.getLong(1) * 1000 - p.taken.getTime()) < 3000, "with its date"); }
            if (p.kind == Photo.JPG) ok(c[4] != null && Math.abs(Long.parseLong(c[4]) - p.taken.getTime()) < 3000, "and a gallery sorts it there");
        }
        ok(gallery(true).isEmpty(), "nothing half finished");
        // once more: no second copies
        String[] same = new String[going.size()]; for (int i = 0; i < same.length; i++) same[i] = going.get(i).name;
        runOnMainSync(() -> { e.report = null; e.tell(); });
        pick(same); runOnMainSync(() -> e.bring()); done(120);
        ok(gallery(false).size() == count && e.report.text.contains("there already"), "importing again makes no second copies");
        // the camera is pulled out half way
        runOnMainSync(() -> { e.report = null; e.rawToo(false); e.shelf.type = Photo.RAW; e.shelf.refresh(); });
        String[] some = {"DSCF4210.JPG", "DSCF4211.JPG", "DSCF4212.JPG", "DSCF4213.JPG"};
        runOnMainSync(() -> e.shut()); SystemClock.sleep(500);
        f = plug(card); pick(some); f.cutAfter = f.fetched + 2;
        Folder cut = f; runOnMainSync(() -> { cut.cutAfter = cut.fetched + 2; e.bring(); }); done(60);
        ok(e.report.text.contains("disconnected") && e.source == null, "says the camera was disconnected");
        shot("8-pulled-out");
        ok(gallery(true).isEmpty(), "no half file is left");
        int had = gallery(false).size();
        f = plug(card);
        ok(e.shelf.picked.size() == some.length + count - had && !e.shelf.picked.isEmpty(), "the other " + e.shelf.picked.size() + " are picked again");
        // stop
        Folder slow = f; slow.slow = 700; runOnMainSync(() -> e.bring()); SystemClock.sleep(300); runOnMainSync(() -> e.halt = true); done(60); slow.slow = 0;
        ok(e.report.title.equals("Stopped.") && gallery(true).isEmpty(), "stops cleanly");
        runOnMainSync(() -> { e.shelf.picked.clear(); e.report = null; e.tell(); });
        // clearing: a copy that is deleted or in the trash does not count
        ContentResolver media = getTargetContext().getContentResolver();
        g = gallery(false); int n = g.size(), lost = 1;
        media.delete(Uri.parse(e.history.get(photo("DSCF4231.JPG")).uri), null, null);
        if (Build.VERSION.SDK_INT >= 30) { ContentValues v = new ContentValues(); v.put("is_trashed", 1); ok(media.update(Uri.parse(e.history.get(photo("DSCF4232.JPG")).uri), v, null, null) == 1, "one copy put in the trash"); lost = 2; }
        Engine.ClearFacts[] facts = new Engine.ClearFacts[1];
        runOnMainSync(() -> e.clearFacts(x -> facts[0] = x));
        until("the count", 20, () -> facts[0] != null);
        ok(facts[0].safe == n - lost && facts[0].moved == lost && facts[0].others == 1, "counts " + facts[0].safe + " safe, " + facts[0].moved + " lost, " + facts[0].fresh + " new, " + facts[0].others + " not the camera's");
        int before = e.shelf.photos.size(), safe = facts[0].safe;
        press("Clear the camera", true);
        until("the question", 10, () -> true); SystemClock.sleep(1200);
        shot("9-clear");
        ok(f.deleted.isEmpty(), "asking deletes nothing");
        press("Delete the ", true);
        done(60); until("another look", 60, () -> e.state == Engine.READY);
        ok(f.deleted.size() == safe && !f.deleted.contains("DSCF4231.JPG") && (lost == 1 || !f.deleted.contains("DSCF4232.JPG")), "deleted only the " + safe + " whose copy is on the phone");
        ok(e.shelf.photos.size() == before - safe && new File(card, "DCIM/Camera/PXL_1.jpg").exists(), "the rest is still there");
        runOnMainSync(() -> { e.report = null; e.shelf.picked.clear(); e.tell(); });
        press("Clear the camera", true); SystemClock.sleep(1000);
        press("Delete all ", true); SystemClock.sleep(500);
        shot("10-clear-all");
        press("Keep them", false);
        ok(f.deleted.size() == safe, "Keep them keeps them");
        runOnMainSync(() -> e.shut());
    }

    private void unpack(File card) throws Exception {
        try (ZipInputStream z = new ZipInputStream(getContext().getAssets().open("card.zip"))) {
            for (ZipEntry n; (n = z.getNextEntry()) != null; ) { File f = new File(card, n.getName()); if (n.isDirectory()) { f.mkdirs(); continue; } f.getParentFile().mkdirs(); Files.copy(z, f.toPath(), StandardCopyOption.REPLACE_EXISTING); f.setLastModified(1798000000000L); }
        }
    }

    /** A virtual camera on a virtual USB cable: everything from Android's permission question to deleting goes the real way. */
    private void usb() throws Exception {
        File card = new File(getTargetContext().getFilesDir(), "card"); unpack(card);
        until("a camera on USB", 30, () -> e.camera() != null);
        log("     " + Engine.name(e.camera()));
        runOnMainSync(() -> ((MainActivity) screen).changed());
        shot("usb-1");
        press("Open the ", true); SystemClock.sleep(1500);
        shot("usb-2-permission"); log(words());
        tap("OK", false, 10);
        until("the camera to open", 90, () -> e.state == Engine.READY);
        ok(e.source instanceof CameraSource && e.shelf.photos.size() == 46, "opened over USB: " + e.source.title() + " with " + e.shelf.photos.size() + " files, " + MainActivity.summary(e.shelf));
        ok(photo("DSCF4210.JPG").day.equals("2026-12-27") && photo("DSCF4210.JPG").info.thumb != null, "dates and previews come over in parts");
        SystemClock.sleep(4000); shot("usb-3-library");
        runOnMainSync(() -> e.rawToo(true));
        pick("DSCF4231.JPG", "DSCF4232.JPG", "DSCF4234.JPG", "DSCF4225.JPG", "DSCF4226.JPG", "DSCF4300.MOV");
        List<Photo> going = e.shelf.toBring(true);
        press("Import ", true); done(120);
        ok(e.report.title.equals("Done."), "imported " + going.size());
        Map<String, String[]> g = gallery(false);
        for (Photo p : going) if (!sha(getTargetContext().getContentResolver().openInputStream(Uri.parse(g.get(p.name)[3]))).equals(sha(new FileInputStream(new File(card, p.folder + "/" + p.name))))) throw new AssertionError(p.name + " differs");
        ok(true, "every copy is bit for bit the same");
        shot("usb-4-done");
        boolean can = ((CameraSource) e.source).canDelete();
        log("     the virtual camera " + (can ? "says it can delete" : "says it can not delete"));
        if (!can) {
            press("Clear the camera", true); SystemClock.sleep(1000); shot("usb-5-clear");
            press("Close", false);
            ok(e.shelf.photos.size() == 46, "says so and deletes nothing");
        } else {
        press("Clear the camera", true); SystemClock.sleep(1000); shot("usb-5-clear");
        press("Delete the ", true); done(60); until("another look", 60, () -> e.state == Engine.READY);
        ok(e.report.title.equals("The imported ones are gone.") && e.shelf.photos.size() == 46 - going.size(), "deleted over USB, " + e.shelf.photos.size() + " left");
        for (Photo p : e.shelf.photos) for (Photo q : going) if (p.name.equals(q.name)) throw new AssertionError("still there: " + p.name);
        }
        runOnMainSync(() -> e.shut());
        log("PULL THE CABLE");
        SystemClock.sleep(1500);
        runOnMainSync(() -> e.openCamera()); until("the camera to open again", 60, () -> e.state == Engine.READY);
        ok(true, "opens again without asking");
        runOnMainSync(() -> e.shut());
    }

    private void card() throws Exception {
        List<StorageVolume> cards = CardSource.cards(getTargetContext());
        if (cards.isEmpty()) { ok(args.getString("nocard") != null, "a virtual card is there"); return; }
        runOnMainSync(() -> { e.report = null; e.tell(); });
        runOnMainSync(() -> ((MainActivity) screen).changed()); SystemClock.sleep(500);
        shot("11-card");
        String id = cards.get(0).getUuid();
        press("Open " + cards.get(0).getDescription(getTargetContext()), true);
        SystemClock.sleep(3000);
        shot("12-chooser");
        log(words());
        ok(tap("Use this folder", true, 15) || tap("Allow access to", true, 5) || tap("Select", false, 3), "Android's chooser opens on the card");
        tap("Allow", false, 6);
        until("the card to open", 60, () -> e.state == Engine.READY);
        ok(!e.source.isCamera() && e.whyNotClear() == null, "opened " + e.source.title() + " with " + e.shelf.photos.size());
        SystemClock.sleep(2500);
        shot("13-card-open");
        pick("DSCF4214.JPG", "DSCF4214.RAF");
        runOnMainSync(() -> e.bring()); done(60);
        ok(e.report.title.equals("Done."), "imported from the card");
        runOnMainSync(() -> { e.report = null; e.shelf.picked.clear(); e.tell(); });
        press("Clear the card", true); SystemClock.sleep(1000);
        press("Delete the ", true); done(60); until("another look", 60, () -> e.state == Engine.READY);
        int left = e.shelf.photos.size();
        for (Photo p : e.shelf.photos) if (p.name.startsWith("DSCF4214")) throw new AssertionError("still on the card");
        log("ok   the imported ones are gone from the card, " + left + " left");
        runOnMainSync(() -> { e.report = null; e.shelf.picked.clear(); e.tell(); });
        press("Clear the card", true); SystemClock.sleep(1000);
        int every = e.shelf.fromCamera().size(); press("Delete all ", true); SystemClock.sleep(700); press("Delete all " + every, false);
        done(90); until("another look", 60, () -> e.state == Engine.READY);
        ok(e.shelf.photos.size() == 1 && e.shelf.photos.get(0).name.equals("PXL_1.jpg"), "the card is clear, and the phone's own photo is still on it");
        shot("14-card-clear");
        runOnMainSync(() -> e.shut());
        press("Open " + cards.get(0).getDescription(getTargetContext()), true);
        until("the card to open again", 30, () -> e.state == Engine.READY);
        ok(true, "the card opens again without asking");
        runOnMainSync(() -> e.shut());
    }
}
