import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  Lightbulb,
  Play,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { QuickSessionItem, QuickSessionResponse, ReviewOutcome } from '../types';
import { playPieceUnlock, playSoftMiss, playSuccessChime } from '../utils/focusAudio';
import {
  getSavedRate,
  getSavedVoice,
  speakJapanese,
  stopJapaneseAudio,
} from '../utils/speech';
import { FocusBar } from './FocusBar';

interface QuickSessionProps {
  session: QuickSessionResponse;
  focusMode: boolean;
  onToggleFocusMode: () => void;
  todayReviews: number;
  dailyGoal: number;
  todayGoalMet: boolean;
  onGradeItem: (itemKey: string, result: 'known' | 'forgot') => Promise<ReviewOutcome>;
  onStartAnotherPack: (scope: 'all' | 'vocab' | 'kanji' | 'grammar', limit: number) => void;
  onBack: () => void;
}

const REASON_LABELS: Record<QuickSessionItem['reason'], string> = {
  due: 'Đến hạn ôn SRS',
  learning: 'Cần củng cố',
  new: 'Thẻ mới',
  refresh: 'Ôn nhẹ',
};

const KIND_LABELS: Record<QuickSessionItem['kind'], string> = {
  vocab: 'Từ vựng',
  kanji: 'Kanji N4',
  grammar: 'Ngữ pháp',
};

