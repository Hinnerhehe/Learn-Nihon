import fs from 'node:fs';
import path from 'node:path';
import { CardStatus } from '../types.js';
import { toJapaneseReading } from '../utils/japaneseReading.js';
import { DATA_DIR } from './decks.js';

export interface KanjiCompound {
  word: string;
  reading: string;
}

export interface KanjiItem {
  kanji: string;
  order: number;
  hanViet: string;
  onyomi: string[];
  kunyomi: string[];
  mnemonic: string;
  compounds: KanjiCompound[];
  exampleJp: string;
  exampleReading: string;
}

export interface KanjiLessonRaw {
  id: string;
  lessonNumber: number;
  title: string;
  topicJp: string;
  topicReading: string;
  kanjiList: KanjiItem[];
}

export interface KanjiDataset {
  source: string;
  lessons: KanjiLessonRaw[];
}

export interface KanjiProgress {
  status: CardStatus;
  correctCount: number;
  wrongCount: number;
  lastReviewedAt: string | null;
}

export interface KanjiItemWithProgress extends KanjiItem {
  lessonId: string;
  lessonNumber: number;
  lessonTitle: string;
  status: CardStatus;
  correctCount: number;
  wrongCount: number;
  lastReviewedAt: string | null;
}

export interface KanjiLessonSummary {
  id: string;
  lessonNumber: number;
  title: string;
  topicJp: string;
  topicReading: string;
  totalKanji: number;
  masteredKanji: number;
  learningKanji: number;
  newKanji: number;
  preview: Array<{ kanji: string; hanViet: string; status: CardStatus }>;
}

const KANJI_DIR = path.join(DATA_DIR, 'kanji');
const LESSONS_FILE = path.join(KANJI_DIR, 'n4-lessons.json');
const PROGRESS_FILE = path.join(KANJI_DIR, 'progress.json');

let cachedDataset: KanjiDataset | null = null;
let enrichmentPromise: Promise<KanjiDataset> | null = null;

function readProgressMap(): Record<string, KanjiProgress> {
  if (!fs.existsSync(PROGRESS_FILE)) return {};
  try {
    const parsed = JSON.parse(fs.readFileSync(PROGRESS_FILE, 'utf-8')) as unknown;
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, KanjiProgress>;
    }
  } catch {
    // ignore corrupted progress file
  }
  return {};
}

function writeProgressMap(map: Record<string, KanjiProgress>): void {
  fs.mkdirSync(KANJI_DIR, { recursive: true });
  fs.writeFileSync(PROGRESS_FILE, JSON.stringify(map, null, 2), 'utf-8');
}

export function clearKanjiCache(): void {
  cachedDataset = null;
  enrichmentPromise = null;
}

export async function loadKanjiDataset(): Promise<KanjiDataset> {
  if (cachedDataset) return cachedDataset;
  if (enrichmentPromise) return enrichmentPromise;

  enrichmentPromise = (async () => {
    if (!fs.existsSync(LESSONS_FILE)) {
      return { source: '', lessons: [] };
    }
    const raw = JSON.parse(fs.readFileSync(LESSONS_FILE, 'utf-8')) as KanjiDataset;
    let changed = false;

    for (const lesson of raw.lessons) {
      for (const item of lesson.kanjiList) {
        if (item.exampleJp && !item.exampleReading) {
          try {
            item.exampleReading = await toJapaneseReading(item.exampleJp);
            changed = true;
          } catch {
            // keep empty
          }
        }
        for (const comp of item.compounds) {
          if (comp.word && !comp.reading) {
            try {
              comp.reading = await toJapaneseReading(comp.word);
              changed = true;
            } catch {
              // keep empty
            }
          }
        }
      }
    }

    if (changed) {
      fs.writeFileSync(LESSONS_FILE, JSON.stringify(raw, null, 2), 'utf-8');
    }

    cachedDataset = raw;
    return raw;
  })().finally(() => {
    enrichmentPromise = null;
  });

  return enrichmentPromise;
}

