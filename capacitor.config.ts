import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.wakepulse.alarm',
  appName: 'WakePulse Alarm',
  webDir: 'dist',
  backgroundColor: '#07080d',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_alarm',
      iconColor: '#9477f5',
      sound: 'alarm_tone.wav',
    },
  },
};

export default config;
