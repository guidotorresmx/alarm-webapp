import React, { useEffect, useRef, useState } from 'react';
import { Motion } from '@capacitor/motion';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import {
  Camera,
  Dumbbell,
  RefreshCw,
  Smartphone,
} from 'lucide-react';
import {
  EXERCISE_META,
  ExerciseMissionConfig,
  ExerciseTrackingMode,
} from '../types/alarm';
import {
  drawSkeleton,
  ExercisePoseTracker,
  PoseLandmark,
  SensorExerciseTracker,
} from '../services/exerciseTracker';

interface Props {
  config: ExerciseMissionConfig;
  onComplete: () => void;
}

const MEDIAPIPE_WASM =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const POSE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

export const ExerciseMission: React.FC<Props> = ({ config, onComplete }) => {
  const [mode, setMode] = useState<ExerciseTrackingMode>(config.mode);
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [reps, setReps] = useState(0);
  const [metric, setMetric] = useState('Ready');
  const [feedback, setFeedback] = useState(
    config.mode === 'camera'
      ? 'Loading on-device Pose AI...'
      : EXERCISE_META[config.exercise].sensorTip
  );
  const [cameraReady, setCameraReady] = useState(false);
  const [sensorIntensity, setSensorIntensity] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const completedRef = useRef(false);

  const meta = EXERCISE_META[config.exercise];

  const incrementRep = () => {
    if (completedRef.current) return;
    Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => undefined);
    setReps((prev) => {
      const next = prev + 1;
      if (next >= config.targetReps && !completedRef.current) {
        completedRef.current = true;
        setFeedback('Workout complete! Dismissing alarm...');
        setTimeout(onComplete, 350);
      }
      return next;
    });
  };

  // Camera AI Pose Landmarker Mode
  useEffect(() => {
    if (mode !== 'camera') return;

    let active = true;
    let stream: MediaStream | null = null;
    let rafId = 0;
    let landmarker: {
      detectForVideo: (
        video: HTMLVideoElement,
        timestampMs: number
      ) => { landmarks?: PoseLandmark[][] };
      close?: () => void;
    } | null = null;

    const tracker = new ExercisePoseTracker();
    setCameraReady(false);
    setFeedback('Starting camera & Pose AI...');

    async function startPoseAI() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setFeedback('Camera unavailable — switch to Phone Sensor mode below.');
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: facing,
            width: { ideal: 640 },
            height: { ideal: 480 },
          },
          audio: false,
        });

        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setCameraReady(true);
        }

        const vision = await import('@mediapipe/tasks-vision');
        const fileset = await vision.FilesetResolver.forVisionTasks(
          MEDIAPIPE_WASM
        );
        if (!active) return;

        landmarker = await vision.PoseLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath: POSE_MODEL_URL,
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numPoses: 1,
        });

        if (!active) {
          landmarker.close?.();
          return;
        }

        setFeedback(meta.cameraTip);

        let lastVideoTime = -1;
        const loop = () => {
          if (!active || completedRef.current) return;
          const video = videoRef.current;
          const canvas = canvasRef.current;

          if (
            video &&
            canvas &&
            landmarker &&
            video.readyState >= 2 &&
            video.currentTime !== lastVideoTime
          ) {
            lastVideoTime = video.currentTime;
            canvas.width = video.videoWidth || 640;
            canvas.height = video.videoHeight || 480;
            const ctx = canvas.getContext('2d');

            try {
              const res = landmarker.detectForVideo(video, performance.now());
              const pose = res.landmarks?.[0];
              if (pose && pose.length > 0) {
                if (ctx) {
                  drawSkeleton(
                    ctx,
                    canvas.width,
                    canvas.height,
                    pose,
                    facing === 'user'
                  );
                }
                const evaluation = tracker.evaluate(config.exercise, pose);
                setMetric(evaluation.metricLabel);
                setFeedback(evaluation.feedback);
                if (evaluation.repIncremented) {
                  incrementRep();
                }
              } else {
                if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
                setFeedback('Step into frame so your body is visible');
              }
            } catch {
              // Ignore transient frame errors
            }
          }

          rafId = window.requestAnimationFrame(loop);
        };

        rafId = window.requestAnimationFrame(loop);
      } catch {
        if (active) {
          setFeedback(
            'Could not start Pose AI (check camera/internet) — switch to Phone Sensor mode.'
          );
        }
      }
    }

    startPoseAI();

    return () => {
      active = false;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      landmarker?.close?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, facing, config.exercise]);

  // Phone Sensor (Accelerometer) Mode — works in complete darkness
  useEffect(() => {
    if (mode !== 'sensor') return;

    let active = true;
    let cleanup: (() => Promise<void>) | null = null;
    const tracker = new SensorExerciseTracker();
    setMetric('Sensor Active');
    setFeedback(meta.sensorTip);

    const onAccel = (x: number, y: number, z: number) => {
      if (!active || completedRef.current) return;
      const res = tracker.process(x, y, z, config.exercise);
      setSensorIntensity(res.intensity);
      if (res.repIncremented) {
        incrementRep();
      }
    };

    Motion.addListener('accel', (event) => {
      const a = event.accelerationIncludingGravity ?? event.acceleration;
      if (a) onAccel(a.x, a.y, a.z);
    })
      .then((handle) => {
        cleanup = () => handle.remove();
      })
      .catch(() => {
        const handler = (e: DeviceMotionEvent) => {
          const a = e.accelerationIncludingGravity ?? e.acceleration;
          if (a) onAccel(a.x ?? 0, a.y ?? 0, a.z ?? 0);
        };
        window.addEventListener('devicemotion', handler);
        cleanup = async () => window.removeEventListener('devicemotion', handler);
      });

    return () => {
      active = false;
      cleanup?.().catch(() => undefined);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, config.exercise]);

  const remaining = Math.max(0, config.targetReps - reps);
  const pct = Math.min(100, (reps / config.targetReps) * 100);

  return (
    <div className="mission-box">
      <div className="mission-badge-pill">
        <Dumbbell size={16} />
        {meta.name}
      </div>

      <div className="exercise-mode-tabs">
        <button
          type="button"
          className={`mode-tab ${mode === 'camera' ? 'active' : ''}`}
          onClick={() => setMode('camera')}
        >
          <Camera size={14} />
          Camera AI
        </button>
        <button
          type="button"
          className={`mode-tab ${mode === 'sensor' ? 'active' : ''}`}
          onClick={() => setMode('sensor')}
        >
          <Smartphone size={14} />
          Phone Sensor
        </button>
      </div>

      {mode === 'camera' ? (
        <div className="camera-frame exercise-camera">
          <video
            ref={videoRef}
            playsInline
            muted
            className={`camera-video ${facing === 'user' ? 'mirrored' : ''}`}
          />
          <canvas ref={canvasRef} className="skeleton-canvas" />
          {!cameraReady && (
            <div className="camera-placeholder">
              <Camera size={28} />
              <span>Starting Pose AI...</span>
            </div>
          )}
          <div className="pose-hud">
            <span className="pose-rep-pill">
              {reps} / {config.targetReps}
            </span>
            <span className="pose-metric-pill">{metric}</span>
          </div>
          <button
            type="button"
            className="torch-btn"
            onClick={() =>
              setFacing((f) => (f === 'user' ? 'environment' : 'user'))
            }
            aria-label="Flip Camera"
            title="Flip Camera"
          >
            <RefreshCw size={15} />
          </button>
        </div>
      ) : (
        <div className="shake-counter-ring">
          <div className="shake-count">{remaining}</div>
          <div className="shake-label">reps left</div>
        </div>
      )}

      {mode === 'sensor' && (
        <div className="sensor-meter">
          <span>Motion</span>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${sensorIntensity}%` }}
            />
          </div>
        </div>
      )}

      <div className="progress-track">
        <div className="progress-fill" style={{ width: `${pct}%` }} />
      </div>

      <p className="mission-hint">{feedback}</p>

      <button className="secondary-btn" onClick={incrementRep}>
        Simulate Rep (+1)
      </button>
    </div>
  );
};
