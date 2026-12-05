import { AlertCircle, ArrowRight, CheckCircle2, FolderOpen, Link2, Loader2, RefreshCw, Youtube } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../api';
import { AuthStatus, ExtractionDraft, NotebookDetail, NotebookSummary } from '../types';
import { extractNotebookIdFromInput } from '../utils/japanese';

interface ImportFlowProps {
  authStatus: AuthStatus | null;
  onSyncAuth: () => void;
  syncingAuth: boolean;
  onExtracted: (draft: ExtractionDraft) => void;
}

type ImportMode = 'existing' | 'youtube';

export function ImportFlow({ authStatus, onSyncAuth, syncingAuth, onExtracted }: ImportFlowProps) {
  const [mode, setMode] = useState<ImportMode>('existing');
  const [notebooks, setNotebooks] = useState<NotebookSummary[]>([]);
  const [loadingNotebooks, setLoadingNotebooks] = useState(false);
  const [selectedNotebookId, setSelectedNotebookId] = useState('');
  const [manualNotebookInput, setManualNotebookInput] = useState('');
  const [notebookDetail, setNotebookDetail] = useState<NotebookDetail | null>(null);
  const [loadingSources, setLoadingSources] = useState(false);
  const [selectedSourceId, setSelectedSourceId] = useState('');

  // YouTube mode states
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [targetMode, setTargetMode] = useState<'existing' | 'new'>('existing');
  const [newNotebookTitle, setNewNotebookTitle] = useState('Học Tiếng Nhật');

  // Extraction states
  const [twoPass, setTwoPass] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [progressNote, setProgressNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loadNotebooks = async () => {
    setLoadingNotebooks(true);
    setError(null);
    try {
      const res = await api.listNotebooks();
      setNotebooks(res.notebooks);
      if (res.notebooks.length > 0 && !selectedNotebookId) {
        setSelectedNotebookId(res.notebooks[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được danh sách NotebookLM.');
    } finally {
      setLoadingNotebooks(false);
    }
  };

  useEffect(() => {
    if (authStatus?.connected) {
      void loadNotebooks();
    }
  }, [authStatus?.connected]);

  const loadNotebookSources = async (nbId: string) => {
    if (!nbId) return;
    setLoadingSources(true);
    setError(null);
    setNotebookDetail(null);
    setSelectedSourceId('');
    try {
      const detail = await api.getNotebook(nbId);
      setNotebookDetail(detail);
      if (detail.sources.length > 0) {
        setSelectedSourceId(detail.sources[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không đọc được nguồn trong notebook này.');
    } finally {
      setLoadingSources(false);
    }
  };

  useEffect(() => {
    if (mode === 'existing' && selectedNotebookId && authStatus?.connected) {
      void loadNotebookSources(selectedNotebookId);
    }
  }, [selectedNotebookId, mode, authStatus?.connected]);

  const handleLoadManualNotebook = () => {
    const id = extractNotebookIdFromInput(manualNotebookInput);
    if (!id) {
      setError('Link hoặc ID Notebook chưa đúng định dạng UUID (ví dụ: https://notebook.google.com/notebook/94062c3f-...).');
      return;
    }
    setSelectedNotebookId(id);
    void loadNotebookSources(id);
  };

  const handleExtractExisting = async () => {
    if (!selectedNotebookId || !selectedSourceId) return;
    setExtracting(true);
    setError(null);
    setProgressNote(
      twoPass
        ? 'Đang trích xuất từ vựng & câu mẫu tới NotebookLM (2 lượt kiểm tra đủ từ, khoảng 2–4 phút cho bài ~40 từ)...'
        : 'Đang trích xuất toàn bộ từ vựng & câu mẫu từ NotebookLM (khoảng 1–3 phút tuỳ độ dài bài học)...',
    );
    try {
      const draft = await api.extractFromSource({
        notebookId: selectedNotebookId,
        sourceId: selectedSourceId,
        twoPass,
      });
      onExtracted(draft);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Trích xuất thất bại.');
    } finally {
      setExtracting(false);
      setProgressNote('');
    }
  };

  const handleImportYoutube = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = youtubeUrl.trim();
    if (!trimmed) return;
    setExtracting(true);
    setError(null);
    setProgressNote(
      'Đang nạp link YouTube vào NotebookLM, chờ đọc phụ đề và trích xuất bộ Quiz (khoảng 2–3 phút tuỳ độ dài bài học)...',
    );
    try {
      const draft = await api.importYoutube({
        youtubeUrl: trimmed,
        notebookId: targetMode === 'existing' ? selectedNotebookId || undefined : undefined,
        newNotebookTitle: targetMode === 'new' ? newNotebookTitle.trim() || 'Học Tiếng Nhật' : undefined,
        twoPass,
      });
      onExtracted(draft);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xử lý link YouTube này.');
    } finally {
      setExtracting(false);
      setProgressNote('');
    }
  };

  return (
    <div className="mx-auto w-full max-w-[820px]">
      <div>
        <h1 className="text-[24px] font-semibold tracking-tight text-[var(--ink)]">
          Nhập bài học từ NotebookLM
        </h1>
        <p className="mt-1 text-[14px] text-[var(--ink-muted)]">
          Tự động tách từ vựng + câu dịch tiếng Việt (Mặt 1) và câu mẫu tiếng Nhật (Mặt 2) từ nguồn video.
        </p>
      </div>

      {/* Auth warning if disconnected */}
      {authStatus && !authStatus.connected && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#e7c5c2] bg-[var(--accent-tint)] px-4 py-3 text-[13.5px]">
          <div className="flex items-start gap-2.5 text-[var(--ink)]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
            <div>
              <div className="font-medium">Chưa kết nối được với phiên NotebookLM</div>
              <div className="text-[12.5px] text-[var(--ink-muted)]">{authStatus.message}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onSyncAuth}
            disabled={syncingAuth}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[var(--accent)] px-3 text-[12.5px] font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncingAuth ? 'animate-spin' : ''}`} />
            <span>{syncingAuth ? 'Đang mở Brave...' : 'Đồng bộ Brave ngay'}</span>
          </button>
        </div>
      )}

      {/* Underline tabs */}
      <div className="mt-6 flex gap-6 border-b border-[var(--border)]">
        <button
          type="button"
          onClick={() => {
            setMode('existing');
            setError(null);
          }}
          className={`flex items-center gap-2 border-b-2 pb-2.5 text-[13.5px] font-medium transition-colors ${
            mode === 'existing'
              ? 'border-[var(--ink)] text-[var(--ink)]'
              : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink)]'
          }`}
        >
          <FolderOpen className="h-4 w-4" />
          <span>Chọn Notebook có sẵn</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMode('youtube');
            setError(null);
          }}
          className={`flex items-center gap-2 border-b-2 pb-2.5 text-[13.5px] font-medium transition-colors ${
            mode === 'youtube'
              ? 'border-[var(--ink)] text-[var(--ink)]'
              : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink)]'
          }`}
        >
          <Youtube className="h-4 w-4" />
          <span>Dán link YouTube mới</span>
        </button>
      </div>

      {/* Error alert */}
      {error && (
        <div className="mt-4 flex items-start gap-2 rounded-lg border border-[#e7c5c2] bg-[var(--accent-tint)] px-3.5 py-2.5 text-[13px] text-[var(--accent)]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Mode 1: Existing Notebook */}
      {mode === 'existing' && (
        <div className="mt-6 space-y-5">
          {/* Quick paste notebook URL */}
          <div>
            <label className="block text-[13px] font-medium text-[var(--ink)]">
              Dán nhanh link NotebookLM (hoặc chọn trong danh sách bên dưới)
            </label>
            <div className="mt-1.5 flex gap-2">
              <div className="relative flex-1">
                <Link2 className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--ink-faint)]" />
                <input
                  type="text"
                  value={manualNotebookInput}
                  onChange={(e) => setManualNotebookInput(e.target.value)}
                  placeholder="https://notebook.google.com/notebook/94062c3f-de68-413a-b8fd-0ea5f633b049"
                  className="h-9 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] pr-3 pl-9 text-[13.5px] text-[var(--ink)] placeholder:text-[var(--ink-faint)] focus:border-[var(--ink)] focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleLoadManualNotebook}
                disabled={!manualNotebookInput.trim() || loadingSources}
                className="h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-[13px] font-medium text-[var(--ink)] hover:bg-[var(--ground)] disabled:opacity-50"
              >
                Mở link
              </button>
            </div>
          </div>

          {/* Notebook picker */}
          <div>
            <div className="flex items-center justify-between">
              <label className="text-[13px] font-medium text-[var(--ink)]">
                Notebook trong tài khoản của bạn
              </label>
              <button
                type="button"
                onClick={() => void loadNotebooks()}
                disabled={loadingNotebooks}
                className="inline-flex items-center gap-1 text-[12px] text-[var(--ink-muted)] hover:text-[var(--ink)]"
              >
                <RefreshCw className={`h-3 w-3 ${loadingNotebooks ? 'animate-spin' : ''}`} />
                <span>Tải lại</span>
              </button>
            </div>

            {loadingNotebooks ? (
              <div className="mt-2 rounded-lg border border-[var(--border)] px-4 py-5 text-[13px] text-[var(--ink-muted)]">
                Đang đọc danh sách notebook từ NotebookLM...
              </div>
            ) : notebooks.length === 0 ? (
              <div className="mt-2 rounded-lg border border-[var(--border)] px-4 py-5 text-[13px] text-[var(--ink-muted)]">
                Không thấy notebook nào hoặc chưa kết nối. Bạn có thể dán trực tiếp link notebook ở ô phía trên.
              </div>
            ) : (
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {notebooks.map((nb) => {
                  const selected = nb.id === selectedNotebookId;
                  return (
                    <button
                      key={nb.id}
                      type="button"
                      onClick={() => setSelectedNotebookId(nb.id)}
                      className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                        selected
                          ? 'border-[var(--ink)] bg-[var(--surface-subtle)]'
                          : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <span className="truncate text-[13.5px] font-medium text-[var(--ink)]">
                        {nb.title}
                      </span>
                      <span className="font-mono-num ml-2 shrink-0 text-[12px] text-[var(--ink-faint)]">
                        {nb.sourceCount} nguồn
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Sources in selected notebook */}
          {selectedNotebookId && (
            <div>
              <div className="text-[13px] font-medium text-[var(--ink)]">
                Chọn nguồn video cần tạo Quiz
                {notebookDetail && (
                  <span className="ml-2 font-normal text-[var(--ink-muted)]">
                    ({notebookDetail.title})
                  </span>
                )}
              </div>

              {loadingSources ? (
                <div className="mt-2 flex items-center gap-2 rounded-lg border border-[var(--border)] px-4 py-4 text-[13px] text-[var(--ink-muted)]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Đang tải danh sách nguồn...</span>
                </div>
              ) : notebookDetail && notebookDetail.sources.length > 0 ? (
                <div className="mt-2 divide-y divide-[var(--border)] rounded-lg border border-[var(--border)]">
                  {notebookDetail.sources.map((src) => {
                    const selected = src.id === selectedSourceId;
                    return (
                      <label
                        key={src.id}
                        className={`flex cursor-pointer items-center justify-between gap-3 px-3.5 py-3 transition-colors ${
                          selected ? 'bg-[var(--surface-subtle)]' : 'hover:bg-[var(--surface-subtle)]'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <input
                            type="radio"
                            name="source"
                            checked={selected}
                            onChange={() => setSelectedSourceId(src.id)}
                            className="h-4 w-4 accent-[var(--accent)]"
                          />
                          <div className="min-w-0">
                            <div className="truncate text-[13.5px] font-medium text-[var(--ink)]">
                              {src.title}
                            </div>
                            {src.youtubeUrl && (
                              <div className="truncate text-[12px] text-[var(--ink-faint)]">
                                {src.youtubeUrl}
                              </div>
                            )}
                          </div>
                        </div>
                        {selected && <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent)]" />}
                      </label>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-2 rounded-lg border border-[var(--border)] px-4 py-4 text-[13px] text-[var(--ink-muted)]">
                  Notebook này chưa có nguồn nào.
                </div>
              )}
            </div>
          )}

          {/* Extraction options + CTA */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border)] pt-5">
            <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[var(--ink-muted)]">
              <input
                type="checkbox"
                checked={twoPass}
                onChange={(e) => setTwoPass(e.target.checked)}
                className="h-4 w-4 rounded accent-[var(--accent)]"
              />
              <span>Quét kiểm tra 2 lượt (tránh sót từ ở cuối video dài)</span>
            </label>

            <button
              type="button"
              disabled={!selectedSourceId || extracting || !authStatus?.connected}
              onClick={() => void handleExtractExisting()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 text-[13.5px] font-medium text-white transition-colors hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {extracting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Đang trích xuất...</span>
                </>
              ) : (
                <>
                  <span>Trích xuất bộ Quiz</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Mode 2: New YouTube URL */}
      {mode === 'youtube' && (
        <form onSubmit={(e) => void handleImportYoutube(e)} className="mt-6 space-y-5">
          <div>
            <label className="block text-[13px] font-medium text-[var(--ink)]">
              Đường dẫn video YouTube tiếng Nhật
            </label>
            <input
              type="url"
              required
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className="mt-1.5 h-9 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13.5px] text-[var(--ink)] placeholder:text-[var(--ink-faint)] focus:border-[var(--ink)] focus:outline-none"
            />
            <p className="mt-1.5 text-[12px] text-[var(--ink-faint)]">
              Yêu cầu video YouTube công khai có phụ đề hoặc auto-caption (như các kênh Minna no Nihongo,
              Tieng Nhat Daisuki, Dũng Mori...).
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="text-[13px] font-medium text-[var(--ink)]">Lưu nguồn vào Notebook nào?</div>
            <div className="flex flex-wrap gap-4 text-[13px]">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  checked={targetMode === 'existing'}
                  onChange={() => setTargetMode('existing')}
                  className="accent-[var(--accent)]"
                />
                <span>Thêm vào Notebook có sẵn</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  checked={targetMode === 'new'}
                  onChange={() => setTargetMode('new')}
                  className="accent-[var(--accent)]"
                />
                <span>Tạo Notebook mới</span>
              </label>
            </div>

            {targetMode === 'existing' ? (
              <select
                value={selectedNotebookId}
                onChange={(e) => setSelectedNotebookId(e.target.value)}
                className="h-9 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13.5px] text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
              >
                {notebooks.map((nb) => (
                  <option key={nb.id} value={nb.id}>
                    {nb.title} ({nb.sourceCount} nguồn)
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={newNotebookTitle}
                onChange={(e) => setNewNotebookTitle(e.target.value)}
                placeholder="Ví dụ: N4 Minna no Nihongo"
                className="h-9 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13.5px] text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
              />
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border)] pt-5">
            <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[var(--ink-muted)]">
              <input
                type="checkbox"
                checked={twoPass}
                onChange={(e) => setTwoPass(e.target.checked)}
                className="h-4 w-4 rounded accent-[var(--accent)]"
              />
              <span>Quét kiểm tra 2 lượt (tránh sót từ ở cuối video dài)</span>
            </label>

            <button
              type="submit"
              disabled={!youtubeUrl.trim() || extracting || !authStatus?.connected}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 text-[13.5px] font-medium text-white transition-colors hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {extracting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Đang nạp & trích xuất...</span>
                </>
              ) : (
                <>
                  <span>Nạp video & Tạo Quiz</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Live extraction status */}
      {extracting && progressNote && (
        <div className="mt-5 flex items-start gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-3.5 text-[13px] text-[var(--ink)]">
          <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-[var(--accent)]" />
          <div>
            <div className="font-medium">NotebookLM đang xử lý...</div>
            <div className="mt-0.5 text-[var(--ink-muted)]">{progressNote}</div>
          </div>
        </div>
      )}
    </div>
  );
}
