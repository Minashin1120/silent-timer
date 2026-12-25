import { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  Clock,
  Moon,
  Plus,
  Sun,
  X,
} from 'lucide-react';
import { useTimers } from './hooks/useTimers';
import type { CreateTimerInput, TimerFilter } from './types/timer';
import { formatClockTime, getTimerDisplayName, getTimerRemainingMs } from './utils/time';
import { LiveUpdatesBar } from './components/LiveUpdatesBar';
import { TimerCard } from './components/TimerCard';
import { TimerComposer } from './components/TimerComposer';
import { SilentAlertOverlay } from './components/SilentAlertOverlay';

export default function App() {
  const {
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
    toggleTheme,
    setUse24Hour,
    setLiveUpdatePinnedId,
    requestNotifications,
  } = useTimers();

  const [filter, setFilter] = useState<TimerFilter>('all');
  const [mobileSheetOpen, setMobileSheetOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (message: string) => {
    setToastMessage(message);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === message ? null : prev));
    }, 3200);
  };

  const handleCreateTimer = (input: CreateTimerInput) => {
    const created = addTimer(input);
    const label = getTimerDisplayName(created, prefs.use24Hour);
    const endClock = formatClockTime(created.targetEndTime, prefs.use24Hour);
    showToast(`「${label}」（${endClock} 終了）を開始しました`);
  };

  const handleRequestNotifications = async () => {
    if (notificationStatus === 'unsupported') {
      showToast('このブラウザは通知機能に対応していません（画面内のLive Updatesで動作します）');
      return;
    }
    if (notificationStatus === 'denied') {
      showToast('ブラウザ設定で通知がブロックされています。サイト設定から許可してください');
      return;
    }
    if (notificationStatus === 'granted') {
      showToast('サイレントブラウザ通知は有効です');
      return;
    }
    const result = await requestNotifications();
    if (result === 'granted') {
      showToast('サイレントブラウザ通知を有効にしました');
    } else if (result === 'denied') {
      showToast('通知は許可されませんでした（画面内の視覚アラートで動作します）');
    }
  };

  const filteredTimers = useMemo(() => {
    const sorted = [...timers].sort((a, b) => {
      const order = { ringing: 0, running: 1, paused: 2, completed: 3 };
      if (order[a.status] !== order[b.status]) {
        return order[a.status] - order[b.status];
      }
      if (a.status === 'completed') {
        return (b.completedAt ?? b.targetEndTime) - (a.completedAt ?? a.targetEndTime);
      }
      return getTimerRemainingMs(a, now) - getTimerRemainingMs(b, now);
    });

    if (filter === 'active') {
      return sorted.filter((t) => t.status === 'running' || t.status === 'ringing');
    }
    if (filter === 'inactive') {
      return sorted.filter((t) => t.status === 'paused' || t.status === 'completed');
    }
    return sorted;
  }, [timers, filter, now]);

  const completedCount = useMemo(
    () => timers.filter((t) => t.status === 'completed').length,
    [timers]
  );

  const activeCount = runningTimers.length + ringingTimers.length;

  return (
    <div className="min-h-screen bg-[#F6F8FC] text-[#111318] transition-colors dark:bg-[#101318] dark:text-[#E2E5EC]">
      {/* Compact Sticky Top Bar (52px height to stay well within 15% mobile sticky cap) */}
      <header className="sticky top-0 z-30 h-[52px] border-b border-[#101318]/8 bg-[#F6F8FC]/90 backdrop-blur-md dark:border-white/8 dark:bg-[#101318]/90">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="text-base font-bold tracking-tight text-[#111318] whitespace-nowrap shrink-0 dark:text-[#F0F3F8]"
          >
            Silent Live Timer
          </a>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRequestNotifications}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium text-[#5B6270] transition-colors hover:bg-[#ECEFF6] hover:text-[#111318] whitespace-nowrap shrink-0 dark:text-[#9DA5B4] dark:hover:bg-[#1E232E] dark:hover:text-[#E2E5EC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5BB5] dark:focus-visible:outline-[#A8C7FA]"
            >
              {notificationStatus === 'granted' ? (
                <>
                  <Bell className="h-4 w-4 text-[#2B5BB5] dark:text-[#A8C7FA]" aria-hidden="true" />
                  <span>通知ON</span>
                </>
              ) : (
                <>
                  <BellOff className="h-4 w-4" aria-hidden="true" />
                  <span>{notificationStatus === 'denied' ? '通知ブロック' : '通知を許可'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                prefs.theme === 'dark'
                  ? 'ライトモードに切り替え'
                  : 'ダークモードに切り替え'
              }
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#101318]/10 bg-white px-3 text-xs font-medium text-[#111318] transition-colors hover:bg-[#ECEFF6] whitespace-nowrap shrink-0 dark:border-white/10 dark:bg-[#1A1E26] dark:text-[#E2E5EC] dark:hover:bg-[#232833] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B5BB5] dark:focus-visible:outline-[#A8C7FA]"
            >
              {prefs.theme === 'dark' ? (
                <>
                  <Sun className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">ライト</span>
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">ダーク</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Workspace */}
      <main
        id="top"
        className="mx-auto max-w-6xl px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-12 lg:pt-7"
      >
        {/* Android 16 Live Updates Bar */}
        <LiveUpdatesBar
          featuredTimer={featuredLiveTimer}
          trackableTimers={liveTrackableTimers}
          now={now}
          use24Hour={prefs.use24Hour}
          onSelectPinned={(id) => setLiveUpdatePinnedId(id)}
          onPause={pauseTimer}
          onResume={resumeTimer}
          onExtend={extendTimer}
          onStop={stopTimer}
        />

        {/* Desktop 2-Column Split / Mobile Single Column */}
        <div className="mt-6 grid grid-cols-1 items-start gap-7 lg:grid-cols-12">
          {/* Left Column: Active & Saved Multi-Timers */}
          <section
            aria-label="設定済みタイマー一覧"
            className="flex flex-col gap-5 lg:col-span-7"
          >
            {/* Workspace Header & Filter Tabs */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-[#111318] text-balance dark:text-[#F0F3F8]">
                  タイマー一覧
                </h1>
                <p className="mt-1 flex items-center gap-2 text-xs text-[#5B6270] dark:text-[#9DA5B4]">
                  <span className="font-mono tabular-nums">
                    現在時刻 {formatClockTime(now, prefs.use24Hour)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>稼働中 {activeCount}件</span>
                  <span aria-hidden="true">·</span>
                  <span>全 {timers.length}件</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div
                  className="inline-flex items-center rounded-xl bg-[#ECEFF6] p-1 dark:bg-[#1A1E26]"
                  role="tablist"
                  aria-label="タイマーの表示絞り込み"
                >
                  {(
                    [
                      { id: 'all', label: 'すべて' },
                      { id: 'active', label: '稼働中' },
                      { id: 'inactive', label: '停止・完了' },
                    ] as const
                  ).map((tab) => {
                    const selected = filter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setFilter(tab.id)}
                        className={`min-h-[36px] rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          selected
                            ? 'bg-white text-[#111318] shadow-xs dark:bg-[#2B3140] dark:text-[#F0F3F8]'
                            : 'text-[#5B6270] hover:text-[#111318] dark:text-[#9DA5B4] dark:hover:text-[#E2E5EC]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {completedCount > 0 && (
                  <button
                    type="button"
                    onClick={clearCompletedTimers}
                    className="min-h-[40px] rounded-xl px-3 text-xs font-medium text-[#5B6270] transition-colors hover:bg-[#ECEFF6] hover:text-[#111318] whitespace-nowrap dark:text-[#9DA5B4] dark:hover:bg-[#1E232E] dark:hover:text-[#E2E5EC]"
                  >
                    完了済みを削除
                  </button>
                )}
              </div>
            </div>

            {/* Timer Cards Grid or Empty State */}
            {filteredTimers.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-[#101318]/14 bg-white/70 px-6 py-14 text-center dark:border-white/12 dark:bg-[#1A1E26]/65">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#ECEFF6] text-[#2B5BB5] dark:bg-[#232833] dark:text-[#A8C7FA]">
                  <Clock className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-base font-semibold text-[#111318] dark:text-[#F0F3F8]">
                  {timers.length === 0
                    ? 'サイレントタイマーはまだありません'
                    : '該当するタイマーがありません'}
                </h2>
                <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-[#5B6270] dark:text-[#9DA5B4]">
                  {timers.length === 0
                    ? '時計ダイヤルから終了時刻を選ぶだけで、音声を出さずにバイブレーションとLive Updatesで複数同時にカウントダウンできます。'
                    : '別のタブに切り替えるか、新しいタイマーを追加してください。'}
                </p>
                {timers.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setMobileSheetOpen(true)}
                    className="mt-5 inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-[#2B5BB5] px-5 text-sm font-semibold text-white transition-transform hover:bg-[#224B99] active:scale-[0.98] lg:hidden dark:bg-[#A8C7FA] dark:text-[#062E6F]"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>最初のタイマーを設定</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {filteredTimers.map((timer) => (
                  <TimerCard
                    key={timer.id}
                    timer={timer}
                    now={now}
                    use24Hour={prefs.use24Hour}
                    isPinnedToLive={featuredLiveTimer?.id === timer.id}
                    showPinButton={liveTrackableTimers.length > 1}
                    onPause={pauseTimer}
                    onResume={resumeTimer}
                    onExtend={extendTimer}
                    onStop={stopTimer}
                    onRestart={restartTimer}
                    onUpdateName={updateTimerName}
                    onToggleVibration={toggleTimerVibration}
                    onUpdateVibrationPattern={updateTimerVibrationPattern}
                    onPinToLive={(id) => {
                      setLiveUpdatePinnedId(id);
                      showToast('Live Updates の表示対象を切り替えました');
                    }}
                    onDelete={deleteTimer}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Right Column (Desktop): Permanent Material 3 Clock Dial Composer */}
          <aside
            aria-label="新しいタイマーを設定"
            className="hidden lg:sticky lg:top-[72px] lg:col-span-5 lg:block"
          >
            <div className="rounded-3xl border border-[#101318]/10 bg-white p-6 dark:border-white/10 dark:bg-[#1A1E26]">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-[#111318] dark:text-[#F0F3F8]">
                  新しいタイマーを作成
                </h2>
                <p className="mt-0.5 text-xs text-[#5B6270] dark:text-[#9DA5B4]">
                  Android Material 3 ダイヤルで終了時刻を指定
                </p>
              </div>
              <TimerComposer
                now={now}
                use24Hour={prefs.use24Hour}
                onToggle24Hour={setUse24Hour}
                onCreateTimer={handleCreateTimer}
              />
            </div>
          </aside>
        </div>
      </main>

      {/* Mobile Thumb-Zone Sticky Primary CTA (Total sticky height on mobile stays compact) */}
      <div className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-[#F6F8FC] via-[#F6F8FC]/95 to-transparent px-4 pb-4 pt-3 lg:hidden dark:from-[#101318] dark:via-[#101318]/95">
        <button
          type="button"
          onClick={() => setMobileSheetOpen(true)}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2B5BB5] px-5 text-sm font-semibold text-white shadow-lg shadow-[#2B5BB5]/20 transition-transform active:scale-[0.98] dark:bg-[#A8C7FA] dark:text-[#062E6F] dark:shadow-black/30"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>新しいサイレントタイマーを追加</span>
        </button>
      </div>

      {/* Mobile Material 3 Bottom Sheet for Clock Dial Composer */}
      {mobileSheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="新しいサイレントタイマーを設定"
          className="fixed inset-0 z-40 flex items-end justify-center bg-[#101318]/55 backdrop-blur-xs lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setMobileSheetOpen(false);
            }
          }}
        >
          <div className="animate-sheet-up flex max-h-[92vh] w-full max-w-lg flex-col rounded-t-3xl border-t border-[#101318]/10 bg-white dark:border-white/10 dark:bg-[#1A1E26]">
            {/* Drag Handle Affordance */}
            <div className="flex flex-col items-center pt-3">
              <div
                aria-hidden="true"
                className="h-1.5 w-10 rounded-full bg-[#101318]/18 dark:bg-white/20"
              />
            </div>

            <div className="flex items-center justify-between px-5 pb-2 pt-2">
              <h2 className="text-base font-semibold text-[#111318] dark:text-[#F0F3F8]">
                新しいタイマーを作成
              </h2>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                aria-label="閉じる"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-[#5B6270] hover:bg-[#ECEFF6] dark:text-[#9DA5B4] dark:hover:bg-[#232833]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="overflow-y-auto px-5 pb-6 pt-1">
              <TimerComposer
                now={now}
                use24Hour={prefs.use24Hour}
                onToggle24Hour={setUse24Hour}
                onCreateTimer={handleCreateTimer}
                onCloseSheet={() => setMobileSheetOpen(false)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Calm Visual Silent Completion Overlay (only when ringingTimers > 0) */}
      <SilentAlertOverlay
        ringingTimers={ringingTimers}
        now={now}
        use24Hour={prefs.use24Hour}
        onStop={stopTimer}
        onStopAll={stopAllRinging}
        onSnooze={extendTimer}
      />

      {/* Quiet Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-20 left-1/2 z-50 -translate-x-1/2 px-4 lg:bottom-6"
        >
          <div className="rounded-xl border border-[#101318]/10 bg-[#1A1E26] px-4 py-2.5 text-xs font-medium text-[#F0F3F8] shadow-lg dark:border-white/12 dark:bg-[#2B3140]">
            {toastMessage}
          </div>
        </div>
      )}
    </div>
  );
}
