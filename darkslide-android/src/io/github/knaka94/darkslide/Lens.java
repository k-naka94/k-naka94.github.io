package io.github.knaka94.darkslide;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.RadialGradient;
import android.graphics.Shader;
import android.view.View;

/** The lens from the icon, in a dark red glow, breathing while it waits. */
final class Lens extends View {
    private final Paint ring = new Paint(Paint.ANTI_ALIAS_FLAG), glass = new Paint(Paint.ANTI_ALIAS_FLAG), edge = new Paint(Paint.ANTI_ALIAS_FLAG), glow = new Paint(), dot = new Paint(Paint.ANTI_ALIAS_FLAG), halo = new Paint(Paint.ANTI_ALIAS_FLAG);
    private ValueAnimator breath;
    private float light = 1, part = -1;
    private boolean trouble;

    Lens(Context c) {
        super(c);
        setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
        ring.setStyle(Paint.Style.STROKE);
        edge.setStyle(Paint.Style.STROKE);
        edge.setColor(0x26ffffff);
    }

    /** part: how far along, or -1 while just waiting. */
    void set(boolean trouble, float part) { this.trouble = trouble; this.part = part; invalidate(); }

    @Override protected void onSizeChanged(int w, int h, int ow, int oh) {
        float x = w / 2f, y = h / 2f, r = Math.min(w, h) / 2f, d = getResources().getDisplayMetrics().density;
        glow.setShader(new RadialGradient(x, y, Math.max(1, r), new int[] {0xa6b0151b, 0x668a0f14, 0x2e5a0a0e, 0}, new float[] {0, .35f, .68f, 1}, Shader.TileMode.CLAMP));
        ring.setShader(new LinearGradient(0, y - r * .36f, 0, y + r * .36f, new int[] {0xffffffff, 0xffd6d9df, 0xff83868f}, null, Shader.TileMode.CLAMP));
        glass.setShader(new LinearGradient(0, y - r * .26f, 0, y + r * .26f, 0xff2c2d31, 0xff0a0a0b, Shader.TileMode.CLAMP));
        halo.setShader(new RadialGradient(x, y, Math.max(1, r * .2f), 0x99e31e24, 0x00e31e24, Shader.TileMode.CLAMP));
        ring.setStrokeWidth(3.2f * d);
        edge.setStrokeWidth(d);
    }

    @Override protected void onDraw(Canvas c) {
        float x = getWidth() / 2f, y = getHeight() / 2f, r = Math.min(getWidth(), getHeight()) / 2f;
        glow.setAlpha(Math.round(150 + 105 * light));
        c.drawCircle(x, y, r, glow);
        c.drawCircle(x, y, r * .26f, glass);
        c.drawCircle(x, y, r * .26f, edge);
        ring.setAlpha(part < 0 ? 255 : 70);
        c.drawCircle(x, y, r * .36f, ring);
        ring.setAlpha(255);
        if (part >= 0) c.drawArc(x - r * .36f, y - r * .36f, x + r * .36f, y + r * .36f, -90, 360 * part, false, ring);
        halo.setAlpha(Math.round(255 * light));
        if (!trouble) c.drawCircle(x, y, r * .2f, halo);
        dot.setColor(trouble ? Look.WARN : Look.RED);
        dot.setAlpha(Math.round(255 * (.35f + .65f * light)));
        c.drawCircle(x, y, r * .065f, dot);
    }

    private void breathe(boolean on) {
        if (on == (breath != null)) return;
        if (!on) { breath.cancel(); breath = null; return; }
        breath = ValueAnimator.ofFloat(1, .15f);
        breath.setDuration(1300);
        breath.setRepeatCount(ValueAnimator.INFINITE);
        breath.setRepeatMode(ValueAnimator.REVERSE);
        breath.addUpdateListener(a -> { light = (Float) a.getAnimatedValue(); invalidate(); });
        breath.start();
    }

    @Override public void onVisibilityAggregated(boolean seen) { super.onVisibilityAggregated(seen); breathe(seen); }
}
