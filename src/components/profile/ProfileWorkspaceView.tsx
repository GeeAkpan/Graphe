import { useMemo, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  Brain,
  CheckCircle2,
  PenLine,
  Play,
  Plus,
  ShieldCheck,
  Trash2,
  Trophy,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type { JournalEntry } from '../../services/journalService';
import {
  STAGE_LABELS,
  getDueMemoryCards,
  type MemoryCard,
} from '../../services/memoryService';
import {
  DEFAULT_STREAK_SHIELDS,
  MAX_STREAK_SHIELDS,
  getLocalDateKey,
  type UserProgress,
} from '../../services/progressService';
import {
  BIBLE_BOOKS,
  TOTAL_CANONICAL_CHAPTERS,
} from '../../shared/bibleCanon';
import { computeLevelFromXp } from '../../shared/curriculum';
import type { VerseAnnotation } from '../../shared/verseAnnotations';
import { playTapSound } from '../../utils/sound';
import { ChallengesAndAchievementsView } from '../challenges/ChallengesAndAchievementsView';
import { Badge } from '@/components/wensity/badge';
import { Button } from '@/components/wensity/button';
import { Card } from '@/components/wensity/card';
import { Progress } from '@/components/wensity/progress';

export type ProfileSubTab = 'journal' | 'memory' | 'books' | 'milestones';

interface ProfileWorkspaceViewProps {
  progress: UserProgress;
  isSignedIn: boolean;
  initialSubTab?: ProfileSubTab;
  journalEntries: JournalEntry[];
  memoryCards: MemoryCard[];
  verseAnnotations: Record<string, VerseAnnotation>;
  onAddJournalEntry: (entry: {
    reference: string;
    title: string;
    reflection: string;
    prayer?: string;
    actionStep?: string;
  }) => Promise<void>;
  onDeleteJournalEntry: (entryId: string) => Promise<void>;
  onStartMemoryPractice: (cards: MemoryCard[]) => void;
  onAddMemoryCard: (input: { reference: string; text: string; versionCode?: string }) => void;
  onRemoveMemoryCard: (cardId: string) => void;
  onOpenBibleLocation: (bookId: string, chapter: number) => void;
  onOpenPassageReference: (reference: string) => void;
  onClaimChallenge: (challengeId: string, currentValue: number) => Promise<void>;
  onToggleLeaderboard: (enabled: boolean) => Promise<void>;
  onSignIn: () => void;
}

export function ProfileWorkspaceView({
  progress,
  isSignedIn,
  initialSubTab = 'journal',
  journalEntries,
  memoryCards,
  verseAnnotations,
  onAddJournalEntry,
  onDeleteJournalEntry,
  onStartMemoryPractice,
  onAddMemoryCard,
  onRemoveMemoryCard,
  onOpenBibleLocation,
  onOpenPassageReference,
  onClaimChallenge,
  onToggleLeaderboard,
  onSignIn,
}: ProfileWorkspaceViewProps) {
  const prefersReducedMotion = useReducedMotion();
  const [subTab, setSubTab] = useState<ProfileSubTab>(initialSubTab);

  // Journal composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [jRef, setJRef] = useState('');
  const [jReflection, setJReflection] = useState('');
  const [jPrayer, setJPrayer] = useState('');
  const [jAction, setJAction] = useState('');
  const [savingJournal, setSavingJournal] = useState(false);

  // Add custom memory verse state
  const [addVerseOpen, setAddVerseOpen] = useState(false);
  const [mRef, setMRef] = useState('');
  const [mText, setMText] = useState('');

  // Book map testament filter
  const [testamentFilter, setTestamentFilter] = useState<'ALL' | 'OT' | 'NT'>('ALL');

  const todayKey = getLocalDateKey();
  const levelInfo = computeLevelFromXp(progress.totalXp);
  const streakShields = progress.streakShields ?? DEFAULT_STREAK_SHIELDS;
  const chaptersRead = progress.chaptersRead ?? [];
  const chaptersReadSet = useMemo(() => new Set(chaptersRead), [chaptersRead]);
  const dueCards = useMemo(() => getDueMemoryCards(memoryCards, todayKey), [memoryCards, todayKey]);
  const masteredCount = useMemo(
    () => memoryCards.filter((c) => c.stage >= STAGE_LABELS.length - 1).length,
    [memoryCards],
  );

  // Saved highlights/bookmarks not yet in memory vault
  const importableAnnotations = useMemo(() => {
    const existingRefs = new Set(memoryCards.map((c) => c.reference.toLowerCase()));
    return Object.values(verseAnnotations)
      .filter((a) => !existingRefs.has(a.reference.toLowerCase()))
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      .slice(0, 6);
  }, [verseAnnotations, memoryCards]);

  const booksWithStats = useMemo(() => {
    return BIBLE_BOOKS.filter((b) => testamentFilter === 'ALL' || b.testament === testamentFilter).map(
      (book) => {
        let readCount = 0;
        let nextUnreadChapter = 1;
        let foundUnread = false;
        for (let ch = 1; ch <= book.chapters; ch++) {
          if (chaptersReadSet.has(`${book.id}-${ch}`)) {
            readCount++;
          } else if (!foundUnread) {
            nextUnreadChapter = ch;
            foundUnread = true;
          }
        }
        return {
          book,
          readCount,
          nextUnreadChapter,
          percent: Math.round((readCount / book.chapters) * 100),
          completed: readCount >= book.chapters,
        };
      },
    );
  }, [chaptersReadSet, testamentFilter]);

  const completedBooksCount = useMemo(() => {
    return BIBLE_BOOKS.filter((b) => {
      for (let ch = 1; ch <= b.chapters; ch++) {
        if (!chaptersReadSet.has(`${b.id}-${ch}`)) return false;
      }
      return true;
    }).length;
  }, [chaptersReadSet]);

  const handleSaveJournal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jReflection.trim() || savingJournal) return;
    setSavingJournal(true);
    try {
      await onAddJournalEntry({
        reference: jRef.trim() || 'Daily Reading',
        title: jRef.trim() ? `Reflection on ${jRef.trim()}` : 'Personal Reflection',
        reflection: jReflection.trim(),
        prayer: jPrayer.trim() || undefined,
        actionStep: jAction.trim() || undefined,
      });
      setJRef('');
      setJReflection('');
      setJPrayer('');
      setJAction('');
      setComposerOpen(false);
    } finally {
      setSavingJournal(false);
    }
  };

  const handleCreateMemoryCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mRef.trim() || !mText.trim()) return;
    playTapSound();
    onAddMemoryCard({ reference: mRef.trim(), text: mText.trim(), versionCode: 'WEB' });
    setMRef('');
    setMText('');
    setAddVerseOpen(false);
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Profile Summary Header */}
      <Card className="p-5 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="brand" size="md" radius="pill">
                Level {levelInfo.level} · {levelInfo.title}
              </Badge>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-full px-3 py-1 tabular-nums">
                <ShieldCheck className="w-3.5 h-3.5" />
                {streakShields}/{MAX_STREAK_SHIELDS} Grace Shields
              </span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight">
              {progress.displayName}
            </h1>
            <p className="text-sm text-muted-foreground max-w-xl">
              Your personal archive of Scripture reflections, verses hidden in your heart, and progress across all 66 books.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
            {[
              { label: 'Streak', value: `${progress.currentStreak}d` },
              { label: 'Chapters', value: `${chaptersRead.length}` },
              { label: 'Reflections', value: `${journalEntries.length}` },
              { label: 'Memory Deck', value: `${memoryCards.length}` },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl bg-muted/70 px-4 py-3 text-center min-w-[84px]"
              >
                <div className="font-display text-xl sm:text-2xl font-medium tabular-nums text-foreground">
                  {stat.value}
                </div>
                <div className="text-[11px] text-muted-foreground">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* Sub-tab Switcher */}
      <div
        role="tablist"
        aria-label="Profile sections"
        className="grid grid-cols-2 sm:inline-flex gap-1 p-1 rounded-2xl sm:rounded-full bg-muted border border-border w-full sm:w-auto"
      >
        {(
          [
            {
              id: 'journal',
              label: `Journal (${journalEntries.length})`,
              icon: <BookMarked className="w-4 h-4" />,
            },
            {
              id: 'memory',
              label: dueCards.length > 0 ? `Memory · ${dueCards.length} due` : `Memory (${memoryCards.length})`,
              icon: <Brain className="w-4 h-4" />,
            },
            {
              id: 'books',
              label: '66-Book Map',
              icon: <BookOpen className="w-4 h-4" />,
            },
            {
              id: 'milestones',
              label: 'Milestones',
              icon: <Trophy className="w-4 h-4" />,
            },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={subTab === item.id}
            onClick={() => {
              playTapSound();
              setSubTab(item.id);
            }}
            className={`min-h-[40px] px-3.5 sm:px-4 rounded-xl sm:rounded-full text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer transition-all whitespace-nowrap ${
              subTab === item.id
                ? 'bg-surface text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {/* SUB-TAB 1: SPIRITUAL JOURNAL */}
      {subTab === 'journal' && (
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-medium tracking-tight">
                Personal Spiritual Journal
              </h2>
              <p className="text-sm text-muted-foreground mt-1">
                Capture what you learn about God, what stood out, and how you are praying through Scripture.
              </p>
            </div>
            <Button
              leftIcon={<PenLine />}
              onClick={() => {
                playTapSound();
                setComposerOpen((v) => !v);
              }}
            >
              {composerOpen ? 'Close note' : 'New reflection'}
            </Button>
          </div>

          {composerOpen && (
            <Card className="p-5 sm:p-6">
              <form onSubmit={handleSaveJournal} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-muted-foreground">Passage reference</span>
                    <input
                      type="text"
                      maxLength={80}
                      value={jRef}
                      onChange={(e) => setJRef(e.target.value)}
                      placeholder="e.g. Romans 8:1–11 or Psalm 23"
                      className="w-full min-h-[44px] rounded-xl bg-ivory border border-border px-3.5 text-sm text-foreground"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-muted-foreground">One practical step (optional)</span>
                    <input
                      type="text"
                      maxLength={250}
                      value={jAction}
                      onChange={(e) => setJAction(e.target.value)}
                      placeholder="e.g. Encourage a friend who is carrying a burden"
                      className="w-full min-h-[44px] rounded-xl bg-ivory border border-border px-3.5 text-sm text-foreground"
                    />
                  </label>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-muted-foreground">
                    What did you learn about God, or what stood out to you?
                  </span>
                  <textarea
                    rows={3}
                    required
                    maxLength={2000}
                    value={jReflection}
                    onChange={(e) => setJReflection(e.target.value)}
                    placeholder="Write freely—this journal is private to you."
                    className="w-full [field-sizing:content] min-h-[5.5rem] max-h-64 rounded-2xl bg-ivory border border-border px-4 py-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-emerald-600"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-muted-foreground">Prayer (optional)</span>
                  <input
                    type="text"
                    maxLength={500}
                    value={jPrayer}
                    onChange={(e) => setJPrayer(e.target.value)}
                    placeholder="Lord, help me walk in this truth today…"
                    className="w-full min-h-[44px] rounded-xl bg-ivory border border-border px-3.5 text-sm text-foreground"
                  />
                </label>

                <div className="flex justify-end gap-2">
                  <Button type="button" variant="ghost" onClick={() => setComposerOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" loading={savingJournal} disabled={!jReflection.trim() || savingJournal}>
                    Save to Journal
                  </Button>
                </div>
              </form>
            </Card>
          )}

          {journalEntries.length === 0 ? (
            <Card className="p-8 sm:p-10 text-center space-y-3">
              <p className="font-display text-2xl font-medium">Your journal is ready</p>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                Notes you write at the end of a Daily Word Journey—or right here—will build into a personal archive of your walk with Scripture.
              </p>
              <Button leftIcon={<PenLine />} onClick={() => setComposerOpen(true)}>
                Write your first reflection
              </Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {journalEntries.map((entry) => (
                <motion.div
                  key={entry.id}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <Card className="p-5 h-full flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wider text-gold-deep">
                            {entry.reference}
                          </p>
                          <h3 className="font-display text-lg font-medium leading-snug mt-0.5">
                            {entry.title}
                          </h3>
                        </div>
                        <span className="text-xs text-muted-foreground tabular-nums shrink-0">
                          {entry.dateKey}
                        </span>
                      </div>

                      {entry.reflection && (
                        <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">
                          {entry.reflection}
                        </p>
                      )}

                      {entry.prayer && (
                        <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/70 px-3.5 py-2.5 text-xs text-emerald-950 italic">
                          <span className="not-italic font-semibold block text-emerald-800 mb-0.5">
                            Prayer
                          </span>
                          “{entry.prayer}”
                        </div>
                      )}

                      {entry.actionStep && (
                        <p className="text-xs text-muted-foreground">
                          <span className="font-semibold text-foreground">Live it:</span> {entry.actionStep}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-border">
                      <Button
                        size="sm"
                        variant="ghost"
                        leftIcon={<BookOpen />}
                        onClick={() => {
                          playTapSound();
                          onOpenPassageReference(entry.reference);
                        }}
                      >
                        Read passage
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Delete reflection"
                        onClick={() => {
                          playTapSound();
                          void onDeleteJournalEntry(entry.id);
                        }}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </Card>
                </motion.div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* SUB-TAB 2: SCRIPTURE MEMORY VAULT (SPACED REPETITION) */}
      {subTab === 'memory' && (
        <section className="space-y-5">
          {/* Practice Hero */}
          <Card className="p-6 sm:p-7 bg-emerald-900 text-ivory border-emerald-800">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-gold">
                  <Brain className="w-4 h-4" />
                  <span>Spaced Repetition · Day 1 → 2 → 4 → 7 → 14 → 30</span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-medium">
                  {dueCards.length > 0
                    ? `${dueCards.length} ${dueCards.length === 1 ? 'verse' : 'verses'} ready for review`
                    : 'All caught up on memory practice'}
                </h2>
                <p className="text-sm text-white/80 max-w-xl">
                  Active recall helps Scripture stick for life. Practice due verses in 2 minutes—or add any highlighted verse from the Bible Reader.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5 shrink-0">
                <Button
                  size="lg"
                  variant="white"
                  leftIcon={<Play className="fill-current" />}
                  disabled={memoryCards.length === 0}
                  onClick={() => {
                    playTapSound();
                    onStartMemoryPractice(dueCards.length > 0 ? dueCards : memoryCards.slice(0, 4));
                  }}
                >
                  {dueCards.length > 0 ? `Practice ${dueCards.length} due` : 'Review deck'}
                </Button>
                <Button
                  size="lg"
                  variant="ghost"
                  className="bg-white/12 text-white hover:bg-white/20 hover:text-white"
                  leftIcon={<Plus />}
                  onClick={() => {
                    playTapSound();
                    setAddVerseOpen((v) => !v);
                  }}
                >
                  Add verse
                </Button>
              </div>
            </div>
          </Card>

          {addVerseOpen && (
            <Card className="p-5 sm:p-6">
              <form onSubmit={handleCreateMemoryCard} className="space-y-4">
                <h3 className="font-display text-lg font-medium">Add a verse to memorize</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-muted-foreground">Reference</span>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={mRef}
                      onChange={(e) => setMRef(e.target.value)}
                      placeholder="e.g. Joshua 1:9"
                      className="w-full min-h-[44px] rounded-xl bg-ivory border border-border px-3.5 text-sm"
                    />
                  </label>
                  <label className="sm:col-span-2 block space-y-1">
                    <span className="text-xs font-semibold text-muted-foreground">Verse text</span>
                    <input
                      type="text"
                      required
                      maxLength={600}
                      value={mText}
                      onChange={(e) => setMText(e.target.value)}
                      placeholder="Paste or type the verse text…"
                      className="w-full min-h-[44px] rounded-xl bg-ivory border border-border px-3.5 text-sm"
                    />
                  </label>
                </div>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="ghost" onClick={() => setAddVerseOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit">Add to Memory Vault</Button>
                </div>
              </form>
            </Card>
          )}

          {/* Quick Import from Highlights / Bookmarks */}
          {importableAnnotations.length > 0 && (
            <Card className="p-5 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-gold-deep">
                Import from your saved highlights & bookmarks
              </p>
              <div className="flex flex-wrap gap-2">
                {importableAnnotations.map((ann) => (
                  <Button
                    key={ann.id}
                    size="sm"
                    variant="outline"
                    leftIcon={<Plus />}
                    onClick={() => {
                      playTapSound();
                      onAddMemoryCard({
                        reference: ann.reference,
                        text: ann.text,
                        versionCode: ann.versionId.toUpperCase(),
                      });
                    }}
                  >
                    {ann.reference}
                  </Button>
                ))}
              </div>
            </Card>
          )}

          {/* Deck Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {memoryCards.map((card) => {
              const isDue = card.nextReviewDate <= todayKey;
              const stageLabel = STAGE_LABELS[Math.min(STAGE_LABELS.length - 1, card.stage)];
              const masteryPct = Math.round(((card.stage + 1) / STAGE_LABELS.length) * 100);

              return (
                <Card key={card.id} className="p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-gold-deep">
                        {card.reference} ({card.versionCode})
                      </span>
                      <Badge variant={isDue ? 'brand' : 'neutral'} size="sm" radius="pill">
                        {isDue ? 'Due today' : `Next: ${card.nextReviewDate}`}
                      </Badge>
                    </div>
                    <p className="font-display text-lg leading-relaxed text-foreground">
                      “{card.text}”
                    </p>
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>Stage: {stageLabel}</span>
                        <span className="tabular-nums">{masteryPct}%</span>
                      </div>
                      <Progress size="sm" value={masteryPct} label={`${card.reference} mastery`} />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-border">
                    <Button
                      size="sm"
                      variant={isDue ? 'default' : 'outline'}
                      onClick={() => {
                        playTapSound();
                        onStartMemoryPractice([card]);
                      }}
                    >
                      Practice verse
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Remove ${card.reference} from memory deck`}
                      onClick={() => {
                        playTapSound();
                        onRemoveMemoryCard(card.id);
                      }}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>

          {masteredCount > 0 && (
            <p className="text-xs text-center text-muted-foreground">
              {masteredCount} {masteredCount === 1 ? 'verse' : 'verses'} mastered on the 30-day long-term cycle.
            </p>
          )}
        </section>
      )}

      {/* SUB-TAB 3: 66-BOOK BIBLE READING MAP */}
      {subTab === 'books' && (
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-2xl sm:text-3xl font-medium tracking-tight">
                66-Book Bible Reading Map
              </h2>
              <p className="text-sm text-muted-foreground tabular-nums">
                {chaptersRead.length.toLocaleString()} of {TOTAL_CANONICAL_CHAPTERS.toLocaleString()} chapters read ·{' '}
                {completedBooksCount} of 66 books finished. Tap any book to jump straight to its next unread chapter.
              </p>
            </div>

            <div className="inline-flex rounded-full bg-muted p-1 border border-border self-start">
              {(['ALL', 'OT', 'NT'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setTestamentFilter(t);
                  }}
                  className={`min-h-[36px] px-3.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                    testamentFilter === t
                      ? 'bg-surface text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {t === 'ALL' ? 'All 66' : t === 'OT' ? 'Old Testament (39)' : 'New Testament (27)'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
            {booksWithStats.map(({ book, readCount, nextUnreadChapter, percent, completed }) => (
              <button
                key={book.id}
                type="button"
                onClick={() => {
                  playTapSound();
                  onOpenBibleLocation(book.id, nextUnreadChapter);
                }}
                className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer space-y-2 ${
                  completed
                    ? 'bg-emerald-50 border-emerald-400'
                    : readCount > 0
                      ? 'bg-surface border-gold/60 hover:border-emerald-700/50'
                      : 'bg-surface border-border hover:border-emerald-700/40'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-display text-sm font-medium truncate text-foreground">
                    {book.name}
                  </span>
                  {completed && <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />}
                </div>
                <Progress size="sm" value={Math.max(readCount > 0 ? 8 : 0, percent)} label={`${book.name} reading progress`} />
                <div className="text-[11px] text-muted-foreground tabular-nums">
                  {readCount} / {book.chapters} ch
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* SUB-TAB 4: MILESTONES, WEEKLY CHALLENGES & OPTIONAL COMMUNITY */}
      {subTab === 'milestones' && (
        <ChallengesAndAchievementsView
          progress={progress}
          isSignedIn={isSignedIn}
          onClaimChallenge={onClaimChallenge}
          onToggleLeaderboard={onToggleLeaderboard}
          onSignIn={onSignIn}
        />
      )}
    </div>
  );
}
