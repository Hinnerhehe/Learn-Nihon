import {
  ArrowLeft,
  BookOpenText,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleCheckBig,
  Eye,
  EyeOff,
  Keyboard,
  Layers,
  RotateCcw,
  Shuffle,
  Volume2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KanjiItem, KanjiStudyBatch } from '../types';
import {
  compareJapaneseAnswer,
  convertRomajiAtCaret,
  finalizeRomajiInput,
  getSavedRomajiIme,
  setSavedRomajiIme,
} from '../utils/japanese';
import {
  getSavedRate,
  getSavedVoice,
  setSavedRate,
  setSavedVoice,
  speakJapanese,
  stopJapaneseAudio,
  TtsRate,
  TtsVoice,
} from '../utils/speech';
import { playSoftMiss, playSuccessChime } from '../utils/focusAudio';
import { FocusBar } from './FocusBar';

export type KanjiStudyMode = 'flashcard' | 'compound' | 'quiz' | 'sentence';

interface KanjiStudyProps {
  batch: KanjiStudyBatch;
  initialMode?: KanjiStudyMode;
  focusMode: boolean;
  onToggleFocusMode: () => void;
  todayReviews?: number;
  dailyGoal?: number;
  todayGoalMet?: boolean;
  onBack: () => void;
  onRecordReview: (kanji: string, result: 'known' | 'forgot') => Promise<void>;
  onResetProgress: (lessonIds: string[]) => Promise<void>;
}

type FilterMode = 'all' | 'unmastered';

interface CompoundTask {
  key: string;
  word: string;
  reading: string;
  parent: KanjiItem;
}

