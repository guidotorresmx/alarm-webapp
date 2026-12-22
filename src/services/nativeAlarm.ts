import { Capacitor, registerPlugin, PluginListenerHandle } from '@capacitor/core';

export interface NativeAlarmPluginInterface {
  scheduleAlarm(options: {
    id: string;
    triggerAtMillis: number;
    label: string;
    vibrate: boolean;
    soundId?: string;
    volumeLock?: boolean;
  }): Promise<{ scheduled: boolean }>;

  cancelAlarm(options: { id: string }): Promise<void>;

  stopRinging(): Promise<void>;

  setVolumeLock(options: { locked: boolean }): Promise<void>;

  getPendingTriggeredAlarm(): Promise<{ alarmId: string | null }>;

  addListener(
    eventName: 'alarmTriggered',
    listenerFunc: (data: { alarmId: string }) => void
  ): Promise<PluginListenerHandle>;
}

export const NativeAlarm =
  registerPlugin<NativeAlarmPluginInterface>('NativeAlarm');

export function isAndroidNative(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function stopNativeRinging(): Promise<void> {
  if (!isAndroidNative()) return;
  try {
    await NativeAlarm.stopRinging();
  } catch (err) {
    console.warn('NativeAlarm.stopRinging failed:', err);
  }
}

export async function setNativeVolumeLock(locked: boolean): Promise<void> {
  if (!isAndroidNative()) return;
  try {
    await NativeAlarm.setVolumeLock({ locked });
  } catch {
    // Ignore if unsupported
  }
}
