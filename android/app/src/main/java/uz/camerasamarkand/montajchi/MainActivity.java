package uz.camerasamarkand.montajchi;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Ilova oynasi: interfeys assets/index.html da, Java bilan «ko'prik» orqali gaplashadi. */
public class MainActivity extends Activity {
    private static final int RQ_PERM = 20;
    private WebView web;
    private final ExecutorService pool = Executors.newCachedThreadPool();
    private final Handler ui = new Handler(Looper.getMainLooper());
    private String permCb;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        TrackService.channels(this);
        getWindow().setStatusBarColor(Color.WHITE);
        getWindow().setNavigationBarColor(Color.WHITE);
        if (Build.VERSION.SDK_INT >= 26) getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        web = new WebView(this);
        web.setBackgroundColor(Color.WHITE);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return true; }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(android.webkit.ConsoleMessage m) {
                android.util.Log.i("MontajchiJS", m.message() + " @" + m.lineNumber());
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "Android");
        // Android 15: oyna ekran chetigacha chiziladi — status va navigatsiya panellari uchun joy qoldiramiz
        android.widget.FrameLayout root = new android.widget.FrameLayout(this);
        root.setBackgroundColor(Color.WHITE);
        root.addView(web, new android.widget.FrameLayout.LayoutParams(-1, -1));
        root.setOnApplyWindowInsetsListener((v, in) -> {
            int l, t, r, bt;
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets x = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.ime());
                l = x.left; t = x.top; r = x.right; bt = x.bottom;
            } else { l = in.getSystemWindowInsetLeft(); t = in.getSystemWindowInsetTop(); r = in.getSystemWindowInsetRight(); bt = in.getSystemWindowInsetBottom(); }
            v.setPadding(l, t, r, bt);
            return Build.VERSION.SDK_INT >= 30 ? WindowInsets.CONSUMED : in.consumeSystemWindowInsets();
        });
        setContentView(root);
        registerReceiver(gpsRx, new android.content.IntentFilter(LocationManager.PROVIDERS_CHANGED_ACTION));
        web.loadUrl("file:///android_asset/index.html");
        TrackService.start(this);
    }

    @Override protected void onResume() {
        super.onResume();
        js("window.onResumeApp && onResumeApp()");
    }

    @Override public void onBackPressed() {
        js("window.onBack ? onBack() : 0");
    }

    /** GPS yoqilsa/o'chirilsa ekran darhol yangilanadi */
    private final android.content.BroadcastReceiver gpsRx = new android.content.BroadcastReceiver() {
        @Override public void onReceive(android.content.Context c, Intent i) { js("window.onResumeApp && onResumeApp()"); }
    };

    @Override protected void onDestroy() {
        try { unregisterReceiver(gpsRx); } catch (Exception ignored) { }
        pool.shutdown();
        super.onDestroy();
    }

    private void js(String code) {
        ui.post(() -> { if (web != null) web.evaluateJavascript(code, null); });
    }

    private void reply(String id, Object result) {
        String r = result == null ? "null" : result instanceof String ? JSONObject.quote((String) result) : result.toString();
        js("window.__cb(" + JSONObject.quote(id) + "," + r + ")");
    }

    // ---------- JS ko'prigi ----------
    private class Bridge {
        @JavascriptInterface public void call(String id, String method, String args) {
            pool.execute(() -> {
                JSONObject a;
                try { a = new JSONObject(args == null || args.isEmpty() ? "{}" : args); } catch (Exception e) { a = new JSONObject(); }
                try {
                    Object r = run(id, method, a);
                    if (r != PENDING) reply(id, r);
                } catch (Exception e) {
                    try { reply(id, new JSONObject().put("error", String.valueOf(e.getMessage()))); } catch (Exception ignored) { }
                }
            });
        }
    }

    private static final Object PENDING = new Object();

    private Object run(String id, String m, JSONObject a) throws Exception {
        Store st = Store.get(this);
        switch (m) {
            case "info": return info();
            case "login": return login(a);
            case "api": {
                Api.Res r = Api.call(this, a.optString("method", "GET"), a.getString("path"), a.optJSONObject("body"));
                if (r.status == 401 && st.loggedIn()) { st.prefs().edit().remove("token").apply(); TrackService.stop(this); }
                if (r.ok()) {
                    st.saveSettings(r.body.optJSONObject("settings"));
                    if (!"GET".equals(a.optString("method", "GET"))) pool.execute(() -> TrackService.sync(this));
                }
                return new JSONObject().put("status", r.status).put("body", r.body);
            }
            case "logout": {
                Api.call(this, "POST", "/logout", new JSONObject());
                st.prefs().edit().remove("token").apply();
                st.clearQueue();
                TrackService.stop(this);
                return new JSONObject().put("ok", true);
            }
            case "sync": { TrackService.sync(this); TrackService.start(this); return info(); }
            case "checks": return Phone.checks(this);
            case "fix": { ui.post(() -> fix(id, a.optString("item"))); return PENDING; }
            case "autostart": { st.prefs().edit().putBoolean("autostart", a.optBoolean("done")).apply(); return Phone.checks(this); }
            case "home": { ui.post(() -> moveTaskToBack(true)); return new JSONObject().put("ok", true); }
            case "open": {
                Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(a.getString("url")));
                ui.post(() -> { try { startActivity(i); } catch (Exception ignored) { } });
                return new JSONObject().put("ok", true);
            }
            default: throw new Exception("Noma'lum: " + m);
        }
    }

    private JSONObject info() throws Exception {
        Store st = Store.get(this);
        long now = st.now();
        return new JSONObject()
                .put("url", st.url()).put("loggedIn", st.loggedIn()).put("name", st.prefs().getString("name", ""))
                .put("version", Phone.version(this)).put("model", Phone.model())
                .put("tracking", TrackService.running).put("inWindow", Sched.inWindow(st, now))
                .put("gps", Phone.gpsOn(this)).put("settings", st.settings())
                .put("queued", st.count("points") + st.count("beats") + st.count("events"))
                .put("lastSync", TrackService.lastSyncOk).put("lastError", TrackService.lastError == null ? JSONObject.NULL : TrackService.lastError)
                .put("now", now);
    }

    private JSONObject login(JSONObject a) throws Exception {
        String url = a.getString("url").trim();
        if (!url.matches("^https?://.+")) url = "https://" + url;
        url = url.replaceAll("/+$", "");
        @SuppressLint("HardwareIds") String dev = Settings.Secure.getString(getContentResolver(), Settings.Secure.ANDROID_ID);
        if (dev == null) dev = Store.get(this).prefs().getString("devFallback", UUID.randomUUID().toString());
        Store.get(this).prefs().edit().putString("devFallback", dev).apply();
        JSONObject body = new JSONObject().put("login", a.getString("login")).put("password", a.getString("password"))
                .put("device_id", dev).put("model", Phone.model());
        Api.Res r = Api.call(url, null, "POST", "/login", body, 30_000);
        if (r.ok()) {
            Store st = Store.get(this);
            st.prefs().edit().putString("url", url).putString("token", r.body.getString("token"))
                    .putString("name", r.body.optJSONObject("worker") != null ? r.body.getJSONObject("worker").optString("name") : "")
                    .putBoolean("gpsOn", true).apply();
            st.clearQueue();
            st.saveSettings(r.body.optJSONObject("settings"));
            TrackService.start(this);
        } else Store.get(this).prefs().edit().putString("url", url).apply();
        return new JSONObject().put("status", r.status).put("body", r.body);
    }

    // ---------- sozlamalarni tuzatish ----------
    private void fix(String id, String item) {
        try {
            switch (item) {
                case "perm":
                    permCb = id;
                    String[] p = Build.VERSION.SDK_INT >= 33
                            ? new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.POST_NOTIFICATIONS}
                            : new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION};
                    requestPermissions(p, RQ_PERM);
                    return;
                case "bg":
                    if (!Phone.fine(this)) { fix(id, "perm"); return; }
                    if (Build.VERSION.SDK_INT >= 30) {
                        // Android 11+: tizim «Har doim ruxsat berish» sahifasini ochadi
                        permCb = id;
                        requestPermissions(new String[]{Manifest.permission.ACCESS_BACKGROUND_LOCATION}, RQ_PERM);
                        return;
                    } else if (Build.VERSION.SDK_INT == 29) {
                        permCb = id;
                        requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_BACKGROUND_LOCATION}, RQ_PERM);
                        return;
                    }
                    break;
                case "gps": startActivity(new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS)); break;
                case "battery_opt": startActivity(Phone.batteryIntent(this)); break;
                case "notif":
                    if (Build.VERSION.SDK_INT >= 33 && !Phone.has(this, Manifest.permission.POST_NOTIFICATIONS)) {
                        permCb = id; requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, RQ_PERM); return;
                    }
                    startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
                    break;
                case "autostart": startActivity(Phone.autostartIntent(this)); break;
                case "alarm":
                    if (Build.VERSION.SDK_INT >= 31) startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getPackageName())));
                    break;
                case "app": startActivity(Phone.appDetails(this)); break;
            }
        } catch (Exception e) {
            try { startActivity(Phone.appDetails(this)); } catch (Exception ignored) { }
        }
        pool.execute(() -> { try { reply(id, Phone.checks(this)); } catch (Exception ignored) { } });
    }

    @Override public void onRequestPermissionsResult(int rq, String[] p, int[] g) {
        if (rq != RQ_PERM || permCb == null) return;
        String id = permCb; permCb = null;
        // rad etilgan va «boshqa so'ramang» bo'lsa: ilova sozlamalari ochiladi
        boolean denied = false;
        for (int x : g) if (x != PackageManager.PERMISSION_GRANTED) denied = true;
        if (denied && p.length > 0 && !shouldShowRequestPermissionRationale(p[0])) {
            try { startActivity(Phone.appDetails(this)); } catch (Exception ignored) { }
        }
        if (Phone.fine(this)) TrackService.start(this);
        pool.execute(() -> { try { reply(id, Phone.checks(this)); } catch (Exception ignored) { } });
    }


}
