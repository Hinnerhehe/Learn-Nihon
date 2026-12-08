import { Router } from 'express';
import { z } from 'zod';
import { recordStudyActivity } from '../storage/activitySync.js';
import {
  getKanjiStudyBatch,
  listKanjiLessons,
  recordKanjiReview,
  resetKanjiLessonProgress,
} from '../storage/kanji.js';

export const kanjiRouter = Router();

kanjiRouter.get('/lessons', async (_req, res, next) => {
  try {
    const data = await listKanjiLessons();
    res.json(data);
  } catch (err) {
    next(err);
  }
});

const StudyBatchSchema = z.object({
  lessonIds: z.array(z.string()).default([]),
});

kanjiRouter.post('/study-batch', async (req, res, next) => {
  try {
    const parsed = StudyBatchSchema.parse(req.body ?? {});
    const batch = await getKanjiStudyBatch(parsed.lessonIds);
    res.json(batch);
  } catch (err) {
    next(err);
  }
});

const KanjiReviewSchema = z.object({
  kanji: z.string().min(1),
  result: z.enum(['known', 'forgot']),
});

kanjiRouter.post('/review', (req, res, next) => {
  try {
    const parsed = KanjiReviewSchema.parse(req.body);
    const updated = recordKanjiReview(parsed.kanji, parsed.result);
    recordStudyActivity('kanji', parsed.result);
    res.json({ kanji: parsed.kanji, progress: updated });
  } catch (err) {
    next(err);
  }
});

const ResetSchema = z.object({
  lessonIds: z.array(z.string()).default([]),
});

kanjiRouter.post('/reset', async (req, res, next) => {
  try {
    const parsed = ResetSchema.parse(req.body ?? {});
    await resetKanjiLessonProgress(parsed.lessonIds);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
