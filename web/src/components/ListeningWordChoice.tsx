import { Check, Lightbulb, Volume2, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { QuizCard } from '../types';
import {
  buildWordChoices,
  getWordChoiceTtsText,
  normalizeDictationCard,
} from '../utils/listening';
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

export type WordChoiceAudioSource = 'vocab' | 'sentence';
export type WordChoiceOptionDisplay = 'jp' | 'vi';

interface ListeningWordChoiceProps {
  card: QuizCard;
  deckCards: QuizCard[];
  nextCard: QuizCard | null;
  questionKey: string;
  showFurigana: boolean;
  voice: TtsVoice;
  onVoiceChange: (voice: TtsVoice) => void;
  speechRate: TtsRate;
  onSpeechRateChange: (rate: TtsRate) => void;
  autoPlay: boolean;
  onAutoPlayChange: (enabled: boolean) => void;
  audioSource: WordChoiceAudioSource;
  onAudioSourceChange: (src: WordChoiceAudioSource) => void;
  optionDisplay: WordChoiceOptionDisplay;
  onOptionDisplayChange: (display: WordChoiceOptionDisplay) => void;
  onToggleFurigana: () => void;
  onAnswerResolved: (cardId: string, correct: boolean) => void;
  onAdvance: (result: 'known' | 'forgot') => void;
  grading: boolean;
}

export function ListeningWordChoice({
  card,
  deckCards,
  nextCard,
  questionKey,
  showFurigana,
  voice,
  onVoiceChange,
  speechRate,
  onSpeechRateChange,
  autoPlay,
  onAutoPlayChange,
  audioSource,
  onAudioSourceChange,
  optionDisplay,
  onOptionDisplayChange,
  onToggleFurigana,
  onAnswerResolved,
  onAdvance,
  grading,
}: ListeningWordChoiceProps) {
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [playCount, setPlayCount] = useState(0);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [playbackState, setPlaybackState] = useState<SpeechPlaybackState>('idle');

  const choices = useMemo(
    () => buildWordChoices(card, deckCards, 4),
    // Rebuild choices whenever the question slot changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [questionKey, card.id],
  );

  const sentenceVariant = useMemo(() => normalizeDictationCard(card), [card]);
  const promptTtsText = useMemo(
    () => getWordChoiceTtsText(card, audioSource),
    [card, audioSource],
  );

  useEffect(() => subscribeSpeechState(setPlaybackState), []);

  // Reset per-question UI state
  useEffect(() => {
    setSelectedCardId(null);
    setShowHint(false);
    setPlayCount(0);
    setAutoplayBlocked(false);
  }, [questionKey]);

  const playPrompt = useCallback(
    async (overrideRate?: TtsRate, overrideVoice?: TtsVoice, isAuto = false) => {
      const ok = await speakJapanese(promptTtsText, {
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
    [promptTtsText, speechRate, voice],
  );

  // Auto-play on question load / audio source switch + prefetch next card audio
  useEffect(() => {
    if (autoPlay) {
      void playPrompt(undefined, undefined, true);
    }
    if (nextCard) {
      prefetchJapaneseAudio(getWordChoiceTtsText(nextCard, audioSource), voice);
    }
    return () => {
      stopJapaneseAudio();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questionKey, audioSource]);

  const isAnswered = selectedCardId !== null;
  const isCorrect = selectedCardId === card.id;

  const handleSelect = useCallback(
    (optionCardId: string) => {
      if (selectedCardId !== null) return;
      setSelectedCardId(optionCardId);
      onAnswerResolved(card.id, optionCardId === card.id);
    },
    [selectedCardId, card.id, onAnswerResolved],
  );

  // Keyboard shortcuts specific to Word Choice
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (!isAnswered && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < choices.length) {
          e.preventDefault();
          handleSelect(choices[idx].cardId);
        }
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        void playPrompt();
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        void playPrompt(0.75);
      } else if ((e.key === 'h' || e.key === 'H') && !isAnswered) {
        e.preventDefault();
        setShowHint((v) => !v);
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        onToggleFurigana();
      } else if (e.key === 'Enter' && isAnswered && !grading) {
        e.preventDefault();
        onAdvance(isCorrect ? 'known' : 'forgot');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isAnswered,
    isCorrect,
    choices,
    grading,
    handleSelect,
    playPrompt,
    onToggleFurigana,
    onAdvance,
  ]);

  return (
    <div>
      <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
        <div className="px-6 py-6 sm:px-8 sm:py-7">
          {/* Header & mode sub-controls */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <span className="text-[11.5px] font-medium uppercase tracking-wider text-[var(--ink-faint)]">
              Nghe chọn lại từ ·{' '}
              {audioSource === 'vocab'
                ? 'Nghe phát âm từ vựng'
                : 'Nghe câu mẫu và bắt từ trọng tâm'}
            </span>

            <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
              <div className="inline-flex overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface)]">
                <button
                  type="button"
                  onClick={() => onAudioSourceChange('vocab')}
                  className={`px-2 py-0.5 ${
                    audioSource === 'vocab'
                      ? 'bg-[var(--nav-active)] font-medium text-[var(--ink)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  Đọc từ
                </button>
                <button
                  type="button"
                  onClick={() => onAudioSourceChange('sentence')}
                  className={`border-l border-[var(--border)] px-2 py-0.5 ${
                    audioSource === 'sentence'
                      ? 'bg-[var(--nav-active)] font-medium text-[var(--ink)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  Đọc câu
                </button>
              </div>

              <div className="inline-flex overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface)]">
                <button
                  type="button"
                  onClick={() => onOptionDisplayChange('jp')}
                  className={`px-2 py-0.5 ${
                    optionDisplay === 'jp'
                      ? 'bg-[var(--nav-active)] font-medium text-[var(--ink)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  Đáp án JP
                </button>
                <button
                  type="button"
                  onClick={() => onOptionDisplayChange('vi')}
                  className={`border-l border-[var(--border)] px-2 py-0.5 ${
                    optionDisplay === 'vi'
                      ? 'bg-[var(--nav-active)] font-medium text-[var(--ink)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  Nghĩa Việt
                </button>
              </div>
            </div>
          </div>

          {/* Audio Player */}
          <div className="mt-4">
            <ListeningAudioBar
              promptLabel={audioSource === 'vocab' ? 'Nghe từ' : 'Nghe câu'}
              playCount={playCount}
              playbackState={playbackState}
              autoplayBlocked={autoplayBlocked}
              voice={voice}
              onVoiceChange={(v) => {
                onVoiceChange(v);
                void playPrompt(speechRate, v);
              }}
              rate={speechRate}
              onRateChange={(r) => {
                onSpeechRateChange(r);
                void playPrompt(r, voice);
              }}
              autoPlay={autoPlay}
              onAutoPlayChange={onAutoPlayChange}
              onPlay={(overrideRate) => void playPrompt(overrideRate)}
              replayShortcut="R"
              slowShortcut="S"
            />
          </div>

          {/* Optional Hint row before answering */}
          {!isAnswered && (
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[13px] text-[var(--ink-muted)]">
                {audioSource === 'vocab'
                  ? 'Chọn đúng từ bạn vừa nghe được (phím 1–4):'
                  : 'Chọn từ vựng xuất hiện trong câu vừa nghe (phím 1–4):'}
              </p>

              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[12px] transition-colors ${
                  showHint
                    ? 'border-[#ebd5a3] bg-[var(--warning-tint)] font-medium text-[var(--warning)]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]'
                }`}
              >
                <Lightbulb className="h-3.5 w-3.5" />
                <span>{showHint ? 'Ẩn gợi ý' : 'Gợi ý'}</span>
                <kbd className="keycap">H</kbd>
              </button>
            </div>
          )}

          {!isAnswered && showHint && (
            <div className="mt-2.5 rounded-lg border border-[#ebd5a3] bg-[var(--warning-tint)] px-3.5 py-2 text-[13px] text-[var(--warning)]">
              {optionDisplay === 'jp' ? (
                <>
                  <span className="font-medium">Gợi ý nghĩa:</span>{' '}
                  {card.vocab_meaning_vi || sentenceVariant.example_vi}
                </>
              ) : (
                <>
                  <span className="font-medium">Gợi ý chữ Nhật:</span>{' '}
                  <span className="font-jp font-medium">{card.vocab_jp}</span>
                  {showFurigana && card.reading && card.reading !== card.vocab_jp
                    ? ` (${card.reading})`
                    : ''}
                </>
              )}
            </div>
          )}

          {/* 4-Choice Grid */}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {choices.map((option, idx) => {
              const isPicked = selectedCardId === option.cardId;
              let cardStyle =
                'border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--ink)] hover:bg-[var(--raised)]';

              if (isAnswered) {
                if (option.isCorrect) {
                  cardStyle =
                    'border-[var(--positive)] bg-[var(--positive-tint)] text-[var(--positive-ink)]';
                } else if (isPicked) {
                  cardStyle =
                    'border-[var(--negative)] bg-[var(--negative-tint)] text-[var(--negative-ink)]';
                } else {
                  cardStyle =
                    'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] opacity-60';
                }
              }

              const showRuby =
                showFurigana && option.reading && option.reading !== option.vocab_jp;

              return (
                <button
                  key={option.cardId}
                  type="button"
                  disabled={isAnswered}
                  onClick={() => handleSelect(option.cardId)}
                  className={`relative flex min-h-[78px] flex-col items-start justify-center rounded-xl border px-4 py-3.5 text-left transition-colors ${cardStyle}`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <kbd className="keycap shrink-0">{idx + 1}</kbd>
                      {optionDisplay === 'jp' ? (
                        <span className="font-jp text-[20px] font-semibold leading-snug sm:text-[22px]">
                          {showRuby ? (
                            <ruby>
                              {option.vocab_jp}
                              <rt>{option.reading}</rt>
                            </ruby>
                          ) : (
                            option.vocab_jp
                          )}
                        </span>
                      ) : (
                        <span className="text-[15px] font-medium leading-snug">
                          {option.vocab_meaning_vi || option.vocab_jp}
                        </span>
                      )}
                    </div>

                    {isAnswered && option.isCorrect && (
                      <Check className="h-4 w-4 shrink-0 text-[var(--positive)]" />
                    )}
                    {isAnswered && isPicked && !option.isCorrect && (
                      <X className="h-4 w-4 shrink-0 text-[var(--negative)]" />
                    )}
                  </div>

                  {/* Reveal paired info on all 4 options after answering so learner reviews distractors too */}
                  {isAnswered && (
                    <div className="mt-1.5 pl-7 text-[12.5px] opacity-85">
                      {optionDisplay === 'jp' ? (
                        <span>{option.vocab_meaning_vi || '—'}</span>
                      ) : (
                        <span className="font-jp">
                          {option.vocab_jp}
                          {option.reading && option.reading !== option.vocab_jp
                            ? ` (${option.reading})`
                            : ''}
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Answer explanation panel */}
        {isAnswered && (
          <div className="border-t border-[var(--border)] bg-[var(--surface-subtle)] px-6 py-5 sm:px-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                className={`inline-flex items-center gap-1.5 text-[13.5px] font-semibold ${
                  isCorrect ? 'text-[var(--positive)]' : 'text-[var(--negative)]'
                }`}
              >
                {isCorrect ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Chính xác!</span>
                  </>
                ) : (
                  <>
                    <X className="h-4 w-4" />
                    <span>
                      Chưa đúng — đáp án là{' '}
                      <span className="font-jp">「{card.vocab_jp}」</span>
                    </span>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() =>
                  void speakJapanese(sentenceVariant.ttsText, { rate: speechRate, voice })
                }
                className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[12px] font-medium text-[var(--ink)] hover:bg-[var(--ground)]"
              >
                <Volume2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>Nghe câu mẫu</span>
              </button>
            </div>

            <div className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <span className="font-jp text-[18px] font-semibold text-[var(--ink)]">
                  {card.vocab_jp}
                </span>
                {card.reading && card.reading !== card.vocab_jp && (
                  <span className="font-jp text-[13.5px] text-[var(--ink-muted)]">
                    ({card.reading})
                  </span>
                )}
                {card.vocab_meaning_vi && (
                  <span className="text-[13.5px] text-[var(--ink)]">
                    — {card.vocab_meaning_vi}
                  </span>
                )}
              </div>

              <p className="font-jp mt-2.5 border-t border-[var(--rule)] pt-2.5 text-[17px] font-medium leading-relaxed text-[var(--ink)]">
                {sentenceVariant.example_jp}
              </p>
              {showFurigana && sentenceVariant.example_reading && (
                <p className="font-jp mt-0.5 text-[13px] text-[var(--ink-muted)]">
                  {sentenceVariant.example_reading}
                </p>
              )}
              <p className="mt-1 text-[13px] text-[var(--ink-muted)]">
                {sentenceVariant.example_vi}
              </p>
            </div>

            {/* Advance actions */}
            <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
              {isCorrect && (
                <button
                  type="button"
                  disabled={grading}
                  onClick={() => onAdvance('forgot')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[12.5px] font-medium text-[var(--ink-muted)] hover:border-[var(--ink)] hover:text-[var(--ink)] disabled:opacity-50"
                  title="Đánh dấu thẻ này vào danh sách cần ôn lại dù vừa chọn đúng"
                >
                  <span>Đánh dấu cần ôn lại</span>
                </button>
              )}
              <button
                type="button"
                disabled={grading}
                onClick={() => onAdvance(isCorrect ? 'known' : 'forgot')}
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
          <kbd className="keycap">1</kbd>–<kbd className="keycap">4</kbd>
          <span>Chọn đáp án</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <kbd className="keycap">R</kbd>
          <span>Nghe lại</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <kbd className="keycap">S</kbd>
          <span>Nghe chậm</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <kbd className="keycap">H</kbd>
          <span>Gợi ý</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <kbd className="keycap">F</kbd>
          <span>Furigana</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <kbd className="keycap">Enter</kbd>
          <span>Câu tiếp</span>
        </span>
      </div>
    </div>
  );
}
