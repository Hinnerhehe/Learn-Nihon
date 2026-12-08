export type GlassTheme = 'dark' | 'light' | 'clear';
export type PinMode = 'desktop' | 'normal' | 'top';

export interface DailyBreakdown {
  vocab?: number;
  kanji?: number;
  grammar?: number;
}

export interface DailyActivity {
  date: string;
  reviews: number;
  known: number;
  forgot: number;
  goalMet: boolean;
  freezeUsed?: boolean;
  breakdown?: DailyBreakdown;
  lastStudiedAt?: string;
}

export interface StreakSnapshot {
  today: string;
  dailyGoal: number;
  todayReviews: number;
  todayGoalMet: boolean;
  currentStreak: number;
  bestStreak: number;
  streakFreezes: number;
  vacationMode: boolean;
  dailyLog: Record<string, DailyActivity>;
  stateFilePath: string;
  stateFileExists: boolean;
  syncedAt: string;
}

export interface WidgetSettings {
  theme: GlassTheme;
  opacity: number; // 0 to 85 (percentage)
  pinMode: PinMode;
  locked: boolean;
  autoStart: boolean;
  x: number | null;
  y: number | null;
  width: number;
  height: number;
}
