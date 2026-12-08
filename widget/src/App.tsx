import { useCallback, useEffect, useMemo, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Flame,
  Lock,
  Monitor,
  Pin,
  SlidersHorizontal,
  Snowflake,
  Unlock,
} from 'lucide-react';
import { CalendarGrid } from './components/CalendarGrid';
import { DayDetailBar } from './components/DayDetailBar';
import { SettingsPopover } from './components/SettingsPopover';
import type { PinMode, StreakSnapshot, WidgetSettings } from './types';
import {
  buildMonthGrid,
  countMonthCompletedDays,
  formatMonthTitle,
  getLocalTodayKey,
  parseDateKey,
} from './utils/calendar';

const DEFAULT_SETTINGS: WidgetSettings = {
  theme: 'dark',
  opacity: 42,
  pinMode: 'desktop',
  locked: false,
  autoStart: false,
  x: null,
  y: null,
  width: 360,
  height: 430,
};

function createEmptySnapshot(): StreakSnapshot {
  return {
    today: getLocalTodayKey(),
    dailyGoal: 5,
    todayReviews: 0,
    todayGoalMet: false,
    currentStreak: 0,
    bestStreak: 0,
    streakFreezes: 2,
    vacationMode: false,
    dailyLog: {},
    stateFilePath: '',
    stateFileExists: false,
    syncedAt: new Date().toISOString(),
  };
}

const PIN_LABELS: Record<PinMode, string> = {
  desktop: 'Dính Desktop',
  normal: 'Bình thường',
  top: 'Luôn nổi',
};

