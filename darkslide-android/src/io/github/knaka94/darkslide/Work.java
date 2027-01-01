package io.github.knaka94.darkslide;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.IBinder;
import android.os.PowerManager;

/** Keeps an import or clearing going while the screen is off or another app is open. It runs only as long as that takes. */
public final class Work extends Service {
    private static Work running;
    private PowerManager.WakeLock awake;
    private long last;

    static void start(Engine e) {
        try { e.context.startForegroundService(new Intent(e.context, Work.class)); } catch (RuntimeException notNow) { }       // it still works while the app is open
    }

    static void show(Engine e) { if (running != null && e.busy()) running.draw(e, false); }
    static void stop() { if (running != null) running.stopSelf(); }

    @Override public int onStartCommand(Intent intent, int flags, int id) {
        running = this;
        Engine e = ((App) getApplication()).engine();
        getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel("work", "Importing", NotificationManager.IMPORTANCE_LOW));
        draw(e, true);
        if (awake == null) {
            awake = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "darkslide:work");
            awake.acquire(3 * 60 * 60 * 1000L);
        }
        if (!e.busy()) stopSelf();              // it was done before this even started
        return START_NOT_STICKY;
    }

    private void draw(Engine e, boolean first) {
        long now = System.currentTimeMillis();
        if (!first && now - last < 700) return;
        last = now;
        Notification n = new Notification.Builder(this, "work").setSmallIcon(R.drawable.icon_line)
            .setContentTitle(e.clearing ? "Deleting" : "Importing").setContentText(Engine.number(e.doneCount) + " of " + Engine.number(e.busyCount))
            .setProgress(1000, Math.round(e.part * 1000), false).setOngoing(true).setOnlyAlertOnce(true).setColor(0xffe31e24)
            .setContentIntent(PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE)).build();
        if (first) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC); else getSystemService(NotificationManager.class).notify(1, n);
    }

    public void onTimeout(int id, int type) { stopSelf(); }

    @Override public void onDestroy() {
        if (awake != null && awake.isHeld()) awake.release();
        running = null;
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent i) { return null; }
}
