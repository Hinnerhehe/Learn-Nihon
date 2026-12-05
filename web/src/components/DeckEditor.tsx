import { ArrowLeft, Download, Play, Plus, Save, Trash2, Volume2 } from 'lucide-react';
import { useState } from 'react';
import { api } from '../api';
import { QuizCard } from '../types';
import { speakJapanese } from '../utils/speech';

interface DeckEditorProps {
  mode: 'draft' | 'edit';
  deckId?: string;
  initialTitle: string;
  initialCards: QuizCard[];
  meta?: {
    notebookTitle?: string | null;
    youtubeUrl?: string | null;
    passes?: number;
  };
  saving: boolean;
  onCancel: () => void;
  onSave: (title: string, cards: QuizCard[], startStudyAfter: boolean) => Promise<void>;
}

export function DeckEditor({
  mode,
  deckId,
  initialTitle,
  initialCards,
  meta,
  saving,
  onCancel,
  onSave,
}: DeckEditorProps) {
  const [title, setTitle] = useState(initialTitle);
  const [cards, setCards] = useState<QuizCard[]>(initialCards);
  const [error, setError] = useState<string | null>(null);

  const updateCard = (index: number, field: keyof QuizCard, value: string) => {
    setCards((prev) =>
      prev.map((card, i) => (i === index ? { ...card, [field]: value } : card)),
    );
  };

  const removeCard = (index: number) => {
    setCards((prev) => prev.filter((_, i) => i !== index));
  };

  const addEmptyCard = () => {
    setCards((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        vocab_jp: '',
        reading: '',
        vocab_meaning_vi: '',
        example_vi: '',
        example_jp: '',
        example_reading: '',
        note: '',
        status: 'new',
        correctCount: 0,
        wrongCount: 0,
        lastReviewedAt: null,
      },
    ]);
  };

  const handleSave = async (startStudyAfter: boolean) => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Vui lòng nhập tên bài học.');
      return;
    }
    const validCards = cards.filter(
      (c) => c.vocab_jp.trim() && c.example_vi.trim() && c.example_jp.trim(),
    );
    if (validCards.length === 0) {
      setError('Cần ít nhất 1 thẻ đầy đủ Từ vựng, Câu dịch tiếng Việt và Câu mẫu tiếng Nhật.');
      return;
    }
    setError(null);
    await onSave(cleanTitle, validCards, startStudyAfter);
  };

  return (
    <div className="mx-auto w-full max-w-[1180px]">
      {/* Header row */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1 text-[12.5px] text-[var(--ink-muted)] hover:text-[var(--ink)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{mode === 'draft' ? 'Quay lại nhập NotebookLM' : 'Quay lại thư viện'}</span>
          </button>

          <h1 className="mt-1.5 text-[22px] font-semibold tracking-tight text-[var(--ink)]">
            {mode === 'draft' ? 'Duyệt kết quả trích xuất trước khi lưu' : 'Chỉnh sửa bộ thẻ bài học'}
          </h1>
          <p className="mt-0.5 text-[13.5px] text-[var(--ink-muted)]">
            <span className="font-mono-num font-medium text-[var(--ink)]">{cards.length}</span> thẻ
            {meta?.notebookTitle ? ` · Nguồn: ${meta.notebookTitle}` : ''}
            {meta?.passes ? ` · Đã quét ${meta.passes} lượt` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === 'edit' && deckId && (
            <a
              href={api.exportCsvUrl(deckId)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] font-medium text-[var(--ink)] hover:bg-[var(--ground)]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Xuất CSV</span>
            </a>
          )}

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave(false)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-[13px] font-medium text-[var(--ink)] hover:bg-[var(--ground)] disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Đang lưu...' : 'Lưu bài học'}</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 text-[13px] font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Lưu & Học ngay</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-lg border border-[#e7c5c2] bg-[var(--accent-tint)] px-3.5 py-2.5 text-[13px] text-[var(--accent)]">
          {error}
        </div>
      )}

      {/* Deck title input */}
      <div className="mt-5">
        <label className="block text-[12.5px] font-medium text-[var(--ink-muted)]">
          Tên bộ bài học
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="mt-1 h-9 w-full max-w-xl rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[14px] font-medium text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
        />
      </div>

      {/* Editable card list */}
      <div className="mt-5 overflow-x-auto rounded-lg border border-[var(--border)]">
        <table className="w-full min-w-[860px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)] text-[12px] font-medium text-[var(--ink-muted)]">
              <th className="w-10 py-2.5 pl-3 pr-2 text-right font-medium">#</th>
              <th className="w-[210px] py-2.5 px-2 font-medium">Từ vựng & Cách đọc</th>
              <th className="py-2.5 px-2 font-medium">Mặt 1 · Dịch câu mẫu (Tiếng Việt)</th>
              <th className="py-2.5 px-2 font-medium">Mặt 2 · Câu mẫu tiếng Nhật & Nghĩa từ</th>
              <th className="w-16 py-2.5 pl-2 pr-3 text-right font-medium"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {cards.map((card, idx) => (
              <tr key={card.id} className="align-top hover:bg-[#fcfbf8]">
                <td className="font-mono-num py-3 pl-3 pr-2 text-right text-[12px] text-[var(--ink-faint)]">
                  {idx + 1}
                </td>

                <td className="py-2.5 px-2 space-y-1.5">
                  <input
                    type="text"
                    value={card.vocab_jp}
                    onChange={(e) => updateCard(idx, 'vocab_jp', e.target.value)}
                    placeholder="Từ vựng (VD: 診ます)"
                    className="font-jp h-8 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-2 text-[14px] font-medium text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={card.reading}
                    onChange={(e) => updateCard(idx, 'reading', e.target.value)}
                    placeholder="Hiragana (VD: みます)"
                    className="font-jp h-7 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-2 text-[12px] text-[var(--ink-muted)] focus:border-[var(--ink)] focus:outline-none"
                  />
                </td>

                <td className="py-2.5 px-2 space-y-1.5">
                  <textarea
                    rows={2}
                    value={card.example_vi}
                    onChange={(e) => updateCard(idx, 'example_vi', e.target.value)}
                    placeholder="Nghĩa tiếng Việt của câu mẫu..."
                    className="w-full resize-none rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-[13px] leading-snug text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={card.vocab_meaning_vi}
                    onChange={(e) => updateCard(idx, 'vocab_meaning_vi', e.target.value)}
                    placeholder="Nghĩa ngắn của từ vựng..."
                    className="h-7 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-2 text-[12px] text-[var(--ink-muted)] focus:border-[var(--ink)] focus:outline-none"
                  />
                </td>

                <td className="py-2.5 px-2 space-y-1.5">
                  <textarea
                    rows={2}
                    value={card.example_jp}
                    onChange={(e) => updateCard(idx, 'example_jp', e.target.value)}
                    placeholder="Câu mẫu tiếng Nhật đầy đủ..."
                    className="font-jp w-full resize-none rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-[13.5px] leading-snug text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={card.example_reading}
                    onChange={(e) => updateCard(idx, 'example_reading', e.target.value)}
                    placeholder="Cách đọc cả câu bằng Hiragana (Furigana)..."
                    className="font-jp h-7 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-2 text-[12px] text-[var(--ink-muted)] focus:border-[var(--ink)] focus:outline-none"
                  />
                </td>

                <td className="py-3 pl-2 pr-3 text-right">
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => speakJapanese(card.example_jp || card.vocab_jp)}
                      className="rounded p-1.5 text-[var(--ink-muted)] hover:bg-[var(--ground)] hover:text-[var(--ink)]"
                      title="Nghe thử câu tiếng Nhật"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeCard(idx)}
                      className="rounded p-1.5 text-[var(--ink-muted)] hover:bg-[var(--accent-tint)] hover:text-[var(--accent)]"
                      title="Xoá thẻ này"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex items-center justify-between">
        <button
          type="button"
          onClick={addEmptyCard}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[12.5px] font-medium text-[var(--ink)] hover:bg-[var(--ground)]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Thêm thẻ thủ công</span>
        </button>

        <span className="text-[12px] text-[var(--ink-faint)]">
          Các dòng bỏ trống từ vựng hoặc câu mẫu sẽ tự bỏ qua khi lưu.
        </span>
      </div>
    </div>
  );
}
