import { createRequire } from 'node:module';
import path from 'node:path';
import kuromoji, { IpadicFeatures, Tokenizer } from 'kuromoji';
import { QuizCard } from '../types.js';

const require = createRequire(import.meta.url);
const KANJI_RE = /[\u4e00-\u9fff\u3400-\u4dbf々]/;

let tokenizerPromise: Promise<Tokenizer<IpadicFeatures>> | null = null;

function getDicPath(): string {
  const pkgJsonPath = require.resolve('kuromoji/package.json');
  return path.join(path.dirname(pkgJsonPath), 'dict');
}

export function getTokenizer(): Promise<Tokenizer<IpadicFeatures>> {
  if (!tokenizerPromise) {
    tokenizerPromise = new Promise((resolve, reject) => {
      kuromoji.builder({ dicPath: getDicPath() }).build((err, tokenizer) => {
        if (err) {
          tokenizerPromise = null;
          reject(err);
          return;
        }
        resolve(tokenizer);
      });
    });
  }
  return tokenizerPromise;
}

function katakanaToHiragana(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    // Standard Katakana block ァ (0x30A1) .. ヶ (0x30F6) -> Hiragana ぁ .. ゖ
    if (code >= 0x30a1 && code <= 0x30f6) {
      out += String.fromCharCode(code - 0x60);
    } else {
      out += text[i];
    }
  }
  return out;
}

/**
 * Converts Kanji tokens in a Japanese sentence to Hiragana while preserving
 * Hiragana particles (は/へ/を), Katakana loanwords (ゴミ/ガス), and punctuation.
 */
export async function toJapaneseReading(sentence: string): Promise<string> {
  const trimmed = sentence.trim();
  if (!trimmed) return '';
  if (!KANJI_RE.test(trimmed)) return trimmed;

  const tokenizer = await getTokenizer();
  const tokens = tokenizer.tokenize(trimmed);

  let result = '';
  for (const token of tokens) {
    const surface = token.surface_form;
    if (KANJI_RE.test(surface) && token.reading && token.reading !== '*') {
      result += katakanaToHiragana(token.reading);
    } else {
      result += surface;
    }
  }
  return result;
}

/**
 * Auto-populates missing `example_reading` (and missing `reading` on vocab)
 * using offline kuromoji dictionary. Returns true if any card was enriched.
 */
export async function enrichCardsWithReadings(
  cards: QuizCard[],
): Promise<{ cards: QuizCard[]; changed: boolean }> {
  let changed = false;
  const enriched: QuizCard[] = [];

  for (const card of cards) {
    let next = card;
    if (!card.example_reading?.trim() && card.example_jp?.trim()) {
      try {
        const reading = await toJapaneseReading(card.example_jp);
        if (reading) {
          next = { ...next, example_reading: reading };
          changed = true;
        }
      } catch {
        // leave empty on tokenizer error
      }
    }
    if (!card.reading?.trim() && card.vocab_jp?.trim() && KANJI_RE.test(card.vocab_jp)) {
      try {
        const vocabReading = await toJapaneseReading(card.vocab_jp);
        if (vocabReading && vocabReading !== card.vocab_jp) {
          next = { ...next, reading: vocabReading };
          changed = true;
        }
      } catch {
        // leave empty
      }
    }
    enriched.push(next);
  }

  return { cards: enriched, changed };
}
