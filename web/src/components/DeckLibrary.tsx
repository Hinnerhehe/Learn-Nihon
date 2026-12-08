import {
  ArrowUpRight,
  Download,
  Edit3,
  Headphones,
  MoreHorizontal,
  PenLine,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api';
import { DeckSummary } from '../types';
import { StudyQuizMode } from './StudySession';

interface DeckLibraryProps {
  decks: DeckSummary[];
  loading: boolean;
  searchQuery: string;
  onStartImport: () => void;
  onOpenStudy: (deckId: string, initialMode?: StudyQuizMode) => void;
  onOpenEditor: (deckId: string) => void;
  onDeleteDeck: (deckId: string) => void;
}

/** Shorten repetitive YouTube titles editorially while keeping full specificity */
function formatDeckDisplayTitle(deck: DeckSummary): {
  badge: string | null;
  heading: string;
  edition: string | null;
} {
  const num = deck.lessonNumber;
  const isMinna = /minna\s*no\s*nihongo/i.test(deck.title);
  const isFullEx = /bản mới\s*full\s*ví dụ/i.test(deck.title);

  if (num !== null && isMinna) {
    return {
      badge: `Bài ${num}`,
      heading: `Từ vựng bài ${num} · Minna no Nihongo`,
      edition: isFullEx ? 'Full ví dụ' : null,
    };
  }
  if (num !== null) {
    return {
      badge: `Bài ${num}`,
      heading: deck.title,
      edition: null,
    };
  }
  return { badge: null, heading: deck.title, edition: null };
}

export function DeckLibrary({
  decks,
  loading,
  searchQuery,
  onStartImport,
  onOpenStudy,
  onOpenEditor,
  onDeleteDeck,
}: DeckLibraryProps) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const totalCards = decks.reduce((sum, d) => sum + d.totalCards, 0);
  const masteredCards = decks.reduce((sum, d) => sum + d.masteredCards, 0);
  const dueCards = totalCards - masteredCards;
  const completedLessons = decks.filter(
    (d) => d.totalCards > 0 && d.masteredCards === d.totalCards,
  ).length;
  const masteryPct = totalCards > 0 ? Math.round((masteredCards / totalCards) * 100) : 0;

  // Next recommended lesson (first lesson that still has unmastered cards)
  const nextRecommendedDeck = useMemo(
    () => decks.find((d) => d.masteredCards < d.totalCards) ?? decks[0] ?? null,
    [decks],
  );

  const filteredDecks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return decks;
    return decks.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        (d.lessonNumber !== null && `bài ${d.lessonNumber}`.includes(q)) ||
        d.previewVocab.some((v) => v.toLowerCase().includes(q)),
    );
  }, [decks, searchQuery]);

  // Numbered lessons for the signature Lesson Mastery Map
  const numberedDecks = useMemo(
    () => decks.filter((d) => d.lessonNumber !== null),
    [decks],
  );

  return (
    <div className="mx-auto w-full max-w-[1160px]">
      {/* Page title row */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-[var(--ink)]">
            Thư viện bài học
          </h1>
          <p className="mt-1 text-[14px] text-[var(--ink-muted)]">
            {totalCards === 0
              ? 'Chưa có bộ đề nào. Nhập video bài học từ NotebookLM để tạo quiz.'
              : dueCards > 0
                ? nextRecommendedDeck
                  ? `Gợi ý học tiếp: Bài ${nextRecommendedDeck.lessonNumber ?? ''} (${nextRecommendedDeck.totalCards - nextRecommendedDeck.masteredCards} thẻ chưa thuộc).`
                  : `Còn ${dueCards.toLocaleString('vi-VN')} thẻ cần ôn tập trên ${decks.length} bài học.`
                : `Đã hoàn thành toàn bộ ${totalCards.toLocaleString('vi-VN')} thẻ trong ${decks.length} bài học.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {nextRecommendedDeck && (
            <button
              type="button"
              onClick={() => onOpenStudy(nextRecommendedDeck.id)}
              className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] font-medium text-[var(--ink)] transition-colors hover:bg-[var(--raised)]"
            >
              <Play className="h-3.5 w-3.5 fill-current text-[var(--accent)]" />
              <span>
                {nextRecommendedDeck.lessonNumber
                  ? `Học Bài ${nextRecommendedDeck.lessonNumber}`
                  : 'Học tiếp'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onStartImport}
            className="inline-flex h-8 items-center gap-1.5 rounded-[6px] bg-[var(--primary)] px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-[var(--primary-hover)]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Nhập từ NotebookLM</span>
          </button>
        </div>
      </div>

      {/* Overview Panel: Divided KPI Strip + Signature N4 Lesson Mastery Map */}
      <div className="mt-6 rounded-[8px] border border-[var(--border)] bg-[var(--surface)]">
        {/* 4-column divided KPI strip */}
        <div className="grid grid-cols-2 divide-y divide-[var(--rule)] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="p-5">
            <div className="text-[12.5px] font-medium text-[var(--ink-muted)]">Cần ôn tập</div>
            <div className="num mt-1.5 text-[28px] font-normal leading-none text-[var(--ink)]">
              {dueCards.toLocaleString('vi-VN')}
              <span className="ml-1.5 text-[13px] text-[var(--ink-muted)]">thẻ</span>
            </div>
          </div>

          <div className="border-l border-[var(--rule)] p-5 sm:border-l-0">
            <div className="text-[12.5px] font-medium text-[var(--ink-muted)]">Đã thuộc</div>
            <div className="num mt-1.5 text-[28px] font-normal leading-none text-[var(--ink)]">
              {masteredCards.toLocaleString('vi-VN')}
              <span
                className={`ml-2 text-[13px] ${
                  masteryPct > 0 ? 'text-[var(--positive)]' : 'text-[var(--ink-muted)]'
                }`}
              >
                {totalCards > 0 ? `${masteryPct}%` : '—'}
              </span>
            </div>
          </div>

          <div className="p-5">
            <div className="text-[12.5px] font-medium text-[var(--ink-muted)]">Tổng số thẻ</div>
            <div className="num mt-1.5 text-[28px] font-normal leading-none text-[var(--ink)]">
              {totalCards.toLocaleString('vi-VN')}
            </div>
          </div>

          <div className="border-l border-[var(--rule)] p-5 sm:border-l-0">
            <div className="text-[12.5px] font-medium text-[var(--ink-muted)]">Bài hoàn thành</div>
            <div className="num mt-1.5 text-[28px] font-normal leading-none text-[var(--ink)]">
              {completedLessons}
              <span className="ml-1 text-[14px] text-[var(--ink-muted)]">/ {decks.length}</span>
            </div>
          </div>
        </div>

        {/* Signature Product Element: Interactive N4 Lesson Mastery Map */}
        {numberedDecks.length > 0 && (
          <div className="border-t border-[var(--rule)] px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12.5px] font-medium text-[var(--ink-muted)]">
                Lộ trình bài học (bấm số bài để vào học nhanh)
              </span>
              {/* Legend swatches matching the exact tile fills */}
              <div className="flex flex-wrap items-center gap-3 text-[12px] text-[var(--ink-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-[3px] border border-[var(--border)] bg-[var(--raised)]" />
                  <span>Chưa học</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-[3px] border border-[var(--accent-border)] bg-[var(--accent-tint)]" />
                  <span>Đang học</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-[3px] bg-[var(--accent)]" />
                  <span>Hoàn thành</span>
                </span>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {numberedDecks.map((d) => {
                const isDone = d.totalCards > 0 && d.masteredCards === d.totalCards;
                const inProgress = !isDone && (d.masteredCards > 0 || d.learningCards > 0);
                let cellClass =
                  'border-[var(--border)] bg-[var(--raised)] text-[var(--ink-muted)] hover:border-[var(--ink)] hover:text-[var(--ink)]';
                if (isDone) {
                  cellClass = 'border-[var(--accent)] bg-[var(--accent)] text-white';
                } else if (inProgress) {
                  cellClass =
                    'border-[var(--accent-border)] bg-[var(--accent-tint)] font-medium text-[var(--accent)]';
                }

                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onOpenStudy(d.id)}
                    title={`Bài ${d.lessonNumber}: đã thuộc ${d.masteredCards}/${d.totalCards} thẻ`}
                    className={`num inline-flex h-8 w-9 items-center justify-center rounded-[5px] border text-[12.5px] transition-colors ${cellClass}`}
                  >
                    {d.lessonNumber}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Lesson list */}
      <div className="mt-6">
        <div className="mb-2 flex items-center justify-between text-[12.5px] text-[var(--ink-muted)]">
          <span>
            {searchQuery.trim()
              ? `Tìm thấy ${filteredDecks.length} / ${decks.length} bài học`
              : `Danh sách ${decks.length} bài học`}
          </span>
        </div>

        {loading ? (
          <div className="rounded-[8px] border border-[var(--border)] px-5 py-12 text-center text-[13.5px] text-[var(--ink-muted)]">
            Đang tải danh sách bài học...
          </div>
        ) : decks.length === 0 ? (
          <div className="rounded-[8px] border border-dashed border-[var(--border-strong)] bg-[var(--surface)] px-6 py-10">
            <h2 className="text-[15px] font-semibold text-[var(--ink)]">
              Bắt đầu từ video bài học tiếng Nhật đầu tiên
            </h2>
            <p className="mt-1 max-w-xl text-[13.5px] text-[var(--ink-muted)]">
              Chọn một notebook trong Google NotebookLM hoặc dán link YouTube mới để tách tự động từ
              vựng, câu dịch tiếng Việt và câu mẫu tiếng Nhật.
            </p>
            <button
              type="button"
              onClick={onStartImport}
              className="mt-4 inline-flex h-8 items-center gap-1.5 rounded-[6px] bg-[var(--primary)] px-3.5 text-[13px] font-medium text-white hover:bg-[var(--primary-hover)]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Nhập bài học đầu tiên</span>
            </button>
          </div>
        ) : filteredDecks.length === 0 ? (
          <div className="rounded-[8px] border border-dashed border-[var(--border-strong)] px-5 py-9 text-center text-[13.5px] text-[var(--ink-muted)]">
            Không có bài học nào khớp với từ khoá "{searchQuery}".
          </div>
        ) : (
          <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)]">
            {/* Desktop table header */}
            <div className="hidden grid-cols-[72px_1fr_176px_172px] items-center border-b border-[var(--border)] px-4 py-2.5 text-[12px] text-[var(--ink-muted)] md:grid">
              <div>Bài</div>
              <div>Nội dung & từ vựng tiêu biểu</div>
              <div className="text-right">Tiến độ thuộc</div>
              <div className="text-right">Thao tác</div>
            </div>

            <div className="divide-y divide-[var(--rule)]" ref={menuRef}>
              {filteredDecks.map((deck) => {
                const pct =
                  deck.totalCards > 0
                    ? Math.round((deck.masteredCards / deck.totalCards) * 100)
                    : 0;
                const { badge, heading, edition } = formatDeckDisplayTitle(deck);
                const menuOpen = openMenuId === deck.id;

                return (
                  <div
                    key={deck.id}
                    className="group relative flex flex-col gap-3 px-4 py-3.5 transition-colors first:rounded-t-[8px] last:rounded-b-[8px] hover:bg-[#fafbfc] md:grid md:grid-cols-[72px_1fr_176px_172px] md:items-center md:gap-4"
                  >
                    {/* Lesson badge */}
                    <div className="flex items-center justify-between md:block">
                      {badge ? (
                        <span
                          className={`num inline-flex h-6 items-center rounded-[4px] px-2 text-[12px] font-medium whitespace-nowrap ${
                            pct === 100
                              ? 'bg-[var(--positive-tint)] text-[var(--positive-ink)]'
                              : pct > 0
                                ? 'bg-[var(--accent-tint)] text-[var(--accent)]'
                                : 'bg-[var(--raised)] text-[var(--ink-muted)]'
                          }`}
                        >
                          {badge}
                        </span>
                      ) : (
                        <span className="text-[12px] text-[var(--ink-muted)]">—</span>
                      )}

                      {/* Mobile compact progress */}
                      <span className="num text-[12.5px] text-[var(--ink-muted)] md:hidden">
                        <strong className="font-medium text-[var(--ink)]">
                          {deck.masteredCards}
                        </strong>{' '}
                        / {deck.totalCards} thẻ
                      </span>
                    </div>

                    {/* Main editorial identity + real Japanese vocab preview */}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenStudy(deck.id)}
                          className="truncate text-left text-[14.5px] font-medium text-[var(--ink)] hover:text-[var(--accent)]"
                        >
                          {heading}
                        </button>
                        {edition && (
                          <span className="rounded-[4px] bg-[var(--raised)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--ink-muted)] whitespace-nowrap">
                            {edition}
                          </span>
                        )}
                      </div>

                      {deck.previewVocab && deck.previewVocab.length > 0 && (
                        <div className="font-jp mt-1 truncate text-[13px] text-[var(--ink-muted)]">
                          {deck.previewVocab.join('  ·  ')}
                        </div>
                      )}
                    </div>

                    {/* Desktop right-aligned progress */}
                    <div className="hidden md:block">
                      <div className="num flex items-baseline justify-end gap-1 text-[13px]">
                        <span className="font-medium text-[var(--ink)]">{deck.masteredCards}</span>
                        <span className="text-[var(--ink-muted)]">/ {deck.totalCards}</span>
                        <span className="ml-2 w-9 text-right text-[12px] text-[var(--ink-muted)]">
                          {pct}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--nav-active)]">
                        {pct > 0 && (
                          <div
                            className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-200"
                            style={{ width: `${pct}%` }}
                          />
                        )}
                      </div>
                    </div>

                    {/* Clean primary row action + quick listening button + quiet overflow menu */}
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenStudy(deck.id, 'flashcard')}
                        className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[12.5px] font-medium text-[var(--ink)] transition-colors hover:border-[var(--ink)] hover:bg-[var(--raised)]"
                      >
                        <Play className="h-3 w-3 fill-current text-[var(--accent)]" />
                        <span>Học bài</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenStudy(deck.id, 'listen-choice')}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] text-[var(--accent)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-tint)]"
                        title="Luyện nghe bài này (Nghe chọn từ / Chép câu)"
                        aria-label="Luyện nghe bài này"
                      >
                        <Headphones className="h-3.5 w-3.5" />
                      </button>

                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setOpenMenuId(menuOpen ? null : deck.id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--ink-muted)] transition-colors hover:bg-[var(--raised)] hover:text-[var(--ink)]"
                          aria-label="Thao tác khác"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </button>

                        {menuOpen && (
                          <div className="absolute right-0 z-30 mt-1 w-48 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] py-1 shadow-[0_6px_20px_rgba(0,0,0,0.08)]">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                onOpenStudy(deck.id, 'listen-choice');
                              }}
                              className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px] text-[var(--ink)] hover:bg-[var(--raised)]"
                            >
                              <Headphones className="h-3.5 w-3.5 text-[var(--accent)]" />
                              <span>Nghe chọn lại từ</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                onOpenStudy(deck.id, 'listen-dictation');
                              }}
                              className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px] text-[var(--ink)] hover:bg-[var(--raised)]"
                            >
                              <PenLine className="h-3.5 w-3.5 text-[var(--accent)]" />
                              <span>Nghe chép lại câu</span>
                            </button>

                            <div className="my-1 border-t border-[var(--rule)]" />

                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                onOpenEditor(deck.id);
                              }}
                              className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px] text-[var(--ink)] hover:bg-[var(--raised)]"
                            >
                              <Edit3 className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
                              <span>Chỉnh sửa thẻ</span>
                            </button>

                            {deck.youtubeUrl && (
                              <a
                                href={deck.youtubeUrl}
                                target="_blank"
                                rel="noreferrer"
                                onClick={() => setOpenMenuId(null)}
                                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px] text-[var(--ink)] hover:bg-[var(--raised)]"
                              >
                                <ArrowUpRight className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
                                <span>Mở video gốc</span>
                              </a>
                            )}

                            <a
                              href={api.exportCsvUrl(deck.id)}
                              onClick={() => setOpenMenuId(null)}
                              className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px] text-[var(--ink)] hover:bg-[var(--raised)]"
                            >
                              <Download className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
                              <span>Xuất CSV (Anki)</span>
                            </a>

                            <div className="my-1 border-t border-[var(--rule)]" />

                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                if (window.confirm(`Xoá bài học "${deck.title}"?`)) {
                                  onDeleteDeck(deck.id);
                                }
                              }}
                              className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px] text-[var(--negative)] hover:bg-[var(--negative-tint)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Xoá bài học</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
