import { Monitor, Layers, Pin, RefreshCw, X } from 'lucide-react';
import type { GlassTheme, PinMode, WidgetSettings } from '../types';

interface SettingsPopoverProps {
  settings: WidgetSettings;
  stateFilePath: string;
  stateFileExists: boolean;
  onUpdate: (patch: Partial<WidgetSettings>) => void;
  onRefresh: () => void;
  onClose: () => void;
}

const THEME_OPTIONS: Array<{ id: GlassTheme; label: string }> = [
  { id: 'dark', label: 'Tối mờ' },
  { id: 'light', label: 'Sáng mờ' },
  { id: 'clear', label: 'Trong suốt' },
];

const PIN_OPTIONS: Array<{ id: PinMode; label: string; icon: typeof Monitor }> = [
  { id: 'desktop', label: 'Dính nền', icon: Monitor },
  { id: 'normal', label: 'Bình thường', icon: Layers },
  { id: 'top', label: 'Luôn nổi', icon: Pin },
];

export function SettingsPopover({
  settings,
  stateFilePath,
  stateFileExists,
  onUpdate,
  onRefresh,
  onClose,
}: SettingsPopoverProps) {
  const isLight = settings.theme === 'light';

  return (
    <div
      className={`absolute inset-x-2.5 top-11 z-40 rounded-2xl border p-3.5 shadow-2xl backdrop-blur-xl ${
        isLight
          ? 'border-slate-900/12 bg-white/92 text-slate-800'
          : 'border-white/15 bg-slate-950/90 text-white'
      }`}
    >
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-semibold tracking-tight">Tùy chỉnh Widget</span>
        <button
          type="button"
          onClick={onClose}
          className={`rounded-md p-1 transition-colors cursor-pointer ${
            isLight ? 'hover:bg-slate-900/8 text-slate-500' : 'hover:bg-white/10 text-white/60'
          }`}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Theme Selector */}
      <div className="mb-3">
        <div
          className={`mb-1.5 text-[10.5px] font-medium ${
            isLight ? 'text-slate-500' : 'text-white/60'
          }`}
        >
          Phong cách kính
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {THEME_OPTIONS.map((opt) => {
            const active = settings.theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  onUpdate({
                    theme: opt.id,
                    opacity: opt.id === 'clear' ? Math.min(settings.opacity, 18) : Math.max(settings.opacity, 32),
                  })
                }
                className={`rounded-lg px-2 py-1.5 text-[11px] font-medium transition-all cursor-pointer ${
                  active
                    ? 'bg-emerald-500 text-white shadow-sm'
                    : isLight
                      ? 'bg-slate-900/[0.06] text-slate-700 hover:bg-slate-900/10'
                      : 'bg-white/[0.08] text-white/75 hover:bg-white/14'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Opacity Slider */}
      <div className="mb-3">
        <div className="mb-1.5 flex items-center justify-between text-[10.5px]">
          <span className={isLight ? 'text-slate-500' : 'text-white/60'}>Độ mờ nền</span>
          <span className="font-semibold tabular-nums">{settings.opacity}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={85}
          step={1}
          value={settings.opacity}
          onChange={(e) => onUpdate({ opacity: Number(e.target.value) })}
          className={`glass-range w-full ${isLight ? 'bg-slate-900/15' : 'bg-white/20'}`}
        />
      </div>

      {/* Window Layer Pin Mode */}
      <div className="mb-3">
        <div
          className={`mb-1.5 text-[10.5px] font-medium ${
            isLight ? 'text-slate-500' : 'text-white/60'
          }`}
        >
          Chế độ hiển thị trên Desktop
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {PIN_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = settings.pinMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdate({ pinMode: opt.id })}
                className={`flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[10.5px] font-medium transition-all cursor-pointer ${
                  active
                    ? 'bg-emerald-500 text-white shadow-sm'
                    : isLight
                      ? 'bg-slate-900/[0.06] text-slate-700 hover:bg-slate-900/10'
                      : 'bg-white/[0.08] text-white/75 hover:bg-white/14'
                }`}
              >
                <Icon className="h-3 w-3" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Toggles: Lock Position & Auto-Start Windows */}
      <div className="space-y-2 border-t border-white/10 pt-2.5">
        <label className="flex items-center justify-between text-[11px] cursor-pointer">
          <span>Khóa vị trí (chống kéo nhầm)</span>
          <input
            type="checkbox"
            checked={settings.locked}
            onChange={(e) => onUpdate({ locked: e.target.checked })}
            className="h-3.5 w-3.5 accent-emerald-500 cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between text-[11px] cursor-pointer">
          <span>Tự mở cùng Windows</span>
          <input
            type="checkbox"
            checked={settings.autoStart}
            onChange={(e) => onUpdate({ autoStart: e.target.checked })}
            className="h-3.5 w-3.5 accent-emerald-500 cursor-pointer"
          />
        </label>
      </div>

      {/* Sync Status Footer */}
      <div
        className={`mt-3 flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[10px] ${
          isLight ? 'bg-slate-900/[0.05] text-slate-600' : 'bg-white/[0.06] text-white/65'
        }`}
      >
        <div className="min-w-0 truncate" title={stateFilePath}>
          <span
            className={`mr-1.5 inline-block h-1.5 w-1.5 rounded-full ${
              stateFileExists ? 'bg-emerald-400' : 'bg-amber-400'
            }`}
          />
          {stateFileExists ? 'Đang theo dõi study-state.json' : 'Chờ dữ liệu từ Kotoba Studio'}
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="flex shrink-0 items-center gap-1 font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
        >
          <RefreshCw className="h-3 w-3" />
          <span>Đồng bộ</span>
        </button>
      </div>
    </div>
  );
}
