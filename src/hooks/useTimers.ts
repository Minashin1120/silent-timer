import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppPreferences,
  CreateTimerInput,
  SilentTimer,
  ThemeMode,
  VibrationPatternId,
} from '../types/timer';
import {
  computeTargetEndTime,
  formatCountdown,
  getTimerDisplayName,
  getTimerRemainingMs,
} from '../utils/time';
import {
  stopVibration,
  triggerVibrationPattern,
  VIBRATION_PATTERNS,
} from '../utils/vibration';
import {
  clearOngoingLiveNotification,
  getNotificationStatus,
  requestNotificationAccess,
  sendSilentCompletionNotification,
  syncOngoingLiveNotification,
  type NotificationStatus,
} from '../utils/notifications';

const TIMERS_STORAGE_KEY = 'silent_live_timer_items_v1';
const PREFS_STORAGE_KEY = 'silent_live_timer_prefs_v1';
const BASE_DOC_TITLE = 'Silent Live Timer — サイレントタイマー';

const DEFAULT_PREFS: AppPreferences = {
  theme: 'dark',
  use24Hour: true,
  liveUpdatePinnedId: null,
};

function loadInitialTimers(): SilentTimer[] {
  try {
    const raw = localStorage.getItem(TIMERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SilentTimer =>
        typeof item === 'object' &&
        item !== null &&
        typeof item.id === 'string' &&
        typeof item.targetEndTime === 'number'
    );
  } catch {
    return [];
  }
}

