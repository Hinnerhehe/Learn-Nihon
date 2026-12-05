import { Router } from 'express';
import { z } from 'zod';
import { getAuthMeta, syncAuthViaBrowser } from '../notebooklm/auth.js';
import {
  addYoutubeSource,
  clearTokenCache,
  createNotebook,
  getNotebook,
  getSessionTokens,
  getSourceFulltext,
  listNotebooks,
  waitForSourceReady,
} from '../notebooklm/client.js';
import { extractQuizFromSource } from '../notebooklm/extractor.js';

export const notebooklmRouter = Router();

/** GET /api/notebooklm/status - check local auth & live session validity */
notebooklmRouter.get('/status', async (_req, res) => {
  const meta = getAuthMeta();
  if (!meta.hasAuthFile) {
    res.json({ connected: false, ...meta, message: 'Chưa tìm thấy tệp phiên đăng nhập.' });
    return;
  }
  try {
    await getSessionTokens();
    res.json({ connected: true, ...meta, message: 'Đã kết nối NotebookLM.' });
  } catch (err) {
    res.json({
      connected: false,
      ...meta,
      message: err instanceof Error ? err.message : 'Phiên đăng nhập hết hạn.',
    });
  }
});

/** POST /api/notebooklm/sync-auth - launch Brave profile to refresh auth.json */
notebooklmRouter.post('/sync-auth', async (_req, res, next) => {
  try {
    const result = await syncAuthViaBrowser(180);
    clearTokenCache();
    await getSessionTokens(true);
    res.json({ connected: true, ...result });
  } catch (err) {
    next(err);
  }
});

/** GET /api/notebooklm/notebooks - list user notebooks */
notebooklmRouter.get('/notebooks', async (_req, res, next) => {
  try {
    const notebooks = await listNotebooks();
    res.json({ notebooks });
  } catch (err) {
    next(err);
  }
});

/** GET /api/notebooklm/notebooks/:id - get notebook title & sources */
notebooklmRouter.get('/notebooks/:id', async (req, res, next) => {
  try {
    const notebook = await getNotebook(req.params.id);
    res.json(notebook);
  } catch (err) {
    next(err);
  }
});

const ExtractSchema = z.object({
  notebookId: z.string().min(1),
  sourceId: z.string().min(1),
  twoPass: z.boolean().optional().default(false),
});

/** POST /api/notebooklm/extract - extract vocab & example quiz cards from an existing source */
notebooklmRouter.post('/extract', async (req, res, next) => {
  try {
    const parsed = ExtractSchema.parse(req.body);
    const [nb, sourceMeta, extraction] = await Promise.all([
      getNotebook(parsed.notebookId),
      getSourceFulltext(parsed.notebookId, parsed.sourceId).catch(() => null),
      extractQuizFromSource(parsed.notebookId, parsed.sourceId, { twoPass: parsed.twoPass }),
    ]);

    const source = nb.sources.find((s) => s.id === parsed.sourceId);
    res.json({
      notebookId: nb.id,
      notebookTitle: nb.title,
      sourceId: parsed.sourceId,
      sourceTitle: sourceMeta?.title || source?.title || 'Bài học tiếng Nhật',
      youtubeUrl: sourceMeta?.youtubeUrl || source?.youtubeUrl || null,
      passes: extraction.passes,
      cards: extraction.cards,
    });
  } catch (err) {
    next(err);
  }
});

const ImportYoutubeSchema = z.object({
  youtubeUrl: z.string().url(),
  notebookId: z.string().optional(),
  newNotebookTitle: z.string().optional(),
  twoPass: z.boolean().optional().default(false),
});

/**
 * POST /api/notebooklm/import-youtube
 * Adds a YouTube URL to an existing or new NotebookLM notebook, waits for indexing, then extracts quiz cards.
 */
notebooklmRouter.post('/import-youtube', async (req, res, next) => {
  try {
    const parsed = ImportYoutubeSchema.parse(req.body);

    let notebookId = parsed.notebookId?.trim();
    let notebookTitle = '';

    if (!notebookId) {
      const created = await createNotebook(parsed.newNotebookTitle?.trim() || 'Học Tiếng Nhật');
      notebookId = created.id;
      notebookTitle = created.title;
    } else {
      const existing = await getNotebook(notebookId);
      notebookTitle = existing.title;
    }

    const added = await addYoutubeSource(notebookId, parsed.youtubeUrl);
    const ready = await waitForSourceReady(notebookId, added.sourceId, 50_000);

    if (ready.charLength < 20) {
      res.status(422).json({
        error:
          'NotebookLM đã nạp link nhưng chưa lấy được transcript/phụ đề từ video YouTube này (video có thể không có phụ đề hoặc cần thêm thời gian xử lý).',
        notebookId,
        sourceId: added.sourceId,
      });
      return;
    }

    const extraction = await extractQuizFromSource(notebookId, added.sourceId, {
      twoPass: parsed.twoPass,
    });

    res.json({
      notebookId,
      notebookTitle,
      sourceId: added.sourceId,
      sourceTitle: ready.title || added.title,
      youtubeUrl: ready.youtubeUrl || parsed.youtubeUrl,
      passes: extraction.passes,
      cards: extraction.cards,
    });
  } catch (err) {
    next(err);
  }
});
