export type MissionType =
  | 'none'
  | 'shake'
  | 'math'
  | 'qr'
  | 'photo'
  | 'exercise';

export type ExerciseKind = 'squats' | 'pullups' | 'pushups' | 'jumping_jacks';
export type ExerciseTrackingMode = 'camera' | 'sensor';

export interface ExerciseMissionConfig {
  type: 'exercise';
  exercise: ExerciseKind;
  mode: ExerciseTrackingMode;
  targetReps: number;
}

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
  | PhotoMissionConfig
  | ExerciseMissionConfig;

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
  exercise: {
    type: 'exercise',
    exercise: 'squats',
    mode: 'camera',
    targetReps: 10,
  },
};

export const EXERCISE_META: Record<
  ExerciseKind,
  { name: string; subtitle: string; cameraTip: string; sensorTip: string }
> = {
  squats: {
    name: 'Squats (Sentadillas)',
    subtitle: 'Full hip-below-knee depth',
    cameraTip: 'Prop phone ~1.5 m away showing hips & knees',
    sensorTip: 'Hold phone or put in pocket — steady squat rhythm',
  },
  pullups: {
    name: 'Pull-Ups (Dominadas)',
    subtitle: 'Dead hang to chin near bar',
    cameraTip: 'Prop phone facing pull-up bar showing arms & head',
    sensorTip: 'Put phone in pocket — controlled pull & descent',
  },
  pushups: {
    name: 'Push-Ups (Lagartijas)',
    subtitle: 'Full elbow bend & extension',
    cameraTip: 'Prop phone on floor at a 45° side angle',
    sensorTip: 'Place phone in chest/front pocket during reps',
  },
  jumping_jacks: {
    name: 'Jumping Jacks',
    subtitle: 'Hands overhead & feet wide',
    cameraTip: 'Prop phone ~2 m away showing full body',
    sensorTip: 'Hold phone firmly while jumping',
  },
};
