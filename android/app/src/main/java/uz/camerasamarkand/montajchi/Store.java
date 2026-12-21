package uz.camerasamarkand.montajchi;

import android.content.ContentValues;
import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;

import org.json.JSONArray;
import org.json.JSONObject;

/** Oflayn navbat (internet yo'q paytda nuqtalar yo'qolmaydi) va sozlamalar. */
public final class Store extends SQLiteOpenHelper {
    private static Store inst;
    private final SharedPreferences prefs;

    public static synchronized Store get(Context c) {
        if (inst == null) inst = new Store(c.getApplicationContext());
        return inst;
    }

    private Store(Context c) {
        super(c, "queue.db", null, 1);
        prefs = c.getSharedPreferences("m", Context.MODE_PRIVATE);
    }

    @Override public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE points(ts INTEGER PRIMARY KEY, lat REAL, lng REAL, acc REAL, speed REAL, mock INTEGER)");
        db.execSQL("CREATE TABLE beats(ts INTEGER PRIMARY KEY, gps INTEGER, battery INTEGER)");
        db.execSQL("CREATE TABLE events(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, type TEXT, note TEXT)");
    }

    @Override public void onUpgrade(SQLiteDatabase db, int o, int n) { }

    public SharedPreferences prefs() { return prefs; }

    // ---------- sozlamalar ----------
    public String url() { return prefs.getString("url", ""); }
    public String token() { return prefs.getString("token", null); }
    public boolean loggedIn() { return token() != null; }
    public long offset() { return prefs.getLong("offset", 0); }
    /** Server soatiga to'g'rilangan hozirgi vaqt */
    public long now() { return System.currentTimeMillis() + offset(); }

    public JSONObject settings() {
        try { return new JSONObject(prefs.getString("settings", "{}")); } catch (Exception e) { return new JSONObject(); }
    }

    public void saveSettings(JSONObject s) {
        if (s == null) return;
        SharedPreferences.Editor e = prefs.edit().putString("settings", s.toString());
        long sn = s.optLong("server_now", 0);
        if (sn > 0) {
            long off = sn - System.currentTimeMillis();
            e.putLong("offset", Math.abs(off) < 60_000 ? 0 : off);
        }
        e.apply();
    }

    // ---------- navbat ----------
    public synchronized void point(long ts, double lat, double lng, float acc, float speed, boolean mock) {
        ContentValues v = new ContentValues();
        v.put("ts", ts); v.put("lat", lat); v.put("lng", lng); v.put("acc", acc); v.put("speed", speed); v.put("mock", mock ? 1 : 0);
        getWritableDatabase().insertWithOnConflict("points", null, v, SQLiteDatabase.CONFLICT_IGNORE);
        prefs.edit().putLong("lastPointTs", ts).putFloat("lastLat", (float) lat).putFloat("lastLng", (float) lng).apply();
    }

    public synchronized void beat(long ts, boolean gps, int battery) {
        ContentValues v = new ContentValues();
        v.put("ts", ts); v.put("gps", gps ? 1 : 0); v.put("battery", battery);
        getWritableDatabase().insertWithOnConflict("beats", null, v, SQLiteDatabase.CONFLICT_IGNORE);
    }

    public synchronized void event(long ts, String type, String note) {
        ContentValues v = new ContentValues();
        v.put("ts", ts); v.put("type", type); v.put("note", note);
        getWritableDatabase().insert("events", null, v);
    }

    public synchronized int count(String table) {
        try (Cursor c = getReadableDatabase().rawQuery("SELECT COUNT(*) FROM " + table, null)) {
            return c.moveToFirst() ? c.getInt(0) : 0;
        }
    }

    /** Yuborish uchun to'plam: {points, beats, events} va oxirgi kalitlar (o'chirish uchun). */
    public synchronized Batch batch(int limit) throws Exception {
        Batch b = new Batch();
        SQLiteDatabase db = getReadableDatabase();
        try (Cursor c = db.rawQuery("SELECT ts, lat, lng, acc, speed, mock FROM points ORDER BY ts LIMIT " + limit, null)) {
            while (c.moveToNext()) {
                JSONObject o = new JSONObject();
                o.put("ts", c.getLong(0)); o.put("lat", c.getDouble(1)); o.put("lng", c.getDouble(2));
                o.put("acc", c.getDouble(3)); o.put("speed", c.getDouble(4)); if (c.getInt(5) == 1) o.put("mock", true);
                b.points.put(o); b.maxPoint = c.getLong(0);
            }
        }
        try (Cursor c = db.rawQuery("SELECT ts, gps, battery FROM beats ORDER BY ts LIMIT " + limit, null)) {
            while (c.moveToNext()) {
                JSONObject o = new JSONObject();
                o.put("ts", c.getLong(0)); o.put("gps", c.getInt(1) == 1); o.put("battery", c.getInt(2));
                b.beats.put(o); b.maxBeat = c.getLong(0);
            }
        }
        try (Cursor c = db.rawQuery("SELECT id, ts, type, note FROM events ORDER BY id LIMIT 200", null)) {
            while (c.moveToNext()) {
                JSONObject o = new JSONObject();
                o.put("ts", c.getLong(1)); o.put("type", c.getString(2)); if (!c.isNull(3)) o.put("note", c.getString(3));
                b.events.put(o); b.maxEvent = c.getLong(0);
            }
        }
        return b;
    }

    public synchronized void ack(Batch b) {
        SQLiteDatabase db = getWritableDatabase();
        if (b.maxPoint > 0) db.delete("points", "ts <= ?", new String[]{String.valueOf(b.maxPoint)});
        if (b.maxBeat > 0) db.delete("beats", "ts <= ?", new String[]{String.valueOf(b.maxBeat)});
        if (b.maxEvent > 0) db.delete("events", "id <= ?", new String[]{String.valueOf(b.maxEvent)});
    }

    /** 3 kundan eski yuborilmagan ma'lumot server tomonidan baribir qabul qilinmaydi. */
    public synchronized void prune() {
        String old = String.valueOf(now() - 3L * 86400000);
        SQLiteDatabase db = getWritableDatabase();
        db.delete("points", "ts < ?", new String[]{old});
        db.delete("beats", "ts < ?", new String[]{old});
        db.delete("events", "ts < ?", new String[]{old});
    }

    public synchronized void clearQueue() {
        SQLiteDatabase db = getWritableDatabase();
        db.delete("points", null, null); db.delete("beats", null, null); db.delete("events", null, null);
    }

    public static final class Batch {
        public final JSONArray points = new JSONArray(), beats = new JSONArray(), events = new JSONArray();
        long maxPoint, maxBeat, maxEvent;
        public boolean empty() { return points.length() == 0 && beats.length() == 0 && events.length() == 0; }
    }
}
