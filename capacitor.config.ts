import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.wakepulse.alarm',
  appName: 'WakePulse Alarm',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_alarm',
      iconColor: '#6366f1',
      sound: 'alarm_tone.wav',
    },
  },
};

export default config;
