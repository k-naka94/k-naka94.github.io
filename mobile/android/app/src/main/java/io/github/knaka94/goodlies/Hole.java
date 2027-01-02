package io.github.knaka94.goodlies;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * The hole you are playing, sent over by the app when it opens. The web part of the app sleeps while the phone is
 * locked, so the distances are worked out here instead, with the same math as core.js. If that changes, change this.
 */
class Hole {

    static class Numbers {

        int center, front, back; // yards with wind, air and slope already in, or plain feet once you are on the green
        boolean onGreen;
        String wind;
        int turn; // which way it blows on this shot, in degrees clockwise from the green, in steps so a few feet never redraws it
    }

    private static final double YARD = 1.0936133, RAD = Math.PI / 180, EARTH = 6378137;

    final String round, course, tee, score;
    final int hole, par, card, temp;
    final boolean still; // no GPS to follow: couch mode, or a round from the mat
    final double[] ll, mid, at;
    final double[][] green;
    final double windSpeed;
    private final double air, from, tail; // tail: how much a mile an hour behind you helps, as a share of the shot. It depends on how far you hit it
    private double hx, hy, hs; // the ground around the hole: heights on a grid, in quarter feet, two letters a square, the first row furthest south
    private int hw, hh;
    private String hills = "";

    Hole(String text) throws JSONException {
        JSONObject j = new JSONObject(text);
        round = j.getString("round");
        course = j.getString("course");
        tee = j.getString("tee");
        score = j.getString("score");
        hole = j.getInt("hole");
        par = j.getInt("par");
        card = j.getInt("card");
        temp = j.getInt("temp");
        still = j.optBoolean("still");
        ll = point(j.getJSONArray("ll"));
        mid = point(j.getJSONArray("mid"));
        at = j.isNull("at") ? null : point(j.getJSONArray("at"));
        JSONArray g = j.getJSONArray("green");
        green = new double[g.length()][];
        for (int i = 0; i < green.length; i++) green[i] = point(g.getJSONArray(i));
        air = j.getDouble("air");
        windSpeed = j.getDouble("wind");
        tail = j.optDouble("tail", .0055);
        from = j.getDouble("from");
        JSONObject z = j.optJSONObject("hills");
        if (z == null) return;
        hx = z.getDouble("x");
        hy = z.getDouble("y");
        hs = z.getDouble("s");
        hw = z.getInt("w");
        hh = z.getInt("h");
        if (hw > 1 && hh > 1 && z.getString("d").length() >= hw * hh * 2) hills = z.getString("d");
    }

    private double square(int i, int j) {
        int n = (j * hw + i) * 2;
        return ((hills.charAt(n) - 35) * 90 + hills.charAt(n + 1) - 35) / 4.0;
    }

    private double feet(double[] p) {
        if (hills.isEmpty()) return 0;
        double a = Math.min(Math.max((p[0] - hx) / hs, 0), hw - 1.001), b = Math.min(Math.max((p[1] - hy) / hs, 0), hh - 1.001);
        int i = (int) a, j = (int) b;
        double f = a - i, g = b - j;
        return (square(i, j) * (1 - f) + square(i + 1, j) * f) * (1 - g) + (square(i, j + 1) * (1 - f) + square(i + 1, j + 1) * f) * g;
    }

    private static double[] point(JSONArray a) throws JSONException {
        return new double[] { a.getDouble(0), a.getDouble(1) };
    }

    double[] spot(double latitude, double longitude) {
        double k = Math.cos(ll[0] * RAD);
        return new double[] { (longitude - ll[1]) * RAD * EARTH * k, north(latitude, k) - north(ll[0], k) };
    }

    private static double north(double a, double k) {
        return Math.log(Math.tan(Math.PI / 4 + a * RAD / 2)) * EARTH * k;
    }

    Numbers numbers(double[] p) {
        double d = yards(p, mid), b = (Math.toDegrees(Math.atan2(mid[0] - p[0], mid[1] - p[1])) + 360) % 360;
        double dx = mid[0] - p[0], dy = mid[1] - p[1];
        List<Double> hits = new ArrayList<>(); // where your line to the middle crosses the edge of the green
        for (int i = 0; i < green.length; i++) {
            double[] a = green[i], c = green[(i + 1) % green.length];
            double ex = c[0] - a[0], ey = c[1] - a[1], den = dx * ey - dy * ex;
            if (den == 0) continue;
            double s = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / den, u = ((a[0] - p[0]) * dy - (a[1] - p[1]) * dx) / den;
            if (u >= 0 && u <= 1 && s > 0) hits.add(s);
        }
        double front = hits.size() > 1 ? d * Collections.min(hits) : Math.max(0, d - 12);
        double back = hits.isEmpty() ? d + 12 : d * Collections.max(hits);
        double head = windSpeed * Math.cos((from - b) * RAD), carry = air * (head > 0 ? 1 - .0068 * head : 1 - tail * head);
        double up = (feet(mid) - feet(p)) / 3; // a yard up plays a yard longer
        Numbers n = new Numbers();
        n.onGreen = inside(p);
        n.center = n.onGreen ? (int) Math.round(d * 3) : plays(d / carry + up);
        n.front = plays(front / carry + up);
        n.back = plays(back / carry + up);
        String way = head > windSpeed * .5 ? "into you" : head < -windSpeed * .5 ? "helping" : "across";
        n.wind = windSpeed < 3 ? "Calm" : String.format(Locale.US, "%d mph %s", Math.round(windSpeed), way);
        n.turn = (int) Math.round(((from + 180 - b + 720) % 360) / 15) * 15 % 360;
        return n;
    }

    private static int plays(double yards) {
        return Math.max(1, (int) Math.round(yards));
    }

    static double yards(double[] a, double[] b) {
        return Math.hypot(a[0] - b[0], a[1] - b[1]) * YARD;
    }

    private boolean inside(double[] p) {
        boolean r = false;
        for (int i = 0; i < green.length; i++) {
            double[] a = green[i], b = green[(i + 1) % green.length];
            if ((a[1] > p[1]) != (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) r = !r;
        }
        return r;
    }
}
