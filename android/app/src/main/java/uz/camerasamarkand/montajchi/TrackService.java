package uz.camerasamarkand.montajchi;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.media.AudioManager;
import android.media.ToneGenerator;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;

import org.json.JSONObject;

import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Ish vaqtida doimiy ishlaydigan xizmat:
 * joylashuv nuqtalari, har daqiqada «tirik signal», GPS o'chirilishini darhol aniqlash va ogohlantirish,
 * soxta GPS, oflayn navbat va serverga yuborish. Ish vaqti tugashi bilan o'zi to'xtaydi.
 */
public class TrackService extends Service {
    static final String CH_TRACK = "track", CH_ALERT = "alert2";
    static final int N_TRACK = 1, N_GPS = 2;
    private static final long MIN = 60_000;

    static volatile boolean running;
    static volatile Location lastFix;
    static volatile long lastSyncOk, lastSyncTry;
    static volatile String lastError;

    private static final ExecutorService IO = Executors.newSingleThreadExecutor();
    private static final Object SYNC_LOCK = new Object();

    private Handler h;
    private LocationManager lm;
    private PowerManager.WakeLock wl;
    private TextToSpeech tts;
    private boolean ttsReady, listening;
    private long lastGpsFix, lastTick, lastStatusSent, gpsOffSince;
    private int warnCount;

    // ---------- ishga tushirish ----------
    static void start(Context c) {
        Store st = Store.get(c);
        if (!st.loggedIn()) return;
        if (!Sched.inWindow(st, st.now())) { Sched.alarmAt(c, Sched.nextStart(st, st.now())); return; }
        Intent i = new Intent(c, TrackService.class);
        try {
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
        } catch (Exception e) {
            // fonda ishga tushirish taqiqlangan holat: bir daqiqadan keyin budilnik bilan qayta urinamiz
            Sched.alarmAt(c, st.now() + MIN);
        }
    }

    static void stop(Context c) {
        c.stopService(new Intent(c, TrackService.class));
        Sched.cancel(c);
    }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public void onCreate() {
        super.onCreate();
        h = new Handler(Looper.getMainLooper());
        lm = (LocationManager) getSystemService(LOCATION_SERVICE);
        channels(this);
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        Store st = Store.get(this);
        Notification n = trackNotif("Kuzatuv yoqilgan", "Ish vaqti tugaguncha ishlaydi");
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(N_TRACK, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
            else startForeground(N_TRACK, n);
        } catch (Exception e) {
            // joylashuv ruxsati yo'q bo'lsa Android 14+ xizmatni ochishga yo'l qo'ymaydi
            Sched.alarmAt(this, st.now() + 5 * MIN);
            stopSelf();
            return START_NOT_STICKY;
        }
        if (!st.loggedIn() || !Sched.inWindow(st, st.now())) { finishDay(); return START_NOT_STICKY; }
        if (!running) {
            running = true;
            if (intent == null) st.event(st.now(), "boot", "restart"); // tizim xizmatni qayta tikladi
            acquireWake();
            listen();
            registerReceiver(providers, new IntentFilter(LocationManager.PROVIDERS_CHANGED_ACTION));
            tts = new TextToSpeech(this, s -> ttsReady = s == TextToSpeech.SUCCESS);
            h.post(tick);
        }
        // nazoratchi budilnik: xizmat o'ldirilsa 10 daqiqada qayta tiklanadi
        Sched.alarmAt(this, st.now() + 10 * MIN);
        return START_STICKY;
    }

    @Override public void onDestroy() {
        running = false;
        h.removeCallbacksAndMessages(null);
        try { unregisterReceiver(providers); } catch (Exception ignored) { }
        unlisten();
        if (wl != null && wl.isHeld()) wl.release();
        if (tts != null) tts.shutdown();
        super.onDestroy();
    }

