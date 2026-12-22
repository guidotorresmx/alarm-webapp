export type MissionType = 'none' | 'shake' | 'math' | 'qr' | 'photo';

export type AlarmSoundId = 'pulse' | 'radar' | 'chime' | 'siren';

export interface ShakeMissionConfig {
  type: 'shake';
  targetShakes: number;
  sensitivity: 'low' | 'medium' | 'high';
}

export interface MathMissionConfig {
  type: 'math';
  difficulty: 'easy' | 'medium' | 'hard';
  problemCount: number;
}

export interface QrMissionConfig {
  type: 'qr';
  expectedValue: string;
  targetLabel: string;
}

export interface PhotoMissionConfig {
  type: 'photo';
  referenceImage: string; // Data URL
  targetLabel: string;
  similarityThreshold: number; // 0.50 - 0.90
}

export interface StandardMissionConfig {
  type: 'none';
}

export type MissionConfig =
  | StandardMissionConfig
  | ShakeMissionConfig
  | MathMissionConfig
  | QrMissionConfig
  | PhotoMissionConfig;

export interface Alarm {
  id: string;
  time: string; // "HH:mm" 24-hour format
  label: string;
  enabled: boolean;
  days: number[]; // 0 = Sun, 1 = Mon, ..., 6 = Sat. Empty = one-time
  snoozeMinutes: number;
  maxSnoozes?: number; // 0 = unlimited, 1-3 = hard cap
  snoozesUsed?: number;
  volumeLock?: boolean; // Prevents volume-down silence on Android while ringing
  wakeUpCheckMinutes?: number; // 0 = off, e.g. 5 = "Are you awake?" check after dismiss
  soundId: AlarmSoundId;
  vibrate: boolean;
  mission: MissionConfig;
  lastTriggeredKey?: string;
}

export const DAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;
export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export const DEFAULT_MISSIONS: Record<MissionType, MissionConfig> = {
  none: { type: 'none' },
  shake: { type: 'shake', targetShakes: 20, sensitivity: 'medium' },
  math: { type: 'math', difficulty: 'medium', problemCount: 3 },
  qr: {
    type: 'qr',
    expectedValue: 'WAKEPULSE-BATHROOM-01',
    targetLabel: 'Bathroom QR Code',
  },
  photo: {
    type: 'photo',
    referenceImage: '',
    targetLabel: 'Coffee Maker / Sink',
    similarityThreshold: 0.72,
  },
};
