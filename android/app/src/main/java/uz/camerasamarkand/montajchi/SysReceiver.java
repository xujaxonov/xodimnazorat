package uz.camerasamarkand.montajchi;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Telefon yoqilishi/o'chirilishi va ilova yangilanishi. */
public class SysReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        String a = String.valueOf(i.getAction());
        Store st = Store.get(c);
        if (!st.loggedIn()) return;
        long now = st.now();
        boolean win = Sched.inWindow(st, now);
        if (a.contains("SHUTDOWN") || a.contains("POWEROFF")) {
            // ish vaqtida telefon o'chirilsa: sababi (batareya yoki qo'lda) serverga boradi
            if (win) st.event(now, "phone_off", String.valueOf(Phone.battery(c)));
            return;
        }
        if (win && (a.contains("BOOT") || a.contains("POWERON"))) st.event(now, "boot", String.valueOf(Phone.battery(c)));
        TrackService.start(c);
    }
}
