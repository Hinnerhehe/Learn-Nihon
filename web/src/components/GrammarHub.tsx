import {
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Lightbulb,
  PlayCircle,
  Volume2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { DeckSummary, GrammarLesson, GrammarLessonsResponse, GrammarPoint } from '../types';
import { speakJapanese } from '../utils/speech';

interface GrammarHubProps {
  data: GrammarLessonsResponse | null;
  loading: boolean;
  searchQuery: string;
  decks: DeckSummary[];
  onTogglePoint: (pointId: string, mastered: boolean) => Promise<void>;
  onToggleLessonAll: (lessonNumber: number, mastered: boolean) => Promise<void>;
  onOpenMatchingDeck: (deckId: string) => void;
}

export function GrammarHub({
  data,
  loading,
  searchQuery,
  decks,
  onTogglePoint,
  onToggleLessonAll,
  onOpenMatchingDeck,
}: GrammarHubProps) {
  const [selectedLessonNum, setSelectedLessonNum] = useState<number>(26);
  const [showFurigana, setShowFurigana] = useState(true);
  const [hideJapanese, setHideJapanese] = useState(false);
  const [revealedExamples, setRevealedExamples] = useState<Record<string, boolean>>({});
  const [showVideoEmbed, setShowVideoEmbed] = useState(false);

  const lessons = data?.lessons ?? [];
  const totalPoints = data?.totalPoints ?? 0;
  const masteredPoints = data?.masteredPoints ?? 0;
  const completedLessons = data?.completedLessons ?? 0;
  const masteryPct = totalPoints > 0 ? Math.round((masteredPoints / totalPoints) * 100) : 0;

  const activeLesson: GrammarLesson | null = useMemo(
    () => lessons.find((l) => l.lessonNumber === selectedLessonNum) ?? lessons[0] ?? null,
    [lessons, selectedLessonNum],
  );

  const matchingDeck = useMemo(() => {
    if (!activeLesson) return null;
    return decks.find((d) => d.lessonNumber === activeLesson.lessonNumber) ?? null;
  }, [decks, activeLesson]);

  const searchHits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const hits: Array<{ lesson: GrammarLesson; point: GrammarPoint }> = [];
    for (const lesson of lessons) {
      const lessonMatch =
        lesson.title.toLowerCase().includes(q) ||
        lesson.theme.toLowerCase().includes(q) ||
        `bài ${lesson.lessonNumber}`.includes(q);
      for (const point of lesson.points) {
        const ptMatch =
          lessonMatch ||
          point.pattern.toLowerCase().includes(q) ||
          point.meaning.toLowerCase().includes(q) ||
          point.formation.toLowerCase().includes(q) ||
          point.usage.toLowerCase().includes(q) ||
          point.tip.toLowerCase().includes(q) ||
          point.examples.some(
            (e) => e.jp.toLowerCase().includes(q) || e.vi.toLowerCase().includes(q),
          );
        if (ptMatch) hits.push({ lesson, point });
      }
    }
    return hits;
  }, [lessons, searchQuery]);

  const selectLesson = (num: number) => {
    setSelectedLessonNum(num);
    setRevealedExamples({});
    setShowVideoEmbed(false);
  };

  const renderPointCard = (lesson: GrammarLesson, point: GrammarPoint, showLessonTag = false) => {
    return (
      <article
        key={point.id}
        className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-5"
      >
        {/* Header row */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {showLessonTag && (
                <button
                  type="button"
                  onClick={() => selectLesson(lesson.lessonNumber)}
                  className="num rounded-[4px] bg-[var(--raised)] px-2 py-0.5 text-[12px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
                >
                  Bài {lesson.lessonNumber}
                </button>
              )}
              <span className="num text-[12px] font-medium text-[var(--ink-muted)]">
                Mẫu {point.order}
              </span>
            </div>

            <h3 className="font-jp mt-1.5 text-[18px] font-semibold leading-snug text-[var(--accent)]">
              {point.pattern}
            </h3>
            <p className="mt-1 text-[14.5px] font-medium text-[var(--ink)]">{point.meaning}</p>
          </div>

          <button
            type="button"
            onClick={() => void onTogglePoint(point.id, !point.mastered)}
            className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[6px] border px-3 text-[12.5px] font-medium transition-colors ${
              point.mastered
                ? 'border-[#a8e6c1] bg-[var(--positive-tint)] text-[var(--positive-ink)]'
                : 'border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink-muted)] hover:border-[var(--ink)] hover:text-[var(--ink)]'
            }`}
          >
            <Check className="h-3.5 w-3.5" />
            <span>{point.mastered ? 'Đã nắm vững' : 'Đánh dấu thuộc'}</span>
          </button>
        </div>

        {/* Formation formula box */}
        <div className="mt-4 rounded-[6px] border border-[var(--rule)] bg-[var(--raised)] px-3.5 py-2.5 text-[13.5px]">
          <span className="font-medium text-[var(--ink)]">Cấu trúc: </span>
          <span className="font-jp text-[var(--ink)]">{point.formation}</span>
        </div>

        {/* Usage notes */}
        <p className="mt-3 text-[13.5px] leading-relaxed text-[var(--ink-muted)]">
          <span className="font-medium text-[var(--ink)]">Cách dùng: </span>
          {point.usage}
        </p>

        {/* JLPT Tip */}
        {point.tip && (
          <div className="mt-3 flex items-start gap-2 rounded-[6px] border border-[var(--accent-border)] bg-[var(--accent-tint)] px-3.5 py-2.5 text-[13px] text-[var(--ink)]">
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
            <span>{point.tip}</span>
          </div>
        )}

        {/* Examples */}
        <div className="mt-4 border-t border-[var(--rule)] pt-3.5">
          <div className="mb-2 text-[12px] font-medium text-[var(--ink-muted)]">
            Ví dụ minh họa (bấm loa để nghe phát âm)
          </div>
          <div className="space-y-2.5">
            {point.examples.map((ex, idx) => {
              const exKey = `${point.id}-${idx}`;
              const isMasked = hideJapanese && !revealedExamples[exKey];

              return (
                <div
                  key={exKey}
                  className="flex items-start justify-between gap-3 rounded-[6px] border border-[var(--rule)] bg-[#fafbfc] px-3.5 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    {isMasked ? (
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedExamples((prev) => ({ ...prev, [exKey]: true }))
                        }
                        className="inline-flex items-center gap-1.5 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1 text-[12.5px] font-medium text-[var(--ink)] hover:border-[var(--ink)]"
                      >
                        <Eye className="h-3.5 w-3.5 text-[var(--accent)]" />
                        <span>Bấm để hiện câu tiếng Nhật</span>
                      </button>
                    ) : (
                      <>
                        <div className="font-jp text-[16px] font-medium leading-relaxed text-[var(--ink)]">
                          {ex.jp}
                        </div>
                        {showFurigana && ex.reading && ex.reading !== ex.jp && (
                          <div className="font-jp text-[12.5px] text-[var(--ink-muted)]">
                            {ex.reading}
                          </div>
                        )}
                      </>
                    )}
                    <div className="mt-1 text-[13.5px] text-[var(--ink-muted)]">{ex.vi}</div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void speakJapanese(ex.jp)}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] transition-colors hover:border-[var(--ink)] hover:text-[var(--ink)]"
                    title="Nghe câu ví dụ"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="mx-auto w-full max-w-[1160px]">
      {/* Page title row */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-[var(--ink)]">
            Tóm tắt Ngữ pháp N4
          </h1>
          <p className="mt-1 text-[14px] text-[var(--ink-muted)]">
            Tổng hợp {totalPoints} mẫu ngữ pháp cốt lõi Minna no Nihongo 2 (Bài 26–50) gắn kèm
            chuỗi bài giảng YouTube Ngọc Tiệp Minato.
          </p>
        </div>

        {data?.playlistUrl && (
          <a
            href={data.playlistUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] font-medium text-[var(--ink)] transition-colors hover:bg-[var(--raised)]"
          >
            <span>Mở toàn bộ Playlist</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
          </a>
        )}
      </div>

      {/* Overview KPI + Interactive 25-Lesson Jump Strip */}
      <div className="mt-6 rounded-[8px] border border-[var(--border)] bg-[var(--surface)]">
        <div className="grid grid-cols-2 divide-y divide-[var(--rule)] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="p-5">
            <div className="text-[12.5px] font-medium text-[var(--ink-muted)]">Tổng mẫu ngữ pháp</div>
            <div className="num mt-1.5 text-[28px] font-normal leading-none text-[var(--ink)]">
              {totalPoints}
              <span className="ml-1.5 text-[13px] text-[var(--ink-muted)]">mẫu</span>
            </div>
          </div>

          <div className="border-l border-[var(--rule)] p-5 sm:border-l-0">
            <div className="text-[12.5px] font-medium text-[var(--ink-muted)]">Đã nắm vững</div>
            <div className="num mt-1.5 text-[28px] font-normal leading-none text-[var(--ink)]">
              {masteredPoints}
              <span
                className={`ml-2 text-[13px] ${
                  masteryPct > 0 ? 'text-[var(--positive)]' : 'text-[var(--ink-muted)]'
                }`}
              >
                {totalPoints > 0 ? `${masteryPct}%` : '—'}
              </span>
            </div>
          </div>

          <div className="p-5">
            <div className="text-[12.5px] font-medium text-[var(--ink-muted)]">Số bài</div>
            <div className="num mt-1.5 text-[28px] font-normal leading-none text-[var(--ink)]">
              {lessons.length}
            </div>
          </div>

          <div className="border-l border-[var(--rule)] p-5 sm:border-l-0">
            <div className="text-[12.5px] font-medium text-[var(--ink-muted)]">Bài hoàn thành</div>
            <div className="num mt-1.5 text-[28px] font-normal leading-none text-[var(--ink)]">
              {completedLessons}
              <span className="ml-1 text-[14px] text-[var(--ink-muted)]">/ {lessons.length}</span>
            </div>
          </div>
        </div>

        {/* 25-Lesson Jump Map */}
        {lessons.length > 0 && (
          <div className="border-t border-[var(--rule)] px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12.5px] font-medium text-[var(--ink-muted)]">
                Chọn nhanh bài học ngữ pháp (Bài 26–50)
              </span>
              <div className="flex flex-wrap items-center gap-3 text-[12px] text-[var(--ink-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-[3px] border border-[var(--border)] bg-[var(--raised)]" />
                  <span>Chưa thuộc</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-[3px] border border-[var(--accent-border)] bg-[var(--accent-tint)]" />
                  <span>Đang học</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-[3px] bg-[var(--accent)]" />
                  <span>Đã xong</span>
                </span>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {lessons.map((l) => {
                const isSelected = !searchQuery.trim() && l.lessonNumber === activeLesson?.lessonNumber;
                const isDone = l.totalPoints > 0 && l.masteredPoints === l.totalPoints;
                const inProgress = !isDone && l.masteredPoints > 0;

                let cellClass =
                  'border-[var(--border)] bg-[var(--raised)] text-[var(--ink-muted)] hover:border-[var(--ink)] hover:text-[var(--ink)]';
                if (isSelected) {
                  cellClass = 'border-[var(--primary)] bg-[var(--primary)] font-semibold text-white';
                } else if (isDone) {
                  cellClass = 'border-[var(--accent)] bg-[var(--accent)] font-medium text-white';
                } else if (inProgress) {
                  cellClass =
                    'border-[var(--accent-border)] bg-[var(--accent-tint)] font-medium text-[var(--accent)]';
                }

                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => selectLesson(l.lessonNumber)}
                    title={`Bài ${l.lessonNumber}: ${l.theme} (${l.masteredPoints}/${l.totalPoints})`}
                    className={`num inline-flex h-8 w-9 items-center justify-center rounded-[5px] border text-[12.5px] transition-colors ${cellClass}`}
                  >
                    {l.lessonNumber}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Main Content: Search results OR Selected Lesson Summary */}
      <div className="mt-6">
        {loading ? (
          <div className="rounded-[8px] border border-[var(--border)] px-5 py-12 text-center text-[13.5px] text-[var(--ink-muted)]">
            Đang tải kiến thức ngữ pháp N4...
          </div>
        ) : searchQuery.trim() ? (
          <div>
            <div className="mb-3 text-[13px] text-[var(--ink-muted)]">
              Tìm thấy <strong className="text-[var(--ink)]">{searchHits.length}</strong> mẫu ngữ
              pháp khớp với "{searchQuery}"
            </div>
            {searchHits.length === 0 ? (
              <div className="rounded-[8px] border border-dashed border-[var(--border-strong)] px-5 py-10 text-center text-[13.5px] text-[var(--ink-muted)]">
                Không tìm thấy mẫu ngữ pháp nào phù hợp. Thử tìm theo số bài (VD: Bài 37) hoặc cấu
                trúc (VD: んです, ば, bị động, tôn kính).
              </div>
            ) : (
              <div className="space-y-4">
                {searchHits.map(({ lesson, point }) => renderPointCard(lesson, point, true))}
              </div>
            )}
          </div>
        ) : activeLesson ? (
          <div>
            {/* Lesson Header & Controls */}
            <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface-subtle)] p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="num rounded-[4px] bg-[var(--accent)] px-2 py-0.5 text-[12px] font-medium text-white">
                      Bài {activeLesson.lessonNumber}
                    </span>
                    <span className="num text-[12.5px] text-[var(--ink-muted)]">
                      {activeLesson.masteredPoints} / {activeLesson.totalPoints} mẫu đã thuộc
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-[18px] font-semibold text-[var(--ink)]">
                    {activeLesson.theme}
                  </h2>
                </div>

                {/* Prev / Next lesson */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={activeLesson.lessonNumber <= 26}
                    onClick={() => selectLesson(activeLesson.lessonNumber - 1)}
                    className="inline-flex h-8 items-center gap-1 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[12.5px] font-medium text-[var(--ink)] hover:bg-[var(--raised)] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>Bài {activeLesson.lessonNumber - 1}</span>
                  </button>
                  <button
                    type="button"
                    disabled={activeLesson.lessonNumber >= 50}
                    onClick={() => selectLesson(activeLesson.lessonNumber + 1)}
                    className="inline-flex h-8 items-center gap-1 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[12.5px] font-medium text-[var(--ink)] hover:bg-[var(--raised)] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <span>Bài {activeLesson.lessonNumber + 1}</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Utility action row */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowVideoEmbed((v) => !v)}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-[6px] border px-3 text-[12.5px] font-medium transition-colors ${
                      showVideoEmbed
                        ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                        : 'border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--raised)]'
                    }`}
                  >
                    {showVideoEmbed ? (
                      <>
                        <X className="h-3.5 w-3.5" />
                        <span>Ẩn video bài giảng</span>
                      </>
                    ) : (
                      <>
                        <PlayCircle className="h-3.5 w-3.5 text-[var(--accent)]" />
                        <span>Xem video bài giảng tại đây</span>
                      </>
                    )}
                  </button>

                  <a
                    href={activeLesson.youtubeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-8 items-center gap-1 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[12.5px] text-[var(--ink-muted)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
                  >
                    <span>YouTube</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>

                  {matchingDeck && (
                    <button
                      type="button"
                      onClick={() => onOpenMatchingDeck(matchingDeck.id)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[var(--accent-border)] bg-[var(--accent-tint)] px-3 text-[12.5px] font-medium text-[var(--accent)] hover:bg-[#dceff4]"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      <span>Học từ vựng Bài {activeLesson.lessonNumber}</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setHideJapanese((v) => !v);
                      setRevealedExamples({});
                    }}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-[6px] border px-2.5 text-[12.5px] transition-colors ${
                      hideJapanese
                        ? 'border-[var(--ink)] bg-[var(--surface)] font-medium text-[var(--ink)]'
                        : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                    title="Ẩn câu ví dụ tiếng Nhật để nhìn tiếng Việt tự dịch lại"
                  >
                    {hideJapanese ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    <span>Tự dịch ví dụ</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowFurigana((v) => !v)}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-[6px] border px-2.5 text-[12.5px] transition-colors ${
                      showFurigana
                        ? 'border-[var(--ink)] bg-[var(--surface)] font-medium text-[var(--ink)]'
                        : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    <span>Furigana</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      void onToggleLessonAll(
                        activeLesson.lessonNumber,
                        activeLesson.masteredPoints < activeLesson.totalPoints,
                      )
                    }
                    className="inline-flex h-8 items-center gap-1 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[12.5px] text-[var(--ink-muted)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>
                      {activeLesson.masteredPoints === activeLesson.totalPoints
                        ? 'Bỏ đánh dấu bài'
                        : 'Thuộc cả bài'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Optional Inline YouTube Player */}
              {showVideoEmbed && (
                <div className="mt-4 overflow-hidden rounded-[8px] border border-[var(--border)] bg-black">
                  <div className="aspect-video w-full">
                    <iframe
                      className="h-full w-full"
                      src={`https://www.youtube.com/embed/${activeLesson.youtubeId}`}
                      title={`Ngữ pháp N4 Bài ${activeLesson.lessonNumber}`}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Grammar Point Cards */}
            <div className="mt-4 space-y-4">
              {activeLesson.points.map((pt) => renderPointCard(activeLesson, pt, false))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
