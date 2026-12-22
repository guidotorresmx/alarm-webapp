import React, { useEffect, useRef, useState } from 'react';
import { Motion } from '@capacitor/motion';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Smartphone } from 'lucide-react';
import { ShakeMissionConfig } from '../types/alarm';

interface Props {
  config: ShakeMissionConfig;
  onComplete: () => void;
}

const THRESHOLDS: Record<ShakeMissionConfig['sensitivity'], number> = {
  low: 18,
  medium: 13.5,
  high: 9.5,
};

export const ShakeMission: React.FC<Props> = ({ config, onComplete }) => {
  const [count, setCount] = useState(0);
  const [sensorActive, setSensorActive] = useState(false);
  const lastShakeRef = useRef(0);
  const completedRef = useRef(false);

  const registerShake = () => {
    const now = Date.now();
    if (now - lastShakeRef.current < 180 || completedRef.current) return;
    lastShakeRef.current = now;

    Haptics.impact({ style: ImpactStyle.Light }).catch(() => undefined);

    setCount((prev) => {
      const next = prev + 1;
      if (next >= config.targetShakes && !completedRef.current) {
        completedRef.current = true;
        setTimeout(onComplete, 200);
      }
      return next;
    });
  };

  useEffect(() => {
    const threshold = THRESHOLDS[config.sensitivity];
    let removeCapListener: (() => Promise<void>) | null = null;
    let active = true;

    const handleAccel = (x: number, y: number, z: number) => {
      const magnitude = Math.sqrt(x * x + y * y + z * z);
      // Subtract ~9.8 m/s^2 gravity baseline when using includingGravity
      if (magnitude > threshold) {
        registerShake();
      }
    };

    Motion.addListener('accel', (event) => {
      if (!active) return;
      setSensorActive(true);
      const a = event.acceleration ?? event.accelerationIncludingGravity;
      if (a) {
        handleAccel(a.x, a.y, a.z);
      }
    })
      .then((handle) => {
        removeCapListener = () => handle.remove();
      })
      .catch(() => {
        // Fallback to browser DeviceMotionEvent
        const onMotion = (e: DeviceMotionEvent) => {
          const a = e.acceleration ?? e.accelerationIncludingGravity;
          if (!a) return;
          setSensorActive(true);
          handleAccel(a.x ?? 0, a.y ?? 0, a.z ?? 0);
        };
        window.addEventListener('devicemotion', onMotion);
        removeCapListener = async () =>
          window.removeEventListener('devicemotion', onMotion);
      });

    return () => {
      active = false;
      if (removeCapListener) {
        removeCapListener().catch(() => undefined);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.sensitivity, config.targetShakes]);

  const remaining = Math.max(0, config.targetShakes - count);
  const pct = Math.min(100, (count / config.targetShakes) * 100);

  return (
    <div className="mission-box">
      <div className="mission-badge-pill">
        <Smartphone size={16} />
        Shake Mission ({config.sensitivity})
      </div>
      <div className="shake-counter-ring">
        <div className="shake-count">{remaining}</div>
        <div className="shake-label">shakes left</div>
      </div>
      <div className="progress-track">
        <div className="progress-fill" style={{ width: `${pct}%` }} />
      </div>
      <p className="mission-hint">
        {sensorActive
          ? 'Accelerometer active — shake your phone firmly!'
          : 'Shake your device (or use the simulator button on desktop)'}
      </p>
      <button className="secondary-btn" onClick={registerShake}>
        Simulate Shake (+1)
      </button>
    </div>
  );
};
