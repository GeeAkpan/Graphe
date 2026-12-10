import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type { UserProgress } from '../../services/progressService';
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
import {
  ModernAlarmIcon,
  ModernAudioIcon,
  ModernCompassIcon,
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
  onStartLesson: (lessonId: string) => void;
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
  onStartLesson,
  onOpenJourneys,
  onOpenChallenges,
  onUpdateGoal,
  onClaimDailyScripture,
  onOpenBibleGoals,
  onOpenShare,
  onOpenAlarm,
  onOpenBibles,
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

  return (
    <div className="space-y-5 sm:space-y-6 pb-8">
      {/* Mobile Quick Stats Bar (visible < 640px since top bar keeps header minimal) */}
      <div className="sm:hidden grid grid-cols-3 gap-2">
        <div className="rounded-2xl bg-[#FCF9F2] border border-[#173D2D]/12 px-3 py-2.5 flex items-center gap-2">
          <ModernStreakIcon size={20} />
          <div className="min-w-0">
            <div className="font-display text-sm font-extrabold text-[#173D2D] tabular-nums leading-tight">
              <AnimatedNumber value={progress.currentStreak} />d
            </div>
            <div className="text-[10px] font-semibold text-[#252A26]/65 truncate">Streak</div>
          </div>
        </div>
        <div className="rounded-2xl bg-[#FCF9F2] border border-[#173D2D]/12 px-3 py-2.5 flex items-center gap-2">
          <ModernXpIcon size={20} />
          <div className="min-w-0">
            <div className="font-display text-sm font-extrabold text-[#173D2D] tabular-nums leading-tight">
              <AnimatedNumber value={progress.totalXp} />
            </div>
            <div className="text-[10px] font-semibold text-[#252A26]/65 truncate">Total XP</div>
          </div>
        </div>
        <div className="rounded-2xl bg-[#FCF9F2] border border-[#173D2D]/12 px-3 py-2.5 flex items-center gap-2">
          <ModernTargetIcon size={20} />
          <div className="min-w-0">
            <div className="font-display text-sm font-extrabold text-[#1E7F4F] tabular-nums leading-tight">
              {progress.todayXp}/{progress.dailyGoalXp}
            </div>
            <div className="text-[10px] font-semibold text-[#252A26]/65 truncate">Today XP</div>
          </div>
        </div>
      </div>

      {/* Hero Row: Greeting + Active Journey + Start Learning */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
        {/* Main Action Card */}
        <motion.section
          initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="lg:col-span-8 rounded-3xl bg-[#FCF9F2] border border-[#173D2D]/12 shadow-sm overflow-hidden flex flex-col justify-between"
        >
          <div className="p-4 sm:p-8 space-y-5 sm:space-y-6">
            {/* Greeting + Interactive Mascot */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#173D2D]/70">
                  <span>Level {levelInfo.level} · {levelInfo.title}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{progress.totalXp.toLocaleString()} Total XP</span>
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#173D2D] tracking-tight text-balance">
                  {timeGreeting}, {firstName}
                </h1>
              </div>

              <FolioMascot
                mood={folioMood}
                size="sm"
                message={
                  (progress.bibleGoals?.length ?? 0) === 0
                    ? 'What are your Bible goals? Share what you hope to learn so I can guide your journey.'
                    : progress.completedLessonIds.length === 0
                      ? 'Welcome! Tap Start Learning to open your first interactive lesson.'
                      : FOLIO_MESSAGES[folioTipIndex]
                }
                onClick={() => {
                  playTapSound();
                  setFolioTipIndex((prev) => (prev + 1) % FOLIO_MESSAGES.length);
                }}
              />
            </div>

            {/* Bible Goals & 5-Category Structured Plan */}
            {(progress.bibleGoals?.length ?? 0) === 0 && (progress.booksRead?.length ?? 0) === 0 ? (
              <div className="rounded-2xl bg-[#DCE5D9]/65 border border-[#173D2D]/15 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <h2 className="font-display text-sm font-extrabold text-[#173D2D]">
                    What are your Bible goals & books you’ve read?
                  </h2>
                  <p className="text-xs text-[#252A26]/75">
                    Tell us which books you’ve read across 5 Bible categories so GRAPHĒ structures your goals.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    onOpenBibleGoals();
                  }}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#173D2D] hover:bg-[#235741] text-[#F5F0E5] font-display text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  Personalize Goals
                </button>
              </div>
            ) : (() => {
              const plan = structureStudyGoals(
                progress.bibleGoals ?? [],
                progress.booksRead ?? [],
                progress.dailyGoalXp,
              );
              return (
                <div className="rounded-2xl bg-[#F5F0E5] border border-[#173D2D]/12 p-4 sm:p-5 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-display text-xs font-extrabold text-[#173D2D]">
                        Your Structured Bible Plan
                      </span>
                      <p className="text-xs text-[#252A26]/80 mt-0.5">{plan.focusSummary}</p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          playTapSound();
                          onOpenShare();
                        }}
                        className="text-xs font-bold text-[#173D2D] inline-flex items-center gap-1.5 hover:underline cursor-pointer"
                      >
                        <ModernShareIcon size={16} />
                        <span>Share</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playTapSound();
                          onOpenBibleGoals();
                        }}
                        className="text-xs font-bold text-[#173D2D] hover:underline cursor-pointer"
                      >
                        Edit Goals & Books
                      </button>
                    </div>
                  </div>

                  {/* 5 Category Coverage Bars */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {plan.categoryCoverage.map((cat, idx) => (
                      <div
                        key={cat.categoryId}
                        className={`rounded-xl bg-[#FCF9F2] border border-[#173D2D]/10 px-2.5 py-2 space-y-1 ${
                          idx === 4 ? 'col-span-2 sm:col-span-1' : ''
                        }`}
                      >
                        <div className="text-[11px] font-bold text-[#173D2D] truncate">
                          {cat.title.replace(/^\d+\.\s*/, '')}
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-[#DCE5D9] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#1E7F4F]"
                            style={{ width: `${Math.max(4, cat.percent)}%` }}
                          />
                        </div>
                        <div className="text-[10px] font-semibold text-[#252A26]/65 tabular-nums">
                          {cat.readCount}/{cat.totalCount} books
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* Active Journey Spotlight + Primary CTA */}
            <div className="rounded-2xl bg-[#173D2D] text-[#F5F0E5] p-4 sm:p-6 flex flex-col sm:flex-row gap-4 sm:gap-5 items-stretch">
              <div className="w-full sm:w-44 h-40 sm:h-auto rounded-xl overflow-hidden bg-[#0F2B1F] shrink-0 relative">
                <img
                  src={activeJourney.coverImage}
                  alt={activeJourney.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#DCE5D9]">
                    <span>Current Journey · {completedInJourney}/{journeyLessons.length} completed</span>
                    <span className="font-bold text-[#C5A46D] tabular-nums">{journeyPercent}%</span>
                  </div>
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight">
                    {activeJourney.title}
                  </h2>
                  <p className="text-sm text-[#DCE5D9]/90 leading-relaxed">
                    Up next: <span className="font-semibold text-white">{nextLesson.title}</span> — {nextLesson.subtitle}
                  </p>
                  <div className="w-full h-2.5 rounded-full bg-[#0F2B1F] overflow-hidden mt-2">
                    <motion.div
                      className="h-full rounded-full bg-[#C5A46D]"
                      initial={prefersReducedMotion ? false : { width: 0 }}
                      animate={{ width: `${Math.max(6, journeyPercent)}%` }}
                      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      onStartLesson(nextLesson.id);
                    }}
                    className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-2xl bg-[#C5A46D] hover:bg-[#D2B37E] active:translate-y-0.5 text-[#173D2D] font-display font-extrabold text-base border-b-4 border-[#97763E] inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
                  >
                    <span>
                      {progress.completedLessonIds.includes(nextLesson.id)
                        ? 'Practice Lesson'
                        : 'Start Learning'}
                    </span>
                    <ArrowRight className="w-5 h-5" />
                  </button>

                  <div className="grid grid-cols-2 sm:flex items-center gap-2.5 sm:gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound();
                        onOpenJourneys();
                      }}
                      className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-[#235741] hover:bg-[#2B684E] text-[#F5F0E5] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <ModernCompassIcon size={18} />
                      <span>View Path</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        playTapSound();
                        onOpenShare();
                      }}
                      className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-[#0F2B1F] hover:bg-[#1E4C38] text-[#F5F0E5] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <ModernShareIcon size={18} />
                      <span>Share</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {!isSignedIn && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-[#DCE5D9]/55 border border-[#173D2D]/12 px-4 py-3">
                <p className="text-sm text-[#252A26]">
                  Playing in preview mode. Sign in with Google to save your XP, streaks, and achievements across devices.
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#173D2D] hover:bg-[#235741] text-[#F5F0E5] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  Sign in with Google
                </button>
              </div>
            )}
          </div>
        </motion.section>

        {/* Right Column: Streak, Daily Goal, Weekly Progress */}
        <motion.aside
          initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: 0.05 }}
          className="lg:col-span-4 flex flex-col gap-4"
        >
          {/* Daily Streak + Weekly Rhythm */}
          <div className="rounded-3xl bg-[#FCF9F2] border border-[#173D2D]/12 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#FCEEE4] flex items-center justify-center shrink-0">
                  <ModernStreakIcon size={26} />
                </div>
                <div>
                  <p className="font-display text-xl font-extrabold text-[#173D2D] tabular-nums">
                    <AnimatedNumber value={progress.currentStreak} /> Day Streak
                  </p>
                  <p className="text-xs text-[#252A26]/70 tabular-nums">
                    Best: {progress.longestStreak} {progress.longestStreak === 1 ? 'day' : 'days'}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="font-display text-sm font-bold text-[#A68449] tabular-nums">
                  +<AnimatedNumber value={progress.weeklyXp} /> XP
                </span>
                <p className="text-[11px] text-[#252A26]/65">This week</p>
              </div>
            </div>

            {/* 7-day Rhythm Strip */}
            <div className="grid grid-cols-7 gap-1.5 pt-1">
              {weekDays.map((label, idx) => {
                const isToday = idx === todayMondayIndex;
                const activeToday = isToday && progress.todayXp > 0;
                const activePrior =
                  idx < todayMondayIndex &&
                  progress.currentStreak > todayMondayIndex - idx;
                const lit = activeToday || activePrior;

                return (
                  <div key={`${label}-${idx}`} className="flex flex-col items-center gap-1.5">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold transition-colors ${
                        lit
                          ? 'bg-[#D96B27] text-white shadow-xs'
                          : isToday
                            ? 'bg-[#F5F0E5] border-2 border-dashed border-[#D96B27]/60 text-[#D96B27]'
                            : 'bg-[#DCE5D9]/50 text-[#252A26]/45'
                      }`}
                    >
                      {lit ? <ModernStreakIcon size={18} /> : label}
                    </div>
                    <span className={`text-[11px] font-semibold ${isToday ? 'text-[#173D2D]' : 'text-[#252A26]/60'}`}>
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Daily Learning Goal */}
          <div className="rounded-3xl bg-[#FCF9F2] border border-[#173D2D]/12 p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#E5F4EC] flex items-center justify-center">
                  <ModernTargetIcon size={22} />
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-[#173D2D]">Daily Goal</h3>
                  <p className="text-xs text-[#252A26]/70 tabular-nums">
                    {progress.todayXp} / {progress.dailyGoalXp} XP today
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingGoal((v) => !v)}
                className="text-xs font-bold text-[#173D2D] hover:underline cursor-pointer px-2 py-1"
              >
                {editingGoal ? 'Done' : 'Adjust'}
              </button>
            </div>

            <div className="w-full h-3 rounded-full bg-[#DCE5D9] overflow-hidden">
              <motion.div
                className={`h-full rounded-full ${dailyGoalMet ? 'bg-[#1E7F4F]' : 'bg-[#173D2D]'}`}
                initial={prefersReducedMotion ? false : { width: 0 }}
                animate={{ width: `${dailyGoalProgress}%` }}
                transition={{ duration: 0.45 }}
              />
            </div>

            {dailyGoalMet ? (
              <p className="text-xs font-semibold text-[#1E7F4F] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                Daily goal complete! Wonderful consistency.
              </p>
            ) : (
              <p className="text-xs text-[#252A26]/70 tabular-nums">
                {Math.max(0, progress.dailyGoalXp - progress.todayXp)} XP left to reach today’s goal.
              </p>
            )}

            {editingGoal && (
              <div className="grid grid-cols-3 gap-2 pt-1">
                {[30, 50, 80].map((goal) => (
                  <button
                    key={goal}
                    type="button"
                    onClick={() => {
                      playTapSound();
                      onUpdateGoal(goal);
                      setEditingGoal(false);
                    }}
                    className={`min-h-[40px] rounded-xl text-xs font-bold border transition-colors cursor-pointer tabular-nums ${
                      progress.dailyGoalXp === goal
                        ? 'bg-[#173D2D] text-[#F5F0E5] border-[#173D2D]'
                        : 'bg-[#F5F0E5] text-[#173D2D] border-[#173D2D]/15 hover:border-[#173D2D]/40'
                    }`}
                  >
                    {goal} XP
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Weekly Challenge Quick Card */}
          <button
            type="button"
            onClick={onOpenChallenges}
            className="rounded-3xl bg-[#FCF9F2] border border-[#173D2D]/12 hover:border-[#C5A46D] p-5 shadow-sm text-left transition-colors cursor-pointer space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#A68449]">
                <ModernTrophyIcon size={18} />
                <span>Weekly Challenge</span>
              </div>
              <span className="text-xs font-bold text-[#173D2D] tabular-nums">+{weeklyPrimary.xpReward} XP</span>
            </div>
            <p className="font-display text-sm font-bold text-[#173D2D]">{weeklyPrimary.title}</p>
            <div className="w-full h-2 rounded-full bg-[#DCE5D9] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#C5A46D] transition-all"
                style={{ width: `${weeklyPercent}%` }}
              />
            </div>
            <p className="text-xs text-[#252A26]/70 tabular-nums">
              {Math.min(progress.weeklyXp, weeklyPrimary.target)} / {weeklyPrimary.target} XP earned
            </p>
          </button>

          {/* Consistency Plan & Study Alarm Card */}
          {(() => {
            const alarm = progress.studyAlarm ?? DEFAULT_STUDY_ALARM;
            const plan = CONSISTENCY_PLANS.find((p) => p.id === alarm.planId) ?? CONSISTENCY_PLANS[0];
            return (
              <div className="rounded-3xl bg-[#FCF9F2] border border-[#173D2D]/12 p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#FCEEE4] flex items-center justify-center shrink-0">
                      <ModernAlarmIcon size={22} />
                    </div>
                    <div>
                      <h3 className="font-display text-sm font-bold text-[#173D2D]">
                        Study Alarm
                      </h3>
                      <p className="text-xs text-[#252A26]/70">
                        {alarm.enabled
                          ? `${plan.title} · ${formatAlarmTimeDisplay(alarm.time)}`
                          : 'Choose a consistency plan'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      onOpenAlarm();
                    }}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#173D2D] hover:bg-[#235741] text-[#F5F0E5] text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
                  >
                    {alarm.enabled ? 'Edit' : 'Set Alarm'}
                  </button>
                </div>
                <p className="text-xs text-[#252A26]/75 leading-relaxed">
                  {alarm.enabled
                    ? `Scheduled on ${alarm.daysOfWeek.length} ${alarm.daysOfWeek.length === 1 ? 'day' : 'days'}/week — rings right on time.`
                    : 'Set an alarm for your preferred time and stay consistent each week.'}
                </p>
              </div>
            );
          })()}
        </motion.aside>
      </div>

      {/* Daily Scripture Reading & Quick Check-In (Calm, distraction-free typography) */}
      <section className="rounded-3xl bg-[#FCF9F2] border border-[#173D2D]/12 p-4 sm:p-8 shadow-sm">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs font-semibold text-[#173D2D]/70">
                <ModernScrollIcon size={18} />
                <span>Daily Scripture</span>
                <span aria-hidden="true">·</span>
                <span>{dailyScripture.reference}</span>
                <span aria-hidden="true">·</span>
                <span>{dailyScripture.theme}</span>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    onOpenVerseBanner({
                      text: dailyScripture.text,
                      reference: dailyScripture.reference,
                      versionCode: 'WEB',
                    });
                  }}
                  className="min-h-[36px] text-xs font-bold text-[#173D2D] inline-flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <ModernShareIcon size={15} />
                  <span>Share Verse Banner</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    onOpenBibles();
                  }}
                  className="min-h-[36px] text-xs font-bold text-[#173D2D] hover:underline cursor-pointer"
                >
                  Bible Versions
                </button>
              </div>
            </div>

            <blockquote className="font-display text-xl sm:text-2xl font-bold text-[#173D2D] leading-snug">
              “{dailyScripture.text}”
            </blockquote>

            <p className="text-sm sm:text-base text-[#252A26]/85 leading-relaxed max-w-2xl">
              {dailyScripture.reflection}
            </p>

            {/* Audio Narration Bar (Gemini TTS) */}
            <div className="rounded-2xl bg-[#F5F0E5] border border-[#173D2D]/12 p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 w-full sm:w-auto">
                  <button
                    type="button"
                    disabled={audioStatus === 'loading'}
                    onClick={handleToggleNarration}
                    className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-xl bg-[#173D2D] hover:bg-[#235741] disabled:opacity-60 text-[#F5F0E5] font-display text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    {audioStatus === 'playing' ? (
                      <Pause className="w-4 h-4 text-[#C5A46D]" />
                    ) : (
                      <Play className="w-4 h-4 text-[#C5A46D] fill-current" />
                    )}
                    <span>
                      {audioStatus === 'loading'
                        ? 'Preparing Narration...'
                        : audioStatus === 'playing'
                          ? 'Pause Audio'
                          : audioStatus === 'paused'
                            ? 'Resume Audio'
                            : 'Listen Aloud'}
                    </span>
                  </button>

                  {audioRef.current && (
                    <button
                      type="button"
                      onClick={handleRestartNarration}
                      aria-label="Restart narration"
                      title="Restart narration"
                      className="w-11 h-11 rounded-xl bg-[#FCF9F2] border border-[#173D2D]/15 hover:border-[#173D2D]/40 flex items-center justify-center text-[#173D2D] cursor-pointer shrink-0"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Voice, Scope & Speed Controls */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <div className="inline-flex items-center gap-1.5 text-[#173D2D] font-bold">
                    <ModernAudioIcon size={18} />
                    <select
                      aria-label="Narrator voice"
                      value={ttsVoice}
                      onChange={(e) => {
                        setTtsVoice(e.target.value as 'Kore' | 'Zephyr' | 'Charon');
                        resetLoadedAudio();
                      }}
                      className="min-h-[40px] rounded-lg bg-[#FCF9F2] border border-[#173D2D]/15 px-2.5 text-xs font-bold text-[#173D2D]"
                    >
                      <option value="Kore">Warm (Kore)</option>
                      <option value="Zephyr">Clear (Zephyr)</option>
                      <option value="Charon">Deep (Charon)</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      setTtsIncludeReflection((v) => !v);
                      resetLoadedAudio();
                    }}
                    className="min-h-[40px] px-3 rounded-lg bg-[#FCF9F2] border border-[#173D2D]/15 hover:border-[#173D2D]/40 font-bold text-[#173D2D] cursor-pointer"
                  >
                    {ttsIncludeReflection ? 'Verse + Reflection' : 'Verse Only'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      const nextSpeed = ttsSpeed === 1 ? 1.15 : ttsSpeed === 1.15 ? 0.9 : 1;
                      setTtsSpeed(nextSpeed);
                      if (audioRef.current) audioRef.current.playbackRate = nextSpeed;
                    }}
                    className="min-h-[40px] px-3 rounded-lg bg-[#FCF9F2] border border-[#173D2D]/15 hover:border-[#173D2D]/40 font-bold text-[#173D2D] tabular-nums cursor-pointer"
                  >
                    {ttsSpeed}x
                  </button>
                </div>
              </div>

              {(audioStatus === 'playing' || audioStatus === 'paused' || ttsProgress > 0) && (
                <div className="w-full h-1.5 rounded-full bg-[#DCE5D9] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#1E7F4F] transition-all duration-150"
                    style={{ width: `${ttsProgress}%` }}
                  />
                </div>
              )}

              {ttsError && (
                <p className="text-xs font-semibold text-[#C63D3D]">{ttsError}</p>
              )}
            </div>
          </div>

          {/* Interactive Reflection Check-in */}
          <div className="lg:col-span-5 rounded-2xl bg-[#F5F0E5] border border-[#173D2D]/10 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-sm font-bold text-[#173D2D]">
                Reflection Check-in
              </span>
              <span className="text-xs font-bold text-[#1E7F4F] inline-flex items-center gap-1 tabular-nums">
                <ModernXpIcon size={16} />
                {hasClaimedDailyToday ? 'Completed today' : '+15 XP'}
              </span>
            </div>

            <p className="text-sm font-medium text-[#252A26]">
              {dailyScripture.quickQuestion.prompt}
            </p>

            <div className="space-y-2">
              {dailyScripture.quickQuestion.options.map((opt, idx) => {
                const isSelected = selectedDailyOption === idx;
                const showCorrect =
                  dailyResult && idx === dailyScripture.quickQuestion.correctIndex;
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
                    className={`w-full min-h-[44px] px-4 py-2.5 rounded-xl text-left text-sm font-medium border transition-all cursor-pointer ${
                      showCorrect
                        ? 'bg-[#E5F4EC] border-[#1E7F4F] text-[#173D2D]'
                        : showWrong
                          ? 'bg-[#FBEAEA] border-[#C63D3D] text-[#C63D3D]'
                          : isSelected
                            ? 'bg-[#173D2D] border-[#173D2D] text-[#F5F0E5]'
                            : 'bg-[#FCF9F2] border-[#173D2D]/15 text-[#252A26] hover:border-[#173D2D]/40'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {dailyResult && (
              <div
                className={`rounded-xl p-3 text-xs leading-relaxed ${
                  dailyResult.correct
                    ? 'bg-[#E5F4EC] text-[#173D2D]'
                    : 'bg-[#FBEAEA] text-[#9E2A2A]'
                }`}
              >
                <p className="font-bold mb-0.5">
                  {dailyResult.correct
                    ? dailyResult.alreadyClaimed
                      ? 'Correct! You already earned today’s Daily Scripture XP.'
                      : `Well read! +${dailyResult.xpAwarded} XP earned.`
                    : 'Not quite — try again!'}
                </p>
                <p>{dailyResult.explanation}</p>
              </div>
            )}

            <button
              type="button"
              disabled={selectedDailyOption === null || checkingDaily}
              onClick={handleCheckDaily}
              className="w-full min-h-[44px] rounded-xl bg-[#173D2D] hover:bg-[#235741] disabled:opacity-45 disabled:cursor-not-allowed text-[#F5F0E5] font-display font-bold text-sm border-b-4 border-[#0F2B1F] transition-all cursor-pointer inline-flex items-center justify-center gap-2"
            >
              <ModernSparklesIcon size={18} />
              <span>{checkingDaily ? 'Checking...' : 'Check Reflection'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Explore All Learning Journeys Strip */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-xl font-extrabold text-[#173D2D]">
            All Learning Journeys
          </h2>
          <button
            type="button"
            onClick={onOpenJourneys}
            className="text-sm font-bold text-[#173D2D] hover:underline cursor-pointer whitespace-nowrap"
          >
            Open Learning Map
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {JOURNEYS.map((journey) => {
            const lessons = journey.units.flatMap((u) => u.lessons);
            const done = lessons.filter((l) =>
              progress.completedLessonIds.includes(l.id),
            ).length;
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
                className={`group text-left rounded-2xl bg-[#FCF9F2] border transition-all overflow-hidden shadow-sm hover:-translate-y-0.5 cursor-pointer flex flex-col ${
                  isCurrent ? 'border-[#173D2D] ring-1 ring-[#173D2D]/20' : 'border-[#173D2D]/12 hover:border-[#173D2D]/35'
                }`}
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#DCE5D9]/40">
                  <img
                    src={journey.coverImage}
                    alt={journey.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-xs text-[#252A26]/65 mb-1 tabular-nums">
                      {done}/{lessons.length} lessons · {pct}%
                    </div>
                    <h3 className="font-display text-base font-bold text-[#173D2D]">
                      {journey.title}
                    </h3>
                    <p className="text-xs text-[#252A26]/75 mt-1 line-clamp-2">
                      {journey.subtitle}
                    </p>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#DCE5D9] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#173D2D]"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
