import {
  Archive,
  Award,
  BookOpen,
  Check,
  Crop,
  Eye,
  EyeOff,
  FileText,
  Flame,
  Image as ImageIcon,
  Languages,
  Move,
  PauseCircle,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Upload,
  X,
  ZoomIn,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { api } from '../api';
import { PuzzleAspectRatio, StudyDashboardResponse } from '../types';
import { NavTab } from './Sidebar';
import { PUZZLE_ART_PRESETS, PresetArtwork } from './PuzzleArtPresets';

interface TodayHubProps {
  dashboard: StudyDashboardResponse | null;
  loading: boolean;
  onStartQuickSession: (scope: 'all' | 'vocab' | 'kanji' | 'grammar', limit: number) => void;
  onUpdateSettings: (patch: { dailyGoal?: number; vacationMode?: boolean }) => Promise<void>;
  onConfigurePuzzle: (payload: {
    mode: 'update-image' | 'new-puzzle';
    title?: string;
    imageType?: 'preset' | 'custom';
    presetId?: string | null;
    imageDataUrl?: string;
    cols?: number;
    rows?: number;
    aspectRatio?: PuzzleAspectRatio;
    focusX?: number;
    focusY?: number;
    zoom?: number;
  }) => Promise<void>;
  onNavigateTab: (tab: NavTab, openArchive?: boolean) => void;
}

const GRID_OPTIONS: Array<{ cols: number; rows: number; label: string; desc: string }> = [
  { cols: 4, rows: 3, label: '12 mảnh (4×3)', desc: 'Thử thách nhanh 12 ngày' },
  { cols: 4, rows: 4, label: '16 mảnh (4×4)', desc: 'Vừa sức hơn 2 tuần' },
  { cols: 5, rows: 5, label: '25 mảnh (5×5)', desc: 'Hành trình gần 1 tháng' },
  { cols: 6, rows: 6, label: '36 mảnh (6×6)', desc: 'Đường dài 36 ngày' },
];

const ASPECT_OPTIONS: Array<{ id: PuzzleAspectRatio; label: string; boxClass: string }> = [
  { id: '4:3', label: 'Ngang 4:3', boxClass: 'aspect-[4/3] w-full' },
  { id: '1:1', label: 'Vuông 1:1', boxClass: 'aspect-square w-full max-w-[480px] mx-auto' },
  { id: '3:4', label: 'Dọc 3:4', boxClass: 'aspect-[3/4] w-full max-w-[400px] mx-auto' },
  { id: '16:9', label: 'Rộng 16:9', boxClass: 'aspect-video w-full' },
];

function getAspectBoxClass(ratio?: PuzzleAspectRatio): string {
  return ASPECT_OPTIONS.find((o) => o.id === ratio)?.boxClass ?? 'aspect-[4/3] w-full';
}

function getModalAspectClass(ratio: PuzzleAspectRatio): string {
  if (ratio === '3:4') return 'aspect-[3/4] max-w-[230px] mx-auto';
  if (ratio === '1:1') return 'aspect-square max-w-[280px] mx-auto';
  if (ratio === '16:9') return 'aspect-video max-w-[420px] mx-auto';
  return 'aspect-[4/3] max-w-[360px] mx-auto';
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không đọc được tệp ảnh.'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

async function prepareImageFileToDataUrl(file: File): Promise<string> {
  const rawDataUrl = await readFileAsDataUrl(file);
  const isHeic =
    /\.hei[cf]$/i.test(file.name) ||
    /heic|heif/i.test(file.type || '');

  if (isHeic) {
    const converted = await api.convertPuzzleImage(file.name, rawDataUrl);
    return converted.dataUrl;
  }

  // Try browser native canvas resize first; if browser can't decode (e.g. HEIC renamed or exotic format), fallback to server FFmpeg conversion
  try {
    return await new Promise<string>((resolve, reject) => {
      const img = new Image();
      img.onerror = () => reject(new Error('BROWSER_DECODE_FAILED'));
      img.onload = () => {
        const maxSide = 1440;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          const ratio = Math.min(maxSide / width, maxSide / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.88));
      };
      img.src = rawDataUrl;
    });
  } catch {
    const converted = await api.convertPuzzleImage(file.name, rawDataUrl);
    return converted.dataUrl;
  }
}

function formatViDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-');
  return `${d}/${m}/${y}`;
}

