import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Brain,
  CheckCircle2,
  Compass,
  Heart,
  Pause,
  Play,
  RotateCcw,
  Share2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type { JournalEntry } from '../../services/journalService';
import {
  DEFAULT_STREAK_SHIELDS,
  MAX_STREAK_SHIELDS,
  type StreakRolloverNotice,
  type UserProgress,
} from '../../services/progressService';
import {
  BIBLE_BOOKS,
  TOTAL_CANONICAL_CHAPTERS,
  getBibleBookById,
} from '../../shared/bibleCanon';
import {
  CONSISTENCY_PLANS,
  DEFAULT_STUDY_ALARM,
  WEEKLY_CHALLENGES,
  computeLevelFromXp,
  formatAlarmTimeDisplay,
  getDailyScriptureForDate,
  getJourneyById,
  getNextLessonForJourney,
  JOURNEYS,
  structureStudyGoals,
} from '../../shared/curriculum';
import { playCorrectSound, playIncorrectSound, playTapSound } from '../../utils/sound';
import { AnimatedNumber } from '../common/AnimatedNumber';
import { Badge } from '@/components/wensity/badge';
import { Button } from '@/components/wensity/button';
import { Card } from '@/components/wensity/card';
import { CircularProgress, Progress } from '@/components/wensity/progress';
import {
  ModernAlarmIcon,
  ModernAudioIcon,
  ModernScrollIcon,
  ModernShareIcon,
  ModernSparklesIcon,
  ModernStreakIcon,
  ModernTargetIcon,
  ModernTrophyIcon,
  ModernXpIcon,
} from '../icons/GrapheIcons';
import { FolioMascot, type FolioMood } from '../mascot/FolioMascot';

interface HomeDashboardProps {
  progress: UserProgress;
  todayDateKey: string;
  isSignedIn: boolean;
  rolloverNotice?: StreakRolloverNotice | null;
  recentJournalEntries: JournalEntry[];
  memoryDueCount: number;
  onDismissRolloverNotice?: () => void;
  onStartLesson: (lessonId: string) => void;
  onStartMemoryPractice: () => void;
  onOpenJournal: () => void;
  onOpenJourneys: () => void;
  onOpenChallenges: () => void;
  onUpdateGoal: (dailyGoalXp: number) => void;
  onClaimDailyScripture: (selectedIndex: number) => Promise<{
    correct: boolean;
    xpAwarded: number;
    alreadyClaimed: boolean;
    explanation: string;
  }>;
  onOpenBibleGoals: () => void;
  onOpenShare: () => void;
  onOpenAlarm: () => void;
  onOpenBibles: () => void;
  onOpenBibleLocation: (bookId: string, chapter: number) => void;
  onOpenVerseBanner: (verse: { text: string; reference: string; versionCode?: string }) => void;
  onSignIn: () => void;
}

const FOLIO_MESSAGES = [
  'Even five mindful minutes in Scripture builds a lasting rhythm.',
  'Curiosity and humility are the best companions for every chapter.',
  'Ready for your next discovery? Tap Start Learning whenever you are!',
  'Notice how small parables open up whole worlds of meaning.',
];