function loadInitialPrefs(): AppPreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);
    return {
      theme: parsed?.theme === 'light' ? 'light' : 'dark',
      use24Hour: typeof parsed?.use24Hour === 'boolean' ? parsed.use24Hour : true,
      liveUpdatePinnedId:
        typeof parsed?.liveUpdatePinnedId === 'string'
          ? parsed.liveUpdatePinnedId
          : null,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `timer-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function useTimers() {
  const [timers, setTimers] = useState<SilentTimer[]>(loadInitialTimers);
  const [prefs, setPrefs] = useState<AppPreferences>(loadInitialPrefs);
  const [now, setNow] = useState<number>(() => Date.now());
  const [notificationStatus, setNotificationStatus] = useState<NotificationStatus>(
    getNotificationStatus
  );

  const notifiedRingingIdsRef = useRef<Set<string>>(new Set());

  // Sync HTML root dark class
  useEffect(() => {
    const root = document.documentElement;
    if (prefs.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [prefs.theme]);

  // Persist timers & preferences
  useEffect(() => {
    try {
      localStorage.setItem(TIMERS_STORAGE_KEY, JSON.stringify(timers));
    } catch {
      // Ignore quota errors
    }
  }, [timers]);

  useEffect(() => {
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore quota errors
    }
  }, [prefs]);

  // 250ms drift-free clock ticker + completion detection
  useEffect(() => {
    const tick = () => {
      const currentNow = Date.now();
      setNow(currentNow);

      setTimers((prev) => {
        let changed = false;
        const next = prev.map((timer) => {
          if (timer.status === 'running' && currentNow >= timer.targetEndTime) {
            changed = true;
            return {
              ...timer,
              status: 'ringing' as const,
              remainingMs: 0,
              completedAt: timer.targetEndTime,
            };
          }
          return timer;
        });
        return changed ? next : prev;
      });
    };

    tick();
    const intervalId = window.setInterval(tick, 250);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        tick();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Derive active & ringing timers
  const ringingTimers = useMemo(
    () =>
      timers
        .filter((t) => t.status === 'ringing')
        .sort((a, b) => (a.completedAt ?? a.targetEndTime) - (b.completedAt ?? b.targetEndTime)),
    [timers]
  );

  const runningTimers = useMemo(
    () =>
      timers
        .filter((t) => t.status === 'running')
        .sort((a, b) => a.targetEndTime - b.targetEndTime),
    [timers]
  );

  const liveTrackableTimers = useMemo(
    () =>
      timers
        .filter((t) => t.status === 'ringing' || t.status === 'running' || t.status === 'paused')
        .sort((a, b) => {
          const priority = { ringing: 0, running: 1, paused: 2, completed: 3 };
          if (priority[a.status] !== priority[b.status]) {
            return priority[a.status] - priority[b.status];
          }
          return getTimerRemainingMs(a, now) - getTimerRemainingMs(b, now);
        }),
    [timers, now]
  );

  const featuredLiveTimer = useMemo(() => {
    if (liveTrackableTimers.length === 0) return null;
    if (prefs.liveUpdatePinnedId) {
      const pinned = liveTrackableTimers.find((t) => t.id === prefs.liveUpdatePinnedId);
      if (pinned) return pinned;
    }
    return liveTrackableTimers[0];
  }, [liveTrackableTimers, prefs.liveUpdatePinnedId]);

  // Fire silent browser notifications when a timer newly enters 'ringing'
  useEffect(() => {
    const activeRingingIds = new Set(ringingTimers.map((t) => t.id));
    for (const id of Array.from(notifiedRingingIdsRef.current)) {
      if (!activeRingingIds.has(id)) {
        notifiedRingingIdsRef.current.delete(id);
      }
    }

    for (const timer of ringingTimers) {
      if (!notifiedRingingIdsRef.current.has(timer.id)) {
        notifiedRingingIdsRef.current.add(timer.id);
        sendSilentCompletionNotification(timer, prefs.use24Hour);
      }
    }
  }, [ringingTimers, prefs.use24Hour]);

  // Repeating vibration loop for ringing timers with vibration enabled
  const activeVibratingTimer = useMemo(
    () => ringingTimers.find((t) => t.vibrationEnabled) ?? null,
    [ringingTimers]
  );

  useEffect(() => {
    if (!activeVibratingTimer) {
      stopVibration();
      return;
    }

    const spec = VIBRATION_PATTERNS[activeVibratingTimer.vibrationPattern];
    triggerVibrationPattern(spec.id);
    const loopId = window.setInterval(() => {
      triggerVibrationPattern(spec.id);
    }, spec.repeatIntervalMs);

    return () => {
      window.clearInterval(loopId);
      stopVibration();
    };
  }, [activeVibratingTimer?.id, activeVibratingTimer?.vibrationPattern]);

  // Sync document.title and ongoing Live Update browser notification
  useEffect(() => {
    if (ringingTimers.length > 0) {
      const top = ringingTimers[0];
      const label = getTimerDisplayName(top, prefs.use24Hour);
      document.title = `[終了] ${label} · Silent Live Timer`;
      clearOngoingLiveNotification();
      return;
    }

    if (featuredLiveTimer && featuredLiveTimer.status === 'running') {
      const remaining = getTimerRemainingMs(featuredLiveTimer, now);
      const formatted = formatCountdown(remaining);
      const label = getTimerDisplayName(featuredLiveTimer, prefs.use24Hour);
      document.title = `${formatted} · ${label}`;
      syncOngoingLiveNotification(
        featuredLiveTimer,
        remaining,
        runningTimers.length,
        prefs.use24Hour
      );
      return;
    }

    document.title = BASE_DOC_TITLE;
    clearOngoingLiveNotification();
  }, [ringingTimers, featuredLiveTimer, runningTimers.length, now, prefs.use24Hour]);

  // CRUD & control handlers
  const addTimer = useCallback((input: CreateTimerInput): SilentTimer => {
    const currentNow = Date.now();
    const { targetEndTime, durationMs } = computeTargetEndTime(
      input.hour24,
      input.minute,
      currentNow
    );

    const created: SilentTimer = {
      id: generateId(),
      name: input.name.trim(),
      createdAt: currentNow,
      targetEndTime,
      totalDurationMs: durationMs,
      remainingMs: durationMs,
      status: 'running',
      vibrationEnabled: input.vibrationEnabled,
      vibrationPattern: input.vibrationPattern,
      completedAt: null,
    };

    setTimers((prev) => [created, ...prev]);
    return created;
  }, []);

  const pauseTimer = useCallback((id: string) => {
    const currentNow = Date.now();
    setTimers((prev) =>
      prev.map((timer) => {
        if (timer.id !== id || timer.status !== 'running') return timer;
        const remaining = Math.max(0, timer.targetEndTime - currentNow);
        return {
          ...timer,
          status: 'paused',
          remainingMs: remaining,
        };
      })
    );
  }, []);

  const resumeTimer = useCallback((id: string) => {
    const currentNow = Date.now();
    setTimers((prev) =>
      prev.map((timer) => {
        if (timer.id !== id || timer.status !== 'paused') return timer;
        const remaining = Math.max(1000, timer.remainingMs);
        return {
          ...timer,
          status: 'running',
          targetEndTime: currentNow + remaining,
        };
      })
    );
  }, []);

  const extendTimer = useCallback((id: string, extraMinutes: number) => {
    const extraMs = extraMinutes * 60 * 1000;
    const currentNow = Date.now();

    setTimers((prev) =>
      prev.map((timer) => {
        if (timer.id !== id) return timer;
        if (timer.status === 'running') {
          return {
            ...timer,
            targetEndTime: timer.targetEndTime + extraMs,
            totalDurationMs: timer.totalDurationMs + extraMs,
          };
        }
        if (timer.status === 'paused') {
          return {
            ...timer,
            remainingMs: timer.remainingMs + extraMs,
            totalDurationMs: timer.totalDurationMs + extraMs,
          };
        }
        // Ringing or completed -> snooze / re-run for extraMinutes
        return {
          ...timer,
          createdAt: currentNow,
          targetEndTime: currentNow + extraMs,
          totalDurationMs: extraMs,
          remainingMs: extraMs,
          status: 'running',
          completedAt: null,
        };
      })
    );
  }, []);

  const stopTimer = useCallback((id: string) => {
    setTimers((prev) =>
      prev.map((timer) =>
        timer.id === id
          ? {
              ...timer,
              status: 'completed',
              remainingMs: 0,
              completedAt: timer.completedAt ?? Date.now(),
            }
          : timer
      )
    );
  }, []);

  const stopAllRinging = useCallback(() => {
    stopVibration();
    const currentNow = Date.now();
    setTimers((prev) =>
      prev.map((timer) =>
        timer.status === 'ringing'
          ? {
              ...timer,
              status: 'completed',
              remainingMs: 0,
              completedAt: timer.completedAt ?? currentNow,
            }
          : timer
      )
    );
  }, []);

  const restartTimer = useCallback((id: string) => {
    const currentNow = Date.now();
    setTimers((prev) =>
      prev.map((timer) => {
        if (timer.id !== id) return timer;
        const duration = Math.max(60_000, timer.totalDurationMs);
        return {
          ...timer,
          createdAt: currentNow,
          targetEndTime: currentNow + duration,
          totalDurationMs: duration,
          remainingMs: duration,
          status: 'running',
          completedAt: null,
        };
      })
    );
  }, []);

  const updateTimerName = useCallback((id: string, name: string) => {
    setTimers((prev) =>
      prev.map((timer) =>
        timer.id === id ? { ...timer, name: name.trim() } : timer
      )
    );
  }, []);

  const toggleTimerVibration = useCallback((id: string) => {
    setTimers((prev) =>
      prev.map((timer) =>
        timer.id === id
          ? { ...timer, vibrationEnabled: !timer.vibrationEnabled }
          : timer
      )
    );
  }, []);

  const updateTimerVibrationPattern = useCallback(
    (id: string, pattern: VibrationPatternId) => {
      setTimers((prev) =>
        prev.map((timer) =>
          timer.id === id ? { ...timer, vibrationPattern: pattern } : timer
        )
      );
    },
    []
  );

  const deleteTimer = useCallback((id: string) => {
    setTimers((prev) => prev.filter((timer) => timer.id !== id));
    setPrefs((prev) =>
      prev.liveUpdatePinnedId === id ? { ...prev, liveUpdatePinnedId: null } : prev
    );
  }, []);

  const clearCompletedTimers = useCallback(() => {
    setTimers((prev) => prev.filter((timer) => timer.status !== 'completed'));
  }, []);

  const setTheme = useCallback((theme: ThemeMode) => {
    setPrefs((prev) => ({ ...prev, theme }));
  }, []);

  const toggleTheme = useCallback(() => {
    setPrefs((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  }, []);

  const setUse24Hour = useCallback((use24Hour: boolean) => {
    setPrefs((prev) => ({ ...prev, use24Hour }));
  }, []);

  const setLiveUpdatePinnedId = useCallback((liveUpdatePinnedId: string | null) => {
    setPrefs((prev) => ({ ...prev, liveUpdatePinnedId }));
  }, []);

  const requestNotifications = useCallback(async () => {
    const result = await requestNotificationAccess();
    setNotificationStatus(result);
    return result;
  }, []);

  return {
    timers,
    now,
    prefs,
    ringingTimers,
    runningTimers,
    liveTrackableTimers,
    featuredLiveTimer,
    notificationStatus,
    addTimer,
    pauseTimer,
    resumeTimer,
    extendTimer,
    stopTimer,
    stopAllRinging,
    restartTimer,
    updateTimerName,
    toggleTimerVibration,
    updateTimerVibrationPattern,
    deleteTimer,
    clearCompletedTimers,
    setTheme,
    toggleTheme,
    setUse24Hour,
    setLiveUpdatePinnedId,
    requestNotifications,
  };
}
