import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  EyeOff,
  Headphones,
  Keyboard,
  Layers,
  PenLine,
  RotateCcw,
  Shuffle,
  Volume2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Deck, QuizCard } from '../types';
import {
  compareJapaneseAnswer,
  convertRomajiAtCaret,
  finalizeRomajiInput,
  getSavedRomajiIme,
  setSavedRomajiIme,
} from '../utils/japanese';
import { hasValidDictationSentence } from '../utils/listening';
import {
  getSavedListeningAutoPlay,
  getSavedRate,
  getSavedVoice,
  setSavedListeningAutoPlay,
  setSavedRate,
  setSavedVoice,
  speakJapanese,
  stopJapaneseAudio,
  TtsRate,
  TtsVoice,
} from '../utils/speech';
import { ListeningDictation } from './ListeningDictation';
import {
  ListeningWordChoice,
  WordChoiceAudioSource,
  WordChoiceOptionDisplay,
} from './ListeningWordChoice';
import { playSoftMiss, playSuccessChime } from '../utils/focusAudio';
import { FocusBar } from './FocusBar';

export type StudyQuizMode = 'flashcard' | 'typing' | 'listen-choice' | 'listen-dictation';

interface StudySessionProps {
  deck: Deck;
  initialMode?: StudyQuizMode;
  focusMode: boolean;
  onToggleFocusMode: () => void;
  todayReviews?: number;
  dailyGoal?: number;
  todayGoalMet?: boolean;
  onBack: () => void;
  onEditDeck: () => void;
  onRecordReview: (cardId: string, result: 'known' | 'forgot') => Promise<void>;
  onResetProgress: () => Promise<void>;
}

type FilterMode = 'all' | 'unmastered';

const SYNC_LISTENING_PROGRESS_KEY = 'kotoba.listening.syncProgress';

function getSavedSyncListeningProgress(): boolean {
  if (typeof window === 'undefined') return true;
  const v = window.localStorage.getItem(SYNC_LISTENING_PROGRESS_KEY);
  return v === null ? true : v === 'true';
}

