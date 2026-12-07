import crypto from 'node:crypto';
import { QuizCard, RawExtractedCard, RawExtractedCardSchema } from '../types.js';
import { enrichCardsWithReadings } from '../utils/japaneseReading.js';
import { querySource } from './client.js';

/** Strip NotebookLM inline citation markers like [1], [1, 2], [1-3], 【1】 */
export function stripCitations(input: string): string {
  return input
    .replace(/\s*\[\d+(?:\s*[,–-]\s*\d+)*\]/g, '')
    .replace(/\s*【\d+(?:\s*[,–-]\s*\d+)*】/g, '')
    .replace(/^\*\*|\*\*$/g, '')
    .replace(/\s+([?.!,。！？])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Parse compact `|||` delimited lines:
 * vocab_jp ||| reading ||| vocab_meaning_vi ||| example_vi ||| example_jp ||| example_reading
 * Also supports Markdown tables or JSON arrays as fallback.
 */
function parsePipeLines(raw: string): RawExtractedCard[] {
  const results: RawExtractedCard[] = [];
  const lines = raw.split(/\r?\n/);

  for (const rawLine of lines) {
    let line = rawLine.trim();
    if (!line || line.startsWith('```')) continue;

    // Strip leading numbering like "1. " or "- "
    line = line.replace(/^(?:\d+[.)]\s*|[-*]\s*)/, '');

    let parts: string[] = [];
    if (line.includes('|||')) {
      parts = line.split('|||').map((p) => stripCitations(p));
    } else if (line.startsWith('|') && line.endsWith('|')) {
      // Markdown table fallback
      const cells = line
        .slice(1, -1)
        .split('|')
        .map((p) => stripCitations(p));
      // Skip separator row like |---|---|
      if (cells.every((c) => /^[-:\s]+$/.test(c))) continue;
      parts = cells;
    } else {
      continue;
    }

    if (parts.length < 5) continue;
    // Skip header row if echoed
    if (/^(vocab|từ vựng|stt|#)/i.test(parts[0])) continue;

    // Handle optional leading index column in markdown tables
    if (/^\d+$/.test(parts[0]) && parts.length >= 6) {
      parts = parts.slice(1);
    }

    const candidate = {
      vocab_jp: parts[0] ?? '',
      reading: parts[1] ?? '',
      vocab_meaning_vi: parts[2] ?? '',
      example_vi: parts[3] ?? '',
      example_jp: parts[4] ?? '',
      example_reading: parts[5] ?? '',
      note: parts[6] ?? '',
    };

    const parsed = RawExtractedCardSchema.safeParse(candidate);
    if (parsed.success) {
      results.push(parsed.data);
    }
  }

  return results;
}

function parseJsonFallback(raw: string): RawExtractedCard[] {
  const cleaned = raw.trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates: string[] = [];
  if (fenceMatch?.[1]) candidates.push(fenceMatch[1].trim());
  const firstBracket = cleaned.indexOf('[');
  const lastBracket = cleaned.lastIndexOf(']');
  if (firstBracket !== -1 && lastBracket > firstBracket) {
    candidates.push(cleaned.slice(firstBracket, lastBracket + 1));
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate) as unknown;
      if (!Array.isArray(parsed)) continue;
      const valid: RawExtractedCard[] = [];
      for (const item of parsed) {
        if (!item || typeof item !== 'object') continue;
        const obj = item as Record<string, unknown>;
        const res = RawExtractedCardSchema.safeParse({
          vocab_jp: stripCitations(String(obj.vocab_jp ?? obj.vocab ?? '')),
          reading: stripCitations(String(obj.reading ?? obj.furigana ?? '')),
          vocab_meaning_vi: stripCitations(String(obj.vocab_meaning_vi ?? obj.meaning_vi ?? '')),
          example_vi: stripCitations(String(obj.example_vi ?? '')),
          example_jp: stripCitations(String(obj.example_jp ?? '')),
          example_reading: stripCitations(String(obj.example_reading ?? '')),
          note: stripCitations(String(obj.note ?? '')),
        });
        if (res.success) valid.push(res.data);
      }
      if (valid.length > 0) return valid;
    } catch {
      // continue
    }
  }
  return [];
}

function parseExtractedAnswer(raw: string): RawExtractedCard[] {
  const fromPipes = parsePipeLines(raw);
  if (fromPipes.length > 0) return fromPipes;
  return parseJsonFallback(raw);
}

function buildCompactPrimaryPrompt(): string {
  return `Liệt kê ĐẦY ĐỦ TẤT CẢ các từ vựng tiếng Nhật được dạy từ đầu đến cuối video bài học này.
Chỉ xuất danh sách, KHÔNG mở đầu, KHÔNG giải thích, KHÔNG chèn [1].
Mỗi từ ghi 1 dòng đúng 5 cột ngăn cách bởi "|||":
Từ vựng ||| Hiragana ||| Nghĩa tiếng Việt ||| Câu dịch tiếng Việt của ví dụ trong video ||| Câu ví dụ tiếng Nhật

Mẫu:
診ます ||| みます ||| xem, khám bệnh ||| Tôi bị đau bụng, bác sĩ khám giúp tôi được không ạ? ||| おなかが痛いんですが、診てもらえませんか。`;
}

function buildCompactFollowUpPrompt(existingVocab: string[]): string {
  return `Kiểm tra lại từ đầu đến cuối video xem CÒN từ vựng nào CHƯA có trong danh sách sau không:
${existingVocab.join(', ')}

Nếu còn từ bị sót, chỉ liệt kê các từ còn thiếu theo đúng định dạng 1 dòng 5 cột ngăn cách bởi "|||":
Từ vựng ||| Hiragana ||| Nghĩa tiếng Việt ||| Câu dịch tiếng Việt ||| Câu ví dụ tiếng Nhật

Nếu đã đủ tất cả từ trong bài, chỉ ghi: NONE`;
}

export interface ExtractionResult {
  cards: QuizCard[];
  passes: number;
  rawCount: number;
}

export async function extractQuizFromSource(
  notebookId: string,
  sourceId: string,
  options?: { twoPass?: boolean },
): Promise<ExtractionResult> {
  const twoPass = options?.twoPass ?? false;

  // Pass 1: Fast compact 5-column extraction (allows up to 4 min for very long lessons)
  const pass1 = await querySource(notebookId, [sourceId], buildCompactPrimaryPrompt(), undefined, 240_000);
  const firstItems = parseExtractedAnswer(pass1.answer);

  if (firstItems.length === 0) {
    throw new Error('NotebookLM không trích xuất được danh sách từ vựng từ nguồn này.');
  }

  const deduped = new Map<string, RawExtractedCard>();
  const addCard = (card: RawExtractedCard) => {
    const key = `${card.vocab_jp.toLowerCase()}__${card.reading.toLowerCase()}`;
    if (!deduped.has(key)) deduped.set(key, card);
  };
  for (const c of firstItems) addCard(c);

  let passes = 1;

  // Optional Pass 2: Catch any words missed near the end of long lessons
  if (twoPass && deduped.size >= 8) {
    try {
      const existingList = Array.from(deduped.values()).map((c) => c.vocab_jp);
      const pass2 = await querySource(
        notebookId,
        [sourceId],
        buildCompactFollowUpPrompt(existingList),
        pass1.conversationId,
        120_000,
      );
      if (!/^\s*NONE\s*$/i.test(pass2.answer.trim())) {
        const moreItems = parseExtractedAnswer(pass2.answer);
        for (const c of moreItems) addCard(c);
      }
      passes = 2;
    } catch {
      // Keep Pass 1 cards cleanly
    }
  }

  const rawCards: QuizCard[] = Array.from(deduped.values()).map((c) => ({
    ...c,
    id: crypto.randomUUID(),
    status: 'new',
    correctCount: 0,
    wrongCount: 0,
    lastReviewedAt: null,
  }));

  const { cards } = await enrichCardsWithReadings(rawCards);

  return {
    cards,
    passes,
    rawCount: cards.length,
  };
}
