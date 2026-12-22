import React from 'react';
import {
  Bell,
  Calculator,
  Camera,
  Dumbbell,
  Play,
  QrCode,
  Shield,
  Smartphone,
  Trash2,
  Pencil,
} from 'lucide-react';
import { Alarm, DAY_LABELS, EXERCISE_META } from '../types/alarm';
import { formatCountdown, getNextAlarmDate } from '../services/scheduler';

interface Props {
  alarm: Alarm;
  now: Date;
  onToggle: (id: string) => void;
  onEdit: (alarm: Alarm) => void;
  onDelete: (id: string) => void;
  onTestRing: (alarm: Alarm) => void;
}

function getMissionBadge(alarm: Alarm) {
  switch (alarm.mission.type) {
    case 'shake':
      return {
        icon: <Smartphone size={13} />,
        label: `Shake ×${alarm.mission.targetShakes}`,
        cls: 'badge-shake',
      };
    case 'math':
      return {
        icon: <Calculator size={13} />,
        label: `Math (${alarm.mission.difficulty})`,
        cls: 'badge-math',
      };
    case 'qr':
      return {
        icon: <QrCode size={13} />,
        label: `QR: ${alarm.mission.targetLabel}`,
        cls: 'badge-qr',
      };
    case 'photo':
      return {
        icon: <Camera size={13} />,
        label: `Photo: ${alarm.mission.targetLabel}`,
        cls: 'badge-photo',
      };
    case 'exercise':
      return {
        icon: <Dumbbell size={13} />,
        label: `${EXERCISE_META[alarm.mission.exercise].name.split(' ')[0]} ×${
          alarm.mission.targetReps
        }`,
        cls: 'badge-exercise',
      };
    default:
      return {
        icon: <Bell size={13} />,
        label: 'Hold to stop',
        cls: 'badge-none',
      };
  }
}

export const AlarmCard: React.FC<Props> = ({
  alarm,
  now,
  onToggle,
  onEdit,
  onDelete,
  onTestRing,
}) => {
  const nextDate = getNextAlarmDate(alarm, now);
  const badge = getMissionBadge(alarm);

  return (
    <div className={`alarm-card ${alarm.enabled ? 'is-enabled' : 'is-disabled'}`}>
      <div className="alarm-card-top">
        <div className="alarm-time-block" onClick={() => onEdit(alarm)}>
          <div className="alarm-time">{alarm.time}</div>
          <div className="alarm-meta">
            <span className="alarm-label">{alarm.label || 'Alarm'}</span>
            {nextDate && (
              <span className="alarm-countdown">
                • {formatCountdown(nextDate, now)}
              </span>
            )}
          </div>
        </div>

        <label className="switch" aria-label={`Toggle ${alarm.label}`}>
          <input
            type="checkbox"
            checked={alarm.enabled}
            onChange={() => onToggle(alarm.id)}
          />
          <span className="slider" />
        </label>
      </div>

      <div className="alarm-card-bottom">
        <div className="alarm-tags">
          <span className={`mission-tag ${badge.cls}`}>
            {badge.icon}
            {badge.label}
          </span>
          {(alarm.volumeLock || (alarm.wakeUpCheckMinutes ?? 0) > 0) && (
            <span className="guard-tag" title="Anti-Cheat Guard active">
              <Shield size={11} />
              Guard
            </span>
          )}
          <div className="day-pills">
            {alarm.days.length === 0 ? (
              <span className="once-tag">Once</span>
            ) : (
              DAY_LABELS.map((lbl, idx) => (
                <span
                  key={idx}
                  className={`day-dot ${alarm.days.includes(idx) ? 'active' : ''}`}
                >
                  {lbl}
                </span>
              ))
            )}
          </div>
        </div>

        <div className="alarm-actions">
          <button
            className="icon-btn test-btn"
            title="Test Ring & Mission"
            onClick={() => onTestRing(alarm)}
          >
            <Play size={14} />
            <span>Test</span>
          </button>
          <button
            className="icon-btn"
            title="Edit Alarm"
            onClick={() => onEdit(alarm)}
          >
            <Pencil size={15} />
          </button>
          <button
            className="icon-btn danger"
            title="Delete Alarm"
            onClick={() => onDelete(alarm.id)}
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>
    </div>
  );
};
