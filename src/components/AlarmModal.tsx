import React, { useRef, useState } from 'react';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import {
  Bell,
  Calculator,
  Camera as CameraIcon,
  QrCode,
  Smartphone,
  Volume2,
  X,
} from 'lucide-react';
import {
  Alarm,
  AlarmSoundId,
  DAY_NAMES,
  DEFAULT_MISSIONS,
  MissionConfig,
  MissionType,
} from '../types/alarm';
import { alarmAudio } from '../services/audio';

interface Props {
  initialAlarm: Alarm | null;
  onSave: (alarm: Alarm) => void;
  onClose: () => void;
}

const MISSION_OPTIONS: Array<{
  type: MissionType;
  label: string;
  icon: React.ReactNode;
}> = [
  { type: 'none', label: 'Hold', icon: <Bell size={16} /> },
  { type: 'shake', label: 'Shake', icon: <Smartphone size={16} /> },
  { type: 'math', label: 'Math', icon: <Calculator size={16} /> },
  { type: 'qr', label: 'QR Scan', icon: <QrCode size={16} /> },
  { type: 'photo', label: 'Photo', icon: <CameraIcon size={16} /> },
];

const SOUNDS: Array<{ id: AlarmSoundId; name: string }> = [
  { id: 'pulse', name: 'Pulse' },
  { id: 'radar', name: 'Radar' },
  { id: 'chime', name: 'Chime' },
  { id: 'siren', name: 'Siren' },
];

