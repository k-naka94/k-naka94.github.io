package io.github.knaka94.darkslide;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.UriPermission;
import android.graphics.Insets;
import android.hardware.usb.UsbDevice;
import android.hardware.usb.UsbManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.storage.StorageVolume;
import android.provider.DocumentsContract;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.widget.BaseAdapter;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.ScrollView;
import android.widget.TextView;
import android.window.OnBackInvokedCallback;
import java.text.ParseException;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

public final class MainActivity extends Activity implements Engine.Watcher {
    private static final int CHOOSE = 1;
    private Engine e;
    private FrameLayout root;
    private int padTop, padBottom, padLeft, padRight;

    private ScrollView wait;
    private LinearLayout waitBox, waitDoors;
    private Lens lens;
    private TextView waitTitle, waitText;

    private LinearLayout library, chips, foot;
    private TextView title, summary;
    private ListView list;
    private Rows rows;
    private Shelf drawn;
    private String drawnDoors = "";

    private FrameLayout viewer;
    private Pager pager;
    private LinearLayout viewTop, viewFoot;
    private TextView viewName, viewFacts, viewPick;
    private Object back;

    private TextView busyWords;
    private Bar bar;

    private int dp(float n) { return Look.dp(this, n); }

    @Override protected void onCreate(Bundle old) {
        super.onCreate(old);
        e = ((App) getApplication()).engine();
        e.watcher = this;
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        else getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        root = new FrameLayout(this);
        root.setBackgroundColor(Look.VIEW);
        makeWait();
        makeLibrary();
        makeViewer();
        root.setOnApplyWindowInsetsListener((v, in) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                padTop = i.top; padBottom = i.bottom; padLeft = i.left; padRight = i.right;
            } else { padTop = in.getSystemWindowInsetTop(); padBottom = in.getSystemWindowInsetBottom(); padLeft = in.getSystemWindowInsetLeft(); padRight = in.getSystemWindowInsetRight(); }
            pad();
            return in;
        });
        setContentView(root);
        changed();
        hear(getIntent());
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); hear(i); }

    private void hear(Intent i) { if (i != null && UsbManager.ACTION_USB_DEVICE_ATTACHED.equals(i.getAction())) e.openCamera(); }

    @Override protected void onResume() { super.onResume(); drawnDoors = ""; changed(); }

    @Override protected void onDestroy() {
        if (e.watcher == this) e.watcher = null;
        if (isFinishing() && !e.busy()) e.shut();       // lets go of the camera
        super.onDestroy();
    }

    private void pad() {
        waitBox.setPadding(padLeft + dp(28), padTop + dp(20), padRight + dp(28), padBottom + dp(24));
        library.setPadding(padLeft, padTop, padRight, 0);
        foot.setPadding(dp(14), dp(10), dp(14), padBottom + dp(10));
        viewTop.setPadding(padLeft + dp(4), padTop + dp(4), padRight + dp(16), dp(10));
        viewFoot.setPadding(padLeft + dp(16), dp(10), padRight + dp(16), padBottom + dp(12));
    }

    // ---- nothing open yet ----
    private void makeWait() {
        wait = new ScrollView(this);
        wait.setFillViewport(true);
        waitBox = new LinearLayout(this);
        waitBox.setOrientation(LinearLayout.VERTICAL);
        waitBox.setGravity(Gravity.CENTER);
        lens = new Lens(this);
        waitBox.addView(lens, Look.at(dp(340), dp(340), 0));
        waitTitle = Look.silver(this, "", 23);
        waitTitle.setGravity(Gravity.CENTER);
        waitTitle.setAccessibilityHeading(true);
        waitTitle.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        waitBox.addView(waitTitle, Look.at(-1, -2, 0));
        waitText = Look.words(this, "", 15, Look.DIM);
        waitText.setGravity(Gravity.CENTER);
        waitText.setLineSpacing(0, 1.2f);
        waitText.setMaxWidth(dp(400));
        LinearLayout.LayoutParams p = Look.at(-2, -2, 0);
        p.topMargin = dp(10);
        waitBox.addView(waitText, p);
        waitDoors = new LinearLayout(this);
        waitDoors.setOrientation(LinearLayout.VERTICAL);
        p = Look.at(dp(300), -2, 0);
        p.topMargin = dp(26);
        waitBox.addView(waitDoors, p);
        wait.addView(waitBox, new FrameLayout.LayoutParams(-1, -2));
        root.addView(wait, new FrameLayout.LayoutParams(-1, -1));
    }

    private void door(String text, int style, Runnable go) {
        TextView b = Look.oneLine(Look.button(this, text, style, v -> go.run()));
        LinearLayout.LayoutParams p = Look.at(-1, -2, 0);
        p.topMargin = dp(8);
        waitDoors.addView(b, p);
    }

    private void drawWait() {
        boolean trouble = e.state == Engine.TROUBLE, idle = e.state == Engine.IDLE;
        drawProgress();
        StringBuilder is = new StringBuilder(e.state + e.trouble + (e.report == null ? "" : e.report.title + e.report.text));
        UsbDevice cam = idle || trouble ? e.camera() : null;
        List<StorageVolume> cards = idle || trouble ? CardSource.cards(this) : new ArrayList<>();
        if (cam != null) is.append(cam.getDeviceName());
        for (StorageVolume v : cards) is.append(v.getUuid());
        if (is.toString().equals(drawnDoors)) return;
        drawnDoors = is.toString();
        waitDoors.removeAllViews();
        if (!idle && !trouble) { if (e.state == Engine.OPENING || e.state == Engine.READING) door("Cancel", Look.BARE, () -> e.shut()); return; }
        boolean first = true;
        if (cam != null) { door("Open the " + Engine.name(cam), Look.SHINY, () -> e.openCamera()); first = false; }
        for (StorageVolume v : cards) {
            String name = v.getDescription(this);
            door("Open " + (name == null ? "the memory card" : name), first ? Look.SHINY : Look.GLASS, () -> openCard(v));
            first = false;
        }
        door(first ? "Open a card or folder" : "Open another folder", first ? Look.GLASS : Look.BARE, () -> choose(new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE)));
        door("Help with connecting", Look.BARE, this::help);
    }

    private void drawProgress() {
        switch (e.state) {
            case Engine.OPENING:
                say("Reading the " + (e.source != null && !e.source.isCamera() ? "card" : "camera"), e.found == 0 ? "One moment" : Engine.plural(e.found, "file", "files") + " so far");
                lens.set(false, -1);
                break;
            case Engine.READING:
                say("Sorting by day", Engine.number(e.found) + (e.found == 1 ? " file" : " files"));
                lens.set(false, Math.min(1, (float) e.doneCount / Math.max(1, e.found)));
                break;
            case Engine.TROUBLE:
                say("That did not work", e.trouble);
                lens.set(true, -1);
                break;
            default:
                if (e.report != null) say(e.report.title, e.report.text);
                else say("Connect your camera", "Use a USB-C cable, then switch the camera on.\nA card in a USB-C reader works too.");
                lens.set(false, -1);
        }
    }

    private void say(String a, String b) {
        if (!a.contentEquals(waitTitle.getText())) waitTitle.setText(a);
        if (!b.contentEquals(waitText.getText())) waitText.setText(b);
    }

    private void help() {
        new Look.Sheet(this, "Connecting", null)
            .say("Fujifilm: in the camera's Network/USB settings, set Connection mode to USB card reader. If nothing happens, set USB power supply/comm to Power supply off/comm on.", Look.TEXT)
            .say("Other cameras: if there is a USB setting, choose PTP or MTP.", Look.TEXT)
            .say("When Android asks which app to open for the camera, choose Darkslide.", Look.TEXT)
            .say("Memory card: put it in a USB-C reader and tap Open. Your phone shows the card's DCIM folder. Tap the button at the bottom, then Allow. If your phone says it can't read the card, connect the camera instead.", Look.TEXT)
            .button("Close", Look.GLASS, null).show();
    }

    /** Opens a card at once if it was allowed before, otherwise with Android's chooser already on it. */
    private void openCard(StorageVolume v) {
        for (UriPermission u : getContentResolver().getPersistedUriPermissions()) {
            if (!u.isReadPermission() || !CardSource.STORAGE.equals(u.getUri().getAuthority()) || !DocumentsContract.isTreeUri(u.getUri())) continue;
            String id = DocumentsContract.getTreeDocumentId(u.getUri());
            if (id.equalsIgnoreCase(v.getUuid() + ":") || id.equalsIgnoreCase(v.getUuid() + ":DCIM")) { e.openTree(u.getUri()); return; }
        }
        // Android does not let an app have a whole card, only folders on it. The photos are in DCIM.
        choose(v.createOpenDocumentTreeIntent().putExtra(DocumentsContract.EXTRA_INITIAL_URI, DocumentsContract.buildDocumentUri(CardSource.STORAGE, v.getUuid() + ":DCIM")));
    }

    private void choose(Intent i) {
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        try { startActivityForResult(i, CHOOSE); } catch (ActivityNotFoundException none) { new Look.Sheet(this, "No folder chooser", "This phone has no app for choosing folders. Connect the camera by USB instead.").button("Close", Look.GLASS, null).show(); }
    }

    @Override protected void onActivityResult(int what, int result, Intent i) {
        super.onActivityResult(what, result, i);
        if (what != CHOOSE || result != RESULT_OK || i == null || i.getData() == null) return;
        Uri tree = i.getData();
        int may = i.getFlags() & (Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        try { getContentResolver().takePersistableUriPermission(tree, may); } catch (SecurityException once) { }
        e.openTree(tree);
    }

    // ---- the photos ----
    private void makeLibrary() {
        library = new LinearLayout(this);
        library.setOrientation(LinearLayout.VERTICAL);
        LinearLayout head = new LinearLayout(this);
        head.setGravity(Gravity.CENTER_VERTICAL);
        head.setPadding(dp(16), dp(10), dp(6), dp(4));
        LinearLayout names = new LinearLayout(this);
        names.setOrientation(LinearLayout.VERTICAL);
        title = Look.oneLine(Look.silver(this, "", 21));
        title.setAccessibilityHeading(true);
        summary = Look.oneLine(Look.words(this, "", 13.5f, Look.DIM));
        names.addView(title);
        names.addView(summary);
        head.addView(names, Look.at(0, -2, 1));
        head.addView(Look.button(this, "Close", Look.BARE, v -> leave()), Look.at(-2, -2, 0));
        library.addView(head);
        HorizontalScrollView side = new HorizontalScrollView(this);
        side.setHorizontalScrollBarEnabled(false);
        side.setHorizontalFadingEdgeEnabled(true);
        chips = new LinearLayout(this);
        chips.setPadding(dp(10), dp(4), dp(10), dp(6));
        side.addView(chips);
        library.addView(side);
        list = new ListView(this) {
            @Override protected void onSizeChanged(int w, int h, int ow, int oh) { super.onSizeChanged(w, h, ow, oh); if (w != ow) post(() -> relay(true)); }
        };
        list.setDivider(null);
        list.setSelector(new android.graphics.drawable.ColorDrawable(0));
        list.setFastScrollEnabled(true);
        list.setItemsCanFocus(true);
        list.setVerticalScrollBarEnabled(false);
        rows = new Rows();
        list.setAdapter(rows);
        library.addView(list, Look.at(-1, 0, 1));
        foot = new LinearLayout(this);
        foot.setOrientation(LinearLayout.VERTICAL);
        foot.setBackground(Look.pane(this, 0xff1a1a1c, 0xff121214, 0, 0));
        library.addView(foot, Look.at(-1, -2, 0));
        root.addView(library, new FrameLayout.LayoutParams(-1, -1));
    }

    private void leave() {
        if (e.busy()) return;
        if (e.shelf != null && !e.shelf.picked.isEmpty()) new Look.Sheet(this, "Close without importing?", Engine.plural(e.shelf.picked.size(), "photo is", "photos are") + " still picked.")
            .button("Keep looking", Look.GLASS, null).button("Close", Look.BARE, () -> e.shut()).show();
        else e.shut();
    }

    private TextView chip(String text, boolean on, View.OnClickListener tap) {
        TextView b = Look.button(this, text, on ? Look.CHOSEN : Look.BARE, tap);
        b.setSelected(on);
        b.setTextSize(14);
        b.setMinHeight(dp(44));
        b.setPadding(dp(13), 0, dp(13), 0);
        LinearLayout.LayoutParams p = Look.at(-2, -2, 0);
        p.rightMargin = dp(4);
        chips.addView(b, p);
        return b;
    }

    private void drawLibrary() {
        Shelf s = e.shelf;
        title.setText(e.source.title());
        summary.setText(summary(s));
        chips.removeAllViews();
        int kinds = 0;
        for (int k = 0; k < Photo.KINDS.length; k++) {
            int n = s.count(k), kind = k;
            if (n == 0) continue;
            kinds++;
            chip(Photo.KINDS[k] + "  " + Engine.number(n), s.type == k && s.only != 2, v -> show(kind, s.only == 2 ? 0 : s.only));
        }
        if (kinds > 1) chip("All types", s.type < 0 && s.only != 2, v -> show(-1, s.only == 2 ? 0 : s.only));
        if (!s.old.isEmpty() && s.old.size() < s.photos.size() || s.only == 1) chip("New only", s.only == 1, v -> show(s.type, s.only == 1 ? 0 : 1));
        if (s.days.size() > 1) chip("Go to day", false, v -> chooseDay());
        chip(s.oldest ? "Oldest first" : "Newest first", false, v -> { s.oldest = !s.oldest; s.refresh(); relay(false); changed(); list.setSelection(0); });
        boolean all = s.all(s.order);
        if (!s.order.isEmpty()) chip(all ? "Unpick all" : "Pick all", false, v -> { s.pick(s.order, !all); changed(); });
        relay(drawn != s);
        rows.notifyDataSetChanged();
        drawFoot();
    }

    private void show(int type, int only) { Shelf s = e.shelf; s.type = type; s.only = only; s.refresh(); relay(false); changed(); list.setSelection(0); }

    static String summary(Shelf s) {
        Set<String> shots = new HashSet<>(), old = new HashSet<>(), days = new HashSet<>();
        for (Photo p : s.photos) if (p.kind != Photo.VIDEO || s.count(Photo.VIDEO) == s.photos.size()) { shots.add(p.shot()); days.add(p.day); if (s.old.contains(p.id)) old.add(p.shot()); }
        if (shots.isEmpty()) return "There are no photos on it";
        int fresh = shots.size() - old.size();
        return Engine.plural(shots.size(), "photo", "photos") + " from " + Engine.plural(days.size(), "day", "days") + (old.isEmpty() ? "" : fresh == 0 ? ", all imported" : ", " + Engine.number(fresh) + " new");
    }

    private void chooseDay() {
        Shelf s = e.shelf;
        Look.Sheet sheet = new Look.Sheet(this, "Go to day", null);
        for (Map.Entry<String, List<Photo>> d : s.days.entrySet()) {
            int in = 0;
            for (Photo p : d.getValue()) if (s.picked.contains(p.id)) in++;
            String day = d.getKey();
            sheet.button(day(day) + "   " + Engine.number(d.getValue().size()) + (in > 0 ? ", " + Engine.number(in) + " picked" : ""), Look.BARE, () -> { for (int i = 0; i < rows.all.size(); i++) if (rows.all.get(i).photos.length == 0 && rows.all.get(i).day.equals(day)) { list.setSelection(i); return; } });
        }
        sheet.show();
    }

    static String day(String key) {
        Calendar c = Calendar.getInstance(), now = Calendar.getInstance();
        try { c.setTime(new SimpleDateFormat("yyyy-MM-dd", Locale.US).parse(key)); } catch (ParseException x) { return key; }
        String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(now.getTime());
        now.add(Calendar.DATE, -1);
        String before = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(now.getTime());
        String name = key.equals(today) ? "Today" : key.equals(before) ? "Yesterday" : new SimpleDateFormat("EEEE", Locale.ENGLISH).format(c.getTime());
        return name + new SimpleDateFormat(today.startsWith(key.substring(0, 4)) ? ", d MMMM" : ", d MMMM yyyy", Locale.ENGLISH).format(c.getTime());
    }

    private void relay(boolean again) {
        if (e.shelf == null || list.getWidth() == 0) { if (e.shelf == null) { rows.all = new ArrayList<>(); rows.notifyDataSetChanged(); } return; }
        int w = list.getWidth();
        rows.all = e.shelf.layout(w, dp(w > dp(560) ? 190 : 132), dp(4));
        if (again && drawn != e.shelf) list.setSelection(0);
        drawn = e.shelf;
        rows.notifyDataSetChanged();
    }

    private final Tile.Taps taps = new Tile.Taps() {
        @Override public void open(Photo p) { view(p); }
        @Override public void toggle(Photo p) { MainActivity.this.toggle(p); }
    };

    private void toggle(Photo p) {
        if (e.shelf == null || e.busy()) return;
        List<Photo> one = new ArrayList<>();
        one.add(p);
        e.shelf.pick(one, null);
        changed();
    }

    private final class Strip extends ViewGroup {
        Shelf.Row row;
        Strip() { super(MainActivity.this); }
        void set(Shelf.Row r) {
            row = r;
            while (getChildCount() < r.photos.length) addView(new Tile(MainActivity.this, taps));
            for (int i = 0; i < getChildCount(); i++) {
                Tile t = (Tile) getChildAt(i);
                boolean on = i < r.photos.length;
                t.setVisibility(on ? VISIBLE : GONE);
                t.set(e, on ? r.photos[i] : null);
            }
            requestLayout();
        }
        @Override protected void onMeasure(int w, int h) { setMeasuredDimension(MeasureSpec.getSize(w), row == null ? 0 : row.tall + dp(4)); }
        @Override protected void onLayout(boolean c, int l, int t, int r, int b) {
            if (row != null) for (int i = 0; i < row.photos.length; i++) getChildAt(i).layout(row.x[i], 0, row.x[i] + row.w[i], row.tall);
        }
    }

    private final class Rows extends BaseAdapter {
        List<Shelf.Row> all = new ArrayList<>();
        @Override public int getCount() { return all.size(); }
        @Override public Object getItem(int i) { return all.get(i); }
        @Override public long getItemId(int i) { return i; }
        @Override public int getViewTypeCount() { return 2; }
        @Override public int getItemViewType(int i) { return all.get(i).photos.length == 0 ? 0 : 1; }
        @Override public boolean areAllItemsEnabled() { return false; }
        @Override public boolean isEnabled(int i) { return false; }
        @Override public View getView(int i, View old, ViewGroup in) {
            Shelf.Row r = all.get(i);
            if (r.photos.length > 0) {
                Strip s = old instanceof Strip ? (Strip) old : new Strip();
                s.set(r);
                return s;
            }
            LinearLayout h = (LinearLayout) old;
            if (h == null) {
                h = new LinearLayout(MainActivity.this);
                h.setGravity(Gravity.CENTER_VERTICAL);
                h.setPadding(dp(16), dp(10), dp(4), dp(2));
                TextView t = Look.oneLine(Look.silver(MainActivity.this, "", 16));
                t.setAccessibilityHeading(true);
                h.addView(t, Look.at(0, -2, 1));
                TextView b = Look.button(MainActivity.this, "", Look.BARE, null);
                b.setTextSize(14);
                h.addView(b, Look.at(-2, -2, 0));
            }
            ((TextView) h.getChildAt(0)).setText(day(r.day));
            List<Photo> day = e.shelf == null ? null : e.shelf.days.get(r.day);
            boolean every = day != null && e.shelf.all(day);
            TextView b = (TextView) h.getChildAt(1);
            b.setText(every ? "Unpick day" : "Pick day");
            b.setContentDescription((every ? "Unpick " : "Pick ") + day(r.day));
            b.setOnClickListener(v -> { if (day != null && !e.busy()) { e.shelf.pick(day, !every); changed(); } });
            return h;
        }
    }

    // ---- the foot: what is picked, and what to do with it ----
    private LinearLayout line() {
        LinearLayout l = new LinearLayout(this);
        l.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams p = Look.at(-1, -2, 0);
        if (foot.getChildCount() > 0) p.topMargin = dp(8);
        foot.addView(l, p);
        return l;
    }

    private static final class Bar extends View {
        float part;
        final android.graphics.Paint paint = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
        Bar(Activity a) { super(a); }
        @Override protected void onDraw(android.graphics.Canvas c) {
            float r = getHeight() / 2f;
            paint.setShader(null);
            paint.setColor(0xff2a2a2e);
            c.drawRoundRect(0, 0, getWidth(), getHeight(), r, r, paint);
            paint.setShader(new android.graphics.LinearGradient(0, 0, getWidth(), 0, 0xffffffff, 0xff94979f, android.graphics.Shader.TileMode.CLAMP));
            c.drawRoundRect(0, 0, Math.max(getHeight(), getWidth() * Math.min(1, part)), getHeight(), r, r, paint);
        }
    }

    private void drawFoot() {
        foot.removeAllViews();
        busyWords = null;
        Shelf s = e.shelf;
        if (e.busy()) {
            LinearLayout l = line();
            busyWords = Look.medium(Look.words(this, "", 15, Look.TEXT));
            l.addView(busyWords, Look.at(0, -2, 1));
            l.addView(Look.button(this, "Stop", Look.GLASS, v -> e.halt = true), Look.at(-2, -2, 0));
            bar = new Bar(this);
            foot.addView(bar, Look.at(-1, dp(5), 0));
            ((LinearLayout.LayoutParams) bar.getLayoutParams()).topMargin = dp(10);
            drawBusy();
            return;
        }
        if (e.report != null) {
            TextView t = Look.silver(this, e.report.title, 17), w = Look.words(this, e.report.text, 14.5f, Look.DIM);
            t.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
            foot.addView(t);
            foot.addView(w);
            ((LinearLayout.LayoutParams) w.getLayoutParams()).topMargin = dp(3);
            LinearLayout l = line();
            boolean clear = e.report.afterImport && e.whyNotClear() == null;
            l.addView(Look.button(this, "OK", Look.GLASS, v -> { e.report = null; changed(); }), Look.at(0, -2, 1));
            if (clear) {
                LinearLayout.LayoutParams p = Look.at(0, -2, 1);
                p.leftMargin = dp(8);
                l.addView(Look.button(this, clearWords(), Look.DANGER, v -> askClear()), p);
            }
            return;
        }
        LinearLayout l = line();
        int n = s.picked.size();
        if (n == 0) {
            l.addView(Look.words(this, "Tap a mark to pick a photo.", 14, Look.DIM), Look.at(0, -2, 1));
            if (!s.photos.isEmpty() && e.whyNotClear() == null) l.addView(Look.button(this, clearWords(), Look.DANGER, v -> askClear()), Look.at(-2, -2, 0));
            return;
        }
        List<Photo> go = s.toBring(e.rawToo());
        int raw = s.partners().size();
        long size = 0;
        for (Photo p : go) size += p.size;
        TextView what = Look.medium(Look.words(this, Engine.number(n) + " picked", 15, Look.TEXT));
        LinearLayout words = new LinearLayout(this);
        words.setOrientation(LinearLayout.VERTICAL);
        words.addView(what);
        words.addView(Look.words(this, Engine.bytes(size), 13, Look.DIM));
        l.addView(words, Look.at(0, -2, 1));
        TextView review = Look.button(this, s.only == 2 ? "Show all" : "Review picks", Look.BARE, v -> show(s.type, s.only == 2 ? 0 : 2));
        l.addView(review, Look.at(-2, -2, 0));
        LinearLayout m = line();
        if (raw > 0) {
            TextView r = Look.button(this, (e.rawToo() ? "✓  " : "") + "RAW too  +" + Engine.number(raw), e.rawToo() ? Look.CHOSEN : Look.GLASS, v -> e.rawToo(!e.rawToo()));
            r.setSelected(e.rawToo());
            LinearLayout.LayoutParams p = Look.at(0, -2, 1);
            p.rightMargin = dp(8);
            m.addView(r, p);
        }
        m.addView(Look.button(this, "Import " + Engine.number(go.size()), Look.SHINY, v -> e.bring()), Look.at(0, -2, 1));
    }

    private String clearWords() { return e.source.isCamera() ? "Clear the camera…" : "Clear the card…"; }

    private void drawBusy() {
        if (busyWords == null) return;
        busyWords.setText((e.clearing ? "Deleting " : "Importing ") + Engine.number(Math.min(e.busyCount, e.doneCount + 1)) + " of " + Engine.number(e.busyCount));
        bar.part = e.part;
        bar.invalidate();
    }

    // ---- clearing: says what would be lost, and asks ----
    private void askClear() {
        boolean camera = e.source.isCamera();
        String on = camera ? "the camera" : "the card";
        if (camera && !((CameraSource) e.source).canDelete()) {
            new Look.Sheet(this, "This camera can't be cleared from here", "It has no way to delete photos over USB. Once you are sure you have them all, format the card in the camera, or put the card in a USB-C reader.").button("Close", Look.GLASS, null).show();
            return;
        }
        e.clearFacts(f -> {
            if (isFinishing() || isDestroyed()) return;
            if (f.total == 0) { new Look.Sheet(this, "Nothing to clear", "There are no photos in a camera folder on it. Anything else is left alone.").button("Close", Look.GLASS, null).show(); return; }
            int risky = f.total - f.safe;
            Look.Sheet s = new Look.Sheet(this, "Clear " + on + "?", "It holds " + Engine.plural(f.total, "file", "files") + ". Deleted files can't be brought back.");
            if (f.safe > 0) s.say(Engine.number(f.safe) + (f.safe == 1 ? " is" : " are") + " imported, and the copy is still on this phone.", Look.TEXT);
            if (f.fresh > 0) s.say(Engine.number(f.fresh) + (f.fresh == 1 ? " was" : " were") + " not imported to this phone.", Look.WARN);
            if (f.moved > 0) s.say(Engine.number(f.moved) + (f.moved == 1 ? " was" : " were") + " imported, but the copy is no longer where Darkslide put it.", Look.WARN);
            if (f.others > 0) s.say(Engine.number(f.others) + (f.others == 1 ? " other file is" : " other files are") + " not in a camera folder and will be left alone.", Look.DIM);
            if (f.safe > 0) s.button(risky == 0 ? "Delete all " + Engine.number(f.total) : "Delete the " + Engine.number(f.safe) + " imported", Look.DANGER, () -> e.clear(f, true));
            if (risky > 0) s.button("Delete all " + Engine.number(f.total) + "…", f.safe > 0 ? Look.BARE : Look.DANGER, () ->
                new Look.Sheet(this, "Delete all " + Engine.number(f.total) + "?", (f.total == 1 ? "It has no" : risky == f.total ? "None of them has a" : Engine.number(risky) + " of them " + (risky == 1 ? "has" : "have") + " no") + " copy from Darkslide on this phone. If you have no other copy, " + (risky == 1 ? "it is" : "they are") + " gone for good.")
                    .button("Keep them", Look.GLASS, null).button("Delete all " + Engine.number(f.total), Look.DANGER, () -> e.clear(f, false)).show());
            s.button("Cancel", Look.GLASS, null).show();
        });
    }

    // ---- one photo ----
    private void makeViewer() {
        viewer = new FrameLayout(this);
        viewer.setBackgroundColor(0xff000000);
        viewer.setClickable(true);
        pager = new Pager(this, new Pager.Turned() {
            @Override public void to(Photo p) { drawViewer(); }
            @Override public void tapped() { boolean on = viewTop.getVisibility() == View.VISIBLE; viewTop.setVisibility(on ? View.GONE : View.VISIBLE); viewFoot.setVisibility(on ? View.GONE : View.VISIBLE); }
            @Override public void away() { shutViewer(); }
        });
        viewer.addView(pager, new FrameLayout.LayoutParams(-1, -1));
        viewTop = new LinearLayout(this);
        viewTop.setGravity(Gravity.CENTER_VERTICAL);
        viewTop.setBackground(Look.pane(this, 0xd9000000, 0x00000000, 0, 0));
        TextView out = Look.button(this, "Back", Look.BARE, v -> shutViewer());
        out.setTextColor(Look.BRIGHT);
        out.setShadowLayer(dp(5), 0, 0, 0xe6000000);
        viewTop.addView(out, Look.at(-2, -2, 0));
        LinearLayout names = new LinearLayout(this);
        names.setOrientation(LinearLayout.VERTICAL);
        names.setGravity(Gravity.END);
        viewName = Look.oneLine(Look.medium(Look.words(this, "", 15, Look.TEXT)));
        viewName.setGravity(Gravity.END);
        viewName.setShadowLayer(dp(5), 0, 0, 0xe6000000);
        names.addView(viewName, Look.at(-1, -2, 0));
        viewTop.addView(names, Look.at(0, -2, 1));
        viewer.addView(viewTop, new FrameLayout.LayoutParams(-1, -2, Gravity.TOP));
        viewFoot = new LinearLayout(this);
        viewFoot.setGravity(Gravity.CENTER_VERTICAL);
        viewFoot.setBackground(Look.pane(this, 0x00000000, 0xcc000000, 0, 0));
        viewFacts = Look.words(this, "", 13.5f, Look.SILVER);
        viewFacts.setShadowLayer(dp(5), 0, 0, 0xe6000000);
        viewFoot.addView(viewFacts, Look.at(0, -2, 1));
        viewPick = Look.button(this, "", Look.GLASS, v -> { Photo p = pager.photo(); if (p != null) toggle(p); });
        LinearLayout.LayoutParams q = Look.at(-2, -2, 0);
        q.leftMargin = dp(12);
        viewFoot.addView(viewPick, q);
        viewer.addView(viewFoot, new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM));
        viewer.setVisibility(View.GONE);
        root.addView(viewer, new FrameLayout.LayoutParams(-1, -1));
    }

    private void drawViewer() {
        Photo p = pager.photo();
        if (p == null || e.shelf == null) return;
        viewName.setText(p.name);
        String when = new SimpleDateFormat("d MMMM yyyy, HH:mm", Locale.ENGLISH).format(p.taken), facts = p.info.facts();
        viewFacts.setText(when + "   " + Engine.bytes(p.size) + (facts.isEmpty() ? "" : "\n" + facts) + (e.shelf.old.contains(p.id) ? "\nImported" : ""));
        boolean on = e.shelf.picked.contains(p.id);
        viewPick.setText(on ? "✓  Picked" : "Pick");
        Look.style(viewPick, on ? Look.SHINY : Look.GLASS);
        viewPick.setSelected(on);
        viewPick.setVisibility(e.busy() ? View.GONE : View.VISIBLE);
        pager.setContentDescription(p.name);
    }

    private void view(Photo p) {
        Integer at = e.shelf == null ? null : e.shelf.place.get(p.id);
        if (at == null) return;
        viewer.setVisibility(View.VISIBLE);
        viewTop.setVisibility(View.VISIBLE);
        viewFoot.setVisibility(View.VISIBLE);
        pager.show(e, new ArrayList<>(e.shelf.order), at);
        library.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
        if (Build.VERSION.SDK_INT >= 33 && back == null) {
            OnBackInvokedCallback b = this::shutViewer;
            back = b;
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, b);
        }
    }

    private void shutViewer() {
        if (viewer.getVisibility() != View.VISIBLE) return;
        Photo p = pager.photo();
        viewer.setVisibility(View.GONE);
        pager.hide();
        library.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_AUTO);
        if (Build.VERSION.SDK_INT >= 33 && back != null) { getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback((OnBackInvokedCallback) back); back = null; }
        if (p != null) for (int i = 0; i < rows.all.size(); i++) for (Photo q : rows.all.get(i).photos) if (q == p && (i < list.getFirstVisiblePosition() || i > list.getLastVisiblePosition())) { list.setSelection(Math.max(0, i - 1)); return; }
    }

    @Override public void onBackPressed() { if (viewer.getVisibility() == View.VISIBLE) shutViewer(); else super.onBackPressed(); }

    // ---- what the engine says ----
    @Override public void changed() {
        boolean full = e.state == Engine.READY && e.shelf != null;
        if (!full) { shutViewer(); if (drawn != null) { drawn = null; relay(false); } drawWait(); }
        wait.setVisibility(full ? View.GONE : View.VISIBLE);
        library.setVisibility(full ? View.VISIBLE : View.GONE);
        if (full) { drawnDoors = ""; drawLibrary(); if (viewer.getVisibility() == View.VISIBLE) drawViewer(); }
        if (e.busy() || e.state == Engine.OPENING || e.state == Engine.READING) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    @Override public void progress() { if (e.busy()) drawBusy(); else if (e.state != Engine.READY) drawProgress(); }
}
