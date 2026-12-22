import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Alarm } from '../types/alarm';
import { isAndroidNative, NativeAlarm } from './nativeAlarm';

/**
 * Computes the next trigger Date for a given alarm.
 */
export function getNextAlarmDate(alarm: Alarm, from = new Date()): Date | null {
  if (!alarm.enabled) return null;
  const [hours, minutes] = alarm.time.split(':').map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;

  const candidate = new Date(from);
  candidate.setSeconds(0, 0);
  candidate.setHours(hours, minutes, 0, 0);

  if (alarm.days.length === 0) {
    if (candidate <= from) {
      candidate.setDate(candidate.getDate() + 1);
    }
    return candidate;
  }

  for (let offset = 0; offset <= 7; offset++) {
    const test = new Date(candidate);
    test.setDate(candidate.getDate() + offset);
    if (alarm.days.includes(test.getDay()) && test > from) {
      return test;
    }
  }
  return null;
}

export function formatCountdown(target: Date, now = new Date()): string {
  const diffMs = Math.max(0, target.getTime() - now.getTime());
  const totalMinutes = Math.ceil(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;

  if (days > 0) return `in ${days}d ${hours}h`;
  if (hours > 0) return `in ${hours}h ${mins}m`;
  if (mins <= 1) return 'in < 1m';
  return `in ${mins}m`;
}

function hashAlarmId(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  return Math.abs(hash % 2_000_000_000) + 1;
}

/**
 * Syncs enabled alarms to Android's native AlarmManager (via NativeAlarmPlugin)
 * for true lock-screen ringing, or Capacitor LocalNotifications on iOS.
 */
export async function syncNativeNotifications(alarms: Alarm[]): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  if (isAndroidNative()) {
    try {
      const perms = await LocalNotifications.checkPermissions();
      if (perms.display !== 'granted') {
        await LocalNotifications.requestPermissions();
      }
      for (const alarm of alarms) {
        const nextDate = getNextAlarmDate(alarm);
        if (alarm.enabled && nextDate) {
          await NativeAlarm.scheduleAlarm({
            id: alarm.id,
            triggerAtMillis: nextDate.getTime(),
            label: alarm.label || 'WakePulse Alarm',
            vibrate: alarm.vibrate,
            soundId: alarm.soundId,
            volumeLock: Boolean(alarm.volumeLock),
          });
        } else {
          await NativeAlarm.cancelAlarm({ id: alarm.id });
        }
      }
      return;
    } catch (err) {
      console.warn('NativeAlarm sync failed, falling back to LocalNotifications:', err);
    }
  }

  try {
    const perms = await LocalNotifications.checkPermissions();
    if (perms.display !== 'granted') {
      const requested = await LocalNotifications.requestPermissions();
      if (requested.display !== 'granted') return;
    }

    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({
        notifications: pending.notifications.map((n) => ({ id: n.id })),
      });
    }

    const notifications = alarms
      .filter((a) => a.enabled)
      .map((alarm) => {
        const nextDate = getNextAlarmDate(alarm);
        if (!nextDate) return null;
        return {
          id: hashAlarmId(alarm.id),
          title: alarm.label || 'WakePulse Alarm',
          body:
            alarm.mission.type === 'none'
              ? 'Tap to dismiss your alarm'
              : `Complete ${alarm.mission.type.toUpperCase()} mission to stop`,
          schedule: {
            at: nextDate,
            allowWhileIdle: true,
          },
          extra: { alarmId: alarm.id },
        };
      })
      .filter((n): n is NonNullable<typeof n> => n !== null);

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }
  } catch (err) {
    console.warn('Native notification sync failed:', err);
  }
}