export const AlarmModal: React.FC<Props> = ({
  initialAlarm,
  onSave,
  onClose,
}) => {
  const [time, setTime] = useState(initialAlarm?.time ?? '07:00');
  const [label, setLabel] = useState(initialAlarm?.label ?? 'Wake Up');
  const [days, setDays] = useState<number[]>(
    initialAlarm?.days ?? [1, 2, 3, 4, 5]
  );
  const [snoozeMinutes, setSnoozeMinutes] = useState(
    initialAlarm?.snoozeMinutes ?? 5
  );
  const [soundId, setSoundId] = useState<AlarmSoundId>(
    initialAlarm?.soundId ?? 'pulse'
  );
  const [vibrate, setVibrate] = useState(initialAlarm?.vibrate ?? true);
  const [mission, setMission] = useState<MissionConfig>(
    initialAlarm?.mission ?? { ...DEFAULT_MISSIONS.shake }
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const toggleDay = (dayIndex: number) => {
    setDays((prev) =>
      prev.includes(dayIndex)
        ? prev.filter((d) => d !== dayIndex)
        : [...prev, dayIndex].sort()
    );
  };

  const selectMissionType = (type: MissionType) => {
    if (mission.type === type) return;
    setMission({ ...DEFAULT_MISSIONS[type] });
  };

  const captureReferencePhoto = async () => {
    try {
      const photo = await Camera.getPhoto({
        quality: 65,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Prompt,
      });
      if (photo.dataUrl && mission.type === 'photo') {
        setMission({ ...mission, referenceImage: photo.dataUrl });
      }
    } catch {
      fileInputRef.current?.click();
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || mission.type !== 'photo') return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setMission({ ...mission, referenceImage: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const alarm: Alarm = {
      id: initialAlarm?.id ?? `alarm-${Date.now()}`,
      time,
      label: label.trim() || 'Alarm',
      enabled: initialAlarm?.enabled ?? true,
      days,
      snoozeMinutes,
      soundId,
      vibrate,
      mission,
    };
    onSave(alarm);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{initialAlarm ? 'Edit Alarm' : 'New Alarm'}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          <div className="time-picker-wrap">
            <input
              type="time"
              className="time-input-lg"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>Label</label>
            <input
              type="text"
              className="text-input"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Morning Workout"
            />
          </div>

          <div className="form-group">
            <label>Repeat Days</label>
            <div className="day-selector">
              {DAY_NAMES.map((name, idx) => (
                <button
                  type="button"
                  key={name}
                  className={`day-chip ${days.includes(idx) ? 'selected' : ''}`}
                  onClick={() => toggleDay(idx)}
                >
                  {name.slice(0, 2)}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label>Dismiss Mission (How to Stop Alarm)</label>
            <div className="mission-grid">
              {MISSION_OPTIONS.map((opt) => (
                <button
                  type="button"
                  key={opt.type}
                  className={`mission-opt ${
                    mission.type === opt.type ? 'selected' : ''
                  }`}
                  onClick={() => selectMissionType(opt.type)}
                >
                  {opt.icon}
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Mission-specific configuration */}
          {mission.type === 'shake' && (
            <div className="sub-panel">
              <div className="form-row">
                <label>Shakes: {mission.targetShakes}</label>
                <input
                  type="range"
                  min={5}
                  max={60}
                  step={5}
                  value={mission.targetShakes}
                  onChange={(e) =>
                    setMission({
                      ...mission,
                      targetShakes: Number(e.target.value),
                    })
                  }
                />
              </div>
              <div className="form-row">
                <label>Sensitivity</label>
                <select
                  className="select-input"
                  value={mission.sensitivity}
                  onChange={(e) =>
                    setMission({
                      ...mission,
                      sensitivity: e.target.value as 'low' | 'medium' | 'high',
                    })
                  }
                >
                  <option value="low">Hard Shake</option>
                  <option value="medium">Medium</option>
                  <option value="high">Light Shake</option>
                </select>
              </div>
            </div>
          )}

          {mission.type === 'math' && (
            <div className="sub-panel">
              <div className="form-row">
                <label>Difficulty</label>
                <select
                  className="select-input"
                  value={mission.difficulty}
                  onChange={(e) =>
                    setMission({
                      ...mission,
                      difficulty: e.target.value as 'easy' | 'medium' | 'hard',
                    })
                  }
                >
                  <option value="easy">Easy (A + B)</option>
                  <option value="medium">Medium (A + B − C)</option>
                  <option value="hard">Hard ((A × B) + C)</option>
                </select>
              </div>
              <div className="form-row">
                <label>Problems: {mission.problemCount}</label>
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={mission.problemCount}
                  onChange={(e) =>
                    setMission({
                      ...mission,
                      problemCount: Number(e.target.value),
                    })
                  }
                />
              </div>
            </div>
          )}

          {mission.type === 'qr' && (
            <div className="sub-panel">
              <div className="form-group">
                <label>Target Location Name</label>
                <input
                  type="text"
                  className="text-input"
                  value={mission.targetLabel}
                  onChange={(e) =>
                    setMission({ ...mission, targetLabel: e.target.value })
                  }
                  placeholder="Bathroom Mirror QR"
                />
              </div>
              <div className="form-group">
                <label>Expected QR / Barcode Value</label>
                <input
                  type="text"
                  className="text-input"
                  value={mission.expectedValue}
                  onChange={(e) =>
                    setMission({ ...mission, expectedValue: e.target.value })
                  }
                  placeholder="WAKEPULSE-BATHROOM-01"
                />
              </div>
            </div>
          )}

          {mission.type === 'photo' && (
            <div className="sub-panel">
              <div className="form-group">
                <label>Target Object / Place</label>
                <input
                  type="text"
                  className="text-input"
                  value={mission.targetLabel}
                  onChange={(e) =>
                    setMission({ ...mission, targetLabel: e.target.value })
                  }
                  placeholder="Coffee Maker or Bathroom Sink"
                />
              </div>
              <div className="form-row">
                <label>
                  Match Threshold: {Math.round(mission.similarityThreshold * 100)}%
                </label>
                <input
                  type="range"
                  min={55}
                  max={90}
                  step={5}
                  value={Math.round(mission.similarityThreshold * 100)}
                  onChange={(e) =>
                    setMission({
                      ...mission,
                      similarityThreshold: Number(e.target.value) / 100,
                    })
                  }
                />
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={handleFileUpload}
              />
              <div className="photo-ref-row">
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={captureReferencePhoto}
                >
                  <CameraIcon size={15} />
                  {mission.referenceImage
                    ? 'Change Reference Photo'
                    : 'Capture / Upload Reference Photo'}
                </button>
                {mission.referenceImage && (
                  <img
                    src={mission.referenceImage}
                    alt="Reference preview"
                    className="photo-thumb"
                  />
                )}
              </div>
            </div>
          )}

          <div className="form-two-col">
            <div className="form-group">
              <label>Alarm Sound</label>
              <div className="sound-row">
                <select
                  className="select-input"
                  value={soundId}
                  onChange={(e) => setSoundId(e.target.value as AlarmSoundId)}
                >
                  {SOUNDS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="icon-btn"
                  title="Preview sound"
                  onClick={() => alarmAudio.preview(soundId)}
                >
                  <Volume2 size={16} />
                </button>
              </div>
            </div>

            <div className="form-group">
              <label>Snooze</label>
              <select
                className="select-input"
                value={snoozeMinutes}
                onChange={(e) => setSnoozeMinutes(Number(e.target.value))}
              >
                <option value={0}>Off</option>
                <option value={5}>5 min</option>
                <option value={10}>10 min</option>
                <option value={15}>15 min</option>
              </select>
            </div>
          </div>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={vibrate}
              onChange={(e) => setVibrate(e.target.checked)}
            />
            <span>Vibrate while ringing</span>
          </label>

          <div className="modal-footer">
            <button type="button" className="secondary-btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="primary-btn">
              Save Alarm
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