export default function App() {
  const [snapshot, setSnapshot] = useState<StreakSnapshot>(createEmptySnapshot);
  const [settings, setSettings] = useState<WidgetSettings>(DEFAULT_SETTINGS);
  const [viewYear, setViewYear] = useState<number>(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => new Date().getMonth());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [justSynced, setJustSynced] = useState(false);

  const loadSnapshot = useCallback(async (pulse = false) => {
    try {
      const data = await invoke<StreakSnapshot>('get_streak_snapshot');
      setSnapshot(data);
      if (pulse) {
        setJustSynced(true);
        window.setTimeout(() => setJustSynced(false), 1200);
      }
    } catch (err) {
      console.error('Failed to load streak snapshot:', err);
    }
  }, []);

  const loadSettings = useCallback(async () => {
    try {
      const saved = await invoke<WidgetSettings>('get_widget_settings');
      setSettings(saved);
    } catch (err) {
      console.error('Failed to load widget settings:', err);
    }
  }, []);

  useEffect(() => {
    void loadSnapshot(false);
    void loadSettings();

    // Listen to live study-state.json file watcher events from Rust backend
    const unlistenStreak = listen<StreakSnapshot>('streak-updated', (event) => {
      setSnapshot(event.payload);
      setJustSynced(true);
      window.setTimeout(() => setJustSynced(false), 1200);
    });

    // Listen to settings changes triggered from System Tray menu
    const unlistenSettings = listen<WidgetSettings>('settings-updated', (event) => {
      setSettings(event.payload);
    });

    // Refresh automatically across midnight rollover or fallback check every 60s
    const interval = window.setInterval(() => {
      void loadSnapshot(false);
    }, 60_000);

    return () => {
      void unlistenStreak.then((fn) => fn());
      void unlistenSettings.then((fn) => fn());
      window.clearInterval(interval);
    };
  }, [loadSnapshot, loadSettings]);

  const updateSettings = useCallback(async (patch: Partial<WidgetSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      void invoke<WidgetSettings>('update_widget_settings', { settings: next })
        .then((confirmed) => setSettings(confirmed))
        .catch((err) => console.error('Failed to save widget settings:', err));
      return next;
    });
  }, []);

  const handleLaunchApp = useCallback(async () => {
    try {
      await invoke('launch_kotoba_studio');
    } catch (err) {
      console.error('Failed to launch Kotoba Studio:', err);
    }
  }, []);

  const handleStartDrag = useCallback(
    async (e: React.MouseEvent) => {
      if (settings.locked || e.button !== 0) return;
      const target = e.target as HTMLElement;
      if (target.closest('button, input, a')) return;
      try {
        await getCurrentWindow().startDragging();
      } catch (err) {
        console.error('Drag failed:', err);
      }
    },
    [settings.locked],
  );

  const cyclePinMode = useCallback(() => {
    const order: PinMode[] = ['desktop', 'top', 'normal'];
    const next = order[(order.indexOf(settings.pinMode) + 1) % order.length];
    void updateSettings({ pinMode: next });
  }, [settings.pinMode, updateSettings]);

  const goPrevMonth = useCallback(() => {
    setViewMonth((m) => {
      if (m === 0) {
        setViewYear((y) => y - 1);
        return 11;
      }
      return m - 1;
    });
  }, []);

  const goNextMonth = useCallback(() => {
    setViewMonth((m) => {
      if (m === 11) {
        setViewYear((y) => y + 1);
        return 0;
      }
      return m + 1;
    });
  }, []);

  const jumpToToday = useCallback(() => {
    const { year, monthIndex } = parseDateKey(snapshot.today);
    setViewYear(year);
    setViewMonth(monthIndex);
    setSelectedDate(snapshot.today);
  }, [snapshot.today]);

  const cells = useMemo(
    () => buildMonthGrid(viewYear, viewMonth, snapshot.today, snapshot.dailyLog),
    [viewYear, viewMonth, snapshot.today, snapshot.dailyLog],
  );

  const monthCompleted = useMemo(
    () => countMonthCompletedDays(viewYear, viewMonth, snapshot.dailyLog),
    [viewYear, viewMonth, snapshot.dailyLog],
  );

  const selectedCell = useMemo(
    () => (selectedDate ? cells.find((c) => c.dateKey === selectedDate) ?? null : null),
    [cells, selectedDate],
  );

  const todayProgressPct = Math.min(
    100,
    Math.round((snapshot.todayReviews / Math.max(1, snapshot.dailyGoal)) * 100),
  );

  const isLight = settings.theme === 'light';
  const isClear = settings.theme === 'clear';

  // Compute live translucent glass background from theme + opacity slider
  const alpha = Math.max(0, Math.min(85, settings.opacity)) / 100;
  const containerBg = isLight
    ? `rgba(255, 255, 255, ${alpha})`
    : isClear
      ? `rgba(10, 14, 22, ${Math.min(alpha, 0.28)})`
      : `rgba(13, 18, 28, ${alpha})`;

  const borderColor = isLight
    ? `rgba(15, 23, 42, ${Math.max(0.09, alpha * 0.2)})`
    : isClear
      ? `rgba(255, 255, 255, ${Math.max(0.14, alpha * 0.4)})`
      : `rgba(255, 255, 255, ${Math.max(0.12, alpha * 0.25)})`;

  const iconBtnCls = isLight
    ? 'text-slate-600 hover:bg-slate-900/8 hover:text-slate-900'
    : 'text-white/65 hover:bg-white/12 hover:text-white';

  return (
    <div className="h-full w-full p-1.5">
      <div
        style={{
          backgroundColor: containerBg,
          borderColor,
          backdropFilter: alpha > 0.04 ? 'blur(14px) saturate(135%)' : 'none',
          WebkitBackdropFilter: alpha > 0.04 ? 'blur(14px) saturate(135%)' : 'none',
        }}
        className={[
          'relative flex h-full w-full flex-col rounded-[20px] border px-3.5 py-3 transition-colors duration-200',
          isLight ? 'text-slate-800' : 'text-white',
        ].join(' ')}
      >
        {/* Top Google-Calendar Header (Drag Handle when unlocked) */}
        <header
          onMouseDown={handleStartDrag}
          className={`flex items-center justify-between gap-2 pb-2 ${
            settings.locked ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
          }`}
        >
          {/* Left: Month Title & Navigation */}
          <div className="flex items-center gap-1 min-w-0">
            <button
              type="button"
              onClick={jumpToToday}
              title="Về tháng hiện tại"
              className={`truncate rounded-lg px-1.5 py-0.5 text-[14px] font-semibold tracking-tight transition-colors cursor-pointer ${
                isLight
                  ? 'hover:bg-slate-900/6 text-slate-900'
                  : isClear
                    ? 'hover:bg-white/12 text-white clear-text-shadow'
                    : 'hover:bg-white/10 text-white'
              }`}
            >
              {formatMonthTitle(viewYear, viewMonth)}
            </button>

            <div className="flex items-center">
              <button
                type="button"
                onClick={goPrevMonth}
                title="Tháng trước"
                className={`rounded-md p-1 transition-colors cursor-pointer ${iconBtnCls}`}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={goNextMonth}
                title="Tháng sau"
                className={`rounded-md p-1 transition-colors cursor-pointer ${iconBtnCls}`}
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Right: Streak Badge + Quick Controls */}
          <div className="flex items-center gap-1 shrink-0">
            <div
              title={`Chuỗi hiện tại: ${snapshot.currentStreak} ngày (Kỷ lục: ${snapshot.bestStreak} ngày)`}
              className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-bold tabular-nums ${
                snapshot.currentStreak > 0
                  ? 'bg-amber-500/22 text-amber-300 ring-1 ring-amber-400/35'
                  : isLight
                    ? 'bg-slate-900/[0.06] text-slate-500'
                    : 'bg-white/10 text-white/60'
              }`}
            >
              <Flame
                className={`h-3.5 w-3.5 ${
                  snapshot.currentStreak > 0 ? 'fill-amber-400 text-amber-400' : ''
                }`}
              />
              <span className={isLight && snapshot.currentStreak > 0 ? 'text-amber-600' : ''}>
                {snapshot.currentStreak}
              </span>
            </div>

            <button
              type="button"
              onClick={handleLaunchApp}
              title="Mở Kotoba Studio"
              className={`rounded-md p-1 transition-colors cursor-pointer ${iconBtnCls}`}
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={cyclePinMode}
              title={`Chế độ: ${PIN_LABELS[settings.pinMode]} (bấm để đổi)`}
              className={`rounded-md p-1 transition-colors cursor-pointer ${
                settings.pinMode === 'top' ? 'text-emerald-400 hover:bg-white/10' : iconBtnCls
              }`}
            >
              {settings.pinMode === 'desktop' ? (
                <Monitor className="h-3.5 w-3.5" />
              ) : (
                <Pin className="h-3.5 w-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => updateSettings({ locked: !settings.locked })}
              title={settings.locked ? 'Mở khóa kéo vị trí' : 'Khóa vị trí widget'}
              className={`rounded-md p-1 transition-colors cursor-pointer ${
                settings.locked ? 'text-amber-400 hover:bg-white/10' : iconBtnCls
              }`}
            >
              {settings.locked ? (
                <Lock className="h-3.5 w-3.5" />
              ) : (
                <Unlock className="h-3.5 w-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowSettings((prev) => !prev)}
              title="Tùy chỉnh độ mờ & giao diện"
              className={`rounded-md p-1 transition-colors cursor-pointer ${
                showSettings ? 'bg-emerald-500/25 text-emerald-300' : iconBtnCls
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        {/* Today Sync Progress Strip */}
        <div
          className={`mb-2 rounded-xl px-2.5 py-1.5 transition-colors ${
            snapshot.todayGoalMet
              ? isLight
                ? 'bg-emerald-500/12'
                : 'bg-emerald-500/16'
              : isLight
                ? 'bg-slate-900/[0.045]'
                : 'bg-white/[0.06]'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  snapshot.todayGoalMet
                    ? 'bg-emerald-400'
                    : snapshot.todayReviews > 0
                      ? 'bg-amber-400'
                      : isLight
                        ? 'bg-slate-400'
                        : 'bg-white/40'
                } ${justSynced ? 'sync-pulse' : ''}`}
              />
              <span
                className={`truncate font-medium ${
                  snapshot.todayGoalMet
                    ? isLight
                      ? 'text-emerald-700'
                      : 'text-emerald-300'
                    : isClear
                      ? 'text-white/95 clear-text-shadow'
                      : isLight
                        ? 'text-slate-700'
                        : 'text-white/85'
                }`}
              >
                {snapshot.todayGoalMet
                  ? `Hôm nay hoàn thành · ${snapshot.todayReviews} lượt`
                  : snapshot.todayReviews > 0
                    ? `Hôm nay · ${snapshot.todayReviews}/${snapshot.dailyGoal} lượt ôn`
                    : `Hôm nay chưa học · 0/${snapshot.dailyGoal}`}
              </span>
            </div>

            {!snapshot.todayGoalMet && (
              <button
                type="button"
                onClick={handleLaunchApp}
                className="shrink-0 rounded-md bg-emerald-500/90 px-2 py-0.5 text-[10px] font-semibold text-white transition-colors hover:bg-emerald-500 cursor-pointer"
              >
                Học ngay
              </button>
            )}
          </div>

          {/* Slim Animated Progress Track */}
          <div
            className={`mt-1.5 h-1 w-full overflow-hidden rounded-full ${
              isLight ? 'bg-slate-900/10' : 'bg-white/12'
            }`}
          >
            <div
              style={{ width: `${todayProgressPct}%` }}
              className={`h-full rounded-full transition-all duration-500 ${
                snapshot.todayGoalMet ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
          </div>
        </div>

        {/* Google Calendar Monthly Streak Grid */}
        <CalendarGrid
          cells={cells}
          dailyGoal={snapshot.dailyGoal}
          selectedDate={selectedDate}
          theme={settings.theme}
          onSelectDate={(key) =>
            setSelectedDate((prev) => (prev === key ? null : key))
          }
        />

        {/* Selected Day Read-Only Sync Inspector */}
        {selectedCell && (
          <DayDetailBar
            dateKey={selectedCell.dateKey}
            isToday={selectedCell.isToday}
            isFuture={selectedCell.isFuture}
            dailyGoal={snapshot.dailyGoal}
            activity={selectedCell.activity}
            theme={settings.theme}
            onClose={() => setSelectedDate(null)}
            onLaunchApp={handleLaunchApp}
          />
        )}

        {/* Quiet Micro-Footer */}
        <footer
          className={`mt-2 flex items-center justify-between text-[10px] tabular-nums ${
            isLight
              ? 'text-slate-500'
              : isClear
                ? 'text-white/80 clear-text-shadow'
                : 'text-white/50'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span>Kỷ lục {snapshot.bestStreak}d</span>
            <span>Tháng này {monthCompleted}d</span>
            <span className="inline-flex items-center gap-0.5 text-sky-400">
              <Snowflake className="h-2.5 w-2.5" />
              {snapshot.streakFreezes}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span>{PIN_LABELS[settings.pinMode]}</span>
            <span
              title={
                snapshot.stateFileExists
                  ? 'Tự đồng bộ từ Kotoba Studio'
                  : 'Chưa thấy file study-state.json'
              }
              className={`h-1.5 w-1.5 rounded-full ${
                snapshot.stateFileExists ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
          </div>
        </footer>

        {/* Settings Popover */}
        {showSettings && (
          <SettingsPopover
            settings={settings}
            stateFilePath={snapshot.stateFilePath}
            stateFileExists={snapshot.stateFileExists}
            onUpdate={updateSettings}
            onRefresh={() => void loadSnapshot(true)}
            onClose={() => setShowSettings(false)}
          />
        )}
      </div>
    </div>
  );
}
