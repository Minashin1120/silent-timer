import React, { useCallback, useRef, useState } from 'react';
import { Clock, Keyboard } from 'lucide-react';
import { pad2 } from '../utils/time';

interface MaterialTimePickerProps {
  hour24: number;
  minute: number;
  use24Hour: boolean;
  onChange: (nextHour24: number, nextMinute: number) => void;
  onToggle24Hour: (use24Hour: boolean) => void;
}

type DialUnit = 'hour' | 'minute';
type InputMode = 'dial' | 'keyboard';

const DIAL_SIZE = 256;
const DIAL_CENTER = DIAL_SIZE / 2;
const OUTER_RADIUS = 98;
const INNER_RADIUS = 62;
const INNER_RING_THRESHOLD = 80;

const OUTER_HOURS_24 = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const INNER_HOURS_24 = [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];
const HOURS_12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTE_TICKS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

export const MaterialTimePicker: React.FC<MaterialTimePickerProps> = ({
  hour24,
  minute,
  use24Hour,
  onChange,
  onToggle24Hour,
}) => {
  const [activeUnit, setActiveUnit] = useState<DialUnit>('hour');
  const [inputMode, setInputMode] = useState<InputMode>('dial');
  const [isDragging, setIsDragging] = useState(false);
  const dialRef = useRef<HTMLDivElement | null>(null);

  const isPM = hour24 >= 12;
  const displayHour = use24Hour ? hour24 : hour24 % 12 === 0 ? 12 : hour24 % 12;

  const setPeriod = (targetPM: boolean) => {
    if (targetPM === isPM) return;
    const nextHour = targetPM ? (hour24 + 12) % 24 : (hour24 + 12) % 24;
    onChange(nextHour, minute);
  };

  const updateFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const el = dialRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;

      // Angle in degrees where 12 o'clock is 0 deg, increasing clockwise
      let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
      if (deg < 0) deg += 360;

      const dist = Math.hypot(dx, dy);

      if (activeUnit === 'hour') {
        const sector = Math.round(deg / 30) % 12; // 0..11
        if (use24Hour) {
          const isInner = dist < INNER_RING_THRESHOLD;
          const nextHour = isInner ? sector + 12 : sector;
          onChange(nextHour, minute);
        } else {
          const hour12 = sector === 0 ? 12 : sector;
          const nextHour24 = isPM
            ? hour12 === 12
              ? 12
              : hour12 + 12
            : hour12 === 12
            ? 0
            : hour12;
          onChange(nextHour24, minute);
        }
      } else {
        const nextMinute = Math.round(deg / 6) % 60;
        onChange(hour24, nextMinute);
      }
    },
    [activeUnit, hour24, isPM, minute, onChange, use24Hour]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if capture was already released
    }
    if (activeUnit === 'hour') {
      setActiveUnit('minute');
    }
  };

  // Compute hand geometry
  const isInnerSelected = activeUnit === 'hour' && use24Hour && hour24 >= 12;
  const handLength = isInnerSelected ? INNER_RADIUS : OUTER_RADIUS;
  const handAngleDeg =
    activeUnit === 'hour' ? (hour24 % 12) * 30 : minute * 6;
  const handRad = ((handAngleDeg - 90) * Math.PI) / 180;
  const knobX = DIAL_CENTER + Math.cos(handRad) * handLength;
  const knobY = DIAL_CENTER + Math.sin(handRad) * handLength;
  const isIntermediateMinute = activeUnit === 'minute' && minute % 5 !== 0;

  // Keyboard mode handlers
  const handleHourInput = (raw: string) => {
    const cleaned = raw.replace(/\D/g, '').slice(-2);
    if (cleaned === '') return;
    const num = parseInt(cleaned, 10);
    if (Number.isNaN(num)) return;

    if (use24Hour) {
      const clamped = Math.min(23, Math.max(0, num));
      onChange(clamped, minute);
    } else {
      const clamped12 = Math.min(12, Math.max(1, num));
      const next24 = isPM
        ? clamped12 === 12
          ? 12
          : clamped12 + 12
        : clamped12 === 12
        ? 0
        : clamped12;
      onChange(next24, minute);
    }
  };

  const handleMinuteInput = (raw: string) => {
    const cleaned = raw.replace(/\D/g, '').slice(-2);
    if (cleaned === '') return;
    const num = parseInt(cleaned, 10);
    if (Number.isNaN(num)) return;
    const clamped = Math.min(59, Math.max(0, num));
    onChange(hour24, clamped);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Top row: M3 title + 24h/12h segmented switch */}
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium text-[#5B6270] dark:text-[#9DA5B4]">
          終了時刻を選択
        </span>
        <div
          className="inline-flex items-center rounded-lg bg-[#ECEFF6] p-0.5 dark:bg-[#232833]"
          role="group"
          aria-label="時刻表記の切り替え"
        >
          <button
            type="button"
            onClick={() => onToggle24Hour(true)}
            className={`min-h-[36px] rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5BB5] dark:focus-visible:outline-[#A8C7FA] ${
              use24Hour
                ? 'bg-white text-[#111318] shadow-xs dark:bg-[#323A4A] dark:text-[#F0F3F8]'
                : 'text-[#5B6270] hover:text-[#111318] dark:text-[#9DA5B4] dark:hover:text-[#E2E5EC]'
            }`}
          >
            24時間
          </button>
          <button
            type="button"
            onClick={() => onToggle24Hour(false)}
            className={`min-h-[36px] rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5BB5] dark:focus-visible:outline-[#A8C7FA] ${
              !use24Hour
                ? 'bg-white text-[#111318] shadow-xs dark:bg-[#323A4A] dark:text-[#F0F3F8]'
                : 'text-[#5B6270] hover:text-[#111318] dark:text-[#9DA5B4] dark:hover:text-[#E2E5EC]'
            }`}
          >
            12時間
          </button>
        </div>
      </div>

      {/* Digital Time Display / Keyboard Input Row */}
      <div className="flex items-center justify-center gap-2">
        {inputMode === 'dial' ? (
          <>
            <button
              type="button"
              onClick={() => setActiveUnit('hour')}
              aria-pressed={activeUnit === 'hour'}
              aria-label="時を選択"
              className={`flex h-[76px] w-[96px] items-center justify-center rounded-2xl border font-mono text-[42px] font-medium leading-none tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5BB5] dark:focus-visible:outline-[#A8C7FA] ${
                activeUnit === 'hour'
                  ? 'border-[#2B5BB5]/40 bg-[#D3E3FD] text-[#041E49] dark:border-[#A8C7FA]/45 dark:bg-[#0842A0]/60 dark:text-[#D3E3FD]'
                  : 'border-transparent bg-[#ECEFF6] text-[#111318] hover:bg-[#E2E7F2] dark:bg-[#232833] dark:text-[#E2E5EC] dark:hover:bg-[#2B3140]'
              }`}
            >
              {pad2(displayHour)}
            </button>

            <span
              aria-hidden="true"
              className="px-0.5 font-mono text-[38px] font-medium leading-none text-[#5B6270] dark:text-[#9DA5B4]"
            >
              :
            </span>

            <button
              type="button"
              onClick={() => setActiveUnit('minute')}
              aria-pressed={activeUnit === 'minute'}
              aria-label="分を選択"
              className={`flex h-[76px] w-[96px] items-center justify-center rounded-2xl border font-mono text-[42px] font-medium leading-none tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5BB5] dark:focus-visible:outline-[#A8C7FA] ${
                activeUnit === 'minute'
                  ? 'border-[#2B5BB5]/40 bg-[#D3E3FD] text-[#041E49] dark:border-[#A8C7FA]/45 dark:bg-[#0842A0]/60 dark:text-[#D3E3FD]'
                  : 'border-transparent bg-[#ECEFF6] text-[#111318] hover:bg-[#E2E7F2] dark:bg-[#232833] dark:text-[#E2E5EC] dark:hover:bg-[#2B3140]'
              }`}
            >
              {pad2(minute)}
            </button>
          </>
        ) : (
          <>
            <div className="flex flex-col items-center gap-1.5">
              <input
                type="text"
                inputMode="numeric"
                aria-label="終了の時"
                value={pad2(displayHour)}
                onChange={(e) => handleHourInput(e.target.value)}
                className="h-[76px] w-[96px] rounded-2xl border border-[#2B5BB5]/50 bg-[#D3E3FD]/55 text-center font-mono text-[40px] font-medium text-[#041E49] tabular-nums focus:border-[#2B5BB5] focus:outline-none dark:border-[#A8C7FA]/50 dark:bg-[#0842A0]/40 dark:text-[#D3E3FD] dark:focus:border-[#A8C7FA]"
              />
              <span className="text-xs text-[#5B6270] dark:text-[#9DA5B4]">時</span>
            </div>

            <span
              aria-hidden="true"
              className="mb-5 px-0.5 font-mono text-[38px] font-medium leading-none text-[#5B6270] dark:text-[#9DA5B4]"
            >
              :
            </span>

            <div className="flex flex-col items-center gap-1.5">
              <input
                type="text"
                inputMode="numeric"
                aria-label="終了の分"
                value={pad2(minute)}
                onChange={(e) => handleMinuteInput(e.target.value)}
                className="h-[76px] w-[96px] rounded-2xl border border-[#2B5BB5]/30 bg-[#ECEFF6] text-center font-mono text-[40px] font-medium text-[#111318] tabular-nums focus:border-[#2B5BB5] focus:outline-none dark:border-white/10 dark:bg-[#232833] dark:text-[#E2E5EC] dark:focus:border-[#A8C7FA]"
              />
              <span className="text-xs text-[#5B6270] dark:text-[#9DA5B4]">分</span>
            </div>
          </>
        )}

        {/* Material 3 AM/PM vertical toggle when 12-hour mode is active */}
        {!use24Hour && (
          <div
            className="ml-1.5 flex h-[76px] w-[52px] flex-col overflow-hidden rounded-xl border border-[#101318]/12 dark:border-white/12"
            role="group"
            aria-label="午前・午後の切り替え"
          >
            <button
              type="button"
              onClick={() => setPeriod(false)}
              className={`flex flex-1 items-center justify-center text-xs font-semibold transition-colors ${
                !isPM
                  ? 'bg-[#F2D7D5] text-[#410E0B] dark:bg-[#5B3F46] dark:text-[#FFD8E4]'
                  : 'bg-[#ECEFF6] text-[#5B6270] hover:text-[#111318] dark:bg-[#232833] dark:text-[#9DA5B4] dark:hover:text-[#E2E5EC]'
              }`}
            >
              AM
            </button>
            <div className="h-px bg-[#101318]/12 dark:bg-white/12" />
            <button
              type="button"
              onClick={() => setPeriod(true)}
              className={`flex flex-1 items-center justify-center text-xs font-semibold transition-colors ${
                isPM
                  ? 'bg-[#F2D7D5] text-[#410E0B] dark:bg-[#5B3F46] dark:text-[#FFD8E4]'
                  : 'bg-[#ECEFF6] text-[#5B6270] hover:text-[#111318] dark:bg-[#232833] dark:text-[#9DA5B4] dark:hover:text-[#E2E5EC]'
              }`}
            >
              PM
            </button>
          </div>
        )}
      </div>

      {/* Material 3 Radial Clock Dial */}
      {inputMode === 'dial' && (
        <div className="flex justify-center">
          <div
            ref={dialRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            role="slider"
            aria-label={activeUnit === 'hour' ? '時計ダイヤルで時を選択' : '時計ダイヤルで分を選択'}
            aria-valuemin={activeUnit === 'hour' ? (use24Hour ? 0 : 1) : 0}
            aria-valuemax={activeUnit === 'hour' ? (use24Hour ? 23 : 12) : 59}
            aria-valuenow={activeUnit === 'hour' ? displayHour : minute}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                e.preventDefault();
                if (activeUnit === 'hour') {
                  onChange((hour24 + 1) % 24, minute);
                } else {
                  onChange(hour24, (minute + 1) % 60);
                }
              } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                e.preventDefault();
                if (activeUnit === 'hour') {
                  onChange((hour24 + 23) % 24, minute);
                } else {
                  onChange(hour24, (minute + 59) % 60);
                }
              }
            }}
            style={{ width: DIAL_SIZE, height: DIAL_SIZE }}
            className="relative touch-none select-none rounded-full bg-[#ECEFF6] dark:bg-[#232833] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2B5BB5] dark:focus-visible:outline-[#A8C7FA]"
          >
            {/* Selector arm + pivot + knob drawn cleanly via SVG */}
            <svg
              width={DIAL_SIZE}
              height={DIAL_SIZE}
              viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}
              className="pointer-events-none absolute inset-0"
              aria-hidden="true"
            >
              {/* Hand line */}
              <line
                x1={DIAL_CENTER}
                y1={DIAL_CENTER}
                x2={knobX}
                y2={knobY}
                className="stroke-[#2B5BB5] dark:stroke-[#A8C7FA]"
                strokeWidth="2.5"
              />
              {/* Center pivot dot */}
              <circle
                cx={DIAL_CENTER}
                cy={DIAL_CENTER}
                r="4.5"
                className="fill-[#2B5BB5] dark:fill-[#A8C7FA]"
              />
              {/* Selection knob */}
              <circle
                cx={knobX}
                cy={knobY}
                r="21"
                className="fill-[#2B5BB5] dark:fill-[#A8C7FA]"
              />
              {/* Subtle inner dot when selecting non-5-minute tick */}
              {isIntermediateMinute && (
                <circle
                  cx={knobX}
                  cy={knobY}
                  r="3"
                  className="fill-white dark:fill-[#062E6F]"
                />
              )}
            </svg>

            {/* Dial labels */}
            {activeUnit === 'hour' && use24Hour && (
              <>
                {OUTER_HOURS_24.map((h, idx) => {
                  const angle = ((idx * 30 - 90) * Math.PI) / 180;
                  const x = DIAL_CENTER + Math.cos(angle) * OUTER_RADIUS;
                  const y = DIAL_CENTER + Math.sin(angle) * OUTER_RADIUS;
                  const isSelected = hour24 === h;
                  return (
                    <span
                      key={`outer-${h}`}
                      style={{ left: x, top: y }}
                      className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 font-mono text-sm font-medium tabular-nums transition-colors ${
                        isSelected
                          ? 'text-white dark:text-[#062E6F] font-semibold'
                          : 'text-[#111318] dark:text-[#E2E5EC]'
                      }`}
                    >
                      {h === 0 ? '00' : h}
                    </span>
                  );
                })}
                {INNER_HOURS_24.map((h, idx) => {
                  const angle = ((idx * 30 - 90) * Math.PI) / 180;
                  const x = DIAL_CENTER + Math.cos(angle) * INNER_RADIUS;
                  const y = DIAL_CENTER + Math.sin(angle) * INNER_RADIUS;
                  const isSelected = hour24 === h;
                  return (
                    <span
                      key={`inner-${h}`}
                      style={{ left: x, top: y }}
                      className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 font-mono text-xs font-medium tabular-nums transition-colors ${
                        isSelected
                          ? 'text-white dark:text-[#062E6F] font-semibold'
                          : 'text-[#5B6270] dark:text-[#9DA5B4]'
                      }`}
                    >
                      {h}
                    </span>
                  );
                })}
              </>
            )}

            {activeUnit === 'hour' && !use24Hour &&
              HOURS_12.map((h, idx) => {
                const angle = ((idx * 30 - 90) * Math.PI) / 180;
                const x = DIAL_CENTER + Math.cos(angle) * OUTER_RADIUS;
                const y = DIAL_CENTER + Math.sin(angle) * OUTER_RADIUS;
                const isSelected = displayHour === h;
                return (
                  <span
                    key={`h12-${h}`}
                    style={{ left: x, top: y }}
                    className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 font-mono text-sm font-medium tabular-nums transition-colors ${
                      isSelected
                        ? 'text-white dark:text-[#062E6F] font-semibold'
                        : 'text-[#111318] dark:text-[#E2E5EC]'
                    }`}
                  >
                    {h}
                  </span>
                );
              })}

            {activeUnit === 'minute' &&
              MINUTE_TICKS.map((m, idx) => {
                const angle = ((idx * 30 - 90) * Math.PI) / 180;
                const x = DIAL_CENTER + Math.cos(angle) * OUTER_RADIUS;
                const y = DIAL_CENTER + Math.sin(angle) * OUTER_RADIUS;
                const isSelected = minute === m;
                return (
                  <span
                    key={`min-${m}`}
                    style={{ left: x, top: y }}
                    className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 font-mono text-sm font-medium tabular-nums transition-colors ${
                      isSelected
                        ? 'text-white dark:text-[#062E6F] font-semibold'
                        : 'text-[#111318] dark:text-[#E2E5EC]'
                    }`}
                  >
                    {pad2(m)}
                  </span>
                );
              })}
          </div>
        </div>
      )}

      {/* Bottom M3 Mode Switcher (Dial <-> Keyboard) + Unit hint */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() =>
            setInputMode((prev) => (prev === 'dial' ? 'keyboard' : 'dial'))
          }
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2.5 text-xs font-medium text-[#5B6270] transition-colors hover:bg-[#ECEFF6] hover:text-[#111318] dark:text-[#9DA5B4] dark:hover:bg-[#232833] dark:hover:text-[#E2E5EC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5BB5] dark:focus-visible:outline-[#A8C7FA]"
        >
          {inputMode === 'dial' ? (
            <>
              <Keyboard className="h-4 w-4" aria-hidden="true" />
              <span>キーボード入力</span>
            </>
          ) : (
            <>
              <Clock className="h-4 w-4" aria-hidden="true" />
              <span>時計ダイヤルに戻す</span>
            </>
          )}
        </button>

        {inputMode === 'dial' && (
          <div className="flex items-center gap-1.5 text-xs text-[#5B6270] dark:text-[#9DA5B4]">
            <span>{activeUnit === 'hour' ? '時をドラッグ / タップ' : '分をドラッグ / タップ'}</span>
          </div>
        )}
      </div>
    </div>
  );
};
