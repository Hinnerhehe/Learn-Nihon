import { ArrowUpRight, CheckCircle2, Clock3, Snowflake, X } from 'lucide-react';
import type { DailyActivity, GlassTheme } from '../types';
import { formatFullDateVi } from '../utils/calendar';

interface DayDetailBarProps {
  dateKey: string;
  isToday: boolean;
  isFuture: boolean;
  dailyGoal: number;
  activity: DailyActivity | null;
  theme: GlassTheme;
  onClose: () => void;
  onLaunchApp: () => void;
}

export function DayDetailBar({
  dateKey,
  isToday,
  isFuture,
  dailyGoal,
  activity,
  theme,
  onClose,
  onLaunchApp,
}: DayDetailBarProps) {
  const isLight = theme === 'light';
  const isGoalMet = Boolean(activity?.goalMet);
  const isFreeze = Boolean(!isGoalMet && activity?.freezeUsed);
  const reviews = activity?.reviews ?? 0;
  const known = activity?.known ?? 0;
  const forgot = activity?.forgot ?? 0;
  const breakdown = activity?.breakdown;

  const surfaceCls = isLight
    ? 'bg-white/95 border-slate-900/14 text-slate-800'
    : 'bg-slate-950/92 border-white/16 text-white';

  const mutedCls = isLight ? 'text-slate-500' : 'text-white/60';

  return (
    <div
      className={`absolute inset-x-2.5 bottom-2.5 z-30 rounded-xl border px-3 py-2.5 backdrop-blur-xl shadow-2xl transition-all ${surfaceCls}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[11.5px] font-semibold tracking-tight">
              {formatFullDateVi(dateKey)}
            </span>
            {isToday && (
              <span className="rounded-full bg-blue-500/20 px-1.5 py-0.5 text-[9.5px] font-semibold text-blue-400">
                Hôm nay
              </span>
            )}
          </div>

          <div className="mt-1 flex items-center gap-1.5 text-[11px]">
            {isGoalMet ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span className="font-medium text-emerald-400">
                  Đã đồng bộ hoàn thành ({reviews}/{dailyGoal} lượt)
                </span>
              </>
            ) : isFreeze ? (
              <>
                <Snowflake className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                <span className="font-medium text-sky-400">
                  Đã giữ chuỗi bằng Streak Freeze
                </span>
              </>
            ) : reviews > 0 ? (
              <>
                <Clock3 className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span className="font-medium text-amber-400">
                  Đang học dở ({reviews}/{dailyGoal} lượt ôn)
                </span>
              </>
            ) : (
              <span className={mutedCls}>
                {isFuture ? 'Ngày sắp tới' : 'Chưa có lượt học nào trong Kotoba Studio'}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className={`rounded-md p-1 transition-colors cursor-pointer ${
            isLight ? 'hover:bg-slate-900/8 text-slate-500' : 'hover:bg-white/10 text-white/60'
          }`}
          aria-label="Đóng chi tiết ngày"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Synced Breakdown Pills */}
      {reviews > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] tabular-nums">
          <span
            className={`rounded-md px-1.5 py-0.5 font-medium ${
              isLight ? 'bg-emerald-500/12 text-emerald-700' : 'bg-emerald-500/18 text-emerald-300'
            }`}
          >
            Nhớ: {known}
          </span>
          {forgot > 0 && (
            <span
              className={`rounded-md px-1.5 py-0.5 font-medium ${
                isLight ? 'bg-amber-500/12 text-amber-700' : 'bg-amber-500/18 text-amber-300'
              }`}
            >
              Ôn lại: {forgot}
            </span>
          )}
          {(breakdown?.vocab ?? 0) > 0 && (
            <span
              className={`rounded-md px-1.5 py-0.5 ${
                isLight ? 'bg-slate-900/6 text-slate-600' : 'bg-white/10 text-white/75'
              }`}
            >
              Từ vựng: {breakdown?.vocab}
            </span>
          )}
          {(breakdown?.kanji ?? 0) > 0 && (
            <span
              className={`rounded-md px-1.5 py-0.5 ${
                isLight ? 'bg-slate-900/6 text-slate-600' : 'bg-white/10 text-white/75'
              }`}
            >
              Kanji: {breakdown?.kanji}
            </span>
          )}
          {(breakdown?.grammar ?? 0) > 0 && (
            <span
              className={`rounded-md px-1.5 py-0.5 ${
                isLight ? 'bg-slate-900/6 text-slate-600' : 'bg-white/10 text-white/75'
              }`}
            >
              Ngữ pháp: {breakdown?.grammar}
            </span>
          )}
        </div>
      )}

      {/* CTA when today is not yet completed */}
      {isToday && !isGoalMet && (
        <button
          type="button"
          onClick={onLaunchApp}
          className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-500/90 px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-sm transition-colors hover:bg-emerald-500 cursor-pointer"
        >
          <span>Mở Kotoba Studio để học & tự tích hôm nay</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
