/** Normalize Japanese sentence for comparison (ignore punctuation & whitespace) */
export function normalizeJapanese(text: string): string {
  return text
    .replace(/[\s\u3000。、.,!?！？「」『』()（）・〜～]/g, '')
    .trim();
}

/** Check if user's typed answer matches either Kanji sentence or pure Hiragana reading */
export function compareJapaneseAnswer(
  typed: string,
  targetJp: string,
  targetReading?: string,
): { exact: boolean; matchedReading: boolean; similarity: number } {
  const a = normalizeJapanese(typed);
  const b = normalizeJapanese(targetJp);
  const r = targetReading ? normalizeJapanese(targetReading) : '';

  if (!a) return { exact: false, matchedReading: false, similarity: 0 };
  if (a === b) return { exact: true, matchedReading: false, similarity: 1 };
  if (r && a === r) return { exact: true, matchedReading: true, similarity: 1 };

  // Compute simple character overlap / Levenshtein ratio against best target
  const simJp = levenshteinSimilarity(a, b);
  const simRd = r ? levenshteinSimilarity(a, r) : 0;
  return {
    exact: false,
    matchedReading: simRd > simJp,
    similarity: Math.max(simJp, simRd),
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