function attachProgress(
  lesson: KanjiLessonRaw,
  progressMap: Record<string, KanjiProgress>,
): KanjiItemWithProgress[] {
  return lesson.kanjiList.map((item) => {
    const p = progressMap[item.kanji];
    return {
      ...item,
      lessonId: lesson.id,
      lessonNumber: lesson.lessonNumber,
      lessonTitle: lesson.title,
      status: p?.status ?? 'new',
      correctCount: p?.correctCount ?? 0,
      wrongCount: p?.wrongCount ?? 0,
      lastReviewedAt: p?.lastReviewedAt ?? null,
    };
  });
}

export async function listKanjiLessons(): Promise<{
  source: string;
  totalKanji: number;
  masteredKanji: number;
  lessons: KanjiLessonSummary[];
}> {
  const dataset = await loadKanjiDataset();
  const progressMap = readProgressMap();

  const seenKanji = new Set<string>();
  let masteredGlobal = 0;

  const summaries: KanjiLessonSummary[] = dataset.lessons.map((lesson) => {
    let mastered = 0;
    let learning = 0;
    let fresh = 0;

    const preview = lesson.kanjiList.map((item) => {
      const status: CardStatus = progressMap[item.kanji]?.status ?? 'new';
      if (status === 'mastered') mastered += 1;
      else if (status === 'learning') learning += 1;
      else fresh += 1;

      if (!seenKanji.has(item.kanji)) {
        seenKanji.add(item.kanji);
        if (status === 'mastered') masteredGlobal += 1;
      }

      return { kanji: item.kanji, hanViet: item.hanViet, status };
    });

    return {
      id: lesson.id,
      lessonNumber: lesson.lessonNumber,
      title: lesson.title,
      topicJp: lesson.topicJp,
      topicReading: lesson.topicReading,
      totalKanji: lesson.kanjiList.length,
      masteredKanji: mastered,
      learningKanji: learning,
      newKanji: fresh,
      preview,
    };
  });

  return {
    source: dataset.source,
    totalKanji: seenKanji.size,
    masteredKanji: masteredGlobal,
    lessons: summaries,
  };
}

export async function getKanjiStudyBatch(lessonIds: string[]): Promise<{
  lessons: Array<{ id: string; lessonNumber: number; title: string; topicJp: string }>;
  items: KanjiItemWithProgress[];
  distractorPool: Array<{ kanji: string; hanViet: string; onyomi: string[]; kunyomi: string[] }>;
}> {
  const dataset = await loadKanjiDataset();
  const progressMap = readProgressMap();
  const idSet = new Set(lessonIds);

  const selectedLessons =
    idSet.size > 0
      ? dataset.lessons.filter((l) => idSet.has(l.id))
      : dataset.lessons;

  const items: KanjiItemWithProgress[] = [];
  for (const lesson of selectedLessons) {
    items.push(...attachProgress(lesson, progressMap));
  }

  const distractorPool = dataset.lessons.flatMap((l) =>
    l.kanjiList.map((k) => ({
      kanji: k.kanji,
      hanViet: k.hanViet,
      onyomi: k.onyomi,
      kunyomi: k.kunyomi,
    })),
  );

  return {
    lessons: selectedLessons.map((l) => ({
      id: l.id,
      lessonNumber: l.lessonNumber,
      title: l.title,
      topicJp: l.topicJp,
    })),
    items,
    distractorPool,
  };
}

export function recordKanjiReview(
  kanji: string,
  result: 'known' | 'forgot',
): KanjiProgress {
  const map = readProgressMap();
  const prev = map[kanji] ?? {
    status: 'new' as CardStatus,
    correctCount: 0,
    wrongCount: 0,
    lastReviewedAt: null,
  };

  const next: KanjiProgress = {
    status: result === 'known' ? 'mastered' : 'learning',
    correctCount: result === 'known' ? prev.correctCount + 1 : prev.correctCount,
    wrongCount: result === 'forgot' ? prev.wrongCount + 1 : prev.wrongCount,
    lastReviewedAt: new Date().toISOString(),
  };

  map[kanji] = next;
  writeProgressMap(map);
  return next;
}

export async function resetKanjiLessonProgress(lessonIds: string[]): Promise<void> {
  const dataset = await loadKanjiDataset();
  const map = readProgressMap();
  const idSet = new Set(lessonIds);

  for (const lesson of dataset.lessons) {
    if (idSet.size > 0 && !idSet.has(lesson.id)) continue;
    for (const item of lesson.kanjiList) {
      delete map[item.kanji];
    }
  }
  writeProgressMap(map);
}
