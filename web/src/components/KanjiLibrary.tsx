import { Play, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { KanjiLessonsResponse } from '../types';

interface KanjiLibraryProps {
  data: KanjiLessonsResponse | null;
  loading: boolean;
  searchQuery: string;
  onStartStudy: (lessonIds: string[], initialMode?: 'flashcard' | 'compound' | 'quiz' | 'sentence') => void;
}

export function KanjiLibrary({ data, loading, searchQuery, onStartStudy }: KanjiLibraryProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const lessons = data?.lessons ?? [];
  const totalKanji = data?.totalKanji ?? 0;
  const masteredKanji = data?.masteredKanji ?? 0;
  const dueKanji = Math.max(0, totalKanji - masteredKanji);
  const masteryPct = totalKanji > 0 ? Math.round((masteredKanji / totalKanji) * 100) : 0;

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const filteredLessons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return lessons;
    return lessons.filter(
      (l) =>
        l.title.toLowerCase().includes(q) ||
        l.topicJp.toLowerCase().includes(q) ||
        l.topicReading.toLowerCase().includes(q) ||
        l.preview.some(
          (k) => k.kanji.includes(q) || k.hanViet.toLowerCase().includes(q),
        ),
    );
  }, [lessons, searchQuery]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const selectRange = (from: number, to: number) => {
    const ids = lessons
      .filter((l) => l.lessonNumber >= from && l.lessonNumber <= to)
      .map((l) => l.id);
    setSelectedIds(ids);
  };

  return (
    <div className="mx-auto w-full max-w-[1160px]">
      {/* Title row */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-[var(--ink)]">
            Kanji N4
          </h1>
          <p className="mt-1 text-[14px] text-[var(--ink-muted)]">
            {totalKanji === 0
              ? 'Chưa nạp dữ liệu giáo trình Kanji N4.'
              : dueKanji > 0
                ? `${dueKanji} chữ Kanji chưa thuộc trên tổng ${totalKanji} chữ của 24 bài chủ đề.`
                : `Đã hoàn thành toàn bộ ${totalKanji} chữ Kanji N4.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedIds.length > 0 ? (
            <>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Bỏ chọn ({selectedIds.length})</span>
              </button>
              <button
                type="button"
                onClick={() => onStartStudy(selectedIds)}
                className="inline-flex h-8 items-center gap-1.5 rounded-[6px] bg-[var(--primary)] px-3.5 text-[13px] font-medium text-white hover:bg-[var(--primary-hover)]"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Luyện {selectedIds.length} bài đã chọn</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={lessons.length === 0}
              onClick={() => onStartStudy(lessons.map((l) => l.id))}
              className="inline-flex h-8 items-center gap-1.5 rounded-[6px] bg-[var(--primary)] px-3.5 text-[13px] font-medium text-white hover:bg-[var(--primary-hover)] disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Ôn tổng hợp 24 bài</span>
            </button>
          )}
        </div>
      </div>

      {/* 4-column divided KPI panel */}
      <div className="mt-6 rounded-[8px] border border-[var(--border)] bg-[var(--surface)]">
        <div className="grid grid-cols-2 divide-y divide-[var(--rule)] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="p-5">
            <div className="text-[12.5px] font-medium text-[var(--ink-muted)]">Chữ cần ôn</div>
            <div className="num mt-1.5 text-[28px] font-normal leading-none text-[var(--ink)]">
              {dueKanji}
              <span className="ml-1.5 text-[13px] text-[var(--ink-muted)]">chữ</span>
            </div>
          </div>

          <div className="border-l border-[var(--rule)] p-5 sm:border-l-0">
            <div className="text-[12.5px] font-medium text-[var(--ink-muted)]">Đã thuộc</div>
            <div className="num mt-1.5 text-[28px] font-normal leading-none text-[var(--ink)]">
              {masteredKanji}
              <span
                className={`ml-2 text-[13px] ${
                  masteryPct > 0 ? 'text-[var(--positive)]' : 'text-[var(--ink-muted)]'
                }`}
              >
                {totalKanji > 0 ? `${masteryPct}%` : '—'}
              </span>
            </div>
          </div>

          <div className="p-5">
            <div className="text-[12.5px] font-medium text-[var(--ink-muted)]">Tổng số chữ</div>
            <div className="num mt-1.5 text-[28px] font-normal leading-none text-[var(--ink)]">
              {totalKanji}
            </div>
          </div>

          <div className="border-l border-[var(--rule)] p-5 sm:border-l-0">
            <div className="text-[12.5px] font-medium text-[var(--ink-muted)]">Giáo trình</div>
            <div className="num mt-1.5 text-[28px] font-normal leading-none text-[var(--ink)]">
              {lessons.length}
              <span className="ml-1.5 text-[13px] text-[var(--ink-muted)]">bài</span>
            </div>
          </div>
        </div>
      </div>

      {/* Multi-lesson range selector */}
      {lessons.length > 0 && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
          <span className="text-[var(--ink-muted)]">
            {searchQuery.trim()
              ? `Tìm thấy ${filteredLessons.length} bài khớp "${searchQuery}"`
              : 'Chọn cụm bài để ôn gộp nhiều bài một lượt:'}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                [1, 6],
                [7, 12],
                [13, 18],
                [19, 24],
              ] as const
            ).map(([from, to]) => (
              <button
                key={`${from}-${to}`}
                type="button"
                onClick={() => selectRange(from, to)}
                className="num h-7 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[12px] font-medium text-[var(--ink-muted)] transition-colors hover:border-[var(--ink)] hover:text-[var(--ink)]"
              >
                Bài {from}–{to}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 24 Lessons grid */}
      <div className="mt-3">
        {loading ? (
          <div className="rounded-[8px] border border-[var(--border)] px-5 py-12 text-center text-[13.5px] text-[var(--ink-muted)]">
            Đang nạp 24 bài Kanji N4...
          </div>
        ) : filteredLessons.length === 0 ? (
          <div className="rounded-[8px] border border-dashed border-[var(--border-strong)] px-6 py-10 text-center text-[13.5px] text-[var(--ink-muted)]">
            Không tìm thấy bài Kanji nào khớp "{searchQuery}".
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredLessons.map((lesson) => {
              const selected = selectedSet.has(lesson.id);
              const pct =
                lesson.totalKanji > 0
                  ? Math.round((lesson.masteredKanji / lesson.totalKanji) * 100)
                  : 0;

              return (
                <div
                  key={lesson.id}
                  className={`flex flex-col justify-between rounded-[8px] border p-5 transition-colors ${
                    selected
                      ? 'border-[var(--accent)] bg-[var(--accent-tint)]/35'
                      : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div>
                    {/* Card top row */}
                    <div className="flex items-center justify-between gap-3">
                      <label className="flex min-w-0 cursor-pointer items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleSelect(lesson.id)}
                          className="h-4 w-4 shrink-0 rounded accent-[var(--accent)]"
                        />
                        <span className="num rounded-[4px] bg-[var(--raised)] px-2 py-0.5 text-[12px] font-medium text-[var(--ink-muted)]">
                          Bài {lesson.lessonNumber}
                        </span>
                        <span className="font-jp truncate text-[16px] font-semibold text-[var(--ink)]">
                          {lesson.topicJp}
                        </span>
                        {lesson.topicReading && (
                          <span className="font-jp truncate text-[12.5px] text-[var(--ink-muted)]">
                            {lesson.topicReading}
                          </span>
                        )}
                      </label>

                      <span className="num shrink-0 text-[12.5px] text-[var(--ink-muted)]">
                        <strong className="font-medium text-[var(--ink)]">
                          {lesson.masteredKanji}
                        </strong>{' '}
                        / {lesson.totalKanji}
                      </span>
                    </div>

                    {/* Signature Kanji + Han-Viet dual-tier tiles */}
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {lesson.preview.map((k) => {
                        let tileStyle =
                          'border-[var(--border)] bg-[var(--raised)] text-[var(--ink)]';
                        let hvStyle = 'text-[var(--ink-muted)]';
                        if (k.status === 'mastered') {
                          tileStyle =
                            'border-[#a8e6c1] bg-[var(--positive-tint)] text-[var(--positive-ink)]';
                          hvStyle = 'text-[var(--positive-ink)]';
                        } else if (k.status === 'learning') {
                          tileStyle =
                            'border-[#f3c3bd] bg-[var(--negative-tint)] text-[var(--negative-ink)]';
                          hvStyle = 'text-[var(--negative-ink)]';
                        }

                        return (
                          <div
                            key={k.kanji}
                            title={`${k.kanji} (${k.hanViet})`}
                            className={`flex min-w-[46px] flex-col items-center justify-center rounded-[6px] border px-2 py-1.5 ${tileStyle}`}
                          >
                            <span className="font-jp text-[19px] font-medium leading-tight">
                              {k.kanji}
                            </span>
                            <span
                              className={`mt-0.5 text-[11px] font-medium leading-none ${hvStyle}`}
                            >
                              {k.hanViet}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Bottom progress + actions */}
                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-[var(--rule)] pt-3.5">
                    <div className="flex flex-1 items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--nav-active)]">
                        {pct > 0 && (
                          <div
                            className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-200"
                            style={{ width: `${pct}%` }}
                          />
                        )}
                      </div>
                      <span className="num text-[12px] text-[var(--ink-muted)]">{pct}%</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onStartStudy([lesson.id], 'flashcard')}
                        className="inline-flex h-7 items-center gap-1 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[12px] font-medium text-[var(--ink)] transition-colors hover:border-[var(--ink)] hover:bg-[var(--raised)]"
                      >
                        <Play className="h-3 w-3 fill-current text-[var(--accent)]" />
                        <span>Học thẻ</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onStartStudy([lesson.id], 'compound')}
                        className="inline-flex h-7 items-center rounded-[5px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[12px] text-[var(--ink-muted)] transition-colors hover:border-[var(--ink)] hover:text-[var(--ink)]"
                      >
                        Đọc từ ghép
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
