import type { VibrationPatternId } from '../types/timer';

export interface VibrationPatternSpec {
  id: VibrationPatternId;
  label: string;
  description: string;
  sequence: number[];
  repeatIntervalMs: number;
}

export const VIBRATION_PATTERNS: Record<VibrationPatternId, VibrationPatternSpec> = {
  standard: {
    id: 'standard',
    label: '標準パルス',
    description: '2回ずつの明瞭な振動',
    sequence: [220, 140, 220],
    repeatIntervalMs: 1450,
  },
  strong: {
    id: 'strong',
    label: '強め連打',
    description: '気づきやすい3連振動',
    sequence: [380, 120, 380, 120, 380],
    repeatIntervalMs: 2100,
  },
  gentle: {
    id: 'gentle',
    label: 'やさしいリズム',
    description: '控えめで静かな短振動',
    sequence: [110, 180, 110, 300, 110],
    repeatIntervalMs: 1900,
  },
  continuous: {
    id: 'continuous',
    label: '連続バイブ',
    description: '長めの振動を一定間隔で反復',
    sequence: [800, 250],
    repeatIntervalMs: 1250,
  },
};

export const VIBRATION_PATTERN_LIST: VibrationPatternSpec[] = [
  VIBRATION_PATTERNS.standard,
  VIBRATION_PATTERNS.strong,
  VIBRATION_PATTERNS.gentle,
  VIBRATION_PATTERNS.continuous,
];

export function isVibrationSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.vibrate === 'function'
  );
}

export function triggerVibrationPattern(patternId: VibrationPatternId): boolean {
  if (!isVibrationSupported()) {
    return false;
  }
  try {
    return navigator.vibrate(VIBRATION_PATTERNS[patternId].sequence);
  } catch {
    return false;
  }
}

export function stopVibration(): void {
  if (!isVibrationSupported()) {
    return;
  }
  try {
    navigator.vibrate(0);
  } catch {
    // Ignore browser security restrictions when page is not focused
  }
}
