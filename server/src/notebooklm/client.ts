import crypto from 'node:crypto';
import { getCookieHeader } from './auth.js';

const BASE_URL = 'https://notebook.google.com';
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const RPC_IDS = {
  LIST_NOTEBOOKS: 'wXbhsf',
  GET_NOTEBOOK: 'rLM1Ne',
  CREATE_NOTEBOOK: 'CCqFvf',
  ADD_SOURCE: 'izAoDd',
  GET_SOURCE: 'hizoJc',
} as const;

export interface NotebookSummary {
  id: string;
  title: string;
  emoji: string;
  sourceCount: number;
}

export interface NotebookSource {
  id: string;
  title: string;
  youtubeUrl: string | null;
}

export interface NotebookDetail {
  id: string;
  title: string;
  sources: NotebookSource[];
}

export interface SourceFulltext {
  id: string;
  title: string;
  youtubeUrl: string | null;
  transcript: string;
  charLength: number;
}

interface SessionTokens {
  at: string;
  bl: string;
  fsid: string;
  cookieHeader: string;
  fetchedAt: number;
}

const TOKEN_TTL_MS = 10 * 60 * 1000;
let cachedTokens: SessionTokens | null = null;
let reqCounter = 100000;

export function clearTokenCache() {
  cachedTokens = null;
}

function parseBatchResponse(text: string): unknown {
  let clean = text;
  if (clean.startsWith(")]}'")) clean = clean.slice(4);
  for (const line of clean.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (Array.isArray(item) && item[0] === 'wrb.fr' && typeof item[2] === 'string') {
            return JSON.parse(item[2]);
          }
        }
      }
    } catch {
      // skip length markers or non-JSON lines
    }
  }
  return null;
}

function parseStreamedQueryResponse(text: string): string {
  let clean = text;
  if (clean.startsWith(")]}'")) clean = clean.slice(4);
  let best = '';
  for (const line of clean.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (Array.isArray(item) && item[0] === 'wrb.fr' && typeof item[2] === 'string') {
            const inner = JSON.parse(item[2]) as unknown;
            if (Array.isArray(inner) && Array.isArray(inner[0]) && typeof inner[0][0] === 'string') {
              const candidate = inner[0][0];
              if (candidate.length > best.length) {
                best = candidate;
              }
            }
          }
        }
      }
    } catch {
      // skip length markers
    }
  }
  return best;
}

export async function getSessionTokens(forceRefresh = false): Promise<SessionTokens> {
  const cookieHeader = getCookieHeader();
  if (!cookieHeader) {
    throw new Error('AUTH_MISSING: Chưa có phiên đăng nhập NotebookLM (~/.notebooklm-mcp/auth.json).');
  }

  if (
    !forceRefresh &&
    cachedTokens &&
    cachedTokens.cookieHeader === cookieHeader &&
    Date.now() - cachedTokens.fetchedAt < TOKEN_TTL_MS
  ) {
    return cachedTokens;
  }

  // Try homepage first; if logged in, notebook.google.com returns SNlM0e in HTML
  const res = await fetch(`${BASE_URL}/`, {
    headers: {
      Cookie: cookieHeader,
      'User-Agent': USER_AGENT,
      'Accept-Language': 'vi,en;q=0.9',
    },
    redirect: 'follow',
  });

  if (res.url.includes('accounts.google.com') || res.url.includes('/signin') || res.url.includes('/login')) {
    cachedTokens = null;
    throw new Error('AUTH_EXPIRED: Phiên đăng nhập Google đã hết hạn. Vui lòng bấm "Đồng bộ Brave" để làm mới.');
  }

  const html = await res.text();
  const at = html.match(/"SNlM0e":"([^"]+)"/)?.[1] ?? '';
  const bl = html.match(/"cfb2h":"([^"]+)"/)?.[1] ?? html.match(/"bl":"([^"]+)"/)?.[1] ?? '';
  const fsid = html.match(/"FdrFJe":"([^"]+)"/)?.[1] ?? '';

  if (!at) {
    cachedTokens = null;
    throw new Error(
      'AUTH_EXPIRED: Không lấy được CSRF token từ notebook.google.com. Vui lòng bấm "Đồng bộ Brave" để làm mới.',
    );
  }

  cachedTokens = {
    at,
    bl: bl || 'boq_labs-tailwind-frontend_20261203.11_p0',
    fsid,
    cookieHeader,
    fetchedAt: Date.now(),
  };
  return cachedTokens;
}

