package io.github.knaka94.goodlies;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.graphics.Typeface;
import android.location.Location;
import android.location.LocationManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.SystemClock;
import android.service.notification.StatusBarNotification;
import android.text.SpannableStringBuilder;
import android.text.Spanned;
import android.text.style.ForegroundColorSpan;
import android.text.style.StyleSpan;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;
import androidx.core.location.LocationListenerCompat;
import androidx.core.location.LocationManagerCompat;
import androidx.core.location.LocationRequestCompat;
import org.json.JSONException;

/** Follows you with GPS while a round is on, and keeps the distances on the locked screen. */
public class YardageService extends Service implements LocationListenerCompat {

    static volatile String clearedRound = ""; // you swiped it away, so it stays away for that round
    static volatile String why = ""; // if it is not showing, the reason, for the profile page
    static final String SWIPED = "You swiped it away. Turn this off and on to bring it back";
    private static boolean starting, unwanted; // Android closes the whole app if a service is stopped before it has shown its note, so stopping waits for that
    private static final String CHANNEL = "yardages", CLEAR = "clear";
    private static final int NOTE = 18, STILL = 20; // apart, so stopping one never takes the other down with it
    private static final long MINUTE = 60_000;

    private final Handler clock = new Handler(Looper.getMainLooper());
    private LocationManager places;
    private Hole hole;
    private double[] here;
    private Location resting;
    private long moved, asked;
    private boolean following;
    private String shown = "";

    static boolean canLocate(Context c) {
        return ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        places = (LocationManager) getSystemService(LOCATION_SERVICE);
        channel(this);
    }

    private static void channel(Context context) {
        NotificationChannel c = new NotificationChannel(CHANNEL, "Yardages during a round", NotificationManager.IMPORTANCE_DEFAULT);
        c.setSound(null, null);
        c.enableVibration(false);
        c.setShowBadge(false);
        c.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        context.getSystemService(NotificationManager.class).createNotificationChannel(c);
    }

    static void follow(Context context, String hole) {
        synchronized (YardageService.class) {
            starting = true;
            unwanted = false;
        }
        try {
            ContextCompat.startForegroundService(context, new Intent(context, YardageService.class).putExtra("hole", hole));
        } catch (RuntimeException e) {
            started();
            throw e;
        }
    }

    private static boolean started() { // true if it was called off in the meantime
        synchronized (YardageService.class) {
            boolean off = unwanted;
            starting = unwanted = false;
            return off;
        }
    }

    private static void stop(Context context) {
        synchronized (YardageService.class) {
            if (starting) {
                unwanted = true;
                return;
            }
        }
        context.stopService(new Intent(context, YardageService.class));
    }

    /** No GPS to follow, so it only shows the spot where you left the ball. Android takes it down after an hour. */
    @SuppressWarnings("MissingPermission")
    static void still(Context context, Hole hole) {
        stop(context);
        if (hole.round.equals(clearedRound)) return;
        channel(context);
        context.getSystemService(NotificationManager.class).notify(STILL, draw(context, hole, hole.at).setTimeoutAfter(60 * MINUTE).build());
    }

    static void clear(Context context) {
        stop(context);
        why = "";
        context.getSystemService(NotificationManager.class).cancel(STILL);
    }

    static boolean showing(Context context) {
        for (StatusBarNotification n : context.getSystemService(NotificationManager.class).getActiveNotifications()) if (n.getId() == NOTE || n.getId() == STILL) return true;
        return false;
    }

    /** What it looks like, without going to a course. Android takes it down by itself. */
    @SuppressWarnings("MissingPermission")
    static void example(Context context, Hole hole) {
        channel(context);
        context.getSystemService(NotificationManager.class).notify(NOTE + 1, draw(context, hole, hole.at).setOngoing(false).setTimeoutAfter(80_000).build());
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int id) {
        if (intent != null && CLEAR.equals(intent.getAction())) {
            if (intent.hasExtra("round")) {
                clearedRound = intent.getStringExtra("round");
                why = SWIPED;
            }
            stopSelf();
            return START_NOT_STICKY;
        }
        Hole next = null;
        try {
            if (intent != null) next = new Hole(intent.getStringExtra("hole"));
        } catch (JSONException | NullPointerException e) {
            // shown as an empty note below, then closed
        }
        if (next != null && (hole == null || !hole.round.equals(next.round))) {
            here = null;
            moved = SystemClock.elapsedRealtime();
        }
        if (next != null) hole = next;
        asked = SystemClock.elapsedRealtime();
        try { // Android wants to see the note within seconds of being asked, whatever happens next
            ServiceCompat.startForeground(this, NOTE, note(), Build.VERSION.SDK_INT >= 29 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION : 0);
        } catch (RuntimeException e) {
            started();
            stopSelf();
            return START_NOT_STICKY;
        }
        if (started() || hole == null || hole.round.equals(clearedRound) || !canLocate(this)) {
            stopSelf();
            return START_NOT_STICKY;
        }
        follow();
        return START_NOT_STICKY;
    }

