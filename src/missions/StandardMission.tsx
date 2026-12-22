import React, { useRef, useState } from 'react';
import { BellOff } from 'lucide-react';

interface Props {
  onComplete: () => void;
}

export const StandardMission: React.FC<Props> = ({ onComplete }) => {
  const [progress, setProgress] = useState(0);
  const timerRef = useRef<number | null>(null);

  const startHold = () => {
    const start = Date.now();
    const duration = 900;
    timerRef.current = window.setInterval(() => {
      const pct = Math.min(100, ((Date.now() - start) / duration) * 100);
      setProgress(pct);
      if (pct >= 100) {
        stopHold();
        onComplete();
      }
    }, 30);
  };

  const stopHold = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setProgress(0);
  };

  return (
    <div className="mission-box">
      <p className="mission-subtitle">Press and hold to stop alarm</p>
      <button
        className="hold-dismiss-btn"
        onMouseDown={startHold}
        onMouseUp={stopHold}
        onMouseLeave={stopHold}
        onTouchStart={startHold}
        onTouchEnd={stopHold}
      >
        <div
          className="hold-progress-fill"
          style={{ width: `${progress}%` }}
        />
        <span className="hold-btn-label">
          <BellOff size={22} />
          Hold to Dismiss
        </span>
      </button>
    </div>
  );
};
