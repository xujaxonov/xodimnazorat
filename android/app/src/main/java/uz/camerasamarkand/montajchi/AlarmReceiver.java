package uz.camerasamarkand.montajchi;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Ish vaqti boshlanishi va nazoratchi budilnik: xizmatni ishga tushiradi. */
public class AlarmReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) { TrackService.start(c); }
}
