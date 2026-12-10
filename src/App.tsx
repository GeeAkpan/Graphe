import { Component, type ErrorInfo, type ReactNode, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  LogIn,
  LogOut,
} from 'lucide-react';
import { MotionConfig } from 'motion/react';
import { GrapheLogo } from './components/brand/GrapheLogo';
import { BibleLibraryView } from './components/bible/BibleLibraryView';
import { ChallengesAndAchievementsView } from './components/challenges/ChallengesAndAchievementsView';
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
  ModernTrophyIcon,
  ModernXpIcon,
} from './components/icons/GrapheIcons';
import { LessonEngine, type LessonAnswerRecord } from './components/lesson/LessonEngine';
import { LearningMapView } from './components/map/LearningMapView';
import { AlarmRingingModal } from './components/modals/AlarmRingingModal';
import { BibleGoalsModal } from './components/modals/BibleGoalsModal';
import { CelebrationModal, type CelebrationPayload } from './components/modals/CelebrationModal';
import { ShareProgressModal } from './components/modals/ShareProgressModal';
import { StudyAlarmModal } from './components/modals/StudyAlarmModal';
import { VerseBannerModal, type VerseBannerPayload } from './components/modals/VerseBannerModal';
import { auth, googleProvider, testFirestoreConnection } from './lib/firebase';
import {
  createGuestProgress,
  getLocalDateKey,
  getWeekStartKey,
  loadOrCreateUserProgress,
  persistRewardedActivity,
  saveGuestBibleGoals,
  saveGuestBooksRead,
  saveGuestStudyAlarm,
  updateUserPreferences,
  type UserProgress,
} from './services/progressService';
import {
  loadGuestVerseAnnotations,
  loadVerseAnnotations,
  upsertVerseAnnotation,
} from './services/verseAnnotationService';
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

