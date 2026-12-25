import React, { useMemo, useState } from 'react';
import { Play, Vibrate, VibrateOff, VolumeX, X } from 'lucide-react';
import type { CreateTimerInput, VibrationPatternId } from '../types/timer';
import {
  computeTargetEndTime,
  formatClockTime,
  formatDurationSummary,
} from '../utils/time';
import {
  isVibrationSupported,
  triggerVibrationPattern,
  VIBRATION_PATTERN_LIST,
} from '../utils/vibration';
import { MaterialTimePicker } from './MaterialTimePicker';

interface TimerComposerProps {
  now: number;
  use24Hour: boolean;
  onToggle24Hour: (use24Hour: boolean) => void;
  onCreateTimer: (input: CreateTimerInput) => void;
  onCloseSheet?: () => void;
}

function getDefaultTargetTime(): { hour24: number; minute: number } {
  const future = new Date(Date.now() + 15 * 60 * 1000);
  return {
    hour24: future.getHours(),
    minute: future.getMinutes(),
  };
}

export const TimerComposer: React.FC<TimerComposerProps> = ({
  now,
  use24Hour,
  onToggle24Hour,
  onCreateTimer,
  onCloseSheet,
}) => {
  const initial = useMemo(() => getDefaultTargetTime(), []);
  const [hour24, setHour24] = useState<number>(initial.hour24);
  const [minute, setMinute] = useState<number>(initial.minute);
  const [name, setName] = useState<string>('');
  const [vibrationEnabled, setVibrationEnabled] = useState<boolean>(true);
  const [vibrationPattern, setVibrationPattern] =
    useState<VibrationPatternId>('standard');
  const [isTestingHaptic, setIsTestingHaptic] = useState<boolean>(false);

  const vibSupported = useMemo(() => isVibrationSupported(), []);

  const targetCalc = useMemo(
    () => computeTargetEndTime(hour24, minute, now),
    [hour24, minute, now]
  );

  const applyQuickOffset = (offsetMinutes: number) => {
    const next = new Date(Date.now() + offsetMinutes * 60 * 1000);
    setHour24(next.getHours());
    setMinute(next.getMinutes());
  };

  const handleTestVibration = () => {
    triggerVibrationPattern(vibrationPattern);
    setIsTestingHaptic(true);
    window.setTimeout(() => setIsTestingHaptic(false), 360);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateTimer({
      hour24,
      minute,
      name,
      vibrationEnabled,
      vibrationPattern,
    });
    // Reset optional name and advance dial slightly for quick multi-timer entry
    setName('');
    const nextSuggested = getDefaultTargetTime();
    setHour24(nextSuggested.hour24);
    setMinute(nextSuggested.minute);
    onCloseSheet?.();
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      {/* Material 3 Clock Dial */}
      <MaterialTimePicker
        hour24={hour24}
        minute={minute}
        use24Hour={use24Hour}
        onChange={(h, m) => {
          setHour24(h);
          setMinute(m);
        }}
        onToggle24Hour={onToggle24Hour}
      />

      {/* Quick relative offset helpers */}
      <div className="flex items-center justify-between gap-2">
        {[5, 15, 30, 60].map((mins) => (
          <button
            key={mins}
            type="button"
            onClick={() => applyQuickOffset(mins)}
            className="min-h-[40px] flex-1 rounded-xl border border-[#101318]/8 bg-[#F6F8FC] text-xs font-medium text-[#374151] transition-colors hover:bg-[#ECEFF6] dark:border-white/8 dark:bg-[#141820] dark:text-[#CBD2DF] dark:hover:bg-[#232833] whitespace-nowrap"
          >
            {mins === 60 ? '+1時間' : `+${mins}分`}
          </button>
        ))}
      </div>

      {/* Live preview of calculated countdown */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-y border-[#101318]/8 py-3 text-xs text-[#5B6270] dark:border-white/8 dark:text-[#9DA5B4]">
        <div className="flex items-center gap-1.5">
          <span>{targetCalc.isTomorrow ? '翌日' : '本日'}</span>
          <span className="font-mono font-semibold text-[#111318] tabular-nums dark:text-[#E2E5EC]">
            {formatClockTime(targetCalc.targetEndTime, use24Hour)}
          </span>
          <span>に終了</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span>残り</span>
          <span className="font-mono font-semibold text-[#2B5BB5] tabular-nums dark:text-[#A8C7FA]">
            {formatDurationSummary(targetCalc.durationMs)}
          </span>
        </div>
      </div>

      {/* Optional Timer Name */}
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="timer-name-input"
          className="text-xs font-medium text-[#5B6270] dark:text-[#9DA5B4]"
        >
          タイマー名（空欄のままでも設定できます）
        </label>
        <div className="relative flex items-center">
          <input
            id="timer-name-input"
            type="text"
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="例: 会議終了、昼休憩、電車降車"
            className="min-h-[46px] w-full rounded-xl border border-[#101318]/12 bg-[#F6F8FC] px-3.5 pr-10 text-sm text-[#111318] placeholder:text-[#868E9E] focus:border-[#2B5BB5] focus:outline-none dark:border-white/12 dark:bg-[#141820] dark:text-[#E2E5EC] dark:placeholder:text-[#6B7280] dark:focus:border-[#A8C7FA]"
          />
          {name.length > 0 && (
            <button
              type="button"
              onClick={() => setName('')}
              aria-label="タイマー名をクリア"
              className="absolute right-1.5 flex h-9 w-9 items-center justify-center rounded-lg text-[#5B6270] hover:bg-[#ECEFF6] dark:text-[#9DA5B4] dark:hover:bg-[#232833]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Per-Timer Vibration Toggle & Pattern Selector */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {vibrationEnabled ? (
              <Vibrate className="h-4 w-4 text-[#2B5BB5] dark:text-[#A8C7FA]" aria-hidden="true" />
            ) : (
              <VibrateOff className="h-4 w-4 text-[#5B6270] dark:text-[#9DA5B4]" aria-hidden="true" />
            )}
            <div className="flex flex-col">
              <span className="text-sm font-medium text-[#111318] dark:text-[#E2E5EC]">
                バイブレーション
              </span>
              <span className="text-xs text-[#5B6270] dark:text-[#9DA5B4]">
                音声なし · {vibrationEnabled ? '終了時に振動で通知' : '画面の視覚アラートのみ'}
              </span>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={vibrationEnabled}
            aria-label="バイブレーションのオン・オフ"
            onClick={() => setVibrationEnabled((prev) => !prev)}
            className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5BB5] dark:focus-visible:outline-[#A8C7FA] ${
              vibrationEnabled
                ? 'border-[#2B5BB5] bg-[#2B5BB5] dark:border-[#A8C7FA] dark:bg-[#A8C7FA]'
                : 'border-[#101318]/20 bg-[#E2E7F2] dark:border-white/20 dark:bg-[#2B3140]'
            }`}
          >
            <span
              className={`inline-block h-6 w-6 rounded-full shadow-xs transition-transform ${
                vibrationEnabled
                  ? 'translate-x-6.5 bg-white dark:bg-[#062E6F]'
                  : 'translate-x-1 bg-[#5B6270] dark:bg-[#9DA5B4]'
              }`}
            />
          </button>
        </div>

        {vibrationEnabled && (
          <div className="flex flex-col gap-2.5 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#5B6270] dark:text-[#9DA5B4]">
                振動パターン
              </span>
              <button
                type="button"
                onClick={handleTestVibration}
                className={`min-h-[36px] rounded-lg px-2.5 text-xs font-medium text-[#2B5BB5] transition-colors hover:bg-[#2B5BB5]/10 dark:text-[#A8C7FA] dark:hover:bg-[#A8C7FA]/12 ${
                  isTestingHaptic ? 'animate-haptic-nudge' : ''
                }`}
              >
                テスト振動
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {VIBRATION_PATTERN_LIST.map((pattern) => {
                const selected = vibrationPattern === pattern.id;
                return (
                  <button
                    key={pattern.id}
                    type="button"
                    onClick={() => setVibrationPattern(pattern.id)}
                    aria-pressed={selected}
                    className={`flex min-h-[48px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5BB5] dark:focus-visible:outline-[#A8C7FA] ${
                      selected
                        ? 'border-[#2B5BB5]/50 bg-[#D3E3FD]/60 text-[#041E49] dark:border-[#A8C7FA]/55 dark:bg-[#0842A0]/45 dark:text-[#D3E3FD]'
                        : 'border-[#101318]/10 bg-[#F6F8FC] text-[#111318] hover:bg-[#ECEFF6] dark:border-white/10 dark:bg-[#141820] dark:text-[#E2E5EC] dark:hover:bg-[#232833]'
                    }`}
                  >
                    <span className="text-xs font-semibold leading-tight">
                      {pattern.label}
                    </span>
                    <span className="mt-0.5 text-[11px] leading-tight text-[#5B6270] dark:text-[#9DA5B4]">
                      {pattern.description}
                    </span>
                  </button>
                );
              })}
            </div>

            {!vibSupported && (
              <p className="text-[11px] text-[#5B6270] dark:text-[#9DA5B4]">
                お使いのブラウザはハードウェア振動に非対応のため、終了時は視覚アラートと通知でお知らせします。
              </p>
            )}
          </div>
        )}
      </div>

      {/* Primary Submit CTA */}
      <button
        type="submit"
        className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2B5BB5] px-5 text-sm font-semibold text-white transition-transform hover:bg-[#224B99] active:scale-[0.98] dark:bg-[#A8C7FA] dark:text-[#062E6F] dark:hover:bg-[#BDD5FC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5BB5] dark:focus-visible:outline-[#A8C7FA]"
      >
        <Play className="h-4 w-4 fill-current" aria-hidden="true" />
        <span>サイレントタイマーを開始</span>
      </button>

      <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#5B6270] dark:text-[#9DA5B4]">
        <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
        <span>音声は一切再生されません · 複数タイマー同時設定に対応</span>
      </div>
    </form>
  );
};