interface SentenceTask {
  key: string;
  parent: KanjiItem;
  targetWord: string;
  targetReading: string;
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Find the best compound/word containing `item.kanji` inside `item.exampleJp` */
function pickSentenceTarget(item: KanjiItem): { targetWord: string; targetReading: string } {
  // Prefer longest compound that appears verbatim in exampleJp
  const sorted = [...item.compounds].sort((a, b) => b.word.length - a.word.length);
  for (const c of sorted) {
    if (c.word && item.exampleJp.includes(c.word)) {
      return { targetWord: c.word, targetReading: c.reading };
    }
  }
  // Fallback: match the Kanji char itself (plus trailing hiragana okurigana if simple)
  const fallbackRead = item.kunyomi[0] || item.onyomi[0] || '';
  return { targetWord: item.kanji, targetReading: fallbackRead };
}

export function KanjiStudy({
  batch,
  initialMode = 'flashcard',
  focusMode,
  onToggleFocusMode,
  todayReviews,
  dailyGoal,
  todayGoalMet,
  onBack,
  onRecordReview,
  onResetProgress,
}: KanjiStudyProps) {
  const [combo, setCombo] = useState(0);
  const [mode, setMode] = useState<KanjiStudyMode>(initialMode);
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [shuffled, setShuffled] = useState(false);
  const [showFurigana, setShowFurigana] = useState(true);
  const [voice, setVoice] = useState<TtsVoice>(() => getSavedVoice());
  const [speechRate, setSpeechRate] = useState<TtsRate>(() => getSavedRate());
  const [romajiIme, setRomajiIme] = useState<boolean>(() => getSavedRomajiIme());

  const [currentIdx, setCurrentIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [grading, setGrading] = useState(false);
  const [sessionGrades, setSessionGrades] = useState<Record<string, 'known' | 'forgot'>>({});
  const [orderSeed, setOrderSeed] = useState(0);

  // Typing input state (Compound & Sentence modes)
  const [typedAnswer, setTypedAnswer] = useState('');
  const isComposingRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const [checkResult, setCheckResult] = useState<{
    exact: boolean;
    similarity: number;
  } | null>(null);

  // 4-choice Quiz state
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);

  const headingTitle = useMemo(() => {
    if (batch.lessons.length === 1) return batch.lessons[0].title;
    if (batch.lessons.length === 24) return 'Kanji N4 · Toàn bộ 24 bài';
    const nums = batch.lessons.map((l) => l.lessonNumber);
    return `Kanji N4 · ${batch.lessons.length} bài (Bài ${nums[0]}–${nums[nums.length - 1]})`;
  }, [batch.lessons]);

  const filteredItems = useMemo(() => {
    const base =
      filterMode === 'unmastered'
        ? batch.items.filter((k) => k.status !== 'mastered')
        : batch.items;
    return shuffled ? shuffleArray(base) : base;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batch.items, filterMode, shuffled, orderSeed]);

  const compoundTasks = useMemo<CompoundTask[]>(() => {
    const list: CompoundTask[] = [];
    for (const item of filteredItems) {
      for (const comp of item.compounds) {
        if (!comp.word || !comp.reading) continue;
        list.push({
          key: `${item.kanji}::${comp.word}`,
          word: comp.word,
          reading: comp.reading,
          parent: item,
        });
      }
    }
    return shuffled ? shuffleArray(list) : list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredItems, shuffled, orderSeed]);

  const sentenceTasks = useMemo<SentenceTask[]>(() => {
    const list: SentenceTask[] = [];
    for (const item of filteredItems) {
      if (!item.exampleJp) continue;
      const { targetWord, targetReading } = pickSentenceTarget(item);
      if (!targetReading) continue;
      list.push({
        key: `${item.kanji}::sent`,
        parent: item,
        targetWord,
        targetReading,
      });
    }
    return shuffled ? shuffleArray(list) : list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredItems, shuffled, orderSeed]);

  const queueLength =
    mode === 'compound'
      ? compoundTasks.length
      : mode === 'sentence'
        ? sentenceTasks.length
        : filteredItems.length;

  const isFinished = queueLength > 0 && currentIdx >= queueLength;

  const currentKanjiItem: KanjiItem | null =
    !isFinished && queueLength > 0
      ? mode === 'compound'
        ? compoundTasks[currentIdx]?.parent ?? null
        : mode === 'sentence'
          ? sentenceTasks[currentIdx]?.parent ?? null
          : filteredItems[currentIdx] ?? null
      : null;

  const currentCompoundTask =
    mode === 'compound' && !isFinished ? compoundTasks[currentIdx] ?? null : null;
  const currentSentenceTask =
    mode === 'sentence' && !isFinished ? sentenceTasks[currentIdx] ?? null : null;

  // Deterministic 4 choices for current Quiz item (prefer same-lesson Kanji!)
  const quizChoices = useMemo(() => {
    if (mode !== 'quiz' || !currentKanjiItem) return [];
    const sameLesson = batch.items
      .filter((k) => k.lessonId === currentKanjiItem.lessonId && k.kanji !== currentKanjiItem.kanji)
      .map((k) => ({ kanji: k.kanji, hanViet: k.hanViet }));
    const otherPool = batch.distractorPool
      .filter(
        (k) =>
          k.kanji !== currentKanjiItem.kanji &&
          !sameLesson.some((s) => s.kanji === k.kanji),
      )
      .map((k) => ({ kanji: k.kanji, hanViet: k.hanViet }));

    const distractors = [...shuffleArray(sameLesson), ...shuffleArray(otherPool)].slice(0, 3);
    return shuffleArray([
      { kanji: currentKanjiItem.kanji, hanViet: currentKanjiItem.hanViet },
      ...distractors,
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, currentKanjiItem?.kanji, currentIdx, orderSeed]);

  const unmasteredCount = useMemo(
    () => batch.items.filter((k) => k.status !== 'mastered').length,
    [batch.items],
  );
  const masteredCount = batch.items.length - unmasteredCount;

  const sessionKnown = useMemo(
    () => Object.values(sessionGrades).filter((g) => g === 'known').length,
    [sessionGrades],
  );
  const sessionForgot = useMemo(
    () => Object.values(sessionGrades).filter((g) => g === 'forgot').length,
    [sessionGrades],
  );

  const resetCardUi = useCallback(() => {
    stopJapaneseAudio();
    setRevealed(false);
    setTypedAnswer('');
    setCheckResult(null);
    setSelectedChoice(null);
  }, []);

  const switchMode = (nextMode: KanjiStudyMode) => {
    setMode(nextMode);
    setCurrentIdx(0);
    setSessionGrades({});
    resetCardUi();
  };

  useEffect(() => {
    if ((mode === 'compound' || mode === 'sentence') && !revealed && currentKanjiItem) {
      inputRef.current?.focus();
    }
  }, [mode, revealed, currentIdx, currentKanjiItem]);

  const goPrev = useCallback(() => {
    if (currentIdx <= 0) return;
    resetCardUi();
    setCurrentIdx((i) => Math.max(0, i - 1));
  }, [currentIdx, resetCardUi]);

  const goNext = useCallback(() => {
    if (currentIdx >= queueLength - 1) return;
    resetCardUi();
    setCurrentIdx((i) => Math.min(queueLength - 1, i + 1));
  }, [currentIdx, queueLength, resetCardUi]);

  const handleGrade = useCallback(
    async (result: 'known' | 'forgot') => {
      if (!currentKanjiItem || grading) return;
      setGrading(true);
      try {
        await onRecordReview(currentKanjiItem.kanji, result);
        if (result === 'known') {
          const nextCombo = combo + 1;
          setCombo(nextCombo);
          playSuccessChime(nextCombo);
        } else {
          setCombo(0);
          playSoftMiss();
        }
        const key =
          mode === 'compound'
            ? currentCompoundTask?.key ?? currentKanjiItem.kanji
            : mode === 'sentence'
              ? currentSentenceTask?.key ?? currentKanjiItem.kanji
              : currentKanjiItem.kanji;
        setSessionGrades((prev) => ({ ...prev, [key]: result }));
        resetCardUi();
        setCurrentIdx((i) => i + 1);
      } finally {
        setGrading(false);
      }
    },
    [currentKanjiItem, currentCompoundTask, currentSentenceTask, grading, mode, onRecordReview, resetCardUi, combo],
  );

  const handleTypingChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (!romajiIme || isComposingRef.current) {
      setTypedAnswer(raw);
      return;
    }
    const caret = e.target.selectionStart;
    const { value, nextCaret } = convertRomajiAtCaret(raw, caret);
    setTypedAnswer(value);
    requestAnimationFrame(() => {
      if (inputRef.current && document.activeElement === inputRef.current) {
        inputRef.current.setSelectionRange(nextCaret, nextCaret);
      }
    });
  };

  const handleTypingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentKanjiItem) return;
    const finalTyped = romajiIme ? finalizeRomajiInput(typedAnswer) : typedAnswer;
    if (finalTyped !== typedAnswer) setTypedAnswer(finalTyped);

    if (mode === 'compound' && currentCompoundTask) {
      const res = compareJapaneseAnswer(finalTyped, currentCompoundTask.reading, currentCompoundTask.word);
      setCheckResult({ exact: res.exact, similarity: res.similarity });
      setRevealed(true);
      void speakJapanese(currentCompoundTask.word, { rate: speechRate, voice });
    } else if (mode === 'sentence' && currentSentenceTask) {
      const res = compareJapaneseAnswer(
        finalTyped,
        currentSentenceTask.targetReading,
        currentSentenceTask.targetWord,
      );
      setCheckResult({ exact: res.exact, similarity: res.similarity });
      setRevealed(true);
      void speakJapanese(currentSentenceTask.parent.exampleJp, { rate: speechRate, voice });
    }
  };

