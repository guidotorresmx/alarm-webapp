package com.wakepulse.alarm;

import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.WindowManager;

import com.getcapacitor.BridgeActivity;
import com.wakepulse.alarm.alarm.AlarmRingService;
import com.wakepulse.alarm.alarm.NativeAlarmPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(NativeAlarmPlugin.class);
        super.onCreate(savedInstanceState);
        enableLockScreenWake();
        handleAlarmIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleAlarmIntent(intent);
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (NativeAlarmPlugin.isVolumeLocked() &&
            (keyCode == KeyEvent.KEYCODE_VOLUME_DOWN ||
             keyCode == KeyEvent.KEYCODE_VOLUME_MUTE)) {
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }

    private void enableLockScreenWake() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            getWindow().addFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED |
                WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON |
                WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
            );
        }
    }

    private void handleAlarmIntent(Intent intent) {
        if (intent == null) return;
        String alarmId = intent.getStringExtra(AlarmRingService.EXTRA_ALARM_ID);
        if (alarmId != null && !alarmId.isEmpty()) {
            NativeAlarmPlugin.notifyAlarmTriggered(alarmId);
        }
    }
}
