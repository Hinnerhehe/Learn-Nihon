import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import WebSocket from 'ws';

export interface StoredAuth {
  cookies: Record<string, string>;
  csrf_token?: string;
  updated_at?: string;
}

export const AUTH_DIR = path.join(os.homedir(), '.notebooklm-mcp');
export const AUTH_PATH = path.join(AUTH_DIR, 'auth.json');
export const PROFILE_DIR = path.join(AUTH_DIR, 'chrome-profile');

export function readStoredAuth(): StoredAuth | null {
  if (!fs.existsSync(AUTH_PATH)) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(AUTH_PATH, 'utf-8')) as StoredAuth;
    if (!raw || typeof raw !== 'object' || !raw.cookies) return null;
    return raw;
  } catch {
    return null;
  }
}

export function getCookieHeader(): string | null {
  const auth = readStoredAuth();
  if (!auth) return null;
  const entries = Object.entries(auth.cookies).filter(([, v]) => typeof v === 'string' && v.length > 0);
  if (entries.length === 0) return null;
  return entries.map(([k, v]) => `${k}=${v}`).join('; ');
}

export function getAuthMeta() {
  const exists = fs.existsSync(AUTH_PATH);
  if (!exists) {
    return { hasAuthFile: false, updatedAt: null as string | null, cookieCount: 0 };
  }
  const stat = fs.statSync(AUTH_PATH);
  const auth = readStoredAuth();
  return {
    hasAuthFile: true,
    updatedAt: auth?.updated_at ?? stat.mtime.toISOString(),
    cookieCount: auth ? Object.keys(auth.cookies).length : 0,
  };
}

function findChromiumBrowser(): string | null {
  const candidates = [
    'C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe',
    'C:\\Program Files (x86)\\BraveSoftware\\Brave-Browser\\Application\\brave.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

interface CdpPageTarget {
  type?: string;
  title?: string;
  url?: string;
  webSocketDebuggerUrl?: string;
}

async function fetchCdpPages(port: number): Promise<CdpPageTarget[]> {
  const res = await fetch(`http://127.0.0.1:${port}/json/list`);
  if (!res.ok) return [];
  return (await res.json()) as CdpPageTarget[];
}

function extractCookiesForNotebook(wsUrl: string): Promise<Record<string, string>> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        ws.close();
        reject(new Error('Hết thời gian lấy cookie từ trình duyệt (15s).'));
      }
    }, 15_000);

    ws.on('open', () => {
      ws.send(JSON.stringify({ id: 1, method: 'Network.enable' }));
      ws.send(
        JSON.stringify({
          id: 2,
          method: 'Network.getCookies',
          params: { urls: ['https://notebook.google.com/', 'https://notebooklm.google.com/'] },
        }),
      );
    });

    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(data.toString()) as {
          id?: number;
          result?: { cookies?: Array<{ name: string; value: string }> };
        };
        if (msg.id === 2 && msg.result?.cookies) {
          const map: Record<string, string> = {};
          for (const c of msg.result.cookies) {
            if (c.name && c.value) map[c.name] = c.value;
          }
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            ws.close();
            resolve(map);
          }
        }
      } catch {
        // ignore non-json frames
      }
    });

    ws.on('error', (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(err);
      }
    });
  });
}

async function verifyCookiesHaveToken(cookies: Record<string, string>): Promise<boolean> {
  const header = Object.entries(cookies)
    .filter(([, v]) => typeof v === 'string' && v.length > 0)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
  if (!header) return false;
  try {
    const res = await fetch('https://notebook.google.com/', {
      headers: {
        Cookie: header,
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(10_000),
    });
    if (res.url.includes('accounts.google.com') || res.url.includes('/signin')) return false;
    const html = await res.text();
    return html.includes('"SNlM0e":"');
  } catch {
    return false;
  }
}

let syncInFlight: Promise<{ ok: boolean; cookieCount: number; updatedAt: string }> | null = null;

export async function syncAuthViaBrowser(timeoutSeconds = 180): Promise<{
  ok: boolean;
  cookieCount: number;
  updatedAt: string;
}> {
  if (syncInFlight) return syncInFlight;

  syncInFlight = (async () => {
    const browserPath = findChromiumBrowser();
    if (!browserPath) {
      throw new Error('Không tìm thấy trình duyệt Brave, Chrome hoặc Edge trên máy.');
    }

    if (!fs.existsSync(PROFILE_DIR)) {
      fs.mkdirSync(PROFILE_DIR, { recursive: true });
    }

    const debugPort = 9225;
    const proc = spawn(
      browserPath,
      [
        `--remote-debugging-port=${debugPort}`,
        '--remote-allow-origins=*',
        `--user-data-dir=${PROFILE_DIR}`,
        '--no-first-run',
        '--no-default-browser-check',
        'https://notebook.google.com/?authuser=0',
      ],
      { stdio: 'ignore' },
    );

    try {
      const deadline = Date.now() + timeoutSeconds * 1000;
      let readyPage: CdpPageTarget | null = null;

      while (Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, 1500));
        try {
          const pages = await fetchCdpPages(debugPort);
          const candidate = pages.find(
            (p) =>
              p.type === 'page' &&
              p.url &&
              (p.url.includes('notebook.google.com') || p.url.includes('notebooklm.google.com')) &&
              !p.url.includes('accounts.google.com') &&
              !p.url.includes('/signin') &&
              !p.url.includes('/login') &&
              Boolean(p.webSocketDebuggerUrl),
          );
          if (candidate) {
            const cookies = await extractCookiesForNotebook(candidate.webSocketDebuggerUrl!);
            const valid = await verifyCookiesHaveToken(cookies);
            if (valid) {
              readyPage = candidate;
              const updatedAt = new Date().toISOString();
              fs.mkdirSync(AUTH_DIR, { recursive: true });
              fs.writeFileSync(
                AUTH_PATH,
                JSON.stringify({ cookies, csrf_token: '', updated_at: updatedAt }, null, 2),
                'utf-8',
              );
              return { ok: true, cookieCount: Object.keys(cookies).length, updatedAt };
            }
          }
        } catch {
          // browser still starting
        }
      }

      if (!readyPage) {
        throw new Error('Chưa phát hiện đăng nhập Google thành công trong cửa sổ trình duyệt.');
      }
      throw new Error('Không thể trích xuất cookie từ trình duyệt.');
    } finally {
      try {
        proc.kill();
      } catch {
        // ignore if already closed
      }
    }
  })().finally(() => {
    syncInFlight = null;
  });

  return syncInFlight;
}
