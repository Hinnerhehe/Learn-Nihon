import { QuizCard } from '../types';
import { normalizeJapanese, normalizeToHiragana } from './japanese';
import { getVocabTtsText, sanitizeJapaneseForTts } from './speech';

export interface WordChoiceOption {
  cardId: string;
  vocab_jp: string;
  reading: string;
  vocab_meaning_vi: string;
  isCorrect: boolean;
}

export interface DictationSentenceVariant {
  example_jp: string;
  example_reading: string;
  example_vi: string;
  ttsText: string;
  otherExamples: Array<{
    example_jp: string;
    example_reading: string;
    example_vi: string;
  }>;
}

const KATAKANA_ONLY_RE = /^[\u30a0-\u30ffー・\s]+$/;

function getNormalizedReadingKey(card: QuizCard): string {
  const raw = sanitizeJapaneseForTts(card.reading || card.vocab_jp);
  return normalizeToHiragana(raw);
}

function getNormalizedVocabKey(card: QuizCard): string {
  const raw = sanitizeJapaneseForTts(card.vocab_jp);
  return normalizeJapanese(raw);
}

/** Deterministic-friendly Fisher-Yates shuffle */
function shuffleWithRandom<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Score how plausible a distractor card is for a listening word-choice question.
 * Prefers same word pattern (masu-verbs, i-adjectives, Katakana loanwords, similar reading length)
 * plus a random jitter so re-runs don't always show the exact same 3 distractors.
 */
function scoreDistractor(target: QuizCard, candidate: QuizCard, rng: () => number): number {
  let score = rng() * 2.2;

  const tVocab = sanitizeJapaneseForTts(target.vocab_jp);
  const cVocab = sanitizeJapaneseForTts(candidate.vocab_jp);
  const tRead = getNormalizedReadingKey(target);
  const cRead = getNormalizedReadingKey(candidate);

  // Same polite verb ending (～ます / ～します)
  if (tVocab.endsWith('します') && cVocab.endsWith('します')) {
    score += 3;
  } else if (tVocab.endsWith('ます') && cVocab.endsWith('ます')) {
    score += 2.5;
  }

  // Both Katakana loanwords
  if (KATAKANA_ONLY_RE.test(tVocab) && KATAKANA_ONLY_RE.test(cVocab)) {
    score += 3;
  }

  // Both suffix/prefix markers
  const tAffix = /^[~～〜]|[~～〜]$/.test(target.vocab_jp.trim());
  const cAffix = /^[~～〜]|[~～〜]$/.test(candidate.vocab_jp.trim());
  if (tAffix && cAffix) {
    score += 2.5;
  }

  // Similar syllable/kana length makes listening discrimination sharper
  const lenDiff = Math.abs(tRead.length - cRead.length);
  if (lenDiff <= 1) score += 2;
  else if (lenDiff <= 2) score += 1;

  // Shared starting kana adds gentle listening challenge
  if (tRead.length > 0 && cRead.length > 0 && tRead[0] === cRead[0]) {
    score += 1.2;
  }

  return score;
}

/**
 * Build up to `count` (default 4) unique choices from the same lesson deck.
 * Guarantees no two options share the exact same pronunciation (`reading`) or surface (`vocab_jp`),
 * avoiding ambiguous listening questions.
 */
