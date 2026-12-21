package uz.camerasamarkand.montajchi;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import org.json.JSONObject;

/** Ish vaqti jadvali: kuzatuv faqat ish kunlari, ish vaqti oralig'ida. Vaqt mintaqasi serverdan (UTC+5). */
public final class Sched {
    private static final long MIN = 60_000, DAY = 86_400_000;
    /** Ish boshlanishidan oldin va tugagandan keyin qo'shimcha daqiqalar (server ham shuni qabul qiladi). */
    static final int BEFORE = 10, AFTER = 2;

    private Sched() { }

    static int hm(String s, int def) {
        try { String[] p = s.split(":"); return Integer.parseInt(p[0]) * 60 + Integer.parseInt(p[1]); } catch (Exception e) { return def; }
    }

    private static long tzMs(JSONObject s) { return s.optLong("tz", 300) * MIN; }

    private static boolean workday(JSONObject s, int dow) {
        String days = s.optString("work_days", "1,2,3,4,5,6");
        for (String d : days.split(",")) if (d.trim().equals(String.valueOf(dow))) return true;
        return false;
    }

    /** Hozir kuzatuv oynasidami? */
    static boolean inWindow(Store st, long now) {
        JSONObject s = st.settings();
        long local = now + tzMs(s);
        long dayIdx = Math.floorDiv(local, DAY);
        int dow = (int) ((dayIdx + 4) % 7); // 1970-01-01 payshanba
        if (!workday(s, dow)) return false;
        int m = (int) ((local - dayIdx * DAY) / MIN);
        int a = hm(s.optString("work_start", "09:00"), 540) - BEFORE, b = hm(s.optString("work_end", "18:00"), 1080) + AFTER;
        return m >= a && m < b;
    }

    /** Joriy oynaning tugash vaqti (UTC ms). */
    static long windowEnd(Store st, long now) {
        JSONObject s = st.settings();
        long local = now + tzMs(s);
        long d0 = Math.floorDiv(local, DAY) * DAY;
        return d0 + (hm(s.optString("work_end", "18:00"), 1080) + AFTER) * MIN - tzMs(s);
    }

    /** Keyingi oyna boshlanishi (UTC ms). */
    static long nextStart(Store st, long now) {
        JSONObject s = st.settings();
        long tz = tzMs(s);
        long local = now + tz;
        long d0 = Math.floorDiv(local, DAY) * DAY;
        int a = hm(s.optString("work_start", "09:00"), 540) - BEFORE;
        for (int i = 0; i < 9; i++) {
            long day = d0 + i * DAY;
            int dow = (int) ((day / DAY + 4) % 7);
            long t = day + a * MIN;
            if (workday(s, dow) && t > local) return t - tz;
        }
        return now + DAY;
    }

    static PendingIntent alarmIntent(Context c) {
        Intent i = new Intent(c, AlarmReceiver.class);
        return PendingIntent.getBroadcast(c, 1, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Server soati bo'yicha t vaqtda xizmatni uyg'otish. */
    static void alarmAt(Context c, long serverTime) {
        Store st = Store.get(c);
        long t = serverTime - st.offset();
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent pi = alarmIntent(c);
        try {
            if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, pi);
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, pi);
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, pi);
        }
    }

    static void cancel(Context c) {
        ((AlarmManager) c.getSystemService(Context.ALARM_SERVICE)).cancel(alarmIntent(c));
    }
}
