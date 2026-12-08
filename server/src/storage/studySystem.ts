import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DATA_DIR, getDeck, listDecks, recordCardReview } from './decks.js';
import { listGrammarLessons, setGrammarPointMastered } from './grammar.js';
import { listKanjiLessons, loadKanjiDataset, recordKanjiReview } from './kanji.js';

export type ArchiveScope = 'vocab' | 'kanji' | 'grammar';
export type SrsStage = 'new' | 'learning' | 'familiar' | 'mastered';

export interface ArchiveConfig {
  initialized: boolean;
  archivedVocabDeckIds: string[];
  archivedKanjiLessonIds: string[];
  archivedGrammarLessons: number[];
}

export interface SrsItemState {
  stability: number;
  difficulty: number;
  reps: number;
  lapses: number;
  stage: SrsStage;
  dueAt: string;
  lastReviewedAt: string;
  lastResult: 'known' | 'forgot';
}

export interface DailyActivityBreakdown {
  vocab: number;
  kanji: number;
  grammar: number;
}

export interface DailyActivity {
  date: string;
  reviews: number;
  known: number;
  forgot: number;
  goalMet: boolean;
  freezeUsed?: boolean;
  breakdown?: DailyActivityBreakdown;
  lastStudiedAt?: string;
}

export interface UnlockedPiece {
  tileIndex: number;
  date: string;
  reviewsOnDay: number;
  unlockedAt: string;
}

export type PuzzleAspectRatio = '4:3' | '1:1' | '3:4' | '16:9';

export interface PuzzleBoard {
  id: string;
  title: string;
  imageType: 'preset' | 'custom';
  presetId: string | null;
  imageFilename: string | null;
  cols: number;
  rows: number;
  aspectRatio?: PuzzleAspectRatio;
  focusX?: number;
  focusY?: number;
  zoom?: number;
  pieceOrder: number[];
  unlockedPieces: UnlockedPiece[];
  createdAt: string;
  completedAt: string | null;
}

export interface StudyState {
  version: 1;
  dailyGoal: number;
  vacationMode: boolean;
  vacationStartedAt: string | null;
  streakFreezes: number;
  activeDaysSinceFreeze: number;
  archive: ArchiveConfig;
  srs: Record<string, SrsItemState>;
  dailyLog: Record<string, DailyActivity>;
  currentPuzzle: PuzzleBoard;
  completedPuzzles: PuzzleBoard[];
}

export interface QuickSessionVocabPayload {
  deckId: string;
  deckTitle: string;
  lessonNumber: number | null;
  cardId: string;
  vocab_jp: string;
  reading: string;
  vocab_meaning_vi: string;
  example_vi: string;
  example_jp: string;
  example_reading: string;
  note: string;
}

export interface QuickSessionKanjiPayload {
  lessonId: string;
  lessonNumber: number;
  lessonTitle: string;
  kanji: string;
  hanViet: string;
  onyomi: string[];
  kunyomi: string[];
  mnemonic: string;
  compounds: Array<{ word: string; reading: string }>;
  exampleJp: string;
  exampleReading: string;
}

export interface QuickSessionGrammarPayload {
  lessonNumber: number;
  lessonTitle: string;
  pointId: string;
  pattern: string;
  meaning: string;
  formation: string;
  usage: string;
  tip: string;
  examples: Array<{ jp: string; reading: string; vi: string }>;
}

export type QuickSessionItem =
  | {
      key: string;
      kind: 'vocab';
      reason: 'due' | 'learning' | 'new' | 'refresh';
      stage: SrsStage;
      payload: QuickSessionVocabPayload;
    }
  | {
      key: string;
      kind: 'kanji';
      reason: 'due' | 'learning' | 'new' | 'refresh';
      stage: SrsStage;
      payload: QuickSessionKanjiPayload;
    }
  | {
      key: string;
      kind: 'grammar';
      reason: 'due' | 'learning' | 'new' | 'refresh';
      stage: SrsStage;
      payload: QuickSessionGrammarPayload;
    };

export interface StudyDashboardResponse {
  today: string;
  dailyGoal: number;
  todayReviews: number;
  todayGoalMet: boolean;
  currentStreak: number;
  bestStreak: number;
  streakFreezes: number;
  maxStreakFreezes: number;
  activeDaysSinceFreeze: number;
  vacationMode: boolean;
  vacationStartedAt: string | null;
  archive: ArchiveConfig;
  activeSummary: {
    vocabDecks: number;
    archivedVocabDecks: number;
    vocabTotalCards: number;
    vocabMasteredCards: number;
    kanjiLessons: number;
    archivedKanjiLessons: number;
    kanjiTotal: number;
    kanjiMastered: number;
    grammarLessons: number;
    archivedGrammarLessons: number;
    grammarTotalPoints: number;
    grammarMasteredPoints: number;
  };
  srsOverview: {
    readyNow: number;
    learning: number;
    familiar: number;
    mastered: number;
  };
  currentPuzzle: PuzzleBoard & { imageUrl: string | null };
  completedPuzzles: Array<PuzzleBoard & { imageUrl: string | null }>;
  heatmap: Array<{
    date: string;
    reviews: number;
    goalMet: boolean;
    freezeUsed: boolean;
  }>;
}

export interface ReviewOutcome {
  srs: SrsItemState;
  todayReviews: number;
  dailyGoal: number;
  todayGoalMet: boolean;
  currentStreak: number;
  newlyUnlockedPiece: UnlockedPiece | null;
  puzzleCompletedNow: boolean;
}

const STATE_FILE = path.join(DATA_DIR, 'study-state.json');
export const PUZZLES_DIR = path.join(DATA_DIR, 'puzzles');
const MAX_FREEZES = 2;
const DAY_MS = 86_400_000;

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

function addDaysKey(dateKey: string, delta: number): string {
  const dt = parseDateKey(dateKey);
  dt.setDate(dt.getDate() + delta);
  return getLocalDateKey(dt);
}

