import type { DailyActivity } from '../types';

export interface CalendarCell {
  dateKey: string;
  day: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  isFuture: boolean;
  activity: DailyActivity | null;
  /** True when the day before (in the same row) is also streak-active */
  connectLeft: boolean;
  /** True when the day after (in the same row) is also streak-active */
  connectRight: boolean;
}

export const WEEKDAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

const VIET_WEEKDAYS = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
];

export function formatDateKey(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export function getLocalTodayKey(now: Date = new Date()): string {
  return formatDateKey(now.getFullYear(), now.getMonth(), now.getDate());
}

export function parseDateKey(dateKey: string): { year: number; monthIndex: number; day: number } {
  const [y, m, d] = dateKey.split('-').map(Number);
  return {
    year: y || new Date().getFullYear(),
    monthIndex: (m || 1) - 1,
    day: d || 1,
  };
}

export function formatMonthTitle(year: number, monthIndex: number): string {
  return `Tháng ${monthIndex + 1}, ${year}`;
}

export function formatFullDateVi(dateKey: string): string {
  const { year, monthIndex, day } = parseDateKey(dateKey);
  const dt = new Date(year, monthIndex, day, 12, 0, 0);
  const weekday = VIET_WEEKDAYS[dt.getDay()] ?? '';
  const dd = String(day).padStart(2, '0');
  const mm = String(monthIndex + 1).padStart(2, '0');
  return `${weekday}, ${dd}/${mm}/${year}`;
}

export function isStreakActive(activity: DailyActivity | null | undefined): boolean {
  if (!activity) return false;
  return Boolean(activity.goalMet || activity.freezeUsed);
}

/**
 * Builds a clean 6x7 (42 cells) Monday-first Google Calendar month grid
 * with streak-chain ribbon connectors across consecutive active days in each row.
 */
export function buildMonthGrid(
  year: number,
  monthIndex: number,
  todayKey: string,
  dailyLog: Record<string, DailyActivity>,
): CalendarCell[] {
  const firstDayOfMonth = new Date(year, monthIndex, 1, 12, 0, 0);
  // Convert Sunday=0..Saturday=6 into Monday=0..Sunday=6
  const startOffset = (firstDayOfMonth.getDay() + 6) % 7;
  const gridStart = new Date(year, monthIndex, 1 - startOffset, 12, 0, 0);

  const rawCells: CalendarCell[] = [];
  for (let i = 0; i < 42; i += 1) {
    const dt = new Date(
      gridStart.getFullYear(),
      gridStart.getMonth(),
      gridStart.getDate() + i,
      12,
      0,
      0,
    );
    const y = dt.getFullYear();
    const m = dt.getMonth();
    const d = dt.getDate();
    const dateKey = formatDateKey(y, m, d);
    const activity = dailyLog[dateKey] ?? null;

    rawCells.push({
      dateKey,
      day: d,
      inCurrentMonth: y === year && m === monthIndex,
      isToday: dateKey === todayKey,
      isFuture: dateKey > todayKey,
      activity,
      connectLeft: false,
      connectRight: false,
    });
  }

  // Compute horizontal streak connector flags per row
  for (let i = 0; i < rawCells.length; i += 1) {
    const cell = rawCells[i];
    if (!isStreakActive(cell.activity)) continue;
    const col = i % 7;
    if (col > 0 && isStreakActive(rawCells[i - 1].activity)) {
      cell.connectLeft = true;
    }
    if (col < 6 && isStreakActive(rawCells[i + 1].activity)) {
      cell.connectRight = true;
    }
  }

  return rawCells;
}

export function countMonthCompletedDays(
  year: number,
  monthIndex: number,
  dailyLog: Record<string, DailyActivity>,
): number {
  const prefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}-`;
  let count = 0;
  for (const [key, value] of Object.entries(dailyLog)) {
    if (key.startsWith(prefix) && value?.goalMet) {
      count += 1;
    }
  }
  return count;
}