export function QuickSession({
  session,
  focusMode,
  onToggleFocusMode,
  todayReviews,
  dailyGoal,
  todayGoalMet,
  onGradeItem,
  onStartAnotherPack,
  onBack,
}: QuickSessionProps) {
  const [queue, setQueue] = useState<QuickSessionItem[]>(session.items);
  const [idx, setIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [showFurigana, setShowFurigana] = useState(true);
  const [grading, setGrading] = useState(false);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [knownCount, setKnownCount] = useState(0);
  const [forgotCount, setForgotCount] = useState(0);
  const [unlockedNow, setUnlockedNow] = useState(false);

  // Reset local session state if a new pack arrives
  useEffect(() => {
    stopJapaneseAudio();
    setQueue(session.items);
    setIdx(0);
    setRevealed(false);
    setCombo(0);
    setBestCombo(0);
    setKnownCount(0);
    setForgotCount(0);
    setUnlockedNow(false);
  }, [session]);

  const currentItem = idx < queue.length ? queue[idx] : null;
  const isFinished = queue.length > 0 && idx >= queue.length;

  const speakCurrent = useCallback(() => {
    if (!currentItem) return;
    const voice = getSavedVoice();
    const rate = getSavedRate();
    if (currentItem.kind === 'vocab') {
      void speakJapanese(
        revealed ? currentItem.payload.example_jp : currentItem.payload.vocab_jp,
        { voice, rate },
      );
    } else if (currentItem.kind === 'kanji') {
      const text =
        currentItem.payload.exampleJp ||
        currentItem.payload.compounds[0]?.word ||
        currentItem.payload.kanji;
      void speakJapanese(text, { voice, rate });
    } else if (currentItem.kind === 'grammar') {
      const ex = currentItem.payload.examples[0]?.jp || currentItem.payload.pattern;
      void speakJapanese(ex, { voice, rate });
    }
  }, [currentItem, revealed]);

  const handleGrade = useCallback(
    async (result: 'known' | 'forgot') => {
      if (!currentItem || grading) return;
      setGrading(true);
      stopJapaneseAudio();
      try {
        const outcome = await onGradeItem(currentItem.key, result);

        if (result === 'known') {
          const nextCombo = combo + 1;
          setCombo(nextCombo);
          setBestCombo((b) => Math.max(b, nextCombo));
          setKnownCount((k) => k + 1);
          if (outcome.newlyUnlockedPiece) {
            setUnlockedNow(true);
            playPieceUnlock();
          } else {
            playSuccessChime(nextCombo);
          }
        } else {
          setCombo(0);
          setForgotCount((f) => f + 1);
          if (outcome.newlyUnlockedPiece) {
            setUnlockedNow(true);
            playPieceUnlock();
          } else {
            playSoftMiss();
          }
          // Re-insert forgotten item ~3 cards later in this same quick pack (max once per card)
          const alreadyRequeued = queue.slice(idx + 1).some((it) => it.key === currentItem.key);
          if (!alreadyRequeued) {
            const insertAt = Math.min(queue.length, idx + 4);
            setQueue((prev) => {
              const copy = [...prev];
              copy.splice(insertAt, 0, { ...currentItem, reason: 'learning' });
              return copy;
            });
          }
        }

        setIdx((i) => i + 1);
        setRevealed(false);
      } finally {
        setGrading(false);
      }
    },
    [currentItem, grading, onGradeItem, combo, queue, idx],
  );

  // Keyboard shortcuts: Space reveal, 1 forgot, 2 known, R speak, F furigana
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      if (inField) return;
      if (e.code === 'Space' && currentItem && !isFinished) {
        e.preventDefault();
        setRevealed((r) => !r);
      } else if (e.key === '1' && revealed && currentItem) {
        e.preventDefault();
        void handleGrade('forgot');
      } else if (e.key === '2' && revealed && currentItem) {
        e.preventDefault();
        void handleGrade('known');
      } else if ((e.key === 'r' || e.key === 'R') && currentItem) {
        e.preventDefault();
        speakCurrent();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        setShowFurigana((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [currentItem, isFinished, revealed, handleGrade, speakCurrent]);

  const progressPct = queue.length > 0 ? Math.min(100, Math.round((idx / queue.length) * 100)) : 0;

  return (
    <div className="mx-auto w-full max-w-[820px]">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              stopJapaneseAudio();
              onBack();
            }}
            className="inline-flex items-center gap-1 text-[13px] text-[var(--ink-muted)] hover:text-[var(--ink)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Hôm nay</span>
          </button>
          <span className="text-[var(--border-strong)]">/</span>
          <h1 className="text-[17px] font-semibold tracking-tight text-[var(--ink)]">
            Phiên nhanh 5 phút
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setShowFurigana((v) => !v)}
          className={`inline-flex h-7 items-center gap-1 rounded-[5px] border px-2.5 text-[12px] ${
            showFurigana
              ? 'border-[var(--ink)] bg-[var(--surface-subtle)] font-medium text-[var(--ink)]'
              : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
          }`}
        >
          {showFurigana ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          <span>Furigana</span>
        </button>
      </div>

      {/* Focus Bar: Sprint Timer + Ambient Audio + Combo + Focus Mode */}
      <div className="mt-3">
        <FocusBar
          focusMode={focusMode}
          onToggleFocusMode={onToggleFocusMode}
          combo={combo}
          todayReviews={todayReviews}
          dailyGoal={dailyGoal}
          todayGoalMet={todayGoalMet}
          defaultSprintMinutes={5}
        />
      </div>

      {/* Progress Bar */}
      <div className="mt-4">
        <div className="flex items-center justify-between text-[12px] text-[var(--ink-muted)]">
          <span className="num">
            {queue.length === 0 ? '0 / 0 thẻ' : `Thẻ ${Math.min(idx + 1, queue.length)} / ${queue.length}`}
          </span>
          <span className="num">
            Đã nhớ lượt này: {knownCount}
          </span>
        </div>
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--nav-active)]">
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Main Content Area */}
      <div className="mt-5">
        {queue.length === 0 ? (
          <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-6 py-12 text-center">
            <h2 className="text-[16px] font-semibold text-[var(--ink)]">
              Chưa có thẻ nào trong các bài Đang học
            </h2>
            <p className="mt-1 text-[13.5px] text-[var(--ink-muted)]">
              Hãy mở ít nhất 1 bài học từ Kho lưu trữ (Từ vựng, Kanji hoặc Ngữ pháp) để bắt đầu phiên nhanh.
            </p>
            <button
              type="button"
              onClick={onBack}
              className="mt-4 inline-flex h-9 items-center rounded-[6px] bg-[var(--primary)] px-4 text-[13px] font-medium text-white hover:bg-[var(--primary-hover)]"
            >
              Quay về Hôm nay
            </button>
          </div>
        ) : isFinished ? (
          <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-6 py-8">
            <div className="text-[12px] font-medium uppercase tracking-wider text-[var(--accent)]">
              Hoàn thành hiệp tập trung
            </div>
            <h2 className="mt-1 text-[22px] font-semibold text-[var(--ink)]">
              Xong gọn một phiên ôn tập!
            </h2>

            {unlockedNow && (
              <div className="mt-4 flex items-center gap-2 rounded-[8px] border border-[#a8e6c1] bg-[var(--positive-tint)] px-4 py-3 text-[13.5px] font-medium text-[var(--positive-ink)]">
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>Bạn vừa mở khóa thêm 1 mảnh ghép mới cho bức tranh hôm nay!</span>
              </div>
            )}

            <div className="mt-5 grid grid-cols-3 divide-x divide-[var(--border)] border-y border-[var(--border)] py-3.5">
              <div className="pr-4">
                <div className="text-[12px] text-[var(--ink-muted)]">Đã nhớ</div>
                <div className="num mt-1 text-[24px] text-[var(--positive)]">{knownCount}</div>
              </div>
              <div className="px-4">
                <div className="text-[12px] text-[var(--ink-muted)]">Ôn lại thêm</div>
                <div className="num mt-1 text-[24px] text-[var(--ink-muted)]">{forgotCount}</div>
              </div>
              <div className="pl-4">
                <div className="text-[12px] text-[var(--ink-muted)]">Combo cao nhất</div>
                <div className="num mt-1 text-[24px] text-[var(--accent)]">×{bestCombo}</div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onStartAnotherPack(session.scope, session.limit)}
                className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[var(--accent)] px-4 text-[13.5px] font-medium text-white hover:bg-[var(--accent-hover)]"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Làm thêm 1 hiệp {session.limit} thẻ</span>
              </button>
              <button
                type="button"
                onClick={onBack}
                className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] px-4 text-[13.5px] font-medium text-[var(--ink)] hover:bg-[var(--raised)]"
              >
                <span>Xem bức tranh hôm nay</span>
              </button>
            </div>
          </div>
        ) : currentItem ? (
          <div>
            {/* Unified Flashcard Sheet */}
            <div className="overflow-hidden rounded-[10px] border border-[var(--border)] bg-[var(--surface)]">
              {/* Top metadata strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--rule)] bg-[var(--surface-subtle)] px-6 py-2.5 text-[12px]">
                <div className="flex items-center gap-2">
                  <span className="rounded-[4px] bg-[var(--accent-tint)] px-2 py-0.5 font-medium text-[var(--accent)]">
                    {KIND_LABELS[currentItem.kind]}
                  </span>
                  <span className="text-[var(--ink-muted)]">
                    {currentItem.kind === 'vocab'
                      ? currentItem.payload.lessonNumber
                        ? `Bài ${currentItem.payload.lessonNumber}`
                        : currentItem.payload.deckTitle
                      : currentItem.kind === 'kanji'
                        ? `Bài ${currentItem.payload.lessonNumber} · ${currentItem.payload.lessonTitle}`
                        : `Bài ${currentItem.payload.lessonNumber}`}
                  </span>
                </div>
                <span className="text-[var(--ink-faint)]">
                  {REASON_LABELS[currentItem.reason]}
                </span>
              </div>

              {/* FRONT FACE */}
              <div className="px-6 py-7 sm:px-9 sm:py-8">
                {currentItem.kind === 'vocab' && (
                  <>
                    <div className="flex items-center gap-3">
                      <div className="font-jp text-[34px] font-semibold leading-tight text-[var(--ink)] sm:text-[40px]">
                        {showFurigana &&
                        currentItem.payload.reading &&
                        currentItem.payload.reading !== currentItem.payload.vocab_jp ? (
                          <ruby>
                            {currentItem.payload.vocab_jp}
                            <rt>{currentItem.payload.reading}</rt>
                          </ruby>
                        ) : (
                          currentItem.payload.vocab_jp
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void speakJapanese(currentItem.payload.vocab_jp, {
                            voice: getSavedVoice(),
                            rate: getSavedRate(),
                          })
                        }
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] text-[var(--ink-muted)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
                        title="Nghe phát âm (Phím R)"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-6 border-t border-[var(--rule)] pt-5">
                      <div className="text-[12px] text-[var(--ink-faint)]">
                        Nhớ nghĩa từ & thử dịch câu mẫu sang tiếng Nhật:
                      </div>
                      <p className="mt-1.5 text-[19px] font-medium leading-relaxed text-[var(--ink)]">
                        “{currentItem.payload.example_vi}”
                      </p>
                    </div>
                  </>
                )}

                {currentItem.kind === 'kanji' && (
                  <div className="flex flex-col items-center py-3 text-center">
                    <div className="font-jp text-[76px] font-semibold leading-none text-[var(--ink)]">
                      {currentItem.payload.kanji}
                    </div>
                    <p className="mt-4 text-[13.5px] text-[var(--ink-muted)]">
                      Hãy nhớ lại âm Hán Việt, âm On/Kun và từ ghép của chữ này.
                    </p>
                  </div>
                )}

                {currentItem.kind === 'grammar' && (
                  <>
                    <div className="text-[12px] text-[var(--ink-faint)]">
                      Nhớ lại cấu trúc, cách dùng & ví dụ cho mẫu ngữ pháp:
                    </div>
                    <h2 className="font-jp mt-2 text-[28px] font-semibold leading-snug text-[var(--accent)] sm:text-[32px]">
                      {currentItem.payload.pattern}
                    </h2>
                    {currentItem.payload.examples[0] && (
                      <p className="mt-4 border-t border-[var(--rule)] pt-4 text-[16px] text-[var(--ink)]">
                        “{currentItem.payload.examples[0].vi}”
                      </p>
                    )}
                  </>
                )}
              </div>

              {/* BACK FACE */}
              {revealed && (
                <div className="border-t border-[var(--border)] bg-[var(--surface-subtle)] px-6 py-6 sm:px-9 sm:py-7">
                  {currentItem.kind === 'vocab' && (
                    <>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-jp text-[22px] font-medium leading-relaxed text-[var(--ink)]">
                            {currentItem.payload.example_jp}
                          </p>
                          {showFurigana && currentItem.payload.example_reading && (
                            <p className="font-jp mt-1 text-[14px] text-[var(--ink-muted)]">
                              {currentItem.payload.example_reading}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={speakCurrent}
                          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[12px] font-medium text-[var(--ink)] hover:bg-[var(--raised)]"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                          <span>Nghe</span>
                        </button>
                      </div>

                      <div className="mt-4 border-t border-[var(--border)] pt-3 text-[13.5px] text-[var(--ink)]">
                        <span className="font-medium">Nghĩa từ: </span>
                        <span className="font-jp font-medium">{currentItem.payload.vocab_jp}</span>
                        {currentItem.payload.vocab_meaning_vi
                          ? ` — ${currentItem.payload.vocab_meaning_vi}`
                          : ''}
                      </div>
                    </>
                  )}

                  {currentItem.kind === 'kanji' && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-baseline gap-2.5">
                          <span className="text-[22px] font-semibold text-[var(--accent)]">
                            {currentItem.payload.hanViet}
                          </span>
                          {currentItem.payload.onyomi.length > 0 && (
                            <span className="font-jp rounded bg-[var(--surface)] px-2 py-0.5 text-[13px] text-[var(--ink)] border border-[var(--border)]">
                              On: {currentItem.payload.onyomi.join('・')}
                            </span>
                          )}
                          {currentItem.payload.kunyomi.length > 0 && (
                            <span className="font-jp rounded bg-[var(--surface)] px-2 py-0.5 text-[13px] text-[var(--ink)] border border-[var(--border)]">
                              Kun: {currentItem.payload.kunyomi.join('・')}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={speakCurrent}
                          className="inline-flex h-8 items-center gap-1 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[12px] font-medium text-[var(--ink)] hover:bg-[var(--raised)]"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                          <span>Nghe</span>
                        </button>
                      </div>

                      {currentItem.payload.mnemonic && (
                        <p className="text-[13.5px] text-[var(--ink-muted)]">
                          <strong className="font-medium text-[var(--ink)]">Gợi nhớ: </strong>
                          {currentItem.payload.mnemonic}
                        </p>
                      )}

                      {currentItem.payload.compounds.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {currentItem.payload.compounds.slice(0, 5).map((c) => (
                            <span
                              key={c.word}
                              className="font-jp rounded-[5px] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[13px] text-[var(--ink)]"
                            >
                              {c.word}
                              {showFurigana && c.reading ? ` (${c.reading})` : ''}
                            </span>
                          ))}
                        </div>
                      )}

                      {currentItem.payload.exampleJp && (
                        <div className="border-t border-[var(--border)] pt-3">
                          <div className="font-jp text-[16px] text-[var(--ink)]">
                            {currentItem.payload.exampleJp}
                          </div>
                          {showFurigana && currentItem.payload.exampleReading && (
                            <div className="font-jp mt-0.5 text-[13px] text-[var(--ink-muted)]">
                              {currentItem.payload.exampleReading}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {currentItem.kind === 'grammar' && (
                    <div className="space-y-3">
                      <div className="text-[16px] font-semibold text-[var(--ink)]">
                        {currentItem.payload.meaning}
                      </div>
                      <div className="rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[13.5px]">
                        <span className="font-medium text-[var(--ink)]">Cấu trúc: </span>
                        <span className="font-jp text-[var(--ink)]">
                          {currentItem.payload.formation}
                        </span>
                      </div>
                      <p className="text-[13.5px] text-[var(--ink-muted)]">
                        {currentItem.payload.usage}
                      </p>
                      {currentItem.payload.tip && (
                        <div className="flex items-start gap-2 rounded-[6px] border border-[var(--accent-border)] bg-[var(--accent-tint)] px-3 py-2 text-[12.5px] text-[var(--ink)]">
                          <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                          <span>{currentItem.payload.tip}</span>
                        </div>
                      )}
                      {currentItem.payload.examples[0] && (
                        <div className="flex items-start justify-between gap-2 border-t border-[var(--border)] pt-3">
                          <div>
                            <div className="font-jp text-[17px] font-medium text-[var(--ink)]">
                              {currentItem.payload.examples[0].jp}
                            </div>
                            {showFurigana && currentItem.payload.examples[0].reading && (
                              <div className="font-jp mt-0.5 text-[13px] text-[var(--ink-muted)]">
                                {currentItem.payload.examples[0].reading}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={speakCurrent}
                            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[12px] font-medium text-[var(--ink)] hover:bg-[var(--raised)]"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                            <span>Nghe</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Minimalist 2-button SRS Action Bar */}
            <div className="mt-5 flex items-center justify-center gap-3">
              {!revealed ? (
                <button
                  type="button"
                  onClick={() => {
                    setRevealed(true);
                    if (currentItem.kind === 'vocab') {
                      void speakJapanese(currentItem.payload.example_jp, {
                        voice: getSavedVoice(),
                        rate: getSavedRate(),
                      });
                    }
                  }}
                  className="inline-flex h-11 min-w-[240px] items-center justify-center gap-2 rounded-[8px] bg-[var(--primary)] px-6 text-[14px] font-medium text-white transition-colors hover:bg-[var(--primary-hover)]"
                >
                  <span>Hiện đáp án</span>
                  <kbd className="rounded bg-white/15 px-1.5 py-0.5 text-[11px] font-normal text-white/90">
                    Space
                  </kbd>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={grading}
                    onClick={() => void handleGrade('forgot')}
                    className="inline-flex h-11 flex-1 max-w-[240px] items-center justify-center gap-2 rounded-[8px] border border-[#f3c3bd] bg-[var(--negative-tint)] px-4 text-[14px] font-medium text-[var(--negative-ink)] transition-colors hover:bg-[#ffe1dc] disabled:opacity-50"
                  >
                    <X className="h-4 w-4" />
                    <span>Chưa nhớ</span>
                    <kbd className="keycap">1</kbd>
                  </button>

                  <button
                    type="button"
                    disabled={grading}
                    onClick={() => void handleGrade('known')}
                    className="inline-flex h-11 flex-1 max-w-[240px] items-center justify-center gap-2 rounded-[8px] border border-[#a8e6c1] bg-[var(--positive-tint)] px-4 text-[14px] font-medium text-[var(--positive-ink)] transition-colors hover:bg-[#c8f5d6] disabled:opacity-50"
                  >
                    <Check className="h-4 w-4" />
                    <span>Đã nhớ</span>
                    <kbd className="keycap">2</kbd>
                  </button>
                </>
              )}
            </div>

            <div className="mt-3 text-center text-[11.5px] text-[var(--ink-faint)]">
              Phím tắt: <kbd className="keycap">Space</kbd> lật thẻ · <kbd className="keycap">1</kbd>{' '}
              chưa nhớ · <kbd className="keycap">2</kbd> đã nhớ · <kbd className="keycap">R</kbd>{' '}
              nghe · <kbd className="keycap">Z</kbd> tập trung
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
