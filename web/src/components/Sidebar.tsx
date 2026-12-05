import { BookOpen, Download, GraduationCap, Menu, RefreshCw, X } from 'lucide-react';
import { AuthStatus } from '../types';

export type NavTab = 'library' | 'import' | 'study' | 'editor';

interface SidebarProps {
  activeTab: NavTab;
  onNavigate: (tab: NavTab) => void;
  authStatus: AuthStatus | null;
  syncingAuth: boolean;
  onSyncAuth: () => void;
  dueCount: number;
  activeDeckTitle: string | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenMobile: () => void;
}

function HankoMark() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect x="1.5" y="1.5" width="25" height="25" rx="5" stroke="#B9382C" strokeWidth="1.8" fill="#FBF1F0" />
      <text
        x="14"
        y="19.5"
        textAnchor="middle"
        fill="#B9382C"
        fontSize="14"
        fontWeight="700"
        fontFamily="'Noto Sans JP', sans-serif"
      >
        詞
      </text>
    </svg>
  );
}

export function Sidebar({
  activeTab,
  onNavigate,
  authStatus,
  syncingAuth,
  onSyncAuth,
  dueCount,
  activeDeckTitle,
  mobileOpen,
  onCloseMobile,
  onOpenMobile,
}: SidebarProps) {
  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: typeof BookOpen;
    badge?: string;
    disabled?: boolean;
  }> = [
    {
      id: 'library',
      label: 'Thư viện bài học',
      icon: BookOpen,
      badge: dueCount > 0 ? String(dueCount) : undefined,
    },
    {
      id: 'import',
      label: 'Nhập từ NotebookLM',
      icon: Download,
    },
    {
      id: 'study',
      label: activeDeckTitle ? 'Phiên học đang mở' : 'Phiên học Quiz',
      icon: GraduationCap,
      disabled: !activeDeckTitle,
    },
  ];

  const content = (
    <div className="flex h-full flex-col justify-between bg-[var(--ground)] px-3 py-4 select-none">
      <div>
        {/* Product identity */}
        <div className="mb-6 flex items-center justify-between px-2">
          <div className="flex items-center gap-2.5">
            <HankoMark />
            <div>
              <div className="font-jp text-[15px] font-bold leading-tight tracking-tight text-[var(--ink)]">
                ことば帳
              </div>
              <div className="text-[11px] font-medium text-[var(--ink-muted)]">
                Kotoba Studio
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-md p-1 text-[var(--ink-muted)] hover:bg-[var(--nav-active)] lg:hidden"
            aria-label="Đóng thanh điều hướng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="space-y-0.5" aria-label="Điều hướng chính">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              activeTab === item.id || (item.id === 'library' && activeTab === 'editor');
            return (
              <button
                key={item.id}
                type="button"
                disabled={item.disabled}
                onClick={() => {
                  onNavigate(item.id);
                  onCloseMobile();
                }}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13.5px] transition-colors ${
                  isActive
                    ? 'bg-[var(--nav-active)] font-medium text-[var(--ink)]'
                    : item.disabled
                      ? 'cursor-not-allowed text-[var(--ink-faint)]'
                      : 'text-[var(--ink-muted)] hover:bg-[#efece4] hover:text-[var(--ink)]'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0 stroke-[1.6]" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge && (
                  <span className="font-mono-num ml-2 text-[11.5px] text-[var(--ink-muted)]">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {activeDeckTitle && (
          <div className="mt-5 border-t border-[var(--border)] px-2.5 pt-4">
            <div className="text-[11.5px] text-[var(--ink-faint)]">Bài đang chọn</div>
            <div className="mt-1 line-clamp-2 text-[12.5px] font-medium text-[var(--ink)]">
              {activeDeckTitle}
            </div>
          </div>
        )}
      </div>

      {/* NotebookLM connection utility */}
      <div className="border-t border-[var(--border)] pt-3.5 px-2">
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-[var(--ink-muted)]">NotebookLM</span>
          <span className="flex items-center gap-1.5 font-medium">
            <span
              className={`h-2 w-2 rounded-full ${
                authStatus?.connected ? 'bg-[var(--positive)]' : 'bg-[var(--accent)]'
              }`}
            />
            <span className={authStatus?.connected ? 'text-[var(--positive)]' : 'text-[var(--accent)]'}>
              {authStatus === null ? 'Đang kiểm tra' : authStatus.connected ? 'Đã kết nối' : 'Cần đồng bộ'}
            </span>
          </span>
        </div>

        <button
          type="button"
          onClick={onSyncAuth}
          disabled={syncingAuth}
          className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-[12.5px] font-medium text-[var(--ink)] transition-colors hover:bg-[#faf8f4] disabled:cursor-wait disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${syncingAuth ? 'animate-spin' : ''}`} />
          <span>{syncingAuth ? 'Đang mở Brave...' : 'Đồng bộ đăng nhập Brave'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--ground)] px-4 py-2.5 lg:hidden">
        <div className="flex items-center gap-2">
          <HankoMark />
          <span className="font-jp text-[14px] font-bold text-[var(--ink)]">ことば帳</span>
        </div>
        <button
          type="button"
          onClick={onOpenMobile}
          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1.5 text-[var(--ink)]"
          aria-label="Mở menu"
        >
          <Menu className="h-4 w-4" />
        </button>
      </div>

      {/* Desktop fixed sidebar */}
      <aside className="hidden w-[236px] shrink-0 lg:block">{content}</aside>

      {/* Mobile slide-over */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-[260px] max-w-[82vw] border-r border-[var(--border)] bg-[var(--ground)]">
            {content}
          </div>
          <div
            className="flex-1 bg-black/25"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
        </div>
      )}
    </>
  );
}
