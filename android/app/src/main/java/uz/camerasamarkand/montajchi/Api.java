package uz.camerasamarkand.montajchi;

import android.content.Context;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/** Server bilan aloqa: /app/api/... JSON. */
public final class Api {
    private Api() { }

    public static final class Res {
        public final int status; public final JSONObject body;
        Res(int s, JSONObject b) { status = s; body = b; }
        public boolean ok() { return status >= 200 && status < 300; }
        public String error() { return body.optString("error", status == 0 ? "Server bilan aloqa yo'q. Internetni tekshiring." : "Xato " + status); }
    }

    public static Res call(Context c, String method, String path, JSONObject body) {
        Store st = Store.get(c);
        return call(st.url(), st.token(), method, path, body, path.startsWith("/task/") ? 90_000 : 30_000);
    }

    public static Res call(String base, String token, String method, String path, JSONObject body, int timeout) {
        HttpURLConnection h = null;
        try {
            String u = base.replaceAll("/+$", "") + "/app/api" + path;
            h = (HttpURLConnection) new URL(u).openConnection();
            h.setConnectTimeout(15_000);
            h.setReadTimeout(timeout);
            h.setRequestMethod(method);
            h.setRequestProperty("Accept", "application/json");
            if (token != null) h.setRequestProperty("Authorization", "Bearer " + token);
            if (body != null) {
                byte[] b = body.toString().getBytes(StandardCharsets.UTF_8);
                h.setDoOutput(true);
                h.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                h.setFixedLengthStreamingMode(b.length);
                try (OutputStream o = h.getOutputStream()) { o.write(b); }
            }
            int code = h.getResponseCode();
            InputStream in = code >= 400 ? h.getErrorStream() : h.getInputStream();
            String txt = "";
            if (in != null) {
                ByteArrayOutputStream bo = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
                in.close();
                txt = bo.toString("UTF-8");
            }
            JSONObject j;
            try { j = new JSONObject(txt); } catch (Exception e) { j = new JSONObject().put("error", "Server javobi noto'g'ri (" + code + ")"); }
            return new Res(code, j);
        } catch (Exception e) {
            try { return new Res(0, new JSONObject().put("error", "Server bilan aloqa yo'q. Internetni tekshiring.")); } catch (Exception x) { return new Res(0, new JSONObject()); }
        } finally {
            if (h != null) h.disconnect();
        }
    }
}
