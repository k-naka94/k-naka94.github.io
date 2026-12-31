package io.github.knaka94.goodlies;

import android.content.Context;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Shader;

/** The app's windsock and weather colors, for the locked screen. The windsock is seen from above, and up is toward the green. */
final class Weather {

    private static final int[][] TEMPS = { { 30, 126, 194, 255 }, { 48, 160, 220, 246 }, { 64, 190, 236, 206 }, { 76, 246, 220, 138 }, { 88, 255, 178, 92 }, { 100, 255, 132, 84 } };
    private static final int[][] WINDS = { { 3, 224, 234, 229 }, { 6, 147, 219, 172 }, { 11, 244, 214, 132 }, { 17, 255, 168, 88 }, { 25, 255, 122, 92 } };
    private static boolean light; // a light notification needs the same colors a good deal darker to be read

    private Weather() {}

    static int temperature(double degrees) {
        return ink(degrees, TEMPS);
    }

    static int wind(double mph) {
        return ink(mph, WINDS);
    }

    private static int ink(double v, int[][] stops) {
        int i = 1;
        while (i < stops.length - 1 && v > stops[i][0]) i++;
        int[] a = stops[i - 1], b = stops[i];
        double k = Math.min(Math.max((v - a[0]) / (b[0] - a[0]), 0), 1), dim = light ? .55 : 1;
        int out = 0xFF;
        for (int j = 1; j < 4; j++) out = (out << 8) | (int) Math.round((a[j] + (b[j] - a[j]) * k) * dim);
        return out;
    }

    static void look(Context context) {
        light = (context.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) != Configuration.UI_MODE_NIGHT_YES;
    }

    static Bitmap sock(Context context, int turn, double mph) {
        float size = 64 * context.getResources().getDisplayMetrics().density, mid = size / 2, length = size * (float) (.42 + .32 * Math.sqrt(Math.min(mph / 18, 1))), wide = size * .15f;
        Bitmap picture = Bitmap.createBitmap(Math.round(size), Math.round(size), Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(picture);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setColor(0xFF123524);
        c.drawCircle(mid, mid, mid, p);
        c.rotate(turn, mid, mid);
        for (int i = 0; i < 5; i++) {
            p.setColor(i % 2 == 0 ? 0xFFEEB13F : 0xFFFBF6E8);
            c.drawPath(band(mid, length, wide, i / 5f, (i + 1) / 5f), p);
        }
        p.setShader(new LinearGradient(mid - wide, 0, mid + wide, 0, new int[] { 0x66FFFFFF, 0x00FFFFFF, 0x52000000 }, null, Shader.TileMode.CLAMP));
        c.drawPath(band(mid, length, wide, 0, 1), p);
        p.setShader(null);
        p.setColor(0xFFFFFFFF);
        c.drawPath(band(mid, length, wide, 0, .06f), p);
        return picture;
    }

    /** One stripe: wide at the mouth, narrow at the tail. */
    private static Path band(float mid, float length, float wide, float from, float to) {
        float bottom = mid + length / 2, a = wide * (1 - .5f * from), b = wide * (1 - .5f * to);
        Path s = new Path();
        s.moveTo(mid - a, bottom - length * from);
        s.lineTo(mid - b, bottom - length * to);
        s.lineTo(mid + b, bottom - length * to);
        s.lineTo(mid + a, bottom - length * from);
        s.close();
        return s;
    }
}