export function HomeDashboard({
  progress,
  todayDateKey,
  isSignedIn,
  rolloverNotice,
  recentJournalEntries,
  memoryDueCount,
  onDismissRolloverNotice,
  onStartLesson,
  onStartMemoryPractice,
  onOpenJournal,
  onOpenJourneys,
  onOpenChallenges,
  onUpdateGoal,
  onClaimDailyScripture,
  onOpenBibleGoals,
  onOpenShare,
  onOpenAlarm,
  onOpenBibles,
  onOpenBibleLocation,
  onOpenVerseBanner,
  onSignIn,
}: HomeDashboardProps) {
  const prefersReducedMotion = useReducedMotion();
  const [folioTipIndex, setFolioTipIndex] = useState(0);
  const [selectedDailyOption, setSelectedDailyOption] = useState<number | null>(null);
  const [dailyResult, setDailyResult] = useState<{
    correct: boolean;
    explanation: string;
    xpAwarded: number;
    alreadyClaimed: boolean;
  } | null>(null);
  const [checkingDaily, setCheckingDaily] = useState(false);
  const [editingGoal, setEditingGoal] = useState(false);

  // Daily Scripture TTS Narration State
  const [audioStatus, setAudioStatus] = useState<'idle' | 'loading' | 'playing' | 'paused'>('idle');
  const [ttsVoice, setTtsVoice] = useState<'Kore' | 'Zephyr' | 'Charon'>('Kore');
  const [ttsIncludeReflection, setTtsIncludeReflection] = useState(true);
  const [ttsSpeed, setTtsSpeed] = useState<0.9 | 1 | 1.15>(1);
  const [ttsProgress, setTtsProgress] = useState(0);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const loadedKeyRef = useRef<string>('');

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
      }
    };
  }, []);

  const activeJourney = getJourneyById(progress.activeJourneyId) ?? JOURNEYS[0];
  const journeyLessons = activeJourney.units.flatMap((u) => u.lessons);
  const completedInJourney = journeyLessons.filter((l) =>
    progress.completedLessonIds.includes(l.id),
  ).length;
  const journeyPercent = Math.round((completedInJourney / journeyLessons.length) * 100);
  const nextLesson = getNextLessonForJourney(activeJourney, progress.completedLessonIds);

  const levelInfo = computeLevelFromXp(progress.totalXp);
  const dailyGoalProgress = Math.min(
    100,
    Math.round((progress.todayXp / Math.max(1, progress.dailyGoalXp)) * 100),
  );
  const dailyGoalMet = progress.todayXp >= progress.dailyGoalXp;

  const dailyScripture = getDailyScriptureForDate(todayDateKey);
  const hasClaimedDailyToday = progress.dailyScriptureDates.includes(todayDateKey);

  const firstName = progress.displayName.split(' ')[0] || 'Friend';
  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const folioMood: FolioMood =
    dailyGoalMet
      ? 'celebrating'
      : progress.currentStreak >= 2
        ? 'streak'
        : progress.completedLessonIds.length === 0
          ? 'waving'
          : 'happy';

  const weeklyPrimary = WEEKLY_CHALLENGES[0];
  const weeklyPercent = Math.min(
    100,
    Math.round((progress.weeklyXp / weeklyPrimary.target) * 100),
  );

  // Build 7-day Monday-Sunday activity dots based on streak & today
  const weekDays = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const todayJsDay = new Date().getDay();
  const todayMondayIndex = todayJsDay === 0 ? 6 : todayJsDay - 1;

  const handleCheckDaily = async () => {
    if (selectedDailyOption === null || checkingDaily) return;
    setCheckingDaily(true);
    try {
      const res = await onClaimDailyScripture(selectedDailyOption);
      setDailyResult(res);
      if (res.correct) {
        playCorrectSound();
      } else {
        playIncorrectSound();
      }
    } finally {
      setCheckingDaily(false);
    }
  };

  const resetLoadedAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    loadedKeyRef.current = '';
    setAudioStatus('idle');
    setTtsProgress(0);
  };

  const handleToggleNarration = async () => {
    playTapSound();
    setTtsError(null);
    const desiredKey = `${todayDateKey}:${ttsVoice}:${ttsIncludeReflection ? 'full' : 'verse'}`;

    if (audioRef.current && loadedKeyRef.current === desiredKey) {
      if (audioStatus === 'playing') {
        audioRef.current.pause();
        setAudioStatus('paused');
        return;
      }
      if (audioStatus === 'paused') {
        audioRef.current.playbackRate = ttsSpeed;
        await audioRef.current.play();
        setAudioStatus('playing');
        return;
      }
    }

    resetLoadedAudio();
    setAudioStatus('loading');

    try {
      const res = await fetch('/api/tts/daily-scripture', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dateKey: todayDateKey,
          voiceName: ttsVoice,
          includeReflection: ttsIncludeReflection,
        }),
      });

      const payload = (await res.json()) as {
        audioBase64?: string;
        mimeType?: string;
        error?: string;
      };

      if (!res.ok || !payload.audioBase64) {
        throw new Error(payload.error || 'Could not generate Scripture audio.');
      }

      const binary = window.atob(payload.audioBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: payload.mimeType || 'audio/wav' });
      const url = URL.createObjectURL(blob);
      audioUrlRef.current = url;

      const audio = new Audio(url);
      audio.playbackRate = ttsSpeed;
      audio.addEventListener('timeupdate', () => {
        if (audio.duration > 0) {
          setTtsProgress(Math.min(100, Math.round((audio.currentTime / audio.duration) * 100)));
        }
      });
      audio.addEventListener('ended', () => {
        setAudioStatus('idle');
        setTtsProgress(0);
      });
      audio.addEventListener('error', () => {
        setAudioStatus('idle');
        setTtsError('Audio playback failed on this device.');
      });

      audioRef.current = audio;
      loadedKeyRef.current = desiredKey;
      await audio.play();
      setAudioStatus('playing');
    } catch (err) {
      setAudioStatus('idle');
      setTtsError(err instanceof Error ? err.message : 'Unable to load audio narration.');
    }
  };

  const handleRestartNarration = async () => {
    if (!audioRef.current) return;
    playTapSound();
    audioRef.current.currentTime = 0;
    audioRef.current.playbackRate = ttsSpeed;
    await audioRef.current.play();
    setAudioStatus('playing');
  };

  const plan =
    (progress.bibleGoals?.length ?? 0) === 0 && (progress.booksRead?.length ?? 0) === 0
      ? null
      : structureStudyGoals(
          progress.bibleGoals ?? [],
          progress.booksRead ?? [],
          progress.dailyGoalXp,
        );

  const alarm = progress.studyAlarm ?? DEFAULT_STUDY_ALARM;
  const alarmPlan = CONSISTENCY_PLANS.find((p) => p.id === alarm.planId) ?? CONSISTENCY_PLANS[0];
  const streakShields = progress.streakShields ?? DEFAULT_STREAK_SHIELDS;
  const chaptersReadCount = progress.chaptersRead?.length ?? 0;

  // Question 2 ("Where did I stop yesterday?"): read last Bible location
  const lastReading = (() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem('graphe_last_bible_location');
        if (raw) {
          const parsed = JSON.parse(raw) as { bookId?: string; chapter?: number };
          const book = parsed.bookId ? getBibleBookById(parsed.bookId) : undefined;
          if (book && typeof parsed.chapter === 'number') {
            return {
              book,
              chapter: Math.min(book.chapters, Math.max(1, Math.round(parsed.chapter))),
            };
          }
        }
      } catch {
        // ignore invalid cache
      }
    }
    return { book: BIBLE_BOOKS[42], chapter: 3 }; // John 3 default
  })();
  const readInLastBook = (progress.chaptersRead ?? []).filter((k) =>
    k.startsWith(`${lastReading.book.id}-`),
  ).length;

  const folioMessage =
    rolloverNotice?.kind === 'welcome_back'
      ? 'Welcome back! No guilt—just open one short passage today and pick up where you left off.'
      : rolloverNotice?.kind === 'shield_saved'
        ? `A Grace Shield protected your ${rolloverNotice.protectedStreak}-day streak yesterday. Ready to read today?`
        : (progress.bibleGoals?.length ?? 0) === 0
          ? 'What are your Bible goals? Share what you hope to learn so I can guide your journey.'
          : progress.completedLessonIds.length === 0
            ? 'Welcome! Tap Start today’s journey for a gentle 3-minute session.'
            : FOLIO_MESSAGES[folioTipIndex];

  const narrationLabel =
    audioStatus === 'loading'
      ? 'Preparing narration…'
      : audioStatus === 'playing'
        ? 'Pause'
        : audioStatus === 'paused'
          ? 'Resume'
          : 'Listen aloud';

  return (
    <div className="space-y-6 sm:space-y-8 pb-10">
      {/* Mobile quick stats (the top bar keeps its header minimal below 640px) */}
      <div className="sm:hidden grid grid-cols-3 gap-2">
        {[
          { icon: <ModernStreakIcon size={20} />, value: <><AnimatedNumber value={progress.currentStreak} />d</>, label: 'Streak' },
          { icon: <ModernXpIcon size={20} />, value: <AnimatedNumber value={progress.totalXp} />, label: 'Total XP' },
          { icon: <ModernTargetIcon size={20} />, value: <>{progress.todayXp}/{progress.dailyGoalXp}</>, label: 'Today' },
        ].map((item) => (
          <Card key={item.label} className="px-3 py-2.5 flex items-center gap-2">
            {item.icon}
            <div className="min-w-0">
              <div className="font-display text-base font-semibold tabular-nums leading-tight">{item.value}</div>
              <div className="text-[10px] font-medium text-muted-foreground truncate">{item.label}</div>
            </div>
          </Card>
        ))}
      </div>

      {/* Grace-first Welcome Back / Streak Shield banner */}
      {rolloverNotice && (
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className={`rounded-3xl border px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            rolloverNotice.kind === 'shield_saved'
              ? 'bg-emerald-50 border-emerald-200'
              : 'bg-surface border-gold/50'
          }`}
        >
          <div className="flex items-start gap-3.5">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                rolloverNotice.kind === 'shield_saved'
                  ? 'bg-emerald-700 text-ivory'
                  : 'bg-gold/25 text-emerald-950'
              }`}
            >
              {rolloverNotice.kind === 'shield_saved' ? (
                <ShieldCheck className="w-5 h-5" />
              ) : (
                <Heart className="w-5 h-5" />
              )}
            </div>
            <div className="space-y-0.5">
              <p className="font-display text-base sm:text-lg font-medium text-foreground">
                {rolloverNotice.kind === 'shield_saved'
                  ? `Grace Shield protected your ${rolloverNotice.protectedStreak}-day rhythm`
                  : 'Welcome back. Let’s continue where we left off.'}
              </p>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {rolloverNotice.kind === 'shield_saved'
                  ? `Life happens—your shield covered yesterday automatically (${streakShields} remaining). Complete one short reading today to keep going.`
                  : 'Every morning brings new mercy. No catch-up stress—just one calm 3-minute reading today.'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <Button
              size="sm"
              onClick={() => {
                playTapSound();
                onDismissRolloverNotice?.();
                onStartLesson(nextLesson.id);
              }}
            >
              Read today’s passage
            </Button>
            {onDismissRolloverNotice && (
              <Button
                size="icon"
                variant="ghost"
                aria-label="Dismiss welcome banner"
                onClick={onDismissRolloverNotice}
              >
                <X />
              </Button>
            )}
          </div>
        </motion.div>
      )}

      {/* Greeting */}
      <motion.header
        initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col sm:flex-row sm:items-end justify-between gap-4"
      >
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="brand" size="md" radius="pill">
              Level {levelInfo.level} · {levelInfo.title}
            </Badge>
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              {progress.totalXp.toLocaleString()} XP total
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-medium tracking-tight text-balance leading-[1.05]">
            {timeGreeting}, {firstName}
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground max-w-xl">
            {dailyGoalMet
              ? 'Today’s goal is complete. Keep reading as long as you like.'
              : 'A little Scripture each day goes a long way. Pick up where you left off.'}
          </p>
        </div>
        <FolioMascot
          mood={folioMood}
          size="sm"
          message={folioMessage}
          onClick={() => {
            playTapSound();
            setFolioTipIndex((prev) => (prev + 1) % FOLIO_MESSAGES.length);
          }}
        />
      </motion.header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        {/* Main column */}
        <div className="lg:col-span-8 space-y-5 sm:space-y-6">
          {/* Active journey hero */}
          <motion.section
            initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, delay: 0.04 }}
            className="relative overflow-hidden rounded-[2rem] min-h-[380px] sm:min-h-[440px] flex items-end text-white bg-[#0F2B1F] shadow-[0_24px_60px_-30px_rgba(15,43,31,0.6)]"
          >
            <img
              src={activeJourney.coverImage}
              alt=""
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-linear-to-t from-[#0b2118] via-[#0b2118]/70 to-[#0b2118]/5" />

            <div className="relative w-full p-5 sm:p-9 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 rounded-full bg-white/15 backdrop-blur-sm px-3 py-1 text-xs font-medium">
                  <span>Today’s Word Journey</span>
                  <span aria-hidden="true">·</span>
                  <span>{nextLesson.estimatedMinutes}–5 min</span>
                </span>
                <span className="text-xs font-medium text-white/80 tabular-nums">
                  {completedInJourney} of {journeyLessons.length} lessons · {activeJourney.title}
                </span>
              </div>

              <div className="space-y-2">
                <h2 className="font-display text-3xl sm:text-5xl font-medium tracking-tight leading-[1.05] text-balance">
                  {nextLesson.title}
                </h2>
                <p className="text-sm sm:text-base text-white/85 leading-relaxed max-w-xl">
                  {nextLesson.subtitle} · <span className="font-semibold text-[#E4C98F]">{nextLesson.scriptureFocus}</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-white/85">
                {['1. Read', '2. Understand', '3. Remember', '4. Live'].map((beat) => (
                  <span key={beat} className="rounded-full bg-white/12 px-2.5 py-0.5">
                    {beat}
                  </span>
                ))}
              </div>

              <div className="flex items-center gap-3">
                <div className="flex-1 h-2 rounded-full bg-white/20 overflow-hidden">
                  <motion.div
                    className="h-full rounded-full bg-[#E4C98F]"
                    initial={prefersReducedMotion ? false : { width: 0 }}
                    animate={{ width: `${Math.max(4, journeyPercent)}%` }}
                    transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                  />
                </div>
                <span className="text-sm font-semibold tabular-nums text-[#E4C98F]">{journeyPercent}%</span>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 pt-1">
                <Button
                  size="lg"
                  variant="white"
                  rightIcon={<ArrowRight />}
                  rightIconMotion="arrow"
                  className="w-full sm:w-auto sm:min-w-[220px]"
                  onClick={() => {
                    playTapSound();
                    onStartLesson(nextLesson.id);
                  }}
                >
                  {progress.completedLessonIds.includes(nextLesson.id)
                    ? 'Practice today’s journey'
                    : 'Start today’s journey'}
                </Button>
                <div className="grid grid-cols-2 sm:flex gap-2.5 sm:gap-3">
                  <Button
                    size="lg"
                    variant="ghost"
                    className="bg-white/12 text-white hover:bg-white/20 hover:text-white"
                    leftIcon={<Compass />}
                    onClick={() => {
                      playTapSound();
                      onOpenJourneys();
                    }}
                  >
                    View path
                  </Button>
                  <Button
                    size="lg"
                    variant="ghost"
                    className="bg-white/12 text-white hover:bg-white/20 hover:text-white"
                    leftIcon={<Share2 />}
                    onClick={() => {
                      playTapSound();
                      onOpenShare();
                    }}
                  >
                    Share
                  </Button>
                </div>
              </div>
            </div>
          </motion.section>

          {/* Question 2: Continue reading in the Bible */}
          <Card className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
              <div className="space-y-1 min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-gold-deep">
                  Continue reading · Pick up where you stopped
                </p>
                <h2 className="font-display text-xl sm:text-2xl font-medium leading-tight">
                  {lastReading.book.name} {lastReading.chapter}
                </h2>
                <p className="text-xs sm:text-sm text-muted-foreground tabular-nums">
                  {readInLastBook} of {lastReading.book.chapters} chapters read in {lastReading.book.name} ·{' '}
                  {chaptersReadCount.toLocaleString()} of {TOTAL_CANONICAL_CHAPTERS.toLocaleString()} across Scripture
                </p>
              </div>
            </div>
            <Button
              size="md"
              variant="outline"
              rightIcon={<ArrowRight />}
              className="w-full sm:w-auto shrink-0"
              onClick={() => {
                playTapSound();
                onOpenBibleLocation(lastReading.book.id, lastReading.chapter);
              }}
            >
              Open chapter
            </Button>
          </Card>

          {/* Goals prompt or structured plan */}
          {plan === null ? (
            <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-medium">What are your Bible goals?</h2>
                <p className="text-sm text-muted-foreground max-w-lg">
                  Tell us which books you’ve already read across the five Bible categories, and GRAPHĒ will shape your plan around them.
                </p>
              </div>
              <Button
                className="shrink-0"
                onClick={() => {
                  playTapSound();
                  onOpenBibleGoals();
                }}
              >
                Personalize goals
              </Button>
            </Card>
          ) : (
            <Card className="p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="font-display text-lg font-medium">Your Bible plan</h2>
                  <p className="text-sm text-muted-foreground max-w-xl">{plan.focusSummary}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    size="sm"
                    variant="ghost"
                    leftIcon={<ModernShareIcon size={16} />}
                    onClick={() => {
                      playTapSound();
                      onOpenShare();
                    }}
                  >
                    Share
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      playTapSound();
                      onOpenBibleGoals();
                    }}
                  >
                    Edit goals
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {plan.categoryCoverage.map((cat, idx) => (
                  <div
                    key={cat.categoryId}
                    className={`rounded-2xl bg-muted/70 px-3 py-2.5 space-y-2 ${
                      idx === 4 ? 'col-span-2 sm:col-span-1' : ''
                    }`}
                  >
                    <div className="text-xs font-medium truncate">
                      {cat.title.replace(/^\d+\.\s*/, '')}
                    </div>
                    <Progress
                      size="sm"
                      value={Math.max(4, cat.percent)}
                      label={cat.title.replace(/^\d+\.\s*/, '')}
                    />
                    <div className="text-[11px] text-muted-foreground tabular-nums">
                      {cat.readCount} of {cat.totalCount} books
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {!isSignedIn && (
            <Card className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                You’re in preview mode. Sign in with Google to keep your XP, streaks, and achievements on every device.
              </p>
              <Button size="sm" className="shrink-0" onClick={onSignIn}>
                Sign in with Google
              </Button>
            </Card>
          )}
        </div>

        {/* Side column */}
        <motion.aside
          initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, delay: 0.1 }}
          className="lg:col-span-4 space-y-4"
        >
          {/* Streak */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-orange-100 flex items-center justify-center shrink-0">
                  <ModernStreakIcon size={26} />
                </div>
                <div>
                  <p className="font-display text-2xl font-medium tabular-nums leading-none">
                    <AnimatedNumber value={progress.currentStreak} />
                    <span className="text-sm font-sans font-medium text-muted-foreground"> day streak</span>
                  </p>
                  <p className="text-xs text-muted-foreground tabular-nums mt-1">
                    Best: {progress.longestStreak} {progress.longestStreak === 1 ? 'day' : 'days'}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-sm font-semibold text-gold-deep tabular-nums">
                  +<AnimatedNumber value={progress.weeklyXp} /> XP
                </span>
                <p className="text-[11px] text-muted-foreground">This week</p>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {weekDays.map((label, idx) => {
                const isToday = idx === todayMondayIndex;
                const activeToday = isToday && progress.todayXp > 0;
                const activePrior =
                  idx < todayMondayIndex && progress.currentStreak > todayMondayIndex - idx;
                const lit = activeToday || activePrior;

                return (
                  <div key={`${label}-${idx}`} className="flex flex-col items-center gap-1.5">
                    <div
                      className={`w-full max-w-9 aspect-square rounded-full flex items-center justify-center text-xs font-semibold transition-colors ${
                        lit
                          ? 'bg-orange-500 text-white'
                          : isToday
                            ? 'border-2 border-dashed border-orange-400 text-orange-600'
                            : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {lit ? <ModernStreakIcon size={16} /> : null}
                    </div>
                    <span
                      className={`text-[11px] font-medium ${isToday ? 'text-foreground' : 'text-muted-foreground'}`}
                    >
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="pt-2 border-t border-border flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-800">
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                <span>Grace Shields</span>
              </span>
              <span className="text-muted-foreground tabular-nums">
                {streakShields} / {MAX_STREAK_SHIELDS} active
              </span>
            </div>
          </Card>

          {/* Scripture Memory Due Card */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
                <Brain className="w-4 h-4" />
                <span>Scripture Memory</span>
              </div>
              <Badge variant={memoryDueCount > 0 ? 'brand' : 'neutral'} size="sm" radius="pill">
                {memoryDueCount > 0 ? `${memoryDueCount} due` : 'Caught up'}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {memoryDueCount > 0
                ? 'Take 2 minutes to strengthen recall with spaced repetition.'
                : 'Your verses are scheduled for review—practice anytime to sharpen recall.'}
            </p>
            <Button
              size="sm"
              variant={memoryDueCount > 0 ? 'default' : 'outline'}
              className="w-full"
              onClick={() => {
                playTapSound();
                onStartMemoryPractice();
              }}
            >
              {memoryDueCount > 0 ? 'Practice due verses' : 'Review memory deck'}
            </Button>
          </Card>

          {/* Recent Spiritual Journal preview */}
          {recentJournalEntries.length > 0 && (
            <Card className="p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
                  <BookMarked className="w-4 h-4" />
                  <span>Spiritual Journal</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    onOpenJournal();
                  }}
                  className="text-[11px] font-semibold text-gold-deep hover:underline cursor-pointer"
                >
                  Open all ({recentJournalEntries.length})
                </button>
              </div>
              <div className="space-y-2.5">
                {recentJournalEntries.slice(0, 2).map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-2xl bg-muted/70 px-3.5 py-2.5 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-gold-deep">
                      <span className="truncate">{entry.reference}</span>
                      <span className="text-muted-foreground tabular-nums shrink-0">{entry.dateKey}</span>
                    </div>
                    <p className="text-xs text-foreground line-clamp-2 leading-relaxed">
                      {entry.reflection || entry.prayer}
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Daily goal */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center gap-4">
              <CircularProgress
                value={dailyGoalProgress}
                size={76}
                strokeWidth={8}
                tone={dailyGoalMet ? 'success' : 'brand'}
                label="Daily goal"
              />
              <div className="flex-1 min-w-0">
                <h3 className="font-display text-lg font-medium leading-tight">Daily goal</h3>
                <p className="text-sm text-muted-foreground tabular-nums">
                  {progress.todayXp} of {progress.dailyGoalXp} XP
                </p>
                {dailyGoalMet ? (
                  <p className="text-xs font-medium text-emerald-700 flex items-center gap-1 mt-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Complete — well done
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground tabular-nums mt-1">
                    {Math.max(0, progress.dailyGoalXp - progress.todayXp)} XP to go
                  </p>
                )}
              </div>
              <Button size="sm" variant="ghost" onClick={() => setEditingGoal((v) => !v)}>
                {editingGoal ? 'Done' : 'Adjust'}
              </Button>
            </div>

            {editingGoal && (
              <div className="grid grid-cols-3 gap-2">
                {[30, 50, 80].map((goal) => (
                  <Button
                    key={goal}
                    size="sm"
                    variant={progress.dailyGoalXp === goal ? 'default' : 'outline'}
                    onClick={() => {
                      playTapSound();
                      onUpdateGoal(goal);
                      setEditingGoal(false);
                    }}
                  >
                    {goal} XP
                  </Button>
                ))}
              </div>
            )}
          </Card>

          {/* Weekly challenge */}
          <button type="button" onClick={onOpenChallenges} className="block w-full text-left cursor-pointer">
            <Card interactive className="p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-gold-deep">
                  <ModernTrophyIcon size={18} />
                  <span>Weekly challenge</span>
                </div>
                <Badge variant="warning" size="sm" radius="pill">+{weeklyPrimary.xpReward} XP</Badge>
              </div>
              <p className="font-display text-lg font-medium leading-snug">{weeklyPrimary.title}</p>
              <Progress size="md" value={weeklyPercent} label="Weekly challenge progress" />
              <p className="text-xs text-muted-foreground tabular-nums">
                {Math.min(progress.weeklyXp, weeklyPrimary.target)} of {weeklyPrimary.target} XP earned
              </p>
            </Card>
          </button>

          {/* Study alarm */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-orange-100 flex items-center justify-center shrink-0">
                  <ModernAlarmIcon size={22} />
                </div>
                <div className="min-w-0">
                  <h3 className="font-display text-base font-medium leading-tight">Study alarm</h3>
                  <p className="text-xs text-muted-foreground truncate">
                    {alarm.enabled
                      ? `${alarmPlan.title} · ${formatAlarmTimeDisplay(alarm.time)}`
                      : 'Choose a consistency plan'}
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                variant={alarm.enabled ? 'outline' : 'default'}
                className="shrink-0"
                onClick={() => {
                  playTapSound();
                  onOpenAlarm();
                }}
              >
                {alarm.enabled ? 'Edit' : 'Set alarm'}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {alarm.enabled
                ? `Rings on ${alarm.daysOfWeek.length} ${alarm.daysOfWeek.length === 1 ? 'day' : 'days'} a week, right on time.`
                : 'Pick a time that suits you and keep a steady weekly rhythm.'}
            </p>
          </Card>
        </motion.aside>
      </div>

      {/* Daily Scripture */}
      <Card className="p-5 sm:p-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          <div className="lg:col-span-7 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
                <ModernScrollIcon size={18} />
                <span className="text-foreground">Daily Scripture</span>
                <span aria-hidden="true">·</span>
                <span>{dailyScripture.theme}</span>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={<ModernShareIcon size={15} />}
                  onClick={() => {
                    playTapSound();
                    onOpenVerseBanner({
                      text: dailyScripture.text,
                      reference: dailyScripture.reference,
                      versionCode: 'WEB',
                    });
                  }}
                >
                  Share verse
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    playTapSound();
                    onOpenBibles();
                  }}
                >
                  Versions
                </Button>
              </div>
            </div>

            <figure className="space-y-4">
              <blockquote className="font-display text-2xl sm:text-4xl font-normal leading-[1.25] tracking-tight text-balance">
                “{dailyScripture.text}”
              </blockquote>
              <figcaption className="text-sm font-semibold text-gold-deep tracking-wide">
                {dailyScripture.reference}
              </figcaption>
            </figure>

            <p className="text-base text-muted-foreground leading-relaxed max-w-2xl">
              {dailyScripture.reflection}
            </p>

            {/* Audio narration (Gemini TTS) */}
            <div className="rounded-2xl bg-muted/70 p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Button
                    disabled={audioStatus === 'loading'}
                    loading={audioStatus === 'loading'}
                    onClick={handleToggleNarration}
                    className="flex-1 sm:flex-initial"
                    leftIcon={
                      audioStatus === 'playing' ? (
                        <Pause />
                      ) : (
                        <Play className="fill-current" />
                      )
                    }
                  >
                    {narrationLabel}
                  </Button>
                  {audioRef.current && (
                    <Button
                      size="icon"
                      variant="outline"
                      aria-label="Restart narration"
                      title="Restart narration"
                      onClick={handleRestartNarration}
                    >
                      <RotateCcw />
                    </Button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1.5 text-foreground">
                    <ModernAudioIcon size={18} />
                    <select
                      aria-label="Narrator voice"
                      value={ttsVoice}
                      onChange={(e) => {
                        setTtsVoice(e.target.value as 'Kore' | 'Zephyr' | 'Charon');
                        resetLoadedAudio();
                      }}
                      className="h-9 rounded-[var(--primitive-radius-control)] bg-background border border-border-strong/60 px-2.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-emerald-600"
                    >
                      <option value="Kore">Warm (Kore)</option>
                      <option value="Zephyr">Clear (Zephyr)</option>
                      <option value="Charon">Deep (Charon)</option>
                    </select>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      playTapSound();
                      setTtsIncludeReflection((v) => !v);
                      resetLoadedAudio();
                    }}
                  >
                    {ttsIncludeReflection ? 'Verse and reflection' : 'Verse only'}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="tabular-nums"
                    onClick={() => {
                      playTapSound();
                      const nextSpeed = ttsSpeed === 1 ? 1.15 : ttsSpeed === 1.15 ? 0.9 : 1;
                      setTtsSpeed(nextSpeed);
                      if (audioRef.current) audioRef.current.playbackRate = nextSpeed;
                    }}
                  >
                    {ttsSpeed}x
                  </Button>
                </div>
              </div>

              {(audioStatus === 'playing' || audioStatus === 'paused' || ttsProgress > 0) && (
                <Progress size="sm" value={ttsProgress} label="Narration progress" />
              )}
              {ttsError && <p className="text-xs font-medium text-red-700">{ttsError}</p>}
            </div>
          </div>

          {/* Reflection check-in */}
          <div className="lg:col-span-5 rounded-3xl bg-muted/70 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-lg font-medium">Reflection check-in</span>
              <Badge variant={hasClaimedDailyToday ? 'success' : 'brand'} size="sm" radius="pill">
                {hasClaimedDailyToday ? 'Done today' : '+15 XP'}
              </Badge>
            </div>

            <p className="text-sm font-medium leading-relaxed">{dailyScripture.quickQuestion.prompt}</p>

            <div className="space-y-2">
              {dailyScripture.quickQuestion.options.map((opt, idx) => {
                const isSelected = selectedDailyOption === idx;
                const showCorrect = dailyResult && idx === dailyScripture.quickQuestion.correctIndex;
                const showWrong = dailyResult && !dailyResult.correct && isSelected;

                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={hasClaimedDailyToday && dailyResult?.correct}
                    onClick={() => {
                      playTapSound();
                      setSelectedDailyOption(idx);
                      setDailyResult(null);
                    }}
                    className={`w-full min-h-[48px] px-4 py-2.5 rounded-2xl text-left text-sm font-medium border transition-all cursor-pointer ${
                      showCorrect
                        ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                        : showWrong
                          ? 'bg-red-50 border-red-500 text-red-800'
                          : isSelected
                            ? 'bg-background border-emerald-700 ring-2 ring-emerald-700/25'
                            : 'bg-background border-border hover:border-border-strong'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {dailyResult && (
              <div
                className={`rounded-2xl p-3.5 text-sm leading-relaxed ${
                  dailyResult.correct ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-800'
                }`}
              >
                <p className="font-semibold mb-0.5">
                  {dailyResult.correct
                    ? dailyResult.alreadyClaimed
                      ? 'Correct. You already earned today’s Daily Scripture XP.'
                      : `Well read. +${dailyResult.xpAwarded} XP earned.`
                    : 'Not quite. Try again.'}
                </p>
                <p>{dailyResult.explanation}</p>
              </div>
            )}

            <Button
              size="lg"
              className="w-full"
              disabled={selectedDailyOption === null || checkingDaily}
              loading={checkingDaily}
              leftIcon={<ModernSparklesIcon size={18} />}
              onClick={handleCheckDaily}
            >
              {checkingDaily ? 'Checking…' : 'Check reflection'}
            </Button>
          </div>
        </div>
      </Card>

      {/* All learning journeys */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <h2 className="font-display text-2xl sm:text-3xl font-medium tracking-tight">
            All learning journeys
          </h2>
          <Button variant="link" onClick={onOpenJourneys}>
            Open learning map
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {JOURNEYS.map((journey) => {
            const lessons = journey.units.flatMap((u) => u.lessons);
            const done = lessons.filter((l) => progress.completedLessonIds.includes(l.id)).length;
            const pct = Math.round((done / lessons.length) * 100);
            const isCurrent = journey.id === activeJourney.id;

            return (
              <button
                key={journey.id}
                type="button"
                onClick={() => {
                  playTapSound();
                  onStartLesson(getNextLessonForJourney(journey, progress.completedLessonIds).id);
                }}
                className="group block text-left cursor-pointer"
              >
                <Card
                  interactive
                  className={`h-full flex flex-col ${isCurrent ? 'ring-2 ring-emerald-700/40' : ''}`}
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
                    <img
                      src={journey.coverImage}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
                    />
                    {isCurrent && (
                      <span className="absolute top-3 left-3 rounded-full bg-white/90 text-emerald-800 text-[11px] font-semibold px-2.5 py-1">
                        In progress
                      </span>
                    )}
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-xs text-muted-foreground tabular-nums">
                        {done} of {lessons.length} lessons
                      </div>
                      <h3 className="font-display text-lg font-medium leading-snug">{journey.title}</h3>
                      <p className="text-xs text-muted-foreground line-clamp-2">{journey.subtitle}</p>
                    </div>
                    <Progress size="sm" value={Math.max(3, pct)} label={`${journey.title} progress`} />
                  </div>
                </Card>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
