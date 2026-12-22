import { ExerciseKind } from '../types/alarm';

export interface PoseLandmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

export type RepPhase = 'ready' | 'down' | 'up';

export interface PoseEvalResult {
  repIncremented: boolean;
  phase: RepPhase;
  metricLabel: string;
  feedback: string;
}

const SKELETON_CONNECTIONS: Array<[number, number]> = [
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [11, 23],
  [12, 24],
  [23, 24],
  [23, 25],
  [25, 27],
  [24, 26],
  [26, 28],
];

export function angleDegrees(
  a: PoseLandmark,
  b: PoseLandmark,
  c: PoseLandmark
): number {
  const rad =
    Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
  let deg = Math.abs((rad * 180) / Math.PI);
  if (deg > 180) deg = 360 - deg;
  return deg;
}

function pickBestSide(
  lm: PoseLandmark[],
  leftIdx: [number, number, number],
  rightIdx: [number, number, number]
): [PoseLandmark, PoseLandmark, PoseLandmark] | null {
  const lVis =
    (lm[leftIdx[0]]?.visibility ?? 1) +
    (lm[leftIdx[1]]?.visibility ?? 1) +
    (lm[leftIdx[2]]?.visibility ?? 1);
  const rVis =
    (lm[rightIdx[0]]?.visibility ?? 1) +
    (lm[rightIdx[1]]?.visibility ?? 1) +
    (lm[rightIdx[2]]?.visibility ?? 1);

  const chosen = lVis >= rVis ? leftIdx : rightIdx;
  const a = lm[chosen[0]];
  const b = lm[chosen[1]];
  const c = lm[chosen[2]];
  if (!a || !b || !c) return null;
  if (Math.max(lVis, rVis) < 1.2) return null;
  return [a, b, c];
}

export class ExercisePoseTracker {
  private phase: RepPhase = 'ready';
  private lastRepAt = 0;

  reset(): void {
    this.phase = 'ready';
    this.lastRepAt = 0;
  }

  evaluate(exercise: ExerciseKind, landmarks: PoseLandmark[]): PoseEvalResult {
    const now = Date.now();
    const canCount = now - this.lastRepAt > 650;

    if (exercise === 'squats') {
      const leg = pickBestSide(landmarks, [23, 25, 27], [24, 26, 28]);
      if (!leg) {
        return {
          repIncremented: false,
          phase: this.phase,
          metricLabel: 'Knee: --',
          feedback: 'Step back so hips, knees & ankles are visible',
        };
      }
      const kneeAngle = angleDegrees(leg[0], leg[1], leg[2]);
      let repIncremented = false;
      let feedback = 'Bend knees below 105°';

      if (kneeAngle < 105) {
        this.phase = 'down';
        feedback = 'Good depth! Now stand up';
      } else if (kneeAngle > 155) {
        if (this.phase === 'down' && canCount) {
          repIncremented = true;
          this.lastRepAt = now;
          feedback = 'Rep counted!';
        } else {
          feedback = 'Squat down!';
        }
        this.phase = 'up';
      }

      return {
        repIncremented,
        phase: this.phase,
        metricLabel: `Knee: ${Math.round(kneeAngle)}°`,
        feedback,
      };
    }

    if (exercise === 'pullups') {
      const arm = pickBestSide(landmarks, [11, 13, 15], [12, 14, 16]);
      const nose = landmarks[0];
      if (!arm || !nose) {
        return {
          repIncremented: false,
          phase: this.phase,
          metricLabel: 'Elbow: --',
          feedback: 'Frame your arms, shoulders & head at the bar',
        };
      }
      const elbowAngle = angleDegrees(arm[0], arm[1], arm[2]);
      const wristY = arm[2].y;
      const chinNearBar = nose.y <= wristY + 0.08;
      const wristsAboveHead = wristY < nose.y;
      let repIncremented = false;
      let feedback = 'Hang & pull chin toward bar';

      if (elbowAngle > 145 && wristsAboveHead) {
        if (this.phase === 'up' && canCount) {
          repIncremented = true;
          this.lastRepAt = now;
          feedback = 'Pull-up counted!';
        } else {
          feedback = 'Dead hang ready — pull up!';
        }
        this.phase = 'down';
      } else if (elbowAngle < 82 || chinNearBar) {
        if (this.phase === 'down' || this.phase === 'ready') {
          this.phase = 'up';
          feedback = 'Top reached! Lower back to hang';
        }
      }

      return {
        repIncremented,
        phase: this.phase,
        metricLabel: `Elbow: ${Math.round(elbowAngle)}°`,
        feedback,
      };
    }

    if (exercise === 'pushups') {
      const arm = pickBestSide(landmarks, [11, 13, 15], [12, 14, 16]);
      if (!arm) {
        return {
          repIncremented: false,
          phase: this.phase,
          metricLabel: 'Elbow: --',
          feedback: 'Place phone on floor at a 45° side angle',
        };
      }
      const elbowAngle = angleDegrees(arm[0], arm[1], arm[2]);
      let repIncremented = false;
      let feedback = 'Lower chest until elbows < 95°';

      if (elbowAngle < 95) {
        this.phase = 'down';
        feedback = 'Good depth! Push back up';
      } else if (elbowAngle > 155) {
        if (this.phase === 'down' && canCount) {
          repIncremented = true;
          this.lastRepAt = now;
          feedback = 'Push-up counted!';
        } else {
          feedback = 'Lower down!';
        }
        this.phase = 'up';
      }

      return {
        repIncremented,
        phase: this.phase,
        metricLabel: `Elbow: ${Math.round(elbowAngle)}°`,
        feedback,
      };
    }

    // Jumping Jacks
    const lWrist = landmarks[15];
    const rWrist = landmarks[16];
    const lShoulder = landmarks[11];
    const rShoulder = landmarks[12];
    const lAnkle = landmarks[27];
    const rAnkle = landmarks[28];
    const lHip = landmarks[23];
    const rHip = landmarks[24];

    if (!lWrist || !rWrist || !lShoulder || !rShoulder || !lAnkle || !rAnkle || !lHip || !rHip) {
      return {
        repIncremented: false,
        phase: this.phase,
        metricLabel: 'Pose: --',
        feedback: 'Step back so full body is visible',
      };
    }

    const handsUp = lWrist.y < lShoulder.y && rWrist.y < rShoulder.y;
    const handsDown = lWrist.y > lHip.y - 0.05 && rWrist.y > rHip.y - 0.05;
    const hipWidth = Math.max(0.05, Math.abs(lHip.x - rHip.x));
    const ankleSpread = Math.abs(lAnkle.x - rAnkle.x) / hipWidth;

    let repIncremented = false;
    let feedback = 'Jump: hands overhead & feet wide';

    if (handsUp && ankleSpread > 1.35) {
      this.phase = 'up';
      feedback = 'Now bring hands & feet back in';
    } else if (handsDown && ankleSpread < 1.15) {
      if (this.phase === 'up' && canCount) {
        repIncremented = true;
        this.lastRepAt = now;
        feedback = 'Jumping jack counted!';
      }
      this.phase = 'down';
    }

    return {
      repIncremented,
      phase: this.phase,
      metricLabel: handsUp ? 'Arms: UP' : 'Arms: DOWN',
      feedback,
    };
  }
}

