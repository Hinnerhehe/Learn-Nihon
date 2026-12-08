import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from './decks.js';

export type ActivityCategory = 'vocab' | 'kanji' | 'grammar';

export interface DailyActivityBreakdown {
  vocab?: number;
  kanji?: number;
  grammar?: number;
}

export interface DailyActivityRecord {
  date: string;
  reviews: number;
  known: number;
  forgot: number;
  goalMet: boolean;
  freezeUsed?: boolean;
  breakdown?: DailyActivityBreakdown;
  lastStudiedAt?: string;
}

const STATE_FILE = path.join(DATA_DIR, 'study-state.json');
const DEFAULT_DAILY_GOAL = 5;

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function createMinimalState(): Record<string, unknown> {
  return {
    version: 1,
    dailyGoal: DEFAULT_DAILY_GOAL,
    vacationMode: false,
    vacationStartedAt: null,
    streakFreezes: 2,
    activeDaysSinceFreeze: 0,
    dailyLog: {},
  };
}

function readRawStateObject(): Record<string, unknown> {
  if (!fs.existsSync(STATE_FILE)) {
    return createMinimalState();
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8'));
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return createMinimalState();
  } catch {
    return createMinimalState();
  }
}

function writeRawStateAtomic(state: Record<string, unknown>): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = `${STATE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf-8');
  fs.renameSync(tmpFile, STATE_FILE);
}

/**
 * Records a genuine in-app study action into data/study-state.json -> dailyLog[YYYY-MM-DD].
 * Preserves all existing fields in study-state.json (archive, srs, currentPuzzle, etc.)
 * so it stays 100% compatible with the full Study System and the Tauri desktop widget.
 */
export function recordStudyActivity(
  category: ActivityCategory,
  result: 'known' | 'forgot' = 'known',
  count = 1,
): DailyActivityRecord {
  const safeCount = Math.max(1, Math.floor(count));
  const state = readRawStateObject();
  const dailyGoal =
    typeof state.dailyGoal === 'number' && Number.isFinite(state.dailyGoal) && state.dailyGoal >= 1
      ? Math.floor(state.dailyGoal)
      : DEFAULT_DAILY_GOAL;

  const dailyLog =
    state.dailyLog && typeof state.dailyLog === 'object' && !Array.isArray(state.dailyLog)
      ? ({ ...(state.dailyLog as Record<string, DailyActivityRecord>) })
      : {};

  const today = getLocalDateKey();
  const prev = dailyLog[today];
  const prevBreakdown = prev?.breakdown ?? {};

  const reviews = (prev?.reviews ?? 0) + safeCount;
  const known = (prev?.known ?? 0) + (result === 'known' ? safeCount : 0);
  const forgot = (prev?.forgot ?? 0) + (result === 'forgot' ? safeCount : 0);
  const goalMet = Boolean(prev?.goalMet) || reviews >= dailyGoal;

  const updated: DailyActivityRecord = {
    ...(prev ?? {}),
    date: today,
    reviews,
    known,
    forgot,
    goalMet,
    breakdown: {
      vocab: (prevBreakdown.vocab ?? 0) + (category === 'vocab' ? safeCount : 0),
      kanji: (prevBreakdown.kanji ?? 0) + (category === 'kanji' ? safeCount : 0),
      grammar: (prevBreakdown.grammar ?? 0) + (category === 'grammar' ? safeCount : 0),
    },
    lastStudiedAt: new Date().toISOString(),
  };

  dailyLog[today] = updated;
  state.dailyGoal = dailyGoal;
  state.dailyLog = dailyLog;

  writeRawStateAtomic(state);
  return updated;
}
