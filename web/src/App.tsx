import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { DeckEditor } from './components/DeckEditor';
import { DeckLibrary } from './components/DeckLibrary';
import { ImportFlow } from './components/ImportFlow';
import { NavTab, Sidebar } from './components/Sidebar';
import { StudySession } from './components/StudySession';
import { AuthStatus, Deck, DeckSummary, ExtractionDraft, QuizCard } from './types';

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('library');
  const [mobileOpen, setMobileOpen] = useState(false);

  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [syncingAuth, setSyncingAuth] = useState(false);

  const [decks, setDecks] = useState<DeckSummary[]>([]);
  const [loadingDecks, setLoadingDecks] = useState(true);

  const [activeDeck, setActiveDeck] = useState<Deck | null>(null);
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

  useEffect(() => {
    void refreshAuth();
    void refreshDecks();
  }, [refreshAuth, refreshDecks]);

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

  const openDeckForStudy = async (deckId: string) => {
    const full = await api.getDeck(deckId);
    setActiveDeck(full);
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

  const totalDue = decks.reduce((sum, d) => sum + (d.totalCards - d.masteredCards), 0);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--ground)] lg:flex-row">
      <Sidebar
        activeTab={activeTab}
        onNavigate={(tab) => {
          setDraft(null);
          setActiveTab(tab);
        }}
        authStatus={authStatus}
        syncingAuth={syncingAuth}
        onSyncAuth={() => void handleSyncAuth()}
        dueCount={totalDue}
        activeDeckTitle={activeDeck?.title ?? null}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onOpenMobile={() => setMobileOpen(true)}
      />

      {/* Inset white canvas sheet (no shadow, crisp 1px border) */}
      <main className="flex-1 p-0 lg:py-2 lg:pr-2">
        <div className="min-h-[calc(100vh-16px)] border-[var(--border)] bg-[var(--surface)] px-5 py-6 sm:px-8 sm:py-7 lg:rounded-xl lg:border">
          {activeTab === 'library' && (
            <DeckLibrary
              decks={decks}
              loading={loadingDecks}
              onStartImport={() => setActiveTab('import')}
              onOpenStudy={(id) => void openDeckForStudy(id)}
              onOpenEditor={(id) => void openDeckForEdit(id)}
              onDeleteDeck={(id) => void handleDeleteDeck(id)}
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
              onBack={() => setActiveTab('library')}
              onEditDeck={() => setActiveTab('editor')}
              onRecordReview={handleRecordReview}
              onResetProgress={handleResetProgress}
            />
          )}
        </div>
      </main>

      {/* Quiet bottom toast */}
      {toast && (
        <div className="fixed right-5 bottom-5 z-50 rounded-lg border border-[var(--border-strong)] bg-[var(--ink)] px-4 py-2.5 text-[13px] font-medium text-white">
          {toast}
        </div>
      )}
    </div>
  );
}