export function drawSkeleton(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  landmarks: PoseLandmark[],
  mirrored: boolean
): void {
  ctx.clearRect(0, 0, width, height);

  const px = (lm: PoseLandmark) => (mirrored ? 1 - lm.x : lm.x) * width;
  const py = (lm: PoseLandmark) => lm.y * height;

  // Bones in signature guidotorres.mx Violet
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#9477f5';
  for (const [i, j] of SKELETON_CONNECTIONS) {
    const a = landmarks[i];
    const b = landmarks[j];
    if (!a || !b) continue;
    if ((a.visibility ?? 1) < 0.35 || (b.visibility ?? 1) < 0.35) continue;
    ctx.beginPath();
    ctx.moveTo(px(a), py(a));
    ctx.lineTo(px(b), py(b));
    ctx.stroke();
  }

  // Key joints in signature guidotorres.mx Coral
  ctx.fillStyle = '#f58a78';
  const joints = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
  for (const idx of joints) {
    const lm = landmarks[idx];
    if (!lm || (lm.visibility ?? 1) < 0.35) continue;
    ctx.beginPath();
    ctx.arc(px(lm), py(lm), 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Low-pass vertical acceleration cycle detector for Phone Sensor mode.
 * Works in total darkness (phone in hand or pocket).
 */
export class SensorExerciseTracker {
  private gravity = 9.81;
  private smoothedDelta = 0;
  private state: 'idle' | 'dip' | 'peak' = 'idle';
  private lastRepAt = 0;
  private dipStartedAt = 0;

  process(
    x: number,
    y: number,
    z: number,
    exercise: ExerciseKind
  ): { repIncremented: boolean; intensity: number } {
    const mag = Math.sqrt(x * x + y * y + z * z);
    // Exponential moving average for gravity baseline
    this.gravity = this.gravity * 0.94 + mag * 0.06;
    const delta = mag - this.gravity;
    this.smoothedDelta = this.smoothedDelta * 0.65 + delta * 0.35;

    const now = Date.now();
    const minCooldown = exercise === 'jumping_jacks' ? 550 : 1050;
    const dipThreshold = exercise === 'jumping_jacks' ? -2.2 : -1.6;
    const peakThreshold = exercise === 'jumping_jacks' ? 2.4 : 1.7;

    let repIncremented = false;

    if (this.smoothedDelta < dipThreshold && this.state === 'idle') {
      this.state = 'dip';
      this.dipStartedAt = now;
    } else if (this.smoothedDelta > peakThreshold && this.state === 'dip') {
      const cycleMs = now - this.dipStartedAt;
      if (cycleMs > 180 && cycleMs < 4500 && now - this.lastRepAt > minCooldown) {
        repIncremented = true;
        this.lastRepAt = now;
      }
      this.state = 'idle';
    } else if (this.state === 'dip' && now - this.dipStartedAt > 4500) {
      this.state = 'idle';
    }

    const intensity = Math.min(100, Math.abs(this.smoothedDelta) * 28);
    return { repIncremented, intensity };
  }
}
