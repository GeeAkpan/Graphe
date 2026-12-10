import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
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
  isSignedIn: boolean;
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
type EditionCode = 'KJV' | 'NKJV' | 'AMP' | 'NLT' | 'MESSAGE' | 'ESV' | 'TPT' | 'WEB' | 'ASV' | 'BBE';

const REQUESTED_FIRST_ORDER: EditionCode[] = [
  'KJV',
  'NKJV',
  'AMP',
  'NLT',
  'MESSAGE',
  'ESV',
  'TPT',
  'WEB',
  'ASV',
  'BBE',
];

const LAST_READING_KEY = 'graphe_last_bible_location';
const PREFERRED_EDITION_CODE_KEY = 'graphe_preferred_edition_code';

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

function loadInitialEditionCode(fallbackVersionId: BibleVersionId): EditionCode {
  if (typeof window !== 'undefined') {
    const saved = window.localStorage.getItem(PREFERRED_EDITION_CODE_KEY);
    if (saved && REQUESTED_FIRST_ORDER.includes(saved as EditionCode)) {
      return saved as EditionCode;
    }
  }
  return fallbackVersionId.toUpperCase() as EditionCode;
}

export function BibleLibraryView({
  verseAnnotations,
  isSignedIn,
  onSaveVerseAnnotation,
  onOpenVerseBanner,
  onSignIn,
}: BibleLibraryViewProps) {
  const prefersReducedMotion = useReducedMotion();
  const initialLoc = useMemo(() => loadInitialReadingLocation(), []);

  const [workspaceTab, setWorkspaceTab] = useState<BibleWorkspaceTab>('reader');
  const [offlineMap, setOfflineMap] = useState<Record<BibleVersionId, StoredBibleRecord | null>>({
    kjv: null,
    web: null,
    asv: null,
    bbe: null,
  });
  const [activeVersion, setActiveVersion] = useState<BibleVersionId>(() => getPreferredBibleVersion());
  const [selectedEditionCode, setSelectedEditionCode] = useState<EditionCode>(() =>
    loadInitialEditionCode(getPreferredBibleVersion()),
  );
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
    () => BIBLE_VERSIONS.find((v) => v.id === activeVersion) ?? BIBLE_VERSIONS[1],
    [activeVersion],
  );
  const selectedLicensedMeta = useMemo(
    () => LICENSED_BIBLE_VERSIONS.find((v) => v.code === selectedEditionCode) ?? null,
    [selectedEditionCode],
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
    const code = versionId.toUpperCase() as EditionCode;
    setSelectedEditionCode(code);
    try {
      window.localStorage.setItem(PREFERRED_EDITION_CODE_KEY, code);
    } catch {
      // ignore storage error
    }
    if (compareVersion === versionId) {
      setCompareVersion(null);
    }
  };

  const handleSelectEditionCode = (code: EditionCode) => {
    playTapSound();
    setSelectedEditionCode(code);
    try {
      window.localStorage.setItem(PREFERRED_EDITION_CODE_KEY, code);
    } catch {
      // ignore storage error
    }
    const publicMatch = BIBLE_VERSIONS.find((v) => v.code === code);
    if (publicMatch) {
      setActiveVersion(publicMatch.id);
      setPreferredBibleVersion(publicMatch.id);
      if (compareVersion === publicMatch.id) {
        setCompareVersion(null);
      }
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

  return (
    <div className="space-y-5 sm:space-y-6 pb-10">
      {/* Header + Workspace Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#173D2D]">
            Holy Bible Reader
          </h1>
          <p className="text-sm text-[#252A26]/75 mt-1">
            Read all 66 books ({TOTAL_CANONICAL_CHAPTERS.toLocaleString()} chapters). Tap or highlight any verse to add color, bookmark, or share as a banner.
          </p>
        </div>

        <div className="grid grid-cols-3 sm:inline-flex gap-1.5 p-1 rounded-2xl bg-[#FCF9F2] border border-[#173D2D]/15 w-full lg:w-auto">
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setWorkspaceTab('reader');
            }}
            className={`min-h-[42px] px-3 sm:px-4 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              workspaceTab === 'reader'
                ? 'bg-[#173D2D] text-[#F5F0E5]'
                : 'text-[#173D2D]/80 hover:bg-[#F5F0E5]'
            }`}
          >
            <ModernBookIcon size={16} />
            <span className="truncate">Read Bible</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playTapSound();
              setWorkspaceTab('saved');
            }}
            className={`min-h-[42px] px-3 sm:px-4 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors tabular-nums ${
              workspaceTab === 'saved'
                ? 'bg-[#173D2D] text-[#F5F0E5]'
                : 'text-[#173D2D]/80 hover:bg-[#F5F0E5]'
            }`}
          >
            <ModernBookmarkIcon size={16} />
            <span className="truncate">Saved ({totalSavedCount})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playTapSound();
              setWorkspaceTab('editions');
            }}
            className={`min-h-[42px] px-3 sm:px-4 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors tabular-nums ${
              workspaceTab === 'editions'
                ? 'bg-[#173D2D] text-[#F5F0E5]'
                : 'text-[#173D2D]/80 hover:bg-[#F5F0E5]'
            }`}
          >
            <ModernScrollIcon size={16} />
            <span className="truncate">Versions (10)</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-2xl bg-[#E5F4EC] border border-[#1E7F4F]/25 px-4 py-3 text-xs font-bold text-[#173D2D] flex items-center justify-between gap-3">
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* TAB 1: FULL 66-BOOK BIBLE READER */}
      {workspaceTab === 'reader' && (
        <section className="rounded-3xl bg-[#FCF9F2] border border-[#173D2D]/15 p-4 sm:p-7 shadow-sm space-y-5">
          {/* Reader Top Controls: Book, Chapter, Translation, Reference Search */}
          <div className="space-y-3 border-b border-[#173D2D]/10 pb-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              {/* Book + Chapter Picker Trigger & Prev/Next */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setBookPickerOpen((prev) => !prev);
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-2xl bg-[#173D2D] hover:bg-[#235741] text-[#F5F0E5] font-display text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <span>
                    {activeBook.name} {selectedChapterNum}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#C5A46D] transition-transform ${
                      bookPickerOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    disabled={!prevTarget}
                    onClick={() => {
                      if (!prevTarget) return;
                      playTapSound();
                      setSelectedBookId(prevTarget.bookId);
                      setSelectedChapterNum(prevTarget.chapter);
                    }}
                    aria-label="Previous chapter"
                    className="min-w-[44px] min-h-[44px] rounded-xl bg-[#F5F0E5] border border-[#173D2D]/18 hover:border-[#173D2D] disabled:opacity-35 flex items-center justify-center text-[#173D2D] cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <select
                    aria-label="Select chapter"
                    value={selectedChapterNum}
                    onChange={(e) => {
                      playTapSound();
                      setSelectedChapterNum(Number(e.target.value));
                    }}
                    className="min-h-[44px] rounded-xl bg-[#F5F0E5] border border-[#173D2D]/18 px-3 text-xs font-extrabold text-[#173D2D] tabular-nums"
                  >
                    {Array.from({ length: activeBook.chapters }, (_, i) => i + 1).map((ch) => (
                      <option key={ch} value={ch}>
                        Ch. {ch} / {activeBook.chapters}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    disabled={!nextTarget}
                    onClick={() => {
                      if (!nextTarget) return;
                      playTapSound();
                      setSelectedBookId(nextTarget.bookId);
                      setSelectedChapterNum(nextTarget.chapter);
                    }}
                    aria-label="Next chapter"
                    className="min-w-[44px] min-h-[44px] rounded-xl bg-[#F5F0E5] border border-[#173D2D]/18 hover:border-[#173D2D] disabled:opacity-35 flex items-center justify-center text-[#173D2D] cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* All 10 Bible Versions Selector + Offline Save */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#F5F0E5] p-1 border border-[#173D2D]/15">
                  {REQUESTED_FIRST_ORDER.map((code) => {
                    const active = selectedEditionCode === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => handleSelectEditionCode(code)}
                        className={`min-h-[36px] px-2.5 rounded-lg font-display text-xs font-extrabold cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#173D2D] text-[#C5A46D]'
                            : 'text-[#173D2D]/75 hover:text-[#173D2D] hover:bg-[#FCF9F2]'
                        }`}
                      >
                        {code}
                      </button>
                    );
                  })}
                </div>

                {!selectedLicensedMeta && (
                  !offlineMap[activeVersion] ? (
                    <button
                      type="button"
                      disabled={downloadingId === activeVersion}
                      onClick={() => handleDownloadOffline(activeVersion)}
                      className="min-h-[42px] px-3 rounded-xl bg-[#C5A46D]/30 hover:bg-[#C5A46D]/45 border border-[#C5A46D] text-xs font-extrabold text-[#173D2D] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>
                        {downloadingId === activeVersion
                          ? 'Saving...'
                          : `Save ${activeVersionMeta.code} Offline`}
                      </span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1E7F4F] px-2 py-2">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{activeVersionMeta.code} Offline</span>
                    </span>
                  )
                )}
              </div>
            </div>

            {/* Jump-to-Reference + Side-by-Side Compare */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pt-1">
              <form onSubmit={handleJumpReference} className="flex items-center gap-2 flex-1 max-w-md">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#173D2D]/45 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={referenceInput}
                    onChange={(e) => {
                      setReferenceInput(e.target.value);
                      if (referenceError) setReferenceError(null);
                    }}
                    placeholder="Jump to verse (e.g. Psalm 91, John 3:16, Rom 8)"
                    className="w-full min-h-[42px] pl-9 pr-3 rounded-xl bg-[#F5F0E5] border border-[#173D2D]/18 text-xs font-semibold text-[#252A26] placeholder:text-[#252A26]/50"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-[42px] px-4 rounded-xl bg-[#173D2D] text-[#F5F0E5] text-xs font-bold cursor-pointer shrink-0"
                >
                  Go
                </button>
              </form>

              <label className="text-xs font-bold text-[#173D2D] flex items-center gap-2">
                <span className="shrink-0">Compare:</span>
                <select
                  value={compareVersion ?? ''}
                  onChange={(e) => {
                    const val = e.target.value as BibleVersionId | '';
                    setCompareVersion(val ? val : null);
                  }}
                  className="min-h-[42px] rounded-xl bg-[#F5F0E5] border border-[#173D2D]/18 px-3 text-xs font-bold text-[#173D2D]"
                >
                  <option value="">Single Column</option>
                  {BIBLE_VERSIONS.filter((v) => v.id !== activeVersion).map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.code} — {v.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {referenceError && (
              <p className="text-xs font-semibold text-[#C63D3D]">{referenceError}</p>
            )}
          </div>

          {/* Expandable 66-Book Navigator Drawer */}
          {bookPickerOpen && (
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl bg-[#F5F0E5] border-2 border-[#173D2D]/18 p-4 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-1.5">
                  {(['ALL', 'OT', 'NT'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        playTapSound();
                        setBookFilterTestament(t);
                      }}
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-extrabold cursor-pointer ${
                        bookFilterTestament === t
                          ? 'bg-[#173D2D] text-[#F5F0E5]'
                          : 'bg-[#FCF9F2] text-[#173D2D] border border-[#173D2D]/15'
                      }`}
                    >
                      {t === 'ALL'
                        ? 'All 66 Books'
                        : t === 'OT'
                          ? 'Old Testament (39)'
                          : 'New Testament (27)'}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={bookSearchQuery}
                    onChange={(e) => setBookSearchQuery(e.target.value)}
                    placeholder="Filter book name..."
                    className="min-h-[38px] px-3 rounded-xl bg-[#FCF9F2] border border-[#173D2D]/18 text-xs text-[#252A26] w-full sm:w-48"
                  />
                  <button
                    type="button"
                    onClick={() => setBookPickerOpen(false)}
                    aria-label="Close book picker"
                    className="min-w-[38px] min-h-[38px] rounded-xl bg-[#FCF9F2] border border-[#173D2D]/15 flex items-center justify-center text-[#173D2D] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-1.5 max-h-64 overflow-y-auto pr-1">
                {filteredBooks.map((book) => {
                  const isCurrent = book.id === activeBook.id;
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
                      className={`min-h-[42px] px-2.5 py-1.5 rounded-xl text-left border transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-[#173D2D] border-[#173D2D] text-[#F5F0E5]'
                          : 'bg-[#FCF9F2] border-[#173D2D]/12 hover:border-[#173D2D]/45 text-[#173D2D]'
                      }`}
                    >
                      <div className="text-xs font-extrabold truncate">{book.name}</div>
                      <div
                        className={`text-[10px] tabular-nums ${
                          isCurrent ? 'text-[#C5A46D]' : 'text-[#252A26]/55'
                        }`}
                      >
                        {book.chapters} ch
                      </div>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}

          {/* Reading Hint Banner */}
          <div className="rounded-2xl bg-[#F5F0E5]/85 border border-[#C5A46D]/35 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-2 font-semibold text-[#173D2D]">
              <ModernHighlightIcon size={18} />
              <span>
                Tap or highlight any verse below to <strong>add color</strong>, <strong>bookmark</strong>, or <strong>share via banner</strong>.
              </span>
            </span>
            {!isSignedIn && (
              <button
                type="button"
                onClick={onSignIn}
                className="font-extrabold text-[#173D2D] underline cursor-pointer"
              >
                Sign in to sync highlights across devices
              </button>
            )}
          </div>

          {/* Selected Publisher Edition Quick Reader Card (for NKJV, AMP, NLT, MESSAGE, ESV, TPT) */}
          {selectedLicensedMeta && (
            <div className="rounded-2xl bg-[#173D2D] text-[#F5F0E5] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-[#C5A46D]/50">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-lg bg-[#C5A46D] text-[#173D2D] font-display text-xs font-extrabold">
                    {selectedLicensedMeta.code}
                  </span>
                  <span className="text-xs font-semibold text-[#DCE5D9]">
                    {selectedLicensedMeta.name} · {selectedLicensedMeta.publisher}
                  </span>
                </div>
                <p className="text-xs text-[#F5F0E5]/85 leading-relaxed max-w-xl">
                  Read {activeBook.name} {selectedChapterNum} in {selectedLicensedMeta.code} online via publisher-authorized BibleGateway, or create a {selectedLicensedMeta.code} verse banner. Companion public-domain text ({activeVersionMeta.code}) appears below for highlighting and bookmarking.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href={`https://www.biblegateway.com/passage/?search=${encodeURIComponent(`${activeBook.name} ${selectedChapterNum}`)}&version=${selectedLicensedMeta.gatewayCode}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-4 rounded-xl bg-[#C5A46D] hover:bg-[#D2B37E] text-[#173D2D] text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors"
                >
                  <span>
                    Read {activeBook.shortName} {selectedChapterNum} ({selectedLicensedMeta.code})
                  </span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    onOpenVerseBanner({
                      text: '',
                      reference: `${activeBook.name} ${selectedChapterNum}:1`,
                      versionCode: selectedLicensedMeta.code,
                    });
                  }}
                  className="min-h-[42px] px-3.5 rounded-xl bg-[#FCF9F2]/12 hover:bg-[#FCF9F2]/20 border border-[#C5A46D]/45 text-[#F5F0E5] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <ModernShareIcon size={14} />
                  <span>{selectedLicensedMeta.code} Banner</span>
                </button>
              </div>
            </div>
          )}

          {/* Chapter Heading */}
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#A68449]">
                {selectedLicensedMeta
                  ? `Companion Text: ${activeVersionMeta.name} (${activeVersionMeta.code})`
                  : `${activeVersionMeta.name} (${activeVersionMeta.code})`}{' '}
                · {activeBook.category}
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#173D2D]">
                {activeBook.name} {selectedChapterNum}
              </h2>
            </div>
            {chapterData && (
              <span className="text-xs font-semibold text-[#252A26]/60 tabular-nums">
                {chapterData.verses.length} verses
              </span>
            )}
          </div>

          {/* Verse Reader Area */}
          {loadingChapter ? (
            <div className="space-y-3 py-6">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="h-10 rounded-xl bg-[#F5F0E5] animate-pulse"
                />
              ))}
            </div>
          ) : chapterError ? (
            <div className="rounded-2xl bg-[#FCEEE4] border border-[#D96B27]/30 p-5 space-y-3">
              <p className="text-sm font-bold text-[#9E4714]">{chapterError}</p>
              <button
                type="button"
                onClick={() => {
                  setSelectedChapterNum((c) => c);
                  handleDownloadOffline(activeVersion);
                }}
                className="min-h-[42px] px-4 rounded-xl bg-[#173D2D] text-[#F5F0E5] text-xs font-bold cursor-pointer"
              >
                Download {activeVersionMeta.code} Full Bible Offline
              </button>
            </div>
          ) : chapterData ? (
            <div
              ref={passageContainerRef}
              onMouseUp={handlePassagePointerRelease}
              onTouchEnd={handlePassagePointerRelease}
              className={`grid gap-6 ${
                compareChapterData ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1 max-w-3xl'
              }`}
            >
              {/* Primary Translation Column */}
              <div className="space-y-2.5">
                {compareChapterData && compareVersionMeta && (
                  <div className="text-xs font-extrabold text-[#173D2D] uppercase tracking-wider pb-1">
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
                      className={`rounded-2xl border transition-all ${
                        highlightStyle
                          ? `${highlightStyle.surfaceClass} ${highlightStyle.borderClass}`
                          : isSelected
                            ? 'bg-[#F5F0E5] border-[#C5A46D]'
                            : 'bg-transparent border-transparent hover:bg-[#F5F0E5]/70'
                      } ${isSelected ? 'ring-2 ring-[#173D2D]/20' : ''}`}
                    >
                      {/* Clickable Verse Row */}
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
                        className="px-3 py-2.5 flex items-start justify-between gap-2.5 cursor-pointer rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173D2D]"
                      >
                        <p className="text-[16px] sm:text-[17px] leading-relaxed text-[#252A26] select-text">
                          <sup className="font-display font-extrabold text-xs text-[#A68449] mr-2 tabular-nums">
                            {v.verse}
                          </sup>
                          {v.text}
                        </p>

                        {isBookmarked && (
                          <span
                            title="Bookmarked verse"
                            className="shrink-0 mt-1 text-[#D96B27]"
                            aria-label="Bookmarked"
                          >
                            <Bookmark className="w-4 h-4 fill-[#C5A46D] text-[#173D2D]" />
                          </span>
                        )}
                      </div>

                      {/* Highlight Action Bar (appears when verse is tapped or highlighted) */}
                      {isSelected && (
                        <div className="px-3 pb-3 pt-1.5 border-t border-[#173D2D]/12 flex flex-col gap-2.5">
                          {/* Color Swatch Strip */}
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#173D2D]/70 mr-1">
                              Highlight Color:
                            </span>
                            {HIGHLIGHT_COLOR_OPTIONS.map((opt) => {
                              const activeColor = annotation?.highlightColor === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() =>
                                    handleApplyHighlightColor(v.verse, v.text, opt.id)
                                  }
                                  aria-label={`Highlight ${opt.label}`}
                                  title={opt.label}
                                  className={`w-9 h-9 rounded-full border-2 flex items-center justify-center cursor-pointer transition-transform ${
                                    activeColor
                                      ? 'border-[#173D2D] scale-110 shadow-sm'
                                      : 'border-black/15 hover:scale-105'
                                  }`}
                                  style={{ backgroundColor: opt.swatchHex }}
                                >
                                  {activeColor && <Check className="w-4 h-4 text-[#173D2D]" />}
                                </button>
                              );
                            })}

                            {annotation && annotation.highlightColor !== 'none' && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleApplyHighlightColor(v.verse, v.text, 'none')
                                }
                                title="Clear highlight color"
                                className="min-h-[36px] px-2.5 rounded-xl bg-[#FCF9F2] border border-[#173D2D]/20 text-[11px] font-bold text-[#252A26] inline-flex items-center gap-1 cursor-pointer hover:border-[#C63D3D]"
                              >
                                <Eraser className="w-3.5 h-3.5" />
                                <span>Clear</span>
                              </button>
                            )}
                          </div>

                          {/* Bookmark + Share Banner + Copy Actions */}
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleToggleBookmark(v.verse, v.text)}
                              className={`min-h-[42px] px-3.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors border ${
                                isBookmarked
                                  ? 'bg-[#173D2D] border-[#173D2D] text-[#F5F0E5]'
                                  : 'bg-[#FCF9F2] border-[#173D2D]/20 hover:border-[#173D2D] text-[#173D2D]'
                              }`}
                            >
                              <Bookmark
                                className={`w-4 h-4 ${
                                  isBookmarked ? 'fill-[#C5A46D] text-[#C5A46D]' : ''
                                }`}
                              />
                              <span>{isBookmarked ? 'Bookmarked' : 'Bookmark'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                playTapSound();
                                onOpenVerseBanner({
                                  text: v.text,
                                  reference: `${activeBook.name} ${selectedChapterNum}:${v.verse}`,
                                  versionCode: activeVersionMeta.code,
                                });
                              }}
                              className="min-h-[42px] px-3.5 rounded-xl bg-[#C5A46D] hover:bg-[#D2B37E] text-[#173D2D] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                            >
                              <ModernShareIcon size={15} />
                              <span>Share via Banner</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleCopyVerse(v.verse, v.text)}
                              className="min-h-[42px] px-3 rounded-xl bg-[#FCF9F2] border border-[#173D2D]/20 hover:border-[#173D2D] text-xs font-bold text-[#173D2D] inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              {copiedVerseNum === v.verse ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-[#1E7F4F]" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => setSelectedVerseNum(null)}
                              aria-label="Close verse actions"
                              className="min-h-[42px] min-w-[42px] ml-auto rounded-xl bg-[#FCF9F2] border border-[#173D2D]/15 text-[#252A26]/70 hover:text-[#173D2D] flex items-center justify-center cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Parallel Compare Column */}
              {compareChapterData && compareVersionMeta && (
                <div className="space-y-3 border-t border-[#173D2D]/12 pt-6 lg:border-t-0 lg:pt-0 lg:border-l lg:pl-6">
                  <div className="text-xs font-extrabold text-[#266473] uppercase tracking-wider pb-1">
                    {compareVersionMeta.code} — {compareVersionMeta.name}
                  </div>
                  <div className="space-y-3">
                    {compareChapterData.verses.map((v) => (
                      <p
                        key={v.verse}
                        className="text-[16px] sm:text-[17px] leading-relaxed text-[#252A26]"
                      >
                        <sup className="font-display font-extrabold text-xs text-[#266473] mr-2 tabular-nums">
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

          {/* Bottom Chapter Navigation Bar */}
          <div className="pt-4 border-t border-[#173D2D]/10 flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={!prevTarget}
              onClick={() => {
                if (!prevTarget) return;
                playTapSound();
                setSelectedBookId(prevTarget.bookId);
                setSelectedChapterNum(prevTarget.chapter);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="min-h-[44px] px-4 rounded-xl bg-[#F5F0E5] border border-[#173D2D]/18 hover:border-[#173D2D] disabled:opacity-35 text-xs font-extrabold text-[#173D2D] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>
                {prevTarget
                  ? `${getBibleBookById(prevTarget.bookId)?.shortName} ${prevTarget.chapter}`
                  : 'Start'}
              </span>
            </button>

            <span className="text-xs font-bold text-[#252A26]/65 tabular-nums">
              {activeBook.name} {selectedChapterNum} of {activeBook.chapters}
            </span>

            <button
              type="button"
              disabled={!nextTarget}
              onClick={() => {
                if (!nextTarget) return;
                playTapSound();
                setSelectedBookId(nextTarget.bookId);
                setSelectedChapterNum(nextTarget.chapter);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="min-h-[44px] px-4 rounded-xl bg-[#173D2D] hover:bg-[#235741] disabled:opacity-35 text-xs font-extrabold text-[#F5F0E5] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>
                {nextTarget
                  ? `${getBibleBookById(nextTarget.bookId)?.shortName} ${nextTarget.chapter}`
                  : 'End'}
              </span>
              <ChevronRight className="w-4 h-4 text-[#C5A46D]" />
            </button>
          </div>
        </section>
      )}

      {/* TAB 2: SAVED HIGHLIGHTS & BOOKMARKS */}
      {workspaceTab === 'saved' && (
        <section className="rounded-3xl bg-[#FCF9F2] border border-[#173D2D]/15 p-4 sm:p-7 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#173D2D]/10 pb-4">
            <div>
              <h2 className="font-display text-xl font-extrabold text-[#173D2D]">
                Saved Bookmarks & Verse Highlights
              </h2>
              <p className="text-xs text-[#252A26]/70 mt-1">
                {bookmarkCount} bookmarked · {highlightCount} color-highlighted verses. Tap any card to jump straight to that chapter.
              </p>
            </div>

            <div className="inline-flex rounded-xl bg-[#F5F0E5] p-1 border border-[#173D2D]/15 self-start">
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
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
                    savedFilter === tab.id
                      ? 'bg-[#173D2D] text-[#F5F0E5]'
                      : 'text-[#173D2D]/75'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {savedAnnotations.length === 0 ? (
            <div className="rounded-2xl bg-[#F5F0E5] border border-[#173D2D]/12 p-8 text-center space-y-3">
              <p className="font-display text-base font-extrabold text-[#173D2D]">
                No saved verses here yet
              </p>
              <p className="text-xs text-[#252A26]/70 max-w-md mx-auto">
                Open the Bible Reader, tap or highlight any verse, and choose a highlight color or Bookmark to build your personal Scripture treasury.
              </p>
              <button
                type="button"
                onClick={() => setWorkspaceTab('reader')}
                className="min-h-[42px] px-5 rounded-xl bg-[#173D2D] text-[#F5F0E5] text-xs font-extrabold cursor-pointer"
              >
                Open Bible Reader
              </button>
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
                        : 'bg-[#F5F0E5] border-[#173D2D]/15'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-xs font-extrabold text-[#173D2D]">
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
                            <Bookmark className="w-4 h-4 fill-[#C5A46D] text-[#173D2D]" />
                          )}
                        </div>
                      </div>
                      <p className="text-sm leading-relaxed text-[#252A26]">
                        “{item.text}”
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          handleSelectVersion(item.versionId);
                          setSelectedBookId(item.bookId);
                          setSelectedChapterNum(item.chapter);
                          setFocusVerseNum(item.verse);
                          setWorkspaceTab('reader');
                        }}
                        className="min-h-[38px] px-3 rounded-xl bg-[#173D2D] text-[#F5F0E5] text-xs font-bold cursor-pointer"
                      >
                        Read in Chapter
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          playTapSound();
                          onOpenVerseBanner({
                            text: item.text,
                            reference: item.reference,
                            versionCode: item.versionId.toUpperCase(),
                          });
                        }}
                        className="min-h-[38px] px-3 rounded-xl bg-[#C5A46D] text-[#173D2D] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <ModernShareIcon size={14} />
                        <span>Banner</span>
                      </button>

                      <button
                        type="button"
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
                        className="min-h-[38px] min-w-[38px] ml-auto rounded-xl bg-[#FCF9F2] border border-[#173D2D]/15 hover:border-[#C63D3D] text-[#252A26] hover:text-[#C63D3D] flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: ALL 10 BIBLE VERSIONS (REQUESTED + DOWNLOADABLE OFFLINE EDITIONS) */}
      {workspaceTab === 'editions' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-[#FCF9F2] border border-[#173D2D]/12 px-5 py-4">
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#173D2D]">
                All 10 Bible Versions (KJV · NKJV · AMP · NLT · MESSAGE · ESV · TPT · WEB · ASV · BBE)
              </h2>
              <p className="text-xs text-[#252A26]/75 mt-0.5">
                Download complete 66-book public-domain editions for offline reading ({downloadedCount} / 4 saved offline) or launch licensed editions directly per chapter and in Banner Studio.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {REQUESTED_FIRST_ORDER.map((code) => {
              const publicVer = BIBLE_VERSIONS.find((v) => v.code === code);
              const licensedVer = LICENSED_BIBLE_VERSIONS.find((v) => v.code === code);

              if (publicVer) {
                const offlineRecord = offlineMap[publicVer.id];
                const isSelected = selectedEditionCode === code;
                const isDownloading = downloadingId === publicVer.id;

                return (
                  <motion.div
                    key={publicVer.id}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`rounded-3xl border p-5 shadow-sm flex flex-col justify-between gap-4 transition-colors ${
                      isSelected
                        ? 'bg-[#FCF9F2] border-[#173D2D] ring-1 ring-[#173D2D]/15'
                        : 'bg-[#FCF9F2] border-[#173D2D]/12'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="px-2.5 py-1 rounded-xl bg-[#173D2D] text-[#C5A46D] font-display text-xs font-extrabold tracking-wider">
                            {publicVer.code}
                          </span>
                          <span className="text-xs font-semibold text-[#A68449]">
                            {publicVer.year} · {publicVer.style}
                          </span>
                        </div>

                        {offlineRecord ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1E7F4F] tabular-nums">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>
                              Offline ({(offlineRecord.byteSize / (1024 * 1024)).toFixed(1)} MB)
                            </span>
                          </span>
                        ) : (
                          <span className="text-[11px] font-bold text-[#1E7F4F]">
                            Full In-App & Offline
                          </span>
                        )}
                      </div>

                      <div>
                        <h3 className="font-display text-lg font-extrabold text-[#173D2D]">
                          {publicVer.name}
                        </h3>
                        <p className="text-xs text-[#252A26]/75 mt-1 leading-relaxed">
                          {publicVer.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          handleSelectEditionCode(code);
                          setWorkspaceTab('reader');
                        }}
                        className={`min-h-[40px] px-4 py-2 rounded-xl font-display text-xs font-extrabold transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#173D2D] text-[#F5F0E5]'
                            : 'bg-[#F5F0E5] border border-[#173D2D]/20 text-[#173D2D] hover:border-[#173D2D]/45'
                        }`}
                      >
                        {isSelected ? 'Open Reader' : `Read ${publicVer.code}`}
                      </button>

                      {offlineRecord ? (
                        <button
                          type="button"
                          onClick={() => handleRemoveOffline(publicVer.id)}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F5F0E5] border border-[#173D2D]/15 hover:border-[#C63D3D]/40 text-xs font-bold text-[#252A26] hover:text-[#C63D3D] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove Offline</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isDownloading}
                          onClick={() => handleDownloadOffline(publicVer.id)}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#C5A46D] hover:bg-[#D2B37E] disabled:opacity-50 text-xs font-extrabold text-[#173D2D] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{isDownloading ? 'Saving Full Bible...' : 'Download All 66 Books'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleExportTxt(publicVer.id)}
                        className="min-h-[40px] px-3 py-2 rounded-xl bg-[#FCF9F2] border border-[#173D2D]/15 hover:border-[#173D2D]/40 text-xs font-bold text-[#173D2D] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#A68449]" />
                        <span>Save .TXT</span>
                      </button>
                    </div>
                  </motion.div>
                );
              }

              if (!licensedVer) return null;
              const isSelected = selectedEditionCode === code;
              const chapterQuery = encodeURIComponent(`${activeBook.name} ${selectedChapterNum}`);
              const externalHref = `https://www.biblegateway.com/passage/?search=${chapterQuery}&version=${licensedVer.gatewayCode}`;

              return (
                <motion.div
                  key={licensedVer.id}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`rounded-3xl border p-5 shadow-sm flex flex-col justify-between gap-4 transition-colors ${
                    isSelected
                      ? 'bg-[#FCF9F2] border-[#173D2D] ring-1 ring-[#173D2D]/15'
                      : 'bg-[#FCF9F2] border-[#173D2D]/12'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="px-2.5 py-1 rounded-xl bg-[#173D2D] text-[#C5A46D] font-display text-xs font-extrabold tracking-wider">
                          {licensedVer.code}
                        </span>
                        <span className="text-xs font-semibold text-[#A68449]">
                          {licensedVer.style}
                        </span>
                      </div>

                      <span className="text-[11px] font-bold text-[#266473]">
                        Publisher Edition
                      </span>
                    </div>

                    <div>
                      <h3 className="font-display text-lg font-extrabold text-[#173D2D]">
                        {licensedVer.name}
                      </h3>
                      <p className="text-xs text-[#252A26]/75 mt-1 leading-relaxed">
                        Published by {licensedVer.publisher}. Read any chapter directly via BibleGateway or create shareable {licensedVer.code} Verse Banners.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        handleSelectEditionCode(code);
                        setWorkspaceTab('reader');
                      }}
                      className={`min-h-[40px] px-4 py-2 rounded-xl font-display text-xs font-extrabold transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#173D2D] text-[#F5F0E5]'
                          : 'bg-[#F5F0E5] border border-[#173D2D]/20 text-[#173D2D] hover:border-[#173D2D]/45'
                      }`}
                    >
                      {isSelected ? 'Selected in Reader' : `Use ${licensedVer.code}`}
                    </button>

                    <a
                      href={externalHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F5F0E5] border border-[#173D2D]/18 hover:border-[#173D2D] text-xs font-bold text-[#173D2D] inline-flex items-center gap-1.5 transition-colors"
                    >
                      <span>Read {activeBook.shortName} {selectedChapterNum}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>

                    <button
                      type="button"
                      onClick={() => {
                        playTapSound();
                        onOpenVerseBanner({
                          text: '',
                          reference: `${activeBook.name} ${selectedChapterNum}:1`,
                          versionCode: licensedVer.code,
                        });
                      }}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#DCE5D9]/70 hover:bg-[#DCE5D9] text-xs font-bold text-[#173D2D] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <ModernShareIcon size={14} />
                      <span>Banner</span>
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
