import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CardStatus, Deck, DeckSchema, DeckSummary, QuizCard } from '../types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// Store data in <project-root>/data/decks
export const DATA_DIR = path.resolve(__dirname, '../../../data');
export const DECKS_DIR = path.join(DATA_DIR, 'decks');

function ensureDecksDir() {
  fs.mkdirSync(DECKS_DIR, { recursive: true });
}

function deckFilePath(id: string): string {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '');
  return path.join(DECKS_DIR, `${safeId}.json`);
}

export function summarizeDeck(deck: Deck): DeckSummary {
  let masteredCards = 0;
  let learningCards = 0;
  let newCards = 0;
  for (const card of deck.cards) {
    if (card.status === 'mastered') masteredCards += 1;
    else if (card.status === 'learning') learningCards += 1;
    else newCards += 1;
  }

  const previewVocab = deck.cards
    .slice(0, 6)
    .map((c) => c.vocab_jp.trim())
    .filter(Boolean);

  return {
    id: deck.id,
    title: deck.title,
    lessonNumber: extractLessonNumber(deck.title),
    previewVocab,
    notebookId: deck.notebookId,
    notebookTitle: deck.notebookTitle,
    sourceId: deck.sourceId,
    sourceTitle: deck.sourceTitle,
    youtubeUrl: deck.youtubeUrl,
    createdAt: deck.createdAt,
    updatedAt: deck.updatedAt,
    totalCards: deck.cards.length,
    masteredCards,
    learningCards,
    newCards,
  };
}

function extractLessonNumber(title: string): number | null {
  const normalized = title.replace(/[０-９]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0xfee0),
  );
  const match = normalized.match(/(?:bài|bai|lesson|第)\s*(\d+)/i);
  if (match) return Number(match[1]);
  const fallback = normalized.match(/(\d+)/);
  return fallback ? Number(fallback[1]) : null;
}

export function listDecks(): DeckSummary[] {
  ensureDecksDir();
  const files = fs.readdirSync(DECKS_DIR).filter((f) => f.endsWith('.json'));
  const summaries: DeckSummary[] = [];

  for (const file of files) {
    try {
      const raw = JSON.parse(fs.readFileSync(path.join(DECKS_DIR, file), 'utf-8')) as unknown;
      const parsed = DeckSchema.safeParse(raw);
      if (parsed.success) {
        summaries.push(summarizeDeck(parsed.data));
      }
    } catch {
      // skip corrupted file
    }
  }

  return summaries.sort((a, b) => {
    const numA = extractLessonNumber(a.title);
    const numB = extractLessonNumber(b.title);
    if (numA !== null && numB !== null && numA !== numB) {
      return numA - numB;
    }
    if (numA !== null && numB === null) return -1;
    if (numA === null && numB !== null) return 1;
    return a.title.localeCompare(b.title, 'vi', { numeric: true });
  });
}

