package com.wakepulse.alarm.alarm;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;

import com.wakepulse.alarm.MainActivity;

public class AlarmRingService extends Service {
    public static final String CHANNEL_ID = "wakepulse_alarm_channel";
    public static final int NOTIFICATION_ID = 4242;
    public static final String ACTION_START = "com.wakepulse.alarm.ACTION_START";
    public static final String ACTION_STOP = "com.wakepulse.alarm.ACTION_STOP";
    public static final String EXTRA_ALARM_ID = "alarmId";
    public static final String EXTRA_LABEL = "label";
    public static final String EXTRA_VIBRATE = "vibrate";

    private MediaPlayer mediaPlayer;
    private Vibrator vibrator;
    private final Handler fadeHandler = new Handler(Looper.getMainLooper());
    private float currentVolume = 0.15f;
    private final Runnable fadeRunnable = new Runnable() {
        @Override
        public void run() {
            if (mediaPlayer != null && mediaPlayer.isPlaying()) {
                currentVolume = Math.min(1.0f, currentVolume + 0.05f);
                mediaPlayer.setVolume(currentVolume, currentVolume);
                if (currentVolume < 1.0f) {
                    fadeHandler.postDelayed(this, 1500);
                }
            }
        }
    };

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            stopAlarmPlayback();
            stopForeground(true);
            stopSelf();
            return START_NOT_STICKY;
        }

        String alarmId = intent != null ? intent.getStringExtra(EXTRA_ALARM_ID) : "";
        String label = intent != null ? intent.getStringExtra(EXTRA_LABEL) : "WakePulse Alarm";
        boolean shouldVibrate = intent == null || intent.getBooleanExtra(EXTRA_VIBRATE, true);

        createNotificationChannel();
        Notification notification = buildFullScreenNotification(alarmId, label);
        try {
            startForeground(NOTIFICATION_ID, notification);
        } catch (Exception ignored) {
        }

        startAlarmPlayback(shouldVibrate);

        // Also launch MainActivity directly if allowed by OS
        try {
            Intent launchIntent = new Intent(this, MainActivity.class);
            launchIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            launchIntent.putExtra(EXTRA_ALARM_ID, alarmId);
            startActivity(launchIntent);
        } catch (Exception ignored) {
        }

        return START_STICKY;
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "WakePulse Alarms",
                NotificationManager.IMPORTANCE_HIGH
            );
            channel.setDescription("High-priority alarm ringing notifications");
            channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            channel.setBypassDnd(true);
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.createNotificationChannel(channel);
            }
        }
    }

    private Notification buildFullScreenNotification(String alarmId, String label) {
        Intent fullScreenIntent = new Intent(this, MainActivity.class);
        fullScreenIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        fullScreenIntent.putExtra(EXTRA_ALARM_ID, alarmId);

        int pendingFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            pendingFlags |= PendingIntent.FLAG_IMMUTABLE;
        }

        PendingIntent fullScreenPendingIntent = PendingIntent.getActivity(
            this,
            alarmId != null ? alarmId.hashCode() : 0,
            fullScreenIntent,
            pendingFlags
        );

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle(label != null ? label : "WakePulse Alarm")
            .setContentText("Complete your mission to dismiss the alarm")
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setOngoing(true)
            .setAutoCancel(false)
            .setFullScreenIntent(fullScreenPendingIntent, true)
            .setContentIntent(fullScreenPendingIntent)
            .build();
    }

    private void startAlarmPlayback(boolean shouldVibrate) {
        stopAlarmPlayback();
        try {
            Uri alarmUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
            if (alarmUri == null) {
                alarmUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
            }
            mediaPlayer = new MediaPlayer();
            mediaPlayer.setDataSource(this, alarmUri);
            mediaPlayer.setAudioAttributes(
                new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()
            );
            mediaPlayer.setLooping(true);
            mediaPlayer.prepare();
            currentVolume = 0.15f;
            mediaPlayer.setVolume(currentVolume, currentVolume);
            mediaPlayer.start();
            fadeHandler.postDelayed(fadeRunnable, 1500);
        } catch (Exception ignored) {
        }

        if (shouldVibrate) {
            vibrator = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            if (vibrator != null && vibrator.hasVibrator()) {
                long[] pattern = new long[] { 0, 500, 400, 500 };
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    vibrator.vibrate(VibrationEffect.createWaveform(pattern, 0));
                } else {
                    vibrator.vibrate(pattern, 0);
                }
            }
        }
    }

    private void stopAlarmPlayback() {
        fadeHandler.removeCallbacks(fadeRunnable);
        if (mediaPlayer != null) {
            try {
                if (mediaPlayer.isPlaying()) mediaPlayer.stop();
                mediaPlayer.release();
            } catch (Exception ignored) {
            }
            mediaPlayer = null;
        }
        if (vibrator != null) {
            vibrator.cancel();
            vibrator = null;
        }
    }

    @Override
    public void onDestroy() {
        stopAlarmPlayback();
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
