import type { SilentTimer } from '../types/timer';

export interface TargetTimeCalculation {
  targetEndTime: number;
  isTomorrow: boolean;
  durationMs: number;
}

export function computeTargetEndTime(
  hour24: number,
  minute: number,
  nowMs: number = Date.now()
): TargetTimeCalculation {
  const target = new Date(nowMs);
  target.setHours(hour24, minute, 0, 0);

  let isTomorrow = false;
  if (target.getTime() <= nowMs) {
    target.setDate(target.getDate() + 1);
    isTomorrow = true;
  }

  const targetEndTime = target.getTime();
  return {
    targetEndTime,
    isTomorrow,
    durationMs: Math.max(1000, targetEndTime - nowMs),
  };
}

export function pad2(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(2, '0');
}

export function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
  }
  return `${pad2(minutes)}:${pad2(seconds)}`;
}

export function formatOverdue(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `+${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
  }
  return `+${pad2(minutes)}:${pad2(seconds)}`;
}

export function formatDurationSummary(ms: number): string {
  const totalMinutes = Math.max(1, Math.round(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours > 0 && minutes > 0) {
    return `${hours}時間${minutes}分`;
  }
  if (hours > 0) {
    return `${hours}時間`;
  }
  return `${minutes}分`;
}

export function formatClockTime(epochMs: number, use24Hour: boolean): string {
  const d = new Date(epochMs);
  const h24 = d.getHours();
  const min = pad2(d.getMinutes());
  if (use24Hour) {
    return `${pad2(h24)}:${min}`;
  }
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${min} ${period}`;
}

export function getTimerDisplayName(
  timer: Pick<SilentTimer, 'name' | 'targetEndTime'>,
  use24Hour: boolean
): string {
  const trimmed = timer.name.trim();
  if (trimmed.length > 0) {
    return trimmed;
  }
  return `${formatClockTime(timer.targetEndTime, use24Hour)} のタイマー`;
}

export function getTimerRemainingMs(timer: SilentTimer, nowMs: number): number {
  if (timer.status === 'running') {
    return Math.max(0, timer.targetEndTime - nowMs);
  }
  if (timer.status === 'paused') {
    return Math.max(0, timer.remainingMs);
  }
  return 0;
}

export function getTimerProgressRatio(timer: SilentTimer, nowMs: number): number {
  if (timer.status === 'ringing' || timer.status === 'completed') {
    return 1;
  }
  const remaining = getTimerRemainingMs(timer, nowMs);
  if (timer.totalDurationMs <= 0) {
    return 1;
  }
  const elapsed = timer.totalDurationMs - remaining;
  return Math.min(1, Math.max(0, elapsed / timer.totalDurationMs));
}
