package com.wakepulse.alarm.alarm;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

import java.util.List;

public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent != null ? intent.getAction() : null;
        if (Intent.ACTION_BOOT_COMPLETED.equals(action) ||
            Intent.ACTION_LOCKED_BOOT_COMPLETED.equals(action)) {
            long now = System.currentTimeMillis();
            List<AlarmStorage.ScheduledAlarm> alarms = AlarmStorage.getAll(context);
            for (AlarmStorage.ScheduledAlarm alarm : alarms) {
                if (alarm.triggerAtMillis > now) {
                    NativeAlarmPlugin.scheduleExactAlarm(
                        context,
                        alarm.id,
                        alarm.triggerAtMillis,
                        alarm.label,
                        alarm.vibrate
                    );
                } else {
                    AlarmStorage.remove(context, alarm.id);
                }
            }
        }
    }
}
