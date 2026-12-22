package com.wakepulse.alarm.alarm;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;

public class AlarmStorage {
    private static final String PREFS_NAME = "wakepulse_native_alarms";
    private static final String KEY_ALARMS = "scheduled_alarms_json";

    public static class ScheduledAlarm {
        public final String id;
        public final long triggerAtMillis;
        public final String label;
        public final boolean vibrate;

        public ScheduledAlarm(String id, long triggerAtMillis, String label, boolean vibrate) {
            this.id = id;
            this.triggerAtMillis = triggerAtMillis;
            this.label = label;
            this.vibrate = vibrate;
        }
    }

    public static void save(Context context, ScheduledAlarm alarm) {
        JSONObject root = readRoot(context);
        try {
            JSONObject obj = new JSONObject();
            obj.put("triggerAtMillis", alarm.triggerAtMillis);
            obj.put("label", alarm.label);
            obj.put("vibrate", alarm.vibrate);
            root.put(alarm.id, obj);
            writeRoot(context, root);
        } catch (JSONException ignored) {
        }
    }

    public static void remove(Context context, String id) {
        JSONObject root = readRoot(context);
        root.remove(id);
        writeRoot(context, root);
    }

    public static List<ScheduledAlarm> getAll(Context context) {
        List<ScheduledAlarm> list = new ArrayList<>();
        JSONObject root = readRoot(context);
        Iterator<String> keys = root.keys();
        while (keys.hasNext()) {
            String id = keys.next();
            JSONObject obj = root.optJSONObject(id);
            if (obj != null) {
                list.add(new ScheduledAlarm(
                    id,
                    obj.optLong("triggerAtMillis", 0L),
                    obj.optString("label", "WakePulse Alarm"),
                    obj.optBoolean("vibrate", true)
                ));
            }
        }
        return list;
    }

    private static JSONObject readRoot(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String raw = prefs.getString(KEY_ALARMS, "{}");
        try {
            return new JSONObject(raw);
        } catch (JSONException e) {
            return new JSONObject();
        }
    }

    private static void writeRoot(Context context, JSONObject root) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().putString(KEY_ALARMS, root.toString()).apply();
    }
}
