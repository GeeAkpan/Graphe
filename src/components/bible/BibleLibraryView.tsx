import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Brain,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eraser,
  ExternalLink,
  FileText,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import {
  downloadBibleVersionOffline,
  exportBibleBundleToTxt,
  fetchBibleChapter,
  getPreferredBibleVersion,
  listOfflineBibleVersions,
  removeOfflineBibleVersion,
  setPreferredBibleVersion,
  type StoredBibleRecord,
} from '../../services/bibleDownloadService';
import {
  BIBLE_BOOKS,
  TOTAL_CANONICAL_CHAPTERS,
  getAdjacentChapter,
  getBibleBookById,
  parseScriptureReference,
  type Testament,
} from '../../shared/bibleCanon';
import {
  BIBLE_VERSIONS,
  LICENSED_BIBLE_VERSIONS,
  getBibleBundleForVersion,
  type BibleChapterBundle,
  type BibleVersionId,
} from '../../shared/bibleVersions';
import {
  HIGHLIGHT_COLOR_OPTIONS,
  buildVerseAnnotationId,
  getHighlightStyle,
  type HighlightColor,
  type VerseAnnotation,
} from '../../shared/verseAnnotations';
import { playTapSound } from '../../utils/sound';
import { Badge } from '@/components/wensity/badge';
import { Button, buttonSurface, buttonVariants } from '@/components/wensity/button';
import { Card } from '@/components/wensity/card';
import {
  ModernBookIcon,
  ModernBookmarkIcon,
  ModernHighlightIcon,
  ModernScrollIcon,
  ModernShareIcon,
} from '../icons/GrapheIcons';
import type { VerseBannerPayload } from '../modals/VerseBannerModal';

interface BibleLibraryViewProps {
  verseAnnotations: Record<string, VerseAnnotation>;
  chaptersRead: string[];
  jumpTarget?: { bookId: string; chapter: number; verse?: number; nonce: number } | null;
  isSignedIn: boolean;
  onCompleteChapter: (params: {
    bookId: string;
    bookName: string;
    chapter: number;
    totalChapters: number;
  }) => Promise<void>;
  onAskGraphe?: (passage: { reference: string; verseText: string; versionCode: string }) => void;
  onAddToMemory?: (input: {
    reference: string;
    text: string;
    versionCode: string;
    bookId: string;
    chapter: number;
    verse: number;
  }) => boolean;
  onSaveVerseAnnotation: (params: {
    versionId: BibleVersionId;
    bookId: string;
    bookName: string;
    chapter: number;
    verse: number;
    text: string;
    highlightColor: HighlightColor;
    bookmarked: boolean;
  }) => Promise<void>;
  onOpenVerseBanner: (verse: VerseBannerPayload) => void;
  onSignIn: () => void;
}

type BibleWorkspaceTab = 'reader' | 'saved' | 'editions';

const LAST_READING_KEY = 'graphe_last_bible_location';

function loadInitialReadingLocation(): { bookId: string; chapter: number } {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(LAST_READING_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { bookId?: string; chapter?: number };
        const book = parsed.bookId ? getBibleBookById(parsed.bookId) : undefined;
        if (book && typeof parsed.chapter === 'number') {
          return {
            bookId: book.id,
            chapter: Math.min(book.chapters, Math.max(1, Math.round(parsed.chapter))),
          };
        }
      }
    } catch {
      // ignore invalid location cache
    }
  }
  return { bookId: 'jhn', chapter: 3 };
}

