import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ZodError } from 'zod';
import { decksRouter } from './routes/decks.js';
import { grammarRouter } from './routes/grammar.js';
import { kanjiRouter } from './routes/kanji.js';
import { notebooklmRouter } from './routes/notebooklm.js';
import { studyRouter } from './routes/study.js';
import { ttsRouter } from './routes/tts.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json({ limit: '25mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'kotoba-studio-api' });
});

app.use('/api/notebooklm', notebooklmRouter);
app.use('/api/decks', decksRouter);
app.use('/api/kanji', kanjiRouter);
app.use('/api/grammar', grammarRouter);
app.use('/api/study', studyRouter);
app.use('/api/tts', ttsRouter);

// Serve built web app in production mode if present
const webDistDir = path.resolve(__dirname, '../../web/dist');
if (fs.existsSync(webDistDir)) {
  app.use(express.static(webDistDir, { dotfiles: 'allow' }));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(webDistDir, 'index.html'), { dotfiles: 'allow' });
  });
}

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Dữ liệu gửi lên chưa hợp lệ.',
      details: err.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    });
    return;
  }

  const message = err instanceof Error ? err.message : 'Lỗi không xác định trên máy chủ.';
  const isAuthErr = message.startsWith('AUTH_');
  console.error('[API Error]', message);
  res.status(isAuthErr ? 401 : 500).json({
    error: message.replace(/^AUTH_[A-Z]+:\s*/, ''),
    code: isAuthErr ? 'AUTH_REQUIRED' : 'INTERNAL_ERROR',
  });
});

const server = app.listen(PORT, () => {
  console.log(`[Kotoba Studio API] Running on http://localhost:${PORT}`);
});
// Allow long NotebookLM extractions (40+ words can take ~2-3 minutes)
server.requestTimeout = 360_000;
server.headersTimeout = 365_000;
