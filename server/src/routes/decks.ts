import { Router } from 'express';
import { z } from 'zod';
import {
  createDeck,
  deleteDeck,
  exportDeckToCsv,
  getDeck,
  listDecks,
  recordCardReview,
  resetDeckProgress,
  updateDeck,
} from '../storage/decks.js';
import { QuizCardSchema } from '../types.js';

export const decksRouter = Router();

decksRouter.get('/', (_req, res) => {
  res.json({ decks: listDecks() });
});

decksRouter.get('/:id', (req, res) => {
  const deck = getDeck(req.params.id);
  if (!deck) {
    res.status(404).json({ error: 'Không tìm thấy bộ bài học.' });
    return;
  }
  res.json(deck);
});

const CreateDeckSchema = z.object({
  title: z.string().min(1),
  notebookId: z.string().nullable().optional(),
  notebookTitle: z.string().nullable().optional(),
  sourceId: z.string().nullable().optional(),
  sourceTitle: z.string().nullable().optional(),
  youtubeUrl: z.string().nullable().optional(),
  cards: z
    .array(
      z.object({
        id: z.string().optional(),
        vocab_jp: z.string().min(1),
        reading: z.string().optional().default(''),
        vocab_meaning_vi: z.string().optional().default(''),
        example_vi: z.string().min(1),
        example_jp: z.string().min(1),
        example_reading: z.string().optional().default(''),
        note: z.string().optional().default(''),
      }),
    )
    .min(1),
});

decksRouter.post('/', (req, res, next) => {
  try {
    const parsed = CreateDeckSchema.parse(req.body);
    const deck = createDeck(parsed);
    res.status(201).json(deck);
  } catch (err) {
    next(err);
  }
});

const UpdateDeckSchema = z.object({
  title: z.string().min(1).optional(),
  cards: z.array(QuizCardSchema).optional(),
});

decksRouter.put('/:id', (req, res, next) => {
  try {
    const parsed = UpdateDeckSchema.parse(req.body);
    const updated = updateDeck(req.params.id, parsed);
    if (!updated) {
      res.status(404).json({ error: 'Không tìm thấy bộ bài học.' });
      return;
    }
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

const ReviewSchema = z.object({
  cardId: z.string().min(1),
  result: z.enum(['known', 'forgot']),
});

decksRouter.post('/:id/review', (req, res, next) => {
  try {
    const parsed = ReviewSchema.parse(req.body);
    const updated = recordCardReview(req.params.id, parsed.cardId, parsed.result);
    if (!updated) {
      res.status(404).json({ error: 'Không tìm thấy bộ bài học.' });
      return;
    }
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

decksRouter.post('/:id/reset', (req, res) => {
  const updated = resetDeckProgress(req.params.id);
  if (!updated) {
    res.status(404).json({ error: 'Không tìm thấy bộ bài học.' });
    return;
  }
  res.json(updated);
});

decksRouter.delete('/:id', (req, res) => {
  const ok = deleteDeck(req.params.id);
  if (!ok) {
    res.status(404).json({ error: 'Không tìm thấy bộ bài học.' });
    return;
  }
  res.json({ deleted: true });
});

decksRouter.get('/:id/export.csv', (req, res) => {
  const deck = getDeck(req.params.id);
  if (!deck) {
    res.status(404).json({ error: 'Không tìm thấy bộ bài học.' });
    return;
  }
  const csv = exportDeckToCsv(deck);
  const safeName = deck.title
    .replace(/[^\p{L}\p{N}_-]+/gu, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60) || 'nihongo-quiz';
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(safeName)}.csv"`);
  res.send(csv);
});
