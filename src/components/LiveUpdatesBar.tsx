import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  Plus,
  Square,
  Timer as TimerIcon,
  Vibrate,
  VibrateOff,
} from 'lucide-react';
import type { SilentTimer } from '../types/timer';
import {
  formatClockTime,
  formatCountdown,
  formatOverdue,
  getTimerDisplayName,
  getTimerProgressRatio,
  getTimerRemainingMs,
} from '../utils/time';
import { VIBRATION_PATTERNS } from '../utils/vibration';

interface LiveUpdatesBarProps {
  featuredTimer: SilentTimer | null;
  trackableTimers: SilentTimer[];
  now: number;
  use24Hour: boolean;
  onSelectPinned: (id: string) => void;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onExtend: (id: string, minutes: number) => void;
  onStop: (id: string) => void;
}

export const LiveUpdatesBar: React.FC<LiveUpdatesBarProps> = ({
  featuredTimer,
  trackableTimers,
  now,
  use24Hour,
  onSelectPinned,
  onPause,
  onResume,
  onExtend,
  onStop,
}) => {
  const [expanded, setExpanded] = useState<boolean>(true);

  if (!featuredTimer) {
    return (
      <section
        aria-label="Live Updates ステータス"
        className="rounded-2xl border border-[#101318]/8 bg-white px-4 py-3.5 dark:border-white/8 dark:bg-[#1A1E26]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 text-sm text-[#5B6270] dark:text-[#9DA5B4]">
            <TimerIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="font-medium text-[#111318] dark:text-[#E2E5EC]">
              Live Updates
            </span>
            <span aria-hidden="true">·</span>
            <span>稼働中のタイマーを開始すると、ここに残り時間とアラーム名が常時表示されます</span>
          </div>
        </div>
      </section>
    );
  }

  const isRinging = featuredTimer.status === 'ringing';
  const isPaused = featuredTimer.status === 'paused';
  const remainingMs = getTimerRemainingMs(featuredTimer, now);
  const overdueMs = isRinging
    ? Math.max(0, now - (featuredTimer.completedAt ?? featuredTimer.targetEndTime))
    : 0;
  // Android 16 guideline: identical timestamp/duration format between collapsed chip & expanded card
  const formattedTime = isRinging
    ? formatOverdue(overdueMs)
    : formatCountdown(remainingMs);
  const displayName = getTimerDisplayName(featuredTimer, use24Hour);
  const progress = getTimerProgressRatio(featuredTimer, now);
  const progressPercent = Math.round(progress * 100);
  const otherCount = Math.max(0, trackableTimers.length - 1);

  return (
    <section
      aria-label="Android 16 Live Updates"
      className={`overflow-hidden rounded-2xl border transition-colors ${
        isRinging
          ? 'border-[#B3261E]/40 bg-[#FCEEEE] dark:border-[#F2B8B5]/40 dark:bg-[#2A1B1E]'
          : 'border-[#101318]/10 bg-white dark:border-white/10 dark:bg-[#1A1E26]'
      }`}
    >
      {/* Collapsed Android 16 Status Bar Chip Row (always visible, interactive toggle) */}
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[#101318]/[0.03] dark:hover:bg-white/[0.03] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#2B5BB5] dark:focus-visible:outline-[#A8C7FA]"
      >
        <div className="flex min-w-0 items-center gap-3">
          {/* Status bar chip icon + remaining time capsule (functional Android Live Updates chip) */}
          <span
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 font-mono text-xs font-semibold tabular-nums ${
              isRinging
                ? 'bg-[#B3261E] text-white dark:bg-[#F2B8B5] dark:text-[#601410]'
                : isPaused
                ? 'bg-[#ECEFF6] text-[#374151] dark:bg-[#2B3140] dark:text-[#CBD2DF]'
                : 'bg-[#2B5BB5] text-white dark:bg-[#A8C7FA] dark:text-[#062E6F]'
            }`}
          >
            <TimerIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{formattedTime}</span>
          </span>

          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate text-sm font-semibold text-[#111318] dark:text-[#F0F3F8]">
              {displayName}
            </span>
            <span className="hidden text-xs text-[#5B6270] sm:inline dark:text-[#9DA5B4]">
              · {isRinging ? '終了' : isPaused ? '一時停止' : 'Live Updates'}
              {otherCount > 0 ? ` · 他${otherCount}件` : ''}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 text-xs text-[#5B6270] dark:text-[#9DA5B4]">
          <span className="hidden font-mono tabular-nums md:inline">
            {formatClockTime(featuredTimer.targetEndTime, use24Hour)} 終了
          </span>
          {expanded ? (
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          )}
        </div>
      </button>

      {/* Expanded Android 16 Notification.ProgressStyle Card */}
      {expanded && (
        <div className="border-t border-[#101318]/8 px-4 pb-4 pt-3.5 dark:border-white/8">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            {/* Left: Alarm name, status metadata, and remaining time */}
            <div className="flex min-w-0 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#5B6270] dark:text-[#9DA5B4]">
                <span>Live Updates</span>
                <span aria-hidden="true">·</span>
                <span>
                  {isRinging
                    ? '設定時刻に到達'
                    : isPaused
                    ? '一時停止中'
                    : 'サイレント稼働中'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  {featuredTimer.vibrationEnabled ? (
                    <>
                      <Vibrate className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        バイブON（{VIBRATION_PATTERNS[featuredTimer.vibrationPattern].label}）
                      </span>
                    </>
                  ) : (
                    <>
                      <VibrateOff className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>バイブOFF</span>
                    </>
                  )}
                </span>
              </div>

              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <p className="truncate text-lg font-semibold text-[#111318] dark:text-[#F0F3F8]">
                  {displayName}
                </p>
                <p
                  className={`font-mono text-2xl font-semibold tabular-nums sm:text-3xl ${
                    isRinging
                      ? 'text-[#B3261E] dark:text-[#F2B8B5]'
                      : 'text-[#2B5BB5] dark:text-[#A8C7FA]'
                  }`}
                >
                  {formattedTime}
                </p>
              </div>
            </div>

            {/* Right: Inline notification action buttons (44px touch targets) */}
            <div className="flex flex-wrap items-center gap-2">
              {isRinging ? (
                <>
                  <button
                    type="button"
                    onClick={() => onStop(featuredTimer.id)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#B3261E] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#941E18] dark:bg-[#F2B8B5] dark:text-[#601410] dark:hover:bg-[#F6CBC9] whitespace-nowrap shrink-0"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    <span>アラートを停止</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onExtend(featuredTimer.id, 5)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#101318]/12 bg-white px-3.5 text-xs font-medium text-[#111318] transition-colors hover:bg-[#ECEFF6] dark:border-white/12 dark:bg-[#232833] dark:text-[#E2E5EC] dark:hover:bg-[#2D3442] whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>5分延長</span>
                  </button>
                </>
              ) : (
                <>
                  {isPaused ? (
                    <button
                      type="button"
                      onClick={() => onResume(featuredTimer.id)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#2B5BB5] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#224B99] dark:bg-[#A8C7FA] dark:text-[#062E6F] dark:hover:bg-[#BDD5FC] whitespace-nowrap shrink-0"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                      <span>再開</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onPause(featuredTimer.id)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#101318]/12 bg-[#F6F8FC] px-3.5 text-xs font-medium text-[#111318] transition-colors hover:bg-[#ECEFF6] dark:border-white/12 dark:bg-[#232833] dark:text-[#E2E5EC] dark:hover:bg-[#2D3442] whitespace-nowrap shrink-0"
                    >
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>一時停止</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onExtend(featuredTimer.id, 1)}
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#101318]/12 bg-[#F6F8FC] px-3.5 text-xs font-medium text-[#111318] transition-colors hover:bg-[#ECEFF6] dark:border-white/12 dark:bg-[#232833] dark:text-[#E2E5EC] dark:hover:bg-[#2D3442] whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>1分</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onStop(featuredTimer.id)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#101318]/12 bg-[#F6F8FC] px-3.5 text-xs font-medium text-[#5B6270] transition-colors hover:bg-[#ECEFF6] hover:text-[#111318] dark:border-white/12 dark:bg-[#232833] dark:text-[#9DA5B4] dark:hover:bg-[#2D3442] dark:hover:text-[#E2E5EC] whitespace-nowrap shrink-0"
                  >
                    <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                    <span>終了</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Android 16 ProgressStyle Linear Track */}
          <div className="mt-4 flex flex-col gap-1.5">
            <div className="relative h-2 w-full overflow-hidden rounded-full bg-[#ECEFF6] dark:bg-[#262C38]">
              <div
                style={{ transform: `scaleX(${progress})` }}
                className={`h-full w-full origin-left rounded-full transition-transform duration-200 ${
                  isRinging
                    ? 'bg-[#B3261E] dark:bg-[#F2B8B5]'
                    : 'bg-[#2B5BB5] dark:bg-[#A8C7FA]'
                }`}
              />
            </div>
            <div className="flex items-center justify-between font-mono text-[11px] text-[#5B6270] tabular-nums dark:text-[#9DA5B4]">
              <span>開始 {formatClockTime(featuredTimer.createdAt, use24Hour)}</span>
              <span>{progressPercent}%</span>
              <span>終了 {formatClockTime(featuredTimer.targetEndTime, use24Hour)}</span>
            </div>
          </div>

          {/* Multi-timer switcher when 2+ timers are active */}
          {trackableTimers.length > 1 && (
            <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-[#101318]/8 pt-3 dark:border-white/8">
              <span className="mr-1 text-xs text-[#5B6270] dark:text-[#9DA5B4]">
                表示切替:
              </span>
              {trackableTimers.map((item) => {
                const isSelected = item.id === featuredTimer.id;
                const itemRemaining = getTimerRemainingMs(item, now);
                const itemTime =
                  item.status === 'ringing'
                    ? '終了'
                    : formatCountdown(itemRemaining);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectPinned(item.id)}
                    aria-pressed={isSelected}
                    className={`inline-flex min-h-[36px] max-w-[200px] items-center gap-1.5 rounded-lg px-2.5 text-xs transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-[#D3E3FD] font-semibold text-[#041E49] dark:bg-[#0842A0]/60 dark:text-[#D3E3FD]'
                        : 'bg-[#F6F8FC] text-[#5B6270] hover:bg-[#ECEFF6] hover:text-[#111318] dark:bg-[#232833] dark:text-[#9DA5B4] dark:hover:bg-[#2D3442] dark:hover:text-[#E2E5EC]'
                    }`}
                  >
                    <span className="truncate">
                      {getTimerDisplayName(item, use24Hour)}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums opacity-80">
                      {itemTime}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
