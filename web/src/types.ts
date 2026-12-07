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
