import { Loader2, Volume1, Volume2 } from 'lucide-react';
import { SpeechPlaybackState, TtsRate, TtsVoice } from '../utils/speech';

interface ListeningAudioBarProps {
  promptLabel: string;
  playCount: number;
  playbackState: SpeechPlaybackState;
  autoplayBlocked?: boolean;
  voice: TtsVoice;
  onVoiceChange: (voice: TtsVoice) => void;
  rate: TtsRate;
  onRateChange: (rate: TtsRate) => void;
  autoPlay: boolean;
  onAutoPlayChange: (enabled: boolean) => void;
  onPlay: (overrideRate?: TtsRate) => void;
  replayShortcut?: string;
  slowShortcut?: string;
}

export function ListeningAudioBar({
  promptLabel,
  playCount,
  playbackState,
  autoplayBlocked = false,
  voice,
  onVoiceChange,
  rate,
  onRateChange,
  autoPlay,
  onAutoPlayChange,
  onPlay,
  replayShortcut = 'R',
  slowShortcut = 'S',
}: ListeningAudioBarProps) {
  const isLoading = playbackState === 'loading';
  const isPlaying = playbackState === 'playing';

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Primary play & slow replay controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onPlay()}
            className="inline-flex h-11 items-center gap-2.5 rounded-lg bg-[var(--accent)] px-4 text-[14px] font-medium text-white transition-colors hover:bg-[var(--accent-hover)]"
            title={`Phát âm thanh (${replayShortcut})`}
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Volume2 className={`h-4 w-4 ${isPlaying ? 'animate-pulse' : ''}`} />
            )}
            <span>
              {isLoading
                ? 'Đang tải âm...'
                : isPlaying
                  ? 'Đang phát...'
                  : playCount > 0
                    ? 'Nghe lại'
                    : promptLabel}
            </span>
            <kbd className="num rounded bg-white/20 px-1.5 py-0.5 text-[11px] font-normal">
              {replayShortcut}
            </kbd>
          </button>

          <button
            type="button"
            onClick={() => onPlay(0.75)}
            className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] font-medium text-[var(--ink)] transition-colors hover:border-[var(--ink)] hover:bg-[var(--raised)]"
            title={`Nghe chậm tốc độ 0.75x (${slowShortcut})`}
          >
            <Volume1 className="h-4 w-4 text-[var(--accent)]" />
            <span>Chậm 0.75x</span>
            <kbd className="keycap ml-0.5">{slowShortcut}</kbd>
          </button>

          {playCount > 0 && (
            <span className="num text-[12px] text-[var(--ink-muted)]">
              Đã nghe {playCount} lần
            </span>
          )}
        </div>

        {/* Voice, speed & autoplay utility controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface)] text-[11.5px]">
            <button
              type="button"
              onClick={() => onVoiceChange('nanami')}
              className={`px-2 py-1 ${
                voice === 'nanami'
                  ? 'bg-[var(--nav-active)] font-medium text-[var(--ink)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
              title="Giọng nữ Nhật (Nanami Neural)"
            >
              Nữ
            </button>
            <button
              type="button"
              onClick={() => onVoiceChange('keita')}
              className={`border-l border-[var(--border)] px-2 py-1 ${
                voice === 'keita'
                  ? 'bg-[var(--nav-active)] font-medium text-[var(--ink)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
              title="Giọng nam Nhật (Keita Neural)"
            >
              Nam
            </button>
          </div>

          <div className="num inline-flex overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface)] text-[11.5px]">
            {(
              [
                { value: 0.75 as TtsRate, label: '0.75x', tip: 'Chậm' },
                { value: 1.0 as TtsRate, label: '1.0x', tip: 'Chuẩn N4' },
                { value: 1.2 as TtsRate, label: '1.2x', tip: 'Tự nhiên' },
              ] as const
            ).map((opt, idx) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onRateChange(opt.value)}
                title={opt.tip}
                className={`${idx > 0 ? 'border-l border-[var(--border)] ' : ''}px-2 py-1 ${
                  rate === opt.value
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
            onClick={() => onAutoPlayChange(!autoPlay)}
            className={`inline-flex h-[26px] items-center gap-1 rounded-md border px-2 text-[11.5px] transition-colors ${
              autoPlay
                ? 'border-[var(--accent-border)] bg-[var(--accent-tint)] font-medium text-[var(--accent)]'
                : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
            title="Tự động phát âm thanh khi chuyển sang câu mới"
          >
            <span>Tự phát</span>
          </button>
        </div>
      </div>

      {autoplayBlocked && playCount === 0 && (
        <div className="mt-2.5 text-[12px] text-[var(--ink-muted)]">
          Trình duyệt tạm chặn tự động phát âm thanh — bấm nút <strong className="text-[var(--ink)]">{promptLabel}</strong> (hoặc phím <kbd className="keycap">{replayShortcut}</kbd>) để bắt đầu nghe.
        </div>
      )}
    </div>
  );
}
