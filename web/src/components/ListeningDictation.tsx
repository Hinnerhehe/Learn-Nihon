import { Check, Eye, Lightbulb, RotateCcw, Volume2, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { QuizCard } from '../types';
import {
  convertRomajiAtCaret,
  diffJapaneseAnswer,
  finalizeRomajiInput,
  getSavedRomajiIme,
  JapaneseDiffResult,
  setSavedRomajiIme,
} from '../utils/japanese';
import { normalizeDictationCard } from '../utils/listening';
import {
  prefetchJapaneseAudio,
  speakJapanese,
  SpeechPlaybackState,
  stopJapaneseAudio,
  subscribeSpeechState,
  TtsRate,
  TtsVoice,
} from '../utils/speech';
import { ListeningAudioBar } from './ListeningAudioBar';

interface ListeningDictationProps {
  card: QuizCard;
  nextCard: QuizCard | null;
  questionKey: string;
  showFurigana: boolean;
  voice: TtsVoice;
  onVoiceChange: (voice: TtsVoice) => void;
  speechRate: TtsRate;
  onSpeechRateChange: (rate: TtsRate) => void;
  autoPlay: boolean;
  onAutoPlayChange: (enabled: boolean) => void;
  onAnswerResolved: (cardId: string, correctFirstTry: boolean) => void;
  onAdvance: (result: 'known' | 'forgot') => void;
  grading: boolean;
}

export function ListeningDictation({
  card,
  nextCard,
  questionKey,
  showFurigana,
  voice,
  onVoiceChange,
  speechRate,
  onSpeechRateChange,
  autoPlay,
  onAutoPlayChange,
  onAnswerResolved,
  onAdvance,
  grading,
}: ListeningDictationProps) {
  const [typedAnswer, setTypedAnswer] = useState('');
  const [romajiIme, setRomajiIme] = useState<boolean>(() => getSavedRomajiIme());
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [diffResult, setDiffResult] = useState<JapaneseDiffResult | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [hadWrongAttempt, setHadWrongAttempt] = useState(false);
  const [resolvedReported, setResolvedReported] = useState(false);
  const [playCount, setPlayCount] = useState(0);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [playbackState, setPlaybackState] = useState<SpeechPlaybackState>('idle');

  const inputRef = useRef<HTMLInputElement>(null);
  const isComposingRef = useRef(false);

  const sentenceVariant = useMemo(() => normalizeDictationCard(card), [card]);
  const nextSentenceTts = useMemo(
    () => (nextCard ? normalizeDictationCard(nextCard).ttsText : null),
    [nextCard],
  );

  useEffect(() => subscribeSpeechState(setPlaybackState), []);

  // Reset per-question state and auto-focus input
  useEffect(() => {
    setTypedAnswer('');
    setHintLevel(0);
    setDiffResult(null);
    setRevealed(false);
    setHadWrongAttempt(false);
    setResolvedReported(false);
    setPlayCount(0);
    setAutoplayBlocked(false);
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  }, [questionKey]);

  const playSentence = useCallback(
    async (overrideRate?: TtsRate, overrideVoice?: TtsVoice, isAuto = false) => {
      const ok = await speakJapanese(sentenceVariant.ttsText, {
        rate: overrideRate ?? speechRate,
        voice: overrideVoice ?? voice,
      });
      if (ok) {
        setPlayCount((c) => c + 1);
        setAutoplayBlocked(false);
      } else if (isAuto) {
        setAutoplayBlocked(true);
      }
    },
    [sentenceVariant.ttsText, speechRate, voice],
  );

  // Auto-play current sentence & prefetch next sentence
  useEffect(() => {
    if (autoPlay) {
      void playSentence(undefined, undefined, true);
    }
    if (nextSentenceTts) {
      prefetchJapaneseAudio(nextSentenceTts, voice);
    }
    return () => {
      stopJapaneseAudio();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questionKey]);

  const reportOutcomeOnce = useCallback(
    (correctFirstTry: boolean) => {
      if (resolvedReported) return;
      setResolvedReported(true);
      onAnswerResolved(card.id, correctFirstTry);
    },
    [resolvedReported, card.id, onAnswerResolved],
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

  const handleCheck = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (revealed) {
      if (!grading) {
        const passed = Boolean(diffResult?.exact) && !hadWrongAttempt;
        onAdvance(passed ? 'known' : 'forgot');
      }
      return;
    }

    const rawRes = diffJapaneseAnswer(
      typedAnswer,
      sentenceVariant.example_jp,
      sentenceVariant.example_reading,
    );
    if (romajiIme) {
      const finalTyped = finalizeRomajiInput(typedAnswer);
      if (finalTyped !== typedAnswer && !rawRes.exact) {
        const finalizedRes = diffJapaneseAnswer(
          finalTyped,
          sentenceVariant.example_jp,
          sentenceVariant.example_reading,
        );
        if (finalizedRes.exact || finalizedRes.similarity >= rawRes.similarity) {
          setTypedAnswer(finalTyped);
        }
      }
    }
    const res = rawRes;
    setDiffResult(res);

    if (res.exact) {
      const firstTrySuccess = !hadWrongAttempt;
      reportOutcomeOnce(firstTrySuccess);
      setRevealed(true);
    } else {
      setHadWrongAttempt(true);
      reportOutcomeOnce(false);
      requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    }
  };

  const handleRevealAnswer = () => {
    if (!revealed) {
      if (typedAnswer.trim()) {
        setDiffResult(
          diffJapaneseAnswer(
            typedAnswer,
            sentenceVariant.example_jp,
            sentenceVariant.example_reading,
          ),
        );
      }
      setHadWrongAttempt(true);
      reportOutcomeOnce(false);
      setRevealed(true);
    }
  };

  const handleCycleHint = useCallback(() => {
    setHintLevel((prev) => (prev < 2 ? ((prev + 1) as 0 | 1 | 2) : 2));
  }, []);

  // Safe shortcuts that work even while typing inside the dictation input!
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Ctrl+Space or Alt+R -> Replay sentence
      if ((e.ctrlKey && e.code === 'Space') || (e.altKey && (e.key === 'r' || e.key === 'R'))) {
        e.preventDefault();
        void playSentence();
        return;
      }
      // Alt+S -> Play slow 0.75x
      if (e.altKey && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        void playSentence(0.75);
        return;
      }
      // Alt+H -> Reveal progressive hint
      if (e.altKey && (e.key === 'h' || e.key === 'H')) {
        e.preventDefault();
        handleCycleHint();
        return;
      }

      const target = e.target as HTMLElement | null;
      const inInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      if (inInput) return;

      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        void playSentence();
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        void playSentence(0.75);
      } else if (e.key === 'Enter' && revealed && !grading) {
        e.preventDefault();
        const passed = Boolean(diffResult?.exact) && !hadWrongAttempt;
        onAdvance(passed ? 'known' : 'forgot');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [playSentence, handleCycleHint, revealed, grading, diffResult, hadWrongAttempt, onAdvance]);

  const exactSuccess = Boolean(diffResult?.exact);
  const readingLength = sentenceVariant.example_reading
    ? Array.from(sentenceVariant.example_reading.replace(/[\s。、！？!?]/g, '')).length
    : Array.from(sentenceVariant.example_jp.replace(/[\s。、！？!?]/g, '')).length;

  return (
    <div>
      <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
        <div className="px-6 py-6 sm:px-8 sm:py-7">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11.5px] font-medium uppercase tracking-wider text-[var(--ink-faint)]">
              Nghe xong chép lại câu · Chấp nhận Kanji hoặc Hiragana
            </span>

            {!revealed && (
              <button
                type="button"
                onClick={handleCycleHint}
                disabled={hintLevel >= 2}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[12px] transition-colors ${
                  hintLevel > 0
                    ? 'border-[#ebd5a3] bg-[var(--warning-tint)] font-medium text-[var(--warning)]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]'
                } disabled:opacity-70`}
                title="Mở thêm gợi ý (Alt+H)"
              >
                <Lightbulb className="h-3.5 w-3.5" />
                <span>
                  {hintLevel === 0
                    ? 'Gợi ý nghĩa'
                    : hintLevel === 1
                      ? 'Gợi ý từ khóa'
                      : 'Đã mở đủ gợi ý'}
                </span>
                <kbd className="keycap">Alt+H</kbd>
              </button>
            )}
          </div>

          {/* Audio Player */}
          <div className="mt-4">
            <ListeningAudioBar
              promptLabel="Nghe câu"
              playCount={playCount}
              playbackState={playbackState}
              autoplayBlocked={autoplayBlocked}
              voice={voice}
              onVoiceChange={(v) => {
                onVoiceChange(v);
                void playSentence(speechRate, v);
              }}
              rate={speechRate}
              onRateChange={(r) => {
                onSpeechRateChange(r);
                void playSentence(r, voice);
              }}
              autoPlay={autoPlay}
              onAutoPlayChange={onAutoPlayChange}
              onPlay={(overrideRate) => void playSentence(overrideRate)}
              replayShortcut="Alt+R"
              slowShortcut="Alt+S"
            />
          </div>

          {/* Progressive Hints */}
          {!revealed && hintLevel >= 1 && (
            <div className="mt-3.5 space-y-2 rounded-lg border border-[#ebd5a3] bg-[var(--warning-tint)] px-4 py-3 text-[13.5px] text-[var(--warning)]">
              <div>
                <span className="font-medium">Nghĩa câu:</span> “{sentenceVariant.example_vi}”
              </div>
              {hintLevel >= 2 && (
                <div className="border-t border-[#ebd5a3]/70 pt-2">
                  <span className="font-medium">Từ trọng tâm:</span>{' '}
                  <span className="font-jp font-semibold text-[var(--ink)]">{card.vocab_jp}</span>
                  {showFurigana && card.reading && card.reading !== card.vocab_jp
                    ? ` (${card.reading})`
                    : ''}
                  {card.vocab_meaning_vi ? ` — ${card.vocab_meaning_vi}` : ''}
                  <span className="ml-2 text-[12px] opacity-80">
                    (khoảng {readingLength} ký tự kana)
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Dictation Input Form */}
          <form onSubmit={handleCheck} className="mt-5">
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
                disabled={revealed}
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
                    ? 'Nghe rồi chép lại bằng Romaji (VD: gakkounotoshokanwo...)...'
                    : 'Nghe rồi chép lại câu tiếng Nhật (Kanji hoặc Hiragana)...'
                }
                className="font-jp h-11 flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3.5 text-[16px] text-[var(--ink)] placeholder:font-sans placeholder:text-[13.5px] placeholder:text-[var(--ink-faint)] focus:border-[var(--ink)] focus:bg-[var(--surface)] focus:outline-none disabled:opacity-70"
              />

              {!revealed && (
                <div className="flex shrink-0 gap-2">
                  <button
                    type="submit"
                    className="h-11 rounded-lg bg-[var(--ink)] px-4 text-[13.5px] font-medium text-white hover:bg-[var(--primary-hover)]"
                  >
                    Kiểm tra
                  </button>
                  <button
                    type="button"
                    onClick={handleRevealAnswer}
                    className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] font-medium text-[var(--ink-muted)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
                    title="Xem đáp án ngay"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Đáp án</span>
                  </button>
                </div>
              )}
            </div>
          </form>

          {/* Character-level Diff Feedback */}
          {diffResult && (
            <div
              className={`mt-4 rounded-xl border px-4 py-3.5 ${
                diffResult.exact
                  ? 'border-[#b7dfc8] bg-[var(--positive-tint)]'
                  : 'border-[var(--border-strong)] bg-[var(--surface-subtle)]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                <div className="flex items-center gap-1.5 font-semibold">
                  {diffResult.exact ? (
                    <span className="inline-flex items-center gap-1.5 text-[var(--positive)]">
                      <Check className="h-4 w-4" />
                      {diffResult.matchedReading
                        ? 'Chép chính xác 100% (khớp cách đọc Hiragana)!'
                        : 'Chép chính xác tuyệt đối 100%!'}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-[var(--ink)]">
                      <X className="h-4 w-4 text-[var(--negative)]" />
                      <span className="num">
                        Độ khớp {Math.round(diffResult.similarity * 100)}%
                      </span>
                      <span className="font-normal text-[var(--ink-muted)]">
                        (soi theo {diffResult.comparedAgainst === 'reading' ? 'Hiragana' : 'Kanji'})
                      </span>
                    </span>
                  )}
                </div>

                {!diffResult.exact && !revealed && (
                  <button
                    type="button"
                    onClick={() => {
                      setTypedAnswer('');
                      setDiffResult(null);
                      inputRef.current?.focus();
                    }}
                    className="inline-flex items-center gap-1 text-[12px] text-[var(--ink-muted)] hover:text-[var(--ink)]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Xoá gõ lại</span>
                  </button>
                )}
              </div>

              {/* Character-by-character diff strip */}
              {!diffResult.exact && diffResult.segments.length > 0 && (
                <div className="mt-2.5">
                  <div className="font-jp rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-[18px] leading-relaxed tracking-wide">
                    {diffResult.segments.map((seg, idx) => {
                      if (seg.kind === 'equal') {
                        return (
                          <span key={idx} className="text-[var(--positive)]">
                            {seg.typedText}
                          </span>
                        );
                      }
                      if (seg.kind === 'extra') {
                        return (
                          <span
                            key={idx}
                            className="mx-0.5 rounded bg-[var(--negative-tint)] px-1 text-[var(--negative-ink)] line-through"
                            title="Gõ thừa"
                          >
                            {seg.typedText}
                          </span>
                        );
                      }
                      if (seg.kind === 'replace') {
                        return (
                          <span key={idx} className="mx-0.5 inline-flex items-baseline gap-0.5">
                            <span
                              className="rounded bg-[var(--negative-tint)] px-1 text-[var(--negative-ink)] underline decoration-[var(--negative)] decoration-wavy underline-offset-4"
                              title="Chữ gõ chưa khớp"
                            >
                              {seg.typedText}
                            </span>
                            {revealed && (
                              <span
                                className="rounded bg-[var(--accent-tint)] px-1 font-medium text-[var(--accent)]"
                                title="Chữ đúng"
                              >
                                {seg.expectedText}
                              </span>
                            )}
                          </span>
                        );
                      }
                      // missing
                      const missingChars = Array.from(seg.expectedText);
                      const mask =
                        missingChars.length <= 4
                          ? '＿'.repeat(missingChars.length)
                          : `＿×${missingChars.length}`;
                      return (
                        <span
                          key={idx}
                          className={`mx-0.5 rounded px-1 ${
                            revealed
                              ? 'bg-[var(--accent-tint)] font-medium text-[var(--accent)] underline decoration-[var(--accent)] underline-offset-4'
                              : 'border border-dashed border-[#e0b86c] bg-[var(--warning-tint)] text-[var(--warning)]'
                          }`}
                          title={revealed ? 'Chữ bị thiếu' : 'Còn thiếu chữ tại vị trí này'}
                        >
                          {revealed ? seg.expectedText : mask}
                        </span>
                      );
                    })}
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-[var(--ink-muted)]">
                    <span>
                      <strong className="text-[var(--positive)]">Xanh</strong>: khớp
                    </span>
                    <span>
                      <strong className="text-[var(--negative)]">Đỏ</strong>: sai hoặc thừa
                    </span>
                    <span>
                      <strong className="text-[var(--warning)]">
                        {revealed ? 'Xanh dương' : '＿'}
                      </strong>
                      : {revealed ? 'phần nghe thiếu' : 'chỗ nghe thiếu (nghe chậm rồi sửa lại)'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Full Answer Panel (when exact match or user clicked Reveal) */}
        {revealed && (
          <div className="border-t border-[var(--border)] bg-[var(--surface-subtle)] px-6 py-5 sm:px-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11.5px] font-medium uppercase tracking-wider text-[var(--ink-faint)]">
                Đáp án câu mẫu đầy đủ
              </span>
              <button
                type="button"
                onClick={() => void playSentence()}
                className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[12px] font-medium text-[var(--ink)] hover:bg-[var(--ground)]"
              >
                <Volume2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>Nghe đối chiếu</span>
              </button>
            </div>

            <p className="font-jp mt-2.5 text-[22px] font-medium leading-relaxed text-[var(--ink)] sm:text-[24px]">
              {sentenceVariant.example_jp}
            </p>
            {showFurigana && sentenceVariant.example_reading && (
              <p className="font-jp mt-1 text-[14px] leading-relaxed text-[var(--ink-muted)]">
                {sentenceVariant.example_reading}
              </p>
            )}
            <p className="mt-2 text-[14px] text-[var(--ink)]">“{sentenceVariant.example_vi}”</p>

            <div className="mt-3.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1 border-t border-[var(--border)] pt-3 text-[13px]">
              <span className="font-medium text-[var(--ink-muted)]">Từ trọng tâm:</span>
              <span className="font-jp font-semibold text-[var(--ink)]">{card.vocab_jp}</span>
              {card.reading && card.reading !== card.vocab_jp && (
                <span className="font-jp text-[var(--ink-muted)]">({card.reading})</span>
              )}
              {card.vocab_meaning_vi && (
                <span className="text-[var(--ink)]">— {card.vocab_meaning_vi}</span>
              )}
            </div>

            {sentenceVariant.otherExamples.length > 0 && (
              <div className="mt-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-[12.5px] text-[var(--ink-muted)]">
                <div className="font-medium text-[var(--ink)]">Câu mẫu bổ sung cùng thẻ:</div>
                {sentenceVariant.otherExamples.map((alt, i) => (
                  <div key={i} className="mt-1">
                    <span className="font-jp text-[var(--ink)]">{alt.example_jp}</span>
                    {alt.example_vi ? ` — ${alt.example_vi}` : ''}
                  </div>
                ))}
              </div>
            )}

            {card.note && (
              <p className="mt-2 text-[12.5px] text-[var(--ink-muted)]">Ghi chú: {card.note}</p>
            )}

            {/* Next actions */}
            <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
              {!exactSuccess && (
                <button
                  type="button"
                  onClick={() => {
                    setRevealed(false);
                    setTypedAnswer('');
                    setDiffResult(null);
                    requestAnimationFrame(() => inputRef.current?.focus());
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] font-medium text-[var(--ink)] hover:bg-[var(--ground)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Chép lại câu này</span>
                </button>
              )}

              <button
                type="button"
                disabled={grading}
                onClick={() => onAdvance(exactSuccess && !hadWrongAttempt ? 'known' : 'forgot')}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--primary)] px-4 text-[13.5px] font-medium text-white transition-colors hover:bg-[var(--primary-hover)] disabled:opacity-50"
              >
                <span>Câu tiếp theo</span>
                <kbd className="num rounded bg-white/15 px-1.5 py-0.5 text-[11px]">Enter</kbd>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Shortcut legend */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[12px] text-[var(--ink-muted)]">
        <span className="inline-flex items-center gap-1">
          <kbd className="keycap">Alt+R</kbd> / <kbd className="keycap">Ctrl+Space</kbd>
          <span>Nghe lại</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <kbd className="keycap">Alt+S</kbd>
          <span>Nghe chậm</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <kbd className="keycap">Alt+H</kbd>
          <span>Gợi ý</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <kbd className="keycap">Enter</kbd>
          <span>Kiểm tra / Câu tiếp</span>
        </span>
      </div>
    </div>
  );
}
