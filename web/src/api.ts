import {
  AuthStatus,
  Deck,
  DeckSummary,
  ExtractionDraft,
  GrammarLessonsResponse,
  KanjiLessonsResponse,
  KanjiStudyBatch,
  NotebookDetail,
  NotebookSummary,
  QuizCard,
} from './types';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Yêu cầu thất bại (HTTP ${res.status})`);
  }
  return data;
}

export const api = {
  // NotebookLM
  getAuthStatus: () => request<AuthStatus>('/api/notebooklm/status'),
  syncAuth: () => request<{ connected: boolean; cookieCount: number; updatedAt: string }>('/api/notebooklm/sync-auth', { method: 'POST' }),
  listNotebooks: () => request<{ notebooks: NotebookSummary[] }>('/api/notebooklm/notebooks'),
  getNotebook: (id: string) => request<NotebookDetail>(`/api/notebooklm/notebooks/${encodeURIComponent(id)}`),
  extractFromSource: (payload: { notebookId: string; sourceId: string; twoPass?: boolean }) =>
    request<ExtractionDraft>('/api/notebooklm/extract', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  importYoutube: (payload: {
    youtubeUrl: string;
    notebookId?: string;
    newNotebookTitle?: string;
    twoPass?: boolean;
  }) =>
    request<ExtractionDraft>('/api/notebooklm/import-youtube', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Decks
  listDecks: () => request<{ decks: DeckSummary[] }>('/api/decks'),
  getDeck: (id: string) => request<Deck>(`/api/decks/${encodeURIComponent(id)}`),
  createDeck: (payload: {
    title: string;
    notebookId?: string | null;
    notebookTitle?: string | null;
    sourceId?: string | null;
    sourceTitle?: string | null;
    youtubeUrl?: string | null;
    cards: QuizCard[];
  }) =>
    request<Deck>('/api/decks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateDeck: (id: string, payload: { title?: string; cards?: QuizCard[] }) =>
    request<Deck>(`/api/decks/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  reviewCard: (deckId: string, cardId: string, result: 'known' | 'forgot') =>
    request<Deck>(`/api/decks/${encodeURIComponent(deckId)}/review`, {
      method: 'POST',
      body: JSON.stringify({ cardId, result }),
    }),
  resetDeckProgress: (deckId: string) =>
    request<Deck>(`/api/decks/${encodeURIComponent(deckId)}/reset`, { method: 'POST' }),
  deleteDeck: (deckId: string) =>
    request<{ deleted: boolean }>(`/api/decks/${encodeURIComponent(deckId)}`, { method: 'DELETE' }),
  exportCsvUrl: (deckId: string) => `/api/decks/${encodeURIComponent(deckId)}/export.csv`,

  // Kanji N4
  listKanjiLessons: () => request<KanjiLessonsResponse>('/api/kanji/lessons'),
  getKanjiStudyBatch: (lessonIds: string[]) =>
    request<KanjiStudyBatch>('/api/kanji/study-batch', {
      method: 'POST',
      body: JSON.stringify({ lessonIds }),
    }),
  reviewKanji: (kanji: string, result: 'known' | 'forgot') =>
    request<{ kanji: string; progress: { status: string; correctCount: number; wrongCount: number; lastReviewedAt: string | null } }>(
      '/api/kanji/review',
      {
        method: 'POST',
        body: JSON.stringify({ kanji, result }),
      },
    ),
  resetKanjiProgress: (lessonIds: string[]) =>
    request<{ ok: boolean }>('/api/kanji/reset', {
      method: 'POST',
      body: JSON.stringify({ lessonIds }),
    }),

  // Grammar N4
  listGrammarLessons: () => request<GrammarLessonsResponse>('/api/grammar/lessons'),
  toggleGrammarPoint: (pointId: string, mastered: boolean) =>
    request<{ pointId: string; mastered: boolean }>('/api/grammar/toggle', {
      method: 'POST',
      body: JSON.stringify({ pointId, mastered }),
    }),
  toggleGrammarLesson: (lessonNumber: number, mastered: boolean) =>
    request<GrammarLessonsResponse>(`/api/grammar/lessons/${lessonNumber}/toggle-all`, {
      method: 'POST',
      body: JSON.stringify({ mastered }),
    }),
};
