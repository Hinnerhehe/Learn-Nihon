import { z } from 'zod';

export const CardStatusSchema = z.enum(['new', 'learning', 'mastered']);
export type CardStatus = z.infer<typeof CardStatusSchema>;

export const RawExtractedCardSchema = z.object({
  vocab_jp: z.string().min(1),
  reading: z.string().optional().default(''),
  vocab_meaning_vi: z.string().optional().default(''),
  example_vi: z.string().min(1),
  example_jp: z.string().min(1),
  example_reading: z.string().optional().default(''),
  note: z.string().optional().default(''),
});

export type RawExtractedCard = z.infer<typeof RawExtractedCardSchema>;

export const QuizCardSchema = RawExtractedCardSchema.extend({
  id: z.string().min(1),
  status: CardStatusSchema.default('new'),
  correctCount: z.number().int().nonnegative().default(0),
  wrongCount: z.number().int().nonnegative().default(0),
  lastReviewedAt: z.string().nullable().default(null),
});

export type QuizCard = z.infer<typeof QuizCardSchema>;

export const DeckSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  notebookId: z.string().nullable().default(null),
  notebookTitle: z.string().nullable().default(null),
  sourceId: z.string().nullable().default(null),
  sourceTitle: z.string().nullable().default(null),
  youtubeUrl: z.string().nullable().default(null),
  createdAt: z.string(),
  updatedAt: z.string(),
  cards: z.array(QuizCardSchema),
});

export type Deck = z.infer<typeof DeckSchema>;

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
