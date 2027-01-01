package io.github.knaka94.darkslide;

import android.app.Dialog;
import android.content.Context;
import android.graphics.LinearGradient;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.content.res.ColorStateList;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** Nightchrome, as on the desktop: near-black glass and silver. Nothing beside a photo has a color of its own, except the red of the lens. */
final class Look {
    static final int VIEW = 0xff0c0c0d, PANE = 0xff151517, TEXT = 0xffdedfe3, DIM = 0xff9a9ca3, FAINT = 0xff85878e, BRIGHT = 0xfff4f5f7, SILVER = 0xffd3d6dc, INK = 0xff111113, RED = 0xffe31e24, WARN = 0xfff0b054;
    static final int BARE = 0, GLASS = 1, SHINY = 2, DANGER = 3, CHOSEN = 4;

    static int dp(Context c, float n) { return Math.round(n * c.getResources().getDisplayMetrics().density); }

    static TextView words(Context c, String text, float size, int color) {
        TextView t = new TextView(c);
        t.setText(text);
        t.setTextSize(size);
        t.setTextColor(color);
        t.setFontFeatureSettings("tnum");
        return t;
    }

    static TextView medium(TextView t) { t.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL)); return t; }

    /** Words in silver: bright where they begin and deeper towards the end. */
    static TextView silver(Context c, String text, float size) {
        TextView t = new TextView(c) {
            @Override protected void onLayout(boolean ch, int l, int tp, int r, int b) {
                super.onLayout(ch, l, tp, r, b);
                float w = getLayout() == null ? r - l : Math.max(1, getLayout().getLineWidth(0));
                boolean middle = (getGravity() & Gravity.HORIZONTAL_GRAVITY_MASK) == Gravity.CENTER_HORIZONTAL;
                float x = middle ? (r - l - w) / 2 : 0;
                getPaint().setShader(new LinearGradient(x, 0, x + w, 0, new int[] {0xffffffff, 0xffd6d9df, 0xff94979f}, new float[] {0, .4f, 1}, Shader.TileMode.CLAMP));
            }
        };
        t.setText(text);
        t.setTextSize(size);
        t.setTextColor(0xffffffff);
        return medium(t);
    }

    static GradientDrawable pane(Context c, int top, int bottom, float radius, int line) {
        GradientDrawable g = new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[] {top, bottom});
        g.setCornerRadius(dp(c, radius));
        if (line != 0) g.setStroke(Math.max(1, dp(c, .8f)), line);
        return g;
    }

    static TextView button(Context c, String text, int style, View.OnClickListener tap) {
        TextView b = medium(words(c, text, 15, TEXT));
        b.setGravity(Gravity.CENTER);
        b.setMinHeight(dp(c, 48));
        b.setPadding(dp(c, 16), dp(c, 6), dp(c, 16), dp(c, 6));
        b.setOnClickListener(tap);
        b.setAccessibilityDelegate(new View.AccessibilityDelegate() {
            @Override public void onInitializeAccessibilityNodeInfo(View v, android.view.accessibility.AccessibilityNodeInfo i) { super.onInitializeAccessibilityNodeInfo(v, i); i.setClassName("android.widget.Button"); i.setSelected(v.isSelected()); }
        });
        style(b, style);
        return b;
    }

    static void style(TextView b, int style) {
        Context c = b.getContext();
        GradientDrawable g;
        switch (style) {
            case SHINY: g = pane(c, 0xfff7f8f9, 0xffbfc2c9, 10, 0); b.setTextColor(INK); break;
            case DANGER: g = pane(c, 0xff4c1619, 0xff2f0d0f, 10, 0x8cc93a3e); b.setTextColor(0xffefb9b9); break;
            case GLASS: g = pane(c, 0xff313136, 0xff212124, 10, 0x33ffffff); b.setTextColor(TEXT); break;
            case CHOSEN: g = pane(c, 0xff3b3b41, 0xff2a2a2e, 10, 0x80ffffff); b.setTextColor(0xffffffff); break;
            default: g = pane(c, 0, 0, 10, 0); b.setTextColor(DIM);
        }
        b.setBackground(new RippleDrawable(ColorStateList.valueOf(style == SHINY ? 0x33000000 : 0x26ffffff), g, pane(c, 0xffffffff, 0xffffffff, 10, 0)));
    }

    static LinearLayout.LayoutParams at(int w, int h, float weight) { return new LinearLayout.LayoutParams(w, h, weight); }

    /** A card of glass at the bottom that asks something. */
    static final class Sheet {
        final Dialog dialog;
        final LinearLayout body;
        private final Context c;

        Sheet(Context c, String title, String text) {
            this.c = c;
            dialog = new Dialog(c);
            dialog.requestWindowFeature(Window.FEATURE_NO_TITLE);
            body = new LinearLayout(c);
            body.setOrientation(LinearLayout.VERTICAL);
            body.setPadding(dp(c, 20), dp(c, 20), dp(c, 20), dp(c, 14));
            ScrollView all = new ScrollView(c);
            all.setBackground(pane(c, 0xff232427, 0xff0d0d0e, 18, 0x4dffffff));
            all.addView(body);
            dialog.setContentView(all);
            TextView t = silver(c, title, 19);
            t.setAccessibilityHeading(true);
            body.addView(t);
            if (text != null) say(text, DIM);
            Window w = dialog.getWindow();
            w.setBackgroundDrawable(new ColorDrawable(0));
            w.setGravity(Gravity.BOTTOM);
            w.setDimAmount(.6f);
            int wide = c.getResources().getDisplayMetrics().widthPixels;
            w.setLayout(Math.min(wide - dp(c, 20), dp(c, 460)), ViewGroup.LayoutParams.WRAP_CONTENT);
            w.getAttributes().y = dp(c, 12);
        }

        Sheet say(String text, int color) {
            TextView t = words(c, text, 15, color);
            t.setLineSpacing(0, 1.15f);
            LinearLayout.LayoutParams p = at(-1, -2, 0);
            p.topMargin = dp(c, 10);
            body.addView(t, p);
            return this;
        }

        Sheet button(String text, int style, Runnable then) {
            TextView b = Look.button(c, text, style, v -> { dialog.dismiss(); if (then != null) then.run(); });
            LinearLayout.LayoutParams p = at(-1, -2, 0);
            p.topMargin = dp(c, body.getChildCount() < 3 ? 18 : 8);
            body.addView(b, p);
            return this;
        }

        void show() { dialog.show(); }
    }

    static TextView oneLine(TextView t) { t.setSingleLine(true); t.setEllipsize(TextUtils.TruncateAt.END); return t; }
}
