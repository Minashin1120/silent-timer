import React, { useState } from 'react';
import {
  Check,
  Pause,
  Pencil,
  Pin,
  Play,
  Plus,
  RotateCcw,
  Square,
  Trash2,
  Vibrate,
  VibrateOff,
} from 'lucide-react';
import type { SilentTimer, VibrationPatternId } from '../types/timer';
import {
  formatClockTime,
  formatCountdown,
  formatOverdue,
  getTimerDisplayName,
  getTimerProgressRatio,
  getTimerRemainingMs,
} from '../utils/time';
import {
  triggerVibrationPattern,
  VIBRATION_PATTERN_LIST,
  VIBRATION_PATTERNS,
} from '../utils/vibration';

interface TimerCardProps {
  timer: SilentTimer;
  now: number;
  use24Hour: boolean;
  isPinnedToLive: boolean;
  showPinButton: boolean;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onExtend: (id: string, minutes: number) => void;
  onStop: (id: string) => void;
  onRestart: (id: string) => void;
  onUpdateName: (id: string, name: string) => void;
  onToggleVibration: (id: string) => void;
  onUpdateVibrationPattern: (id: string, pattern: VibrationPatternId) => void;
  onPinToLive: (id: string) => void;
  onDelete: (id: string) => void;
}

const RING_SIZE = 56;
const RING_STROKE = 4;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export const TimerCard: React.FC<TimerCardProps> = ({
  timer,
  now,
  use24Hour,
  isPinnedToLive,
  showPinButton,
  onPause,
  onResume,
  onExtend,
  onStop,
  onRestart,
  onUpdateName,
  onToggleVibration,
  onUpdateVibrationPattern,
  onPinToLive,
  onDelete,
}) => {
  const [isEditingName, setIsEditingName] = useState(false);
  const [draftName, setDraftName] = useState(timer.name);

  const isRunning = timer.status === 'running';
  const isPaused = timer.status === 'paused';
  const isRinging = timer.status === 'ringing';
  const isCompleted = timer.status === 'completed';

  const remainingMs = getTimerRemainingMs(timer, now);
  const overdueMs = isRinging
    ? Math.max(0, now - (timer.completedAt ?? timer.targetEndTime))
    : 0;
  const progress = getTimerProgressRatio(timer, now);
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - progress);

  const displayName = getTimerDisplayName(timer, use24Hour);
  const statusLabel = isRinging
    ? '終了'
    : isRunning
    ? '稼働中'
    : isPaused
    ? '一時停止'
    : '完了';

  const commitNameEdit = () => {
    onUpdateName(timer.id, draftName);
    setIsEditingName(false);
  };

  return (
    <article
      className={`flex flex-col gap-4 rounded-2xl border p-5 transition-colors ${
        isRinging
          ? 'border-[#B3261E]/45 bg-[#FCEEEE] dark:border-[#F2B8B5]/45 dark:bg-[#2A1B1E]'
          : isCompleted
          ? 'border-[#101318]/8 bg-[#F9FAFD] opacity-85 dark:border-white/8 dark:bg-[#161920]'
          : 'border-[#101318]/10 bg-white dark:border-white/10 dark:bg-[#1A1E26]'
      }`}
    >
      {/* Top row: Title (editable) & Pin / Delete actions */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          {isEditingName ? (
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                autoFocus
                maxLength={40}
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitNameEdit();
                  if (e.key === 'Escape') {
                    setDraftName(timer.name);
                    setIsEditingName(false);
                  }
                }}
                placeholder="名前なし（空欄可）"
                className="min-h-[40px] w-full rounded-lg border border-[#2B5BB5]/50 bg-[#F6F8FC] px-2.5 text-sm text-[#111318] focus:outline-none dark:border-[#A8C7FA]/50 dark:bg-[#141820] dark:text-[#E2E5EC]"
              />
              <button
                type="button"
                onClick={commitNameEdit}
                aria-label="タイマー名を保存"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#2B5BB5] text-white dark:bg-[#A8C7FA] dark:text-[#062E6F]"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <h3 className="truncate text-base font-semibold text-[#111318] dark:text-[#F0F3F8]">
                {displayName}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setDraftName(timer.name);
                  setIsEditingName(true);
                }}
                aria-label="タイマー名を編集"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#5B6270] transition-colors hover:bg-[#ECEFF6] hover:text-[#111318] dark:text-[#9DA5B4] dark:hover:bg-[#232833] dark:hover:text-[#E2E5EC]"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Clean unboxed inline metadata (Zero-Pill Discipline) */}
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5B6270] dark:text-[#9DA5B4]">
            <span>{statusLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {formatClockTime(timer.targetEndTime, use24Hour)} 終了
            </span>
            {timer.name.trim() === '' && (
              <>
                <span aria-hidden="true">·</span>
                <span>名称未設定</span>
              </>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {showPinButton && !isCompleted && (
            <button
              type="button"
              onClick={() => onPinToLive(timer.id)}
              aria-label="Live Updatesに固定表示"
              aria-pressed={isPinnedToLive}
              title="Live Updatesに固定表示"
              className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                isPinnedToLive
                  ? 'bg-[#D3E3FD] text-[#041E49] dark:bg-[#0842A0]/60 dark:text-[#D3E3FD]'
                  : 'text-[#5B6270] hover:bg-[#ECEFF6] hover:text-[#111318] dark:text-[#9DA5B4] dark:hover:bg-[#232833] dark:hover:text-[#E2E5EC]'
              }`}
            >
              <Pin className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onDelete(timer.id)}
            aria-label="タイマーを削除"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#5B6270] transition-colors hover:bg-[#FCEEEE] hover:text-[#B3261E] dark:text-[#9DA5B4] dark:hover:bg-[#3A2326] dark:hover:text-[#F2B8B5]"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Middle row: Progress ring + Tabular countdown */}
      <div className="flex items-center gap-4">
        <div className="relative flex shrink-0 items-center justify-center">
          <svg
            width={RING_SIZE}
            height={RING_SIZE}
            viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
            className="-rotate-90"
            aria-hidden="true"
          >
            <circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              fill="none"
              strokeWidth={RING_STROKE}
              className="stroke-[#ECEFF6] dark:stroke-[#262C38]"
            />
            <circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              fill="none"
              strokeWidth={RING_STROKE}
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={strokeDashoffset}
              className={`transition-[stroke-dashoffset] duration-200 ${
                isRinging
                  ? 'stroke-[#B3261E] dark:stroke-[#F2B8B5]'
                  : isPaused
                  ? 'stroke-[#868E9E] dark:stroke-[#6B7280]'
                  : 'stroke-[#2B5BB5] dark:stroke-[#A8C7FA]'
              }`}
            />
          </svg>
          <span className="absolute font-mono text-[11px] font-medium text-[#5B6270] tabular-nums dark:text-[#9DA5B4]">
            {Math.round(progress * 100)}%
          </span>
        </div>

        <div className="flex flex-col">
          <span
            className={`font-mono text-3xl font-semibold tracking-tight tabular-nums ${
              isRinging
                ? 'text-[#B3261E] dark:text-[#F2B8B5]'
                : isCompleted
                ? 'text-[#868E9E] dark:text-[#6B7280]'
                : 'text-[#111318] dark:text-[#F0F3F8]'
            }`}
          >
            {isRinging
              ? formatOverdue(overdueMs)
              : isCompleted
              ? '00:00'
              : formatCountdown(remainingMs)}
          </span>
          <span className="text-xs text-[#5B6270] dark:text-[#9DA5B4]">
            {isRinging
              ? '設定時刻を経過中'
              : isCompleted
              ? '完了済み'
              : '残り時間'}
          </span>
        </div>
      </div>

      {/* Per-Timer Vibration Control Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#101318]/8 pt-3 dark:border-white/8">
        <button
          type="button"
          onClick={() => onToggleVibration(timer.id)}
          aria-pressed={timer.vibrationEnabled}
          className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3 text-xs font-medium transition-colors whitespace-nowrap ${
            timer.vibrationEnabled
              ? 'bg-[#D3E3FD]/65 text-[#041E49] dark:bg-[#0842A0]/45 dark:text-[#D3E3FD]'
              : 'bg-[#F6F8FC] text-[#5B6270] hover:bg-[#ECEFF6] dark:bg-[#232833] dark:text-[#9DA5B4] dark:hover:bg-[#2D3442]'
          }`}
        >
          {timer.vibrationEnabled ? (
            <>
              <Vibrate className="h-3.5 w-3.5" aria-hidden="true" />
              <span>バイブ ON</span>
            </>
          ) : (
            <>
              <VibrateOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>バイブ OFF</span>
            </>
          )}
        </button>

        {timer.vibrationEnabled && (
          <div className="flex items-center gap-1.5">
            <label htmlFor={`vib-pattern-${timer.id}`} className="sr-only">
              振動パターン
            </label>
            <select
              id={`vib-pattern-${timer.id}`}
              value={timer.vibrationPattern}
              onChange={(e) => {
                const next = e.target.value as VibrationPatternId;
                onUpdateVibrationPattern(timer.id, next);
                triggerVibrationPattern(next);
              }}
              className="min-h-[40px] rounded-xl border border-[#101318]/12 bg-[#F6F8FC] px-2.5 text-xs font-medium text-[#111318] focus:border-[#2B5BB5] focus:outline-none dark:border-white/12 dark:bg-[#141820] dark:text-[#E2E5EC] dark:focus:border-[#A8C7FA]"
            >
              {VIBRATION_PATTERN_LIST.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {!timer.vibrationEnabled && (
          <span className="text-xs text-[#5B6270] dark:text-[#9DA5B4]">
            視覚アラートのみ
          </span>
        )}
      </div>

      {/* Bottom Action Bar (44px touch hitboxes) */}
      <div className="flex flex-wrap items-center gap-2">
        {isRinging && (
          <>
            <button
              type="button"
              onClick={() => onStop(timer.id)}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#B3261E] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#941E18] dark:bg-[#F2B8B5] dark:text-[#601410] dark:hover:bg-[#F6CBC9] whitespace-nowrap"
            >
              <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>停止</span>
            </button>
            <button
              type="button"
              onClick={() => onExtend(timer.id, 5)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-[#101318]/12 bg-white px-3.5 text-xs font-medium text-[#111318] transition-colors hover:bg-[#ECEFF6] dark:border-white/12 dark:bg-[#232833] dark:text-[#E2E5EC] dark:hover:bg-[#2D3442] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>5分スヌーズ</span>
            </button>
          </>
        )}

        {isRunning && (
          <>
            <button
              type="button"
              onClick={() => onPause(timer.id)}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#101318]/12 bg-[#F6F8FC] px-4 text-xs font-medium text-[#111318] transition-colors hover:bg-[#ECEFF6] dark:border-white/12 dark:bg-[#232833] dark:text-[#E2E5EC] dark:hover:bg-[#2D3442] whitespace-nowrap"
            >
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              <span>一時停止</span>
            </button>
            <button
              type="button"
              onClick={() => onExtend(timer.id, 1)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-[#101318]/12 bg-[#F6F8FC] px-3.5 text-xs font-medium text-[#111318] transition-colors hover:bg-[#ECEFF6] dark:border-white/12 dark:bg-[#232833] dark:text-[#E2E5EC] dark:hover:bg-[#2D3442] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>1分</span>
            </button>
          </>
        )}

        {isPaused && (
          <>
            <button
              type="button"
              onClick={() => onResume(timer.id)}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#2B5BB5] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#224B99] dark:bg-[#A8C7FA] dark:text-[#062E6F] dark:hover:bg-[#BDD5FC] whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>再開</span>
            </button>
            <button
              type="button"
              onClick={() => onExtend(timer.id, 1)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-[#101318]/12 bg-[#F6F8FC] px-3.5 text-xs font-medium text-[#111318] transition-colors hover:bg-[#ECEFF6] dark:border-white/12 dark:bg-[#232833] dark:text-[#E2E5EC] dark:hover:bg-[#2D3442] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>1分</span>
            </button>
          </>
        )}

        {isCompleted && (
          <button
            type="button"
            onClick={() => onRestart(timer.id)}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#101318]/12 bg-[#F6F8FC] px-4 text-xs font-medium text-[#111318] transition-colors hover:bg-[#ECEFF6] dark:border-white/12 dark:bg-[#232833] dark:text-[#E2E5EC] dark:hover:bg-[#2D3442] whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>同じ時間で再スタート</span>
          </button>
        )}
      </div>

      {/* Screen-reader detail */}
      <span className="sr-only">
        {timer.vibrationEnabled
          ? `バイブレーション有効: ${VIBRATION_PATTERNS[timer.vibrationPattern].label}`
          : 'バイブレーション無効'}
      </span>
    </article>
  );
};
