import React, { useEffect } from 'react';
import { AlarmClock, Moon } from 'lucide-react';
import { Alarm } from '../types/alarm';
import { alarmAudio } from '../services/audio';
import { isAndroidNative, stopNativeRinging } from '../services/nativeAlarm';
import { StandardMission } from '../missions/StandardMission';
import { ShakeMission } from '../missions/ShakeMission';
import { MathMission } from '../missions/MathMission';
import { QrMission } from '../missions/QrMission';
import { PhotoMission } from '../missions/PhotoMission';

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
    // On Android native, AlarmRingService plays USAGE_ALARM audio when triggered
    // from background; play Web Audio in browser/web preview or test mode.
    if (!isAndroidNative()) {
      alarmAudio.start(alarm.soundId, alarm.vibrate);
    }
    return () => {
      alarmAudio.stop();
    };
  }, [alarm.soundId, alarm.vibrate]);

  const handleComplete = () => {
    alarmAudio.stop();
    stopNativeRinging();
    onDismiss();
  };

  const handleSnooze = () => {
    alarmAudio.stop();
    stopNativeRinging();
    onSnooze();
  };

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
      </div>

      {alarm.snoozeMinutes > 0 && (
        <button className="snooze-btn" onClick={handleSnooze}>
          <Moon size={16} />
          Snooze {alarm.snoozeMinutes} min
        </button>
      )}
    </div>
  );
};