    /** Ish vaqti tugadi: oxirgi ma'lumotni yuborib, keyingi ish kunigacha uxlaydi. */
    private void finishDay() {
        Store st = Store.get(this);
        if (st.loggedIn()) Sched.alarmAt(this, Sched.nextStart(st, st.now()));
        IO.execute(() -> sync(this));
        cancelGpsAlert();
        if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE); else stopForeground(true);
        stopSelf();
    }

    @SuppressLint("WakelockTimeout")
    private void acquireWake() {
        // telefon cho'ntakda uzoq turganda ham har daqiqada signal yuborilishi uchun (Doze)
        Store st = Store.get(this);
        long ms = Math.max(MIN, Sched.windowEnd(st, st.now()) - st.now() + 5 * MIN);
        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
        wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "montajchi:track");
        wl.acquire(ms);
    }

    // ---------- joylashuv ----------
    @SuppressLint("MissingPermission")
    private void listen() {
        if (listening || !Phone.fine(this)) return;
        try {
            if (lm.isProviderEnabled(LocationManager.GPS_PROVIDER)) lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, 20_000, 0, gpsL, Looper.getMainLooper());
            if (lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) lm.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 60_000, 0, netL, Looper.getMainLooper());
            listening = true;
        } catch (Exception ignored) { }
    }

    private void unlisten() {
        try { lm.removeUpdates(gpsL); lm.removeUpdates(netL); } catch (Exception ignored) { }
        listening = false;
    }

    private final LocationListener gpsL = new L(true), netL = new L(false);

    private class L implements LocationListener {
        final boolean gps;
        L(boolean g) { gps = g; }
        @Override public void onLocationChanged(Location l) { onFix(l, gps); }
        @Override public void onProviderEnabled(String p) { }
        @Override public void onProviderDisabled(String p) { }
        @Override public void onStatusChanged(String p, int s, Bundle b) { }
    }

    private void onFix(Location l, boolean gps) {
        Store st = Store.get(this);
        long now = st.now();
        boolean mock = Build.VERSION.SDK_INT >= 31 ? l.isMock() : l.isFromMockProvider();
        if (mock) {
            long day = now / 86_400_000L;
            if (st.prefs().getLong("mockDay", 0) != day) {
                st.prefs().edit().putLong("mockDay", day).apply();
                st.event(now, "mock", l.getProvider());
            }
        }
        if (gps) lastGpsFix = now;
        else if (now - lastGpsFix < 90_000) return; // GPS ishlayapti: tarmoq nuqtasi kerak emas
        if (!gps && l.getAccuracy() > 500) return;
        lastFix = l;
        if (!Sched.inWindow(st, now)) return;
        long lastTs = st.prefs().getLong("lastPointTs", 0);
        float[] d = new float[1];
        Location.distanceBetween(st.prefs().getFloat("lastLat", 0), st.prefs().getFloat("lastLng", 0), l.getLatitude(), l.getLongitude(), d);
        // harakatda: 20 m dan; turganda: kamida 2 daqiqada bir nuqta
        if (d[0] >= 20 || now - lastTs >= 110_000) {
            st.point(now, l.getLatitude(), l.getLongitude(), l.getAccuracy(), l.hasSpeed() ? l.getSpeed() : -1, mock);
        }
    }

    // ---------- GPS o'chirilishi ----------
    private final BroadcastReceiver providers = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) { checkGps(); }
    };

    private void checkGps() {
        Store st = Store.get(this);
        boolean on = Phone.gpsOn(this);
        boolean was = st.prefs().getBoolean("gpsOn", true);
        long now = st.now();
        if (was && !on) {
            st.event(now, "gps_off", null);
            st.prefs().edit().putBoolean("gpsOn", false).apply();
            gpsOffSince = now; warnCount = 0;
            unlisten();
            gpsAlert();
            IO.execute(() -> sync(this)); // rahbarga darhol
        } else if (!was && on) {
            st.event(now, "gps_on", null);
            st.prefs().edit().putBoolean("gpsOn", true).apply();
            cancelGpsAlert();
            listen();
            IO.execute(() -> sync(this));
        } else if (on && !listening) listen();
    }

    private void gpsAlert() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        PendingIntent pi = PendingIntent.getActivity(this, 2, new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification n = builder(CH_ALERT)
                .setSmallIcon(R.drawable.ic_stat)
                .setContentTitle("GPS'ni yoqing!")
                .setContentText("Ish vaqtida GPS o'chirildi. Rahbarga xabar yuborildi.")
                .setContentIntent(pi).setOngoing(true).setCategory(Notification.CATEGORY_ALARM)
                .build();
        nm.notify(N_GPS, n);
        beep();
    }

    private void cancelGpsAlert() {
        ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).cancel(N_GPS);
    }

    private void beep() {
        try {
            ToneGenerator tg = new ToneGenerator(AudioManager.STREAM_ALARM, 100);
            tg.startTone(ToneGenerator.TONE_CDMA_ALERT_CALL_GUARD, 1200);
            h.postDelayed(tg::release, 1500);
        } catch (Exception ignored) { }
        try {
            Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
            v.vibrate(VibrationEffect.createWaveform(new long[]{0, 500, 250, 500, 250, 800}, -1));
        } catch (Exception ignored) { }
        h.postDelayed(this::speak, 1600);
    }

    private void speak() {
        if (!ttsReady || tts == null) return;
        // o'zbek ovozi odatda yo'q: turkcha ovoz lotin yozuvini yaxshi o'qiydi, bo'lmasa ruscha
        String text = "Je Pe Es ni yoqing!";
        int r = tts.setLanguage(new Locale("tr"));
        if (r < 0) { r = tts.setLanguage(new Locale("ru")); text = "Включите Джи Пи Эс!"; }
        if (r < 0) return;
        Bundle p = new Bundle();
        p.putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, AudioManager.STREAM_ALARM);
        tts.speak(text, TextToSpeech.QUEUE_FLUSH, p, "gps");
    }

    // ---------- har daqiqalik ish ----------
    private final Runnable tick = new Runnable() {
        @Override public void run() {
            if (!running) return;
            try { doTick(); } catch (Exception ignored) { }
            if (running) h.postDelayed(this, MIN);
        }
    };

    private void doTick() {
        Store st = Store.get(this);
        long now = st.now();
        if (!st.loggedIn() || !Sched.inWindow(st, now)) { finishDay(); return; }
        lastTick = now;
        boolean gps = Phone.gpsOn(this);
        checkGps();
        int batt = Phone.battery(this);
        st.beat(now, gps, batt);
        if (batt <= 15) {
            long day = now / 86_400_000L;
            if (st.prefs().getLong("lowDay", 0) != day) { st.prefs().edit().putLong("lowDay", day).apply(); st.event(now, "battery_low", String.valueOf(batt)); }
        }
        if (!Phone.fine(this) && !st.prefs().getBoolean("permOffSent", false)) {
            st.prefs().edit().putBoolean("permOffSent", true).apply();
            st.event(now, "perm_off", null);
        } else if (Phone.fine(this)) st.prefs().edit().putBoolean("permOffSent", false).apply();
        // GPS o'chiq bo'lsa: har 30 soniyada eslatma (birinchi 10 daqiqa), keyin har daqiqada
        if (!gps) {
            warnCount++;
            gpsAlert();
            if (warnCount < 20) h.postDelayed(() -> { if (running && !Phone.gpsOn(this)) beep(); }, 30_000);
        }
        updateNotif(gps);
        IO.execute(() -> sync(this));
    }

    private void updateNotif(boolean gps) {
        Store st = Store.get(this);
        int q = st.count("points");
        String sync = lastSyncOk == 0 ? "hali yuborilmadi" : "yuborildi " + hm(lastSyncOk);
        String t = gps ? "Kuzatuv yoqilgan" : "GPS o'chiq!";
        String txt = "Ish vaqti: " + st.settings().optString("work_start", "09:00") + "–" + st.settings().optString("work_end", "18:00")
                + " · " + sync + (q > 20 ? " · navbatda " + q : "");
        ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).notify(N_TRACK, trackNotif(t, txt));
    }

    static String hm(long t) {
        java.text.SimpleDateFormat f = new java.text.SimpleDateFormat("HH:mm", Locale.US);
        f.setTimeZone(java.util.TimeZone.getTimeZone("GMT+05:00"));
        return f.format(new java.util.Date(t));
    }

    // ---------- serverga yuborish ----------
    /** Navbatdagi hamma ma'lumotni yuboradi. Istalgan oqimdan chaqirsa bo'ladi (bloklaydi). */
    static boolean sync(Context c) {
        synchronized (SYNC_LOCK) {
            Store st = Store.get(c);
            if (!st.loggedIn()) return false;
            lastSyncTry = System.currentTimeMillis();
            try {
                st.prune();
                boolean first = true;
                for (int round = 0; round < 10; round++) {
                    Store.Batch b = st.batch(1500);
                    if (b.empty() && !first) break;
                    JSONObject body = new JSONObject();
                    body.put("points", b.points); body.put("beats", b.beats); body.put("events", b.events);
                    if (first) body.put("status", Phone.status(c));
                    Api.Res r = Api.call(c, "POST", "/sync", body);
                    if (r.status == 401) { lastError = "Kirish bekor qilingan. Qayta kiring."; loggedOut(c); return false; }
                    if (!r.ok()) { lastError = r.error(); return false; }
                    st.ack(b);
                    if (first) st.saveSettings(r.body.optJSONObject("settings"));
                    first = false;
                    if (b.points.length() < 1500 && b.beats.length() < 1500) break;
                }
                lastSyncOk = System.currentTimeMillis();
                lastError = null;
                return true;
            } catch (Exception e) {
                lastError = e.getMessage();
                return false;
            }
        }
    }

    private static void loggedOut(Context c) {
        Store.get(c).prefs().edit().remove("token").apply();
        Store.get(c).clearQueue();
        stop(c);
    }

    // ---------- bildirishnomalar ----------
    static void channels(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(NOTIFICATION_SERVICE);
        NotificationChannel t = new NotificationChannel(CH_TRACK, "Kuzatuv holati", NotificationManager.IMPORTANCE_LOW);
        t.setShowBadge(false);
        nm.createNotificationChannel(t);
        NotificationChannel a = new NotificationChannel(CH_ALERT, "Ogohlantirishlar", NotificationManager.IMPORTANCE_HIGH);
        a.enableVibration(true);
        nm.createNotificationChannel(a);
    }

    private Notification.Builder builder(String ch) { return builder(this, ch); }

    private static Notification.Builder builder(Context c, String ch) { return new Notification.Builder(c, ch); }

    private Notification trackNotif(String title, String text) {
        PendingIntent pi = PendingIntent.getActivity(this, 1, new Intent(this, MainActivity.class),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        return builder(CH_TRACK).setSmallIcon(R.drawable.ic_stat).setContentTitle(title).setContentText(text)
                .setContentIntent(pi).setOngoing(true).setOnlyAlertOnce(true).setShowWhen(false).build();
    }
}