export function BibleLibraryView({
  verseAnnotations,
  chaptersRead,
  jumpTarget,
  isSignedIn,
  onCompleteChapter,
  onAskGraphe,
  onAddToMemory,
  onSaveVerseAnnotation,
  onOpenVerseBanner,
  onSignIn,
}: BibleLibraryViewProps) {
  const prefersReducedMotion = useReducedMotion();
  const initialLoc = useMemo(() => loadInitialReadingLocation(), []);
  const [completingChapter, setCompletingChapter] = useState(false);
  const [memorizedFeedbackVerse, setMemorizedFeedbackVerse] = useState<number | null>(null);

  const [workspaceTab, setWorkspaceTab] = useState<BibleWorkspaceTab>('reader');
  const [offlineMap, setOfflineMap] = useState<Record<BibleVersionId, StoredBibleRecord | null>>({
    bsb: null,
    web: null,
    net: null,
    leb: null,
    fbv: null,
    kjv: null,
    asv: null,
    bbe: null,
  });
  const [activeVersion, setActiveVersion] = useState<BibleVersionId>(() => getPreferredBibleVersion());
  const [compareVersion, setCompareVersion] = useState<BibleVersionId | null>(null);

  const [selectedBookId, setSelectedBookId] = useState<string>(initialLoc.bookId);
  const [selectedChapterNum, setSelectedChapterNum] = useState<number>(initialLoc.chapter);
  const [focusVerseNum, setFocusVerseNum] = useState<number | null>(null);
  const [selectedVerseNum, setSelectedVerseNum] = useState<number | null>(null);

  const [chapterData, setChapterData] = useState<BibleChapterBundle | null>(null);
  const [compareChapterData, setCompareChapterData] = useState<BibleChapterBundle | null>(null);
  const [loadingChapter, setLoadingChapter] = useState<boolean>(true);
  const [chapterError, setChapterError] = useState<string | null>(null);

  const [bookPickerOpen, setBookPickerOpen] = useState<boolean>(false);
  const [bookFilterTestament, setBookFilterTestament] = useState<'ALL' | Testament>('ALL');
  const [bookSearchQuery, setBookSearchQuery] = useState<string>('');
  const [referenceInput, setReferenceInput] = useState<string>('');
  const [referenceError, setReferenceError] = useState<string | null>(null);

  const [downloadingId, setDownloadingId] = useState<BibleVersionId | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [copiedVerseNum, setCopiedVerseNum] = useState<number | null>(null);
  const [savedFilter, setSavedFilter] = useState<'all' | 'bookmarks' | 'highlights'>('all');

  const passageContainerRef = useRef<HTMLDivElement | null>(null);

  const activeBook = useMemo(
    () => getBibleBookById(selectedBookId) ?? BIBLE_BOOKS[42],
    [selectedBookId],
  );
  const activeVersionMeta = useMemo(
    () => BIBLE_VERSIONS.find((v) => v.id === activeVersion) ?? BIBLE_VERSIONS[0],
    [activeVersion],
  );
  const compareVersionMeta = useMemo(
    () => (compareVersion ? BIBLE_VERSIONS.find((v) => v.id === compareVersion) ?? null : null),
    [compareVersion],
  );

  // Persist reading location
  useEffect(() => {
    try {
      window.localStorage.setItem(
        LAST_READING_KEY,
        JSON.stringify({ bookId: selectedBookId, chapter: selectedChapterNum }),
      );
    } catch {
      // ignore storage failure
    }
  }, [selectedBookId, selectedChapterNum]);

  useEffect(() => {
    listOfflineBibleVersions().then(setOfflineMap);
  }, []);

  // Honor external jump targets from Home or Lessons
  useEffect(() => {
    if (!jumpTarget) return;
    const book = getBibleBookById(jumpTarget.bookId);
    if (!book) return;
    setSelectedBookId(book.id);
    setSelectedChapterNum(Math.min(book.chapters, Math.max(1, jumpTarget.chapter)));
    setFocusVerseNum(jumpTarget.verse ?? null);
    setWorkspaceTab('reader');
  }, [jumpTarget]);

  // Load main chapter
  useEffect(() => {
    let cancelled = false;
    setLoadingChapter(true);
    setChapterError(null);
    setSelectedVerseNum(null);

    fetchBibleChapter(activeVersion, selectedBookId, selectedChapterNum, offlineMap[activeVersion])
      .then((bundle) => {
        if (cancelled) return;
        setChapterData(bundle);
        setLoadingChapter(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setChapterError(err instanceof Error ? err.message : 'Unable to load Bible chapter.');
        setLoadingChapter(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeVersion, selectedBookId, selectedChapterNum, offlineMap]);

  // Load comparison chapter when enabled
  useEffect(() => {
    if (!compareVersion) {
      setCompareChapterData(null);
      return;
    }
    let cancelled = false;
    fetchBibleChapter(
      compareVersion,
      selectedBookId,
      selectedChapterNum,
      offlineMap[compareVersion],
    )
      .then((bundle) => {
        if (!cancelled) setCompareChapterData(bundle);
      })
      .catch(() => {
        if (!cancelled) setCompareChapterData(null);
      });
    return () => {
      cancelled = true;
    };
  }, [compareVersion, selectedBookId, selectedChapterNum, offlineMap]);

  // Scroll to target verse when jumping from a bookmark or reference search
  useEffect(() => {
    if (!focusVerseNum || loadingChapter) return;
    const timer = window.setTimeout(() => {
      const target = document.getElementById(`bible-verse-${focusVerseNum}`);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setSelectedVerseNum(focusVerseNum);
      }
      setFocusVerseNum(null);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [focusVerseNum, loadingChapter, chapterData]);

  // Detect text-highlight selection across verses so highlighting text with finger/mouse opens Verse Action Bar
  const handlePassagePointerRelease = () => {
    if (typeof window === 'undefined') return;
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || selection.toString().trim().length === 0) {
      return;
    }

    let node: Node | null = selection.anchorNode;
    while (node && node !== passageContainerRef.current) {
      if (node instanceof HTMLElement && node.dataset.verseNumber) {
        const num = Number.parseInt(node.dataset.verseNumber, 10);
        if (Number.isFinite(num) && num > 0) {
          setSelectedVerseNum(num);
        }
        return;
      }
      node = node.parentNode;
    }
  };

  const handleDownloadOffline = async (versionId: BibleVersionId) => {
    playTapSound();
    setDownloadingId(versionId);
    setStatusMessage(null);
    try {
      const record = await downloadBibleVersionOffline(versionId);
      setOfflineMap((prev) => ({ ...prev, [versionId]: record }));
      setStatusMessage(
        `${record.bundle.metadata.code} complete 66-book Bible (${record.bundle.chapters.length} chapters) saved for offline reading.`,
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Download failed. Please retry.');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleRemoveOffline = async (versionId: BibleVersionId) => {
    playTapSound();
    await removeOfflineBibleVersion(versionId);
    setOfflineMap((prev) => ({ ...prev, [versionId]: null }));
    setStatusMessage(`${versionId.toUpperCase()} removed from offline storage.`);
  };

  const handleSelectVersion = (versionId: BibleVersionId) => {
    playTapSound();
    setActiveVersion(versionId);
    setPreferredBibleVersion(versionId);
    if (compareVersion === versionId) {
      setCompareVersion(null);
    }
  };

  const handleExportTxt = async (versionId: BibleVersionId) => {
    playTapSound();
    const offline = offlineMap[versionId]?.bundle;
    if (offline) {
      exportBibleBundleToTxt(offline);
      return;
    }
    const bundle = getBibleBundleForVersion(versionId);
    exportBibleBundleToTxt(bundle);
  };

  const handleJumpReference = (e: React.FormEvent) => {
    e.preventDefault();
    setReferenceError(null);
    const parsed = parseScriptureReference(referenceInput);
    if (!parsed) {
      setReferenceError('Try e.g. "Psalm 23", "John 3:16", "Romans 8", or "Rev 21".');
      return;
    }
    playTapSound();
    setSelectedBookId(parsed.bookId);
    setSelectedChapterNum(parsed.chapter);
    setFocusVerseNum(parsed.verse ?? null);
    setBookPickerOpen(false);
    setReferenceInput('');
  };

  const handleApplyHighlightColor = async (
    verseNum: number,
    verseText: string,
    color: HighlightColor,
  ) => {
    playTapSound();
    const id = buildVerseAnnotationId(activeVersion, activeBook.id, selectedChapterNum, verseNum);
    const current = verseAnnotations[id];
    const nextColor = current?.highlightColor === color ? 'none' : color;
    await onSaveVerseAnnotation({
      versionId: activeVersion,
      bookId: activeBook.id,
      bookName: activeBook.name,
      chapter: selectedChapterNum,
      verse: verseNum,
      text: verseText,
      highlightColor: nextColor,
      bookmarked: current?.bookmarked ?? false,
    });
  };

  const handleToggleBookmark = async (verseNum: number, verseText: string) => {
    playTapSound();
    const id = buildVerseAnnotationId(activeVersion, activeBook.id, selectedChapterNum, verseNum);
    const current = verseAnnotations[id];
    const nextBookmarked = !(current?.bookmarked ?? false);
    await onSaveVerseAnnotation({
      versionId: activeVersion,
      bookId: activeBook.id,
      bookName: activeBook.name,
      chapter: selectedChapterNum,
      verse: verseNum,
      text: verseText,
      highlightColor: current?.highlightColor ?? 'none',
      bookmarked: nextBookmarked,
    });
  };

  const handleCopyVerse = async (verseNum: number, verseText: string) => {
    playTapSound();
    const formatted = `“${verseText}” — ${activeBook.name} ${selectedChapterNum}:${verseNum} (${activeVersionMeta.code})`;
    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedVerseNum(verseNum);
      window.setTimeout(() => setCopiedVerseNum(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const prevTarget = getAdjacentChapter(activeBook.id, selectedChapterNum, -1);
  const nextTarget = getAdjacentChapter(activeBook.id, selectedChapterNum, 1);

  const filteredBooks = useMemo(() => {
    const q = bookSearchQuery.trim().toLowerCase();
    return BIBLE_BOOKS.filter((b) => {
      if (bookFilterTestament !== 'ALL' && b.testament !== bookFilterTestament) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.shortName.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q)
      );
    });
  }, [bookFilterTestament, bookSearchQuery]);

  const savedAnnotations = useMemo(() => {
    return Object.values(verseAnnotations)
      .filter((item) => {
        if (savedFilter === 'bookmarks') return item.bookmarked;
        if (savedFilter === 'highlights') return item.highlightColor !== 'none';
        return item.bookmarked || item.highlightColor !== 'none';
      })
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  }, [verseAnnotations, savedFilter]);

  const totalSavedCount = Object.keys(verseAnnotations).length;
  const bookmarkCount = Object.values(verseAnnotations).filter((v) => v.bookmarked).length;
  const highlightCount = Object.values(verseAnnotations).filter((v) => v.highlightColor !== 'none').length;
  const downloadedCount = Object.values(offlineMap).filter(Boolean).length;

  const currentChapterKey = `${activeBook.id}-${selectedChapterNum}`;
  const isCurrentChapterRead = chaptersRead.includes(currentChapterKey);
  const readInActiveBook = useMemo(() => {
    const prefix = `${activeBook.id}-`;
    return chaptersRead.filter((key) => key.startsWith(prefix)).length;
  }, [chaptersRead, activeBook.id]);

  const handleMarkChapterRead = async () => {
    if (completingChapter) return;
    playTapSound();
    setCompletingChapter(true);
    try {
      await onCompleteChapter({
        bookId: activeBook.id,
        bookName: activeBook.name,
        chapter: selectedChapterNum,
        totalChapters: activeBook.chapters,
      });
    } finally {
      setCompletingChapter(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6 pb-10">
      {/* Header + workspace switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl sm:text-5xl font-medium tracking-tight">Bible</h1>
          <p className="text-sm sm:text-base text-muted-foreground max-w-xl">
            All 66 books and {TOTAL_CANONICAL_CHAPTERS.toLocaleString()} chapters. Tap any verse to highlight, bookmark, or share it.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Bible workspace"
          className="grid grid-cols-3 sm:inline-flex gap-1 p-1 rounded-full bg-muted w-full lg:w-auto"
        >
          {(
            [
              { id: 'reader', label: 'Read', icon: <ModernBookIcon size={16} /> },
              { id: 'saved', label: totalSavedCount > 0 ? `Saved ${totalSavedCount}` : 'Saved', icon: <ModernBookmarkIcon size={16} /> },
              { id: 'editions', label: 'Versions', icon: <ModernScrollIcon size={16} /> },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={workspaceTab === tab.id}
              onClick={() => {
                playTapSound();
                setWorkspaceTab(tab.id);
              }}
              className={`min-h-[40px] px-2.5 sm:px-4 rounded-full text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer transition-all tabular-nums ${
                workspaceTab === tab.id
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <span className="hidden sm:inline-flex">{tab.icon}</span>
              <span className="truncate">{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {statusMessage && (
        <Card className="px-4 py-3 text-sm font-medium flex items-center justify-between gap-3">
          <span>{statusMessage}</span>
          <Button size="sm" variant="ghost" onClick={() => setStatusMessage(null)}>
            Dismiss
          </Button>
        </Card>
      )}

      {/* TAB 1: reader */}
      {workspaceTab === 'reader' && (
        <section className="space-y-5">
          {/* Sticky reader toolbar */}
          <div className="lg:sticky lg:top-16 z-20 lg:-mx-6 lg:px-6 lg:py-3 lg:bg-background/90 lg:backdrop-blur-md lg:border-b lg:border-border space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="md"
                  className="font-display text-base"
                  rightIcon={
                    <ChevronDown
                      className={`transition-transform ${bookPickerOpen ? 'rotate-180' : ''}`}
                    />
                  }
                  onClick={() => {
                    playTapSound();
                    setBookPickerOpen((prev) => !prev);
                  }}
                >
                  {activeBook.name} {selectedChapterNum}
                </Button>

                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Previous chapter"
                  disabled={!prevTarget}
                  onClick={() => {
                    if (!prevTarget) return;
                    playTapSound();
                    setSelectedBookId(prevTarget.bookId);
                    setSelectedChapterNum(prevTarget.chapter);
                  }}
                >
                  <ChevronLeft />
                </Button>

                <select
                  aria-label="Select chapter"
                  value={selectedChapterNum}
                  onChange={(e) => {
                    playTapSound();
                    setSelectedChapterNum(Number(e.target.value));
                  }}
                  className="h-9 rounded-[var(--primitive-radius-control)] bg-muted px-3 text-xs font-medium tabular-nums focus-visible:outline-2 focus-visible:outline-emerald-600"
                >
                  {Array.from({ length: activeBook.chapters }, (_, i) => i + 1).map((ch) => (
                    <option key={ch} value={ch}>
                      Chapter {ch} of {activeBook.chapters}
                    </option>
                  ))}
                </select>

                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Next chapter"
                  disabled={!nextTarget}
                  onClick={() => {
                    if (!nextTarget) return;
                    playTapSound();
                    setSelectedBookId(nextTarget.bookId);
                    setSelectedChapterNum(nextTarget.chapter);
                  }}
                >
                  <ChevronRight />
                </Button>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0">
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-full bg-muted p-1 min-w-0 max-w-full">
                  {BIBLE_VERSIONS.map((ver) => {
                    const active = activeVersion === ver.id;
                    return (
                      <button
                        key={ver.id}
                        type="button"
                        title={`${ver.name} (${ver.style})`}
                        onClick={() => handleSelectVersion(ver.id)}
                        className={`h-8 px-3 rounded-full text-xs font-semibold shrink-0 cursor-pointer transition-colors ${
                          active
                            ? 'bg-emerald-700 text-white'
                            : 'text-muted-foreground hover:text-foreground hover:bg-background'
                        }`}
                      >
                        {ver.code}
                      </button>
                    );
                  })}
                </div>

                {!offlineMap[activeVersion] ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="shrink-0"
                    loading={downloadingId === activeVersion}
                    leftIcon={<Download />}
                    onClick={() => handleDownloadOffline(activeVersion)}
                  >
                    {downloadingId === activeVersion ? 'Saving…' : 'Save offline'}
                  </Button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                    Offline
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Jump to reference + compare */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <form onSubmit={handleJumpReference} className="flex items-center gap-2 flex-1 max-w-md">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={referenceInput}
                  onChange={(e) => {
                    setReferenceInput(e.target.value);
                    if (referenceError) setReferenceError(null);
                  }}
                  placeholder="Jump to a verse: John 3:16, Psalm 91"
                  className="w-full h-10 pl-10 pr-3 rounded-full bg-muted text-sm placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-emerald-600"
                />
              </div>
              <Button type="submit" size="md">
                Go
              </Button>
            </form>

            <label className="text-xs font-medium text-muted-foreground flex items-center gap-2">
              <span className="shrink-0">Compare with</span>
              <select
                value={compareVersion ?? ''}
                onChange={(e) => {
                  const val = e.target.value as BibleVersionId | '';
                  setCompareVersion(val ? val : null);
                }}
                className="h-9 rounded-[var(--primitive-radius-control)] bg-muted px-3 text-xs font-medium text-foreground focus-visible:outline-2 focus-visible:outline-emerald-600"
              >
                <option value="">Single column</option>
                {BIBLE_VERSIONS.filter((v) => v.id !== activeVersion).map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.code} — {v.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {referenceError && <p className="text-sm font-medium text-red-700">{referenceError}</p>}

          {/* Book navigator */}
          {bookPickerOpen && (
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Card className="p-4 sm:p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-1 p-1 rounded-full bg-muted self-start">
                    {(['ALL', 'OT', 'NT'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          playTapSound();
                          setBookFilterTestament(t);
                        }}
                        className={`h-8 px-3.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                          bookFilterTestament === t
                            ? 'bg-background text-foreground shadow-sm'
                            : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {t === 'ALL' ? 'All 66' : t === 'OT' ? 'Old Testament' : 'New Testament'}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={bookSearchQuery}
                      onChange={(e) => setBookSearchQuery(e.target.value)}
                      placeholder="Filter books"
                      className="h-9 px-3.5 rounded-full bg-muted text-sm w-full sm:w-52 placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-emerald-600"
                    />
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Close book picker"
                      onClick={() => setBookPickerOpen(false)}
                    >
                      <X />
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2 max-h-72 overflow-y-auto pr-1">
                  {filteredBooks.map((book) => {
                    const isCurrent = book.id === activeBook.id;
                    const readCount = chaptersRead.filter((k) => k.startsWith(`${book.id}-`)).length;
                    const bookDone = readCount >= book.chapters;
                    return (
                      <button
                        key={book.id}
                        type="button"
                        onClick={() => {
                          playTapSound();
                          setSelectedBookId(book.id);
                          setSelectedChapterNum(1);
                          setBookPickerOpen(false);
                          setBookSearchQuery('');
                        }}
                        className={`min-h-[48px] px-3 py-2 rounded-2xl text-left transition-colors cursor-pointer ${
                          isCurrent
                            ? 'bg-emerald-700 text-white'
                            : 'bg-muted hover:bg-muted/60 text-foreground'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-sm font-medium truncate">{book.name}</span>
                          {bookDone && (
                            <CheckCircle2
                              className={`w-3.5 h-3.5 shrink-0 ${
                                isCurrent ? 'text-gold' : 'text-emerald-700'
                              }`}
                            />
                          )}
                        </div>
                        <div
                          className={`text-[11px] tabular-nums ${
                            isCurrent ? 'text-white/75' : 'text-muted-foreground'
                          }`}
                        >
                          {readCount > 0
                            ? `${readCount}/${book.chapters} read`
                            : `${book.chapters} chapters`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </Card>
            </motion.div>
          )}

          {/* Reading page */}
          <div className="rounded-[2rem] bg-surface border border-border px-4 sm:px-10 py-8 sm:py-12 shadow-[0_1px_0_rgba(0,0,0,0.02),0_20px_50px_-35px_rgba(23,61,45,0.35)]">
            <header
              className={`text-center space-y-2 mb-8 sm:mb-10 ${
                compareChapterData ? '' : 'max-w-2xl mx-auto'
              }`}
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-gold-deep">
                {activeVersionMeta.name} ({activeVersionMeta.code}) · {activeBook.category}
              </p>
              <h2 className="font-display text-4xl sm:text-6xl font-medium tracking-tight text-balance leading-[1.05]">
                {activeBook.name} <span className="text-emerald-700">{selectedChapterNum}</span>
              </h2>
              {chapterData && (
                <p className="text-sm text-muted-foreground tabular-nums">
                  {chapterData.verses.length} verses
                </p>
              )}
            </header>

            {loadingChapter ? (
              <div className="space-y-4 py-4 max-w-2xl mx-auto">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div key={n} className="h-12 rounded-2xl bg-muted animate-pulse" />
                ))}
              </div>
            ) : chapterError ? (
              <Card className="p-5 space-y-3 max-w-2xl mx-auto">
                <p className="text-sm font-medium text-red-800">{chapterError}</p>
                <Button
                  onClick={() => {
                    setSelectedChapterNum((c) => c);
                    handleDownloadOffline(activeVersion);
                  }}
                >
                  Download {activeVersionMeta.code} for offline
                </Button>
              </Card>
            ) : chapterData ? (
              <div
                ref={passageContainerRef}
                onMouseUp={handlePassagePointerRelease}
                onTouchEnd={handlePassagePointerRelease}
                className={`grid gap-8 ${
                  compareChapterData ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1 max-w-2xl mx-auto'
                }`}
              >
                {/* Primary translation */}
                <div className="space-y-1">
                  {compareChapterData && compareVersionMeta && (
                    <div className="text-xs font-semibold text-emerald-800 uppercase tracking-wider pb-2">
                      {activeVersionMeta.code} — {activeVersionMeta.name}
                    </div>
                  )}

                  {chapterData.verses.map((v) => {
                    const annotationId = buildVerseAnnotationId(
                      activeVersion,
                      activeBook.id,
                      selectedChapterNum,
                      v.verse,
                    );
                    const annotation = verseAnnotations[annotationId];
                    const highlightStyle = annotation
                      ? getHighlightStyle(annotation.highlightColor)
                      : null;
                    const isBookmarked = Boolean(annotation?.bookmarked);
                    const isSelected = selectedVerseNum === v.verse;

                    return (
                      <div
                        key={v.verse}
                        id={`bible-verse-${v.verse}`}
                        data-verse-number={v.verse}
                        className={`rounded-2xl border transition-colors ${
                          highlightStyle
                            ? `${highlightStyle.surfaceClass} ${highlightStyle.borderClass}`
                            : isSelected
                              ? 'bg-muted/80 border-transparent'
                              : 'bg-transparent border-transparent hover:bg-muted/50'
                        } ${isSelected ? 'ring-1 ring-emerald-700/30' : ''}`}
                      >
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => {
                            const sel = typeof window !== 'undefined' ? window.getSelection() : null;
                            if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) {
                              setSelectedVerseNum(v.verse);
                              return;
                            }
                            playTapSound();
                            setSelectedVerseNum((prev) => (prev === v.verse ? null : v.verse));
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedVerseNum((prev) => (prev === v.verse ? null : v.verse));
                            }
                          }}
                          className="px-3 py-2 flex items-start justify-between gap-2.5 cursor-pointer rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                        >
                          <p className="font-display text-[19px] sm:text-[21px] leading-[1.8] text-foreground select-text">
                            <sup className="font-sans text-[11px] font-semibold text-gold-deep mr-2 tabular-nums">
                              {v.verse}
                            </sup>
                            {v.text}
                          </p>

                          {isBookmarked && (
                            <span title="Bookmarked verse" className="shrink-0 mt-2" aria-label="Bookmarked">
                              <Bookmark className="w-4 h-4 fill-gold text-gold-deep" />
                            </span>
                          )}
                        </div>

                        {isSelected && (
                          <div className="px-3 pb-3 pt-2 border-t border-border flex flex-col gap-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-medium text-muted-foreground mr-1">
                                Highlight
                              </span>
                              {HIGHLIGHT_COLOR_OPTIONS.map((opt) => {
                                const activeColor = annotation?.highlightColor === opt.id;
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => handleApplyHighlightColor(v.verse, v.text, opt.id)}
                                    aria-label={`Highlight ${opt.label}`}
                                    title={opt.label}
                                    className={`w-9 h-9 rounded-full border-2 flex items-center justify-center cursor-pointer transition-transform ${
                                      activeColor
                                        ? 'border-emerald-700 scale-110 shadow-sm'
                                        : 'border-black/10 hover:scale-105'
                                    }`}
                                    style={{ backgroundColor: opt.swatchHex }}
                                  >
                                    {activeColor && <Check className="w-4 h-4 text-emerald-900" />}
                                  </button>
                                );
                              })}

                              {annotation && annotation.highlightColor !== 'none' && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  leftIcon={<Eraser />}
                                  onClick={() => handleApplyHighlightColor(v.verse, v.text, 'none')}
                                >
                                  Clear
                                </Button>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {onAskGraphe && (
                                <Button
                                  size="sm"
                                  leftIcon={<Sparkles />}
                                  onClick={() => {
                                    playTapSound();
                                    onAskGraphe({
                                      reference: `${activeBook.name} ${selectedChapterNum}:${v.verse}`,
                                      verseText: v.text,
                                      versionCode: activeVersionMeta.code,
                                    });
                                  }}
                                >
                                  Ask GRAPHĒ
                                </Button>
                              )}

                              {onAddToMemory && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  leftIcon={memorizedFeedbackVerse === v.verse ? <Check /> : <Brain />}
                                  onClick={() => {
                                    playTapSound();
                                    onAddToMemory({
                                      reference: `${activeBook.name} ${selectedChapterNum}:${v.verse}`,
                                      text: v.text,
                                      versionCode: activeVersionMeta.code,
                                      bookId: activeBook.id,
                                      chapter: selectedChapterNum,
                                      verse: v.verse,
                                    });
                                    setMemorizedFeedbackVerse(v.verse);
                                    window.setTimeout(() => setMemorizedFeedbackVerse(null), 2000);
                                  }}
                                >
                                  {memorizedFeedbackVerse === v.verse ? 'In Memory Vault' : 'Memorize'}
                                </Button>
                              )}

                              <Button
                                size="sm"
                                variant={isBookmarked ? 'default' : 'outline'}
                                leftIcon={<Bookmark className={isBookmarked ? 'fill-current' : ''} />}
                                onClick={() => handleToggleBookmark(v.verse, v.text)}
                              >
                                {isBookmarked ? 'Bookmarked' : 'Bookmark'}
                              </Button>

                              <Button
                                size="sm"
                                variant="outline"
                                leftIcon={<ModernShareIcon size={15} />}
                                onClick={() => {
                                  playTapSound();
                                  onOpenVerseBanner({
                                    text: v.text,
                                    reference: `${activeBook.name} ${selectedChapterNum}:${v.verse}`,
                                    versionCode: activeVersionMeta.code,
                                  });
                                }}
                              >
                                Share
                              </Button>

                              <Button
                                size="sm"
                                variant="outline"
                                leftIcon={copiedVerseNum === v.verse ? <Check /> : <Copy />}
                                onClick={() => handleCopyVerse(v.verse, v.text)}
                              >
                                {copiedVerseNum === v.verse ? 'Copied' : 'Copy'}
                              </Button>

                              <Button
                                size="icon"
                                variant="ghost"
                                className="ml-auto"
                                aria-label="Close verse actions"
                                onClick={() => setSelectedVerseNum(null)}
                              >
                                <X />
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Parallel compare column */}
                {compareChapterData && compareVersionMeta && (
                  <div className="space-y-1 border-t border-border pt-6 lg:border-t-0 lg:pt-0 lg:border-l lg:pl-8">
                    <div className="text-xs font-semibold text-sapphire uppercase tracking-wider pb-2">
                      {compareVersionMeta.code} — {compareVersionMeta.name}
                    </div>
                    <div className="space-y-1">
                      {compareChapterData.verses.map((v) => (
                        <p
                          key={v.verse}
                          className="font-display text-[19px] sm:text-[21px] leading-[1.8] text-foreground px-3 py-2"
                        >
                          <sup className="font-sans text-[11px] font-semibold text-sapphire mr-2 tabular-nums">
                            {v.verse}
                          </sup>
                          {v.text}
                        </p>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : null}

            {/* Chapter completion bar (connects Scripture reading directly to streak & XP) */}
            {!loadingChapter && chapterData && (
              <div
                className={`mt-10 rounded-3xl border p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 max-w-2xl mx-auto ${
                  isCurrentChapterRead
                    ? 'bg-emerald-50/80 border-emerald-200'
                    : 'bg-ivory border-border'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <CheckCircle2
                      className={`w-5 h-5 ${
                        isCurrentChapterRead ? 'text-emerald-700' : 'text-gold-deep'
                      }`}
                    />
                    <p className="font-display text-lg font-medium text-foreground">
                      {isCurrentChapterRead
                        ? `${activeBook.name} ${selectedChapterNum} completed`
                        : `Finished reading ${activeBook.name} ${selectedChapterNum}?`}
                    </p>
                  </div>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {isCurrentChapterRead
                      ? `${readInActiveBook} of ${activeBook.chapters} chapters read in ${activeBook.name} · ${chaptersRead.length} total across Scripture`
                      : `Counts toward your daily streak & 66-book progress (${readInActiveBook} of ${activeBook.chapters} in ${activeBook.name})`}
                  </p>
                </div>

                {isCurrentChapterRead ? (
                  <Badge variant="success" size="md" radius="pill" className="self-start sm:self-auto shrink-0">
                    Chapter read
                  </Badge>
                ) : (
                  <Button
                    size="md"
                    loading={completingChapter}
                    disabled={completingChapter}
                    leftIcon={<Check />}
                    className="w-full sm:w-auto shrink-0"
                    onClick={handleMarkChapterRead}
                  >
                    {completingChapter ? 'Recording…' : 'Mark chapter read · +20 XP'}
                  </Button>
                )}
              </div>
            )}

            {/* Chapter navigation */}
            <div className="mt-8 pt-6 border-t border-border flex items-center justify-between gap-3">
              <Button
                variant="outline"
                size="lg"
                disabled={!prevTarget}
                leftIcon={<ChevronLeft />}
                onClick={() => {
                  if (!prevTarget) return;
                  playTapSound();
                  setSelectedBookId(prevTarget.bookId);
                  setSelectedChapterNum(prevTarget.chapter);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                {prevTarget
                  ? `${getBibleBookById(prevTarget.bookId)?.shortName} ${prevTarget.chapter}`
                  : 'Start'}
              </Button>

              <span className="hidden sm:block text-xs font-medium text-muted-foreground tabular-nums">
                {activeBook.name} {selectedChapterNum} of {activeBook.chapters}
              </span>

              <Button
                size="lg"
                disabled={!nextTarget}
                rightIcon={<ChevronRight />}
                onClick={() => {
                  if (!nextTarget) return;
                  playTapSound();
                  setSelectedBookId(nextTarget.bookId);
                  setSelectedChapterNum(nextTarget.chapter);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                {nextTarget
                  ? `${getBibleBookById(nextTarget.bookId)?.shortName} ${nextTarget.chapter}`
                  : 'End'}
              </Button>
            </div>
          </div>

          {/* Gentle hint under the page */}
          <p className="text-xs text-muted-foreground flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center">
            <ModernHighlightIcon size={16} />
            <span>Tap a verse to highlight, bookmark, or share it.</span>
            {!isSignedIn && (
              <button
                type="button"
                onClick={onSignIn}
                className="font-medium text-foreground underline underline-offset-4 cursor-pointer"
              >
                Sign in to sync across devices
              </button>
            )}
          </p>
        </section>
      )}

      {/* TAB 2: SAVED HIGHLIGHTS & BOOKMARKS */}
      {workspaceTab === 'saved' && (
        <section className="rounded-3xl bg-surface border border-border p-4 sm:p-7 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-medium tracking-tight">
                Saved bookmarks & highlights
              </h2>
              <p className="text-xs text-muted-foreground mt-1">
                {bookmarkCount} bookmarked · {highlightCount} color-highlighted verses. Tap any card to jump straight to that chapter.
              </p>
            </div>

            <div className="inline-flex rounded-full bg-muted p-1 border border-border self-start">
              {(
                [
                  { id: 'all', label: `All (${totalSavedCount})` },
                  { id: 'bookmarks', label: `Bookmarks (${bookmarkCount})` },
                  { id: 'highlights', label: `Highlights (${highlightCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setSavedFilter(tab.id);
                  }}
                  className={`min-h-[36px] px-3 sm:px-4 rounded-full text-xs sm:text-sm font-medium cursor-pointer transition-colors ${
                    savedFilter === tab.id
                      ? 'bg-surface text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {savedAnnotations.length === 0 ? (
            <div className="rounded-2xl bg-muted/60 border border-border p-10 text-center space-y-3">
              <p className="font-display text-2xl font-medium">
                No saved verses here yet
              </p>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                Open the Bible Reader, tap or highlight any verse, and choose a highlight color or Bookmark to build your personal Scripture treasury.
              </p>
              <Button onClick={() => setWorkspaceTab('reader')}>Open Bible reader</Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {savedAnnotations.map((item) => {
                const style = getHighlightStyle(item.highlightColor);
                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 ${
                      style
                        ? `${style.surfaceClass} ${style.borderClass}`
                        : 'bg-ivory border-border'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-gold-deep">
                          {item.reference} ({item.versionId.toUpperCase()})
                        </span>
                        <div className="flex items-center gap-1.5">
                          {style && (
                            <span
                              className="w-3 h-3 rounded-full border border-black/20"
                              style={{ backgroundColor: style.swatchHex }}
                              title={style.label}
                            />
                          )}
                          {item.bookmarked && (
                            <Bookmark className="w-4 h-4 fill-gold text-gold-deep" />
                          )}
                        </div>
                      </div>
                      <p className="font-display text-lg leading-relaxed text-foreground">
                        “{item.text}”
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Button
                        size="sm"
                        onClick={() => {
                          handleSelectVersion(item.versionId);
                          setSelectedBookId(item.bookId);
                          setSelectedChapterNum(item.chapter);
                          setFocusVerseNum(item.verse);
                          setWorkspaceTab('reader');
                        }}
                      >
                        Read in chapter
                      </Button>

                      <Button
                        size="sm"
                        variant="outline"
                        leftIcon={<ModernShareIcon size={14} />}
                        onClick={() => {
                          playTapSound();
                          onOpenVerseBanner({
                            text: item.text,
                            reference: item.reference,
                            versionCode: item.versionId.toUpperCase(),
                          });
                        }}
                      >
                        Banner
                      </Button>

                      <Button
                        size="icon"
                        variant="ghost"
                        className="ml-auto"
                        onClick={() => {
                          playTapSound();
                          onSaveVerseAnnotation({
                            versionId: item.versionId,
                            bookId: item.bookId,
                            bookName: item.bookName,
                            chapter: item.chapter,
                            verse: item.verse,
                            text: item.text,
                            highlightColor: 'none',
                            bookmarked: false,
                          });
                        }}
                        aria-label={`Remove ${item.reference}`}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: FULL IN-APP VERSIONS + EXTERNAL PUBLISHER EDITIONS */}
      {workspaceTab === 'editions' && (
        <div className="space-y-8">
          {/* Section 1: 8 Full In-App Translations */}
          <div className="space-y-4">
            <div className="rounded-3xl bg-surface border border-border px-6 py-5 shadow-sm">
              <h2 className="font-display text-2xl sm:text-3xl font-medium tracking-tight">
                8 Full In-App Bible Translations
              </h2>
              <p className="text-xs font-medium tracking-wider text-gold-deep mt-1">
                BSB · WEB · NET · LEB · FBV · KJV · ASV · BBE
              </p>
              <p className="text-sm text-muted-foreground mt-2">
                All 8 editions render every chapter directly inside GRAPHĒ with side-by-side comparison, highlighting, Ask GRAPHĒ, Scripture Memory, and offline downloads ({downloadedCount} / {BIBLE_VERSIONS.length} saved offline).
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {BIBLE_VERSIONS.map((publicVer) => {
                const offlineRecord = offlineMap[publicVer.id];
                const isSelected = activeVersion === publicVer.id;
                const isDownloading = downloadingId === publicVer.id;

                return (
                  <motion.div
                    key={publicVer.id}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`rounded-3xl border p-6 shadow-sm flex flex-col justify-between gap-4 transition-colors ${
                      isSelected
                        ? 'bg-surface border-emerald-700 ring-2 ring-emerald-700/15'
                        : 'bg-surface border-border'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="px-3 py-1 rounded-full bg-emerald-800 text-gold text-xs font-semibold tracking-wider">
                            {publicVer.code}
                          </span>
                          <span className="text-xs font-semibold text-gold-deep">
                            {publicVer.year} · {publicVer.style}
                          </span>
                        </div>

                        {offlineRecord ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 tabular-nums">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>
                              Offline ({(offlineRecord.byteSize / (1024 * 1024)).toFixed(1)} MB)
                            </span>
                          </span>
                        ) : (
                          <span className="text-[11px] font-bold text-emerald-700">
                            Full In-App & Offline
                          </span>
                        )}
                      </div>

                      <div>
                        <h3 className="font-display text-2xl font-medium">
                          {publicVer.name}
                        </h3>
                        <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed">
                          {publicVer.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Button
                        size="sm"
                        variant={isSelected ? 'default' : 'outline'}
                        onClick={() => {
                          handleSelectVersion(publicVer.id);
                          setWorkspaceTab('reader');
                        }}
                      >
                        {isSelected ? 'Open Reader' : `Read ${publicVer.code}`}
                      </Button>

                      {offlineRecord ? (
                        <Button
                          size="sm"
                          variant="outline"
                          leftIcon={<Trash2 />}
                          onClick={() => handleRemoveOffline(publicVer.id)}
                        >
                          Remove offline
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          leftIcon={<Download />}
                          loading={isDownloading}
                          disabled={isDownloading}
                          onClick={() => handleDownloadOffline(publicVer.id)}
                        >
                          {isDownloading ? 'Saving full Bible…' : 'Download all 66 books'}
                        </Button>
                      )}

                      <Button
                        size="sm"
                        variant="ghost"
                        leftIcon={<FileText />}
                        onClick={() => handleExportTxt(publicVer.id)}
                      >
                        Save .TXT
                      </Button>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>

          {/* Section 2: External Publisher-Licensed Editions */}
          <div className="space-y-4">
            <div className="rounded-3xl bg-muted/60 border border-border px-6 py-5">
              <h3 className="font-display text-xl sm:text-2xl font-medium tracking-tight">
                Publisher-Licensed Editions (External)
              </h3>
              <p className="text-sm text-muted-foreground mt-1.5 max-w-2xl">
                Translations like NKJV, NLT, ESV, AMP, The Message, and TPT are copyrighted by their publishers. Open any chapter directly on BibleGateway or craft a verse banner below.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {LICENSED_BIBLE_VERSIONS.map((licensedVer) => {
                const chapterQuery = encodeURIComponent(`${activeBook.name} ${selectedChapterNum}`);
                const externalHref = `https://www.biblegateway.com/passage/?search=${chapterQuery}&version=${licensedVer.gatewayCode}`;

                return (
                  <div
                    key={licensedVer.id}
                    className="rounded-3xl border border-border bg-surface p-5 shadow-sm flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-3 py-1 rounded-full bg-muted text-foreground text-xs font-semibold tracking-wider">
                          {licensedVer.code}
                        </span>
                        <span className="text-[11px] font-semibold text-sapphire">
                          Opens externally
                        </span>
                      </div>
                      <div>
                        <h4 className="font-display text-lg font-medium">{licensedVer.name}</h4>
                        <p className="text-xs text-muted-foreground mt-1">
                          {licensedVer.publisher} · {licensedVer.style}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={externalHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-surface={buttonSurface.outline}
                        className={buttonVariants({ variant: 'outline', size: 'sm' })}
                      >
                        <span>
                          Open {activeBook.shortName} {selectedChapterNum}
                        </span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>

                      <Button
                        size="sm"
                        variant="ghost"
                        leftIcon={<ModernShareIcon size={14} />}
                        onClick={() => {
                          playTapSound();
                          onOpenVerseBanner({
                            text: '',
                            reference: `${activeBook.name} ${selectedChapterNum}:1`,
                            versionCode: licensedVer.code,
                          });
                        }}
                      >
                        Banner
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
