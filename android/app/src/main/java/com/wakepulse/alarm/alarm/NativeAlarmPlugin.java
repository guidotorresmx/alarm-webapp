package com.wakepulse.alarm.alarm;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.wakepulse.alarm.MainActivity;

@CapacitorPlugin(name = "NativeAlarm")
public class NativeAlarmPlugin extends Plugin {
    private static NativeAlarmPlugin activeInstance;
    private static String pendingAlarmId;
    private static volatile boolean volumeLocked = false;

    public static boolean isVolumeLocked() {
        return volumeLocked;
    }

    @Override
    public void load() {
        activeInstance = this;
    }

    public static void notifyAlarmTriggered(String alarmId) {
        pendingAlarmId = alarmId;
        if (activeInstance != null) {
            JSObject payload = new JSObject();
            payload.put("alarmId", alarmId);
            activeInstance.notifyListeners("alarmTriggered", payload, true);
        }
    }

    @PluginMethod
    public void scheduleAlarm(PluginCall call) {
        String id = call.getString("id");
        Long triggerAtMillis = call.getLong("triggerAtMillis");
        String label = call.getString("label", "WakePulse Alarm");
        Boolean vibrate = call.getBoolean("vibrate", true);

        if (id == null || triggerAtMillis == null) {
            call.reject("Missing id or triggerAtMillis");
            return;
        }

        Context context = getContext();
        AlarmStorage.save(
            context,
            new AlarmStorage.ScheduledAlarm(id, triggerAtMillis, label, vibrate)
        );
        scheduleExactAlarm(context, id, triggerAtMillis, label, vibrate);

        JSObject res = new JSObject();
        res.put("scheduled", true);
        call.resolve(res);
    }

    @PluginMethod
    public void cancelAlarm(PluginCall call) {
        String id = call.getString("id");
        if (id == null) {
            call.reject("Missing id");
            return;
        }
        Context context = getContext();
        AlarmStorage.remove(context, id);
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am != null) {
            am.cancel(buildAlarmPendingIntent(context, id, "", true));
        }
        call.resolve();
    }

    @PluginMethod
    public void stopRinging(PluginCall call) {
        Context context = getContext();
        Intent stopIntent = new Intent(context, AlarmRingService.class);
        stopIntent.setAction(AlarmRingService.ACTION_STOP);
        context.startService(stopIntent);
        pendingAlarmId = null;
        volumeLocked = false;
        call.resolve();
    }

    @PluginMethod
    public void setVolumeLock(PluginCall call) {
        volumeLocked = Boolean.TRUE.equals(call.getBoolean("locked", false));
        call.resolve();
    }

    @PluginMethod
    public void getPendingTriggeredAlarm(PluginCall call) {
        JSObject res = new JSObject();
        res.put("alarmId", pendingAlarmId);
        pendingAlarmId = null;
        call.resolve(res);
    }

    public static void scheduleExactAlarm(
        Context context,
        String id,
        long triggerAtMillis,
        String label,
        boolean vibrate
    ) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;

        PendingIntent alarmIntent = buildAlarmPendingIntent(context, id, label, vibrate);

        Intent showIntent = new Intent(context, MainActivity.class);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent showPendingIntent = PendingIntent.getActivity(
            context,
            id.hashCode(),
            showIntent,
            flags
        );

        AlarmManager.AlarmClockInfo info = new AlarmManager.AlarmClockInfo(
            triggerAtMillis,
            showPendingIntent
        );
        am.setAlarmClock(info, alarmIntent);
    }

    private static PendingIntent buildAlarmPendingIntent(
        Context context,
        String id,
        String label,
        boolean vibrate
    ) {
        Intent intent = new Intent(context, AlarmReceiver.class);
        intent.putExtra(AlarmRingService.EXTRA_ALARM_ID, id);
        intent.putExtra(AlarmRingService.EXTRA_LABEL, label);
        intent.putExtra(AlarmRingService.EXTRA_VIBRATE, vibrate);

        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        return PendingIntent.getBroadcast(context, id.hashCode(), intent, flags);
    }
}
