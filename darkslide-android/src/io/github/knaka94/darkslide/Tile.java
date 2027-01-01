package io.github.knaka94.darkslide;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.LinearGradient;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Shader;
import android.view.HapticFeedbackConstants;
import android.view.MotionEvent;
import android.view.View;
import android.view.accessibility.AccessibilityNodeInfo;

/** One photo in the grid: its small preview at once, the sharp one a moment later. */
final class Tile extends View {
    interface Taps { void open(Photo p); void toggle(Photo p); }

    private static final Paint smooth = new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG), fill = new Paint(Paint.ANTI_ALIAS_FLAG), line = new Paint(Paint.ANTI_ALIAS_FLAG), text = new Paint(Paint.ANTI_ALIAS_FLAG), shade = new Paint();
    private static final Path tick = new Path();
    private final float d;
    private final Rect from = new Rect();
    private final RectF box = new RectF();
    private final Taps taps;
    private Engine engine;
    Photo photo;
    private float downX, downY;

    Tile(Context c, Taps taps) {
        super(c);
        this.taps = taps;
        d = getResources().getDisplayMetrics().density;
        line.setStyle(Paint.Style.STROKE);
        line.setStrokeCap(Paint.Cap.ROUND);
        line.setStrokeJoin(Paint.Join.ROUND);
        setFocusable(true);
        setOnClickListener(v -> { if (photo != null) { if (downX < 46 * d && downY < 46 * d && downX >= 0) taps.toggle(photo); else taps.open(photo); } });
        setOnLongClickListener(v -> { if (photo == null) return false; taps.toggle(photo); performHapticFeedback(HapticFeedbackConstants.LONG_PRESS); return true; });
    }

    void set(Engine e, Photo p) {
        if (photo == p && engine == e) { invalidate(); return; }
        photo = p;
        engine = e;
        invalidate();
    }

    @Override public boolean onTouchEvent(MotionEvent e) {
        if (e.getActionMasked() == MotionEvent.ACTION_DOWN) { downX = e.getX(); downY = e.getY(); }
        boolean r = super.onTouchEvent(e);
        if (e.getActionMasked() == MotionEvent.ACTION_CANCEL) downX = -1;
        return r;
    }

    @Override public void onInitializeAccessibilityNodeInfo(AccessibilityNodeInfo i) {
        super.onInitializeAccessibilityNodeInfo(i);
        if (photo == null || engine.shelf == null) return;
        boolean on = engine.shelf.picked.contains(photo.id);
        i.setContentDescription(photo.name + (on ? ", picked" : "") + (engine.shelf.old.contains(photo.id) ? ", imported" : ""));
        i.setSelected(on);
        i.addAction(new AccessibilityNodeInfo.AccessibilityAction(AccessibilityNodeInfo.ACTION_LONG_CLICK, on ? "Unpick" : "Pick"));
    }

    @Override protected void onDraw(Canvas c) {
        if (photo == null || engine.shelf == null || engine.pictures == null || photo.id >= engine.shelf.photos.size()) return;
        int w = getWidth(), h = getHeight();
        boolean on = engine.shelf.picked.contains(photo.id), old = engine.shelf.old.contains(photo.id);
        float in = on ? 5 * d : 0;
        box.set(in, in, w - in, h - in);
        fill.setColor(Look.PANE);
        c.drawRect(box, fill);
        Pictures pics = engine.pictures;
        Bitmap b = pics.get(photo, Pictures.TILE);
        boolean sharp = b != null;
        if (b == null) b = pics.get(photo, Pictures.TINY);
        Photo me = photo;
        Source.Ask still = () -> photo == me && isAttachedToWindow();
        if (b == null) pics.ask(me, Pictures.TINY, still, this::invalidate);
        if (!sharp) pics.ask(me, Pictures.TILE, still, this::invalidate);
        if (b != null) {
            float s = Math.max(box.width() / b.getWidth(), box.height() / b.getHeight());
            int cw = Math.round(box.width() / s), ch = Math.round(box.height() / s), x = (b.getWidth() - cw) / 2, y = (b.getHeight() - ch) / 2;
            from.set(x, y, x + cw, y + ch);
            c.drawBitmap(b, from, box, smooth);
        } else if (photo.kind == Photo.VIDEO || pics.hopeless(photo, Pictures.TILE)) {
            text.setTextAlign(Paint.Align.CENTER);
            text.setTextSize(13 * d);
            text.setColor(Look.DIM);
            c.drawText(photo.kind == Photo.VIDEO ? "Video" : "No preview", w / 2f, h / 2f, text);
            text.setTextSize(11 * d);
            text.setColor(Look.FAINT);
            c.drawText(photo.name, w / 2f, h / 2f + 17 * d, text);
        }
        c.save();
        c.translate(box.left, box.top);          // keeps the mark readable on bright skies
        shade.setShader(new LinearGradient(0, 0, 0, 46 * d, 0x73000000, 0, Shader.TileMode.CLAMP));
        c.drawRect(0, 0, box.width(), Math.min(46 * d, box.height()), shade);
        c.restore();
        if (on) {
            line.setColor(0xe6d3d6dc);
            line.setStrokeWidth(1.5f * d);
            c.drawRect(d, d, w - d, h - d, line);
        }
        mark(c, 10 * d, 10 * d, 22 * d, on);
        if (old) {
            text.setTextAlign(Paint.Align.RIGHT);
            text.setTextSize(11 * d);
            float wide = text.measureText("Imported"), r = w - in - 6 * d, bottom = h - in - 6 * d;
            fill.setColor(0xb3000000);
            c.drawRoundRect(r - wide - 12 * d, bottom - 18 * d, r, bottom, 4 * d, 4 * d, fill);
            text.setColor(0xffc8cad0);
            c.drawText("Imported", r - 6 * d, bottom - 5 * d, text);
        }
        if (isFocused()) { line.setColor(0xffffffff); line.setStrokeWidth(3 * d); c.drawRect(d, d, w - d, h - d, line); }
    }

    /** The mark that says a photo is picked. */
    static void mark(Canvas c, float x, float y, float s, boolean on) {
        float d = s / 20;
        fill.setColor(on ? Look.BRIGHT : 0x59000000);
        c.drawRoundRect(x, y, x + s, y + s, 5 * d, 5 * d, fill);
        line.setColor(on ? 0xffffffff : 0xb3ffffff);
        line.setStrokeWidth(1.2f * d);
        c.drawRoundRect(x, y, x + s, y + s, 5 * d, 5 * d, line);
        if (!on) return;
        tick.reset();
        tick.moveTo(x + 5.6f * d, y + 10.4f * d);
        tick.lineTo(x + 8.7f * d, y + 13.4f * d);
        tick.lineTo(x + 14.4f * d, y + 6.9f * d);
        line.setColor(Look.INK);
        line.setStrokeWidth(2 * d);
        c.drawPath(tick, line);
    }
}