function diffDateKeys(fromKey: string, toKey: string): number {
  const a = parseDateKey(fromKey).getTime();
  const b = parseDateKey(toKey).getTime();
  return Math.round((b - a) / DAY_MS);
}

function createShuffledOrder(total: number): number[] {
  const arr = Array.from({ length: total }, (_, idx) => idx);
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function createDefaultPuzzle(): PuzzleBoard {
  const cols = 4;
  const rows = 4;
  return {
    id: crypto.randomUUID(),
    title: 'Phú Sĩ Bình Minh',
    imageType: 'preset',
    presetId: 'fuji-dawn',
    imageFilename: null,
    cols,
    rows,
    pieceOrder: createShuffledOrder(cols * rows),
    unlockedPieces: [],
    createdAt: new Date().toISOString(),
    completedAt: null,
  };
}

function createInitialState(): StudyState {
  return {
    version: 1,
    dailyGoal: 5,
    vacationMode: false,
    vacationStartedAt: null,
    streakFreezes: 2,
    activeDaysSinceFreeze: 0,
    archive: {
      initialized: false,
      archivedVocabDeckIds: [],
      archivedKanjiLessonIds: [],
      archivedGrammarLessons: [],
    },
    srs: {},
    dailyLog: {},
    currentPuzzle: createDefaultPuzzle(),
    completedPuzzles: [],
  };
}

function readRawState(): StudyState {
  if (!fs.existsSync(STATE_FILE)) {
    return createInitialState();
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8')) as Partial<StudyState>;
    const base = createInitialState();
    return {
      ...base,
      ...parsed,
      archive: {
        ...base.archive,
        ...(parsed.archive ?? {}),
      },
      srs: parsed.srs ?? {},
      dailyLog: parsed.dailyLog ?? {},
      currentPuzzle: parsed.currentPuzzle ?? base.currentPuzzle,
      completedPuzzles: Array.isArray(parsed.completedPuzzles) ? parsed.completedPuzzles : [],
    };
  } catch {
    return createInitialState();
  }
}

function writeState(state: StudyState): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = `${STATE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf-8');
  fs.renameSync(tmpFile, STATE_FILE);
}

export async function ensureStudyState(): Promise<StudyState> {
  const state = readRawState();
  let changed = false;

  if (!state.archive.initialized) {
    // Vocab: keep decks with existing progress active; otherwise keep only first lesson active
    const decks = listDecks();
    const touchedDecks = decks.filter((d) => d.masteredCards > 0 || d.learningCards > 0);
    const activeDeckIds = new Set(
      touchedDecks.length > 0
        ? touchedDecks.map((d) => d.id)
        : decks.length > 0
          ? [decks[0].id]
          : [],
    );
    state.archive.archivedVocabDeckIds = decks
      .filter((d) => !activeDeckIds.has(d.id))
      .map((d) => d.id);

    // Kanji: keep lessons with existing progress active; otherwise keep only Lesson 1 active
    const kanjiRes = await listKanjiLessons();
    const touchedKanji = kanjiRes.lessons.filter(
      (l) => l.masteredKanji > 0 || l.learningKanji > 0,
    );
    const activeKanjiIds = new Set(
      touchedKanji.length > 0
        ? touchedKanji.map((l) => l.id)
        : kanjiRes.lessons.length > 0
          ? [kanjiRes.lessons[0].id]
          : [],
    );
    state.archive.archivedKanjiLessonIds = kanjiRes.lessons
      .filter((l) => !activeKanjiIds.has(l.id))
      .map((l) => l.id);

    // Grammar: keep lessons with existing progress active; otherwise keep only first lesson active
    const grammarRes = listGrammarLessons();
    const touchedGrammar = grammarRes.lessons.filter((l) => l.masteredPoints > 0);
    const activeGrammarNums = new Set(
      touchedGrammar.length > 0
        ? touchedGrammar.map((l) => l.lessonNumber)
        : grammarRes.lessons.length > 0
          ? [grammarRes.lessons[0].lessonNumber]
          : [],
    );
    state.archive.archivedGrammarLessons = grammarRes.lessons
      .filter((l) => !activeGrammarNums.has(l.lessonNumber))
      .map((l) => l.lessonNumber);

    state.archive.initialized = true;
    changed = true;
  }

  // Reconcile automatic Streak Freezes if user missed 1-2 days recently
  if (reconcileStreakFreezes(state)) {
    changed = true;
  }

  if (changed || !fs.existsSync(STATE_FILE)) {
    writeState(state);
  }
  return state;
}

function reconcileStreakFreezes(state: StudyState): boolean {
  if (state.vacationMode) return false;
  const today = getLocalDateKey();
  const yesterday = addDaysKey(today, -1);

  const activeKeys = Object.values(state.dailyLog)
    .filter((d) => d.goalMet || d.freezeUsed)
    .map((d) => d.date)
    .filter((d) => d < today)
    .sort();

  if (activeKeys.length === 0) return false;

  const lastActive = activeKeys[activeKeys.length - 1];
  const gapDays = diffDateKeys(lastActive, yesterday);

  if (gapDays > 0 && gapDays <= state.streakFreezes) {
    let cursor = addDaysKey(lastActive, 1);
    for (let i = 0; i < gapDays; i += 1) {
      const existing = state.dailyLog[cursor];
      if (!existing || (!existing.goalMet && !existing.freezeUsed)) {
        state.dailyLog[cursor] = {
          date: cursor,
          reviews: existing?.reviews ?? 0,
          known: existing?.known ?? 0,
          forgot: existing?.forgot ?? 0,
          goalMet: false,
          freezeUsed: true,
        };
        state.streakFreezes = Math.max(0, state.streakFreezes - 1);
      }
      cursor = addDaysKey(cursor, 1);
    }
    return true;
  }

  return false;
}

function computeStreaks(state: StudyState): { currentStreak: number; bestStreak: number } {
  const today = getLocalDateKey();
  const todayLog = state.dailyLog[today];

  // Current streak: walk backward from today (if goalMet) or yesterday
  let currentStreak = 0;
  let cursor = todayLog?.goalMet ? today : addDaysKey(today, -1);
  // If vacationMode is active, find most recent active date before vacation started
  if (state.vacationMode && state.vacationStartedAt && !todayLog?.goalMet) {
    const vacDay = getLocalDateKey(new Date(state.vacationStartedAt));
    if (vacDay <= cursor) {
      cursor = addDaysKey(vacDay, -1);
    }
  }

  for (let i = 0; i < 4000; i += 1) {
    const entry = state.dailyLog[cursor];
    if (!entry) break;
    if (entry.goalMet) {
      currentStreak += 1;
      cursor = addDaysKey(cursor, -1);
    } else if (entry.freezeUsed) {
      cursor = addDaysKey(cursor, -1);
    } else {
      break;
    }
  }

  // Best streak across history
  const dates = Object.values(state.dailyLog)
    .filter((d) => d.goalMet || d.freezeUsed)
    .map((d) => d.date)
    .sort();

  let bestStreak = currentStreak;
  let running = 0;
  let prevDate: string | null = null;
  for (const date of dates) {
    const entry = state.dailyLog[date];
    if (prevDate && diffDateKeys(prevDate, date) > 1) {
      running = 0;
    }
    if (entry.goalMet) {
      running += 1;
      if (running > bestStreak) bestStreak = running;
    }
    prevDate = date;
  }

  return { currentStreak, bestStreak };
}

function computeNextSrsState(
  prev: SrsItemState | undefined,
  result: 'known' | 'forgot',
  now: Date,
): SrsItemState {
  const nowIso = now.toISOString();
  const prevStability = prev?.stability ?? 0;
  const prevDifficulty = prev?.difficulty ?? 5.0;
  const prevReps = prev?.reps ?? 0;
  const prevLapses = prev?.lapses ?? 0;

  if (result === 'forgot') {
    const difficulty = Number(Math.min(10, prevDifficulty + 0.8).toFixed(2));
    const stability = Number(Math.max(0.25, prevStability > 0 ? prevStability * 0.35 : 0.25).toFixed(2));
    // Re-show within ~10 minutes if reviewing again today
    const dueAt = new Date(now.getTime() + 10 * 60_000).toISOString();
    return {
      stability,
      difficulty,
      reps: prevReps,
      lapses: prevLapses + 1,
      stage: 'learning',
      dueAt,
      lastReviewedAt: nowIso,
      lastResult: 'forgot',
    };
  }

  // result === 'known' (FSRS-inspired smooth growth)
  const reps = prevReps + 1;
  const difficulty = Number(Math.max(1, prevDifficulty - 0.35).toFixed(2));

  let stability: number;
  if (reps === 1 || prevStability < 0.8) {
    stability = 1;
  } else if (reps === 2) {
    stability = 3;
  } else {
    const elapsedDays = prev?.lastReviewedAt
      ? Math.max(0.5, (now.getTime() - new Date(prev.lastReviewedAt).getTime()) / DAY_MS)
      : prevStability;
    // Clamp elapsed bonus gracefully so long breaks don't explode interval unreasonably
    const cappedElapsed = Math.min(elapsedDays, prevStability * 2.5);
    const gain = Math.max(1.35, 2.15 - (difficulty - 1) * 0.085);
    stability = Number(
      Math.min(180, Math.max(prevStability * gain, cappedElapsed * 1.35)).toFixed(1),
    );
  }

  const stage: SrsStage =
    stability >= 14 ? 'mastered' : stability >= 3 ? 'familiar' : 'learning';
  const dueAt = new Date(now.getTime() + Math.round(stability * DAY_MS)).toISOString();

  return {
    stability,
    difficulty,
    reps,
    lapses: prevLapses,
    stage,
    dueAt,
    lastReviewedAt: nowIso,
    lastResult: 'known',
  };
}

export async function recordStudyReviewEvent(
  itemKey: string,
  result: 'known' | 'forgot',
): Promise<ReviewOutcome> {
  const state = await ensureStudyState();
  const now = new Date();
  const nowIso = now.toISOString();
  const today = getLocalDateKey(now);

  // 1. Update SRS for this item
  const nextSrs = computeNextSrsState(state.srs[itemKey], result, now);
  state.srs[itemKey] = nextSrs;

  // 2. Update daily activity
  const prevDay = state.dailyLog[today] ?? {
    date: today,
    reviews: 0,
    known: 0,
    forgot: 0,
    goalMet: false,
  };

  const category: 'vocab' | 'kanji' | 'grammar' = itemKey.startsWith('kanji:')
    ? 'kanji'
    : itemKey.startsWith('grammar:')
      ? 'grammar'
      : 'vocab';
  const prevBreakdown = prevDay.breakdown ?? { vocab: 0, kanji: 0, grammar: 0 };

  const nextDay: DailyActivity = {
    ...prevDay,
    reviews: prevDay.reviews + 1,
    known: result === 'known' ? prevDay.known + 1 : prevDay.known,
    forgot: result === 'forgot' ? prevDay.forgot + 1 : prevDay.forgot,
    breakdown: {
      vocab: (prevBreakdown.vocab ?? 0) + (category === 'vocab' ? 1 : 0),
      kanji: (prevBreakdown.kanji ?? 0) + (category === 'kanji' ? 1 : 0),
      grammar: (prevBreakdown.grammar ?? 0) + (category === 'grammar' ? 1 : 0),
    },
    lastStudiedAt: nowIso,
  };

  let newlyUnlockedPiece: UnlockedPiece | null = null;
  let puzzleCompletedNow = false;

  const justMetGoal = !prevDay.goalMet && nextDay.reviews >= state.dailyGoal;
  if (justMetGoal) {
    nextDay.goalMet = true;
    // Earn back a freeze every 5 goal-met days
    state.activeDaysSinceFreeze += 1;
    if (state.activeDaysSinceFreeze >= 5) {
      if (state.streakFreezes < MAX_FREEZES) {
        state.streakFreezes += 1;
      }
      state.activeDaysSinceFreeze = 0;
    }
  }

  state.dailyLog[today] = nextDay;

  // 3. Unlock today's puzzle piece if goal met and not yet unlocked today
  const puzzle = state.currentPuzzle;
  const totalPieces = puzzle.cols * puzzle.rows;
  const existingTodayPiece = puzzle.unlockedPieces.find((p) => p.date === today);

  if (existingTodayPiece) {
    existingTodayPiece.reviewsOnDay = nextDay.reviews;
  } else if (nextDay.goalMet && puzzle.unlockedPieces.length < totalPieces) {
    const unlockedSet = new Set(puzzle.unlockedPieces.map((p) => p.tileIndex));
    let nextTile = puzzle.pieceOrder.find((idx) => !unlockedSet.has(idx));
    if (nextTile === undefined) {
      for (let i = 0; i < totalPieces; i += 1) {
        if (!unlockedSet.has(i)) {
          nextTile = i;
          break;
        }
      }
    }

    if (nextTile !== undefined) {
      newlyUnlockedPiece = {
        tileIndex: nextTile,
        date: today,
        reviewsOnDay: nextDay.reviews,
        unlockedAt: nowIso,
      };
      puzzle.unlockedPieces.push(newlyUnlockedPiece);

      if (puzzle.unlockedPieces.length >= totalPieces && !puzzle.completedAt) {
        puzzle.completedAt = nowIso;
        puzzleCompletedNow = true;
      }
    }
  }

  writeState(state);
  const { currentStreak } = computeStreaks(state);

  return {
    srs: nextSrs,
    todayReviews: nextDay.reviews,
    dailyGoal: state.dailyGoal,
    todayGoalMet: nextDay.goalMet,
    currentStreak,
    newlyUnlockedPiece,
    puzzleCompletedNow,
  };
}

export async function gradeQuickSessionItem(
  itemKey: string,
  result: 'known' | 'forgot',
): Promise<ReviewOutcome> {
  // Propagate grade into the underlying Vocab / Kanji / Grammar store as well
  if (itemKey.startsWith('vocab:')) {
    const [, deckId, cardId] = itemKey.split(':');
    if (deckId && cardId) {
      recordCardReview(deckId, cardId, result);
    }
  } else if (itemKey.startsWith('kanji:')) {
    const kanji = itemKey.slice('kanji:'.length);
    if (kanji) {
      recordKanjiReview(kanji, result);
    }
  } else if (itemKey.startsWith('grammar:')) {
    const pointId = itemKey.slice('grammar:'.length);
    if (pointId) {
      setGrammarPointMastered(pointId, result === 'known');
    }
  }

  return recordStudyReviewEvent(itemKey, result);
}

function decoratePuzzle(puzzle: PuzzleBoard): PuzzleBoard & {
  imageUrl: string | null;
  aspectRatio: PuzzleAspectRatio;
  focusX: number;
  focusY: number;
  zoom: number;
} {
  return {
    ...puzzle,
    aspectRatio: puzzle.aspectRatio ?? '4:3',
    focusX: typeof puzzle.focusX === 'number' ? puzzle.focusX : 50,
    focusY: typeof puzzle.focusY === 'number' ? puzzle.focusY : 25,
    zoom: typeof puzzle.zoom === 'number' ? puzzle.zoom : 1,
    imageUrl:
      puzzle.imageType === 'custom' && puzzle.imageFilename
        ? `/api/study/puzzle-image/${encodeURIComponent(puzzle.imageFilename)}?v=2`
        : null,
  };
}

export async function getStudyDashboard(): Promise<StudyDashboardResponse> {
  const state = await ensureStudyState();
  const today = getLocalDateKey();
  const nowMs = Date.now();

  const decks = listDecks();
  const kanjiRes = await listKanjiLessons();
  const grammarRes = listGrammarLessons();

  const archivedVocabSet = new Set(state.archive.archivedVocabDeckIds);
  const archivedKanjiSet = new Set(state.archive.archivedKanjiLessonIds);
  const archivedGrammarSet = new Set(state.archive.archivedGrammarLessons);

  const activeDecks = decks.filter((d) => !archivedVocabSet.has(d.id));
  const activeKanji = kanjiRes.lessons.filter((l) => !archivedKanjiSet.has(l.id));
  const activeGrammar = grammarRes.lessons.filter((l) => !archivedGrammarSet.has(l.lessonNumber));

  // Count SRS overview ONLY across active lessons
  let readyNow = 0;
  let learning = 0;
  let familiar = 0;
  let mastered = 0;

  const classifyKey = (key: string, fallbackMastered: boolean, fallbackLearning: boolean) => {
    const s = state.srs[key];
    if (s) {
      if (s.stage === 'mastered') mastered += 1;
      else if (s.stage === 'familiar') familiar += 1;
      else learning += 1;

      if (new Date(s.dueAt).getTime() <= nowMs) {
        readyNow += 1;
      }
      return;
    }
    if (fallbackMastered) {
      mastered += 1;
    } else if (fallbackLearning) {
      learning += 1;
      readyNow += 1;
    } else {
      readyNow += 1;
    }
  };

  for (const dSummary of activeDecks) {
    const deck = getDeck(dSummary.id);
    if (!deck) continue;
    for (const card of deck.cards) {
      classifyKey(
        `vocab:${deck.id}:${card.id}`,
        card.status === 'mastered',
        card.status === 'learning',
      );
    }
  }

  const kanjiDataset = await loadKanjiDataset();
  const activeKanjiIdSet = new Set(activeKanji.map((l) => l.id));
  const kanjiStatusMap = new Map<string, string>();
  for (const l of activeKanji) {
    for (const p of l.preview) kanjiStatusMap.set(p.kanji, p.status);
  }
  const seenKanji = new Set<string>();
  for (const lesson of kanjiDataset.lessons) {
    if (!activeKanjiIdSet.has(lesson.id)) continue;
    for (const item of lesson.kanjiList) {
      if (seenKanji.has(item.kanji)) continue;
      seenKanji.add(item.kanji);
      const st = kanjiStatusMap.get(item.kanji) ?? 'new';
      classifyKey(`kanji:${item.kanji}`, st === 'mastered', st === 'learning');
    }
  }

  for (const lesson of activeGrammar) {
    for (const pt of lesson.points) {
      classifyKey(`grammar:${pt.id}`, pt.mastered, false);
    }
  }

  const todayEntry = state.dailyLog[today];
  const { currentStreak, bestStreak } = computeStreaks(state);

  // Build 84-day (12-week) heatmap ending today
  const heatmap: StudyDashboardResponse['heatmap'] = [];
  for (let offset = -83; offset <= 0; offset += 1) {
    const dKey = addDaysKey(today, offset);
    const entry = state.dailyLog[dKey];
    heatmap.push({
      date: dKey,
      reviews: entry?.reviews ?? 0,
      goalMet: Boolean(entry?.goalMet),
      freezeUsed: Boolean(entry?.freezeUsed),
    });
  }

  return {
    today,
    dailyGoal: state.dailyGoal,
    todayReviews: todayEntry?.reviews ?? 0,
    todayGoalMet: Boolean(todayEntry?.goalMet),
    currentStreak,
    bestStreak,
    streakFreezes: state.streakFreezes,
    maxStreakFreezes: MAX_FREEZES,
    activeDaysSinceFreeze: state.activeDaysSinceFreeze,
    vacationMode: state.vacationMode,
    vacationStartedAt: state.vacationStartedAt,
    archive: state.archive,
    activeSummary: {
      vocabDecks: activeDecks.length,
      archivedVocabDecks: decks.length - activeDecks.length,
      vocabTotalCards: activeDecks.reduce((s, d) => s + d.totalCards, 0),
      vocabMasteredCards: activeDecks.reduce((s, d) => s + d.masteredCards, 0),
      kanjiLessons: activeKanji.length,
      archivedKanjiLessons: kanjiRes.lessons.length - activeKanji.length,
      kanjiTotal: activeKanji.reduce((s, l) => s + l.totalKanji, 0),
      kanjiMastered: activeKanji.reduce((s, l) => s + l.masteredKanji, 0),
      grammarLessons: activeGrammar.length,
      archivedGrammarLessons: grammarRes.lessons.length - activeGrammar.length,
      grammarTotalPoints: activeGrammar.reduce((s, l) => s + l.totalPoints, 0),
      grammarMasteredPoints: activeGrammar.reduce((s, l) => s + l.masteredPoints, 0),
    },
    srsOverview: {
      readyNow,
      learning,
      familiar,
      mastered,
    },
    currentPuzzle: decoratePuzzle(state.currentPuzzle),
    completedPuzzles: state.completedPuzzles.map(decoratePuzzle),
    heatmap,
  };
}

export async function updateArchiveState(
  scope: ArchiveScope,
  ids: Array<string | number>,
  archived: boolean,
): Promise<ArchiveConfig> {
  const state = await ensureStudyState();

  if (scope === 'vocab') {
    const set = new Set(state.archive.archivedVocabDeckIds);
    for (const id of ids) {
      const s = String(id);
      if (archived) set.add(s);
      else set.delete(s);
    }
    state.archive.archivedVocabDeckIds = Array.from(set);
  } else if (scope === 'kanji') {
    const set = new Set(state.archive.archivedKanjiLessonIds);
    for (const id of ids) {
      const s = String(id);
      if (archived) set.add(s);
      else set.delete(s);
    }
    state.archive.archivedKanjiLessonIds = Array.from(set);
  } else if (scope === 'grammar') {
    const set = new Set(state.archive.archivedGrammarLessons);
    for (const id of ids) {
      const num = Number(id);
      if (!Number.isFinite(num)) continue;
      if (archived) set.add(num);
      else set.delete(num);
    }
    state.archive.archivedGrammarLessons = Array.from(set).sort((a, b) => a - b);
  }

  writeState(state);
  return state.archive;
}

export async function updateStudySettings(patch: {
  dailyGoal?: number;
  vacationMode?: boolean;
}): Promise<StudyDashboardResponse> {
  const state = await ensureStudyState();
  const now = new Date();

  if (patch.dailyGoal !== undefined) {
    state.dailyGoal = Math.max(1, Math.min(50, Math.round(patch.dailyGoal)));
    // Check if today's existing reviews now meet a lowered dailyGoal
    const today = getLocalDateKey(now);
    const todayLog = state.dailyLog[today];
    if (todayLog && !todayLog.goalMet && todayLog.reviews >= state.dailyGoal) {
      todayLog.goalMet = true;
    }
  }

  if (patch.vacationMode !== undefined && patch.vacationMode !== state.vacationMode) {
    if (patch.vacationMode) {
      state.vacationMode = true;
      state.vacationStartedAt = now.toISOString();
    } else {
      // Shift all SRS due dates forward by exact pause duration so returning has 0 backlog shock
      if (state.vacationStartedAt) {
        const pausedMs = Math.max(0, now.getTime() - new Date(state.vacationStartedAt).getTime());
        if (pausedMs > 0) {
          for (const key of Object.keys(state.srs)) {
            const item = state.srs[key];
            const shifted = new Date(new Date(item.dueAt).getTime() + pausedMs).toISOString();
            item.dueAt = shifted;
          }
        }
      }
      state.vacationMode = false;
      state.vacationStartedAt = null;
    }
  }

  writeState(state);
  return getStudyDashboard();
}

export async function buildQuickSession(options: {
  scope?: 'all' | 'vocab' | 'kanji' | 'grammar';
  limit?: number;
}): Promise<{
  scope: 'all' | 'vocab' | 'kanji' | 'grammar';
  limit: number;
  totalActivePool: number;
  items: QuickSessionItem[];
}> {
  const state = await ensureStudyState();
  const scope = options.scope ?? 'all';
  const limit = Math.max(3, Math.min(25, options.limit ?? 10));
  const nowMs = Date.now();

  const archivedVocabSet = new Set(state.archive.archivedVocabDeckIds);
  const archivedKanjiSet = new Set(state.archive.archivedKanjiLessonIds);
  const archivedGrammarSet = new Set(state.archive.archivedGrammarLessons);

  interface ScoredCandidate {
    item: QuickSessionItem;
    bucket: 0 | 1 | 2 | 3; // 0=due, 1=learning, 2=new, 3=refresh
    sortScore: number;
  }

  const scoreCandidate = (
    key: string,
    fallbackMastered: boolean,
    fallbackLearning: boolean,
  ): { bucket: 0 | 1 | 2 | 3; reason: 'due' | 'learning' | 'new' | 'refresh'; stage: SrsStage; sortScore: number } => {
    const s = state.srs[key];
    if (s) {
      const dueMs = new Date(s.dueAt).getTime();
      if (dueMs <= nowMs) {
        // Prioritize recently forgotten / most overdue slightly, plus small tie-break jitter
        const overdueHrs = (nowMs - dueMs) / 3_600_000;
        const lapseBoost = s.lastResult === 'forgot' ? 1000 : 0;
        return {
          bucket: 0,
          reason: 'due',
          stage: s.stage,
          sortScore: -(lapseBoost + Math.min(500, overdueHrs)) + Math.random() * 6,
        };
      }
      if (s.stage === 'learning') {
        return {
          bucket: 1,
          reason: 'learning',
          stage: 'learning',
          sortScore: dueMs + Math.random() * 60_000,
        };
      }
      return {
        bucket: 3,
        reason: 'refresh',
        stage: s.stage,
        sortScore: new Date(s.lastReviewedAt).getTime(),
      };
    }

    if (fallbackLearning) {
      return { bucket: 1, reason: 'learning', stage: 'learning', sortScore: Math.random() * 10 };
    }
    if (fallbackMastered) {
      return { bucket: 3, reason: 'refresh', stage: 'mastered', sortScore: Math.random() * 10 };
    }
    return { bucket: 2, reason: 'new', stage: 'new', sortScore: Math.random() * 10 };
  };

  const vocabPool: ScoredCandidate[] = [];
  const kanjiPool: ScoredCandidate[] = [];
  const grammarPool: ScoredCandidate[] = [];

  if (scope === 'all' || scope === 'vocab') {
    const decks = listDecks().filter((d) => !archivedVocabSet.has(d.id));
    for (const summary of decks) {
      const deck = getDeck(summary.id);
      if (!deck) continue;
      for (const card of deck.cards) {
        const key = `vocab:${deck.id}:${card.id}`;
        const scored = scoreCandidate(
          key,
          card.status === 'mastered',
          card.status === 'learning',
        );
        vocabPool.push({
          bucket: scored.bucket,
          sortScore: scored.sortScore,
          item: {
            key,
            kind: 'vocab',
            reason: scored.reason,
            stage: scored.stage,
            payload: {
              deckId: deck.id,
              deckTitle: deck.title,
              lessonNumber: summary.lessonNumber,
              cardId: card.id,
              vocab_jp: card.vocab_jp,
              reading: card.reading,
              vocab_meaning_vi: card.vocab_meaning_vi,
              example_vi: card.example_vi,
              example_jp: card.example_jp,
              example_reading: card.example_reading,
              note: card.note,
            },
          },
        });
      }
    }
  }

  if (scope === 'all' || scope === 'kanji') {
    const kanjiSummary = await listKanjiLessons();
    const dataset = await loadKanjiDataset();
    const statusMap = new Map<string, string>();
    for (const l of kanjiSummary.lessons) {
      for (const p of l.preview) statusMap.set(p.kanji, p.status);
    }
    const seen = new Set<string>();
    for (const lesson of dataset.lessons) {
      if (archivedKanjiSet.has(lesson.id)) continue;
      for (const item of lesson.kanjiList) {
        if (seen.has(item.kanji)) continue;
        seen.add(item.kanji);
        const key = `kanji:${item.kanji}`;
        const st = statusMap.get(item.kanji) ?? 'new';
        const scored = scoreCandidate(key, st === 'mastered', st === 'learning');
        kanjiPool.push({
          bucket: scored.bucket,
          sortScore: scored.sortScore,
          item: {
            key,
            kind: 'kanji',
            reason: scored.reason,
            stage: scored.stage,
            payload: {
              lessonId: lesson.id,
              lessonNumber: lesson.lessonNumber,
              lessonTitle: lesson.title,
              kanji: item.kanji,
              hanViet: item.hanViet,
              onyomi: item.onyomi,
              kunyomi: item.kunyomi,
              mnemonic: item.mnemonic,
              compounds: item.compounds,
              exampleJp: item.exampleJp,
              exampleReading: item.exampleReading,
            },
          },
        });
      }
    }
  }

  if (scope === 'all' || scope === 'grammar') {
    const grammarRes = listGrammarLessons();
    for (const lesson of grammarRes.lessons) {
      if (archivedGrammarSet.has(lesson.lessonNumber)) continue;
      for (const pt of lesson.points) {
        const key = `grammar:${pt.id}`;
        const scored = scoreCandidate(key, pt.mastered, false);
        grammarPool.push({
          bucket: scored.bucket,
          sortScore: scored.sortScore,
          item: {
            key,
            kind: 'grammar',
            reason: scored.reason,
            stage: scored.stage,
            payload: {
              lessonNumber: lesson.lessonNumber,
              lessonTitle: lesson.title,
              pointId: pt.id,
              pattern: pt.pattern,
              meaning: pt.meaning,
              formation: pt.formation,
              usage: pt.usage,
              tip: pt.tip,
              examples: pt.examples,
            },
          },
        });
      }
    }
  }

  const sortPool = (pool: ScoredCandidate[]) =>
    pool.sort((a, b) => (a.bucket !== b.bucket ? a.bucket - b.bucket : a.sortScore - b.sortScore));

  sortPool(vocabPool);
  sortPool(kanjiPool);
  sortPool(grammarPool);

  const totalActivePool = vocabPool.length + kanjiPool.length + grammarPool.length;
  const chosen: QuickSessionItem[] = [];

  if (scope !== 'all') {
    const singlePool = scope === 'vocab' ? vocabPool : scope === 'kanji' ? kanjiPool : grammarPool;
    chosen.push(...singlePool.slice(0, limit).map((c) => c.item));
  } else {
    // Balanced mix across active pools: ~50% vocab, ~30% kanji, ~20% grammar, then fill remainder
    const quotas = [
      { pool: vocabPool, target: Math.max(1, Math.round(limit * 0.5)), idx: 0 },
      { pool: kanjiPool, target: Math.max(1, Math.round(limit * 0.3)), idx: 0 },
      { pool: grammarPool, target: Math.max(1, limit - Math.round(limit * 0.5) - Math.round(limit * 0.3)), idx: 0 },
    ];

    for (const q of quotas) {
      while (q.idx < q.pool.length && q.idx < q.target && chosen.length < limit) {
        chosen.push(q.pool[q.idx].item);
        q.idx += 1;
      }
    }

    // Fill remaining slots from leftover items ordered by urgency
    if (chosen.length < limit) {
      const leftovers: ScoredCandidate[] = [];
      for (const q of quotas) {
        leftovers.push(...q.pool.slice(q.idx));
      }
      sortPool(leftovers);
      for (const c of leftovers) {
        if (chosen.length >= limit) break;
        chosen.push(c.item);
      }
    }

    // Gently interleave kinds so user gets variety instead of 5 vocab then 3 kanji then 2 grammar
    const byKind: Record<string, QuickSessionItem[]> = { vocab: [], kanji: [], grammar: [] };
    for (const it of chosen) byKind[it.kind].push(it);
    const interleaved: QuickSessionItem[] = [];
    while (interleaved.length < chosen.length) {
      for (const k of ['vocab', 'kanji', 'grammar'] as const) {
        const next = byKind[k].shift();
        if (next) interleaved.push(next);
      }
    }
    return { scope, limit, totalActivePool, items: interleaved };
  }

  return { scope, limit, totalActivePool, items: chosen };
}

function convertBufferToJpeg(inputBuffer: Buffer, extHint = '.heic'): Buffer {
  const safeExt = extHint.startsWith('.') ? extHint.replace(/[^.a-z0-9]/gi, '') : '.heic';
  const tmpId = `kotoba-img-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  const tmpIn = path.join(os.tmpdir(), `${tmpId}${safeExt || '.heic'}`);
  const tmpOut = path.join(os.tmpdir(), `${tmpId}.jpg`);

  const pyScript = [
    'import sys',
    'import pillow_heif',
    'from PIL import Image, ImageOps',
    'pillow_heif.register_heif_opener()',
    'img = Image.open(sys.argv[1])',
    'img = ImageOps.exif_transpose(img)',
    'img = img.convert("RGB")',
    'img.thumbnail((1440, 1440), Image.Resampling.LANCZOS)',
    'img.save(sys.argv[2], "JPEG", quality=88, optimize=True)',
  ].join('; ');

  try {
    fs.writeFileSync(tmpIn, inputBuffer);

    // 1. Primary: Python pillow-heif (official libheif — handles 100% of iPhone HEIC tiled/HDR/EXIF)
    let pyError = '';
    try {
      execFileSync('python', ['-c', pyScript, tmpIn, tmpOut], {
        timeout: 30_000,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      if (fs.existsSync(tmpOut) && fs.statSync(tmpOut).size > 0) {
        return fs.readFileSync(tmpOut);
      }
    } catch (err) {
      const stderr =
        err && typeof err === 'object' && 'stderr' in err && err.stderr
          ? String(err.stderr).trim()
          : '';
      pyError = stderr || (err instanceof Error ? err.message : '');
    }

    // 2. Fallback: FFmpeg (for non-HEIF exotic image formats)
    try {
      execFileSync(
        'ffmpeg',
        [
          '-hide_banner',
          '-loglevel',
          'error',
          '-y',
          '-i',
          tmpIn,
          '-frames:v',
          '1',
          '-update',
          '1',
          '-vf',
          "scale='min(1440,iw)':'min(1440,ih)':force_original_aspect_ratio=decrease,format=yuvj420p",
          '-q:v',
          '3',
          tmpOut,
        ],
        { timeout: 30_000, stdio: ['ignore', 'pipe', 'pipe'] },
      );
      if (fs.existsSync(tmpOut) && fs.statSync(tmpOut).size > 0) {
        return fs.readFileSync(tmpOut);
      }
    } catch (err) {
      const stderr =
        err && typeof err === 'object' && 'stderr' in err && err.stderr
          ? String(err.stderr).trim()
          : '';
      const detail = pyError || stderr || (err instanceof Error ? err.message : '');
      throw new Error(
        `Không chuyển đổi được ảnh HEIC/HEIF. Vui lòng kiểm tra file ảnh hợp lệ.${detail ? ` (${detail.slice(0, 140)})` : ''}`,
      );
    }

    throw new Error('Không thể chuyển đổi ảnh sang định dạng JPG.');
  } finally {
    try {
      if (fs.existsSync(tmpIn)) fs.unlinkSync(tmpIn);
    } catch {
      // ignore cleanup error
    }
    try {
      if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut);
    } catch {
      // ignore cleanup error
    }
  }
}

export function convertUploadedImageToJpegDataUrl(dataUrl: string, filename = 'photo.heic'): string {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/i);
  if (!match) {
    throw new Error('Dữ liệu ảnh gửi lên không hợp lệ.');
  }
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 20 * 1024 * 1024) {
    throw new Error('Ảnh quá lớn (tối đa 20MB).');
  }
  const ext = path.extname(filename).toLowerCase() || '.heic';
  const jpgBuffer = convertBufferToJpeg(buffer, ext);
  return `data:image/jpeg;base64,${jpgBuffer.toString('base64')}`;
}

