package uz.camerasamarkand.montajchi;

import android.Manifest;
import android.app.ActivityManager;
import android.app.AlarmManager;
import android.app.NotificationManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.location.LocationManager;
import android.net.Uri;
import android.os.BatteryManager;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;

import org.json.JSONObject;

/** Telefon holati: «Telefon tayyormi?» tekshiruvlari va ularni tuzatish oynalari. */
public final class Phone {
    private Phone() { }

    static boolean has(Context c, String perm) {
        return c.checkSelfPermission(perm) == PackageManager.PERMISSION_GRANTED;
    }

    static boolean gpsOn(Context c) {
        LocationManager lm = (LocationManager) c.getSystemService(Context.LOCATION_SERVICE);
        boolean on = Build.VERSION.SDK_INT < 28 || lm.isLocationEnabled();
        return on && lm.isProviderEnabled(LocationManager.GPS_PROVIDER);
    }

    static boolean fine(Context c) { return has(c, Manifest.permission.ACCESS_FINE_LOCATION); }

    static boolean background(Context c) {
        return Build.VERSION.SDK_INT < 29 || has(c, Manifest.permission.ACCESS_BACKGROUND_LOCATION);
    }

    static boolean batteryFree(Context c) {
        PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
        return pm.isIgnoringBatteryOptimizations(c.getPackageName());
    }

    static boolean restricted(Context c) {
        if (Build.VERSION.SDK_INT < 28) return false;
        return ((ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE)).isBackgroundRestricted();
    }

    static boolean notif(Context c) {
        if (Build.VERSION.SDK_INT >= 33 && !has(c, Manifest.permission.POST_NOTIFICATIONS)) return false;
        return ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).areNotificationsEnabled();
    }

    static boolean exactAlarm(Context c) {
        return Build.VERSION.SDK_INT < 31 || ((AlarmManager) c.getSystemService(Context.ALARM_SERVICE)).canScheduleExactAlarms();
    }

    static int battery(Context c) {
        BatteryManager bm = (BatteryManager) c.getSystemService(Context.BATTERY_SERVICE);
        return bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY);
    }

    static String model() {
        String m = Build.MANUFACTURER, n = Build.MODEL;
        if (n.toLowerCase().startsWith(m.toLowerCase())) return n;
        return m.substring(0, 1).toUpperCase() + m.substring(1) + " " + n;
    }

    static String brand() { return Build.MANUFACTURER.toLowerCase(); }

    static String version(Context c) {
        try { return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionName; } catch (Exception e) { return "?"; }
    }

    static boolean autostart(Context c) { return Store.get(c).prefs().getBoolean("autostart", false); }

    /** Serverga yuboriladigan holat (panelda «Telefon tayyormi?»). */
    static JSONObject status(Context c) {
        JSONObject o = new JSONObject();
        try {
            o.put("gps", gpsOn(c)); o.put("perm", fine(c)); o.put("bg", background(c));
            o.put("battery_opt", !batteryFree(c) || restricted(c)); o.put("notif", notif(c));
            o.put("autostart", autostart(c)); o.put("alarm", exactAlarm(c)); o.put("battery", battery(c));
            o.put("model", model()); o.put("version", version(c)); o.put("android", Build.VERSION.RELEASE);
        } catch (Exception ignored) { }
        return o;
    }

    /** «Telefon tayyormi?» ro'yxati, ekranda ko'rsatish uchun. */
    static JSONObject checks(Context c) throws Exception {
        JSONObject o = status(c);
        o.put("brand", brand());
        o.put("restricted", restricted(c));
        o.put("ok", o.getBoolean("gps") && o.getBoolean("perm") && o.getBoolean("bg") && !o.getBoolean("battery_opt")
                && o.getBoolean("notif") && o.getBoolean("autostart"));
        return o;
    }

    static Intent appDetails(Context c) {
        return new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + c.getPackageName()));
    }

    static Intent batteryIntent(Context c) {
        if (restricted(c)) return appDetails(c);
        return new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + c.getPackageName()));
    }

    /** Ishlab chiqaruvchiga xos «Avtozapusk» oynasi. Topilmasa ilova sozlamalari. */
    static Intent autostartIntent(Context c) {
        String[][] list = {
                {"com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"},
                {"com.transsion.phonemaster", "com.cyin.himgr.autostart.AutoStartActivity"},
                {"com.hihonor.systemmanager", "com.hihonor.systemmanager.startupmgr.ui.StartupNormalAppListActivity"},
                {"com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"},
                {"com.huawei.systemmanager", "com.huawei.systemmanager.optimize.process.ProtectActivity"},
                {"com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity"},
                {"com.coloros.safecenter", "com.coloros.safecenter.startupapp.StartupAppListActivity"},
                {"com.oplus.safecenter", "com.oplus.safecenter.startupapp.view.StartupAppListActivity"},
                {"com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"},
                {"com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.AddWhiteListActivity"},
                {"com.samsung.android.lool", "com.samsung.android.sm.ui.battery.BatteryActivity"},
                {"com.asus.mobilemanager", "com.asus.mobilemanager.autostart.AutoStartActivity"},
        };
        PackageManager pm = c.getPackageManager();
        for (String[] x : list) {
            Intent i = new Intent().setComponent(new ComponentName(x[0], x[1]));
            if (i.resolveActivity(pm) != null) return i;
        }
        return appDetails(c);
    }
}