export function getDeck(id: string): Deck | null {
  ensureDecksDir();
  const filePath = deckFilePath(id);
  if (!fs.existsSync(filePath)) return null;
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as unknown;
  const parsed = DeckSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export function saveDeck(deck: Deck): Deck {
  ensureDecksDir();
  const validated = DeckSchema.parse(deck);
  fs.writeFileSync(deckFilePath(validated.id), JSON.stringify(validated, null, 2), 'utf-8');
  return validated;
}

export function createDeck(input: {
  title: string;
  notebookId?: string | null;
  notebookTitle?: string | null;
  sourceId?: string | null;
  sourceTitle?: string | null;
  youtubeUrl?: string | null;
  cards: Array<Partial<QuizCard> & { vocab_jp: string; example_vi: string; example_jp: string }>;
}): Deck {
  const now = new Date().toISOString();
  const cards: QuizCard[] = input.cards.map((c) => ({
    id: c.id || crypto.randomUUID(),
    vocab_jp: c.vocab_jp.trim(),
    reading: (c.reading ?? '').trim(),
    vocab_meaning_vi: (c.vocab_meaning_vi ?? '').trim(),
    example_vi: c.example_vi.trim(),
    example_jp: c.example_jp.trim(),
    example_reading: (c.example_reading ?? '').trim(),
    note: (c.note ?? '').trim(),
    status: c.status ?? 'new',
    correctCount: c.correctCount ?? 0,
    wrongCount: c.wrongCount ?? 0,
    lastReviewedAt: c.lastReviewedAt ?? null,
  }));

  const deck: Deck = {
    id: crypto.randomUUID(),
    title: input.title.trim(),
    notebookId: input.notebookId ?? null,
    notebookTitle: input.notebookTitle ?? null,
    sourceId: input.sourceId ?? null,
    sourceTitle: input.sourceTitle ?? null,
    youtubeUrl: input.youtubeUrl ?? null,
    createdAt: now,
    updatedAt: now,
    cards,
  };

  return saveDeck(deck);
}

export function updateDeck(
  id: string,
  patch: { title?: string; cards?: QuizCard[] },
): Deck | null {
  const existing = getDeck(id);
  if (!existing) return null;
  const updated: Deck = {
    ...existing,
    title: patch.title !== undefined ? patch.title.trim() || existing.title : existing.title,
    cards: patch.cards !== undefined ? patch.cards : existing.cards,
    updatedAt: new Date().toISOString(),
  };
  return saveDeck(updated);
}

export function recordCardReview(
  deckId: string,
  cardId: string,
  result: 'known' | 'forgot',
): Deck | null {
  const deck = getDeck(deckId);
  if (!deck) return null;

  const now = new Date().toISOString();
  const cards = deck.cards.map((card) => {
    if (card.id !== cardId) return card;
    const nextStatus: CardStatus = result === 'known' ? 'mastered' : 'learning';
    return {
      ...card,
      status: nextStatus,
      correctCount: result === 'known' ? card.correctCount + 1 : card.correctCount,
      wrongCount: result === 'forgot' ? card.wrongCount + 1 : card.wrongCount,
      lastReviewedAt: now,
    };
  });

  return saveDeck({ ...deck, cards, updatedAt: now });
}

export function resetDeckProgress(deckId: string): Deck | null {
  const deck = getDeck(deckId);
  if (!deck) return null;
  const now = new Date().toISOString();
  const cards = deck.cards.map((card) => ({
    ...card,
    status: 'new' as CardStatus,
    correctCount: 0,
    wrongCount: 0,
    lastReviewedAt: null,
  }));
  return saveDeck({ ...deck, cards, updatedAt: now });
}

export function deleteDeck(id: string): boolean {
  ensureDecksDir();
  const filePath = deckFilePath(id);
  if (!fs.existsSync(filePath)) return false;
  fs.unlinkSync(filePath);
  return true;
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/\r?\n/g, ' ').trim();
  if (safe.includes(',') || safe.includes('"')) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Export deck to Anki/Quizlet friendly CSV (UTF-8 BOM so Excel/Anki renders Vietnamese & Japanese cleanly).
 * Front: Vocab (Reading) + Vietnamese example sentence
 * Back: Japanese example sentence (Reading) + Vocab meaning + Note
 */
export function exportDeckToCsv(deck: Deck): string {
  const header = ['Front', 'Back', 'Vocab', 'Reading', 'VocabMeaningVi', 'ExampleVi', 'ExampleJp', 'ExampleReading'];
  const rows = [header.join(',')];

  for (const card of deck.cards) {
    const vocabHeader = card.reading && card.reading !== card.vocab_jp
      ? `${card.vocab_jp} (${card.reading})`
      : card.vocab_jp;
    const front = `${vocabHeader} — ${card.example_vi}`;
    const backParts = [card.example_jp];
    if (card.example_reading) backParts.push(`[${card.example_reading}]`);
    if (card.vocab_meaning_vi) backParts.push(`Nghĩa từ: ${card.vocab_meaning_vi}`);
    if (card.note) backParts.push(`Ghi chú: ${card.note}`);
    const back = backParts.join(' | ');

    rows.push(
      [
        escapeCsvCell(front),
        escapeCsvCell(back),
        escapeCsvCell(card.vocab_jp),
        escapeCsvCell(card.reading),
        escapeCsvCell(card.vocab_meaning_vi),
        escapeCsvCell(card.example_vi),
        escapeCsvCell(card.example_jp),
        escapeCsvCell(card.example_reading),
      ].join(','),
    );
  }

  return '\uFEFF' + rows.join('\n');
}
