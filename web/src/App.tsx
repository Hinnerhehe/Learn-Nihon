import { Menu, Search, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import { DeckEditor } from './components/DeckEditor';
import { DeckLibrary } from './components/DeckLibrary';
import { GrammarHub } from './components/GrammarHub';
import { ImportFlow } from './components/ImportFlow';
import { KanjiLibrary } from './components/KanjiLibrary';
import { KanjiStudy, KanjiStudyMode } from './components/KanjiStudy';
import { HankoMark, NavTab, Sidebar } from './components/Sidebar';
import { StudyQuizMode, StudySession } from './components/StudySession';
import {
  AuthStatus,
  Deck,
  DeckSummary,
  ExtractionDraft,
  GrammarLessonsResponse,
  KanjiLessonsResponse,
  KanjiStudyBatch,
  QuizCard,
} from './types';

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('library');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [syncingAuth, setSyncingAuth] = useState(false);

  const [decks, setDecks] = useState<DeckSummary[]>([]);
  const [loadingDecks, setLoadingDecks] = useState(true);

  const [kanjiData, setKanjiData] = useState<KanjiLessonsResponse | null>(null);
  const [loadingKanji, setLoadingKanji] = useState(true);
  const [kanjiBatch, setKanjiBatch] = useState<KanjiStudyBatch | null>(null);
  const [kanjiInitialMode, setKanjiInitialMode] = useState<KanjiStudyMode>('flashcard');

  const [grammarData, setGrammarData] = useState<GrammarLessonsResponse | null>(null);
  const [loadingGrammar, setLoadingGrammar] = useState(true);

  const [activeDeck, setActiveDeck] = useState<Deck | null>(null);
  const [studyInitialMode, setStudyInitialMode] = useState<StudyQuizMode>('flashcard');
  const [draft, setDraft] = useState<ExtractionDraft | null>(null);
  const [savingDeck, setSavingDeck] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const status = await api.getAuthStatus();
      setAuthStatus(status);
    } catch {
      setAuthStatus({
        connected: false,
        hasAuthFile: false,
        updatedAt: null,
        cookieCount: 0,
        message: 'Không kết nối được API server.',
      });
    }
  }, []);

  const refreshDecks = useCallback(async () => {
    setLoadingDecks(true);
    try {
      const res = await api.listDecks();
      setDecks(res.decks);
    } finally {
      setLoadingDecks(false);
    }
  }, []);

  const refreshKanji = useCallback(async () => {
    setLoadingKanji(true);
    try {
      const res = await api.listKanjiLessons();
      setKanjiData(res);
    } finally {
      setLoadingKanji(false);
    }
  }, []);

  const refreshGrammar = useCallback(async () => {
    setLoadingGrammar(true);
    try {
      const res = await api.listGrammarLessons();
      setGrammarData(res);
    } finally {
      setLoadingGrammar(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
    void refreshDecks();
    void refreshKanji();
    void refreshGrammar();
  }, [refreshAuth, refreshDecks, refreshKanji, refreshGrammar]);

  // '/' shortcut focuses search bar when on Library, Kanji, or Grammar screen
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      if (inField) return;
      if (e.key === '/' && (activeTab === 'library' || activeTab === 'kanji' || activeTab === 'grammar')) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab]);

  const handleSyncAuth = async () => {
    setSyncingAuth(true);
    try {
      await api.syncAuth();
      await refreshAuth();
      showToast('Đã đồng bộ phiên đăng nhập NotebookLM từ Brave!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Đồng bộ đăng nhập thất bại.');
    } finally {
      setSyncingAuth(false);
    }
  };

  const openDeckForStudy = async (deckId: string, initialMode: StudyQuizMode = 'flashcard') => {
    const full = await api.getDeck(deckId);
    setActiveDeck(full);
    setStudyInitialMode(initialMode);
    setDraft(null);
    setActiveTab('study');
  };

  const openDeckForEdit = async (deckId: string) => {
    const full = await api.getDeck(deckId);
    setActiveDeck(full);
    setDraft(null);
    setActiveTab('editor');
  };

  const handleDeleteDeck = async (deckId: string) => {
    await api.deleteDeck(deckId);
    if (activeDeck?.id === deckId) {
      setActiveDeck(null);
      if (activeTab === 'study' || activeTab === 'editor') setActiveTab('library');
    }
    await refreshDecks();
    showToast('Đã xoá bài học.');
  };

  const handleExtracted = (extracted: ExtractionDraft) => {
    setDraft(extracted);
    setActiveTab('editor');
    showToast(`Đã trích xuất ${extracted.cards.length} thẻ từ NotebookLM.`);
  };

  const handleSaveEditor = async (title: string, cards: QuizCard[], startStudyAfter: boolean) => {
    setSavingDeck(true);
    try {
      let saved: Deck;
      if (draft) {
        saved = await api.createDeck({
          title,
          notebookId: draft.notebookId,
          notebookTitle: draft.notebookTitle,
          sourceId: draft.sourceId,
          sourceTitle: draft.sourceTitle,
          youtubeUrl: draft.youtubeUrl,
          cards,
        });
        setDraft(null);
      } else if (activeDeck) {
        saved = await api.updateDeck(activeDeck.id, { title, cards });
      } else {
        return;
      }

      setActiveDeck(saved);
      await refreshDecks();
      showToast('Đã lưu bộ bài học.');
      setActiveTab(startStudyAfter ? 'study' : 'library');
    } finally {
      setSavingDeck(false);
    }
  };

  const handleRecordReview = async (cardId: string, result: 'known' | 'forgot') => {
    if (!activeDeck) return;
    const updated = await api.reviewCard(activeDeck.id, cardId, result);
    setActiveDeck(updated);
    void refreshDecks();
  };

  const handleResetProgress = async () => {
    if (!activeDeck) return;
    const updated = await api.resetDeckProgress(activeDeck.id);
    setActiveDeck(updated);
    void refreshDecks();
    showToast('Đã đặt lại tiến độ học của bài.');
  };

  // Kanji handlers
  const handleStartKanjiStudy = async (
    lessonIds: string[],
    initialMode: KanjiStudyMode = 'flashcard',
  ) => {
    const batch = await api.getKanjiStudyBatch(lessonIds);
    setKanjiBatch(batch);
    setKanjiInitialMode(initialMode);
    setActiveTab('kanji-study');
  };

  const handleRecordKanjiReview = async (kanji: string, result: 'known' | 'forgot') => {
    const res = await api.reviewKanji(kanji, result);
    setKanjiBatch((prev) =>
      prev
        ? {
            ...prev,
            items: prev.items.map((item) =>
              item.kanji === kanji
                ? {
                    ...item,
                    status: res.progress.status as 'new' | 'learning' | 'mastered',
                    correctCount: res.progress.correctCount,
                    wrongCount: res.progress.wrongCount,
                    lastReviewedAt: res.progress.lastReviewedAt,
                  }
                : item,
            ),
          }
        : prev,
    );
    void refreshKanji();
  };

  const handleResetKanjiProgress = async (lessonIds: string[]) => {
    await api.resetKanjiProgress(lessonIds);
    const refreshed = await api.getKanjiStudyBatch(lessonIds);
    setKanjiBatch(refreshed);
    void refreshKanji();
    showToast('Đã đặt lại tiến độ Kanji.');
  };

  // Grammar handlers
  const handleToggleGrammarPoint = async (pointId: string, mastered: boolean) => {
    await api.toggleGrammarPoint(pointId, mastered);
    await refreshGrammar();
  };

  const handleToggleGrammarLesson = async (lessonNumber: number, mastered: boolean) => {
    const updated = await api.toggleGrammarLesson(lessonNumber, mastered);
    setGrammarData(updated);
  };

  const showSearchInTopBar = activeTab === 'library' || activeTab === 'kanji' || activeTab === 'grammar';

  return (
    <div className="flex min-h-screen flex-col bg-[var(--ground)] lg:flex-row">
      <Sidebar
        activeTab={activeTab}
        onNavigate={(tab) => {
          setDraft(null);
          setSearchQuery('');
          setActiveTab(tab);
        }}
        authStatus={authStatus}
        syncingAuth={syncingAuth}
        onSyncAuth={() => void handleSyncAuth()}
        activeDeckTitle={activeDeck?.title ?? null}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      {/* Right column: seamless 48px top bar on ground + inset 16px-radius white sheet */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* 48px Top Bar (no border between sidebar and top bar — exact framed-sheet move) */}
        <header className="flex h-12 shrink-0 items-center justify-between gap-3 bg-[var(--ground)] px-4 lg:pr-5 lg:pl-2">
          <div className="flex items-center gap-2.5 lg:hidden">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink)]"
              aria-label="Mở thanh điều hướng"
            >
              <Menu className="h-4 w-4" />
            </button>
            <HankoMark />
            <span className="font-jp text-[14px] font-semibold text-[var(--ink)]">ことば帳</span>
          </div>

          {/* Search box (shown on Library & Kanji N4 views) */}
          <div className="hidden flex-1 items-center sm:flex lg:justify-center">
            {showSearchInTopBar ? (
              <div className="relative w-full max-w-[460px]">
                <Search className="pointer-events-none absolute top-2 left-3 h-4 w-4 text-[var(--ink-muted)]" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    activeTab === 'kanji'
                      ? 'Tìm bài Kanji, chữ Hán hoặc âm Hán Việt (VD: 家族, GIA)...'
                      : activeTab === 'grammar'
                        ? 'Tìm mẫu ngữ pháp hoặc số bài (VD: んです, bị động, Bài 37)...'
                        : 'Tìm nhanh bài học hoặc từ vựng (VD: Bài 32, 診ます)...'
                  }
                  className="h-8 w-full rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] pr-12 pl-9 text-[13px] text-[var(--ink)] placeholder:text-[var(--ink-faint)] focus:border-[var(--ink)] focus:outline-none"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute top-1.5 right-2 rounded p-0.5 text-[var(--ink-muted)] hover:text-[var(--ink)]"
                    aria-label="Xoá từ khoá"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <kbd className="keycap pointer-events-none absolute top-1.5 right-2">/</kbd>
                )}
              </div>
            ) : (
              <div className="text-[12.5px] text-[var(--ink-muted)]">
                {activeTab === 'study' && activeDeck
                  ? `Phiên học từ vựng · ${activeDeck.title}`
                  : activeTab === 'kanji-study'
                    ? 'Phiên luyện Kanji N4'
                    : activeTab === 'import'
                      ? 'Trình nhập nguồn video NotebookLM'
                      : 'Chỉnh sửa bộ thẻ'}
              </div>
            )}
          </div>

          {/* Scope stamp on far right */}
          <div className="flex items-center gap-2 text-[12.5px] text-[var(--ink-muted)]">
            <span className="rounded-[5px] bg-[var(--nav-active)] px-2.5 py-1 font-medium text-[var(--ink)]">
              JLPT N4
            </span>
          </div>
        </header>

        {/* White Work Sheet: inset 8px from right & bottom edges on desktop, 16px corners, 1px hairline, no shadow */}
        <main className="flex-1 lg:mr-2 lg:mb-2">
          <div className="min-h-[calc(100vh-56px)] border-t border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 lg:rounded-[16px] lg:border">
            {activeTab === 'library' && (
              <DeckLibrary
                decks={decks}
                loading={loadingDecks}
                searchQuery={searchQuery}
                onStartImport={() => setActiveTab('import')}
                onOpenStudy={(id, mode) => void openDeckForStudy(id, mode)}
                onOpenEditor={(id) => void openDeckForEdit(id)}
                onDeleteDeck={(id) => void handleDeleteDeck(id)}
              />
            )}

            {activeTab === 'kanji' && (
              <KanjiLibrary
                data={kanjiData}
                loading={loadingKanji}
                searchQuery={searchQuery}
                onStartStudy={(ids, m) => void handleStartKanjiStudy(ids, m)}
              />
            )}

            {activeTab === 'kanji-study' && kanjiBatch && (
              <KanjiStudy
                batch={kanjiBatch}
                initialMode={kanjiInitialMode}
                onBack={() => setActiveTab('kanji')}
                onRecordReview={handleRecordKanjiReview}
                onResetProgress={handleResetKanjiProgress}
              />
            )}

            {activeTab === 'grammar' && (
              <GrammarHub
                data={grammarData}
                loading={loadingGrammar}
                searchQuery={searchQuery}
                decks={decks}
                onTogglePoint={handleToggleGrammarPoint}
                onToggleLessonAll={handleToggleGrammarLesson}
                onOpenMatchingDeck={(deckId) => void openDeckForStudy(deckId)}
              />
            )}

            {activeTab === 'import' && (
              <ImportFlow
                authStatus={authStatus}
                syncingAuth={syncingAuth}
                onSyncAuth={() => void handleSyncAuth()}
                onExtracted={handleExtracted}
              />
            )}

            {activeTab === 'editor' && draft && (
              <DeckEditor
                mode="draft"
                initialTitle={draft.sourceTitle}
                initialCards={draft.cards}
                meta={{
                  notebookTitle: draft.notebookTitle,
                  youtubeUrl: draft.youtubeUrl,
                  passes: draft.passes,
                }}
                saving={savingDeck}
                onCancel={() => {
                  setDraft(null);
                  setActiveTab('import');
                }}
                onSave={handleSaveEditor}
              />
            )}

            {activeTab === 'editor' && !draft && activeDeck && (
              <DeckEditor
                mode="edit"
                deckId={activeDeck.id}
                initialTitle={activeDeck.title}
                initialCards={activeDeck.cards}
                meta={{
                  notebookTitle: activeDeck.notebookTitle,
                  youtubeUrl: activeDeck.youtubeUrl,
                }}
                saving={savingDeck}
                onCancel={() => setActiveTab('library')}
                onSave={handleSaveEditor}
              />
            )}

            {activeTab === 'study' && activeDeck && (
              <StudySession
                deck={activeDeck}
                initialMode={studyInitialMode}
                onBack={() => setActiveTab('library')}
                onEditDeck={() => setActiveTab('editor')}
                onRecordReview={handleRecordReview}
                onResetProgress={handleResetProgress}
              />
            )}
          </div>
        </main>
      </div>

      {toast && (
        <div className="fixed right-5 bottom-5 z-50 rounded-[8px] bg-[var(--primary)] px-4 py-2.5 text-[13px] font-medium text-white shadow-[0_8px_24px_rgba(0,0,0,0.16)]">
          {toast}
        </div>
      )}
    </div>
  );
}
