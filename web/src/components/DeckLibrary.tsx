import { ArrowUpRight, Download, Edit3, Play, Plus, Trash2 } from 'lucide-react';
import { api } from '../api';
import { DeckSummary } from '../types';

interface DeckLibraryProps {
  decks: DeckSummary[];
  loading: boolean;
  onStartImport: () => void;
  onOpenStudy: (deckId: string) => void;
  onOpenEditor: (deckId: string) => void;
  onDeleteDeck: (deckId: string) => void;
}

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return '—';
  }
}

export function DeckLibrary({
  decks,
  loading,
  onStartImport,
  onOpenStudy,
  onOpenEditor,
  onDeleteDeck,
}: DeckLibraryProps) {
  const totalCards = decks.reduce((sum, d) => sum + d.totalCards, 0);
  const masteredCards = decks.reduce((sum, d) => sum + d.masteredCards, 0);
  const dueCards = totalCards - masteredCards;
  const masteryPct = totalCards > 0 ? Math.round((masteredCards / totalCards) * 100) : 0;

  return (
    <div className="mx-auto w-full max-w-[1140px]">
      {/* Page title row */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-semibold tracking-tight text-[var(--ink)]">
            Thư viện bài học
          </h1>
          <p className="mt-1 text-[14px] text-[var(--ink-muted)]">
            {totalCards === 0
              ? 'Chưa có bộ đề nào — nhập trực tiếp video từ NotebookLM để tạo quiz.'
              : dueCards > 0
                ? `${dueCards} câu cần ôn tập trong tổng số ${totalCards} thẻ của ${decks.length} bài học.`
                : `Bạn đã thuộc toàn bộ ${totalCards} thẻ trên ${decks.length} bài học.`}
          </p>
        </div>

        <button
          type="button"
          onClick={onStartImport}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 text-[13.5px] font-medium text-white transition-colors hover:bg-[var(--accent-hover)]"
        >
          <Plus className="h-4 w-4" />
          <span>Nhập bài từ NotebookLM</span>
        </button>
      </div>

      {/* 1px hairline KPI strip (no tinted icon tiles, no shadows) */}
      <div className="mt-6 grid grid-cols-2 border-y border-[var(--border)] sm:grid-cols-4">
        <div className="py-4 pr-4 sm:border-r sm:border-[var(--border)]">
          <div className="text-[12.5px] text-[var(--ink-muted)]">Cần ôn tập</div>
          <div className="font-mono-num mt-1 text-[32px] font-normal leading-none text-[var(--ink)]">
            {dueCards}
            <span className="ml-1.5 font-sans text-[13px] text-[var(--ink-faint)]">thẻ</span>
          </div>
        </div>

        <div className="py-4 sm:border-r sm:border-[var(--border)] sm:px-5">
          <div className="text-[12.5px] text-[var(--ink-muted)]">Đã thuộc</div>
          <div className="font-mono-num mt-1 text-[22px] font-normal leading-tight text-[var(--ink)]">
            {masteredCards}
            <span className="ml-1.5 text-[13px] text-[var(--positive)]">
              {totalCards > 0 ? `${masteryPct}%` : '—'}
            </span>
          </div>
        </div>

        <div className="border-t border-[var(--border)] py-4 pr-4 sm:border-r sm:border-t-0 sm:px-5">
          <div className="text-[12.5px] text-[var(--ink-muted)]">Tổng số thẻ</div>
          <div className="font-mono-num mt-1 text-[22px] font-normal leading-tight text-[var(--ink)]">
            {totalCards}
          </div>
        </div>

        <div className="border-t border-[var(--border)] py-4 sm:border-t-0 sm:pl-5">
          <div className="text-[12.5px] text-[var(--ink-muted)]">Số bài học</div>
          <div className="font-mono-num mt-1 text-[22px] font-normal leading-tight text-[var(--ink)]">
            {decks.length}
          </div>
        </div>
      </div>

      {/* Decks table */}
      <div className="mt-6">
        {loading ? (
          <div className="rounded-lg border border-[var(--border)] px-5 py-12 text-center text-[13.5px] text-[var(--ink-muted)]">
            Đang tải danh sách bài học...
          </div>
        ) : decks.length === 0 ? (
          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-6 py-12">
            <div className="max-w-lg">
              <h2 className="text-[16px] font-semibold text-[var(--ink)]">
                Bắt đầu từ video tiếng Nhật đầu tiên của bạn
              </h2>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--ink-muted)]">
                Chọn sẵn một notebook trong Google NotebookLM (ví dụ notebook N4 đã nạp video Minna no
                Nihongo) hoặc dán link YouTube mới. Hệ thống sẽ tự tách toàn bộ từ vựng, câu dịch tiếng
                Việt (Mặt 1) và câu mẫu tiếng Nhật (Mặt 2).
              </p>
              <button
                type="button"
                onClick={onStartImport}
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-[13.5px] font-medium text-[var(--ink)] hover:bg-[var(--ground)]"
              >
                <Plus className="h-4 w-4" />
                <span>Mở trình nhập NotebookLM</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--border)] text-[12px] font-medium text-[var(--ink-muted)]">
                  <th className="py-2.5 pr-4 font-medium">Bài học</th>
                  <th className="py-2.5 px-3 font-medium">Tiến độ thuộc</th>
                  <th className="hidden py-2.5 px-3 text-right font-medium md:table-cell">Cập nhật</th>
                  <th className="py-2.5 pl-3 text-right font-medium">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {decks.map((deck) => {
                  const pct = deck.totalCards > 0 ? Math.round((deck.masteredCards / deck.totalCards) * 100) : 0;
                  return (
                    <tr
                      key={deck.id}
                      className="border-b border-[var(--border)] transition-colors hover:bg-[var(--surface-subtle)]"
                    >
                      <td className="py-3.5 pr-4">
                        <div className="font-medium text-[14px] text-[var(--ink)]">{deck.title}</div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-[var(--ink-faint)]">
                          {deck.notebookTitle && <span>Notebook: {deck.notebookTitle}</span>}
                          {deck.youtubeUrl && (
                            <a
                              href={deck.youtubeUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-0.5 text-[var(--ink-muted)] hover:text-[var(--ink)] hover:underline"
                            >
                              <span>Video gốc</span>
                              <ArrowUpRight className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </td>

                      <td className="w-[210px] py-3.5 px-3">
                        <div className="flex items-center justify-between text-[12px]">
                          <span className="font-mono-num text-[var(--ink)]">
                            {deck.masteredCards}/{deck.totalCards}
                          </span>
                          <span className="font-mono-num text-[var(--ink-faint)]">{pct}%</span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#ebe7dd]">
                          <div
                            className="h-full rounded-full bg-[var(--accent)] transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>

                      <td className="font-mono-num hidden py-3.5 px-3 text-right text-[12.5px] text-[var(--ink-muted)] md:table-cell">
                        {formatDate(deck.updatedAt)}
                      </td>

                      <td className="py-3.5 pl-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenStudy(deck.id)}
                            className="inline-flex h-8 items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[12.5px] font-medium text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                          >
                            <Play className="h-3.5 w-3.5 fill-current" />
                            <span>Học</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onOpenEditor(deck.id)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] text-[var(--ink-muted)] hover:bg-[var(--ground)] hover:text-[var(--ink)]"
                            title="Xem & sửa thẻ"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>

                          <a
                            href={api.exportCsvUrl(deck.id)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] text-[var(--ink-muted)] hover:bg-[var(--ground)] hover:text-[var(--ink)]"
                            title="Xuất CSV (Anki / Quizlet)"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </a>

                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Xoá bài học "${deck.title}"?`)) {
                                onDeleteDeck(deck.id);
                              }
                            }}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] text-[var(--ink-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                            title="Xoá bài học"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
