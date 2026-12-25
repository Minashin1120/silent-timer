import type { SilentTimer } from '../types/timer';
import {
  formatClockTime,
  formatCountdown,
  getTimerDisplayName,
} from './time';

export type NotificationStatus = NotificationPermission | 'unsupported';

const ONGOING_NOTIFICATION_TAG = 'silent-live-timer-ongoing';
let ongoingNotificationRef: Notification | null = null;
let lastOngoingSignature = '';

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationStatus(): NotificationStatus {
  if (!isNotificationSupported()) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotificationAccess(): Promise<NotificationStatus> {
  if (!isNotificationSupported()) {
    return 'unsupported';
  }
  try {
    const permission = await Notification.requestPermission();
    return permission;
  } catch {
    return Notification.permission;
  }
}

export function sendSilentCompletionNotification(
  timer: SilentTimer,
  use24Hour: boolean
): void {
  if (getNotificationStatus() !== 'granted') {
    return;
  }

  const label = getTimerDisplayName(timer, use24Hour);
  const endTime = formatClockTime(timer.targetEndTime, use24Hour);
  const vibNote = timer.vibrationEnabled
    ? 'バイブレーション動作中'
    : '完全サイレント通知';

  try {
    const notification = new Notification(`終了: ${label}`, {
      body: `設定時刻 ${endTime} になりました · ${vibNote}`,
      tag: `silent-timer-complete-${timer.id}`,
      silent: true,
      requireInteraction: true,
    });
    notification.onclick = () => {
      window.focus();
      notification.close();
    };
  } catch {
    // Some embedded contexts block Notification constructor silently
  }
}

export function syncOngoingLiveNotification(
  timer: SilentTimer | null,
  remainingMs: number,
  activeCount: number,
  use24Hour: boolean
): void {
  if (getNotificationStatus() !== 'granted') {
    return;
  }

  if (!timer || timer.status !== 'running') {
    clearOngoingLiveNotification();
    return;
  }

  // Update in-place once per minute boundary or when target timer changes to avoid OS spam
  const minuteBucket = Math.ceil(remainingMs / 60000);
  const label = getTimerDisplayName(timer, use24Hour);
  const signature = `${timer.id}:${label}:${minuteBucket}:${activeCount}`;

  if (signature === lastOngoingSignature) {
    return;
  }
  lastOngoingSignature = signature;

  const endTime = formatClockTime(timer.targetEndTime, use24Hour);
  const countdownText = formatCountdown(remainingMs);
  const extraCount = activeCount > 1 ? ` · 他${activeCount - 1}件稼働中` : '';

  try {
    ongoingNotificationRef = new Notification(`残り ${countdownText} · ${label}`, {
      body: `終了予定 ${endTime}${extraCount} · サイレント稼働中`,
      tag: ONGOING_NOTIFICATION_TAG,
      silent: true,
    });
    ongoingNotificationRef.onclick = () => {
      window.focus();
    };
  } catch {
    // Ignore restricted iframe notification calls
  }
}

export function clearOngoingLiveNotification(): void {
  lastOngoingSignature = '';
  if (ongoingNotificationRef) {
    try {
      ongoingNotificationRef.close();
    } catch {
      // Ignore already closed
    }
    ongoingNotificationRef = null;
  }
}
