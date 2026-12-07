import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from './decks.js';

export interface GrammarExample {
  jp: string;
  reading: string;
  vi: string;
}

export interface GrammarPoint {
  id: string;
  order: number;
  pattern: string;
  meaning: string;
  formation: string;
  usage: string;
  tip: string;
  examples: GrammarExample[];
}

export interface GrammarLessonRaw {
  id: string;
  lessonNumber: number;
  title: string;
  theme: string;
  youtubeId: string;
  youtubeUrl: string;
  points: GrammarPoint[];
}

export interface GrammarDataset {
  source: string;
  playlistUrl: string;
  lessons: GrammarLessonRaw[];
}

export interface GrammarPointWithState extends GrammarPoint {
  mastered: boolean;
}

export interface GrammarLessonWithState extends Omit<GrammarLessonRaw, 'points'> {
  points: GrammarPointWithState[];
  totalPoints: number;
  masteredPoints: number;
}

const GRAMMAR_DIR = path.join(DATA_DIR, 'grammar');
const GRAMMAR_FILE = path.join(GRAMMAR_DIR, 'n4-grammar.json');
const PROGRESS_FILE = path.join(GRAMMAR_DIR, 'progress.json');

function readProgress(): Record<string, boolean> {
  if (!fs.existsSync(PROGRESS_FILE)) return {};
  try {
    const parsed = JSON.parse(fs.readFileSync(PROGRESS_FILE, 'utf-8')) as unknown;
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, boolean>;
    }
  } catch {
    // ignore corrupted progress
  }
  return {};
}

function writeProgress(map: Record<string, boolean>): void {
  fs.mkdirSync(GRAMMAR_DIR, { recursive: true });
  fs.writeFileSync(PROGRESS_FILE, JSON.stringify(map, null, 2), 'utf-8');
}

function readDataset(): GrammarDataset {
  if (!fs.existsSync(GRAMMAR_FILE)) {
    return { source: '', playlistUrl: '', lessons: [] };
  }
  return JSON.parse(fs.readFileSync(GRAMMAR_FILE, 'utf-8')) as GrammarDataset;
}

export function listGrammarLessons(): {
  source: string;
  playlistUrl: string;
  totalPoints: number;
  masteredPoints: number;
  completedLessons: number;
  lessons: GrammarLessonWithState[];
} {
  const dataset = readDataset();
  const progress = readProgress();

  let totalPoints = 0;
  let masteredPoints = 0;
  let completedLessons = 0;

  const lessons: GrammarLessonWithState[] = dataset.lessons.map((lesson) => {
    let lessonMastered = 0;
    const points: GrammarPointWithState[] = lesson.points.map((pt) => {
      const mastered = Boolean(progress[pt.id]);
      if (mastered) lessonMastered += 1;
      return { ...pt, mastered };
    });

    totalPoints += points.length;
    masteredPoints += lessonMastered;
    if (points.length > 0 && lessonMastered === points.length) {
      completedLessons += 1;
    }

    return {
      ...lesson,
      points,
      totalPoints: points.length,
      masteredPoints: lessonMastered,
    };
  });

  return {
    source: dataset.source,
    playlistUrl: dataset.playlistUrl,
    totalPoints,
    masteredPoints,
    completedLessons,
    lessons,
  };
}

export function setGrammarPointMastered(pointId: string, mastered: boolean): { pointId: string; mastered: boolean } {
  const progress = readProgress();
  if (mastered) progress[pointId] = true;
  else delete progress[pointId];
  writeProgress(progress);
  return { pointId, mastered };
}

export function setGrammarLessonMastered(lessonNumber: number, mastered: boolean): void {
  const dataset = readDataset();
  const lesson = dataset.lessons.find((l) => l.lessonNumber === lessonNumber);
  if (!lesson) return;
  const progress = readProgress();
  for (const pt of lesson.points) {
    if (mastered) progress[pt.id] = true;
    else delete progress[pt.id];
  }
  writeProgress(progress);
}
