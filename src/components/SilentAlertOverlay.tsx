import React from 'react';
import { BellRing, Plus, Square, Vibrate, VibrateOff, VolumeX } from 'lucide-react';
import type { SilentTimer } from '../types/timer';
import {
  formatClockTime,
  formatOverdue,
  getTimerDisplayName,
} from '../utils/time';
import { VIBRATION_PATTERNS } from '../utils/vibration';

interface SilentAlertOverlayProps {
  ringingTimers: SilentTimer[];
  now: number;
  use24Hour: boolean;
  onStop: (id: string) => void;
  onStopAll: () => void;
  onSnooze: (id: string, minutes: number) => void;
}

export const SilentAlertOverlay: React.FC<SilentAlertOverlayProps> = ({
  ringingTimers,
  now,
  use24Hour,
  onStop,
  onStopAll,
  onSnooze,
}) => {
  if (ringingTimers.length === 0) {
    return null;
  }

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="silent-alert-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#101318]/65 p-4 backdrop-blur-sm sm:items-center"
    >
      <div className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-[#B3261E]/35 bg-white p-6 shadow-2xl dark:border-[#F2B8B5]/35 dark:bg-[#1A1E26]">
        {/* Calm visual pulse halo (respects prefers-reduced-motion via CSS) */}
        <div
          aria-hidden="true"
          className="animate-silent-pulse pointer-events-none absolute inset-0 rounded-3xl border-2 border-[#B3261E]/35 dark:border-[#F2B8B5]/40"
        />

        <div className="relative flex flex-col gap-5">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FCEEEE] text-[#B3261E] dark:bg-[#3A2326] dark:text-[#F2B8B5]">
                <BellRing className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="silent-alert-title"
                  className="text-lg font-semibold text-[#111318] dark:text-[#F0F3F8]"
                >
                  タイマー終了（サイレント）
                </h2>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#5B6270] dark:text-[#9DA5B4]">
                  <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>音声は鳴らしていません</span>
                </p>
              </div>
            </div>
          </div>

          {/* Ringing timer list (handles simultaneous completions gracefully) */}
          <div className="flex max-h-[55vh] flex-col gap-3 overflow-y-auto">
            {ringingTimers.map((timer) => {
              const label = getTimerDisplayName(timer, use24Hour);
              const overdue = Math.max(
                0,
                now - (timer.completedAt ?? timer.targetEndTime)
              );

              return (
                <div
                  key={timer.id}
                  className="flex flex-col gap-4 rounded-2xl border border-[#101318]/10 bg-[#F6F8FC] p-4 dark:border-white/10 dark:bg-[#141820]"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-base font-semibold text-[#111318] dark:text-[#F0F3F8]">
                        {label}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5B6270] dark:text-[#9DA5B4]">
                        <span className="font-mono tabular-nums">
                          予定時刻 {formatClockTime(timer.targetEndTime, use24Hour)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          {timer.vibrationEnabled ? (
                            <>
                              <Vibrate className="h-3.5 w-3.5 text-[#B3261E] dark:text-[#F2B8B5]" aria-hidden="true" />
                              <span>
                                バイブ動作中（{VIBRATION_PATTERNS[timer.vibrationPattern].label}）
                              </span>
                            </>
                          ) : (
                            <>
                              <VibrateOff className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>視覚アラートのみ</span>
                            </>
                          )}
                        </span>
                      </div>
                    </div>

                    <span className="shrink-0 font-mono text-2xl font-semibold text-[#B3261E] tabular-nums dark:text-[#F2B8B5]">
                      {formatOverdue(overdue)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onStop(timer.id)}
                      className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#B3261E] px-4 text-sm font-semibold text-white transition-transform hover:bg-[#941E18] active:scale-[0.98] dark:bg-[#F2B8B5] dark:text-[#601410] dark:hover:bg-[#F6CBC9]"
                    >
                      <Square className="h-4 w-4 fill-current" aria-hidden="true" />
                      <span>停止</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSnooze(timer.id, 5)}
                      className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-[#101318]/12 bg-white px-4 text-sm font-medium text-[#111318] transition-colors hover:bg-[#ECEFF6] dark:border-white/12 dark:bg-[#232833] dark:text-[#E2E5EC] dark:hover:bg-[#2D3442] whitespace-nowrap"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>5分スヌーズ</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {ringingTimers.length > 1 && (
            <button
              type="button"
              onClick={onStopAll}
              className="min-h-[48px] w-full rounded-xl border border-[#101318]/15 text-sm font-semibold text-[#111318] transition-colors hover:bg-[#ECEFF6] dark:border-white/15 dark:text-[#E2E5EC] dark:hover:bg-[#232833]"
            >
              すべてのアラートを停止（{ringingTimers.length}件）
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
