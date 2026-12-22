import React, { useEffect } from 'react';
import { AlarmClock, Moon } from 'lucide-react';
import { Alarm } from '../types/alarm';
import { alarmAudio } from '../services/audio';
import {
  isAndroidNative,
  setNativeVolumeLock,
  stopNativeRinging,
} from '../services/nativeAlarm';
import { StandardMission } from '../missions/StandardMission';
import { ShakeMission } from '../missions/ShakeMission';
import { MathMission } from '../missions/MathMission';
import { QrMission } from '../missions/QrMission';
import { PhotoMission } from '../missions/PhotoMission';
import { ExerciseMission } from '../missions/ExerciseMission';

interface Props {
  alarm: Alarm;
  onDismiss: () => void;
  onSnooze: () => void;
}

export const RingingOverlay: React.FC<Props> = ({
  alarm,
  onDismiss,
  onSnooze,
}) => {
  useEffect(() => {
    if (alarm.volumeLock) {
      setNativeVolumeLock(true);
    }
    if (!isAndroidNative()) {
      alarmAudio.start(alarm.soundId, alarm.vibrate);
    }
    return () => {
      alarmAudio.stop();
      setNativeVolumeLock(false);
    };
  }, [alarm.soundId, alarm.vibrate, alarm.volumeLock]);

  const handleComplete = () => {
    alarmAudio.stop();
    setNativeVolumeLock(false);
    stopNativeRinging();
    onDismiss();
  };

  const handleSnooze = () => {
    alarmAudio.stop();
    setNativeVolumeLock(false);
    stopNativeRinging();
    onSnooze();
  };

  const maxSnoozes = alarm.maxSnoozes ?? 0;
  const snoozesUsed = alarm.snoozesUsed ?? 0;
  const canSnooze =
    alarm.snoozeMinutes > 0 && (maxSnoozes === 0 || snoozesUsed < maxSnoozes);
  const remainingSnoozes =
    maxSnoozes > 0 ? Math.max(0, maxSnoozes - snoozesUsed) : null;

  return (
    <div className="ringing-overlay">
      <div className="ringing-header">
        <div className="pulse-icon">
          <AlarmClock size={34} />
        </div>
        <div className="ringing-time">{alarm.time}</div>
        <div className="ringing-label">{alarm.label || 'WakePulse Alarm'}</div>
      </div>

      <div className="ringing-mission-container">
        {alarm.mission.type === 'none' && (
          <StandardMission onComplete={handleComplete} />
        )}
        {alarm.mission.type === 'shake' && (
          <ShakeMission config={alarm.mission} onComplete={handleComplete} />
        )}
        {alarm.mission.type === 'math' && (
          <MathMission config={alarm.mission} onComplete={handleComplete} />
        )}
        {alarm.mission.type === 'qr' && (
          <QrMission config={alarm.mission} onComplete={handleComplete} />
        )}
        {alarm.mission.type === 'photo' && (
          <PhotoMission config={alarm.mission} onComplete={handleComplete} />
        )}
        {alarm.mission.type === 'exercise' && (
          <ExerciseMission config={alarm.mission} onComplete={handleComplete} />
        )}
      </div>

      {alarm.snoozeMinutes > 0 && (
        <button
          className="snooze-btn"
          onClick={handleSnooze}
          disabled={!canSnooze}
        >
          <Moon size={16} />
          {canSnooze
            ? `Snooze ${alarm.snoozeMinutes} min${
                remainingSnoozes !== null ? ` (${remainingSnoozes} left)` : ''
              }`
            : 'No snoozes left'}
        </button>
      )}
    </div>
  );
};
