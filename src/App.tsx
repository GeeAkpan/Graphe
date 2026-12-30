import { Component, type ErrorInfo, type ReactNode, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  LogIn,
  LogOut,
} from 'lucide-react';
import { MotionConfig } from 'motion/react';
import { GrapheLogo } from './components/brand/GrapheLogo';
import { Button } from '@/components/wensity/button';
import { BibleLibraryView } from './components/bible/BibleLibraryView';
import { AnimatedNumber } from './components/common/AnimatedNumber';
import { OfflineIndicator } from './components/common/OfflineIndicator';
import { PWAInstallButton } from './components/common/PWAInstallButton';
import { HomeDashboard } from './components/dashboard/HomeDashboard';
import {
  ModernAlarmIcon,
  ModernBookIcon,
  ModernCompassIcon,
  ModernHomeIcon,
  ModernStreakIcon,
  ModernUsersIcon,
  ModernXpIcon,
} from './components/icons/GrapheIcons';
import {
  LessonEngine,
  type LessonCompletionPayload,
} from './components/lesson/LessonEngine';
import { LearningMapView } from './components/map/LearningMapView';
import { ScriptureMemoryPractice } from './components/memory/ScriptureMemoryPractice';
import { AlarmRingingModal } from './components/modals/AlarmRingingModal';
import { AskGrapheDrawer, type AskGraphePayload } from './components/modals/AskGrapheDrawer';
import { BibleGoalsModal } from './components/modals/BibleGoalsModal';
import { CelebrationModal, type CelebrationPayload } from './components/modals/CelebrationModal';
import { ShareProgressModal } from './components/modals/ShareProgressModal';
import { StudyAlarmModal } from './components/modals/StudyAlarmModal';
import { VerseBannerModal, type VerseBannerPayload } from './components/modals/VerseBannerModal';
import {
  ProfileWorkspaceView,
  type ProfileSubTab,
} from './components/profile/ProfileWorkspaceView';
import { auth, googleProvider, testFirestoreConnection } from './lib/firebase';
import {
  deleteJournalEntry,
  loadLocalJournalEntries,
  loadUserJournalEntries,
  saveJournalEntry,
  type JournalEntry,
} from './services/journalService';
import {
  getDueMemoryCards,
  gradeMemoryCard,
  loadMemoryCards,
  removeMemoryCard,
  upsertMemoryCard,
  type MemoryCard,
} from './services/memoryService';
import {
  createGuestProgress,
  evaluateDateRollover,
  getLocalDateKey,
  getWeekStartKey,
  loadOrCreateUserProgress,
  persistRewardedActivity,
  saveGuestBibleGoals,
  saveGuestBooksRead,
  saveGuestProgress,
  saveGuestStudyAlarm,
  updateUserPreferences,
  type StreakRolloverNotice,
  type UserProgress,
} from './services/progressService';
import {
  loadGuestVerseAnnotations,
  loadVerseAnnotations,
  upsertVerseAnnotation,
} from './services/verseAnnotationService';
import { parseScriptureReference } from './shared/bibleCanon';
import type { BibleVersionId } from './shared/bibleVersions';
import {
  DEFAULT_STUDY_ALARM,
  JOURNEYS,
  getJourneyById,
  getLessonById,
  getNextLessonForJourney,
  type StudyAlarmConfig,
} from './shared/curriculum';
import type { HighlightColor, VerseAnnotation } from './shared/verseAnnotations';
import { playTapSound } from './utils/sound';

