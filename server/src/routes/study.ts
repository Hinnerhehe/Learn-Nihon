import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import {
  buildQuickSession,
  configurePuzzle,
  convertUploadedImageToJpegDataUrl,
  getStudyDashboard,
  gradeQuickSessionItem,
  resolvePuzzleImagePath,
  updateArchiveState,
  updateStudySettings,
} from '../storage/studySystem.js';

export const studyRouter = Router();

studyRouter.get('/dashboard', async (_req, res, next) => {
  try {
    const data = await getStudyDashboard();
    res.json(data);
  } catch (err) {
    next(err);
  }
});

const ArchiveUpdateSchema = z.object({
  scope: z.enum(['vocab', 'kanji', 'grammar']),
  ids: z.array(z.union([z.string(), z.number()])).min(1),
  archived: z.boolean(),
});

studyRouter.post('/archive', async (req, res, next) => {
  try {
    const parsed = ArchiveUpdateSchema.parse(req.body);
    await updateArchiveState(parsed.scope, parsed.ids, parsed.archived);
    const dashboard = await getStudyDashboard();
    res.json(dashboard);
  } catch (err) {
    next(err);
  }
});

const SettingsSchema = z.object({
  dailyGoal: z.number().int().min(1).max(50).optional(),
  vacationMode: z.boolean().optional(),
});

studyRouter.post('/settings', async (req, res, next) => {
  try {
    const parsed = SettingsSchema.parse(req.body);
    const dashboard = await updateStudySettings(parsed);
    res.json(dashboard);
  } catch (err) {
    next(err);
  }
});

const QuickSessionSchema = z.object({
  scope: z.enum(['all', 'vocab', 'kanji', 'grammar']).optional(),
  limit: z.number().int().min(3).max(25).optional(),
});

studyRouter.post('/quick-session', async (req, res, next) => {
  try {
    const parsed = QuickSessionSchema.parse(req.body ?? {});
    const session = await buildQuickSession(parsed);
    res.json(session);
  } catch (err) {
    next(err);
  }
});

const QuickGradeSchema = z.object({
  itemKey: z.string().min(1),
  result: z.enum(['known', 'forgot']),
});

studyRouter.post('/quick-session/grade', async (req, res, next) => {
  try {
    const parsed = QuickGradeSchema.parse(req.body);
    const outcome = await gradeQuickSessionItem(parsed.itemKey, parsed.result);
    res.json(outcome);
  } catch (err) {
    next(err);
  }
});

const PuzzleConfigSchema = z.object({
  mode: z.enum(['update-image', 'new-puzzle']),
  title: z.string().max(80).optional(),
  imageType: z.enum(['preset', 'custom']).optional(),
  presetId: z.string().nullable().optional(),
  imageDataUrl: z.string().optional(),
  cols: z.number().int().min(2).max(8).optional(),
  rows: z.number().int().min(2).max(8).optional(),
  aspectRatio: z.enum(['4:3', '1:1', '3:4', '16:9']).optional(),
  focusX: z.number().min(0).max(100).optional(),
  focusY: z.number().min(0).max(100).optional(),
  zoom: z.number().min(1).max(2.5).optional(),
});

const ConvertImageSchema = z.object({
  filename: z.string().max(200).optional(),
  imageDataUrl: z.string().min(20),
});

studyRouter.post('/puzzle/convert-image', (req, res, next) => {
  try {
    const parsed = ConvertImageSchema.parse(req.body);
    const dataUrl = convertUploadedImageToJpegDataUrl(parsed.imageDataUrl, parsed.filename);
    res.json({ dataUrl });
  } catch (err) {
    next(err);
  }
});

studyRouter.post('/puzzle', async (req, res, next) => {
  try {
    const parsed = PuzzleConfigSchema.parse(req.body);
    const dashboard = await configurePuzzle(parsed);
    res.json(dashboard);
  } catch (err) {
    next(err);
  }
});

studyRouter.get('/puzzle-image/:filename', (req, res) => {
  const filePath = resolvePuzzleImagePath(req.params.filename);
  if (!filePath) {
    res.status(404).json({ error: 'Không tìm thấy ảnh tranh ghép.' });
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  const mime =
    ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  const buf = fs.readFileSync(filePath);
  res.setHeader('Content-Type', mime);
  res.setHeader('Content-Length', String(buf.length));
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.send(buf);
});