async function callRpc(rpcId: string, params: unknown, sourcePath = '/', retryOnAuthFail = true): Promise<unknown> {
  const tokens = await getSessionTokens();
  reqCounter += 100000;

  const qs = new URLSearchParams({
    rpcids: rpcId,
    'source-path': sourcePath,
    bl: tokens.bl,
    hl: 'vi',
    _reqid: String(reqCounter),
    rt: 'c',
  });
  if (tokens.fsid) qs.set('f.sid', tokens.fsid);

  const fReq = JSON.stringify([[[rpcId, JSON.stringify(params), null, 'generic']]]);
  const body = `f.req=${encodeURIComponent(fReq)}&at=${encodeURIComponent(tokens.at)}&`;

  const res = await fetch(`${BASE_URL}/_/LabsTailwindUi/data/batchexecute?${qs.toString()}`, {
    method: 'POST',
    headers: {
      Cookie: tokens.cookieHeader,
      'User-Agent': USER_AGENT,
      Origin: BASE_URL,
      Referer: `${BASE_URL}/`,
      'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
      'X-Same-Domain': '1',
    },
    body,
  });

  if (!res.ok) {
    if ((res.status === 401 || res.status === 403) && retryOnAuthFail) {
      cachedTokens = null;
      return callRpc(rpcId, params, sourcePath, false);
    }
    throw new Error(`NotebookLM RPC ${rpcId} failed with HTTP ${res.status}`);
  }

  const text = await res.text();
  return parseBatchResponse(text);
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function listNotebooks(): Promise<NotebookSummary[]> {
  const raw = await callRpc(RPC_IDS.LIST_NOTEBOOKS, [null, 1, null, [2]]);
  const results: NotebookSummary[] = [];
  const seen = new Set<string>();

  const walk = (node: unknown) => {
    if (!Array.isArray(node)) return;
    if (
      node.length >= 4 &&
      typeof node[2] === 'string' &&
      UUID_REGEX.test(node[2]) &&
      !seen.has(node[2])
    ) {
      const id = node[2];
      let title = 'Notebook không tên';
      if (typeof node[0] === 'string' && node[0].trim()) title = node[0].trim();
      else if (Array.isArray(node[0]) && typeof node[0][0] === 'string') title = node[0][0].trim();
      const emoji = typeof node[3] === 'string' ? node[3] : '';
      const sourceCount = Array.isArray(node[1]) ? node[1].length : 0;

      // Filter out Google's built-in sample notebooks
      const sampleMarkers = ['featured', 'sample notebook'];
      const lower = title.toLowerCase();
      if (!sampleMarkers.some((m) => lower.includes(m))) {
        seen.add(id);
        results.push({ id, title, emoji, sourceCount });
      }
      return;
    }
    for (const child of node) walk(child);
  };

  walk(raw);
  return results;
}

function findYoutubeUrl(obj: unknown): string | null {
  if (typeof obj === 'string') {
    if (obj.includes('youtube.com/watch') || obj.includes('youtu.be/')) return obj;
    return null;
  }
  if (Array.isArray(obj)) {
    for (const item of obj) {
      const found = findYoutubeUrl(item);
      if (found) return found;
    }
  }
  return null;
}

export async function getNotebook(notebookId: string): Promise<NotebookDetail> {
  const raw = await callRpc(RPC_IDS.GET_NOTEBOOK, [notebookId, null, [2], null, 0], `/notebook/${notebookId}`);
  if (!Array.isArray(raw) || !Array.isArray(raw[0])) {
    throw new Error('Không đọc được thông tin Notebook từ NotebookLM.');
  }

  const root = raw[0] as unknown[];
  const title = typeof root[0] === 'string' && root[0].trim() ? root[0].trim() : 'Notebook';
  const rawSources = Array.isArray(root[1]) ? (root[1] as unknown[]) : [];

  const sources: NotebookSource[] = [];
  for (const s of rawSources) {
    if (!Array.isArray(s)) continue;
    const id = Array.isArray(s[0]) && typeof s[0][0] === 'string' ? s[0][0] : typeof s[0] === 'string' ? s[0] : null;
    if (!id) continue;
    const sourceTitle = typeof s[1] === 'string' && s[1].trim() ? s[1].trim() : 'Nguồn không tên';
    const youtubeUrl = findYoutubeUrl(s[2]);
    sources.push({ id, title: sourceTitle, youtubeUrl });
  }

  return { id: notebookId, title, sources };
}

export async function createNotebook(title: string): Promise<{ id: string; title: string }> {
  const params = [title, null, null, [2], [1, null, null, null, null, null, null, null, null, null, [1]]];
  const res = await callRpc(RPC_IDS.CREATE_NOTEBOOK, params);
  if (Array.isArray(res) && typeof res[2] === 'string') {
    return { id: res[2], title: typeof res[0] === 'string' ? res[0] : title };
  }
  throw new Error('Không thể tạo Notebook mới trên NotebookLM.');
}

export async function addYoutubeSource(
  notebookId: string,
  youtubeUrl: string,
): Promise<{ sourceId: string; title: string }> {
  const cleanUrl = youtubeUrl.trim();
  const isYoutube = cleanUrl.includes('youtube.com') || cleanUrl.includes('youtu.be');
  const sourceData = isYoutube
    ? [null, null, null, null, null, null, null, [cleanUrl], null, null, 1]
    : [null, null, [cleanUrl], null, null, null, null, null, null, null, 1];

  const params = [[sourceData], notebookId, [2], [1, null, null, null, null, null, null, null, null, null, [1]]];
  const res = await callRpc(RPC_IDS.ADD_SOURCE, params, `/notebook/${notebookId}`);

  if (Array.isArray(res) && Array.isArray(res[0]) && Array.isArray(res[0][0])) {
    const info = res[0][0] as unknown[];
    const id = Array.isArray(info[0]) && typeof info[0][0] === 'string' ? info[0][0] : String(info[0] ?? '');
    const title = typeof info[1] === 'string' && info[1].trim() ? info[1].trim() : cleanUrl;
    if (id) return { sourceId: id, title };
  }

  throw new Error('NotebookLM không nhận được nguồn URL này. Kiểm tra lại link YouTube công khai có phụ đề.');
}

function collectStrings(node: unknown, out: string[]) {
  if (typeof node === 'string') {
    const trimmed = node.trim();
    if (trimmed.length > 0) out.push(trimmed);
    return;
  }
  if (Array.isArray(node)) {
    for (const child of node) collectStrings(child, out);
  }
}

export async function getSourceFulltext(notebookId: string, sourceId: string): Promise<SourceFulltext> {
  const raw = await callRpc(RPC_IDS.GET_SOURCE, [[sourceId], [2], [2]], `/notebook/${notebookId}`);
  if (!Array.isArray(raw)) {
    return { id: sourceId, title: '', youtubeUrl: null, transcript: '', charLength: 0 };
  }

  const meta = Array.isArray(raw[0]) ? (raw[0] as unknown[]) : [];
  const title = typeof meta[1] === 'string' ? meta[1] : '';
  const youtubeUrl = findYoutubeUrl(meta);

  const chunks: string[] = [];
  if (raw.length > 3) {
    collectStrings(raw[3], chunks);
  }
  const transcript = chunks.join('\n');
  return {
    id: sourceId,
    title,
    youtubeUrl,
    transcript,
    charLength: transcript.length,
  };
}

export async function waitForSourceReady(
  notebookId: string,
  sourceId: string,
  timeoutMs = 45_000,
): Promise<SourceFulltext> {
  const deadline = Date.now() + timeoutMs;
  let last: SourceFulltext = { id: sourceId, title: '', youtubeUrl: null, transcript: '', charLength: 0 };

  while (Date.now() < deadline) {
    try {
      last = await getSourceFulltext(notebookId, sourceId);
      if (last.charLength >= 40) return last;
    } catch {
      // source still indexing
    }
    await new Promise((r) => setTimeout(r, 2500));
  }

  return last;
}

export async function querySource(
  notebookId: string,
  sourceIds: string[],
  prompt: string,
  conversationId?: string,
  timeoutMs = 240_000,
): Promise<{ answer: string; conversationId: string }> {
  const tokens = await getSessionTokens();
  reqCounter += 100000;

  const qs = new URLSearchParams({
    bl: tokens.bl,
    hl: 'vi',
    _reqid: String(reqCounter),
    rt: 'c',
  });
  if (tokens.fsid) qs.set('f.sid', tokens.fsid);

  const convId = conversationId || crypto.randomUUID();
  const sourcesArray = sourceIds.map((id) => [[id]]);
  const params = [sourcesArray, prompt, null, [2, null, [1]], convId];
  const fReq = JSON.stringify([null, JSON.stringify(params)]);
  const body = `f.req=${encodeURIComponent(fReq)}&at=${encodeURIComponent(tokens.at)}&`;

  const res = await fetch(
    `${BASE_URL}/_/LabsTailwindUi/data/google.internal.labs.tailwind.orchestration.v1.LabsTailwindOrchestrationService/GenerateFreeFormStreamed?${qs.toString()}`,
    {
      method: 'POST',
      headers: {
        Cookie: tokens.cookieHeader,
        'User-Agent': USER_AGENT,
        Origin: BASE_URL,
        Referer: `${BASE_URL}/notebook/${notebookId}`,
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        'X-Same-Domain': '1',
      },
      body,
      signal: AbortSignal.timeout(timeoutMs),
    },
  );

  if (!res.ok) {
    throw new Error(`NotebookLM query failed with HTTP ${res.status}`);
  }

  // Stream line-by-line keeping only the longest wrb.fr answer (avoids holding MBs of redundant chunks)
  let bestAnswer = '';
  let leftover = '';
  const decoder = new TextDecoder();
  const reader = res.body?.getReader();

  const processLine = (rawLine: string) => {
    let line = rawLine.trim();
    if (!line) return;
    if (line.startsWith(")]}'")) line = line.slice(4).trim();
    if (!line.startsWith('[')) return;
    try {
      const parsed = JSON.parse(line) as unknown;
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (Array.isArray(item) && item[0] === 'wrb.fr' && typeof item[2] === 'string') {
            const inner = JSON.parse(item[2]) as unknown;
            if (Array.isArray(inner) && Array.isArray(inner[0]) && typeof inner[0][0] === 'string') {
              const candidate = inner[0][0];
              if (candidate.length > bestAnswer.length) {
                bestAnswer = candidate;
              }
            }
          }
        }
      }
    } catch {
      // ignore chunk length markers
    }
  };

  if (reader) {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      leftover += decoder.decode(value, { stream: true });
      const lines = leftover.split('\n');
      leftover = lines.pop() ?? '';
      for (const l of lines) processLine(l);
    }
    if (leftover) processLine(leftover);
  } else {
    const rawText = await res.text();
    bestAnswer = parseStreamedQueryResponse(rawText);
  }

  if (!bestAnswer) {
    throw new Error('NotebookLM không trả về nội dung câu trả lời (có thể nguồn chưa có transcript).');
  }

  return { answer: bestAnswer, conversationId: convId };
}
