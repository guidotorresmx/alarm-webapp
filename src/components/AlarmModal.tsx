import React, { useEffect, useRef, useState } from 'react';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import QRCode from 'qrcode';
import {
  Bell,
  Calculator,
  Camera as CameraIcon,
  Download,
  Dumbbell,
  QrCode,
  ScanLine,
  Smartphone,
  Volume2,
  X,
} from 'lucide-react';
import {
  Alarm,
  AlarmSoundId,
  DAY_NAMES,
  DEFAULT_MISSIONS,
  EXERCISE_META,
  ExerciseKind,
  ExerciseTrackingMode,
  MissionConfig,
  MissionType,
} from '../types/alarm';
import { alarmAudio } from '../services/audio';
import {
  CameraStreamHandle,
  decodeCodeFromVideo,
  startRearCamera,
} from '../services/qrScanner';
import {
  loadReferencePhoto,
  saveReferencePhoto,
} from '../services/photoStore';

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
  { type: 'exercise', label: 'Exercise', icon: <Dumbbell size={16} /> },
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
  const [maxSnoozes, setMaxSnoozes] = useState(
    initialAlarm?.maxSnoozes ?? 2
  );
  const [volumeLock, setVolumeLock] = useState(
    initialAlarm?.volumeLock ?? true
  );
  const [wakeUpCheckMinutes, setWakeUpCheckMinutes] = useState(
    initialAlarm?.wakeUpCheckMinutes ?? 5
  );
  const [soundId, setSoundId] = useState<AlarmSoundId>(
    initialAlarm?.soundId ?? 'pulse'
  );
  const [vibrate, setVibrate] = useState(initialAlarm?.vibrate ?? true);
  const [mission, setMission] = useState<MissionConfig>(
    initialAlarm?.mission ?? { ...DEFAULT_MISSIONS.shake }
  );
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string>('');

  // QR Scan-to-Register & Printable QR state
  const [scanningQr, setScanningQr] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [qrPreviewUrl, setQrPreviewUrl] = useState<string | null>(null);
  const qrVideoRef = useRef<HTMLVideoElement | null>(null);
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const qrStreamRef = useRef<CameraStreamHandle | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Clean up QR scanner stream when closed or unmounted
  useEffect(() => {
    if (!scanningQr) {
      qrStreamRef.current?.stop();
      qrStreamRef.current = null;
      return;
    }

    let timer: number | null = null;
    let active = true;
    setScanError(null);

    (async () => {
      if (!qrVideoRef.current) return;
      try {
        const handle = await startRearCamera(qrVideoRef.current);
        if (!active) {
          handle.stop();
          return;
        }
        qrStreamRef.current = handle;

        timer = window.setInterval(async () => {
          if (!qrVideoRef.current || !qrCanvasRef.current || !active) return;
          const code = await decodeCodeFromVideo(
            qrVideoRef.current,
            qrCanvasRef.current
          );
          if (code) {
            setMission((prev) =>
              prev.type === 'qr' ? { ...prev, expectedValue: code } : prev
            );
            setScanningQr(false);
          }
        }, 250);
      } catch {
        setScanError('Camera unavailable — enter the code manually.');
        setScanningQr(false);
      }
    })();

    return () => {
      active = false;
      if (timer !== null) window.clearInterval(timer);
      qrStreamRef.current?.stop();
      qrStreamRef.current = null;
    };
  }, [scanningQr]);

  // Generate printable QR preview whenever expectedValue changes
  useEffect(() => {
    if (mission.type !== 'qr' || !mission.expectedValue.trim()) {
      setQrPreviewUrl(null);
      return;
    }
    QRCode.toDataURL(mission.expectedValue.trim(), {
      width: 220,
      margin: 2,
      color: { dark: '#0b0f19', light: '#ffffff' },
    })
      .then(setQrPreviewUrl)
      .catch(() => setQrPreviewUrl(null));
  }, [mission]);

  // Resolve saved reference photo preview (fs:// or data URL)
  useEffect(() => {
    if (mission.type !== 'photo' || !mission.referenceImage) {
      setPhotoPreviewUrl('');
      return;
    }
    let active = true;
    loadReferencePhoto(mission.referenceImage).then((url) => {
      if (active) setPhotoPreviewUrl(url);
    });
    return () => {
      active = false;
    };
  }, [mission]);

  const toggleDay = (dayIndex: number) => {
    setDays((prev) =>
      prev.includes(dayIndex)
        ? prev.filter((d) => d !== dayIndex)
        : [...prev, dayIndex].sort()
    );
  };

  const selectMissionType = (type: MissionType) => {
    if (mission.type === type) return;
    setScanningQr(false);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setScanningQr(false);
    const id = initialAlarm?.id ?? `alarm-${Date.now()}`;
    let finalMission = mission;
    if (mission.type === 'photo' && mission.referenceImage) {
      const storedRef = await saveReferencePhoto(id, mission.referenceImage);
      finalMission = { ...mission, referenceImage: storedRef };
    }
    const alarm: Alarm = {
      id,
      time,
      label: label.trim() || 'Alarm',
      enabled: initialAlarm?.enabled ?? true,
      days,
      snoozeMinutes,
      maxSnoozes,
      snoozesUsed: 0,
      volumeLock,
      wakeUpCheckMinutes,
      soundId,
      vibrate,
      mission: finalMission,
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
                <div className="sound-row">
                  <input
                    type="text"
                    className="text-input"
                    value={mission.expectedValue}
                    onChange={(e) =>
                      setMission({ ...mission, expectedValue: e.target.value })
                    }
                    placeholder="WAKEPULSE-BATHROOM-01"
                  />
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => setScanningQr((s) => !s)}
                  >
                    <ScanLine size={15} />
                    {scanningQr ? 'Stop' : 'Scan'}
                  </button>
                </div>
              </div>

              {scanError && <p className="error-text">{scanError}</p>}

              {scanningQr && (
                <div className="camera-frame mini-scanner">
                  <video
                    ref={qrVideoRef}
                    playsInline
                    muted
                    className="camera-video"
                  />
                  <canvas ref={qrCanvasRef} hidden />
                  <div className="qr-reticle">
                    <div className="qr-scan-line" />
                  </div>
                </div>
              )}

              {qrPreviewUrl && (
                <div className="qr-print-row">
                  <img
                    src={qrPreviewUrl}
                    alt="Printable QR Code"
                    className="qr-print-thumb"
                  />
                  <div className="qr-print-info">
                    <span>Print or save this QR to place across the room.</span>
                    <a
                      href={qrPreviewUrl}
                      download={`${mission.targetLabel || 'wakepulse-qr'}.png`}
                      className="secondary-btn qr-download-link"
                    >
                      <Download size={14} />
                      Download QR PNG
                    </a>
                  </div>
                </div>
              )}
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
                  Match Threshold:{' '}
                  {Math.round(mission.similarityThreshold * 100)}%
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
                {photoPreviewUrl && (
                  <img
                    src={photoPreviewUrl}
                    alt="Reference preview"
                    className="photo-thumb"
                  />
                )}
              </div>
            </div>
          )}

          {mission.type === 'exercise' && (
            <div className="sub-panel">
              <div className="form-group">
                <label>Workout Type</label>
                <select
                  className="select-input"
                  value={mission.exercise}
                  onChange={(e) =>
                    setMission({
                      ...mission,
                      exercise: e.target.value as ExerciseKind,
                    })
                  }
                >
                  {(Object.keys(EXERCISE_META) as ExerciseKind[]).map((key) => (
                    <option key={key} value={key}>
                      {EXERCISE_META[key].name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-row">
                <label>Tracking Mode</label>
                <select
                  className="select-input"
                  value={mission.mode}
                  onChange={(e) =>
                    setMission({
                      ...mission,
                      mode: e.target.value as ExerciseTrackingMode,
                    })
                  }
                >
                  <option value="camera">Camera AI (MediaPipe Pose)</option>
                  <option value="sensor">Phone Sensor (Dark Room)</option>
                </select>
              </div>
              <div className="form-row">
                <label>Target Reps: {mission.targetReps}</label>
                <input
                  type="range"
                  min={5}
                  max={50}
                  step={5}
                  value={mission.targetReps}
                  onChange={(e) =>
                    setMission({
                      ...mission,
                      targetReps: Number(e.target.value),
                    })
                  }
                />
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

          <div className="sub-panel">
            <div className="panel-title">Anti-Cheat Wake-Up Guard</div>
            {mission.type === 'exercise' && (
            <div className="sub-panel">
              <div className="form-group">
                <label>Workout Type</label>
                <select
                  className="select-input"
                  value={mission.exercise}
                  onChange={(e) =>
                    setMission({
                      ...mission,
                      exercise: e.target.value as ExerciseKind,
                    })
                  }
                >
                  {(Object.keys(EXERCISE_META) as ExerciseKind[]).map((key) => (
                    <option key={key} value={key}>
                      {EXERCISE_META[key].name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-row">
                <label>Tracking Mode</label>
                <select
                  className="select-input"
                  value={mission.mode}
                  onChange={(e) =>
                    setMission({
                      ...mission,
                      mode: e.target.value as ExerciseTrackingMode,
                    })
                  }
                >
                  <option value="camera">Camera AI (MediaPipe Pose)</option>
                  <option value="sensor">Phone Sensor (Dark Room)</option>
                </select>
              </div>
              <div className="form-row">
                <label>Target Reps: {mission.targetReps}</label>
                <input
                  type="range"
                  min={5}
                  max={50}
                  step={5}
                  value={mission.targetReps}
                  onChange={(e) =>
                    setMission({
                      ...mission,
                      targetReps: Number(e.target.value),
                    })
                  }
                />
              </div>
            </div>
          )}

          <div className="form-two-col">
              <div className="form-group">
                <label>Max Snoozes</label>
                <select
                  className="select-input"
                  value={maxSnoozes}
                  onChange={(e) => setMaxSnoozes(Number(e.target.value))}
                >
                  <option value={0}>Unlimited</option>
                  <option value={1}>Max 1</option>
                  <option value={2}>Max 2</option>
                  <option value={3}>Max 3</option>
                </select>
              </div>
              <div className="form-group">
                <label>Wake-Up Check</label>
                <select
                  className="select-input"
                  value={wakeUpCheckMinutes}
                  onChange={(e) =>
                    setWakeUpCheckMinutes(Number(e.target.value))
                  }
                >
                  <option value={0}>Off</option>
                  <option value={3}>After 3 min</option>
                  <option value={5}>After 5 min</option>
                  <option value={10}>After 10 min</option>
                </select>
              </div>
            </div>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={volumeLock}
                onChange={(e) => setVolumeLock(e.target.checked)}
              />
              <span>Lock volume buttons while ringing (Android)</span>
            </label>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={vibrate}
                onChange={(e) => setVibrate(e.target.checked)}
              />
              <span>Vibrate while ringing</span>
            </label>
          </div>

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