function saveBase64ImageToDisk(dataUrl: string): string {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/i);
  if (!match) {
    throw new Error('Định dạng ảnh không hợp lệ. Vui lòng chọn ảnh PNG, JPG, WebP hoặc HEIC.');
  }
  const mime = match[1].toLowerCase();
  const rawBuffer = Buffer.from(match[2], 'base64');
  if (rawBuffer.length > 20 * 1024 * 1024) {
    throw new Error('Ảnh quá lớn (tối đa 20MB).');
  }

  fs.mkdirSync(PUZZLES_DIR, { recursive: true });

  if (mime === 'image/png' || mime === 'image/jpeg' || mime === 'image/jpg' || mime === 'image/webp') {
    const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
    const filename = `puzzle-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
    fs.writeFileSync(path.join(PUZZLES_DIR, filename), rawBuffer);
    return filename;
  }

  // HEIC / HEIF / unknown iOS image mime -> convert cleanly to JPEG via libheif/FFmpeg
  const extHint = mime.includes('heif') ? '.heif' : '.heic';
  const jpgBuffer = convertBufferToJpeg(rawBuffer, extHint);
  const filename = `puzzle-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.jpg`;
  fs.writeFileSync(path.join(PUZZLES_DIR, filename), jpgBuffer);
  return filename;
}

export async function configurePuzzle(input: {
  mode: 'update-image' | 'new-puzzle';
  title?: string;
  imageType?: 'preset' | 'custom';
  presetId?: string | null;
  imageDataUrl?: string;
  cols?: number;
  rows?: number;
  aspectRatio?: PuzzleAspectRatio;
  focusX?: number;
  focusY?: number;
  zoom?: number;
}): Promise<StudyDashboardResponse> {
  const state = await ensureStudyState();
  const current = state.currentPuzzle;

  let nextImageType: 'preset' | 'custom' = input.imageType ?? current.imageType;
  let nextPresetId: string | null = input.presetId !== undefined ? input.presetId : current.presetId;
  let nextFilename: string | null = current.imageFilename;

  if (input.imageDataUrl) {
    nextFilename = saveBase64ImageToDisk(input.imageDataUrl);
    nextImageType = 'custom';
    nextPresetId = null;
  } else if (nextImageType === 'preset') {
    nextPresetId = nextPresetId || 'fuji-dawn';
    nextFilename = null;
  }

  const nextCols = Math.max(2, Math.min(8, Math.round(input.cols ?? current.cols)));
  const nextRows = Math.max(2, Math.min(8, Math.round(input.rows ?? current.rows)));
  const nextTitle = (input.title ?? '').trim() || current.title || 'Bức tranh của tôi';
  const nextAspectRatio: PuzzleAspectRatio = input.aspectRatio ?? current.aspectRatio ?? '4:3';
  const nextFocusX = Math.max(0, Math.min(100, Math.round((input.focusX ?? current.focusX ?? 50) * 10) / 10));
  const nextFocusY = Math.max(0, Math.min(100, Math.round((input.focusY ?? current.focusY ?? 25) * 10) / 10));
  const nextZoom = Math.max(1, Math.min(2.5, Math.round((input.zoom ?? current.zoom ?? 1) * 100) / 100));

  if (input.mode === 'new-puzzle') {
    // Archive completed puzzle into gallery before starting a fresh one
    if (current.unlockedPieces.length >= current.cols * current.rows) {
      const alreadySaved = state.completedPuzzles.some((p) => p.id === current.id);
      if (!alreadySaved) {
        state.completedPuzzles.unshift({
          ...current,
          completedAt: current.completedAt ?? new Date().toISOString(),
        });
      }
    }

    state.currentPuzzle = {
      id: crypto.randomUUID(),
      title: nextTitle,
      imageType: nextImageType,
      presetId: nextPresetId,
      imageFilename: nextFilename,
      cols: nextCols,
      rows: nextRows,
      aspectRatio: nextAspectRatio,
      focusX: nextFocusX,
      focusY: nextFocusY,
      zoom: nextZoom,
      pieceOrder: createShuffledOrder(nextCols * nextRows),
      unlockedPieces: [],
      createdAt: new Date().toISOString(),
      completedAt: null,
    };
  } else {
    // Update current puzzle image / title / framing / grid cleanly without wiping progress
    current.title = nextTitle;
    current.imageType = nextImageType;
    current.presetId = nextPresetId;
    current.imageFilename = nextFilename;
    current.aspectRatio = nextAspectRatio;
    current.focusX = nextFocusX;
    current.focusY = nextFocusY;
    current.zoom = nextZoom;

    if (nextCols !== current.cols || nextRows !== current.rows) {
      const nextTotal = nextCols * nextRows;
      const newOrder = createShuffledOrder(nextTotal);
      const preserved = current.unlockedPieces.slice(0, nextTotal).map((p, idx) => ({
        ...p,
        tileIndex: newOrder[idx],
      }));
      current.cols = nextCols;
      current.rows = nextRows;
      current.pieceOrder = newOrder;
      current.unlockedPieces = preserved;
      current.completedAt = preserved.length >= nextTotal ? new Date().toISOString() : null;
    }
  }

  writeState(state);
  return getStudyDashboard();
}

export function resolvePuzzleImagePath(filename: string): string | null {
  const safe = path.basename(filename);
  if (!safe || safe !== filename || safe.includes('..')) return null;
  const full = path.join(PUZZLES_DIR, safe);
  if (!fs.existsSync(full)) return null;
  return full;
}
