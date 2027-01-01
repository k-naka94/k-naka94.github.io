package io.github.knaka94.darkslide;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapRegionDecoder;
import android.graphics.Canvas;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.RectF;
import android.view.GestureDetector;
import android.view.MotionEvent;
import android.view.ScaleGestureDetector;
import android.view.View;
import android.view.animation.DecelerateInterpolator;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** One photo at a time: swipe for the next, pinch or double tap to look closely. Up close it shows the photo's own pixels. */
final class Pager extends View {
    interface Turned { void to(Photo p); void tapped(); void away(); }

    private final Paint smooth = new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG), text = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final float d;
    private final Turned turned;
    private final GestureDetector taps;
    private final ScaleGestureDetector pinch;
    private final ExecutorService close = Executors.newSingleThreadExecutor();
    private Engine engine;
    private List<Photo> photos;
    private int at;
    private float slide, scale = 1, panX, panY;     // scale 1: the whole photo fits
    private ValueAnimator run;
    private boolean swiping, down;
    private float startX, startY;
    // the sharp piece on top
    private volatile int wish;
    private Bitmap sharp;
    private final RectF sharpAt = new RectF();      // in parts of the photo, 0 to 1
    private BitmapRegionDecoder open;               // touched by its own thread only
    private int openId = -1, openTurn;

    Pager(Context c, Turned turned) {
        super(c);
        this.turned = turned;
        d = getResources().getDisplayMetrics().density;
        text.setColor(Look.DIM);
        text.setTextSize(15 * d);
        text.setTextAlign(Paint.Align.CENTER);
        pinch = new ScaleGestureDetector(c, new ScaleGestureDetector.SimpleOnScaleGestureListener() {
            @Override public boolean onScale(ScaleGestureDetector g) { zoom(scale * g.getScaleFactor(), g.getFocusX(), g.getFocusY()); return true; }
            @Override public void onScaleEnd(ScaleGestureDetector g) { if (scale < 1.02f) fit(); else sharpen(); }
        });
        taps = new GestureDetector(c, new GestureDetector.SimpleOnGestureListener() {
            @Override public boolean onDown(MotionEvent e) { return true; }
            @Override public boolean onSingleTapConfirmed(MotionEvent e) { performClick(); return true; }
            @Override public boolean onDoubleTap(MotionEvent e) {
                if (scale > 1.05f) grow(1, e.getX(), e.getY()); else grow(Math.max(2.5f, full()), e.getX(), e.getY());
                return true;
            }
            @Override public boolean onScroll(MotionEvent a, MotionEvent b, float dx, float dy) {
                if (pinch.isInProgress()) return true;
                if (scale > 1.01f) { panX -= dx; panY -= dy; hold(); invalidate(); return true; }
                if (!swiping && Math.abs(b.getX() - startX) > Math.abs(b.getY() - startY)) swiping = true;
                if (swiping) {
                    slide -= dx;
                    if (at == 0 && slide > 0 || at == photos.size() - 1 && slide < 0) slide += dx * .7f;
                    invalidate();
                }
                return true;
            }
            @Override public boolean onFling(MotionEvent a, MotionEvent b, float vx, float vy) {
                if (scale > 1.01f) return true;
                if (!swiping && vy > 1200 * d && Math.abs(vy) > 2 * Math.abs(vx)) { turned.away(); return true; }
                if (swiping && Math.abs(vx) > 300 * d && (vx < 0) == (slide < 0)) { settle(vx < 0 ? 1 : -1); return true; }
                return false;
            }
        });
    }

    void show(Engine e, List<Photo> photos, int at) {
        engine = e;
        this.photos = photos;
        this.at = at;
        slide = 0;
        fit();
        turned.to(photo());
    }

    void hide() { wish++; sharp = null; photos = null; engine = null; close.execute(this::shut); }
    private void shut() { if (open != null) open.recycle(); open = null; openId = -1; }

    Photo photo() { return photos == null || at >= photos.size() ? null : photos.get(at); }
    private void fit() { scale = 1; panX = panY = 0; blur(); invalidate(); }
    private void blur() { wish++; sharp = null; }

    @Override public boolean performClick() { super.performClick(); turned.tapped(); return true; }

    @Override public boolean onTouchEvent(MotionEvent e) {
        if (photos == null) return false;
        int a = e.getActionMasked();
        if (a == MotionEvent.ACTION_DOWN) { stop(); startX = e.getX(); startY = e.getY(); swiping = false; }
        pinch.onTouchEvent(e);
        boolean did = taps.onTouchEvent(e);
        if (a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL) {
            if (run == null && slide != 0) settle(Math.abs(slide) > getWidth() * .35f ? slide < 0 ? 1 : -1 : 0);
            if (scale > 1.01f && run == null) sharpen();
        }
        return did || true;
    }

    private void stop() { if (run != null) { ValueAnimator r = run; run = null; r.end(); } }

    boolean go(int step) { if (photos == null || at + step < 0 || at + step >= photos.size()) return false; stop(); fit(); settle(step); return true; }

    private void settle(int step) {
        if (at + step < 0 || at + step >= photos.size()) step = 0;
        int by = step;
        ValueAnimator r = ValueAnimator.ofFloat(slide, -by * (getWidth() + 16 * d));
        r.setDuration(220);
        r.setInterpolator(new DecelerateInterpolator(1.6f));
        r.addUpdateListener(v -> { slide = (Float) v.getAnimatedValue(); invalidate(); });
        r.addListener(new android.animation.AnimatorListenerAdapter() {
            @Override public void onAnimationEnd(android.animation.Animator x) {
                if (run == r) run = null;
                slide = 0;
                if (by != 0 && photos != null) { at += by; fit(); turned.to(photo()); }
                invalidate();
            }
        });
        run = r;
        r.start();
    }

    private void grow(float to, float x, float y) {
        stop();
        ValueAnimator r = ValueAnimator.ofFloat(scale, to);
        r.setDuration(200);
        r.addUpdateListener(v -> zoom((Float) v.getAnimatedValue(), x, y));
        r.addListener(new android.animation.AnimatorListenerAdapter() {
            @Override public void onAnimationEnd(android.animation.Animator a) { if (run == r) run = null; if (to <= 1) fit(); else sharpen(); }
        });
        run = r;
        r.start();
    }

    /** The zoom at which one dot of the photo is one dot of the screen. */
    private float full() {
        Photo p = photo();
        RectF r = place(p);
        if (r == null || p.info.width == 0) return 4;
        return Math.max(1, Math.max(p.info.width, p.info.height) / Math.max(r.width(), r.height()));
    }

    private void zoom(float to, float x, float y) {
        to = Math.max(.8f, Math.min(Math.max(6, full() * 2), to));
        float k = to / scale, cx = getWidth() / 2f, cy = getHeight() / 2f;
        panX = (panX + cx - x) * k + x - cx;
        panY = (panY + cy - y) * k + y - cy;
        scale = to;
        hold();
        invalidate();
    }

    private void hold() {
        RectF r = place(photo());
        if (r == null) return;
        float mx = Math.max(0, (r.width() * scale - getWidth()) / 2), my = Math.max(0, (r.height() * scale - getHeight()) / 2);
        panX = Math.max(-mx, Math.min(mx, panX));
        panY = Math.max(-my, Math.min(my, panY));
    }

    private Bitmap best(Photo p) {
        Pictures s = engine.pictures;
        if (s == null) return null;
        Bitmap b = s.get(p, Pictures.VIEW);
        if (b == null) b = s.get(p, Pictures.TILE);
        return b != null ? b : s.get(p, Pictures.TINY);
    }

    /** Where the whole photo sits when it fits the screen. */
    private RectF place(Photo p) {
        if (p == null || engine == null || getWidth() == 0) return null;
        Bitmap b = engine.pictures == null ? null : engine.pictures.get(p, Pictures.VIEW);
        float shape = b != null ? (float) b.getWidth() / b.getHeight() : p.aspect(), w = getWidth(), h = w / shape;
        if (h > getHeight()) { h = getHeight(); w = h * shape; }
        return new RectF((getWidth() - w) / 2, (getHeight() - h) / 2, (getWidth() + w) / 2, (getHeight() + h) / 2);
    }

    @Override protected void onDraw(Canvas c) {
        c.drawColor(0xff000000);
        if (photos == null || engine == null || engine.pictures == null) return;
        for (int i : new int[] {at, at + 1, at - 1}) {
            if (i < 0 || i >= photos.size()) continue;
            Photo p = photos.get(i);
            if (engine.pictures.get(p, Pictures.VIEW) == null) {
                engine.pictures.ask(p, Pictures.VIEW, () -> near(p), this::invalidate);
                if (best(p) == null) engine.pictures.ask(p, Pictures.TINY, () -> near(p), this::invalidate);
            }
            float x = slide + (i - at) * (getWidth() + 16 * d);
            if (Math.abs(x) >= getWidth()) continue;
            Bitmap b = best(p);
            RectF r = place(p);
            if (b == null) {
                boolean no = p.kind == Photo.VIDEO || engine.pictures.hopeless(p, Pictures.VIEW);
                c.drawText(p.kind == Photo.VIDEO ? "Video. It can be imported, and played in your gallery." : no ? "No preview. It can still be imported." : "Loading", x + getWidth() / 2f, getHeight() / 2f, text);
                continue;
            }
            c.save();
            c.translate(x, 0);
            if (i == at) { c.translate(panX + getWidth() / 2f, panY + getHeight() / 2f); c.scale(scale, scale); c.translate(-getWidth() / 2f, -getHeight() / 2f); }
            float s = Math.max(r.width() / b.getWidth(), r.height() / b.getHeight());        // the little previews have black bars; those fall outside
            int cw = Math.round(r.width() / s), ch = Math.round(r.height() / s), l = (b.getWidth() - cw) / 2, t = (b.getHeight() - ch) / 2;
            c.drawBitmap(b, new Rect(l, t, l + cw, t + ch), r, smooth);
            if (i == at && sharp != null) {
                RectF q = new RectF(r.left + sharpAt.left * r.width(), r.top + sharpAt.top * r.height(), r.left + sharpAt.right * r.width(), r.top + sharpAt.bottom * r.height());
                c.drawBitmap(sharp, null, q, smooth);
            }
            c.restore();
        }
    }

    private boolean near(Photo p) {
        List<Photo> l = photos;
        int i = at;
        for (int k = i - 1; l != null && k <= i + 1; k++) if (k >= 0 && k < l.size() && l.get(k) == p) return true;
        return false;
    }

    /** Reads the piece that is on screen from the full-size photo. */
    private void sharpen() {
        Photo p = photo();
        RectF r = place(p);
        if (r == null || engine.pictures == null || engine.pictures.get(p, Pictures.VIEW) == null) return;
        Bitmap have = engine.pictures.get(p, Pictures.VIEW);
        if (r.width() * scale <= have.getWidth() * 1.1f) { sharp = null; invalidate(); return; }
        int mine = ++wish, sw = getWidth();
        float w = r.width() * scale, h = r.height() * scale, left = getWidth() / 2f + panX - w / 2, top = getHeight() / 2f + panY - h / 2;
        RectF part = new RectF(Math.max(0, -left / w), Math.max(0, -top / h), Math.min(1, (getWidth() - left) / w), Math.min(1, (getHeight() - top) / h));
        Pictures s = engine.pictures;
        close.execute(() -> {
            if (mine != wish) return;
            try {
                if (openId != p.id) {
                    shut();
                    byte[] b = s.whole(p, () -> mine == wish);
                    if (b == null) return;
                    open = BitmapRegionDecoder.newInstance(b, 0, b.length, false);
                    openId = p.id;
                    openTurn = p.info.turn;
                }
                int fw = open.getWidth(), fh = open.getHeight();
                Matrix back = new Matrix(), on = Pictures.turn(openTurn);
                RectF unit = new RectF(0, 0, 1, 1);
                on.mapRect(unit);
                on.postTranslate(-unit.left, -unit.top);        // how the stored picture turns into the one you see, in parts of 1
                on.invert(back);
                RectF q = new RectF(part);
                back.mapRect(q);
                Rect px = new Rect(Math.max(0, Math.round(q.left * fw)), Math.max(0, Math.round(q.top * fh)), Math.min(fw, Math.round(q.right * fw)), Math.min(fh, Math.round(q.bottom * fh)));
                if (px.width() < 2 || px.height() < 2) return;
                BitmapFactory.Options o = new BitmapFactory.Options();
                o.inSampleSize = 1;
                o.inPreferredColorSpace = android.graphics.ColorSpace.get(android.graphics.ColorSpace.Named.SRGB);
                while (Math.max(px.width(), px.height()) / (o.inSampleSize * 2) >= Math.max(sw, getHeight())) o.inSampleSize *= 2;
                Bitmap piece = open.decodeRegion(px, o);
                if (piece == null) return;
                Matrix m = Pictures.turn(openTurn);
                Bitmap done = m.isIdentity() ? piece : Bitmap.createBitmap(piece, 0, 0, piece.getWidth(), piece.getHeight(), m, true);
                RectF is = new RectF((float) px.left / fw, (float) px.top / fh, (float) px.right / fw, (float) px.bottom / fh);
                on.mapRect(is);
                post(() -> { if (mine == wish && photo() == p) { sharp = done; sharpAt.set(is); invalidate(); } });
            } catch (java.io.IOException | RuntimeException | OutOfMemoryError e) { }       // then the one already on screen has to do
        });
    }
}
