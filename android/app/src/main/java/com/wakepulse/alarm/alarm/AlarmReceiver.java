package com.wakepulse.alarm.alarm;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.PowerManager;

import androidx.core.content.ContextCompat;

public class AlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        PowerManager.WakeLock wakeLock = null;
        if (pm != null) {
            wakeLock = pm.newWakeLock(
                PowerManager.PARTIAL_WAKE_LOCK,
                "WakePulse:AlarmReceiverWakeLock"
            );
            wakeLock.acquire(10_000L);
        }

        try {
            String alarmId = intent.getStringExtra(AlarmRingService.EXTRA_ALARM_ID);
            String label = intent.getStringExtra(AlarmRingService.EXTRA_LABEL);
            boolean vibrate = intent.getBooleanExtra(AlarmRingService.EXTRA_VIBRATE, true);

            Intent serviceIntent = new Intent(context, AlarmRingService.class);
            serviceIntent.setAction(AlarmRingService.ACTION_START);
            serviceIntent.putExtra(AlarmRingService.EXTRA_ALARM_ID, alarmId);
            serviceIntent.putExtra(AlarmRingService.EXTRA_LABEL, label);
            serviceIntent.putExtra(AlarmRingService.EXTRA_VIBRATE, vibrate);

            ContextCompat.startForegroundService(context, serviceIntent);
        } finally {
            if (wakeLock != null && wakeLock.isHeld()) {
                wakeLock.release();
            }
        }
    }
}
