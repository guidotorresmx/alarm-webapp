import React, { useEffect, useMemo, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { AlarmClock, Plus, ShieldCheck } from 'lucide-react';
import { Alarm } from './types/alarm';
import { loadAlarms, saveAlarms } from './services/storage';
import { isAndroidNative, NativeAlarm } from './services/nativeAlarm';
import {
  formatCountdown,
  getNextAlarmDate,
  syncNativeNotifications,
} from './services/scheduler';
import { AlarmCard } from './components/AlarmCard';
import { AlarmModal } from './components/AlarmModal';
import { RingingOverlay } from './components/RingingOverlay';

export const App: React.FC = () => {
  const [alarms, setAlarms] = useState<Alarm[]>([]);
  const [now, setNow] = useState(() => new Date());
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAlarm, setEditingAlarm] = useState<Alarm | null>(null);
  const [ringingAlarm, setRingingAlarm] = useState<Alarm | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const platform = Capacitor.getPlatform();

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  };

  // Load persisted alarms on boot and check if launched from a ringing Android alarm
  useEffect(() => {
    loadAlarms().then(async (loaded) => {
      setAlarms(loaded);
      syncNativeNotifications(loaded);

      if (isAndroidNative()) {
        try {
          const { alarmId } = await NativeAlarm.getPendingTriggeredAlarm();
          if (alarmId) {
            const found = loaded.find((a) => a.id === alarmId);
            if (found) setRingingAlarm(found);
          }
        } catch {
          // Ignore if plugin unavailable
        }
      }
    });
  }, []);

  // Listen for native Android lock-screen alarm triggers & notification taps
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const openAlarmById = (alarmId?: string) => {
      if (!alarmId) return;
      setAlarms((current) => {
        const found = current.find((a) => a.id === alarmId);
        if (found) setRingingAlarm(found);
        return current;
      });
    };

    const notifListener = LocalNotifications.addListener(
      'localNotificationActionPerformed',
      (action) => {
        openAlarmById(action.notification.extra?.alarmId as string | undefined);
      }
    );

    const nativeListener = isAndroidNative()
      ? NativeAlarm.addListener('alarmTriggered', ({ alarmId }) => {
          openAlarmById(alarmId);
        })
      : null;

    return () => {
      notifListener.then((h) => h.remove()).catch(() => undefined);
      nativeListener?.then((h) => h.remove()).catch(() => undefined);
    };
  }, []);

  // Live clock + foreground alarm trigger check
  useEffect(() => {
    const id = window.setInterval(() => {
      const current = new Date();
      setNow(current);

      const hh = String(current.getHours()).padStart(2, '0');
      const mm = String(current.getMinutes()).padStart(2, '0');
      const currentHHMM = `${hh}:${mm}`;
      const day = current.getDay();
      const triggerKey = `${current.toDateString()}-${currentHHMM}`;

      setAlarms((prev) => {
        let changed = false;
        const updated = prev.map((alarm) => {
          if (
            alarm.enabled &&
            alarm.time === currentHHMM &&
            (alarm.days.length === 0 || alarm.days.includes(day)) &&
            alarm.lastTriggeredKey !== triggerKey
          ) {
            changed = true;
            setRingingAlarm(alarm);
            return {
              ...alarm,
              lastTriggeredKey: triggerKey,
              enabled: alarm.days.length === 0 ? false : alarm.enabled,
            };
          }
          return alarm;
        });

        if (changed) {
          saveAlarms(updated);
          syncNativeNotifications(updated);
        }
        return changed ? updated : prev;
      });
    }, 1000);

    return () => window.clearInterval(id);
  }, []);

  const persist = (next: Alarm[]) => {
    setAlarms(next);
    saveAlarms(next);
    syncNativeNotifications(next);
  };

  const handleToggle = (id: string) => {
    persist(
      alarms.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a))
    );
  };

  const handleSave = (saved: Alarm) => {
    const exists = alarms.some((a) => a.id === saved.id);
    const next = exists
      ? alarms.map((a) => (a.id === saved.id ? saved : a))
      : [...alarms, saved];
    next.sort((a, b) => a.time.localeCompare(b.time));
    persist(next);
    setModalOpen(false);
    setEditingAlarm(null);
    showToast(exists ? 'Alarm updated' : 'Alarm created');
  };

  const handleDelete = (id: string) => {
    persist(alarms.filter((a) => a.id !== id));
    showToast('Alarm deleted');
  };

  const handleSnooze = () => {
    if (!ringingAlarm) return;
    const snoozeTarget = new Date(
      Date.now() + ringingAlarm.snoozeMinutes * 60_000
    );
    const hh = String(snoozeTarget.getHours()).padStart(2, '0');
    const mm = String(snoozeTarget.getMinutes()).padStart(2, '0');

    const snoozeAlarm: Alarm = {
      ...ringingAlarm,
      id: `snooze-${Date.now()}`,
      time: `${hh}:${mm}`,
      label: `${ringingAlarm.label} (Snoozed)`,
      days: [],
      enabled: true,
    };

    persist([...alarms, snoozeAlarm]);
    setRingingAlarm(null);
    showToast(`Snoozed for ${ringingAlarm.snoozeMinutes} min (${hh}:${mm})`);
  };

  const nextUpcoming = useMemo(() => {
    let soonest: { alarm: Alarm; date: Date } | null = null;
    for (const alarm of alarms) {
      const date = getNextAlarmDate(alarm, now);
      if (date && (!soonest || date < soonest.date)) {
        soonest = { alarm, date };
      }
    }
    return soonest;
  }, [alarms, now]);

  const formattedClock = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const formattedDate = now.toLocaleDateString([], {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  return (
    <div className="app-shell">
      <header className="hero-header">
        <div className="brand-row">
          <div className="brand-title">
            <AlarmClock size={20} />
            <span>WakePulse</span>
          </div>
          <span className="platform-pill">
            <ShieldCheck size={13} />
            {platform === 'web' ? 'Web Preview' : `Capacitor (${platform})`}
          </span>
        </div>

        <div className="live-clock">{formattedClock}</div>
        <div className="live-date">{formattedDate}</div>

        <div className="next-alarm-banner">
          {nextUpcoming ? (
            <>
              Next alarm: <strong>{nextUpcoming.alarm.time}</strong> (
              {formatCountdown(nextUpcoming.date, now)})
            </>
          ) : (
            'No active alarms scheduled'
          )}
        </div>
      </header>

      <main className="alarm-list">
        {alarms.length === 0 ? (
          <div className="empty-state">
            <AlarmClock size={40} />
            <p>No alarms yet. Tap + to create one.</p>
          </div>
        ) : (
          alarms.map((alarm) => (
            <AlarmCard
              key={alarm.id}
              alarm={alarm}
              now={now}
              onToggle={handleToggle}
              onEdit={(a) => {
                setEditingAlarm(a);
                setModalOpen(true);
              }}
              onDelete={handleDelete}
              onTestRing={(a) => setRingingAlarm(a)}
            />
          ))
        )}
      </main>

      <button
        className="fab"
        aria-label="Add Alarm"
        onClick={() => {
          setEditingAlarm(null);
          setModalOpen(true);
        }}
      >
        <Plus size={26} />
      </button>

      {modalOpen && (
        <AlarmModal
          initialAlarm={editingAlarm}
          onSave={handleSave}
          onClose={() => {
            setModalOpen(false);
            setEditingAlarm(null);
          }}
        />
      )}

      {ringingAlarm && (
        <RingingOverlay
          alarm={ringingAlarm}
          onDismiss={() => {
            setRingingAlarm(null);
            showToast('Mission complete — alarm dismissed!');
          }}
          onSnooze={handleSnooze}
        />
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
};

export default App;
