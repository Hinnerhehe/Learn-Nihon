import { Check, Snowflake } from 'lucide-react';
import type { GlassTheme } from '../types';
import { WEEKDAY_LABELS, type CalendarCell } from '../utils/calendar';

interface CalendarGridProps {
  cells: CalendarCell[];
  dailyGoal: number;
  selectedDate: string | null;
  theme: GlassTheme;
  onSelectDate: (dateKey: string) => void;
}

export function CalendarGrid({
  cells,
  dailyGoal,
  selectedDate,
  theme,
  onSelectDate,
}: CalendarGridProps) {
  const isLight = theme === 'light';
  const isClear = theme === 'clear';

  const gridLineColor = isLight
    ? 'border-slate-900/[0.08]'
    : isClear
      ? 'border-white/[0.12]'
      : 'border-white/[0.07]';

  const weekdayColor = isLight
    ? 'text-slate-500'
    : isClear
      ? 'text-white/80 clear-text-shadow'
      : 'text-white/50';

  return (
    <div className="flex flex-1 min-h-0 flex-col">
      {/* Weekday Header Row (Google Calendar style) */}
      <div className={`grid grid-cols-7 border-b ${gridLineColor} pb-1.5 pt-0.5`}>
        {WEEKDAY_LABELS.map((label, idx) => (
          <div
            key={label}
            className={`text-center text-[10px] font-semibold tracking-wider uppercase ${
              idx >= 5
                ? isLight
                  ? 'text-rose-500/80'
                  : 'text-rose-300/80'
                : weekdayColor
            }`}
          >
            {label}
          </div>
        ))}
      </div>

      {/* 6x7 Monthly Calendar Grid */}
      <div className="grid flex-1 min-h-0 grid-cols-7 grid-rows-6">
        {cells.map((cell, index) => {
          const col = index % 7;
          const row = Math.floor(index / 7);
          const activity = cell.activity;
          const isGoalMet = Boolean(activity?.goalMet);
          const isFreeze = Boolean(!isGoalMet && activity?.freezeUsed);
          const isPartial = Boolean(!isGoalMet && !isFreeze && (activity?.reviews ?? 0) > 0);
          const isSelected = selectedDate === cell.dateKey;

          const partialRatio = isPartial
            ? Math.min(1, (activity?.reviews ?? 0) / Math.max(1, dailyGoal))
            : 0;

          // Subtle streak ribbon spanning horizontally across consecutive streak days
          const hasRibbon = isGoalMet || isFreeze;
          const ribbonBg = isGoalMet
            ? isLight
              ? 'bg-emerald-500/14'
              : 'bg-emerald-400/16'
            : isLight
              ? 'bg-sky-500/14'
              : 'bg-sky-400/16';

          const ribbonRadius = [
            cell.connectLeft ? 'left-0 rounded-l-none' : 'left-1 rounded-l-lg',
            cell.connectRight ? 'right-0 rounded-r-none' : 'right-1 rounded-r-lg',
          ].join(' ');

          const dayTextColor = !cell.inCurrentMonth
            ? isLight
              ? 'text-slate-400/60'
              : 'text-white/25'
            : cell.isToday
              ? 'text-white font-semibold'
              : isLight
                ? 'text-slate-800'
                : isClear
                  ? 'text-white/95 clear-text-shadow'
                  : 'text-white/88';

          // Intensity scale for completed checkmark badge
          const reviews = activity?.reviews ?? 0;
          const isHighIntensity = isGoalMet && reviews >= Math.max(dailyGoal * 2, 10);

          return (
            <button
              key={cell.dateKey}
              type="button"
              onClick={() => onSelectDate(cell.dateKey)}
              title={
                isGoalMet
                  ? `${cell.dateKey}: Đã hoàn thành (${reviews} lượt ôn)`
                  : isFreeze
                    ? `${cell.dateKey}: Streak Freeze`
                    : isPartial
                      ? `${cell.dateKey}: Đang học (${reviews}/${dailyGoal})`
                      : `${cell.dateKey}: Chưa có dữ liệu học`
              }
              className={[
                'group relative flex flex-col items-center justify-between py-1 px-0.5 transition-colors focus:outline-none cursor-pointer',
                col < 6 ? `border-r ${gridLineColor}` : '',
                row < 5 ? `border-b ${gridLineColor}` : '',
                isSelected
                  ? isLight
                    ? 'bg-blue-500/12'
                    : 'bg-white/14'
                  : isLight
                    ? 'hover:bg-slate-900/[0.04]'
                    : 'hover:bg-white/[0.07]',
              ].join(' ')}
            >
              {/* Streak Chain Horizontal Band */}
              {hasRibbon && (
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-1 bottom-1 ${ribbonRadius} ${ribbonBg} transition-opacity ${
                    cell.inCurrentMonth ? 'opacity-100' : 'opacity-45'
                  }`}
                />
              )}

              {/* Day Number (Google Calendar circular badge for Today) */}
              <span
                className={[
                  'relative z-10 flex h-5 w-5 items-center justify-center rounded-full text-[11px] leading-none tabular-nums transition-transform group-hover:scale-105',
                  cell.isToday
                    ? isGoalMet
                      ? 'bg-emerald-500 text-white shadow-[0_0_10px_rgba(16,185,129,0.55)]'
                      : 'bg-blue-500 text-white shadow-[0_0_10px_rgba(59,130,246,0.55)]'
                    : dayTextColor,
                ].join(' ')}
              >
                {cell.day}
              </span>

              {/* Synced Status Indicator */}
              <div className="relative z-10 flex h-4.5 items-center justify-center">
                {isGoalMet ? (
                  <span
                    className={[
                      'flex h-4 w-4 items-center justify-center rounded-full text-white shadow-sm transition-transform group-hover:scale-110',
                      isHighIntensity
                        ? 'bg-emerald-500 ring-2 ring-emerald-300/45'
                        : 'bg-emerald-500/90',
                      cell.inCurrentMonth ? 'opacity-100' : 'opacity-50',
                    ].join(' ')}
                  >
                    <Check className="h-2.5 w-2.5 stroke-[3]" />
                  </span>
                ) : isFreeze ? (
                  <span
                    className={[
                      'flex h-4 w-4 items-center justify-center rounded-full bg-sky-500/85 text-white shadow-sm',
                      cell.inCurrentMonth ? 'opacity-100' : 'opacity-50',
                    ].join(' ')}
                  >
                    <Snowflake className="h-2.5 w-2.5 stroke-[2.5]" />
                  </span>
                ) : isPartial ? (
                  <span className="relative flex h-4 w-4 items-center justify-center">
                    <svg className="h-4 w-4 -rotate-90" viewBox="0 0 20 20">
                      <circle
                        cx="10"
                        cy="10"
                        r="7"
                        fill="none"
                        stroke={isLight ? 'rgba(15,23,42,0.14)' : 'rgba(255,255,255,0.2)'}
                        strokeWidth="2.5"
                      />
                      <circle
                        cx="10"
                        cy="10"
                        r="7"
                        fill="none"
                        stroke="#f59e0b"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeDasharray={`${partialRatio * 44} 44`}
                      />
                    </svg>
                  </span>
                ) : (
                  <span className="h-1 w-1 rounded-full bg-transparent" />
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
