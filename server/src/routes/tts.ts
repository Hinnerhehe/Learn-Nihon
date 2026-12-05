import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { DATA_DIR } from '../storage/decks.js';

export const ttsRouter = Router();

const TTS_CACHE_DIR = path.join(DATA_DIR, 'tts-cache');
const MAX_GOOGLE_CHUNK_LEN = 170;

const VOICE_MAP = {
  nanami: 'ja-JP-NanamiNeural',
  keita: 'ja-JP-KeitaNeural',
} as const;

type VoiceKey = keyof typeof VOICE_MAP;

function resolveVoice(raw: unknown): { key: VoiceKey; name: string } {
  if (raw === 'keita') return { key: 'keita', name: VOICE_MAP.keita };
  return { key: 'nanami', name: VOICE_MAP.nanami };
}

async function synthesizeEdgeNeural(text: string, voiceName: string): Promise<Buffer> {
  const tts = new MsEdgeTTS();
  try {
    await tts.setMetadata(voiceName, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(text);
    const chunks: Buffer[] = [];
    for await (const chunk of audioStream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array));
    }
    const buf = Buffer.concat(chunks);
    if (buf.length === 0) throw new Error('Edge Neural TTS trả về luồng âm thanh rỗng.');
    return buf;
  } finally {
    try {
      tts.close();
    } catch {
      // ignore close errors
    }
  }
}

function splitJapaneseChunks(text: string): string[] {
  const trimmed = text.trim();
  if (trimmed.length <= MAX_GOOGLE_CHUNK_LEN) return [trimmed];

  const sentences = trimmed.split(/(?<=[。！？!?、,\s])/);
  const chunks: string[] = [];
  let current = '';

  for (const part of sentences) {
    if (!part) continue;
    if ((current + part).length <= MAX_GOOGLE_CHUNK_LEN) {
      current += part;
    } else {
      if (current.trim()) chunks.push(current.trim());
      if (part.length <= MAX_GOOGLE_CHUNK_LEN) {
        current = part;
      } else {
        for (let i = 0; i < part.length; i += MAX_GOOGLE_CHUNK_LEN) {
          chunks.push(part.slice(i, i + MAX_GOOGLE_CHUNK_LEN));
        }
        current = '';
      }
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

async function synthesizeGoogleFallback(text: string): Promise<Buffer> {
  const chunks = splitJapaneseChunks(text);
  const buffers: Buffer[] = [];
  for (const chunk of chunks) {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=ja&client=tw-ob&q=${encodeURIComponent(chunk)}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Referer: 'https://translate.google.com/',
      },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`Google TTS fallback HTTP ${res.status}`);
    buffers.push(Buffer.from(await res.arrayBuffer()));
  }
  return Buffer.concat(buffers);
}

ttsRouter.get('/', async (req, res, next) => {
  try {
    const rawText = typeof req.query.text === 'string' ? req.query.text.trim() : '';
    if (!rawText) {
      res.status(400).json({ error: 'Thiếu tham số text.' });
      return;
    }
    if (rawText.length > 500) {
      res.status(400).json({ error: 'Đoạn văn quá dài (tối đa 500 ký tự).' });
      return;
    }

    const voice = resolveVoice(req.query.voice);
    fs.mkdirSync(TTS_CACHE_DIR, { recursive: true });

    const hash = crypto.createHash('sha1').update(`neural:${voice.name}:${rawText}`).digest('hex');
    const cacheFile = path.join(TTS_CACHE_DIR, `${hash}.mp3`);

    let audioBuf: Buffer;
    let engine = 'cache';

    if (fs.existsSync(cacheFile)) {
      audioBuf = fs.readFileSync(cacheFile);
    } else {
      try {
        audioBuf = await synthesizeEdgeNeural(rawText, voice.name);
        engine = voice.name;
      } catch (edgeErr) {
        console.warn('[TTS] Edge Neural failed, falling back to Google TTS:', edgeErr);
        audioBuf = await synthesizeGoogleFallback(rawText);
        engine = 'google-fallback';
      }
      if (audioBuf.length > 0 && engine !== 'google-fallback') {
        fs.writeFileSync(cacheFile, audioBuf);
      }
    }

    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', String(audioBuf.length));
    res.setHeader('X-TTS-Engine', engine);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(audioBuf);
  } catch (err) {
    next(err);
  }
});