  const handleSelectQuizChoice = useCallback(
    (kanjiChoice: string) => {
      if (!currentKanjiItem || selectedChoice !== null) return;
      setSelectedChoice(kanjiChoice);
      setRevealed(true);
      const isRight = kanjiChoice === currentKanjiItem.kanji;
      void onRecordReview(currentKanjiItem.kanji, isRight ? 'known' : 'forgot');
      setSessionGrades((prev) => ({
        ...prev,
        [currentKanjiItem.kanji]: isRight ? 'known' : 'forgot',
      }));
      if (currentKanjiItem.exampleJp) {
        void speakJapanese(currentKanjiItem.exampleJp, { rate: speechRate, voice });
      }
    },
    [currentKanjiItem, selectedChoice, onRecordReview, speechRate, voice],
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      if (inInput) return;

      if (e.key === 'ArrowLeft') {
        if (currentIdx > 0) {
          e.preventDefault();
          goPrev();
        }
      } else if (e.key === 'ArrowRight') {
        if (!isFinished && currentIdx < queueLength - 1) {
          e.preventDefault();
          goNext();
        }
      } else if (e.code === 'Space') {
        if (!currentKanjiItem || isFinished) return;
        if (mode === 'quiz' && revealed) {
          e.preventDefault();
          resetCardUi();
          setCurrentIdx((i) => i + 1);
          return;
        }
        if (mode === 'flashcard') {
          e.preventDefault();
          setRevealed((r) => !r);
        }
      } else if (mode === 'quiz' && !revealed && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (quizChoices[idx]) {
          e.preventDefault();
          handleSelectQuizChoice(quizChoices[idx].kanji);
        }
      } else if (e.key === '1' && revealed && mode !== 'quiz' && currentKanjiItem) {
        e.preventDefault();
        void handleGrade('forgot');
      } else if (e.key === '2' && revealed && mode !== 'quiz' && currentKanjiItem) {
        e.preventDefault();
        void handleGrade('known');
      } else if ((e.key === 'r' || e.key === 'R') && currentKanjiItem) {
        e.preventDefault();
        const textToSpeak =
          mode === 'compound' && currentCompoundTask
            ? currentCompoundTask.word
            : currentKanjiItem.exampleJp || currentKanjiItem.compounds[0]?.word || currentKanjiItem.kanji;
        void speakJapanese(textToSpeak, { rate: speechRate, voice });
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        setShowFurigana((v) => !v);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    currentIdx,
    queueLength,
    isFinished,
    mode,
    revealed,
    currentKanjiItem,
    currentCompoundTask,
    quizChoices,
    goPrev,
    goNext,
    handleGrade,
    handleSelectQuizChoice,
    resetCardUi,
    speechRate,
    voice,
  ]);

  const progressPct =
    queueLength > 0 ? Math.min(100, Math.round((currentIdx / queueLength) * 100)) : 0;