type AppTab = 'home' | 'map' | 'bibles' | 'profile';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('GRAPHĒ ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F5F0E5] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-3xl bg-[#FCF9F2] border border-[#173D2D]/15 p-7 text-center space-y-4 shadow-sm">
            <h1 className="font-display text-xl font-extrabold text-[#173D2D]">
              Something interrupted your study
            </h1>
            <p className="text-sm text-[#252A26]/75">
              Please reload to restore your progress cleanly.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#173D2D] text-[#F5F0E5] font-display font-bold text-sm cursor-pointer"
            >
              Reload GRAPHĒ
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function GrapheApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [initialGuestEval] = useState(() => evaluateDateRollover(createGuestProgress()));
  const [progress, setProgress] = useState<UserProgress>(() => initialGuestEval.normalized);
  const [rolloverNotice, setRolloverNotice] = useState<StreakRolloverNotice | null>(
    () => initialGuestEval.notice,
  );
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>(() =>
    loadLocalJournalEntries(),
  );
  const [memoryCards, setMemoryCards] = useState<MemoryCard[]>(() => loadMemoryCards());
  const [activeMemorySession, setActiveMemorySession] = useState<MemoryCard[] | null>(null);
  const [askGraphePassage, setAskGraphePassage] = useState<AskGraphePayload | null>(null);
  const [profileSubTab, setProfileSubTab] = useState<ProfileSubTab>('journal');
  const [bibleJumpTarget, setBibleJumpTarget] = useState<{
    bookId: string;
    chapter: number;
    verse?: number;
    nonce: number;
  } | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [celebration, setCelebration] = useState<CelebrationPayload | null>(null);
  const [goalsModalOpen, setGoalsModalOpen] = useState(false);
  const [shareModalState, setShareModalState] = useState<{ open: boolean; headline?: string }>({
    open: false,
  });
  const [alarmModalOpen, setAlarmModalOpen] = useState(false);
  const [ringingAlarm, setRingingAlarm] = useState<StudyAlarmConfig | null>(null);
  const [verseBannerState, setVerseBannerState] = useState<VerseBannerPayload | null>(null);
  const [verseAnnotations, setVerseAnnotations] = useState<Record<string, VerseAnnotation>>(() =>
    loadGuestVerseAnnotations(),
  );
  const [snoozeUntilMs, setSnoozeUntilMs] = useState<number | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const lastTriggeredAlarmMinuteRef = useRef<string>(
    typeof window !== 'undefined'
      ? window.localStorage.getItem('graphe_last_alarm_minute') || ''
      : '',
  );

  const todayDateKey = getLocalDateKey();

  useEffect(() => {
    testFirestoreConnection();
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          const [loadedResult, loadedAnnotations, loadedJournal] = await Promise.all([
            loadOrCreateUserProgress(firebaseUser),
            loadVerseAnnotations(firebaseUser.uid),
            loadUserJournalEntries(firebaseUser.uid),
          ]);
          setProgress(loadedResult.progress);
          setRolloverNotice(loadedResult.rolloverNotice);
          setVerseAnnotations(loadedAnnotations);
          setJournalEntries(loadedJournal);
          setAuthNotice(null);
        } catch (err) {
          console.error('Failed loading user progress:', err);
        }
      } else {
        const evaluated = evaluateDateRollover(createGuestProgress());
        setProgress(evaluated.normalized);
        setRolloverNotice(evaluated.notice);
        setVerseAnnotations(loadGuestVerseAnnotations());
        setJournalEntries(loadLocalJournalEntries());
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Study Alarm Scheduler: rings cleanly when scheduled day + HH:MM or snooze timer arrives
  useEffect(() => {
    const dispatchBrowserNotification = (alarm: StudyAlarmConfig) => {
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification('GRAPHĒ · Time for Scripture Study', {
            body: alarm.label || 'Open your next interactive lesson.',
          });
        } catch {
          // Ignore notification construction failure inside restricted contexts
        }
      }
    };

    const checkAlarm = () => {
      const alarm = progress.studyAlarm ?? DEFAULT_STUDY_ALARM;
      const now = Date.now();

      if (snoozeUntilMs !== null && now >= snoozeUntilMs) {
        setSnoozeUntilMs(null);
        setRingingAlarm(alarm);
        dispatchBrowserNotification(alarm);
        return;
      }

      if (!alarm.enabled) return;

      const d = new Date(now);
      const day = d.getDay();
      const hhmm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      const minuteKey = `${getLocalDateKey(d)}_${hhmm}`;

      if (
        alarm.daysOfWeek.includes(day) &&
        alarm.time === hhmm &&
        lastTriggeredAlarmMinuteRef.current !== minuteKey
      ) {
        lastTriggeredAlarmMinuteRef.current = minuteKey;
        try {
          window.localStorage.setItem('graphe_last_alarm_minute', minuteKey);
        } catch {
          // ignore storage error
        }
        setRingingAlarm(alarm);
        dispatchBrowserNotification(alarm);
      }
    };

    const timer = window.setInterval(checkAlarm, 2000);
    return () => window.clearInterval(timer);
  }, [progress.studyAlarm, snoozeUntilMs]);

  const handleSignIn = async () => {
    try {
      setAuthNotice(null);
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in could not complete.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthNotice('Sign-in popup was blocked or cancelled. Please allow popups and try again.');
      }
    }
  };

  const handleSignOut = async () => {
    playTapSound();
    await signOut(auth);
    setActiveLessonId(null);
    setActiveTab('home');
  };

  const getBearerHeaders = async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (auth.currentUser) {
      const token = await auth.currentUser.getIdToken();
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  };

  const handleUpdateGoal = async (dailyGoalXp: number) => {
    setProgress((prev) => {
      const next = { ...prev, dailyGoalXp, onboardingCompleted: true };
      if (!user) saveGuestProgress(next);
      return next;
    });
    if (user) {
      await updateUserPreferences(user.uid, { dailyGoalXp, onboardingCompleted: true }, progress);
    }
  };

  const handleSelectJourney = async (journeyId: string) => {
    setProgress((prev) => {
      const next = { ...prev, activeJourneyId: journeyId };
      if (!user) saveGuestProgress(next);
      return next;
    });
    if (user) {
      await updateUserPreferences(user.uid, { activeJourneyId: journeyId }, progress);
    }
  };

  const handleToggleLeaderboard = async (enabled: boolean) => {
    setProgress((prev) => {
      const next = { ...prev, showOnLeaderboard: enabled };
      if (!user) saveGuestProgress(next);
      return next;
    });
    if (user) {
      await updateUserPreferences(user.uid, { showOnLeaderboard: enabled }, progress);
    }
  };

  const handleSaveBibleGoals = async (payload: {
    bibleGoals: string[];
    booksRead: string[];
    dailyGoalXp: number;
    recommendedJourneyId: string;
  }) => {
    saveGuestBibleGoals(payload.bibleGoals);
    saveGuestBooksRead(payload.booksRead);
    setProgress((prev) => {
      const next = {
        ...prev,
        bibleGoals: payload.bibleGoals,
        booksRead: payload.booksRead,
        dailyGoalXp: payload.dailyGoalXp,
        activeJourneyId: payload.recommendedJourneyId,
        onboardingCompleted: true,
      };
      if (!user) saveGuestProgress(next);
      return next;
    });
    if (user) {
      await updateUserPreferences(
        user.uid,
        {
          bibleGoals: payload.bibleGoals,
          booksRead: payload.booksRead,
          dailyGoalXp: payload.dailyGoalXp,
          activeJourneyId: payload.recommendedJourneyId,
          onboardingCompleted: true,
        },
        progress,
      );
    }
  };

  const handleSaveStudyAlarm = async (alarm: StudyAlarmConfig) => {
    saveGuestStudyAlarm(alarm);
    setSnoozeUntilMs(null);
    setProgress((prev) => {
      const next = { ...prev, studyAlarm: alarm };
      if (!user) saveGuestProgress(next);
      return next;
    });
    if (user) {
      await updateUserPreferences(user.uid, { studyAlarm: alarm }, progress);
    }
  };

  const handleOpenBibleLocation = (bookId: string, chapter: number, verse?: number) => {
    setActiveLessonId(null);
    setBibleJumpTarget({ bookId, chapter, verse, nonce: Date.now() });
    setActiveTab('bibles');
  };

  const handleOpenPassageReference = (reference: string) => {
    const primaryRef = reference.split('·')[0].split(',')[0].trim();
    const parsed = parseScriptureReference(primaryRef);
    if (parsed) {
      handleOpenBibleLocation(parsed.bookId, parsed.chapter, parsed.verse);
    } else {
      setActiveLessonId(null);
      setActiveTab('bibles');
    }
  };

  const handleSaveVerseAnnotation = async (params: {
    versionId: BibleVersionId;
    bookId: string;
    bookName: string;
    chapter: number;
    verse: number;
    text: string;
    highlightColor: HighlightColor;
    bookmarked: boolean;
  }) => {
    const nextMap = await upsertVerseAnnotation({
      uid: user?.uid ?? null,
      versionId: params.versionId,
      bookId: params.bookId,
      bookName: params.bookName,
      chapter: params.chapter,
      verse: params.verse,
      text: params.text,
      highlightColor: params.highlightColor,
      bookmarked: params.bookmarked,
      currentMap: verseAnnotations,
    });
    setVerseAnnotations(nextMap);
  };

  const handleCompleteLesson = async (payload: LessonCompletionPayload) => {
    if (!activeLessonId) return;
    const lesson = getLessonById(activeLessonId);
    if (!lesson) return;

    const headers = await getBearerHeaders();
    const res = await fetch('/api/rewards/grade-lesson', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        lessonId: lesson.id,
        answers: payload.answers,
        completedLessonIds: progress.completedLessonIds,
      }),
    });

    const data = (await res.json()) as {
      claimId: string;
      accuracy: number;
      passed: boolean;
      alreadyCompleted: boolean;
      xpAwarded: number;
      perfectBonus: number;
      receiptSignature?: string;
    };

    const persisted = await persistRewardedActivity({
      user,
      current: progress,
      claimId: data.claimId,
      activityType: 'lesson',
      activityId: lesson.id,
      xpAwarded: data.xpAwarded,
      accuracy: data.accuracy,
      receiptSignature: data.receiptSignature,
      completedLessonId: data.passed ? lesson.id : undefined,
    });

    let reflectionSaved = false;
    if (payload.reflectionNote || payload.prayerNote) {
      const updatedEntries = await saveJournalEntry({
        uid: user?.uid ?? null,
        entry: {
          dateKey: todayDateKey,
          reference: lesson.scriptureFocus,
          title: lesson.title,
          reflection: payload.reflectionNote ?? '',
          prayer: payload.prayerNote,
          lessonId: lesson.id,
        },
        currentEntries: journalEntries,
      });
      setJournalEntries(updatedEntries);
      reflectionSaved = true;
    }

    setProgress(persisted.nextProgress);
    setRolloverNotice(null);
    setActiveLessonId(null);

    setCelebration({
      kind: 'lesson',
      title: data.alreadyCompleted ? 'Meaningful Review!' : 'Word Journey Complete',
      subtitle: `${lesson.title} · ${lesson.scriptureFocus}`,
      xpEarned: persisted.totalXpGained,
      accuracy: data.accuracy,
      perfectBonus: data.perfectBonus,
      alreadyCompleted: data.alreadyCompleted,
      newAchievementIds: persisted.newAchievementIds,
      leveledUp: persisted.leveledUp,
      newTotalXp: persisted.nextProgress.totalXp,
      currentStreak: persisted.nextProgress.currentStreak,
      streakIncreased: persisted.streakIncreased,
      earnedShield: persisted.earnedShield,
      journeyCompleted: persisted.journeyCompleted,
      keyTruth: payload.keyTruth,
      reflectionSaved,
    });
  };

  const handleCompleteBibleChapter = async (params: {
    bookId: string;
    bookName: string;
    chapter: number;
    totalChapters: number;
  }) => {
    const headers = await getBearerHeaders();
    const res = await fetch('/api/rewards/complete-chapter', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        bookId: params.bookId,
        chapter: params.chapter,
        chaptersRead: progress.chaptersRead ?? [],
      }),
    });
    if (!res.ok) return;

    const data = (await res.json()) as {
      claimId: string;
      chapterKey: string;
      bookId: string;
      bookName: string;
      chapter: number;
      xpAwarded: number;
      alreadyCompleted: boolean;
      receiptSignature?: string;
    };

    const nextChaptersPreview = new Set([...(progress.chaptersRead ?? []), data.chapterKey]);
    const readInBook = Array.from(nextChaptersPreview).filter((k) =>
      k.startsWith(`${params.bookId}-`),
    ).length;
    const finishedEntireBook = readInBook >= params.totalChapters;

    const persisted = await persistRewardedActivity({
      user,
      current: progress,
      claimId: data.claimId,
      activityType: 'bible_chapter',
      activityId: data.chapterKey,
      xpAwarded: data.xpAwarded,
      receiptSignature: data.receiptSignature,
      completedChapterKey: data.chapterKey,
      completedBookName: finishedEntireBook ? params.bookName : undefined,
    });

    setProgress(persisted.nextProgress);
    setRolloverNotice(null);

    setCelebration({
      kind: 'bible_chapter',
      title: finishedEntireBook
        ? `${params.bookName} Completed!`
        : `${params.bookName} ${params.chapter} Read`,
      subtitle: finishedEntireBook
        ? `You finished all ${params.totalChapters} chapters of ${params.bookName}.`
        : `${readInBook} of ${params.totalChapters} chapters read in ${params.bookName}.`,
      xpEarned: persisted.totalXpGained,
      alreadyCompleted: data.alreadyCompleted,
      newAchievementIds: persisted.newAchievementIds,
      leveledUp: persisted.leveledUp,
      newTotalXp: persisted.nextProgress.totalXp,
      currentStreak: persisted.nextProgress.currentStreak,
      streakIncreased: persisted.streakIncreased,
      earnedShield: persisted.earnedShield,
      journeyCompleted: false,
      keyTruth: 'Consistent time in the text itself builds a lifelong appetite for God’s Word.',
    });
  };

  const handleClaimDailyScripture = async (selectedIndex: number) => {
    const headers = await getBearerHeaders();
    const res = await fetch('/api/rewards/claim-daily-scripture', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        dateKey: todayDateKey,
        selectedIndex,
        claimedDates: progress.dailyScriptureDates,
      }),
    });

    const data = (await res.json()) as {
      correct: boolean;
      claimId?: string;
      xpAwarded: number;
      alreadyClaimed: boolean;
      explanation: string;
      receiptSignature?: string;
    };

    if (data.correct && data.claimId) {
      const persisted = await persistRewardedActivity({
        user,
        current: progress,
        claimId: data.claimId,
        activityType: 'daily_scripture',
        activityId: todayDateKey,
        xpAwarded: data.xpAwarded,
        receiptSignature: data.receiptSignature,
        dailyDateKey: todayDateKey,
      });
      setProgress(persisted.nextProgress);
      setRolloverNotice(null);

      if (persisted.totalXpGained > 0 || persisted.newAchievementIds.length > 0) {
        setCelebration({
          kind: 'daily_scripture',
          title: 'Daily Scripture Reflected',
          subtitle: 'You reflected on today’s passage and strengthened your rhythm.',
          xpEarned: persisted.totalXpGained,
          alreadyCompleted: data.alreadyClaimed,
          newAchievementIds: persisted.newAchievementIds,
          leveledUp: persisted.leveledUp,
          newTotalXp: persisted.nextProgress.totalXp,
          currentStreak: persisted.nextProgress.currentStreak,
          streakIncreased: persisted.streakIncreased,
          earnedShield: persisted.earnedShield,
          journeyCompleted: false,
        });
      }
    }

    return {
      correct: data.correct,
      xpAwarded: data.xpAwarded,
      alreadyClaimed: data.alreadyClaimed,
      explanation: data.explanation,
    };
  };

  const handleClaimChallenge = async (challengeId: string, currentMetricValue: number) => {
    const weekKey = getWeekStartKey();
    const headers = await getBearerHeaders();
    const res = await fetch('/api/rewards/claim-challenge', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        challengeId,
        weekKey,
        currentMetricValue,
        claimedChallengeIds: progress.claimedChallengeIds,
      }),
    });

    if (!res.ok) return;
    const data = (await res.json()) as {
      claimId: string;
      scopedChallengeId: string;
      xpAwarded: number;
      alreadyClaimed: boolean;
      receiptSignature?: string;
    };

    const persisted = await persistRewardedActivity({
      user,
      current: progress,
      claimId: data.claimId,
      activityType: 'weekly_challenge',
      activityId: data.scopedChallengeId,
      xpAwarded: data.xpAwarded,
      receiptSignature: data.receiptSignature,
      claimedChallengeKey: data.scopedChallengeId,
    });

    setProgress(persisted.nextProgress);
    setRolloverNotice(null);

    setCelebration({
      kind: 'weekly_challenge',
      title: 'Weekly Challenge Complete!',
      subtitle: 'Consistency pays off—keep building your weekly study rhythm.',
      xpEarned: persisted.totalXpGained,
      alreadyCompleted: data.alreadyClaimed,
      newAchievementIds: persisted.newAchievementIds,
      leveledUp: persisted.leveledUp,
      newTotalXp: persisted.nextProgress.totalXp,
      currentStreak: persisted.nextProgress.currentStreak,
      streakIncreased: persisted.streakIncreased,
      earnedShield: persisted.earnedShield,
      journeyCompleted: false,
    });
  };

  const handleAddJournalEntry = async (entry: {
    reference: string;
    title: string;
    reflection: string;
    prayer?: string;
    actionStep?: string;
  }) => {
    const next = await saveJournalEntry({
      uid: user?.uid ?? null,
      entry: {
        dateKey: todayDateKey,
        reference: entry.reference,
        title: entry.title,
        reflection: entry.reflection,
        prayer: entry.prayer,
        actionStep: entry.actionStep,
      },
      currentEntries: journalEntries,
    });
    setJournalEntries(next);
  };

  const handleDeleteJournalEntry = async (entryId: string) => {
    const next = await deleteJournalEntry({
      uid: user?.uid ?? null,
      entryId,
      currentEntries: journalEntries,
    });
    setJournalEntries(next);
  };

  const handleAddMemoryCard = (input: {
    reference: string;
    text: string;
    versionCode?: string;
    bookId?: string;
    chapter?: number;
    verse?: number;
  }): boolean => {
    const res = upsertMemoryCard(memoryCards, input);
    setMemoryCards(res.cards);
    return res.added;
  };

  const handleGradeMemoryCard = (cardId: string, recalled: boolean) => {
    setMemoryCards((prev) => gradeMemoryCard(prev, cardId, recalled, todayDateKey));
  };

  const handleRemoveMemoryCard = (cardId: string) => {
    setMemoryCards((prev) => removeMemoryCard(prev, cardId));
  };

  const handleFinishMemorySession = async (summary: {
    reviewedCount: number;
    recalledCount: number;
  }) => {
    setActiveMemorySession(null);
    const headers = await getBearerHeaders();
    const res = await fetch('/api/rewards/memory-review', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        dateKey: todayDateKey,
        reviewedCount: summary.reviewedCount,
        recalledCount: summary.recalledCount,
      }),
    });
    if (!res.ok) return;

    const data = (await res.json()) as {
      claimId: string;
      xpAwarded: number;
      alreadyClaimed: boolean;
      receiptSignature?: string;
    };

    const persisted = await persistRewardedActivity({
      user,
      current: progress,
      claimId: data.claimId,
      activityType: 'memory_review',
      activityId: todayDateKey,
      xpAwarded: data.xpAwarded,
      receiptSignature: data.receiptSignature,
    });

    setProgress(persisted.nextProgress);
    setRolloverNotice(null);

    setCelebration({
      kind: 'memory_review',
      title: 'Scripture Hidden in Your Heart',
      subtitle: `Reviewed ${summary.reviewedCount} ${summary.reviewedCount === 1 ? 'verse' : 'verses'} · ${summary.recalledCount} recalled cleanly`,
      xpEarned: persisted.totalXpGained,
      alreadyCompleted: data.alreadyClaimed,
      newAchievementIds: persisted.newAchievementIds,
      leveledUp: persisted.leveledUp,
      newTotalXp: persisted.nextProgress.totalXp,
      currentStreak: persisted.nextProgress.currentStreak,
      streakIncreased: persisted.streakIncreased,
      earnedShield: persisted.earnedShield,
      journeyCompleted: false,
      keyTruth: 'Spaced repetition brings God’s Word back right before you forget it—so it stays with you when you need it most.',
    });
  };

  // Full-screen interactive Lesson Engine view when active
  const activeLesson = activeLessonId ? getLessonById(activeLessonId) : undefined;
  if (activeLesson) {
    return (
      <LessonEngine
        lesson={activeLesson}
        alreadyCompleted={progress.completedLessonIds.includes(activeLesson.id)}
        onExit={() => setActiveLessonId(null)}
        onOpenPassageInBible={handleOpenPassageReference}
        onComplete={handleCompleteLesson}
      />
    );
  }

  // Full-screen Scripture Memory Practice view when active
  if (activeMemorySession && activeMemorySession.length > 0) {
    return (
      <ScriptureMemoryPractice
        cards={activeMemorySession}
        onClose={() => setActiveMemorySession(null)}
        onCardGraded={handleGradeMemoryCard}
        onSessionFinished={handleFinishMemorySession}
      />
    );
  }

  const dueMemoryCards = getDueMemoryCards(memoryCards, todayDateKey);

  const activeJourney = getJourneyById(progress.activeJourneyId) ?? JOURNEYS[0];
  const quickNextLesson = getNextLessonForJourney(activeJourney, progress.completedLessonIds);

  return (
    <div className="min-h-dvh bg-[#F5F0E5] text-[#252A26] flex flex-col overflow-x-clip">
      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-ivory/85 backdrop-blur-xl border-b border-border pt-safe">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 h-[54px] sm:h-16 flex items-center justify-between gap-2 sm:gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setActiveTab('home');
            }}
            className="whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 rounded-lg py-1 min-h-[44px] inline-flex items-center"
            aria-label="GRAPHĒ Home"
          >
            <GrapheLogo size="sm" variant="dark" />
          </button>

          {/* Zone 2: Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-1 p-1 rounded-full bg-muted/70 border border-border text-sm font-medium">
            {(
              [
                { id: 'home', label: 'Home' },
                { id: 'map', label: 'Learn' },
                { id: 'bibles', label: 'Bible' },
                { id: 'profile', label: 'Profile' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  playTapSound();
                  setActiveTab(item.id);
                }}
                aria-current={activeTab === item.id ? 'page' : undefined}
                className={`px-4 py-1.5 rounded-full transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === item.id
                    ? 'bg-surface text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Live Stats + Primary Account Action */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <PWAInstallButton compact />

            <button
              type="button"
              onClick={() => {
                playTapSound();
                setAlarmModalOpen(true);
              }}
              aria-label="Study alarm settings"
              title="Consistency Plan & Study Alarm"
              className={`min-w-[40px] min-h-[40px] sm:min-w-[42px] sm:min-h-[42px] rounded-full border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                progress.studyAlarm?.enabled
                  ? 'bg-orange-50 border-orange-300'
                  : 'bg-surface border-border hover:border-emerald-700/40'
              }`}
            >
              <ModernAlarmIcon size={18} />
            </button>

            <div className="hidden sm:flex items-center gap-1 text-xs font-semibold text-foreground rounded-full bg-surface border border-border pl-2.5 pr-3 py-1.5 mr-1">
              <span className="inline-flex items-center gap-1 text-orange-600 tabular-nums">
                <ModernStreakIcon size={18} />
                <AnimatedNumber value={progress.currentStreak} />
              </span>
              <span className="text-border mx-1.5" aria-hidden="true">
                |
              </span>
              <span className="inline-flex items-center gap-1 text-foreground tabular-nums">
                <ModernXpIcon size={18} />
                <AnimatedNumber value={progress.totalXp} suffix=" XP" />
              </span>
            </div>

            {!authReady ? (
              <span className="text-xs font-medium text-muted-foreground whitespace-nowrap">
                Loading...
              </span>
            ) : user ? (
              <Button size="sm" variant="outline" leftIcon={<LogOut />} onClick={handleSignOut}>
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            ) : (
              <Button size="sm" leftIcon={<LogIn />} onClick={handleSignIn}>
                Sign in
              </Button>
            )}
          </div>
        </div>
      </header>

      {authNotice && (
        <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 pt-4">
          <div className="rounded-2xl bg-[#FCEEE4] border border-[#D96B27]/30 px-4 py-3 text-xs font-semibold text-[#9E4714] flex items-center justify-between gap-3">
            <span>{authNotice}</span>
            <button
              type="button"
              onClick={() => setAuthNotice(null)}
              className="font-bold underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-6 pb-24 md:pb-10">
        {activeTab === 'home' && (
          <HomeDashboard
            progress={progress}
            todayDateKey={todayDateKey}
            isSignedIn={Boolean(user)}
            rolloverNotice={rolloverNotice}
            recentJournalEntries={journalEntries}
            memoryDueCount={dueMemoryCards.length}
            onDismissRolloverNotice={() => setRolloverNotice(null)}
            onStartLesson={(lessonId) => setActiveLessonId(lessonId)}
            onStartMemoryPractice={() =>
              setActiveMemorySession(
                dueMemoryCards.length > 0 ? dueMemoryCards : memoryCards.slice(0, 4),
              )
            }
            onOpenJournal={() => {
              setProfileSubTab('journal');
              setActiveTab('profile');
            }}
            onOpenJourneys={() => setActiveTab('map')}
            onOpenChallenges={() => {
              setProfileSubTab('milestones');
              setActiveTab('profile');
            }}
            onUpdateGoal={handleUpdateGoal}
            onClaimDailyScripture={handleClaimDailyScripture}
            onOpenBibleGoals={() => setGoalsModalOpen(true)}
            onOpenShare={() => setShareModalState({ open: true })}
            onOpenAlarm={() => setAlarmModalOpen(true)}
            onOpenBibles={() => setActiveTab('bibles')}
            onOpenBibleLocation={handleOpenBibleLocation}
            onOpenVerseBanner={(verse) => setVerseBannerState(verse)}
            onSignIn={handleSignIn}
          />
        )}

        {activeTab === 'map' && (
          <LearningMapView
            progress={progress}
            onSelectJourney={handleSelectJourney}
            onStartLesson={(lessonId) => setActiveLessonId(lessonId)}
          />
        )}

        {activeTab === 'bibles' && (
          <BibleLibraryView
            verseAnnotations={verseAnnotations}
            chaptersRead={progress.chaptersRead ?? []}
            jumpTarget={bibleJumpTarget}
            isSignedIn={Boolean(user)}
            onCompleteChapter={handleCompleteBibleChapter}
            onAskGraphe={(passage) => setAskGraphePassage(passage)}
            onAddToMemory={handleAddMemoryCard}
            onSaveVerseAnnotation={handleSaveVerseAnnotation}
            onOpenVerseBanner={(verse) => setVerseBannerState(verse)}
            onSignIn={handleSignIn}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileWorkspaceView
            key={profileSubTab}
            progress={progress}
            isSignedIn={Boolean(user)}
            initialSubTab={profileSubTab}
            journalEntries={journalEntries}
            memoryCards={memoryCards}
            verseAnnotations={verseAnnotations}
            onAddJournalEntry={handleAddJournalEntry}
            onDeleteJournalEntry={handleDeleteJournalEntry}
            onStartMemoryPractice={(cards) => setActiveMemorySession(cards)}
            onAddMemoryCard={handleAddMemoryCard}
            onRemoveMemoryCard={handleRemoveMemoryCard}
            onOpenBibleLocation={handleOpenBibleLocation}
            onOpenPassageReference={handleOpenPassageReference}
            onClaimChallenge={handleClaimChallenge}
            onToggleLeaderboard={handleToggleLeaderboard}
            onSignIn={handleSignIn}
          />
        )}
      </main>

      {/* Quiet Brand Footer */}
      <footer className="hidden md:block border-t border-border bg-surface/60 py-6">
        <div className="max-w-6xl mx-auto px-6 flex items-center justify-between gap-4">
          <GrapheLogo size="sm" variant="dark" />
          <p className="text-xs font-medium tracking-[0.16em] text-gold-deep uppercase">
            Know the Word. Live the Word.
          </p>
        </div>
      </footer>

      {/* Mobile Bottom Thumb-Zone Navigation (compact <= 15% mobile height) */}
      <nav
        aria-label="Primary mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-surface/90 backdrop-blur-xl border-t border-border pb-safe"
      >
        <div className="grid grid-cols-4 h-[60px] items-center">
          {(
            [
              { id: 'home', label: 'Home', icon: <ModernHomeIcon size={20} /> },
              { id: 'map', label: 'Learn', icon: <ModernCompassIcon size={20} /> },
              { id: 'bibles', label: 'Bible', icon: <ModernBookIcon size={20} /> },
              { id: 'profile', label: 'Profile', icon: <ModernUsersIcon size={20} /> },
            ] as const
          ).map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  playTapSound();
                  setActiveTab(item.id);
                }}
                aria-current={active ? 'page' : undefined}
                className={`relative h-full min-h-[44px] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                  active ? 'text-emerald-800 font-semibold' : 'text-muted-foreground font-medium'
                }`}
              >
                <span
                  className={`flex items-center justify-center w-14 h-8 rounded-full transition-colors ${
                    active ? 'bg-emerald-100' : ''
                  }`}
                >
                  {item.icon}
                </span>
                <span className="text-[11px] leading-none">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineIndicator />

      {/* Celebration, Goals, Share, and Study Alarm Overlays */}
      <CelebrationModal
        celebration={celebration}
        onClose={() => setCelebration(null)}
        onShare={(headline) => {
          setCelebration(null);
          setShareModalState({ open: true, headline });
        }}
      />

      {goalsModalOpen && (
        <BibleGoalsModal
          open={goalsModalOpen}
          initialGoals={progress.bibleGoals ?? []}
          initialBooksRead={progress.booksRead ?? []}
          initialDailyGoalXp={progress.dailyGoalXp}
          onClose={() => setGoalsModalOpen(false)}
          onSave={handleSaveBibleGoals}
        />
      )}

      {shareModalState.open && (
        <ShareProgressModal
          open={shareModalState.open}
          progress={progress}
          headline={shareModalState.headline}
          onClose={() => setShareModalState({ open: false })}
        />
      )}

      {alarmModalOpen && (
        <StudyAlarmModal
          open={alarmModalOpen}
          initialAlarm={progress.studyAlarm ?? DEFAULT_STUDY_ALARM}
          onClose={() => setAlarmModalOpen(false)}
          onSave={handleSaveStudyAlarm}
          onPreviewRing={(previewAlarm) => setRingingAlarm(previewAlarm)}
        />
      )}

      {ringingAlarm && (
        <AlarmRingingModal
          open={Boolean(ringingAlarm)}
          alarm={ringingAlarm}
          currentStreak={progress.currentStreak}
          nextLessonTitle={quickNextLesson.title}
          onStartLesson={() => {
            setRingingAlarm(null);
            setActiveLessonId(quickNextLesson.id);
          }}
          onSnooze={() => {
            setRingingAlarm(null);
            setSnoozeUntilMs(Date.now() + 5 * 60 * 1000);
          }}
          onDismiss={() => setRingingAlarm(null)}
        />
      )}

      {verseBannerState && (
        <VerseBannerModal
          open={Boolean(verseBannerState)}
          initialVerse={verseBannerState}
          onClose={() => setVerseBannerState(null)}
        />
      )}

      <AskGrapheDrawer
        open={Boolean(askGraphePassage)}
        passage={askGraphePassage}
        onClose={() => setAskGraphePassage(null)}
      />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AppErrorBoundary>
        <GrapheApp />
      </AppErrorBoundary>
    </MotionConfig>
  );
}
