export type TimerStatus = 'running' | 'paused' | 'ringing' | 'completed';

export type VibrationPatternId = 'standard' | 'strong' | 'gentle' | 'continuous';

export type TimerFilter = 'all' | 'active' | 'inactive';

export type ThemeMode = 'dark' | 'light';

export interface SilentTimer {
  id: string;
  name: string;
  createdAt: number;
  targetEndTime: number;
  totalDurationMs: number;
  remainingMs: number;
  status: TimerStatus;
  vibrationEnabled: boolean;
  vibrationPattern: VibrationPatternId;
  completedAt: number | null;
}

export interface AppPreferences {
  theme: ThemeMode;
  use24Hour: boolean;
  liveUpdatePinnedId: string | null;
}

export interface CreateTimerInput {
  hour24: number;
  minute: number;
  name: string;
  vibrationEnabled: boolean;
  vibrationPattern: VibrationPatternId;
}
