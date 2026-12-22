import { Preferences } from '@capacitor/preferences';
import { Alarm } from '../types/alarm';

const ALARMS_KEY = 'wakepulse_alarms_v1';

const SEED_ALARMS: Alarm[] = [
  {
    id: 'alarm-morning-shake',
    time: '06:30',
    label: 'Morning Workout',
    enabled: true,
    days: [1, 2, 3, 4, 5],
    snoozeMinutes: 5,
    soundId: 'pulse',
    vibrate: true,
    mission: {
      type: 'shake',
      targetShakes: 20,
      sensitivity: 'medium',
    },
  },
  {
    id: 'alarm-standup-math',
    time: '08:15',
    label: 'Deep Work Start',
    enabled: true,
    days: [1, 2, 3, 4, 5],
    snoozeMinutes: 10,
    soundId: 'radar',
    vibrate: true,
    mission: {
      type: 'math',
      difficulty: 'medium',
      problemCount: 2,
    },
  },
  {
    id: 'alarm-weekend-qr',
    time: '09:00',
    label: 'Out of Bed (QR)',
    enabled: false,
    days: [0, 6],
    snoozeMinutes: 5,
    soundId: 'chime',
    vibrate: true,
    mission: {
      type: 'qr',
      expectedValue: 'WAKEPULSE-BATHROOM-01',
      targetLabel: 'Bathroom QR Code',
    },
  },
];

export async function loadAlarms(): Promise<Alarm[]> {
  try {
    const { value } = await Preferences.get({ key: ALARMS_KEY });
    if (!value) {
      await saveAlarms(SEED_ALARMS);
      return SEED_ALARMS;
    }
    const parsed = JSON.parse(value) as Alarm[];
    return Array.isArray(parsed) ? parsed : SEED_ALARMS;
  } catch {
    return SEED_ALARMS;
  }
}

export async function saveAlarms(alarms: Alarm[]): Promise<void> {
  await Preferences.set({
    key: ALARMS_KEY,
    value: JSON.stringify(alarms),
  });
}
