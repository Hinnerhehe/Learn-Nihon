import { toHiragana, toKana } from 'wanakana';

const ROMAJI_IME_KEY = 'kotoba.typing.romajiIme';

export function getSavedRomajiIme(): boolean {
  if (typeof window === 'undefined') return true;
  const v = window.localStorage.getItem(ROMAJI_IME_KEY);
  return v === null ? true : v === 'true';
}

export function setSavedRomajiIme(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(ROMAJI_IME_KEY, String(enabled));
}

/**
 * Live Romaji -> Kana conversion while typing:
 * - lowercase romaji -> Hiragana (e.g. "inuwokatteimasu" -> "いぬをかっています")
 * - UPPERCASE romaji -> Katakana (e.g. "GOMI" -> "ゴミ", "BASU" -> "バス")
 * - Preserves cursor position cleanly even when editing in the middle of a sentence.
 */
export function convertRomajiAtCaret(
  rawValue: string,
  caretPos: number | null,
): { value: string; nextCaret: number } {
  const pos = caretPos ?? rawValue.length;
  const before = rawValue.slice(0, pos);
  const after = rawValue.slice(pos);
  const convertedBefore = toKana(before, { IMEMode: true });
  return {
    value: convertedBefore + after,
    nextCaret: convertedBefore.length,
  };
}

/** Finalize any trailing 'n' -> 'ん' or pending romaji when submitting */
export function finalizeRomajiInput(text: string): string {
  return toKana(text, { IMEMode: false });
}

function toHalfWidthDigits(text: string): string {
  return text.replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0));
}

/** Normalize Japanese sentence for comparison (ignore punctuation, whitespace & full-width digits) */
export function normalizeJapanese(text: string): string {
  return toHalfWidthDigits(text)
    .replace(/[\s\u3000。、.,!?！？「」『』()（）・〜～]/g, '')
    .trim();
}

/** Normalize both Hiragana & Katakana into Hiragana for reading-based comparison */
function normalizeToHiragana(text: string): string {
  const clean = normalizeJapanese(text);
  return toHiragana(clean, { passRomaji: true });
}

/** Check if user's typed answer matches Kanji sentence OR Hiragana/Katakana reading */
export function compareJapaneseAnswer(
  typed: string,
  targetJp: string,
  targetReading?: string,
): { exact: boolean; matchedReading: boolean; similarity: number } {
  const finalized = finalizeRomajiInput(typed);
  const aRaw = normalizeJapanese(finalized);
  const bRaw = normalizeJapanese(targetJp);

  if (!aRaw) return { exact: false, matchedReading: false, similarity: 0 };
  if (aRaw === bRaw) return { exact: true, matchedReading: false, similarity: 1 };

  const aHira = normalizeToHiragana(finalized);
  const bHira = normalizeToHiragana(targetJp);
  const rHira = targetReading ? normalizeToHiragana(targetReading) : '';

  if (aHira === bHira) {
    return { exact: true, matchedReading: false, similarity: 1 };
  }
  if (rHira && aHira === rHira) {
    return { exact: true, matchedReading: true, similarity: 1 };
  }

  const simJp = levenshteinSimilarity(aRaw, bRaw);
  const simJpHira = levenshteinSimilarity(aHira, bHira);
  const simRd = rHira ? levenshteinSimilarity(aHira, rHira) : 0;
  const best = Math.max(simJp, simJpHira, simRd);

  return {
    exact: false,
    matchedReading: simRd >= Math.max(simJp, simJpHira) && simRd > 0,
    similarity: best,
  };
}

function levenshteinSimilarity(a: string, b: string): number {
  if (!a.length && !b.length) return 1;
  if (!a.length || !b.length) return 0;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) prev[j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j += 1) prev[j] = curr[j];
  }

  const dist = prev[b.length];
  return Math.max(0, 1 - dist / Math.max(a.length, b.length));
}

export function extractNotebookIdFromInput(input: string): string | null {
  const trimmed = input.trim();
  const uuidRegex = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i;
  const match = trimmed.match(uuidRegex);
  return match ? match[1] : null;
}