    @SuppressWarnings("MissingPermission")
    private void follow() {
        if (following) return;
        following = true;
        getSystemService(NotificationManager.class).cancel(STILL);
        String by = Build.VERSION.SDK_INT >= 31 && places.hasProvider(LocationManager.FUSED_PROVIDER) ? LocationManager.FUSED_PROVIDER : LocationManager.GPS_PROVIDER;
        LocationRequestCompat every = new LocationRequestCompat.Builder(3000).setMinUpdateDistanceMeters(3).setQuality(LocationRequestCompat.QUALITY_HIGH_ACCURACY).build();
        try {
            LocationManagerCompat.requestLocationUpdates(places, by, every, this, Looper.getMainLooper());
        } catch (IllegalArgumentException e) { // no GPS in this device
            stopSelf();
            return;
        }
        clock.postDelayed(this::check, 2 * MINUTE);
    }

    /** Every two minutes: still playing? */
    private void check() {
        long now = SystemClock.elapsedRealtime();
        if (now - moved > 75 * MINUTE || now - asked > 360 * MINUTE) stopSelf();
        else clock.postDelayed(this::check, 2 * MINUTE);
    }

    @Override
    public void onLocationChanged(Location fix) {
        if (hole == null || !fix.hasAccuracy() || fix.getAccuracy() > 40) return;
        if (resting == null || fix.distanceTo(resting) > 40) {
            resting = fix;
            moved = SystemClock.elapsedRealtime();
        }
        double[] spot = hole.spot(fix.getLatitude(), fix.getLongitude());
        if (Hole.yards(spot, new double[] { 0, 0 }) > 4400) { // you have left the course
            stopSelf();
            return;
        }
        here = spot;
        Hole.Numbers n = hole.numbers(here);
        String now = n.center + " " + n.front + " " + n.back + n.onGreen + n.wind + n.turn;
        if (now.equals(shown)) return;
        shown = now;
        getSystemService(NotificationManager.class).notify(NOTE, note());
    }

    private Notification note() {
        return draw(this, hole, here != null || hole == null ? here : hole.at).build();
    }

    private static NotificationCompat.Builder draw(Context context, Hole hole, double[] p) {
        NotificationCompat.Builder b = new NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_flag)
            .setColor(0xFFC9952F)
            .setCategory(NotificationCompat.CATEGORY_NAVIGATION)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setShowWhen(false)
            .setRequestPromotedOngoing(true) // Android 16 and up keep it at the top of the locked screen, with the number by the clock
            .setContentIntent(PendingIntent.getActivity(context, 0, new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE))
            .setDeleteIntent(PendingIntent.getService(context, 1, new Intent(context, YardageService.class).setAction(CLEAR).putExtra("round", hole == null ? "" : hole.round), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        if (hole == null || p == null) return b.setContentTitle("Finding your yardages");
        Hole.Numbers n = hole.numbers(p);
        String title = n.center + (n.onGreen ? " feet to center" : " to center"), sides = n.onGreen ? "On the green" : "Front " + n.front + "   Back " + n.back;
        Weather.look(context);
        SpannableStringBuilder rest = new SpannableStringBuilder(sides + "\n");
        color(rest, hole.temp + "°", Weather.temperature(hole.temp));
        rest.append("    ");
        color(rest, n.wind, Weather.wind(hole.windSpeed));
        rest.append("    ").append(hole.tee.isEmpty() ? "" : hole.tee + " ").append(String.valueOf(hole.card));
        return b
            .setContentTitle(title)
            .setContentText(sides)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(rest))
            .setLargeIcon(Weather.sock(context, n.turn, hole.windSpeed))
            .setSubText("Hole " + hole.hole + ", par " + hole.par + ", " + (hole.score.equals("E") ? "even" : hole.score))
            .setShortCriticalText(String.valueOf(n.center));
    }

    private static void color(SpannableStringBuilder to, String text, int ink) {
        int at = to.length();
        to.append(text);
        to.setSpan(new ForegroundColorSpan(ink), at, to.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        to.setSpan(new StyleSpan(Typeface.BOLD), at, to.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
    }

    @Override
    public void onTaskRemoved(Intent root) {
        stopSelf(); // the app was closed for good
    }

    @Override
    public void onDestroy() {
        clock.removeCallbacksAndMessages(null);
        if (following) LocationManagerCompat.removeUpdates(places, this);
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