  const renderAudioControls = (speakText: string) => (
    <div className="flex flex-wrap items-center gap-1.5">
      <div className="inline-flex overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface)] text-[11.5px]">
        <button
          type="button"
          onClick={() => {
            setVoice('nanami');
            setSavedVoice('nanami');
            void speakJapanese(speakText, { rate: speechRate, voice: 'nanami' });
          }}
          className={`px-2 py-1 ${
            voice === 'nanami'
              ? 'bg-[var(--nav-active)] font-medium text-[var(--ink)]'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
          }`}
        >
          Nữ
        </button>
        <button
          type="button"
          onClick={() => {
            setVoice('keita');
            setSavedVoice('keita');
            void speakJapanese(speakText, { rate: speechRate, voice: 'keita' });
          }}
          className={`border-l border-[var(--border)] px-2 py-1 ${
            voice === 'keita'
              ? 'bg-[var(--nav-active)] font-medium text-[var(--ink)]'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
          }`}
        >
          Nam
        </button>
      </div>

      <div className="num inline-flex overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface)] text-[11.5px]">
        {([0.75, 1.0, 1.2] as TtsRate[]).map((r, i) => (
          <button
            key={r}
            type="button"
            onClick={() => {
              setSpeechRate(r);
              setSavedRate(r);
              void speakJapanese(speakText, { rate: r, voice });
            }}
            className={`${i > 0 ? 'border-l border-[var(--border)] ' : ''}px-2 py-1 ${
              speechRate === r
                ? 'bg-[var(--nav-active)] font-medium text-[var(--ink)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            {r}x
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => void speakJapanese(speakText, { rate: speechRate, voice })}
        className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[12px] font-medium text-[var(--ink)] hover:bg-[var(--ground)]"
      >
        <Volume2 className="h-3.5 w-3.5" />
        <span>Nghe</span>
      </button>
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-[860px]">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={() => {
              stopJapaneseAudio();
              onBack();
            }}
            className="inline-flex items-center gap-1 text-[12.5px] text-[var(--ink-muted)] hover:text-[var(--ink)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Danh sách 24 bài Kanji N4</span>
          </button>
          <h1 className="mt-1 text-[20px] font-semibold tracking-tight text-[var(--ink)]">
            {headingTitle}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => {
            if (window.confirm('Đặt lại trạng thái đã thuộc của các bài Kanji đang mở?')) {
              void onResetProgress(batch.lessons.map((l) => l.id)).then(() => {
                setCurrentIdx(0);
                setSessionGrades({});
                resetCardUi();
              });
            }
          }}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[12.5px] text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Học lại từ đầu</span>
        </button>
      </div>

      {/* Focus Mode + Sprint Timer + Ambient Audio Bar */}
      <div className="mt-3">
        <FocusBar
          focusMode={focusMode}
          onToggleFocusMode={onToggleFocusMode}
          combo={combo}
          todayReviews={todayReviews}
          dailyGoal={dailyGoal}
          todayGoalMet={todayGoalMet}
          defaultSprintMinutes={10}
        />
      </div>

      {/* Mode tabs + filter toolbar */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-y border-[var(--border)] py-2.5">
        <div className="inline-flex flex-wrap rounded-lg bg-[var(--ground)] p-0.5">
          {(
            [
              { id: 'flashcard', label: 'Thẻ Kanji', icon: Layers },
              { id: 'compound', label: 'Đọc từ ghép', icon: Keyboard },
              { id: 'quiz', label: 'Chọn Kanji', icon: CircleCheckBig },
              { id: 'sentence', label: 'Đọc trong câu', icon: BookOpenText },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchMode(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12.5px] font-medium transition-colors ${
                  mode === tab.id
                    ? 'bg-[var(--surface)] text-[var(--ink)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
          <div className="inline-flex overflow-hidden rounded-lg border border-[var(--border)]">
            <button
              type="button"
              onClick={() => {
                setFilterMode('all');
                setCurrentIdx(0);
                resetCardUi();
              }}
              className={`px-2.5 py-1 ${
                filterMode === 'all'
                  ? 'bg-[var(--nav-active)] font-medium text-[var(--ink)]'
                  : 'bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              Tất cả ({batch.items.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setFilterMode('unmastered');
                setCurrentIdx(0);
                resetCardUi();
              }}
              className={`border-l border-[var(--border)] px-2.5 py-1 ${
                filterMode === 'unmastered'
                  ? 'bg-[var(--nav-active)] font-medium text-[var(--ink)]'
                  : 'bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              Chưa thuộc ({unmasteredCount})
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setShuffled((s) => !s);
              setOrderSeed((n) => n + 1);
              setCurrentIdx(0);
              resetCardUi();
            }}
            className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2.5 ${
              shuffled
                ? 'border-[var(--ink)] bg-[var(--surface-subtle)] font-medium text-[var(--ink)]'
                : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            <Shuffle className="h-3.5 w-3.5" />
            <span>Xáo trộn</span>
          </button>

          <button
            type="button"
            onClick={() => setShowFurigana((v) => !v)}
            className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2.5 ${
              showFurigana
                ? 'border-[var(--ink)] bg-[var(--surface-subtle)] font-medium text-[var(--ink)]'
                : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            {showFurigana ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            <span>Furigana</span>
          </button>
        </div>
      </div>

      {/* Progress line */}
      <div className="mt-4">
        <div className="flex items-center justify-between text-[12px] text-[var(--ink-muted)]">
          <span className="num">
            {queueLength === 0
              ? '0 / 0 câu'
              : `Câu ${Math.min(currentIdx + 1, queueLength)} / ${queueLength}`}
          </span>
          <span className="num">
            Đã thuộc Kanji: {masteredCount}/{batch.items.length}
          </span>
        </div>
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--nav-active)]">
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Workspace */}
      <div className="mt-6">
        {queueLength === 0 ? (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-6 py-12 text-center">
            <h2 className="text-[16px] font-semibold text-[var(--ink)]">
              Không còn chữ Kanji chưa thuộc trong nhóm này
            </h2>
            <p className="mt-1 text-[13.5px] text-[var(--ink-muted)]">
              Bạn đã đánh dấu thuộc toàn bộ {batch.items.length} chữ Kanji.
            </p>
            <button
              type="button"
              onClick={() => {
                setFilterMode('all');
                setCurrentIdx(0);
              }}
              className="mt-4 inline-flex h-9 items-center rounded-lg bg-[var(--accent)] px-4 text-[13.5px] font-medium text-white hover:bg-[var(--accent-hover)]"
            >
              Ôn lại toàn bộ
            </button>
          </div>
        ) : isFinished ? (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-6 py-10">
            <div className="text-[12px] font-medium uppercase tracking-wider text-[var(--ink-faint)]">
              Hoàn thành lượt luyện Kanji
            </div>
            <h2 className="mt-1 text-[22px] font-semibold text-[var(--ink)]">
              Đã hoàn tất {queueLength} câu trong chế độ này
            </h2>

            <div className="mt-5 grid grid-cols-2 border-y border-[var(--border)] sm:grid-cols-3">
              <div className="border-r border-[var(--border)] py-3.5 pr-4">
                <div className="text-[12px] text-[var(--ink-muted)]">Đúng / Đã thuộc</div>
                <div className="num mt-1 text-[24px] text-[var(--positive)]">
                  {sessionKnown}
                </div>
              </div>
              <div className="py-3.5 px-4 sm:border-r sm:border-[var(--border)]">
                <div className="text-[12px] text-[var(--ink-muted)]">Cần ôn lại</div>
                <div className="num mt-1 text-[24px] text-[var(--negative)]">
                  {sessionForgot}
                </div>
              </div>
              <div className="col-span-2 border-t border-[var(--border)] py-3.5 sm:col-span-1 sm:border-t-0 sm:pl-4">
                <div className="text-[12px] text-[var(--ink-muted)]">Kanji đã thuộc</div>
                <div className="num mt-1 text-[24px] text-[var(--ink)]">
                  {masteredCount}/{batch.items.length}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={goPrev}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-[13.5px] font-medium text-[var(--ink)] hover:bg-[var(--ground)]"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Quay lại câu cuối</span>
              </button>
              {mode === 'flashcard' && (
                <button
                  type="button"
                  onClick={() => switchMode('compound')}
                  className="inline-flex h-9 items-center rounded-lg bg-[var(--accent)] px-4 text-[13.5px] font-medium text-white hover:bg-[var(--accent-hover)]"
                >
                  Chuyển sang Đọc từ ghép
                </button>
              )}
              {mode === 'compound' && (
                <button
                  type="button"
                  onClick={() => switchMode('quiz')}
                  className="inline-flex h-9 items-center rounded-lg bg-[var(--accent)] px-4 text-[13.5px] font-medium text-white hover:bg-[var(--accent-hover)]"
                >
                  Chuyển sang Chọn Kanji
                </button>
              )}
              {mode === 'quiz' && (
                <button
                  type="button"
                  onClick={() => switchMode('sentence')}
                  className="inline-flex h-9 items-center rounded-lg bg-[var(--accent)] px-4 text-[13.5px] font-medium text-white hover:bg-[var(--accent-hover)]"
                >
                  Chuyển sang Đọc trong câu
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setCurrentIdx(0);
                  setSessionGrades({});
                  resetCardUi();
                }}
                className="inline-flex h-9 items-center rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-4 text-[13.5px] font-medium text-[var(--ink)] hover:bg-[var(--ground)]"
              >
                Làm lại lượt này
              </button>
            </div>
          </div>
        ) : currentKanjiItem ? (
          <div>
            <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
              {/* ==================== MODE 1: KANJI FLASHCARD ==================== */}
              {mode === 'flashcard' && (
                <>
                  <div className="px-6 py-7 sm:px-9 sm:py-8">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11.5px] font-medium uppercase tracking-wider text-[var(--ink-faint)]">
                        {currentKanjiItem.lessonTitle} · Chữ số {currentKanjiItem.order}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 text-[11.5px] font-medium ${
                          currentKanjiItem.status === 'mastered'
                            ? 'bg-[var(--positive-tint)] text-[var(--positive)]'
                            : currentKanjiItem.status === 'learning'
                              ? 'bg-[var(--accent-tint)] text-[var(--accent)]'
                              : 'bg-[var(--ground)] text-[var(--ink-muted)]'
                        }`}
                      >
                        {currentKanjiItem.status === 'mastered'
                          ? 'Đã thuộc'
                          : currentKanjiItem.status === 'learning'
                            ? 'Cần ôn lại'
                            : 'Chữ mới'}
                      </span>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center gap-6">
                      <div className="font-jp flex h-[112px] w-[112px] items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] text-[68px] font-semibold leading-none text-[var(--ink)]">
                        {currentKanjiItem.kanji}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] text-[var(--ink-muted)]">
                          Nhớ âm Hán Việt, cách đọc On/Kun và các từ ghép chứa chữ này rồi lật thẻ.
                        </div>
                        {currentKanjiItem.compounds.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {currentKanjiItem.compounds.map((c) => (
                              <span
                                key={c.word}
                                className="font-jp rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[15px] text-[var(--ink)]"
                              >
                                {c.word}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {revealed && (
                    <div className="border-t border-[var(--border)] bg-[var(--surface-subtle)] px-6 py-6 sm:px-9 sm:py-7">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-baseline gap-3">
                          <span className="rounded border border-[var(--accent-border)] bg-[var(--accent-tint)] px-2.5 py-0.5 text-[16px] font-bold tracking-wide text-[var(--accent)]">
                            {currentKanjiItem.hanViet || '—'}
                          </span>
                          <span className="text-[13.5px] text-[var(--ink-muted)]">
                            <strong className="font-medium text-[var(--ink)]">ON:</strong>{' '}
                            <span className="font-jp">
                              {currentKanjiItem.onyomi.length > 0
                                ? currentKanjiItem.onyomi.join(' ・ ')
                                : '—'}
                            </span>
                          </span>
                          <span className="text-[13.5px] text-[var(--ink-muted)]">
                            <strong className="font-medium text-[var(--ink)]">KUN:</strong>{' '}
                            <span className="font-jp">
                              {currentKanjiItem.kunyomi.length > 0
                                ? currentKanjiItem.kunyomi.join(' ・ ')
                                : '—'}
                            </span>
                          </span>
                        </div>
                        {renderAudioControls(
                          currentKanjiItem.exampleJp ||
                            currentKanjiItem.compounds[0]?.word ||
                            currentKanjiItem.kanji,
                        )}
                      </div>

                      {currentKanjiItem.mnemonic && (
                        <div className="mt-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-[14px] text-[var(--ink)]">
                          <span className="text-[12px] font-medium uppercase tracking-wider text-[var(--ink-faint)]">
                            Mẹo nhớ:{' '}
                          </span>
                          <span>{currentKanjiItem.mnemonic}</span>
                        </div>
                      )}

                      {currentKanjiItem.compounds.length > 0 && (
                        <div className="mt-4">
                          <div className="text-[12px] font-medium text-[var(--ink-faint)]">
                            Từ ghép trong bài (bấm để nghe đọc):
                          </div>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {currentKanjiItem.compounds.map((c) => (
                              <button
                                key={c.word}
                                type="button"
                                onClick={() =>
                                  void speakJapanese(c.word, { rate: speechRate, voice })
                                }
                                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-left hover:border-[var(--ink)]"
                              >
                                <span className="font-jp text-[16px] font-medium text-[var(--ink)]">
                                  {c.word}
                                </span>
                                {c.reading && (
                                  <span className="font-jp text-[13px] text-[var(--ink-muted)]">
                                    {c.reading}
                                  </span>
                                )}
                                <Volume2 className="h-3.5 w-3.5 text-[var(--ink-faint)]" />
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {currentKanjiItem.exampleJp && (
                        <div className="mt-5 border-t border-[var(--border)] pt-4">
                          <div className="text-[12px] text-[var(--ink-faint)]">Câu ví dụ trong sách:</div>
                          <p className="font-jp mt-1 text-[20px] font-medium leading-relaxed text-[var(--ink)]">
                            {currentKanjiItem.exampleJp}
                          </p>
                          {showFurigana && currentKanjiItem.exampleReading && (
                            <p className="font-jp mt-1 text-[13.5px] text-[var(--ink-muted)]">
                              {currentKanjiItem.exampleReading}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* ==================== MODE 2: COMPOUND WORD READING ==================== */}
              {mode === 'compound' && currentCompoundTask && (
                <>
                  <div className="px-6 py-7 sm:px-9 sm:py-8">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11.5px] font-medium uppercase tracking-wider text-[var(--ink-faint)]">
                        Đọc từ ghép · {currentKanjiItem.lessonTitle}
                      </span>
                      <span className="text-[12px] text-[var(--ink-muted)]">
                        Chữ gốc: <strong className="font-jp text-[var(--ink)]">{currentKanjiItem.kanji}</strong> ({currentKanjiItem.hanViet})
                      </span>
                    </div>

                    <div className="mt-6 text-center">
                      <div className="font-jp text-[44px] font-semibold tracking-wide text-[var(--ink)] sm:text-[52px]">
                        {currentCompoundTask.word}
                      </div>
                      <div className="mt-1.5 text-[13px] text-[var(--ink-faint)]">
                        Gõ cách đọc Hiragana của từ ghép trên
                      </div>
                    </div>

                    <form onSubmit={handleTypingSubmit} className="mt-6">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                        <span className="text-[var(--ink-faint)]">
                          {romajiIme
                            ? 'Gõ bàn phím thường (VD: kaji → かじ · ooya → おおや)'
                            : 'Đang dùng IME của máy'}
                        </span>
                        <div className="inline-flex overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface)] text-[11.5px]">
                          <button
                            type="button"
                            onClick={() => {
                              setRomajiIme(true);
                              setSavedRomajiIme(true);
                              inputRef.current?.focus();
                            }}
                            className={`px-2 py-0.5 ${
                              romajiIme
                                ? 'bg-[var(--nav-active)] font-medium text-[var(--ink)]'
                                : 'text-[var(--ink-muted)]'
                            }`}
                          >
                            Romaji → あ/ア
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRomajiIme(false);
                              setSavedRomajiIme(false);
                              inputRef.current?.focus();
                            }}
                            className={`border-l border-[var(--border)] px-2 py-0.5 ${
                              !romajiIme
                                ? 'bg-[var(--nav-active)] font-medium text-[var(--ink)]'
                                : 'text-[var(--ink-muted)]'
                            }`}
                          >
                            IME máy
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          ref={inputRef}
                          type="text"
                          lang="ja"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          value={typedAnswer}
                          onChange={handleTypingChange}
                          onCompositionStart={() => {
                            isComposingRef.current = true;
                          }}
                          onCompositionEnd={(e) => {
                            isComposingRef.current = false;
                            if (romajiIme) {
                              const { value, nextCaret } = convertRomajiAtCaret(
                                e.currentTarget.value,
                                e.currentTarget.selectionStart,
                              );
                              setTypedAnswer(value);
                              requestAnimationFrame(() => {
                                if (inputRef.current && document.activeElement === inputRef.current) {
                                  inputRef.current.setSelectionRange(nextCaret, nextCaret);
                                }
                              });
                            }
                          }}
                          placeholder="Gõ cách đọc bằng bàn phím thường..."
                          className="font-jp h-10 flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3.5 text-[16px] text-[var(--ink)] placeholder:font-sans placeholder:text-[13.5px] placeholder:text-[var(--ink-faint)] focus:border-[var(--ink)] focus:bg-[var(--surface)] focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="h-10 shrink-0 rounded-lg bg-[var(--ink)] px-5 text-[13.5px] font-medium text-white hover:bg-[#33312b]"
                        >
                          Kiểm tra
                        </button>
                      </div>

                      {checkResult && (
                        <div
                          className={`mt-3 rounded-lg border px-3.5 py-2 text-[13px] ${
                            checkResult.exact
                              ? 'border-[#b7dfc8] bg-[var(--positive-tint)] text-[var(--positive)]'
                              : 'border-[#e7c5c2] bg-[var(--accent-tint)] text-[var(--accent)]'
                          }`}
                        >
                          {checkResult.exact
                            ? 'Chính xác!'
                            : `Chưa khớp (độ giống ${Math.round(checkResult.similarity * 100)}%) — xem đáp án bên dưới.`}
                        </div>
                      )}
                    </form>
                  </div>

                  {revealed && (
                    <div className="border-t border-[var(--border)] bg-[var(--surface-subtle)] px-6 py-6 sm:px-9">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-[12px] text-[var(--ink-faint)]">Đáp án cách đọc:</div>
                          <div className="font-jp mt-1 text-[26px] font-semibold text-[var(--ink)]">
                            {currentCompoundTask.reading}
                          </div>
                        </div>
                        {renderAudioControls(currentCompoundTask.word)}
                      </div>
                      <div className="mt-3 text-[13.5px] text-[var(--ink-muted)]">
                        <strong className="font-jp text-[var(--ink)]">{currentKanjiItem.kanji}</strong> (
                        {currentKanjiItem.hanViet}) · ON: {currentKanjiItem.onyomi.join('・') || '—'} ·
                        KUN: {currentKanjiItem.kunyomi.join('・') || '—'}
                      </div>
                      {currentKanjiItem.mnemonic && (
                        <div className="mt-1 text-[13px] text-[var(--ink-muted)]">
                          Mẹo nhớ: {currentKanjiItem.mnemonic}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* ==================== MODE 3: 4-CHOICE KANJI RECOGNITION ==================== */}
              {mode === 'quiz' && (
                <div className="px-6 py-7 sm:px-9 sm:py-8">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11.5px] font-medium uppercase tracking-wider text-[var(--ink-faint)]">
                      Chọn đúng chữ Kanji · {currentKanjiItem.lessonTitle}
                    </span>
                    <span className="text-[12px] text-[var(--ink-faint)]">Phím tắt 1–4</span>
                  </div>

                  <div className="mt-5">
                    <div className="flex flex-wrap items-baseline gap-3">
                      <span className="rounded border border-[var(--accent-border)] bg-[var(--accent-tint)] px-3 py-1 text-[20px] font-bold tracking-wide text-[var(--accent)]">
                        {currentKanjiItem.hanViet}
                      </span>
                      <span className="font-jp text-[15px] text-[var(--ink-muted)]">
                        ON: <strong className="text-[var(--ink)]">{currentKanjiItem.onyomi.join('・') || '—'}</strong>
                      </span>
                      <span className="font-jp text-[15px] text-[var(--ink-muted)]">
                        KUN: <strong className="text-[var(--ink)]">{currentKanjiItem.kunyomi.join('・') || '—'}</strong>
                      </span>
                    </div>

                    {currentKanjiItem.mnemonic && (
                      <p className="mt-3 text-[15px] text-[var(--ink)]">
                        Mẹo nhớ: <span className="font-medium">“{currentKanjiItem.mnemonic}”</span>
                      </p>
                    )}

                    {currentKanjiItem.exampleJp && (
                      <p className="font-jp mt-3 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-2.5 text-[18px] text-[var(--ink)]">
                        {currentKanjiItem.exampleJp.replaceAll(currentKanjiItem.kanji, '［ ？ ］')}
                      </p>
                    )}
                  </div>

                  {/* 4 Kanji buttons */}
                  <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {quizChoices.map((choice, idx) => {
                      const isPicked = selectedChoice === choice.kanji;
                      const isCorrect = choice.kanji === currentKanjiItem.kanji;
                      let btnStyle =
                        'border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--ink)]';
                      if (selectedChoice !== null) {
                        if (isCorrect) {
                          btnStyle =
                            'border-[var(--positive)] bg-[var(--positive-tint)] text-[var(--positive)]';
                        } else if (isPicked) {
                          btnStyle =
                            'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--accent)]';
                        } else {
                          btnStyle = 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-faint)] opacity-60';
                        }
                      }

                      return (
                        <button
                          key={choice.kanji}
                          type="button"
                          disabled={selectedChoice !== null}
                          onClick={() => handleSelectQuizChoice(choice.kanji)}
                          className={`relative flex flex-col items-center justify-center rounded-xl border py-5 transition-colors ${btnStyle}`}
                        >
                          <kbd className="num absolute top-2 left-2.5 text-[11px] opacity-60">
                            {idx + 1}
                          </kbd>
                          <span className="font-jp text-[42px] font-semibold leading-none">
                            {choice.kanji}
                          </span>
                          {selectedChoice !== null && (
                            <span className="mt-2 text-[11.5px] font-medium">
                              {choice.hanViet}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {revealed && (
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
                      <div className="font-jp text-[16px] text-[var(--ink)]">
                        {currentKanjiItem.exampleJp}
                        {showFurigana && currentKanjiItem.exampleReading && (
                          <div className="text-[13px] text-[var(--ink-muted)]">
                            {currentKanjiItem.exampleReading}
                          </div>
                        )}
                      </div>
                      {currentKanjiItem.exampleJp && renderAudioControls(currentKanjiItem.exampleJp)}
                    </div>
                  )}
                </div>
              )}

              {/* ==================== MODE 4: READ KANJI IN SENTENCE ==================== */}
              {mode === 'sentence' && currentSentenceTask && (
                <>
                  <div className="px-6 py-7 sm:px-9 sm:py-8">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11.5px] font-medium uppercase tracking-wider text-[var(--ink-faint)]">
                        Đọc Kanji trong câu · {currentKanjiItem.lessonTitle}
                      </span>
                      <span className="text-[12px] text-[var(--ink-muted)]">
                        Từ đang hỏi: <strong className="font-jp text-[var(--accent)]">{currentSentenceTask.targetWord}</strong>
                      </span>
                    </div>

                    {/* Sentence with target word highlighted */}
                    <p className="font-jp mt-5 text-[24px] font-medium leading-relaxed text-[var(--ink)] sm:text-[26px]">
                      {currentSentenceTask.parent.exampleJp
                        .split(currentSentenceTask.targetWord)
                        .map((part, idx, arr) => (
                          <span key={idx}>
                            {part}
                            {idx < arr.length - 1 && (
                              <span className="mx-0.5 rounded bg-[var(--accent-tint)] px-1.5 py-0.5 text-[var(--accent)] underline decoration-[var(--accent)] underline-offset-4">
                                {currentSentenceTask.targetWord}
                              </span>
                            )}
                          </span>
                        ))}
                    </p>

                    <form onSubmit={handleTypingSubmit} className="mt-6">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                        <span className="text-[var(--ink-faint)]">
                          Gõ cách đọc Hiragana của phần gạch chân ({currentSentenceTask.targetWord})
                        </span>
                        <div className="inline-flex overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface)] text-[11.5px]">
                          <button
                            type="button"
                            onClick={() => {
                              setRomajiIme(true);
                              setSavedRomajiIme(true);
                              inputRef.current?.focus();
                            }}
                            className={`px-2 py-0.5 ${
                              romajiIme
                                ? 'bg-[var(--nav-active)] font-medium text-[var(--ink)]'
                                : 'text-[var(--ink-muted)]'
                            }`}
                          >
                            Romaji → あ/ア
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRomajiIme(false);
                              setSavedRomajiIme(false);
                              inputRef.current?.focus();
                            }}
                            className={`border-l border-[var(--border)] px-2 py-0.5 ${
                              !romajiIme
                                ? 'bg-[var(--nav-active)] font-medium text-[var(--ink)]'
                                : 'text-[var(--ink-muted)]'
                            }`}
                          >
                            IME máy
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          ref={inputRef}
                          type="text"
                          lang="ja"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          value={typedAnswer}
                          onChange={handleTypingChange}
                          onCompositionStart={() => {
                            isComposingRef.current = true;
                          }}
                          onCompositionEnd={(e) => {
                            isComposingRef.current = false;
                            if (romajiIme) {
                              const { value, nextCaret } = convertRomajiAtCaret(
                                e.currentTarget.value,
                                e.currentTarget.selectionStart,
                              );
                              setTypedAnswer(value);
                              requestAnimationFrame(() => {
                                if (inputRef.current && document.activeElement === inputRef.current) {
                                  inputRef.current.setSelectionRange(nextCaret, nextCaret);
                                }
                              });
                            }
                          }}
                          placeholder={`Gõ cách đọc của "${currentSentenceTask.targetWord}"...`}
                          className="font-jp h-10 flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3.5 text-[16px] text-[var(--ink)] placeholder:font-sans placeholder:text-[13.5px] placeholder:text-[var(--ink-faint)] focus:border-[var(--ink)] focus:bg-[var(--surface)] focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="h-10 shrink-0 rounded-lg bg-[var(--ink)] px-5 text-[13.5px] font-medium text-white hover:bg-[#33312b]"
                        >
                          Kiểm tra
                        </button>
                      </div>

                      {checkResult && (
                        <div
                          className={`mt-3 rounded-lg border px-3.5 py-2 text-[13px] ${
                            checkResult.exact
                              ? 'border-[#b7dfc8] bg-[var(--positive-tint)] text-[var(--positive)]'
                              : 'border-[#e7c5c2] bg-[var(--accent-tint)] text-[var(--accent)]'
                          }`}
                        >
                          {checkResult.exact
                            ? 'Chính xác!'
                            : `Đáp án là "${currentSentenceTask.targetReading}" (độ khớp ${Math.round(checkResult.similarity * 100)}%).`}
                        </div>
                      )}
                    </form>
                  </div>

                  {revealed && (
                    <div className="border-t border-[var(--border)] bg-[var(--surface-subtle)] px-6 py-6 sm:px-9">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-jp text-[20px] font-semibold text-[var(--ink)]">
                            {currentSentenceTask.targetWord} → {currentSentenceTask.targetReading}
                          </div>
                          {showFurigana && currentKanjiItem.exampleReading && (
                            <p className="font-jp mt-1 text-[14px] text-[var(--ink-muted)]">
                              {currentKanjiItem.exampleReading}
                            </p>
                          )}
                        </div>
                        {renderAudioControls(currentKanjiItem.exampleJp)}
                      </div>

                      <div className="mt-3 text-[13.5px] text-[var(--ink-muted)]">
                        <strong className="font-jp text-[var(--ink)]">{currentKanjiItem.kanji}</strong> (
                        {currentKanjiItem.hanViet}) · {currentKanjiItem.mnemonic}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Bottom action bar */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5">
              <button
                type="button"
                disabled={currentIdx === 0 || grading}
                onClick={goPrev}
                className="inline-flex h-11 items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-[13.5px] font-medium text-[var(--ink)] hover:bg-[var(--ground)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Câu trước</span>
              </button>

              <div className="flex flex-1 flex-wrap items-center justify-center gap-2.5">
                {mode === 'quiz' ? (
                  revealed ? (
                    <button
                      type="button"
                      onClick={() => {
                        resetCardUi();
                        setCurrentIdx((i) => i + 1);
                      }}
                      className="inline-flex h-11 min-w-[200px] items-center justify-center gap-2 rounded-[8px] bg-[var(--primary)] px-6 text-[14px] font-medium text-white hover:bg-[var(--primary-hover)]"
                    >
                      <span>Câu tiếp theo</span>
                      <kbd className="num rounded bg-white/15 px-1.5 py-0.5 text-[11px]">
                        Space
                      </kbd>
                    </button>
                  ) : (
                    <span className="text-[13px] text-[var(--ink-muted)]">
                      Chọn 1 trong 4 chữ Kanji phía trên (hoặc nhấn phím 1–4)
                    </span>
                  )
                ) : !revealed ? (
                  <button
                    type="button"
                    onClick={() => {
                      setRevealed(true);
                      const speakText =
                        mode === 'compound' && currentCompoundTask
                          ? currentCompoundTask.word
                          : currentKanjiItem.exampleJp || currentKanjiItem.compounds[0]?.word || '';
                      if (speakText) void speakJapanese(speakText, { rate: speechRate, voice });
                    }}
                    className="inline-flex h-11 min-w-[200px] items-center justify-center gap-2 rounded-[8px] bg-[var(--primary)] px-6 text-[14px] font-medium text-white hover:bg-[var(--primary-hover)]"
                  >
                    <span>Hiện đáp án</span>
                    <kbd className="num rounded bg-white/15 px-1.5 py-0.5 text-[11px]">
                      Space
                    </kbd>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={grading}
                      onClick={() => void handleGrade('forgot')}
                      className="inline-flex h-11 min-w-[165px] items-center justify-center gap-2 rounded-[8px] border border-[#f3c3bd] bg-[var(--negative-tint)] px-4 text-[14px] font-medium text-[var(--negative-ink)] hover:bg-[#fbdad5] disabled:opacity-50"
                    >
                      <X className="h-4 w-4" />
                      <span>Chưa thuộc</span>
                      <kbd className="num rounded bg-white/75 px-1.5 py-0.5 text-[11px] text-[var(--negative-ink)]">
                        1
                      </kbd>
                    </button>

                    <button
                      type="button"
                      disabled={grading}
                      onClick={() => void handleGrade('known')}
                      className="inline-flex h-11 min-w-[165px] items-center justify-center gap-2 rounded-[8px] bg-[var(--positive)] px-4 text-[14px] font-medium text-white hover:bg-[#17643d] disabled:opacity-50"
                    >
                      <Check className="h-4 w-4" />
                      <span>Đã thuộc</span>
                      <kbd className="num rounded bg-white/20 px-1.5 py-0.5 text-[11px]">
                        2
                      </kbd>
                    </button>
                  </>
                )}
              </div>

              <button
                type="button"
                disabled={currentIdx >= queueLength - 1 || grading}
                onClick={goNext}
                className="inline-flex h-11 items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-[13.5px] font-medium text-[var(--ink)] hover:bg-[var(--ground)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span>Câu sau</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Shortcut hints */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[12px] text-[var(--ink-muted)]">
              <span className="inline-flex items-center gap-1">
                <kbd className="keycap">←</kbd>
                <kbd className="keycap">→</kbd>
                <span>Câu trước/sau</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd className="keycap">Space</kbd>
                <span>{mode === 'quiz' ? 'Tiếp tục' : 'Lật thẻ'}</span>
              </span>
              {mode === 'quiz' ? (
                <span className="inline-flex items-center gap-1">
                  <kbd className="keycap">1–4</kbd>
                  <span>Chọn đáp án</span>
                </span>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1">
                    <kbd className="keycap">1</kbd>
                    <span>Chưa thuộc</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <kbd className="keycap">2</kbd>
                    <span>Đã thuộc</span>
                  </span>
                </>
              )}
              <span className="inline-flex items-center gap-1">
                <kbd className="keycap">R</kbd>
                <span>Nghe đọc</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd className="keycap">F</kbd>
                <span>Furigana</span>
              </span>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
