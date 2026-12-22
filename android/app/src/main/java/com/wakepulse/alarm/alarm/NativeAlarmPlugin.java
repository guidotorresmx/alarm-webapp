package com.wakepulse.alarm.alarm;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.util.Log;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.wakepulse.alarm.MainActivity;

@CapacitorPlugin(name = "NativeAlarm")
public class NativeAlarmPlugin extends Plugin {
    private static final String TAG = "NativeAlarmPlugin";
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
        try {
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
            boolean exact = scheduleExactAlarm(context, id, triggerAtMillis, label, vibrate);

            JSObject res = new JSObject();
            res.put("scheduled", true);
            res.put("exact", exact);
            call.resolve(res);
        } catch (Exception e) {
            Log.e(TAG, "scheduleAlarm failed", e);
            JSObject res = new JSObject();
            res.put("scheduled", false);
            call.resolve(res);
        }
    }

    @PluginMethod
    public void cancelAlarm(PluginCall call) {
        try {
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
        } catch (Exception e) {
            Log.e(TAG, "cancelAlarm failed", e);
            call.resolve();
        }
    }

    @PluginMethod
    public void stopRinging(PluginCall call) {
        try {
            Context context = getContext();
            Intent stopIntent = new Intent(context, AlarmRingService.class);
            stopIntent.setAction(AlarmRingService.ACTION_STOP);
            context.startService(stopIntent);
        } catch (Exception e) {
            Log.e(TAG, "stopRinging failed", e);
        }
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

    public static boolean scheduleExactAlarm(
        Context context,
        String id,
        long triggerAtMillis,
        String label,
        boolean vibrate
    ) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return false;

        PendingIntent alarmIntent = buildAlarmPendingIntent(context, id, label, vibrate);

        boolean canUseExact = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            canUseExact = am.canScheduleExactAlarms();
        }

        if (canUseExact) {
            try {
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
                return true;
            } catch (SecurityException se) {
                Log.w(TAG, "Exact alarm permission denied, falling back to inexact alarm", se);
            }
        }

        // Safe fallback when exact alarm permission is not yet granted
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, alarmIntent);
        } else {
            am.set(AlarmManager.RTC_WAKEUP, triggerAtMillis, alarmIntent);
        }
        return false;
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