export function TodayHub({
  dashboard,
  loading,
  onStartQuickSession,
  onUpdateSettings,
  onConfigurePuzzle,
  onNavigateTab,
}: TodayHubProps) {
  const [quickScope, setQuickScope] = useState<'all' | 'vocab' | 'kanji' | 'grammar'>('all');
  const [quickLimit, setQuickLimit] = useState<5 | 10 | 15>(10);
  const [showHintSilhouette, setShowHintSilhouette] = useState(true);
  const [selectedPieceInfo, setSelectedPieceInfo] = useState<{
    order: number;
    date: string;
    reviews: number;
  } | null>(null);

  // Inline Interactive Framing / Cropper mode on main canvas
  const [framingMode, setFramingMode] = useState(false);
  const [draftAspect, setDraftAspect] = useState<PuzzleAspectRatio>('4:3');
  const [draftFocusX, setDraftFocusX] = useState(50);
  const [draftFocusY, setDraftFocusY] = useState(25);
  const [draftZoom, setDraftZoom] = useState(1);
  const [savingFraming, setSavingFraming] = useState(false);
  const dragStateRef = useRef<{
    startX: number;
    startY: number;
    origFocusX: number;
    origFocusY: number;
    width: number;
    height: number;
    target: 'inline' | 'modal';
  } | null>(null);

  // Puzzle editor modal state
  const [showPuzzleEditor, setShowPuzzleEditor] = useState(false);
  const [editorMode, setEditorMode] = useState<'update-image' | 'new-puzzle'>('update-image');
  const [editorTitle, setEditorTitle] = useState('');
  const [editorImageType, setEditorImageType] = useState<'preset' | 'custom'>('preset');
  const [editorPresetId, setEditorPresetId] = useState<string>('fuji-dawn');
  const [editorCustomPreview, setEditorCustomPreview] = useState<string | null>(null);
  const [editorCols, setEditorCols] = useState(4);
  const [editorRows, setEditorRows] = useState(4);
  const [editorAspect, setEditorAspect] = useState<PuzzleAspectRatio>('4:3');
  const [editorFocusX, setEditorFocusX] = useState(50);
  const [editorFocusY, setEditorFocusY] = useState(25);
  const [editorZoom, setEditorZoom] = useState(1);
  const [savingPuzzle, setSavingPuzzle] = useState(false);
  const [convertingImage, setConvertingImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showGallery, setShowGallery] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const puzzle = dashboard?.currentPuzzle ?? null;
  const totalPieces = puzzle ? puzzle.cols * puzzle.rows : 16;
  const unlockedPieces = puzzle?.unlockedPieces ?? [];
  const unlockedCount = unlockedPieces.length;
  const isPuzzleCompleted = Boolean(puzzle && unlockedCount >= totalPieces);

  const unlockedByTile = useMemo(() => {
    const map = new Map<number, { order: number; date: string; reviewsOnDay: number }>();
    unlockedPieces.forEach((p, idx) => {
      map.set(p.tileIndex, { order: idx + 1, date: p.date, reviewsOnDay: p.reviewsOnDay });
    });
    return map;
  }, [unlockedPieces]);

  const startInlineFraming = () => {
    if (!puzzle) return;
    setDraftAspect(puzzle.aspectRatio ?? '4:3');
    setDraftFocusX(puzzle.focusX ?? 50);
    setDraftFocusY(puzzle.focusY ?? 25);
    setDraftZoom(puzzle.zoom ?? 1);
    setSelectedPieceInfo(null);
    setFramingMode(true);
  };

  const handleSaveInlineFraming = async () => {
    setSavingFraming(true);
    try {
      await onConfigurePuzzle({
        mode: 'update-image',
        aspectRatio: draftAspect,
        focusX: draftFocusX,
        focusY: draftFocusY,
        zoom: draftZoom,
      });
      setFramingMode(false);
    } finally {
      setSavingFraming(false);
    }
  };

  const handleFramePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    target: 'inline' | 'modal',
  ) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    dragStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origFocusX: target === 'inline' ? draftFocusX : editorFocusX,
      origFocusY: target === 'inline' ? draftFocusY : editorFocusY,
      width: Math.max(1, rect.width),
      height: Math.max(1, rect.height),
      target,
    };
  };

  const handleFramePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    const nextX = Math.max(0, Math.min(100, Math.round((st.origFocusX - (dx / st.width) * 115) * 10) / 10));
    const nextY = Math.max(0, Math.min(100, Math.round((st.origFocusY - (dy / st.height) * 115) * 10) / 10));
    if (st.target === 'inline') {
      setDraftFocusX(nextX);
      setDraftFocusY(nextY);
    } else {
      setEditorFocusX(nextX);
      setEditorFocusY(nextY);
    }
  };

  const handleFramePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current) {
      dragStateRef.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  const openEditor = (mode: 'update-image' | 'new-puzzle') => {
    if (!puzzle) return;
    setFramingMode(false);
    setEditorMode(mode);
    setEditorTitle(mode === 'new-puzzle' ? 'Hành trình mới' : puzzle.title);
    setEditorImageType(puzzle.imageType);
    setEditorPresetId(puzzle.presetId ?? 'fuji-dawn');
    setEditorCustomPreview(null);
    setEditorCols(puzzle.cols);
    setEditorRows(puzzle.rows);
    setEditorAspect(puzzle.aspectRatio ?? '4:3');
    setEditorFocusX(puzzle.focusX ?? 50);
    setEditorFocusY(puzzle.focusY ?? 25);
    setEditorZoom(puzzle.zoom ?? 1);
    setUploadError(null);
    setShowPuzzleEditor(true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setConvertingImage(true);
    try {
      const dataUrl = await prepareImageFileToDataUrl(file);
      setEditorCustomPreview(dataUrl);
      setEditorImageType('custom');
      setEditorFocusX(50);
      setEditorFocusY(25);
      setEditorZoom(1);

      // Auto-suggest natural aspect ratio based on image orientation
      const probe = new Image();
      probe.onload = () => {
        if (probe.naturalHeight > probe.naturalWidth * 1.15) {
          setEditorAspect('3:4');
        } else if (probe.naturalWidth > probe.naturalHeight * 1.5) {
          setEditorAspect('16:9');
        } else {
          setEditorAspect('4:3');
        }
      };
      probe.src = dataUrl;

      if (!editorTitle.trim() || editorTitle === 'Phú Sĩ Bình Minh' || editorTitle === 'Hành trình mới') {
        const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
        if (cleanName) setEditorTitle(cleanName.slice(0, 48));
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Không xử lý được ảnh.');
    } finally {
      setConvertingImage(false);
      e.target.value = '';
    }
  };

  const handleSavePuzzle = async () => {
    setSavingPuzzle(true);
    setUploadError(null);
    try {
      await onConfigurePuzzle({
        mode: editorMode,
        title: editorTitle.trim() || 'Bức tranh của tôi',
        imageType: editorImageType,
        presetId: editorImageType === 'preset' ? editorPresetId : null,
        imageDataUrl: editorCustomPreview ?? undefined,
        cols: editorCols,
        rows: editorRows,
        aspectRatio: editorImageType === 'custom' ? editorAspect : '4:3',
        focusX: editorFocusX,
        focusY: editorFocusY,
        zoom: editorZoom,
      });
      setShowPuzzleEditor(false);
      setSelectedPieceInfo(null);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Lưu bức tranh thất bại.');
    } finally {
      setSavingPuzzle(false);
    }
  };

  if (loading && !dashboard) {
    return (
      <div className="mx-auto w-full max-w-[1160px] py-16 text-center text-[14px] text-[var(--ink-muted)]">
        Đang chuẩn bị không gian học hôm nay...
      </div>
    );
  }

  if (!dashboard || !puzzle) {
    return null;
  }

  const remainingForToday = Math.max(0, dashboard.dailyGoal - dashboard.todayReviews);
  const dailyPct = Math.min(100, Math.round((dashboard.todayReviews / dashboard.dailyGoal) * 100));
  const activeTotalLessons =
    dashboard.activeSummary.vocabDecks +
    dashboard.activeSummary.kanjiLessons +
    dashboard.activeSummary.grammarLessons;

  return (
    <div className="mx-auto w-full max-w-[1160px]">
      {/* Page Title & Zero-Friction Start */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-[var(--ink)]">
            Hôm nay học nhẹ, giữ nhịp đều
          </h1>
          <p className="mt-1 text-[14px] text-[var(--ink-muted)]">
            {dashboard.vacationMode
              ? 'Chế độ Tạm nghỉ đang bật — lịch ôn tập và chuỗi ngày đang được đóng băng an toàn.'
              : dashboard.todayGoalMet
                ? `Tuyệt vời! Hôm nay bạn đã ôn ${dashboard.todayReviews} thẻ và mở khóa xong mảnh ghép ngày hôm nay.`
                : `Chỉ cần ${remainingForToday} thẻ nữa trong các bài Đang học để mở mảnh ghép mới cho bức tranh.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void onUpdateSettings({ vacationMode: !dashboard.vacationMode })}
            className={`inline-flex h-8 items-center gap-1.5 rounded-[6px] border px-3 text-[12.5px] font-medium transition-colors ${
              dashboard.vacationMode
                ? 'border-[var(--accent-border)] bg-[var(--accent-tint)] text-[var(--accent)]'
                : 'border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
            title="Khi bận nhiều ngày, bật Tạm nghỉ để đóng băng lịch ôn SRS & bảo vệ chuỗi"
          >
            <PauseCircle className="h-3.5 w-3.5" />
            <span>{dashboard.vacationMode ? 'Đang tạm nghỉ (Tắt)' : 'Tạm nghỉ'}</span>
          </button>

          <button
            type="button"
            disabled={activeTotalLessons === 0}
            onClick={() => onStartQuickSession(quickScope, quickLimit)}
            className="inline-flex h-8 items-center gap-1.5 rounded-[6px] bg-[var(--primary)] px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-[var(--primary-hover)] disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Phiên nhanh {quickLimit} thẻ</span>
          </button>
        </div>
      </div>

      {/* Main 2-column grid */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.25fr_0.95fr]">
        {/* LEFT COLUMN: Streak Picture Puzzle (Hero Centerpiece) */}
        <section className="flex flex-col rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <h2 className="truncate text-[16px] font-semibold text-[var(--ink)]">
                  {puzzle.title}
                </h2>
                <span className="num shrink-0 rounded-[4px] bg-[var(--accent-tint)] px-2 py-0.5 text-[12px] font-medium text-[var(--accent)]">
                  {unlockedCount} / {totalPieces} mảnh
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowHintSilhouette((v) => !v)}
                  className="inline-flex h-7 items-center gap-1 rounded-[5px] border border-[var(--border)] bg-[var(--surface)] px-2 text-[12px] text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
                  title="Bật/tắt lớp mờ gợi ý của các mảnh chưa mở"
                >
                  {showHintSilhouette ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  <span>Gợi ý</span>
                </button>

                {puzzle.imageType === 'custom' && (
                  <button
                    type="button"
                    onClick={() => (framingMode ? setFramingMode(false) : startInlineFraming())}
                    className={`inline-flex h-7 items-center gap-1 rounded-[5px] border px-2.5 text-[12px] font-medium transition-colors ${
                      framingMode
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                        : 'border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--raised)]'
                    }`}
                    title="Tự kéo ảnh, thu phóng và chọn tỉ lệ khung hình (ngang / vuông / dọc)"
                  >
                    <Crop className="h-3.5 w-3.5" />
                    <span>{framingMode ? 'Đang căn khung' : 'Căn khung'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => openEditor('update-image')}
                  className="inline-flex h-7 items-center gap-1 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[12px] font-medium text-[var(--ink)] hover:bg-[var(--raised)]"
                >
                  <ImageIcon className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span>Đổi ảnh yêu thích</span>
                </button>

                {dashboard.completedPuzzles.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowGallery((v) => !v)}
                    className="inline-flex h-7 items-center gap-1 rounded-[5px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[12px] text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
                  >
                    <Award className="h-3.5 w-3.5 text-[var(--accent)]" />
                    <span>Album ({dashboard.completedPuzzles.length})</span>
                  </button>
                )}
              </div>
            </div>

            <p className="mt-1 text-[12.5px] text-[var(--ink-muted)]">
              Mỗi ngày hoàn thành mục tiêu sẽ mở thêm 1 mảnh ghép — mảnh đã mở không bao giờ mất.
            </p>
          </div>

          {/* Puzzle Artwork Canvas with Seam-Free Overlay Grid OR Interactive Cropper */}
          {(() => {
            const activeAspect = framingMode ? draftAspect : puzzle.aspectRatio ?? '4:3';
            const activeFx = framingMode ? draftFocusX : puzzle.focusX ?? 50;
            const activeFy = framingMode ? draftFocusY : puzzle.focusY ?? 25;
            const activeZoom = framingMode ? draftZoom : puzzle.zoom ?? 1;

            return (
              <div className="mt-4">
                <div
                  onPointerDown={framingMode ? (e) => handleFramePointerDown(e, 'inline') : undefined}
                  onPointerMove={framingMode ? handleFramePointerMove : undefined}
                  onPointerUp={framingMode ? handleFramePointerUp : undefined}
                  className={`relative overflow-hidden rounded-[8px] border bg-[var(--raised)] select-none ${getAspectBoxClass(activeAspect)} ${
                    framingMode
                      ? 'cursor-grab border-[var(--accent)] ring-2 ring-[var(--accent)]/25 active:cursor-grabbing touch-none'
                      : 'border-[var(--border)]'
                  }`}
                >
                  {puzzle.imageType === 'custom' && puzzle.imageUrl ? (
                    <img
                      src={puzzle.imageUrl}
                      alt={puzzle.title}
                      draggable={false}
                      className="pointer-events-none h-full w-full object-cover"
                      style={{
                        objectPosition: `${activeFx}% ${activeFy}%`,
                        transform: `scale(${activeZoom})`,
                        transformOrigin: `${activeFx}% ${activeFy}%`,
                      }}
                    />
                  ) : (
                    <PresetArtwork presetId={puzzle.presetId} className="h-full w-full" />
                  )}

                  {framingMode ? (
                    <>
                      {/* Subtle dashed grid guides during crop/pan */}
                      <div
                        className="pointer-events-none absolute inset-0 grid"
                        style={{
                          gridTemplateColumns: `repeat(${puzzle.cols}, minmax(0, 1fr))`,
                          gridTemplateRows: `repeat(${puzzle.rows}, minmax(0, 1fr))`,
                        }}
                      >
                        {Array.from({ length: totalPieces }, (_, i) => (
                          <div key={i} className="border border-dashed border-white/65" />
                        ))}
                      </div>
                      <div className="pointer-events-none absolute bottom-2.5 left-1/2 -translate-x-1/2 rounded-full bg-black/65 px-3 py-1 text-[11.5px] font-medium text-white backdrop-blur-xs">
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                          <Move className="h-3 w-3" />
                          Kéo chuột trên ảnh để chỉnh vị trí khung hình
                        </span>
                      </div>
                    </>
                  ) : (
                    /* Normal Puzzle Tile Overlay */
                    <div
                      className="absolute inset-0 grid"
                      style={{
                        gridTemplateColumns: `repeat(${puzzle.cols}, minmax(0, 1fr))`,
                        gridTemplateRows: `repeat(${puzzle.rows}, minmax(0, 1fr))`,
                      }}
                    >
                      {Array.from({ length: totalPieces }, (_, tileIdx) => {
                        const info = unlockedByTile.get(tileIdx);
                        const isUnlocked = Boolean(info);
                        const isTodayTile = info?.date === dashboard.today;

                        return (
                          <button
                            key={tileIdx}
                            type="button"
                            onClick={() => {
                              if (info) {
                                setSelectedPieceInfo({
                                  order: info.order,
                                  date: info.date,
                                  reviews: info.reviewsOnDay,
                                });
                              } else {
                                setSelectedPieceInfo(null);
                              }
                            }}
                            title={
                              info
                                ? `Mảnh #${info.order} · Ngày ${formatViDate(info.date)} (${info.reviewsOnDay} thẻ)`
                                : 'Chưa mở khóa — học đủ mục tiêu ngày để mở mảnh mới'
                            }
                            className={`relative flex items-center justify-center transition-all duration-500 focus:outline-none ${
                              isUnlocked
                                ? isTodayTile
                                  ? 'bg-transparent ring-2 ring-inset ring-[var(--accent)]'
                                  : 'bg-transparent hover:bg-white/10'
                                : showHintSilhouette
                                  ? 'border border-white/60 bg-[#eef2f5]/[0.62] backdrop-blur-[2.5px]'
                                  : 'border border-white/75 bg-[#e9eef2]/[0.97]'
                            }`}
                          >
                            {!isUnlocked && (
                              <span className="num rounded bg-white/70 px-1.5 py-0.5 text-[11px] font-medium text-[#47505a]">
                                {tileIdx + 1}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Inline Framing Controls Bar */}
                {framingMode && (
                  <div className="mt-3 space-y-3 rounded-[8px] border border-[var(--accent-border)] bg-[var(--accent-tint)]/55 p-3.5 text-[12.5px]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-[var(--ink)]">Tỉ lệ khung hình:</span>
                      <div className="inline-flex overflow-hidden rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)]">
                        {ASPECT_OPTIONS.map((opt, idx) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setDraftAspect(opt.id)}
                            className={`${idx > 0 ? 'border-l border-[var(--border)] ' : ''}px-2.5 py-1 text-[12px] transition-colors ${
                              draftAspect === opt.id
                                ? 'bg-[var(--primary)] font-medium text-white'
                                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <label className="block">
                        <div className="flex items-center justify-between text-[11.5px] text-[var(--ink-muted)]">
                          <span className="inline-flex items-center gap-1">
                            <ZoomIn className="h-3 w-3" />
                            Thu phóng
                          </span>
                          <span className="num font-medium text-[var(--ink)]">
                            {Math.round(draftZoom * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={2.4}
                          step={0.05}
                          value={draftZoom}
                          onChange={(e) => setDraftZoom(Number(e.target.value))}
                          className="mt-1 w-full accent-[var(--accent)]"
                        />
                      </label>

                      <label className="block">
                        <div className="flex items-center justify-between text-[11.5px] text-[var(--ink-muted)]">
                          <span>Trái ↔ Phải</span>
                          <span className="num font-medium text-[var(--ink)]">
                            {Math.round(draftFocusX)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={draftFocusX}
                          onChange={(e) => setDraftFocusX(Number(e.target.value))}
                          className="mt-1 w-full accent-[var(--accent)]"
                        />
                      </label>

                      <label className="block">
                        <div className="flex items-center justify-between text-[11.5px] text-[var(--ink-muted)]">
                          <span>Trên ↕ Dưới</span>
                          <span className="num font-medium text-[var(--ink)]">
                            {Math.round(draftFocusY)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={draftFocusY}
                          onChange={(e) => setDraftFocusY(Number(e.target.value))}
                          className="mt-1 w-full accent-[var(--accent)]"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--accent-border)] pt-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setDraftFocusX(50);
                          setDraftFocusY(25);
                          setDraftZoom(1);
                        }}
                        className="inline-flex h-7 items-center gap-1 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[12px] text-[var(--ink-muted)] hover:text-[var(--ink)]"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Đặt lại mặc định</span>
                      </button>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setFramingMode(false)}
                          className="inline-flex h-8 items-center rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[12.5px] font-medium text-[var(--ink)] hover:bg-[var(--raised)]"
                        >
                          Huỷ
                        </button>
                        <button
                          type="button"
                          disabled={savingFraming}
                          onClick={() => void handleSaveInlineFraming()}
                          className="inline-flex h-8 items-center gap-1.5 rounded-[6px] bg-[var(--primary)] px-3.5 text-[12.5px] font-medium text-white hover:bg-[var(--primary-hover)] disabled:opacity-60"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{savingFraming ? 'Đang lưu...' : 'Lưu căn khung'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Caption / Completed Banner */}
          {isPuzzleCompleted ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[#a8e6c1] bg-[var(--positive-tint)] px-3.5 py-2.5 text-[13px] text-[var(--positive-ink)]">
              <span className="flex items-center gap-2 font-medium">
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>Chúc mừng! Bạn đã ghép hoàn thiện bức tranh “{puzzle.title}”.</span>
              </span>
              <button
                type="button"
                onClick={() => openEditor('new-puzzle')}
                className="rounded-[5px] bg-[var(--positive)] px-3 py-1 text-[12px] font-medium text-white hover:opacity-90"
              >
                Lưu vào Album & chọn tranh mới
              </button>
            </div>
          ) : selectedPieceInfo ? (
            <div className="mt-3 flex items-center justify-between rounded-[6px] border border-[var(--rule)] bg-[var(--raised)] px-3 py-1.5 text-[12.5px] text-[var(--ink-muted)]">
              <span>
                <strong className="font-medium text-[var(--ink)]">
                  Mảnh #{selectedPieceInfo.order}
                </strong>{' '}
                · Mở ngày {formatViDate(selectedPieceInfo.date)} · Đã ôn{' '}
                <span className="num font-medium text-[var(--ink)]">
                  {selectedPieceInfo.reviews}
                </span>{' '}
                thẻ
              </span>
              <button
                type="button"
                onClick={() => setSelectedPieceInfo(null)}
                className="text-[var(--ink-faint)] hover:text-[var(--ink)]"
                aria-label="Đóng thông tin mảnh"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}

          {/* Minimum Viable Daily Goal Progress */}
          <div className="mt-4 border-t border-[var(--rule)] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
              <span className="font-medium text-[var(--ink)]">
                {dashboard.todayGoalMet ? (
                  <span className="inline-flex items-center gap-1.5 text-[var(--positive)]">
                    <Check className="h-4 w-4" />
                    Đã hoàn thành mục tiêu hôm nay ({dashboard.todayReviews} thẻ)
                  </span>
                ) : (
                  <span className="num">
                    Tiến độ mở mảnh hôm nay: {dashboard.todayReviews} / {dashboard.dailyGoal} thẻ
                  </span>
                )}
              </span>

              <div className="flex items-center gap-1 text-[12px] text-[var(--ink-muted)]">
                <span>Mục tiêu tối thiểu:</span>
                <div className="num inline-flex overflow-hidden rounded-[5px] border border-[var(--border)] bg-[var(--surface)]">
                  {[3, 5, 10, 15].map((goal, idx) => (
                    <button
                      key={goal}
                      type="button"
                      onClick={() => void onUpdateSettings({ dailyGoal: goal })}
                      className={`${idx > 0 ? 'border-l border-[var(--border)] ' : ''}px-2 py-0.5 transition-colors ${
                        dashboard.dailyGoal === goal
                          ? 'bg-[var(--nav-active)] font-medium text-[var(--ink)]'
                          : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {goal}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--nav-active)]">
              <div
                className={`h-full rounded-full transition-[width] duration-300 ${
                  dashboard.todayGoalMet ? 'bg-[var(--positive)]' : 'bg-[var(--accent)]'
                }`}
                style={{ width: `${dailyPct}%` }}
              />
            </div>
          </div>

          {/* Completed Gallery Drawer (if open) */}
          {showGallery && dashboard.completedPuzzles.length > 0 && (
            <div className="mt-4 border-t border-[var(--rule)] pt-4">
              <div className="mb-2.5 flex items-center justify-between text-[13px] font-medium text-[var(--ink)]">
                <span>Album tranh đã hoàn thành ({dashboard.completedPuzzles.length})</span>
                <button
                  type="button"
                  onClick={() => setShowGallery(false)}
                  className="text-[12px] text-[var(--ink-muted)] hover:text-[var(--ink)]"
                >
                  Thu gọn
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {dashboard.completedPuzzles.map((item) => (
                  <div
                    key={item.id}
                    className="overflow-hidden rounded-[6px] border border-[var(--border)] bg-[var(--surface)]"
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden bg-[var(--raised)]">
                      {item.imageType === 'custom' && item.imageUrl ? (
                        <img src={item.imageUrl} alt={item.title} className="h-full w-full object-cover" />
                      ) : (
                        <PresetArtwork presetId={item.presetId} className="h-full w-full" />
                      )}
                    </div>
                    <div className="px-2.5 py-2">
                      <div className="truncate text-[12.5px] font-medium text-[var(--ink)]">
                        {item.title}
                      </div>
                      <div className="num mt-0.5 text-[11px] text-[var(--ink-muted)]">
                        {item.cols * item.rows} mảnh ·{' '}
                        {item.completedAt ? formatViDate(item.completedAt.slice(0, 10)) : 'Hoàn thành'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* RIGHT COLUMN: Quick Session Launcher + Streak/Heatmap + Active Scope */}
        <div className="flex flex-col gap-5">
          {/* 1. Quick Session 5-Minute Launcher (SRS-powered, Active-only) */}
          <section className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-[15.5px] font-semibold text-[var(--ink)]">
                  Phiên nhanh 5 phút (SRS)
                </h2>
                <p className="mt-0.5 text-[12.5px] text-[var(--ink-muted)]">
                  Chỉ bốc từ các bài <strong>Đang học</strong> — tự chọn thẻ sắp quên, không hiện cảnh báo nợ đỏ.
                </p>
              </div>
            </div>

            {/* Scope + Size selectors */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
              <div className="inline-flex overflow-hidden rounded-[6px] border border-[var(--border)] bg-[var(--surface)]">
                {(
                  [
                    { id: 'all', label: 'Tổng hợp' },
                    { id: 'vocab', label: 'Từ vựng' },
                    { id: 'kanji', label: 'Kanji' },
                    { id: 'grammar', label: 'Ngữ pháp' },
                  ] as const
                ).map((opt, idx) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setQuickScope(opt.id)}
                    className={`${idx > 0 ? 'border-l border-[var(--border)] ' : ''}px-2.5 py-1 transition-colors ${
                      quickScope === opt.id
                        ? 'bg-[var(--nav-active)] font-medium text-[var(--ink)]'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="num inline-flex overflow-hidden rounded-[6px] border border-[var(--border)] bg-[var(--surface)]">
                {([5, 10, 15] as const).map((sz, idx) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setQuickLimit(sz)}
                    className={`${idx > 0 ? 'border-l border-[var(--border)] ' : ''}px-2.5 py-1 transition-colors ${
                      quickLimit === sz
                        ? 'bg-[var(--nav-active)] font-medium text-[var(--ink)]'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {sz} thẻ
                  </button>
                ))}
              </div>
            </div>

            {/* Calm SRS memory stages (active lessons only) */}
            <div className="mt-4 grid grid-cols-3 divide-x divide-[var(--rule)] rounded-[6px] border border-[var(--rule)] bg-[var(--raised)] py-2.5 text-center">
              <div>
                <div className="num text-[17px] font-semibold text-[var(--ink)]">
                  {dashboard.srsOverview.learning}
                </div>
                <div className="text-[11.5px] text-[var(--ink-muted)]">Mới quen</div>
              </div>
              <div>
                <div className="num text-[17px] font-semibold text-[var(--accent)]">
                  {dashboard.srsOverview.familiar}
                </div>
                <div className="text-[11.5px] text-[var(--ink-muted)]">Đang vững</div>
              </div>
              <div>
                <div className="num text-[17px] font-semibold text-[var(--positive)]">
                  {dashboard.srsOverview.mastered}
                </div>
                <div className="text-[11.5px] text-[var(--ink-muted)]">Khắc sâu</div>
              </div>
            </div>

            <button
              type="button"
              disabled={activeTotalLessons === 0}
              onClick={() => onStartQuickSession(quickScope, quickLimit)}
              className="mt-4 flex h-10 w-full items-center justify-center gap-2 rounded-[6px] bg-[var(--accent)] px-4 text-[13.5px] font-medium text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>
                {activeTotalLessons === 0
                  ? 'Hãy mở ít nhất 1 bài từ Kho lưu trữ'
                  : `Bắt đầu ngay (${quickLimit} thẻ ưu tiên)`}
              </span>
            </button>
          </section>

          {/* 2. Streak + Shield + 12-Week Calm Heatmap */}
          <section className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="grid grid-cols-3 divide-x divide-[var(--rule)]">
              <div className="pr-3">
                <div className="flex items-center gap-1 text-[12px] text-[var(--ink-muted)]">
                  <Flame className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span>Chuỗi ngày</span>
                </div>
                <div className="num mt-1 text-[24px] font-normal leading-none text-[var(--ink)]">
                  {dashboard.currentStreak}
                  <span className="ml-1 text-[12.5px] text-[var(--ink-muted)]">ngày</span>
                </div>
              </div>

              <div className="px-3">
                <div className="text-[12px] text-[var(--ink-muted)]">Kỷ lục</div>
                <div className="num mt-1 text-[24px] font-normal leading-none text-[var(--ink)]">
                  {dashboard.bestStreak}
                  <span className="ml-1 text-[12.5px] text-[var(--ink-muted)]">ngày</span>
                </div>
              </div>

              <div className="pl-3">
                <div
                  className="flex items-center gap-1 text-[12px] text-[var(--ink-muted)]"
                  title="Tự động bảo vệ chuỗi nếu bạn bận 1-2 ngày. Mỗi 5 ngày học đủ được hồi lại 1 khiên."
                >
                  <Shield className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span>Khiên giữ</span>
                </div>
                <div className="num mt-1 text-[24px] font-normal leading-none text-[var(--ink)]">
                  {dashboard.streakFreezes}
                  <span className="ml-0.5 text-[13px] text-[var(--ink-muted)]">
                    /{dashboard.maxStreakFreezes}
                  </span>
                </div>
              </div>
            </div>

            {/* 12-week (84-day) Activity Heatmap */}
            <div className="mt-4 border-t border-[var(--rule)] pt-3.5">
              <div className="mb-2 flex items-center justify-between text-[11.5px] text-[var(--ink-muted)]">
                <span>Nhịp học 12 tuần gần đây</span>
                <div className="flex items-center gap-1.5">
                  <span>Ít</span>
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-[var(--raised)]" />
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-[#bce0e8]" />
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-[#5fa3b4]" />
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-[var(--accent)]" />
                  <span>Nhiều</span>
                </div>
              </div>

              <div className="overflow-x-auto pb-0.5">
                <div className="grid w-fit grid-flow-col grid-rows-7 gap-1.5">
                  {dashboard.heatmap.map((cell) => {
                    let bg = 'bg-[var(--raised)]';
                    if (cell.freezeUsed && !cell.goalMet) {
                      bg = 'bg-[#dbeafe]';
                    } else if (cell.reviews >= dashboard.dailyGoal * 3) {
                      bg = 'bg-[var(--accent)]';
                    } else if (cell.reviews >= dashboard.dailyGoal) {
                      bg = 'bg-[#5fa3b4]';
                    } else if (cell.reviews > 0) {
                      bg = 'bg-[#bce0e8]';
                    }

                    return (
                      <div
                        key={cell.date}
                        title={
                          cell.freezeUsed && !cell.goalMet
                            ? `${formatViDate(cell.date)}: Đã dùng Khiên bảo vệ chuỗi`
                            : `${formatViDate(cell.date)}: ${cell.reviews} thẻ${cell.goalMet ? ' (Đạt mục tiêu)' : ''}`
                        }
                        className={`h-3.5 w-3.5 rounded-[3px] border border-[var(--border)]/60 ${bg}`}
                      />
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* 3. Active Lessons Scope Summary (shows ONLY Active vs Vault count) */}
          <section className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[14.5px] font-semibold text-[var(--ink)]">
                Phạm vi đang học
              </h2>
              <span className="inline-flex items-center gap-1 text-[12px] text-[var(--ink-muted)]">
                <Archive className="h-3.5 w-3.5" />
                <span>Bài chưa học được cất gọn</span>
              </span>
            </div>

            <div className="mt-3 divide-y divide-[var(--rule)] text-[13px]">
              {/* Vocab row */}
              <div className="flex items-center justify-between gap-2 py-2.5">
                <button
                  type="button"
                  onClick={() => onNavigateTab('library', false)}
                  className="flex items-center gap-2 text-left font-medium text-[var(--ink)] hover:text-[var(--accent)]"
                >
                  <BookOpen className="h-4 w-4 text-[var(--accent)]" />
                  <span>Từ vựng ({dashboard.activeSummary.vocabDecks} bài)</span>
                </button>
                <div className="flex items-center gap-2.5">
                  <span className="num text-[12.5px] text-[var(--ink-muted)]">
                    {dashboard.activeSummary.vocabMasteredCards}/{dashboard.activeSummary.vocabTotalCards} thẻ
                  </span>
                  {dashboard.activeSummary.archivedVocabDecks > 0 && (
                    <button
                      type="button"
                      onClick={() => onNavigateTab('library', true)}
                      className="rounded-[4px] bg-[var(--raised)] px-2 py-0.5 text-[11.5px] text-[var(--ink-muted)] hover:text-[var(--ink)]"
                    >
                      Kho: {dashboard.activeSummary.archivedVocabDecks}
                    </button>
                  )}
                </div>
              </div>

              {/* Kanji row */}
              <div className="flex items-center justify-between gap-2 py-2.5">
                <button
                  type="button"
                  onClick={() => onNavigateTab('kanji', false)}
                  className="flex items-center gap-2 text-left font-medium text-[var(--ink)] hover:text-[var(--accent)]"
                >
                  <Languages className="h-4 w-4 text-[var(--accent)]" />
                  <span>Kanji N4 ({dashboard.activeSummary.kanjiLessons} bài)</span>
                </button>
                <div className="flex items-center gap-2.5">
                  <span className="num text-[12.5px] text-[var(--ink-muted)]">
                    {dashboard.activeSummary.kanjiMastered}/{dashboard.activeSummary.kanjiTotal} chữ
                  </span>
                  {dashboard.activeSummary.archivedKanjiLessons > 0 && (
                    <button
                      type="button"
                      onClick={() => onNavigateTab('kanji', true)}
                      className="rounded-[4px] bg-[var(--raised)] px-2 py-0.5 text-[11.5px] text-[var(--ink-muted)] hover:text-[var(--ink)]"
                    >
                      Kho: {dashboard.activeSummary.archivedKanjiLessons}
                    </button>
                  )}
                </div>
              </div>

              {/* Grammar row */}
              <div className="flex items-center justify-between gap-2 pt-2.5">
                <button
                  type="button"
                  onClick={() => onNavigateTab('grammar', false)}
                  className="flex items-center gap-2 text-left font-medium text-[var(--ink)] hover:text-[var(--accent)]"
                >
                  <FileText className="h-4 w-4 text-[var(--accent)]" />
                  <span>Ngữ pháp N4 ({dashboard.activeSummary.grammarLessons} bài)</span>
                </button>
                <div className="flex items-center gap-2.5">
                  <span className="num text-[12.5px] text-[var(--ink-muted)]">
                    {dashboard.activeSummary.grammarMasteredPoints}/{dashboard.activeSummary.grammarTotalPoints} mẫu
                  </span>
                  {dashboard.activeSummary.archivedGrammarLessons > 0 && (
                    <button
                      type="button"
                      onClick={() => onNavigateTab('grammar', true)}
                      className="rounded-[4px] bg-[var(--raised)] px-2 py-0.5 text-[11.5px] text-[var(--ink-muted)] hover:text-[var(--ink)]"
                    >
                      Kho: {dashboard.activeSummary.archivedGrammarLessons}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Modal: Configure / Upload Favorite Picture for Streak Puzzle */}
      {showPuzzleEditor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <div className="max-h-[92vh] w-full max-w-[600px] overflow-y-auto rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[0_16px_48px_rgba(0,0,0,0.16)]">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--rule)] pb-3">
              <div>
                <h3 className="text-[16px] font-semibold text-[var(--ink)]">
                  {editorMode === 'new-puzzle'
                    ? 'Bắt đầu bức tranh ghép mới'
                    : 'Chọn bức ảnh yêu thích để ghép từng ngày'}
                </h3>
                <p className="mt-0.5 text-[12.5px] text-[var(--ink-muted)]">
                  {editorMode === 'new-puzzle'
                    ? 'Bức tranh cũ sẽ được lưu vào Album nếu đã hoàn thiện.'
                    : 'Các mảnh ghép bạn đã mở sẽ được giữ nguyên khi đổi ảnh.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPuzzleEditor(false)}
                className="rounded-md p-1 text-[var(--ink-muted)] hover:bg-[var(--raised)] hover:text-[var(--ink)]"
                aria-label="Đóng"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Mode switcher if current puzzle has unlocked pieces */}
            {unlockedCount > 0 && (
              <div className="mt-4 inline-flex overflow-hidden rounded-[6px] border border-[var(--border)] bg-[var(--ground)] p-0.5 text-[12.5px]">
                <button
                  type="button"
                  onClick={() => setEditorMode('update-image')}
                  className={`rounded-[5px] px-3 py-1 font-medium transition-colors ${
                    editorMode === 'update-image'
                      ? 'bg-[var(--surface)] text-[var(--ink)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  Đổi ảnh (giữ {unlockedCount} mảnh đã mở)
                </button>
                <button
                  type="button"
                  onClick={() => setEditorMode('new-puzzle')}
                  className={`rounded-[5px] px-3 py-1 font-medium transition-colors ${
                    editorMode === 'new-puzzle'
                      ? 'bg-[var(--surface)] text-[var(--ink)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  Bắt đầu tranh mới từ đầu
                </button>
              </div>
            )}

            {/* Upload Custom Photo */}
            <div className="mt-4">
              <div className="text-[12.5px] font-medium text-[var(--ink)]">
                1. Tải ảnh yêu thích từ máy tính (hỗ trợ JPG, PNG, WebP, HEIC/HEIF từ iPhone)
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/heic,image/heif,.heic,.heif,.jpg,.jpeg,.png,.webp"
                onChange={(e) => void handleFileChange(e)}
                className="hidden"
              />
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={convertingImage}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-[13px] font-medium text-[var(--ink)] hover:bg-[var(--raised)] disabled:cursor-wait disabled:opacity-60"
                >
                  <Upload className="h-4 w-4 text-[var(--accent)]" />
                  <span>{convertingImage ? 'Đang chuyển đổi ảnh...' : 'Chọn ảnh từ máy...'}</span>
                </button>

                {editorCustomPreview ? (
                  <span className="text-[12.5px] font-medium text-[var(--positive)]">
                    Đã chọn ảnh mới — kéo trực tiếp trên khung bên dưới để căn góc
                  </span>
                ) : editorImageType === 'custom' && puzzle.imageUrl ? (
                  <span className="text-[12px] text-[var(--ink-muted)]">
                    Đang dùng ảnh cá nhân hiện tại
                  </span>
                ) : null}
              </div>

              {/* Interactive Framing Preview inside Modal when using a custom image */}
              {editorImageType === 'custom' && (editorCustomPreview || puzzle.imageUrl) && (
                <div className="mt-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface-subtle)] p-3">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                    <span className="font-medium text-[var(--ink)]">
                      Căn khung & tỉ lệ hiển thị
                    </span>
                    <div className="inline-flex overflow-hidden rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)]">
                      {ASPECT_OPTIONS.map((opt, idx) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setEditorAspect(opt.id)}
                          className={`${idx > 0 ? 'border-l border-[var(--border)] ' : ''}px-2 py-0.5 text-[11.5px] transition-colors ${
                            editorAspect === opt.id
                              ? 'bg-[var(--primary)] font-medium text-white'
                              : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div
                    onPointerDown={(e) => handleFramePointerDown(e, 'modal')}
                    onPointerMove={handleFramePointerMove}
                    onPointerUp={handleFramePointerUp}
                    className={`relative w-full cursor-grab overflow-hidden rounded-[6px] border border-[var(--accent)] bg-[var(--raised)] select-none active:cursor-grabbing touch-none ${getModalAspectClass(editorAspect)}`}
                  >
                    <img
                      src={editorCustomPreview ?? puzzle.imageUrl ?? ''}
                      alt="Xem trước căn khung"
                      draggable={false}
                      className="pointer-events-none h-full w-full object-cover"
                      style={{
                        objectPosition: `${editorFocusX}% ${editorFocusY}%`,
                        transform: `scale(${editorZoom})`,
                        transformOrigin: `${editorFocusX}% ${editorFocusY}%`,
                      }}
                    />
                    <div
                      className="pointer-events-none absolute inset-0 grid"
                      style={{
                        gridTemplateColumns: `repeat(${editorCols}, minmax(0, 1fr))`,
                        gridTemplateRows: `repeat(${editorRows}, minmax(0, 1fr))`,
                      }}
                    >
                      {Array.from({ length: editorCols * editorRows }, (_, i) => (
                        <div key={i} className="border border-dashed border-white/60" />
                      ))}
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11.5px] text-[var(--ink-muted)]">
                    <label className="flex flex-1 items-center gap-2">
                      <span className="shrink-0">Thu phóng ({Math.round(editorZoom * 100)}%)</span>
                      <input
                        type="range"
                        min={1}
                        max={2.4}
                        step={0.05}
                        value={editorZoom}
                        onChange={(e) => setEditorZoom(Number(e.target.value))}
                        className="flex-1 accent-[var(--accent)]"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setEditorFocusX(50);
                        setEditorFocusY(25);
                        setEditorZoom(1);
                      }}
                      className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[11.5px] text-[var(--ink-muted)] hover:text-[var(--ink)]"
                    >
                      Đặt lại
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Or choose built-in Japanese preset */}
            <div className="mt-4">
              <div className="text-[12.5px] font-medium text-[var(--ink)]">
                Hoặc chọn tranh Nhật Bản có sẵn
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {PUZZLE_ART_PRESETS.map((art) => {
                  const selected =
                    editorImageType === 'preset' && !editorCustomPreview && editorPresetId === art.id;
                  return (
                    <button
                      key={art.id}
                      type="button"
                      onClick={() => {
                        setEditorImageType('preset');
                        setEditorPresetId(art.id);
                        setEditorCustomPreview(null);
                        setEditorTitle(art.title);
                      }}
                      className={`overflow-hidden rounded-[6px] border text-left transition-colors ${
                        selected
                          ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]'
                          : 'border-[var(--border)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="aspect-[4/3] w-full overflow-hidden">
                        <PresetArtwork presetId={art.id} className="h-full w-full" />
                      </div>
                      <div className="px-2 py-1.5 text-[11.5px] font-medium text-[var(--ink)] truncate">
                        {art.title}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Title input */}
            <div className="mt-4">
              <label className="block text-[12.5px] font-medium text-[var(--ink)]">
                2. Tên bức tranh / mục tiêu
              </label>
              <input
                type="text"
                value={editorTitle}
                onChange={(e) => setEditorTitle(e.target.value)}
                placeholder="VD: Đỗ JLPT N4 · Chuyến đi Kyoto..."
                className="mt-1.5 h-9 w-full rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13.5px] text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
              />
            </div>

            {/* Grid Size */}
            <div className="mt-4">
              <div className="text-[12.5px] font-medium text-[var(--ink)]">
                3. Số mảnh ghép (tương ứng số ngày để hoàn thiện)
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {GRID_OPTIONS.map((opt) => {
                  const active = editorCols === opt.cols && editorRows === opt.rows;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => {
                        setEditorCols(opt.cols);
                        setEditorRows(opt.rows);
                      }}
                      className={`rounded-[6px] border px-3 py-2 text-left transition-colors ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--ink)]'
                          : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="num text-[13px] font-medium text-[var(--ink)]">
                        {opt.label}
                      </div>
                      <div className="text-[11.5px] text-[var(--ink-muted)]">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {uploadError && (
              <div className="mt-3 rounded-[6px] border border-[#f3c3bd] bg-[var(--negative-tint)] px-3 py-2 text-[12.5px] text-[var(--negative-ink)]">
                {uploadError}
              </div>
            )}

            <div className="mt-5 flex items-center justify-end gap-2 border-t border-[var(--rule)] pt-3.5">
              <button
                type="button"
                onClick={() => setShowPuzzleEditor(false)}
                className="inline-flex h-9 items-center rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-[13px] font-medium text-[var(--ink)] hover:bg-[var(--raised)]"
              >
                Huỷ
              </button>
              <button
                type="button"
                disabled={savingPuzzle || convertingImage}
                onClick={() => void handleSavePuzzle()}
                className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[var(--primary)] px-4 text-[13px] font-medium text-white hover:bg-[var(--primary-hover)] disabled:opacity-60"
              >
                <Check className="h-4 w-4" />
                <span>{savingPuzzle ? 'Đang lưu...' : 'Lưu bức tranh'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
