export type CardStatus = 'new' | 'learning' | 'mastered';

export interface QuizCard {
  id: string;
  vocab_jp: string;
  reading: string;
  vocab_meaning_vi: string;
  example_vi: string;
  example_jp: string;
  example_reading: string;
  note: string;
  status: CardStatus;
  correctCount: number;
  wrongCount: number;
  lastReviewedAt: string | null;
}

export interface Deck {
  id: string;
  title: string;
  notebookId: string | null;
  notebookTitle: string | null;
  sourceId: string | null;
  sourceTitle: string | null;
  youtubeUrl: string | null;
  createdAt: string;
  updatedAt: string;
  cards: QuizCard[];
}

export interface DeckSummary {
  id: string;
  title: string;
  lessonNumber: number | null;
  previewVocab: string[];
  notebookId: string | null;
  notebookTitle: string | null;
  sourceId: string | null;
  sourceTitle: string | null;
  youtubeUrl: string | null;
  createdAt: string;
  updatedAt: string;
  totalCards: number;
  masteredCards: number;
  learningCards: number;
  newCards: number;
}

export interface NotebookSummary {
  id: string;
  title: string;
  emoji: string;
  sourceCount: number;
}

export interface NotebookSource {
  id: string;
  title: string;
  youtubeUrl: string | null;
}

export interface NotebookDetail {
  id: string;
  title: string;
  sources: NotebookSource[];
}

export interface AuthStatus {
  connected: boolean;
  hasAuthFile: boolean;
  updatedAt: string | null;
  cookieCount: number;
  message: string;
}

export interface ExtractionDraft {
  notebookId: string;
  notebookTitle: string;
  sourceId: string;
  sourceTitle: string;
  youtubeUrl: string | null;
  passes: number;
  cards: QuizCard[];
}

export interface KanjiCompound {
  word: string;
  reading: string;
}

export interface KanjiItem {
  kanji: string;
  order: number;
  hanViet: string;
  onyomi: string[];
  kunyomi: string[];
  mnemonic: string;
  compounds: KanjiCompound[];
  exampleJp: string;
  exampleReading: string;
  lessonId: string;
  lessonNumber: number;
  lessonTitle: string;
  status: CardStatus;
  correctCount: number;
  wrongCount: number;
  lastReviewedAt: string | null;
}

export interface KanjiLessonSummary {
  id: string;
  lessonNumber: number;
  title: string;
  topicJp: string;
  topicReading: string;
  totalKanji: number;
  masteredKanji: number;
  learningKanji: number;
  newKanji: number;
  preview: Array<{ kanji: string; hanViet: string; status: CardStatus }>;
}

export interface KanjiLessonsResponse {
  source: string;
  totalKanji: number;
  masteredKanji: number;
  lessons: KanjiLessonSummary[];
}

export interface KanjiStudyBatch {
  lessons: Array<{ id: string; lessonNumber: number; title: string; topicJp: string }>;
  items: KanjiItem[];
  distractorPool: Array<{ kanji: string; hanViet: string; onyomi: string[]; kunyomi: string[] }>;
}

export interface GrammarExample {
  jp: string;
  reading: string;
  vi: string;
}

export interface GrammarPoint {
  id: string;
  order: number;
  pattern: string;
  meaning: string;
  formation: string;
  usage: string;
  tip: string;
  examples: GrammarExample[];
  mastered: boolean;
}

export interface GrammarLesson {
  id: string;
  lessonNumber: number;
  title: string;
  theme: string;
  youtubeId: string;
  youtubeUrl: string;
  points: GrammarPoint[];
  totalPoints: number;
  masteredPoints: number;
}

export interface GrammarLessonsResponse {
  source: string;
  playlistUrl: string;
  totalPoints: number;
  masteredPoints: number;
  completedLessons: number;
  lessons: GrammarLesson[];
}

export type ArchiveScope = 'vocab' | 'kanji' | 'grammar';
export type SrsStage = 'new' | 'learning' | 'familiar' | 'mastered';

export interface ArchiveConfig {
  initialized: boolean;
  archivedVocabDeckIds: string[];
  archivedKanjiLessonIds: string[];
  archivedGrammarLessons: number[];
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
  imageUrl: string | null;
  cols: number;
  rows: number;
  aspectRatio: PuzzleAspectRatio;
  focusX: number;
  focusY: number;
  zoom: number;
  pieceOrder: number[];
  unlockedPieces: UnlockedPiece[];
  createdAt: string;
  completedAt: string | null;
}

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
  currentPuzzle: PuzzleBoard;
  completedPuzzles: PuzzleBoard[];
  heatmap: Array<{
    date: string;
    reviews: number;
    goalMet: boolean;
    freezeUsed: boolean;
  }>;
}

export interface ReviewOutcome {
  todayReviews: number;
  dailyGoal: number;
  todayGoalMet: boolean;
  currentStreak: number;
  newlyUnlockedPiece: UnlockedPiece | null;
  puzzleCompletedNow: boolean;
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

export interface QuickSessionResponse {
  scope: 'all' | 'vocab' | 'kanji' | 'grammar';
  limit: number;
  totalActivePool: number;
  items: QuickSessionItem[];
}
