import {
  Bell,
  BellOff,
  Check,
  Flame,
  Headphones,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Timer,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  AmbientPreset,
  getActiveAmbientPreset,
  getSavedAmbientVolume,
  getSavedSfxEnabled,
  playSprintComplete,
  setAmbientPreset,
  setSavedAmbientVolume,
  setSavedSfxEnabled,
} from '../utils/focusAudio';

interface FocusBarProps {
  focusMode: boolean;
  onToggleFocusMode: () => void;
  combo: number;
  todayReviews?: number;
  dailyGoal?: number;
  todayGoalMet?: boolean;
  defaultSprintMinutes?: 5 | 10 | 15 | 0;
}

type SprintOption = 5 | 10 | 15 | 0; // 0 = open-ended flow count-up

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

const AMBIENT_OPTIONS: Array<{ id: AmbientPreset; label: string }> = [
  { id: 'off', label: 'Tắt nền' },
  { id: 'brown', label: 'Nhiễu nâu' },
  { id: 'rain', label: 'Mưa nhẹ' },
  { id: 'drone', label: 'Sóng ấm' },
];

export function FocusBar({
  focusMode,
  onToggleFocusMode,
  combo,
  todayReviews,
  dailyGoal,
  todayGoalMet,
  defaultSprintMinutes = 5,
}: FocusBarProps) {
  const [sprintMins, setSprintMins] = useState<SprintOption>(defaultSprintMinutes);
  const [seconds, setSeconds] = useState<number>(defaultSprintMinutes * 60);
  const [running, setRunning] = useState(false);
  const [sprintDoneBanner, setSprintDoneBanner] = useState(false);

  const [ambient, setAmbient] = useState<AmbientPreset>(() => getActiveAmbientPreset());
  const [volume, setVolume] = useState<number>(() => getSavedAmbientVolume());
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(() => getSavedSfxEnabled());
  const [showSoundMenu, setShowSoundMenu] = useState(false);

  // Tick timer
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSeconds((prev) => {
        if (sprintMins === 0) {
          return prev + 1;
        }
        if (prev <= 1) {
          setRunning(false);
          setSprintDoneBanner(true);
          playSprintComplete();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, sprintMins]);

  // Keyboard shortcut Z to toggle Focus Mode, Esc to exit Focus Mode
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      if (inField) return;
      if (e.key === 'Escape' && focusMode) {
        onToggleFocusMode();
      } else if ((e.key === 'z' || e.key === 'Z') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        onToggleFocusMode();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focusMode, onToggleFocusMode]);

  const selectSprint = (opt: SprintOption) => {
    setSprintMins(opt);
    setSeconds(opt * 60);
    setRunning(false);
    setSprintDoneBanner(false);
  };

  const handleToggleTimer = () => {
    setSprintDoneBanner(false);
    if (sprintMins > 0 && seconds === 0) {
      setSeconds(sprintMins * 60);
    }
    setRunning((r) => !r);
  };

  const handleResetTimer = () => {
    setRunning(false);
    setSprintDoneBanner(false);
    setSeconds(sprintMins * 60);
  };

  const handleSelectAmbient = (preset: AmbientPreset) => {
    setAmbient(preset);
    setAmbientPreset(preset);
  };

  const handleVolumeChange = (val: number) => {
    setVolume(val);
    setSavedAmbientVolume(val);
  };

  const handleToggleSfx = () => {
    const next = !sfxEnabled;
    setSfxEnabled(next);
    setSavedSfxEnabled(next);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-2 text-[12.5px]">
        {/* Left: Sprint Timer */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 font-medium text-[var(--ink-muted)]">
            <Timer className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span className="hidden sm:inline">Hiệp:</span>
          </span>

          <div className="inline-flex overflow-hidden rounded-[5px] border border-[var(--border)] bg-[var(--surface)] text-[11.5px]">
            {([5, 10, 15, 0] as SprintOption[]).map((opt, idx) => (
              <button
                key={opt}
                type="button"
                onClick={() => selectSprint(opt)}
                className={`${idx > 0 ? 'border-l border-[var(--border)] ' : ''}px-2 py-0.5 transition-colors ${
                  sprintMins === opt
                    ? 'bg-[var(--nav-active)] font-medium text-[var(--ink)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                {opt === 0 ? 'Tự do' : `${opt}p`}
              </button>
            ))}
          </div>

          <span className="num min-w-[46px] text-center font-semibold text-[var(--ink)]">
            {formatClock(seconds)}
          </span>

          <button
            type="button"
            onClick={handleToggleTimer}
            className={`inline-flex h-6 items-center gap-1 rounded-[5px] border px-2 text-[11.5px] font-medium transition-colors ${
              running
                ? 'border-[var(--accent-border)] bg-[var(--accent-tint)] text-[var(--accent)]'
                : 'border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--raised)]'
            }`}
            title={running ? 'Tạm dừng bộ đếm' : 'Bắt đầu hiệp tập trung'}
          >
            {running ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3 fill-current" />}
            <span>{running ? 'Dừng' : 'Chạy'}</span>
          </button>

          <button
            type="button"
            onClick={handleResetTimer}
            className="inline-flex h-6 w-6 items-center justify-center rounded-[5px] text-[var(--ink-muted)] hover:bg-[var(--surface)] hover:text-[var(--ink)]"
            title="Đặt lại đồng hồ"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>

        {/* Right: Today mini-goal + Combo + Ambient Sound + SFX + Focus Mode */}
        <div className="flex flex-wrap items-center gap-1.5">
          {todayReviews !== undefined && dailyGoal !== undefined && (
            <span
              className={`num inline-flex h-6 items-center gap-1 rounded-[5px] border px-2 text-[11.5px] font-medium ${
                todayGoalMet
                  ? 'border-[#a8e6c1] bg-[var(--positive-tint)] text-[var(--positive-ink)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)]'
              }`}
              title="Tiến độ mở mảnh tranh hôm nay"
            >
              {todayGoalMet && <Check className="h-3 w-3" />}
              <span>
                {todayGoalMet ? 'Đã mở mảnh' : `Hôm nay ${todayReviews}/${dailyGoal}`}
              </span>
            </span>
          )}

          {combo >= 2 && (
            <span className="num inline-flex h-6 items-center gap-1 rounded-[5px] border border-[var(--accent-border)] bg-[var(--accent-tint)] px-2 text-[11.5px] font-medium text-[var(--accent)]">
              <Flame className="h-3 w-3" />
              <span>×{combo}</span>
            </span>
          )}

          {/* Ambient Sound popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowSoundMenu((v) => !v)}
              className={`inline-flex h-6 items-center gap-1 rounded-[5px] border px-2 text-[11.5px] font-medium transition-colors ${
                ambient !== 'off'
                  ? 'border-[var(--accent-border)] bg-[var(--accent-tint)] text-[var(--accent)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
              title="Âm thanh nền giúp tập trung (không cần mở YouTube)"
            >
              <Headphones className="h-3 w-3" />
              <span>{AMBIENT_OPTIONS.find((a) => a.id === ambient)?.label ?? 'Âm nền'}</span>
            </button>

            {showSoundMenu && (
              <div className="absolute right-0 z-30 mt-1.5 w-52 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.08)]">
                <div className="mb-1.5 text-[11.5px] font-medium text-[var(--ink-muted)]">
                  Âm thanh nền tập trung
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {AMBIENT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectAmbient(opt.id)}
                      className={`rounded-[5px] border px-2 py-1 text-left text-[12px] transition-colors ${
                        ambient === opt.id
                          ? 'border-[var(--accent)] bg-[var(--accent-tint)] font-medium text-[var(--accent)]'
                          : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {ambient !== 'off' && (
                  <div className="mt-2.5 border-t border-[var(--rule)] pt-2">
                    <div className="flex items-center justify-between text-[11px] text-[var(--ink-muted)]">
                      <span>Âm lượng nền</span>
                      <span className="num">{Math.round(volume * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={volume}
                      onChange={(e) => handleVolumeChange(Number(e.target.value))}
                      className="mt-1 w-full accent-[var(--accent)]"
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Feedback SFX toggle */}
          <button
            type="button"
            onClick={handleToggleSfx}
            className={`inline-flex h-6 w-6 items-center justify-center rounded-[5px] border transition-colors ${
              sfxEnabled
                ? 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                : 'border-[var(--border)] bg-[var(--raised)] text-[var(--ink-faint)]'
            }`}
            title={sfxEnabled ? 'Đang bật tiếng ting khi nhớ đúng' : 'Đang tắt âm báo phản hồi'}
          >
            {sfxEnabled ? <Bell className="h-3 w-3" /> : <BellOff className="h-3 w-3" />}
          </button>

          {/* Focus Mode fullscreen toggle */}
          <button
            type="button"
            onClick={onToggleFocusMode}
            className={`inline-flex h-6 items-center gap-1 rounded-[5px] border px-2 text-[11.5px] font-medium transition-colors ${
              focusMode
                ? 'border-[var(--ink)] bg-[var(--primary)] text-white'
                : 'border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--raised)]'
            }`}
            title="Ẩn toàn bộ thanh bên để tập trung tuyệt đối (Phím Z)"
          >
            {focusMode ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
            <span>{focusMode ? 'Thoát tập trung' : 'Tập trung'}</span>
          </button>
        </div>
      </div>

      {sprintDoneBanner && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--accent-border)] bg-[var(--accent-tint)] px-3.5 py-2 text-[13px] text-[var(--ink)]">
          <span>
            Hoàn thành hiệp tập trung {sprintMins} phút! Nghỉ mắt 30 giây hoặc bấm chạy tiếp hiệp mới.
          </span>
          <button
            type="button"
            onClick={() => {
              setSprintDoneBanner(false);
              setSeconds(sprintMins * 60);
              setRunning(true);
            }}
            className="rounded-[5px] bg-[var(--accent)] px-2.5 py-1 text-[12px] font-medium text-white hover:bg-[var(--accent-hover)]"
          >
            Chạy thêm {sprintMins}p
          </button>
        </div>
      )}
    </div>
  );
}