type AppTab = 'home' | 'map' | 'bibles' | 'challenges';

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
  const [progress, setProgress] = useState<UserProgress>(() => createGuestProgress());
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
          const [loaded, loadedAnnotations] = await Promise.all([
            loadOrCreateUserProgress(firebaseUser),
            loadVerseAnnotations(firebaseUser.uid),
          ]);
          setProgress(loaded);
          setVerseAnnotations(loadedAnnotations);
          setAuthNotice(null);
        } catch (err) {
          console.error('Failed loading user progress:', err);
        }
      } else {
        setProgress(createGuestProgress());
        setVerseAnnotations(loadGuestVerseAnnotations());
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
    setProgress((prev) => ({ ...prev, dailyGoalXp, onboardingCompleted: true }));
    if (user) {
      await updateUserPreferences(user.uid, { dailyGoalXp, onboardingCompleted: true }, progress);
    }
  };

  const handleSelectJourney = async (journeyId: string) => {
    setProgress((prev) => ({ ...prev, activeJourneyId: journeyId }));
    if (user) {
      await updateUserPreferences(user.uid, { activeJourneyId: journeyId }, progress);
    }
  };

  const handleToggleLeaderboard = async (enabled: boolean) => {
    setProgress((prev) => ({ ...prev, showOnLeaderboard: enabled }));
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
    setProgress((prev) => ({
      ...prev,
      bibleGoals: payload.bibleGoals,
      booksRead: payload.booksRead,
      dailyGoalXp: payload.dailyGoalXp,
      activeJourneyId: payload.recommendedJourneyId,
      onboardingCompleted: true,
    }));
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
    setProgress((prev) => ({ ...prev, studyAlarm: alarm }));
    if (user) {
      await updateUserPreferences(user.uid, { studyAlarm: alarm }, progress);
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

  const handleCompleteLesson = async (answers: LessonAnswerRecord) => {
    if (!activeLessonId) return;
    const lesson = getLessonById(activeLessonId);
    if (!lesson) return;

    const headers = await getBearerHeaders();
    const res = await fetch('/api/rewards/grade-lesson', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        lessonId: lesson.id,
        answers,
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

    setProgress(persisted.nextProgress);
    setActiveLessonId(null);

    setCelebration({
      kind: 'lesson',
      title: data.alreadyCompleted ? 'Great Practice!' : 'Lesson Complete!',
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
      journeyCompleted: persisted.journeyCompleted,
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
      journeyCompleted: false,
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
        onComplete={handleCompleteLesson}
      />
    );
  }

  const activeJourney = getJourneyById(progress.activeJourneyId) ?? JOURNEYS[0];
  const quickNextLesson = getNextLessonForJourney(activeJourney, progress.completedLessonIds);

  return (
    <div className="min-h-dvh bg-[#F5F0E5] text-[#252A26] flex flex-col overflow-x-hidden">
      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-[#F5F0E5]/95 backdrop-blur-md border-b border-[#173D2D]/10 pt-safe">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 h-[54px] sm:h-16 flex items-center justify-between gap-2 sm:gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setActiveTab('home');
            }}
            className="whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173D2D] rounded-lg py-1 min-h-[44px] inline-flex items-center"
            aria-label="GRAPHĒ Home"
          >
            <GrapheLogo size="sm" variant="dark" />
          </button>

          {/* Zone 2: Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-bold">
            {(
              [
                { id: 'home', label: 'Dashboard' },
                { id: 'map', label: 'Learning Map' },
                { id: 'bibles', label: 'Read Bible' },
                { id: 'challenges', label: 'Challenges' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  playTapSound();
                  setActiveTab(item.id);
                }}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === item.id
                    ? 'border-[#173D2D] text-[#173D2D]'
                    : 'border-transparent text-[#252A26]/70 hover:text-[#173D2D]'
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
              className={`min-w-[40px] min-h-[40px] sm:min-w-[42px] sm:min-h-[42px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                progress.studyAlarm?.enabled
                  ? 'bg-[#FCEEE4] border-[#D96B27]/35'
                  : 'bg-[#FCF9F2] border-[#173D2D]/12 hover:border-[#173D2D]/30'
              }`}
            >
              <ModernAlarmIcon size={18} />
            </button>

            <div className="hidden sm:flex items-center gap-3 text-xs font-extrabold text-[#173D2D] mr-1">
              <span className="inline-flex items-center gap-1 text-[#D96B27] tabular-nums">
                <ModernStreakIcon size={18} />
                <AnimatedNumber value={progress.currentStreak} />
              </span>
              <span className="text-[#173D2D]/25" aria-hidden="true">
                ·
              </span>
              <span className="inline-flex items-center gap-1 text-[#173D2D] tabular-nums">
                <ModernXpIcon size={18} />
                <AnimatedNumber value={progress.totalXp} suffix=" XP" />
              </span>
            </div>

            {!authReady ? (
              <span className="text-xs font-semibold text-[#252A26]/55 whitespace-nowrap">
                Loading...
              </span>
            ) : user ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="min-h-[40px] px-3 sm:px-3.5 py-1.5 rounded-xl bg-[#FCF9F2] border border-[#173D2D]/15 hover:border-[#173D2D]/35 text-xs font-bold text-[#173D2D] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden xs:inline sm:inline">Sign Out</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                className="min-h-[40px] px-3 sm:px-4 py-1.5 rounded-xl bg-[#173D2D] hover:bg-[#235741] text-[#F5F0E5] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <LogIn className="w-3.5 h-3.5 text-[#C5A46D]" />
                <span>Sign In</span>
              </button>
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
            onStartLesson={(lessonId) => setActiveLessonId(lessonId)}
            onOpenJourneys={() => setActiveTab('map')}
            onOpenChallenges={() => setActiveTab('challenges')}
            onUpdateGoal={handleUpdateGoal}
            onClaimDailyScripture={handleClaimDailyScripture}
            onOpenBibleGoals={() => setGoalsModalOpen(true)}
            onOpenShare={() => setShareModalState({ open: true })}
            onOpenAlarm={() => setAlarmModalOpen(true)}
            onOpenBibles={() => setActiveTab('bibles')}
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
            isSignedIn={Boolean(user)}
            onSaveVerseAnnotation={handleSaveVerseAnnotation}
            onOpenVerseBanner={(verse) => setVerseBannerState(verse)}
            onSignIn={handleSignIn}
          />
        )}

        {activeTab === 'challenges' && (
          <ChallengesAndAchievementsView
            progress={progress}
            isSignedIn={Boolean(user)}
            onClaimChallenge={handleClaimChallenge}
            onToggleLeaderboard={handleToggleLeaderboard}
            onSignIn={handleSignIn}
          />
        )}
      </main>

      {/* Quiet Brand Footer */}
      <footer className="hidden md:block border-t border-[#173D2D]/10 bg-[#FCF9F2]/60 py-5">
        <div className="max-w-6xl mx-auto px-6 flex items-center justify-between gap-4">
          <GrapheLogo size="sm" variant="dark" />
          <p className="text-xs font-semibold tracking-[0.14em] text-[#173D2D]/70 uppercase">
            Know the Word. Live the Word.
          </p>
        </div>
      </footer>

      {/* Mobile Bottom Thumb-Zone Navigation (compact <= 15% mobile height) */}
      <nav
        aria-label="Primary mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FCF9F2]/96 backdrop-blur-md border-t border-[#173D2D]/12 pb-safe"
      >
        <div className="grid grid-cols-4 h-[60px] items-center">
          {(
            [
              { id: 'home', label: 'Home', icon: <ModernHomeIcon size={20} /> },
              { id: 'map', label: 'Journeys', icon: <ModernCompassIcon size={20} /> },
              { id: 'bibles', label: 'Bibles', icon: <ModernBookIcon size={20} /> },
              { id: 'challenges', label: 'Awards', icon: <ModernTrophyIcon size={20} /> },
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
                className={`relative h-full min-h-[44px] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                  active
                    ? 'text-[#173D2D] font-extrabold'
                    : 'text-[#252A26]/60 font-semibold opacity-75'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 w-7 h-[3px] rounded-b-full bg-[#173D2D]"
                  />
                )}
                {item.icon}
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
