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
