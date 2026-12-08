import { BookOpen, Compass, Download, FileText, GraduationCap, Languages, RefreshCw, X } from 'lucide-react';
import { AuthStatus } from '../types';

export type NavTab = 'today' | 'quick' | 'library' | 'kanji' | 'kanji-study' | 'grammar' | 'import' | 'study' | 'editor';

interface SidebarProps {
  activeTab: NavTab;
  onNavigate: (tab: NavTab) => void;
  authStatus: AuthStatus | null;
  syncingAuth: boolean;
  onSyncAuth: () => void;
  activeDeckTitle: string | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function HankoMark() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="1.5"
        y="1.5"
        width="25"
        height="25"
        rx="6"
        stroke="#1B6C80"
        strokeWidth="1.75"
        fill="#EAF5F8"
      />
      <text
        x="14"
        y="19.5"
        textAnchor="middle"
        fill="#1B6C80"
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
  activeDeckTitle,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: typeof BookOpen;
  }> = [
    {
      id: 'today',
      label: 'Hôm nay',
      icon: Compass,
    },
    {
      id: 'library',
      label: 'Thư viện bài học',
      icon: BookOpen,
    },
    {
      id: 'kanji',
      label: 'Kanji N4',
      icon: Languages,
    },
    {
      id: 'grammar',
      label: 'Ngữ pháp N4',
      icon: FileText,
    },
    {
      id: 'import',
      label: 'Nhập từ NotebookLM',
      icon: Download,
    },
    ...(activeDeckTitle
      ? [
          {
            id: 'study' as NavTab,
            label: 'Phiên học đang mở',
            icon: GraduationCap,
          },
        ]
      : []),
  ];

  const content = (
    <div className="flex h-full flex-col justify-between bg-[var(--ground)] px-3 py-3.5 select-none">
      <div>
        {/* Product identity */}
        <div className="mb-5 flex items-center justify-between px-2">
          <div className="flex items-center gap-2.5">
            <HankoMark />
            <div>
              <div className="font-jp text-[15px] font-semibold leading-tight tracking-tight text-[var(--ink)]">
                ことば帳
              </div>
              <div className="text-[11.5px] text-[var(--ink-muted)]">Kotoba Studio</div>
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

        {/* Navigation group */}
        <div className="px-2 pb-1.5 text-[12px] text-[var(--ink-muted)]">Không gian học</div>
        <nav className="space-y-0.5" aria-label="Điều hướng chính">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              activeTab === item.id ||
              (item.id === 'today' && activeTab === 'quick') ||
              (item.id === 'library' && activeTab === 'editor') ||
              (item.id === 'kanji' && activeTab === 'kanji-study');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.id);
                  onCloseMobile();
                }}
                className={`flex h-[34px] w-full items-center gap-2.5 rounded-[6px] px-2.5 text-left text-[14px] transition-colors ${
                  isActive
                    ? 'bg-[var(--nav-active)] font-medium text-[var(--ink)]'
                    : 'text-[var(--ink-muted)] hover:bg-[#eef1f3] hover:text-[var(--ink)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0 stroke-[1.6]" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {activeDeckTitle && (
          <div className="mt-5 border-t border-[var(--border)] px-2 pt-3.5">
            <div className="text-[12px] text-[var(--ink-muted)]">Bài đang học</div>
            <div className="mt-1 line-clamp-2 text-[13px] font-medium text-[var(--ink)]">
              {activeDeckTitle}
            </div>
          </div>
        )}
      </div>

      {/* NotebookLM connection utility */}
      <div className="border-t border-[var(--border)] px-2 pt-3.5">
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-[var(--ink-muted)]">NotebookLM</span>
          <span className="flex items-center gap-1.5 font-medium">
            <span
              className={`h-2 w-2 rounded-full ${
                authStatus?.connected ? 'bg-[var(--positive)]' : 'bg-[var(--negative)]'
              }`}
            />
            <span
              className={
                authStatus?.connected ? 'text-[var(--positive)]' : 'text-[var(--negative)]'
              }
            >
              {authStatus === null
                ? 'Đang kiểm tra'
                : authStatus.connected
                  ? 'Đã kết nối'
                  : 'Cần đồng bộ'}
            </span>
          </span>
        </div>

        <button
          type="button"
          onClick={onSyncAuth}
          disabled={syncingAuth}
          className="mt-2.5 flex h-8 w-full items-center justify-center gap-1.5 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[12.5px] font-medium text-[var(--ink)] transition-colors hover:bg-[var(--raised)] disabled:cursor-wait disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${syncingAuth ? 'animate-spin' : ''}`} />
          <span>{syncingAuth ? 'Đang mở Brave...' : 'Đồng bộ Brave'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar (228px, no border separating it from top bar) */}
      <aside className="hidden w-[228px] shrink-0 lg:block">{content}</aside>

      {/* Mobile slide-over */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-[256px] max-w-[82vw] border-r border-[var(--border)] bg-[var(--ground)]">
            {content}
          </div>
          <div className="flex-1 bg-black/30" onClick={onCloseMobile} aria-hidden="true" />
        </div>
      )}
    </>
  );
}
