import { Router } from 'express';
import { z } from 'zod';
import { recordStudyActivity } from '../storage/activitySync.js';
import {
  listGrammarLessons,
  setGrammarLessonMastered,
  setGrammarPointMastered,
} from '../storage/grammar.js';
import { recordStudyReviewEvent } from '../storage/studySystem.js';

export const grammarRouter = Router();

grammarRouter.get('/lessons', (_req, res) => {
  res.json(listGrammarLessons());
});

const TogglePointSchema = z.object({
  pointId: z.string().min(1),
  mastered: z.boolean(),
});

grammarRouter.post('/toggle', async (req, res, next) => {
  try {
    const parsed = TogglePointSchema.parse(req.body);
    const updated = setGrammarPointMastered(parsed.pointId, parsed.mastered);
    const studyOutcome = await recordStudyReviewEvent(
      `grammar:${parsed.pointId}`,
      parsed.mastered ? 'known' : 'forgot',
    );
    res.json({ ...updated, studyOutcome });
  } catch (err) {
    next(err);
  }
});

const ToggleLessonSchema = z.object({
  mastered: z.boolean(),
});

grammarRouter.post('/lessons/:lessonNumber/toggle-all', (req, res, next) => {
  try {
    const num = Number(req.params.lessonNumber);
    if (!Number.isInteger(num)) {
      res.status(400).json({ error: 'Số bài không hợp lệ.' });
      return;
    }
    const parsed = ToggleLessonSchema.parse(req.body);
    setGrammarLessonMastered(num, parsed.mastered);
    if (parsed.mastered) {
      recordStudyActivity('grammar', 'known');
    }
    res.json(listGrammarLessons());
  } catch (err) {
    next(err);
  }
});