export function buildWordChoices(
  target: QuizCard,
  deckCards: QuizCard[],
  count = 4,
  rng: () => number = Math.random,
): WordChoiceOption[] {
  const targetVocabKey = getNormalizedVocabKey(target);
  const targetReadKey = getNormalizedReadingKey(target);
  const targetMeaningKey = target.vocab_meaning_vi.trim().toLowerCase();

  const seenVocab = new Set<string>([targetVocabKey]);
  const seenRead = new Set<string>([targetReadKey]);
  const seenMeaning = new Set<string>(targetMeaningKey ? [targetMeaningKey] : []);

  // First pass: strictly unique vocab, reading, AND Vietnamese meaning
  const strictPool: QuizCard[] = [];
  // Fallback pass: unique vocab & reading (in case a tiny deck has overlapping Vietnamese meanings)
  const relaxedPool: QuizCard[] = [];

  for (const card of deckCards) {
    if (card.id === target.id) continue;
    const vKey = getNormalizedVocabKey(card);
    const rKey = getNormalizedReadingKey(card);
    if (!vKey || seenVocab.has(vKey) || (rKey && seenRead.has(rKey))) {
      continue;
    }
    const mKey = card.vocab_meaning_vi.trim().toLowerCase();
    if (mKey && seenMeaning.has(mKey)) {
      relaxedPool.push(card);
      continue;
    }
    seenVocab.add(vKey);
    if (rKey) seenRead.add(rKey);
    if (mKey) seenMeaning.add(mKey);
    strictPool.push(card);
  }

  const scoredStrict = strictPool
    .map((card) => ({ card, score: scoreDistractor(target, card, rng) }))
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.card);

  const needed = Math.max(0, count - 1);
  const picked: QuizCard[] = scoredStrict.slice(0, needed);

  if (picked.length < needed) {
    const scoredRelaxed = relaxedPool
      .filter((c) => {
        const vKey = getNormalizedVocabKey(c);
        const rKey = getNormalizedReadingKey(c);
        return !picked.some(
          (p) => getNormalizedVocabKey(p) === vKey || (rKey && getNormalizedReadingKey(p) === rKey),
        );
      })
      .map((card) => ({ card, score: scoreDistractor(target, card, rng) }))
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.card);

    picked.push(...scoredRelaxed.slice(0, needed - picked.length));
  }

  const options: WordChoiceOption[] = [
    {
      cardId: target.id,
      vocab_jp: target.vocab_jp,
      reading: target.reading,
      vocab_meaning_vi: target.vocab_meaning_vi,
      isCorrect: true,
    },
    ...picked.map((card) => ({
      cardId: card.id,
      vocab_jp: card.vocab_jp,
      reading: card.reading,
      vocab_meaning_vi: card.vocab_meaning_vi,
      isCorrect: false,
    })),
  ];

  return shuffleWithRandom(options, rng);
}

/** Remove dialogue speaker prefixes like `A「...」 B「...」` so TTS & dictation only include spoken lines */
function stripSpeakerLabels(text: string): string {
  return text.replace(/(?:^|\s)[A-ZＡ-Ｚ](?=「)/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Check if a card has a real Japanese example sentence suitable for sentence dictation */
export function hasValidDictationSentence(card: QuizCard): boolean {
  const cleaned = normalizeJapanese(stripSpeakerLabels(card.example_jp)).replace(/[-—–_]+/g, '');
  return cleaned.length >= 2;
}

/**
 * Normalize a card's example sentence for dictation & listening:
 * - Splits cards that store 2 example sentences separated by " / " so TTS never reads "slash".
 * - Strips dialogue speaker labels like `A「...」 B「...」` so learners don't have to guess Latin labels.
 */
export function normalizeDictationCard(
  card: QuizCard,
  variantIndex = 0,
): DictationSentenceVariant {
  const rawJp = stripSpeakerLabels(card.example_jp.trim());
  const rawRd = stripSpeakerLabels(card.example_reading.trim());
  const rawVi = card.example_vi.trim();

  const jpParts = rawJp
    .split(/\s+\/\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (jpParts.length <= 1) {
    return {
      example_jp: rawJp,
      example_reading: rawRd,
      example_vi: rawVi,
      ttsText: sanitizeJapaneseForTts(rawJp),
      otherExamples: [],
    };
  }

  const rdParts = rawRd
    .split(/\s+\/\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const viParts = rawVi
    .split(/\s+\/\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const safeIdx = ((variantIndex % jpParts.length) + jpParts.length) % jpParts.length;
  const chosenJp = jpParts[safeIdx];
  const chosenRd = rdParts.length === jpParts.length ? rdParts[safeIdx] : rawRd;
  const chosenVi = viParts.length === jpParts.length ? viParts[safeIdx] : rawVi;

  const otherExamples = jpParts
    .map((jp, idx) => ({
      idx,
      example_jp: jp,
      example_reading: rdParts.length === jpParts.length ? rdParts[idx] : '',
      example_vi: viParts.length === jpParts.length ? viParts[idx] : '',
    }))
    .filter((entry) => entry.idx !== safeIdx)
    .map(({ example_jp, example_reading, example_vi }) => ({
      example_jp,
      example_reading,
      example_vi,
    }));

  return {
    example_jp: chosenJp,
    example_reading: chosenRd,
    example_vi: chosenVi,
    ttsText: sanitizeJapaneseForTts(chosenJp),
    otherExamples,
  };
}

/** Return the exact TTS prompt string for word-choice listening (either isolated vocab or example sentence) */
export function getWordChoiceTtsText(card: QuizCard, audioSource: 'vocab' | 'sentence'): string {
  if (audioSource === 'sentence') {
    return normalizeDictationCard(card).ttsText;
  }
  return getVocabTtsText(card.vocab_jp, card.reading);
}