function setSavedSyncListeningProgress(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(SYNC_LISTENING_PROGRESS_KEY, String(enabled));
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function StudySession({
  deck,
  initialMode = 'flashcard',
  focusMode,
  onToggleFocusMode,
  todayReviews,
  dailyGoal,
  todayGoalMet,
  onBack,
  onEditDeck,
  onRecordReview,
  onResetProgress,
}: StudySessionProps) {
  const [combo, setCombo] = useState(0);
  const [quizMode, setQuizMode] = useState<StudyQuizMode>(initialMode);
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [shuffled, setShuffled] = useState(false);
  const [showFurigana, setShowFurigana] = useState(true);
  const [voice, setVoice] = useState<TtsVoice>(() => getSavedVoice());
  const [speechRate, setSpeechRate] = useState<TtsRate>(() => getSavedRate());
  const [autoPlay, setAutoPlay] = useState<boolean>(() => getSavedListeningAutoPlay());
  const [syncListeningProgress, setSyncListeningProgress] = useState<boolean>(() =>
    getSavedSyncListeningProgress(),
  );
  const [wordAudioSource, setWordAudioSource] = useState<WordChoiceAudioSource>('vocab');
  const [wordOptionDisplay, setWordOptionDisplay] = useState<WordChoiceOptionDisplay>('jp');

  const [queueIds, setQueueIds] = useState<string[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [sessionSeed, setSessionSeed] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [sessionGrades, setSessionGrades] = useState<Record<string, 'known' | 'forgot'>>({});
  const [wrongListeningIds, setWrongListeningIds] = useState<string[]>([]);
  const [grading, setGrading] = useState(false);

  const isListeningMode = quizMode === 'listen-choice' || quizMode === 'listen-dictation';

  // Typing mode state
  const [typedAnswer, setTypedAnswer] = useState('');
  const [romajiIme, setRomajiIme] = useState<boolean>(() => getSavedRomajiIme());
  const isComposingRef = useRef(false);
  const [checkResult, setCheckResult] = useState<{
    exact: boolean;
    matchedReading: boolean;
    similarity: number;
  } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const cardMap = useMemo(() => {
    const m = new Map<string, QuizCard>();
    for (const c of deck.cards) m.set(c.id, c);
    return m;
  }, [deck.cards]);

  const unmasteredCount = useMemo(
    () => deck.cards.filter((c) => c.status !== 'mastered').length,
    [deck.cards],
  );
  const masteredCount = deck.cards.length - unmasteredCount;

  const sessionKnown = useMemo(
    () => Object.values(sessionGrades).filter((g) => g === 'known').length,
    [sessionGrades],
  );
  const sessionForgot = useMemo(
    () => Object.values(sessionGrades).filter((g) => g === 'forgot').length,
    [sessionGrades],
  );

  const rebuildQueue = useCallback(
    (
      nextFilter: FilterMode,
      nextShuffled: boolean,
      customIds?: string[],
      targetMode: StudyQuizMode = quizMode,
    ) => {
      stopJapaneseAudio();
      let ids: string[];
      if (customIds) {
        ids = [...customIds];
      } else {
        const base =
          nextFilter === 'unmastered'
            ? deck.cards.filter((c) => c.status !== 'mastered')
            : deck.cards;
        const filtered =
          targetMode === 'listen-dictation'
            ? base.filter((c) => hasValidDictationSentence(c))
            : base;
        ids = filtered.map((c) => c.id);
      }
      setQueueIds(nextShuffled ? shuffleArray(ids) : ids);
      setCurrentIdx(0);
      setSessionSeed((s) => s + 1);
      setRevealed(false);
      setTypedAnswer('');
      setCheckResult(null);
      setSessionGrades({});
      setWrongListeningIds([]);
    },
    [deck.cards, quizMode],
  );

  // Initialize queue when deck changes
  useEffect(() => {
    setQuizMode(initialMode);
    rebuildQueue(filterMode, shuffled, undefined, initialMode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deck.id, initialMode]);

  const currentCard = currentIdx < queueIds.length ? cardMap.get(queueIds[currentIdx]) ?? null : null;
  const nextCard =
    currentIdx + 1 < queueIds.length ? cardMap.get(queueIds[currentIdx + 1]) ?? null : null;
  const isFinished = queueIds.length > 0 && currentIdx >= queueIds.length;

  useEffect(() => {
    if (quizMode === 'typing' && !revealed && currentCard) {
      inputRef.current?.focus();
    }
  }, [quizMode, revealed, currentIdx, currentCard]);

  const goPrev = useCallback(() => {
    if (currentIdx <= 0) return;
    stopJapaneseAudio();
    setCurrentIdx((i) => Math.max(0, i - 1));
    setRevealed(false);
    setTypedAnswer('');
    setCheckResult(null);
  }, [currentIdx]);

  const goNext = useCallback(() => {
    if (currentIdx >= queueIds.length - 1) return;
    stopJapaneseAudio();
    setCurrentIdx((i) => Math.min(queueIds.length - 1, i + 1));
    setRevealed(false);
    setTypedAnswer('');
    setCheckResult(null);
  }, [currentIdx, queueIds.length]);

  const handleGrade = useCallback(
    async (result: 'known' | 'forgot') => {
      if (!currentCard || grading) return;
      setGrading(true);
      try {
        await onRecordReview(currentCard.id, result);
        if (result === 'known') {
          const nextCombo = combo + 1;
          setCombo(nextCombo);
          playSuccessChime(nextCombo);
        } else {
          setCombo(0);
          playSoftMiss();
        }
        setSessionGrades((prev) => ({ ...prev, [currentCard.id]: result }));
        stopJapaneseAudio();
        setCurrentIdx((i) => i + 1);
        setRevealed(false);
        setTypedAnswer('');
        setCheckResult(null);
      } finally {
        setGrading(false);
      }
    },
    [currentCard, grading, onRecordReview, combo],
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

  const handleCheckTyping = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentCard) return;
    const finalTyped = romajiIme ? finalizeRomajiInput(typedAnswer) : typedAnswer;
    if (finalTyped !== typedAnswer) {
      setTypedAnswer(finalTyped);
    }
    const res = compareJapaneseAnswer(finalTyped, currentCard.example_jp, currentCard.example_reading);
    setCheckResult(res);
    setRevealed(true);
    void speakJapanese(currentCard.example_jp, { rate: speechRate, voice });
  };

  const handleListeningResolved = useCallback((cardId: string, correct: boolean) => {
    setSessionGrades((prev) => ({ ...prev, [cardId]: correct ? 'known' : 'forgot' }));
    if (!correct) {
      setWrongListeningIds((prev) => (prev.includes(cardId) ? prev : [...prev, cardId]));
    }
  }, []);

  const handleListeningAdvance = useCallback(
    async (result: 'known' | 'forgot') => {
      if (!currentCard || grading) return;
      setGrading(true);
      try {
        if (syncListeningProgress) {
          await onRecordReview(currentCard.id, result);
        }
        if (result === 'known') {
          const nextCombo = combo + 1;
          setCombo(nextCombo);
          playSuccessChime(nextCombo);
        } else {
          setCombo(0);
          playSoftMiss();
        }
        setSessionGrades((prev) => ({ ...prev, [currentCard.id]: result }));
        if (result === 'forgot') {
          setWrongListeningIds((prev) =>
            prev.includes(currentCard.id) ? prev : [...prev, currentCard.id],
          );
        }
        stopJapaneseAudio();
        setCurrentIdx((i) => i + 1);
      } finally {
        setGrading(false);
      }
    },
    [currentCard, grading, syncListeningProgress, onRecordReview, combo],
  );

  const switchQuizMode = useCallback(
    (nextMode: StudyQuizMode) => {
      if (nextMode === quizMode) return;
      stopJapaneseAudio();
      setQuizMode(nextMode);
      setRevealed(false);
      setTypedAnswer('');
      setCheckResult(null);
      if (
        nextMode === 'listen-choice' ||
        nextMode === 'listen-dictation' ||
        quizMode === 'listen-choice' ||
        quizMode === 'listen-dictation'
      ) {
        rebuildQueue(filterMode, shuffled, undefined, nextMode);
      }
    },
    [quizMode, filterMode, shuffled, rebuildQueue],
  );

  // Keyboard shortcuts (disabled when typing inside input; listening modes manage their own keys)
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
        return;
      }
      if (e.key === 'ArrowRight') {
        if (!isFinished && currentIdx < queueIds.length - 1) {
          e.preventDefault();
          goNext();
        }
        return;
      }

      if (isListeningMode) return;

      if (e.code === 'Space') {
        if (!currentCard || isFinished) return;
        e.preventDefault();
        setRevealed((r) => !r);
      } else if (e.key === '1' && revealed && currentCard) {
        e.preventDefault();
        void handleGrade('forgot');
      } else if (e.key === '2' && revealed && currentCard) {
        e.preventDefault();
        void handleGrade('known');
      } else if ((e.key === 'r' || e.key === 'R') && currentCard) {
        e.preventDefault();
        void speakJapanese(revealed ? currentCard.example_jp : currentCard.vocab_jp, {
          rate: speechRate,
          voice,
        });
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        setShowFurigana((v) => !v);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    currentCard,
    currentIdx,
    queueIds.length,
    isFinished,
    isListeningMode,
    revealed,
    handleGrade,
    goPrev,
    goNext,
    speechRate,
    voice,
  ]);

  const progressPct =
    queueIds.length > 0 ? Math.min(100, Math.round((currentIdx / queueIds.length) * 100)) : 0;

  return (
    <div className="mx-auto w-full max-w-[840px]">
      {/* Top header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 text-[12.5px] text-[var(--ink-muted)] hover:text-[var(--ink)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Thư viện bài học</span>
          </button>
          <h1 className="mt-1 text-[20px] font-semibold tracking-tight text-[var(--ink)]">
            {deck.title}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onEditDeck}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[12.5px] text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>Sửa thẻ</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Đặt lại toàn bộ trạng thái đã thuộc của bài học này?')) {
                void onResetProgress().then(() => rebuildQueue('all', shuffled));
              }
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[12.5px] text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
            title="Đặt lại tiến độ bài học"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Học lại từ đầu</span>
          </button>
        </div>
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

      {/* Controls toolbar */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-y border-[var(--border)] py-2.5">
        {/* Segmented study mode */}
        <div className="inline-flex flex-wrap rounded-lg bg-[var(--ground)] p-0.5">
          <button
            type="button"
            onClick={() => switchQuizMode('flashcard')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12.5px] font-medium transition-colors ${
              quizMode === 'flashcard'
                ? 'bg-[var(--surface)] text-[var(--ink)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Lật thẻ</span>
          </button>
          <button
            type="button"
            onClick={() => switchQuizMode('typing')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12.5px] font-medium transition-colors ${
              quizMode === 'typing'
                ? 'bg-[var(--surface)] text-[var(--ink)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            <Keyboard className="h-3.5 w-3.5" />
            <span>Gõ câu</span>
          </button>
          <button
            type="button"
            onClick={() => switchQuizMode('listen-choice')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12.5px] font-medium transition-colors ${
              quizMode === 'listen-choice'
                ? 'bg-[var(--surface)] text-[var(--accent)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            <Headphones className="h-3.5 w-3.5" />
            <span>Nghe chọn từ</span>
          </button>
          <button
            type="button"
            onClick={() => switchQuizMode('listen-dictation')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12.5px] font-medium transition-colors ${
              quizMode === 'listen-dictation'
                ? 'bg-[var(--surface)] text-[var(--accent)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            <PenLine className="h-3.5 w-3.5" />
            <span>Nghe chép câu</span>
          </button>
        </div>

        {/* Filter + toggles */}
        <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
          <div className="inline-flex overflow-hidden rounded-lg border border-[var(--border)]">
            <button
              type="button"
              onClick={() => {
                setFilterMode('all');
                rebuildQueue('all', shuffled);
              }}
              className={`px-2.5 py-1 ${
                filterMode === 'all'
                  ? 'bg-[var(--nav-active)] font-medium text-[var(--ink)]'
                  : 'bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              Tất cả ({deck.cards.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setFilterMode('unmastered');
                rebuildQueue('unmastered', shuffled);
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
              const next = !shuffled;
              setShuffled(next);
              rebuildQueue(filterMode, next);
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

          {isListeningMode && (
            <button
              type="button"
              onClick={() => {
                const next = !syncListeningProgress;
                setSyncListeningProgress(next);
                setSavedSyncListeningProgress(next);
              }}
              className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2.5 ${
                syncListeningProgress
                  ? 'border-[var(--accent-border)] bg-[var(--accent-tint)] font-medium text-[var(--accent)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
              title="Khi bật, kết quả đúng/sai ở chế độ nghe sẽ cập nhật vào trạng thái Đã thuộc / Cần ôn lại của bài học"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Lưu tiến độ</span>
            </button>
          )}
        </div>
      </div>

      {/* Progress bar */}
      <div className="mt-4">
        <div className="flex items-center justify-between text-[12px] text-[var(--ink-muted)]">
          <span className="num">
            {queueIds.length === 0
              ? '0 / 0 thẻ'
              : `Thẻ ${Math.min(currentIdx + 1, queueIds.length)} / ${queueIds.length}`}
          </span>
          <span className="num">
            Đã thuộc toàn bài: {masteredCount}/{deck.cards.length}
          </span>
        </div>
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--nav-active)]">
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Main Quiz area */}
      <div className="mt-6">
        {queueIds.length === 0 ? (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-6 py-12 text-center">
            <h2 className="text-[16px] font-semibold text-[var(--ink)]">
              Không còn thẻ nào chưa thuộc trong bài này
            </h2>
            <p className="mt-1 text-[13.5px] text-[var(--ink-muted)]">
              Bạn đã đánh dấu thuộc toàn bộ {deck.cards.length} thẻ.
            </p>
            <button
              type="button"
              onClick={() => {
                setFilterMode('all');
                rebuildQueue('all', shuffled);
              }}
              className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 text-[13.5px] font-medium text-white hover:bg-[var(--accent-hover)]"
            >
              <span>Ôn lại tất cả {deck.cards.length} thẻ</span>
            </button>
          </div>
        ) : isFinished ? (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-6 py-10">
            <div className="text-[12px] font-medium uppercase tracking-wider text-[var(--ink-faint)]">
              Hoàn thành lượt ôn tập
            </div>
            <h2 className="mt-1 text-[22px] font-semibold text-[var(--ink)]">
              Đã đi hết {queueIds.length} thẻ trong lượt này
            </h2>

            <div className="mt-5 grid grid-cols-2 border-y border-[var(--border)] sm:grid-cols-3">
              <div className="py-3.5 pr-4 border-r border-[var(--border)]">
                <div className="text-[12px] text-[var(--ink-muted)]">Đã thuộc lượt này</div>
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
                <div className="text-[12px] text-[var(--ink-muted)]">Tổng đã thuộc toàn bài</div>
                <div className="num mt-1 text-[24px] text-[var(--ink)]">
                  {masteredCount}/{deck.cards.length}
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
              {isListeningMode && wrongListeningIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => rebuildQueue(filterMode, shuffled, wrongListeningIds)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 text-[13.5px] font-medium text-white hover:bg-[var(--accent-hover)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Ôn lại {wrongListeningIds.length} câu nghe sai</span>
                </button>
              )}
              {quizMode === 'listen-choice' && (
                <button
                  type="button"
                  onClick={() => switchQuizMode('listen-dictation')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-tint)] px-4 text-[13.5px] font-medium text-[var(--accent)] hover:bg-[#dceff4]"
                >
                  <PenLine className="h-3.5 w-3.5" />
                  <span>Chuyển sang Nghe chép câu</span>
                </button>
              )}
              {!isListeningMode && unmasteredCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setFilterMode('unmastered');
                    rebuildQueue('unmastered', shuffled);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 text-[13.5px] font-medium text-white hover:bg-[var(--accent-hover)]"
                >
                  <span>Ôn tiếp {unmasteredCount} câu chưa thuộc</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setFilterMode('all');
                  rebuildQueue('all', shuffled);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-4 text-[13.5px] font-medium text-[var(--ink)] hover:bg-[var(--ground)]"
              >
                <span>Học lại toàn bộ bài</span>
              </button>
            </div>
          </div>
        ) : currentCard && quizMode === 'listen-choice' ? (
          <div>
            <ListeningWordChoice
              card={currentCard}
              deckCards={deck.cards}
              nextCard={nextCard}
              questionKey={`${deck.id}:choice:${sessionSeed}:${currentIdx}:${currentCard.id}`}
              showFurigana={showFurigana}
              voice={voice}
              onVoiceChange={(v) => {
                setVoice(v);
                setSavedVoice(v);
              }}
              speechRate={speechRate}
              onSpeechRateChange={(r) => {
                setSpeechRate(r);
                setSavedRate(r);
              }}
              autoPlay={autoPlay}
              onAutoPlayChange={(enabled) => {
                setAutoPlay(enabled);
                setSavedListeningAutoPlay(enabled);
              }}
              audioSource={wordAudioSource}
              onAudioSourceChange={setWordAudioSource}
              optionDisplay={wordOptionDisplay}
              onOptionDisplayChange={setWordOptionDisplay}
              onToggleFurigana={() => setShowFurigana((v) => !v)}
              onAnswerResolved={handleListeningResolved}
              onAdvance={(res) => void handleListeningAdvance(res)}
              grading={grading}
            />
            <div className="mt-4 flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={currentIdx === 0 || grading}
                onClick={goPrev}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] font-medium text-[var(--ink)] hover:bg-[var(--ground)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Câu trước</span>
              </button>
              <button
                type="button"
                disabled={currentIdx >= queueIds.length - 1 || grading}
                onClick={goNext}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] font-medium text-[var(--ink)] hover:bg-[var(--ground)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span>Bỏ qua</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : currentCard && quizMode === 'listen-dictation' ? (
          <div>
            <ListeningDictation
              card={currentCard}
              nextCard={nextCard}
              questionKey={`${deck.id}:dict:${sessionSeed}:${currentIdx}:${currentCard.id}`}
              showFurigana={showFurigana}
              voice={voice}
              onVoiceChange={(v) => {
                setVoice(v);
                setSavedVoice(v);
              }}
              speechRate={speechRate}
              onSpeechRateChange={(r) => {
                setSpeechRate(r);
                setSavedRate(r);
              }}
              autoPlay={autoPlay}
              onAutoPlayChange={(enabled) => {
                setAutoPlay(enabled);
                setSavedListeningAutoPlay(enabled);
              }}
              onAnswerResolved={handleListeningResolved}
              onAdvance={(res) => void handleListeningAdvance(res)}
              grading={grading}
            />
            <div className="mt-4 flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={currentIdx === 0 || grading}
                onClick={goPrev}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] font-medium text-[var(--ink)] hover:bg-[var(--ground)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Câu trước</span>
              </button>
              <button
                type="button"
                disabled={currentIdx >= queueIds.length - 1 || grading}
                onClick={goNext}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] font-medium text-[var(--ink)] hover:bg-[var(--ground)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span>Bỏ qua</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : currentCard ? (
          <div>
            {/* Flashcard / Question Sheet */}
            <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
              {/* FRONT FACE: Vocab JP + Vietnamese Example Translation */}
              <div className="px-6 py-7 sm:px-9 sm:py-8">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11.5px] font-medium uppercase tracking-wider text-[var(--ink-faint)]">
                    Mặt 1 · Từ vựng & Câu dịch tiếng Việt
                  </span>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded px-2 py-0.5 text-[11.5px] font-medium ${
                        currentCard.status === 'mastered'
                          ? 'bg-[var(--positive-tint)] text-[var(--positive)]'
                          : currentCard.status === 'learning'
                            ? 'bg-[var(--accent-tint)] text-[var(--accent)]'
                            : 'bg-[var(--ground)] text-[var(--ink-muted)]'
                      }`}
                    >
                      {currentCard.status === 'mastered'
                        ? 'Đã thuộc'
                        : currentCard.status === 'learning'
                          ? 'Cần ôn lại'
                          : 'Thẻ mới'}
                    </span>
                  </div>
                </div>

                {/* Japanese Vocabulary Prompt */}
                <div className="mt-5 flex items-center gap-3">
                  <div className="font-jp text-[34px] font-semibold leading-tight text-[var(--ink)] sm:text-[40px]">
                    {showFurigana && currentCard.reading && currentCard.reading !== currentCard.vocab_jp ? (
                      <ruby>
                        {currentCard.vocab_jp}
                        <rt>{currentCard.reading}</rt>
                      </ruby>
                    ) : (
                      currentCard.vocab_jp
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void speakJapanese(currentCard.vocab_jp, { rate: speechRate, voice })}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] text-[var(--ink-muted)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
                    title="Nghe phát âm từ vựng"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </div>

                {/* Vietnamese Example Sentence Prompt */}
                <div className="mt-6 border-t border-[var(--border)] pt-5">
                  <div className="text-[12px] text-[var(--ink-faint)]">
                    Dịch câu mẫu sang tiếng Nhật bằng từ trên:
                  </div>
                  <p className="mt-1.5 text-[19px] font-medium leading-relaxed text-[var(--ink)] sm:text-[21px]">
                    “{currentCard.example_vi}”
                  </p>
                </div>

                {/* Typing mode input */}
                {quizMode === 'typing' && (
                  <form onSubmit={handleCheckTyping} className="mt-5">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                      <span className="text-[var(--ink-faint)]">
                        {romajiIme
                          ? 'Gõ bàn phím thường (chữ thường → ひらがな · chữ HOA → カタカナ · nn → ん)'
                          : 'Đang dùng bàn phím tiếng Nhật (IME) của máy'}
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
                              : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                          }`}
                          title="Tự động chuyển Romaji sang Hiragana/Katakana khi gõ bàn phím thường"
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
                              : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                          }`}
                          title="Tắt tự động chuyển để dùng bàn phím IME của Windows"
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
                            const target = e.currentTarget;
                            const { value, nextCaret } = convertRomajiAtCaret(
                              target.value,
                              target.selectionStart,
                            );
                            setTypedAnswer(value);
                            requestAnimationFrame(() => {
                              if (inputRef.current && document.activeElement === inputRef.current) {
                                inputRef.current.setSelectionRange(nextCaret, nextCaret);
                              }
                            });
                          }
                        }}
                        placeholder={
                          romajiIme
                            ? 'Gõ Romaji (VD: inuwokatteimasu → いぬをかっています)...'
                            : 'Gõ câu tiếng Nhật tương ứng (Kanji hoặc Hiragana)...'
                        }
                        className="font-jp h-10 flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3.5 text-[15px] text-[var(--ink)] placeholder:font-sans placeholder:text-[13.5px] placeholder:text-[var(--ink-faint)] focus:border-[var(--ink)] focus:bg-[var(--surface)] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="h-10 shrink-0 rounded-lg bg-[var(--ink)] px-4 text-[13.5px] font-medium text-white hover:bg-[#33312b]"
                      >
                        Kiểm tra
                      </button>
                    </div>

                    {checkResult && (
                      <div
                        className={`mt-3 rounded-lg border px-3.5 py-2 text-[13px] ${
                          checkResult.exact
                            ? 'border-[#b7dfc8] bg-[var(--positive-tint)] text-[var(--positive)]'
                            : checkResult.similarity >= 0.75
                              ? 'border-[#ebd5a3] bg-[var(--warning-tint)] text-[var(--warning)]'
                              : 'border-[#e7c5c2] bg-[var(--accent-tint)] text-[var(--accent)]'
                        }`}
                      >
                        {checkResult.exact
                          ? checkResult.matchedReading
                            ? 'Chính xác (khớp cách đọc Hiragana)!'
                            : 'Chính xác tuyệt đối!'
                          : `Độ khớp ${Math.round(checkResult.similarity * 100)}% — đối chiếu với câu mẫu bên dưới nhé.`}
                      </div>
                    )}
                  </form>
                )}
              </div>

              {/* BACK FACE: Japanese Example Sentence + Vocab Meaning */}
              {revealed ? (
                <div className="border-t border-[var(--border)] bg-[var(--surface-subtle)] px-6 py-6 sm:px-9 sm:py-7">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11.5px] font-medium uppercase tracking-wider text-[var(--ink-faint)]">
                      Mặt 2 · Câu mẫu tiếng Nhật & Nghĩa từ
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {/* Voice picker: Female (Nanami) / Male (Keita) */}
                      <div className="inline-flex overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface)] text-[11.5px]">
                        <button
                          type="button"
                          onClick={() => {
                            setVoice('nanami');
                            setSavedVoice('nanami');
                            void speakJapanese(currentCard.example_jp, { rate: speechRate, voice: 'nanami' });
                          }}
                          className={`px-2 py-1 ${
                            voice === 'nanami'
                              ? 'bg-[var(--nav-active)] font-medium text-[var(--ink)]'
                              : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                          }`}
                          title="Giọng nữ Nhật tự nhiên (Nanami Neural)"
                        >
                          Nữ
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setVoice('keita');
                            setSavedVoice('keita');
                            void speakJapanese(currentCard.example_jp, { rate: speechRate, voice: 'keita' });
                          }}
                          className={`border-l border-[var(--border)] px-2 py-1 ${
                            voice === 'keita'
                              ? 'bg-[var(--nav-active)] font-medium text-[var(--ink)]'
                              : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                          }`}
                          title="Giọng nam Nhật tự nhiên (Keita Neural)"
                        >
                          Nam
                        </button>
                      </div>

                      {/* Speed presets: 0.75x Slow / 1.0x Textbook N4 / 1.2x Native */}
                      <div className="num inline-flex overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface)] text-[11.5px]">
                        {(
                          [
                            { rate: 0.75 as TtsRate, label: '0.75x', tip: 'Chậm — tập nhại' },
                            { rate: 1.0 as TtsRate, label: '1.0x', tip: 'Chuẩn giáo trình N4' },
                            { rate: 1.2 as TtsRate, label: '1.2x', tip: 'Tốc độ người Nhật nói tự nhiên' },
                          ] as const
                        ).map((opt, idx) => (
                          <button
                            key={opt.rate}
                            type="button"
                            onClick={() => {
                              setSpeechRate(opt.rate);
                              setSavedRate(opt.rate);
                              void speakJapanese(currentCard.example_jp, { rate: opt.rate, voice });
                            }}
                            title={opt.tip}
                            className={`${idx > 0 ? 'border-l border-[var(--border)] ' : ''}px-2 py-1 ${
                              speechRate === opt.rate
                                ? 'bg-[var(--nav-active)] font-medium text-[var(--ink)]'
                                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => void speakJapanese(currentCard.example_jp, { rate: speechRate, voice })}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[12px] font-medium text-[var(--ink)] hover:bg-[var(--ground)]"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>Nghe câu</span>
                      </button>
                    </div>
                  </div>

                  <p className="font-jp mt-3 text-[23px] font-medium leading-relaxed text-[var(--ink)] sm:text-[26px]">
                    {currentCard.example_jp}
                  </p>

                  {showFurigana && currentCard.example_reading && (
                    <p className="font-jp mt-1.5 text-[14.5px] leading-relaxed text-[var(--ink-muted)]">
                      {currentCard.example_reading}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-[var(--border)] pt-3.5 text-[13.5px]">
                    <span className="font-medium text-[var(--ink)]">Nghĩa từ:</span>
                    <span className="text-[var(--ink)]">
                      <span className="font-jp font-medium">{currentCard.vocab_jp}</span>
                      {currentCard.reading && currentCard.reading !== currentCard.vocab_jp
                        ? ` (${currentCard.reading})`
                        : ''}
                      {currentCard.vocab_meaning_vi ? ` — ${currentCard.vocab_meaning_vi}` : ''}
                    </span>
                  </div>

                  {currentCard.note && (
                    <p className="mt-1.5 text-[13px] text-[var(--ink-muted)]">
                      Ghi chú: {currentCard.note}
                    </p>
                  )}
                </div>
              ) : null}
            </div>

            {/* Action bar */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5">
              <button
                type="button"
                disabled={currentIdx === 0 || grading}
                onClick={goPrev}
                className="inline-flex h-11 items-center justify-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-[13.5px] font-medium text-[var(--ink)] transition-colors hover:bg-[var(--ground)] disabled:cursor-not-allowed disabled:opacity-40"
                title="Quay lại câu trước (Phím ←)"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Câu trước</span>
              </button>

              <div className="flex flex-1 flex-wrap items-center justify-center gap-2.5">
                {!revealed ? (
                  <button
                    type="button"
                    onClick={() => {
                      setRevealed(true);
                      void speakJapanese(currentCard.example_jp, { rate: speechRate, voice });
                    }}
                    className="inline-flex h-11 min-w-[200px] items-center justify-center gap-2 rounded-[8px] bg-[var(--primary)] px-6 text-[14px] font-medium text-white transition-colors hover:bg-[var(--primary-hover)]"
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
                      className="inline-flex h-11 min-w-[165px] items-center justify-center gap-2 rounded-[8px] border border-[#f3c3bd] bg-[var(--negative-tint)] px-4 text-[14px] font-medium text-[var(--negative-ink)] transition-colors hover:bg-[#fbdad5] disabled:opacity-50"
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
                      className="inline-flex h-11 min-w-[165px] items-center justify-center gap-2 rounded-[8px] bg-[var(--positive)] px-4 text-[14px] font-medium text-white transition-colors hover:bg-[#17643d] disabled:opacity-50"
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
                disabled={currentIdx >= queueIds.length - 1 || grading}
                onClick={goNext}
                className="inline-flex h-11 items-center justify-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-[13.5px] font-medium text-[var(--ink)] transition-colors hover:bg-[var(--ground)] disabled:cursor-not-allowed disabled:opacity-40"
                title="Chuyển sang câu tiếp theo (Phím →)"
              >
                <span>Câu sau</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Quiet keyboard shortcut legend */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[12px] text-[var(--ink-muted)]">
              <span className="inline-flex items-center gap-1">
                <kbd className="keycap">←</kbd>
                <kbd className="keycap">→</kbd>
                <span>Câu trước/sau</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd className="keycap">Space</kbd>
                <span>Lật thẻ</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd className="keycap">1</kbd>
                <span>Chưa thuộc</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd className="keycap">2</kbd>
                <span>Đã thuộc</span>
              </span>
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
