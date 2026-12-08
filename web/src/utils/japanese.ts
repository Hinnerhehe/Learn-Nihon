import { toHiragana, toKana } from 'wanakana';

const ROMAJI_IME_KEY = 'kotoba.typing.romajiIme';
const KANJI_RE = /[\u4e00-\u9fff\u3400-\u4dbf々]/;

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

/** Normalize Japanese sentence for comparison (ignore punctuation, whitespace, case & full-width digits) */
export function normalizeJapanese(text: string): string {
  return toHalfWidthDigits(text)
    .replace(/[\s\u3000。、.,!?！？「」『』()（）・〜～~]/g, '')
    .toLowerCase()
    .trim();
}

/** Normalize both Hiragana & Katakana into Hiragana for reading-based comparison */
export function normalizeToHiragana(text: string): string {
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

export type JapaneseDiffKind = 'equal' | 'replace' | 'extra' | 'missing';

export interface JapaneseDiffSegment {
  kind: JapaneseDiffKind;
  typedText: string;
  expectedText: string;
}

export interface JapaneseDiffResult {
  exact: boolean;
  matchedReading: boolean;
  similarity: number;
  comparedAgainst: 'kanji' | 'reading';
  typedNormalized: string;
  expectedNormalized: string;
  segments: JapaneseDiffSegment[];
}

/** Evaluate a single typed candidate (raw or Romaji-finalized) against target Kanji & reading */
function evaluateJapaneseCandidate(
  candidate: string,
  targetJp: string,
  targetReading?: string,
): JapaneseDiffResult {
  const aRaw = normalizeJapanese(candidate);
  const bRaw = normalizeJapanese(targetJp);
  const aHira = normalizeToHiragana(candidate);
  const bHira = normalizeToHiragana(targetJp);
  const rHira = targetReading ? normalizeToHiragana(targetReading) : '';

  if (!aRaw) {
    const expected = rHira || bRaw;
    return {
      exact: false,
      matchedReading: Boolean(rHira),
      similarity: 0,
      comparedAgainst: rHira ? 'reading' : 'kanji',
      typedNormalized: '',
      expectedNormalized: expected,
      segments: expected ? [{ kind: 'missing', typedText: '', expectedText: expected }] : [],
    };
  }

  if (aRaw === bRaw) {
    return {
      exact: true,
      matchedReading: false,
      similarity: 1,
      comparedAgainst: 'kanji',
      typedNormalized: aRaw,
      expectedNormalized: bRaw,
      segments: [{ kind: 'equal', typedText: aRaw, expectedText: bRaw }],
    };
  }

  if (aHira === bHira) {
    return {
      exact: true,
      matchedReading: false,
      similarity: 1,
      comparedAgainst: 'kanji',
      typedNormalized: aHira,
      expectedNormalized: bHira,
      segments: [{ kind: 'equal', typedText: aHira, expectedText: bHira }],
    };
  }

  if (rHira && aHira === rHira) {
    return {
      exact: true,
      matchedReading: true,
      similarity: 1,
      comparedAgainst: 'reading',
      typedNormalized: aHira,
      expectedNormalized: rHira,
      segments: [{ kind: 'equal', typedText: aHira, expectedText: rHira }],
    };
  }

  const userTypedKanji = KANJI_RE.test(aRaw);
  const simKanji = Math.max(levenshteinSimilarity(aRaw, bRaw), levenshteinSimilarity(aHira, bHira));
  const simReading = rHira ? levenshteinSimilarity(aHira, rHira) : 0;

  const compareReading = Boolean(rHira) && (!userTypedKanji || simReading >= simKanji);
  const leftStr = compareReading ? aHira : aRaw;
  const rightStr = compareReading ? rHira : bRaw;

  const segments = computeLevenshteinDiff(leftStr, rightStr);
  const similarity = Math.max(simKanji, simReading);

  return {
    exact: false,
    matchedReading: compareReading,
    similarity,
    comparedAgainst: compareReading ? 'reading' : 'kanji',
    typedNormalized: leftStr,
    expectedNormalized: rightStr,
    segments,
  };
}

/**
 * Character-level alignment between typed text and target Japanese sentence (or its Hiragana reading).
 * Evaluates both raw typed input (preserving acronyms like N4/JLPT/IMC) and Romaji-finalized input,
 * picking whichever aligns better with the target.
 */
export function diffJapaneseAnswer(
  typed: string,
  targetJp: string,
  targetReading?: string,
): JapaneseDiffResult {
  const rawResult = evaluateJapaneseCandidate(typed, targetJp, targetReading);
  if (rawResult.exact) return rawResult;

  const finalized = finalizeRomajiInput(typed);
  if (finalized === typed) return rawResult;

  const finalizedResult = evaluateJapaneseCandidate(finalized, targetJp, targetReading);
  if (finalizedResult.exact || finalizedResult.similarity > rawResult.similarity) {
    return finalizedResult;
  }
  return rawResult;
}

function computeLevenshteinDiff(typedStr: string, expectedStr: string): JapaneseDiffSegment[] {
  const a = Array.from(typedStr);
  const b = Array.from(expectedStr);
  const m = a.length;
  const n = b.length;

  // dp[i][j] = edit distance between a[0..i-1] and b[0..j-1]
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;

  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      if (a[i - 1] === b[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1];
      } else {
        // Slightly prefer delete+insert over replace only when strictly cheaper;
        // standard 1/1/1 cost keeps character-for-character alignment intuitive.
        dp[i][j] = 1 + Math.min(dp[i - 1][j - 1], dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  const rawOps: JapaneseDiffSegment[] = [];
  let i = m;
  let j = n;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1] && dp[i][j] === dp[i - 1][j - 1]) {
      rawOps.push({ kind: 'equal', typedText: a[i - 1], expectedText: b[j - 1] });
      i -= 1;
      j -= 1;
    } else if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) {
      rawOps.push({ kind: 'replace', typedText: a[i - 1], expectedText: b[j - 1] });
      i -= 1;
      j -= 1;
    } else if (j > 0 && dp[i][j] === dp[i][j - 1] + 1) {
      rawOps.push({ kind: 'missing', typedText: '', expectedText: b[j - 1] });
      j -= 1;
    } else if (i > 0) {
      rawOps.push({ kind: 'extra', typedText: a[i - 1], expectedText: '' });
      i -= 1;
    }
  }

  rawOps.reverse();

  // Merge adjacent segments of the same kind for clean rendering
  const merged: JapaneseDiffSegment[] = [];
  for (const op of rawOps) {
    const prev = merged[merged.length - 1];
    if (prev && prev.kind === op.kind) {
      prev.typedText += op.typedText;
      prev.expectedText += op.expectedText;
    } else {
      merged.push({ ...op });
    }
  }
  return merged;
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
