import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { OperationType, auth, db, handleFirestoreError } from '../lib/firebase';
import {
  ACHIEVEMENTS,
  DEFAULT_STUDY_ALARM,
  JOURNEYS,
  computeLevelFromXp,
  getJourneyById,
  type StudyAlarmConfig,
} from '../shared/curriculum';

export const DEFAULT_STREAK_SHIELDS = 2;
export const MAX_STREAK_SHIELDS = 3;

export interface UserProgress {
  uid: string;
  displayName: string;
  photoURL?: string;
  totalXp: number;
  level: number;
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string;
  streakShields?: number;
  lastShieldUsedDate?: string;
  dailyGoalXp: number;
  todayXp: number;
  todayDate: string;
  weeklyXp: number;
  weeklyStartDate: string;
  weeklyLessonIds?: string[];
  weeklyDailyScriptureDates?: string[];
  activeJourneyId: string;
  completedLessonIds: string[];
  chaptersRead?: string[];
  unlockedAchievementIds: string[];
  claimedChallengeIds: string[];
  dailyScriptureDates: string[];
  bibleGoals?: string[];
  booksRead?: string[];
  studyAlarm?: StudyAlarmConfig;
  showOnLeaderboard: boolean;
  onboardingCompleted: boolean;
  role: 'learner' | 'admin';
}

export interface StreakRolloverNotice {
  kind: 'shield_saved' | 'welcome_back';
  daysAway: number;
  protectedStreak?: number;
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  photoURL?: string;
  totalXp: number;
  weeklyXp: number;
  level: number;
  currentStreak: number;
  showOnLeaderboard: boolean;
}

export interface AdminChallengeConfig {
  featuredChallengeTitle: string;
  featuredChallengeTargetXp: number;
  updatedBy: string;
}

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getWeekStartKey(date = new Date()): string {
  const copy = new Date(date);
  const day = copy.getDay();
  const diff = copy.getDate() - day + (day === 0 ? -6 : 1);
  copy.setDate(diff);
  return getLocalDateKey(copy);
}

export function getYesterdayDateKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return getLocalDateKey(d);
}

export function getCalendarDayDiff(fromDateKey: string, toDateKey: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fromDateKey) || !/^\d{4}-\d{2}-\d{2}$/.test(toDateKey)) {
    return 0;
  }
  const [fy, fm, fd] = fromDateKey.split('-').map(Number);
  const [ty, tm, td] = toDateKey.split('-').map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((toUtc - fromUtc) / (24 * 60 * 60 * 1000));
}

const GUEST_PROGRESS_KEY = 'graphe_guest_progress_v1';
const GUEST_GOALS_KEY = 'graphe_guest_bible_goals';
const GUEST_BOOKS_KEY = 'graphe_guest_books_read';
const GUEST_ALARM_KEY = 'graphe_study_alarm';
const LOCAL_CHAPTERS_KEY = 'graphe_chapters_read_v1';
const LOCAL_SHIELDS_KEY = 'graphe_streak_shields_v1';

function loadLocalChaptersRead(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_CHAPTERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string').slice(0, 1200) : [];
  } catch {
    return [];
  }
}

export function saveLocalChaptersRead(chapters: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_CHAPTERS_KEY, JSON.stringify(chapters.slice(0, 1200)));
  } catch {
    // ignore storage errors
  }
}

function loadLocalShieldState(): { streakShields: number; lastShieldUsedDate?: string } {
  if (typeof window === 'undefined') return { streakShields: DEFAULT_STREAK_SHIELDS };
  try {
    const raw = window.localStorage.getItem(LOCAL_SHIELDS_KEY);
    if (!raw) return { streakShields: DEFAULT_STREAK_SHIELDS };
    const parsed = JSON.parse(raw) as { streakShields?: unknown; lastShieldUsedDate?: unknown };
    return {
      streakShields:
        typeof parsed.streakShields === 'number'
          ? Math.min(MAX_STREAK_SHIELDS, Math.max(0, Math.round(parsed.streakShields)))
          : DEFAULT_STREAK_SHIELDS,
      ...(typeof parsed.lastShieldUsedDate === 'string' && parsed.lastShieldUsedDate
        ? { lastShieldUsedDate: parsed.lastShieldUsedDate }
        : {}),
    };
  } catch {
    return { streakShields: DEFAULT_STREAK_SHIELDS };
  }
}

function saveLocalShieldState(streakShields: number, lastShieldUsedDate?: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      LOCAL_SHIELDS_KEY,
      JSON.stringify({ streakShields, lastShieldUsedDate: lastShieldUsedDate ?? '' }),
    );
  } catch {
    // ignore storage errors
  }
}

export function saveGuestProgress(progress: UserProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GUEST_PROGRESS_KEY, JSON.stringify(progress));
    saveLocalChaptersRead(progress.chaptersRead ?? []);
    saveLocalShieldState(progress.streakShields ?? DEFAULT_STREAK_SHIELDS, progress.lastShieldUsedDate);
  } catch {
    // ignore storage errors
  }
}

export function createGuestProgress(): UserProgress {
  const today = getLocalDateKey();
  const weekStart = getWeekStartKey();

  const fallback: UserProgress = {
    uid: 'guest',
    displayName: 'Guest Learner',
    totalXp: 0,
    level: 1,
    currentStreak: 0,
    longestStreak: 0,
    lastActiveDate: '',
    streakShields: DEFAULT_STREAK_SHIELDS,
    dailyGoalXp: 50,
    todayXp: 0,
    todayDate: today,
    weeklyXp: 0,
    weeklyStartDate: weekStart,
    weeklyLessonIds: [],
    weeklyDailyScriptureDates: [],
    activeJourneyId: JOURNEYS[0].id,
    completedLessonIds: [],
    chaptersRead: loadLocalChaptersRead(),
    unlockedAchievementIds: [],
    claimedChallengeIds: [],
    dailyScriptureDates: [],
    bibleGoals: loadGuestBibleGoals(),
    booksRead: loadGuestBooksRead(),
    studyAlarm: loadGuestStudyAlarm(),
    showOnLeaderboard: false,
    onboardingCompleted: false,
    role: 'learner',
  };

  if (typeof window === 'undefined') return fallback;

  try {
    const raw = window.localStorage.getItem(GUEST_PROGRESS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<UserProgress>;
    const hydrated: UserProgress = {
      ...fallback,
      ...parsed,
      uid: 'guest',
      role: 'learner',
      chaptersRead: Array.isArray(parsed.chaptersRead)
        ? parsed.chaptersRead.filter((x): x is string => typeof x === 'string')
        : fallback.chaptersRead,
      weeklyLessonIds: Array.isArray(parsed.weeklyLessonIds)
        ? parsed.weeklyLessonIds.filter((x): x is string => typeof x === 'string')
        : [],
      weeklyDailyScriptureDates: Array.isArray(parsed.weeklyDailyScriptureDates)
        ? parsed.weeklyDailyScriptureDates.filter((x): x is string => typeof x === 'string')
        : [],
      streakShields:
        typeof parsed.streakShields === 'number'
          ? Math.min(MAX_STREAK_SHIELDS, Math.max(0, parsed.streakShields))
          : DEFAULT_STREAK_SHIELDS,
      bibleGoals:
        Array.isArray(parsed.bibleGoals) && parsed.bibleGoals.length > 0
          ? parsed.bibleGoals
          : loadGuestBibleGoals(),
      booksRead:
        Array.isArray(parsed.booksRead) && parsed.booksRead.length > 0
          ? parsed.booksRead
          : loadGuestBooksRead(),
      studyAlarm: parsed.studyAlarm ?? loadGuestStudyAlarm(),
    };
    return normalizeDateRollover(hydrated);
  } catch {
    return fallback;
  }
}

export function loadGuestBibleGoals(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(GUEST_GOALS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string').slice(0, 10) : [];
  } catch {
    return [];
  }
}

export function saveGuestBibleGoals(goals: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GUEST_GOALS_KEY, JSON.stringify(goals.slice(0, 10)));
  } catch {
    // ignore storage errors
  }
}

export function loadGuestBooksRead(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(GUEST_BOOKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string').slice(0, 80) : [];
  } catch {
    return [];
  }
}

export function saveGuestBooksRead(books: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GUEST_BOOKS_KEY, JSON.stringify(books.slice(0, 80)));
  } catch {
    // ignore storage errors
  }
}

export function loadGuestStudyAlarm(): StudyAlarmConfig {
  if (typeof window === 'undefined') return DEFAULT_STUDY_ALARM;
  try {
    const raw = window.localStorage.getItem(GUEST_ALARM_KEY);
    if (!raw) return DEFAULT_STUDY_ALARM;
    const parsed = JSON.parse(raw) as Partial<StudyAlarmConfig>;
    if (
      typeof parsed.enabled === 'boolean' &&
      typeof parsed.planId === 'string' &&
      typeof parsed.time === 'string' &&
      Array.isArray(parsed.daysOfWeek)
    ) {
      return {
        enabled: parsed.enabled,
        planId: parsed.planId.slice(0, 40),
        time: parsed.time,
        daysOfWeek: parsed.daysOfWeek.filter((d): d is number => typeof d === 'number' && d >= 0 && d <= 6),
        label: typeof parsed.label === 'string' ? parsed.label.slice(0, 80) : DEFAULT_STUDY_ALARM.label,
      };
    }
    return DEFAULT_STUDY_ALARM;
  } catch {
    return DEFAULT_STUDY_ALARM;
  }
}

export function saveGuestStudyAlarm(alarm: StudyAlarmConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GUEST_ALARM_KEY, JSON.stringify(alarm));
  } catch {
    // ignore storage errors
  }
}

export function evaluateDateRollover(progress: UserProgress): {
  normalized: UserProgress;
  notice: StreakRolloverNotice | null;
} {
  const today = getLocalDateKey();
  const weekStart = getWeekStartKey();
  const yesterday = getYesterdayDateKey();

  const shields =
    typeof progress.streakShields === 'number'
      ? Math.min(MAX_STREAK_SHIELDS, Math.max(0, progress.streakShields))
      : DEFAULT_STREAK_SHIELDS;

  let currentStreak = progress.currentStreak;
  let nextShields = shields;
  let lastShieldUsedDate = progress.lastShieldUsedDate;
  let lastActiveDate = progress.lastActiveDate;
  let notice: StreakRolloverNotice | null = null;

  if (progress.lastActiveDate && progress.lastActiveDate !== today && progress.lastActiveDate !== yesterday) {
    const diffDays = getCalendarDayDiff(progress.lastActiveDate, today);

    // Grace Shield: automatically protects a 1-day gap if the user has a shield and an active streak
    if (diffDays === 2 && currentStreak > 0 && shields > 0) {
      nextShields = shields - 1;
      lastShieldUsedDate = yesterday;
      // Treat yesterday as covered so completing an activity today continues the streak smoothly
      lastActiveDate = yesterday;
      notice = {
        kind: 'shield_saved',
        daysAway: 1,
        protectedStreak: currentStreak,
      };
    } else if (diffDays >= 2) {
      currentStreak = 0;
      notice = {
        kind: 'welcome_back',
        daysAway: diffDays,
      };
    }
  } else if (progress.lastShieldUsedDate === yesterday && currentStreak > 0 && progress.todayDate !== today) {
    notice = {
      kind: 'shield_saved',
      daysAway: 1,
      protectedStreak: currentStreak,
    };
  }

  const sameWeek = progress.weeklyStartDate === weekStart;

  const normalized: UserProgress = {
    ...progress,
    currentStreak,
    lastActiveDate,
    streakShields: nextShields,
    ...(lastShieldUsedDate ? { lastShieldUsedDate } : {}),
    todayXp: progress.todayDate === today ? progress.todayXp : 0,
    todayDate: today,
    weeklyXp: sameWeek ? progress.weeklyXp : 0,
    weeklyStartDate: weekStart,
    weeklyLessonIds: sameWeek ? (progress.weeklyLessonIds ?? []) : [],
    weeklyDailyScriptureDates: sameWeek
      ? (progress.weeklyDailyScriptureDates ??
          progress.dailyScriptureDates.filter((d) => d >= weekStart))
      : [],
    chaptersRead: progress.chaptersRead ?? [],
  };

  return { normalized, notice };
}

export function normalizeDateRollover(progress: UserProgress): UserProgress {
  return evaluateDateRollover(progress).normalized;
}

export function calculateUpdatedStreak(progress: UserProgress): {
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string;
  streakIncreased: boolean;
  earnedShield: boolean;
} {
  const today = getLocalDateKey();
  const yesterday = getYesterdayDateKey();

  if (progress.lastActiveDate === today) {
    return {
      currentStreak: Math.max(1, progress.currentStreak),
      longestStreak: Math.max(progress.longestStreak, Math.max(1, progress.currentStreak)),
      lastActiveDate: today,
      streakIncreased: false,
      earnedShield: false,
    };
  }

  const nextStreak = progress.lastActiveDate === yesterday ? progress.currentStreak + 1 : 1;
  const currentShields = progress.streakShields ?? DEFAULT_STREAK_SHIELDS;
  // Earn a Grace Shield at every 7-day consistency milestone (up to MAX_STREAK_SHIELDS)
  const earnedShield =
    nextStreak > 0 && nextStreak % 7 === 0 && currentShields < MAX_STREAK_SHIELDS;

  return {
    currentStreak: nextStreak,
    longestStreak: Math.max(progress.longestStreak, nextStreak),
    lastActiveDate: today,
    streakIncreased: true,
    earnedShield,
  };
}

export function evaluateNewAchievements(
  progress: UserProgress,
  accuracy?: number,
): { newAchievementIds: string[]; bonusXp: number } {
  const existing = new Set(progress.unlockedAchievementIds);
  const newlyUnlocked: string[] = [];

  if (progress.completedLessonIds.length >= 1 && !existing.has('first-steps')) {
    newlyUnlocked.push('first-steps');
  }
  if (accuracy === 100 && !existing.has('sharp-mind')) {
    newlyUnlocked.push('sharp-mind');
  }
  if (
    (progress.dailyScriptureDates.length >= 1 || (progress.chaptersRead?.length ?? 0) >= 1) &&
    !existing.has('daily-reader')
  ) {
    newlyUnlocked.push('daily-reader');
  }
  if (progress.currentStreak >= 3 && !existing.has('streak-3')) {
    newlyUnlocked.push('streak-3');
  }
  if (progress.totalXp >= 300 && !existing.has('scholar-300')) {
    newlyUnlocked.push('scholar-300');
  }

  const finishedAnyJourney = JOURNEYS.some((journey) => {
    const lessonIds = journey.units.flatMap((u) => u.lessons.map((l) => l.id));
    return lessonIds.every((id) => progress.completedLessonIds.includes(id));
  });
  if (finishedAnyJourney && !existing.has('journey-finisher')) {
    newlyUnlocked.push('journey-finisher');
  }

  const bonusXp = newlyUnlocked.reduce((sum, id) => {
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    return sum + (def?.xpBonus ?? 0);
  }, 0);

  return { newAchievementIds: newlyUnlocked, bonusXp };
}

export async function loadOrCreateUserProgress(
  user: User,
): Promise<{ progress: UserProgress; rolloverNotice: StreakRolloverNotice | null }> {
  const userPath = `users/${user.uid}`;
  const privatePath = `users/${user.uid}/private/profile`;
  const userRef = doc(db, 'users', user.uid);
  const privateRef = doc(db, 'users', user.uid, 'private', 'profile');

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data() as UserProgress;
      const localChapters = loadLocalChaptersRead();
      const localShield = loadLocalShieldState();
      const mergedChapters = Array.from(
        new Set([...(data.chaptersRead ?? []), ...localChapters]),
      ).slice(0, 1200);
      const hydrated: UserProgress = {
        ...data,
        chaptersRead: mergedChapters,
        streakShields:
          typeof data.streakShields === 'number' ? data.streakShields : localShield.streakShields,
        lastShieldUsedDate: data.lastShieldUsedDate ?? localShield.lastShieldUsedDate,
      };
      const { normalized, notice } = evaluateDateRollover(hydrated);
      saveLocalChaptersRead(normalized.chaptersRead ?? []);
      saveLocalShieldState(
        normalized.streakShields ?? DEFAULT_STREAK_SHIELDS,
        normalized.lastShieldUsedDate,
      );
      const isBootstrapAdmin = user.email === 'godswillyhurhighnezz@gmail.com' && user.emailVerified;
      return {
        progress: {
          ...normalized,
          role: isBootstrapAdmin ? 'admin' : normalized.role,
        },
        rolloverNotice: notice,
      };
    }

    const today = getLocalDateKey();
    const weekStart = getWeekStartKey();
    const guest = createGuestProgress();
    const initial: UserProgress = {
      uid: user.uid,
      displayName: (user.displayName || 'Learner').slice(0, 80),
      ...(user.photoURL ? { photoURL: user.photoURL.slice(0, 500) } : {}),
      totalXp: 0,
      level: 1,
      currentStreak: 0,
      longestStreak: 0,
      lastActiveDate: '',
      streakShields: guest.streakShields ?? DEFAULT_STREAK_SHIELDS,
      dailyGoalXp: guest.dailyGoalXp ?? 50,
      todayXp: 0,
      todayDate: today,
      weeklyXp: 0,
      weeklyStartDate: weekStart,
      weeklyLessonIds: [],
      weeklyDailyScriptureDates: [],
      activeJourneyId: guest.activeJourneyId || JOURNEYS[0].id,
      completedLessonIds: [],
      chaptersRead: guest.chaptersRead ?? [],
      unlockedAchievementIds: [],
      claimedChallengeIds: [],
      dailyScriptureDates: [],
      bibleGoals: loadGuestBibleGoals(),
      booksRead: loadGuestBooksRead(),
      studyAlarm: loadGuestStudyAlarm(),
      showOnLeaderboard: true,
      onboardingCompleted: guest.onboardingCompleted ?? false,
      role: 'learner',
    };

    const baseDocPayload = {
      uid: initial.uid,
      displayName: initial.displayName,
      ...(initial.photoURL ? { photoURL: initial.photoURL } : {}),
      totalXp: 0,
      level: 1,
      currentStreak: 0,
      longestStreak: 0,
      lastActiveDate: '',
      dailyGoalXp: initial.dailyGoalXp,
      todayXp: 0,
      todayDate: today,
      weeklyXp: 0,
      weeklyStartDate: weekStart,
      activeJourneyId: initial.activeJourneyId,
      completedLessonIds: [],
      unlockedAchievementIds: [],
      claimedChallengeIds: [],
      dailyScriptureDates: [],
      bibleGoals: initial.bibleGoals ?? [],
      booksRead: initial.booksRead ?? [],
      studyAlarm: initial.studyAlarm ?? DEFAULT_STUDY_ALARM,
      showOnLeaderboard: true,
      onboardingCompleted: initial.onboardingCompleted,
      role: 'learner',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const writeInitial = async (includeExtendedFields: boolean) => {
      const batch = writeBatch(db);
      batch.set(
        userRef,
        includeExtendedFields
          ? {
              ...baseDocPayload,
              streakShields: initial.streakShields ?? DEFAULT_STREAK_SHIELDS,
              chaptersRead: initial.chaptersRead ?? [],
              weeklyLessonIds: [],
              weeklyDailyScriptureDates: [],
            }
          : baseDocPayload,
      );
      if (user.email) {
        batch.set(privateRef, {
          uid: user.uid,
          email: user.email.slice(0, 200),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(doc(db, 'leaderboard', user.uid), {
        uid: user.uid,
        displayName: initial.displayName,
        ...(initial.photoURL ? { photoURL: initial.photoURL } : {}),
        totalXp: 0,
        weeklyXp: 0,
        level: 1,
        currentStreak: 0,
        showOnLeaderboard: true,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    };

    try {
      await writeInitial(true);
    } catch {
      // Fallback if deployed Firestore rules haven't been updated with Sprint 1 fields yet
      await writeInitial(false);
    }

    const isBootstrapAdmin = user.email === 'godswillyhurhighnezz@gmail.com' && user.emailVerified;
    return {
      progress: {
        ...initial,
        role: isBootstrapAdmin ? 'admin' : 'learner',
      },
      rolloverNotice: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${userPath} / ${privatePath}`);
  }
}

export async function updateUserPreferences(
  uid: string,
  updates: Partial<
    Pick<
      UserProgress,
      | 'dailyGoalXp'
      | 'activeJourneyId'
      | 'showOnLeaderboard'
      | 'onboardingCompleted'
      | 'displayName'
      | 'bibleGoals'
      | 'booksRead'
      | 'studyAlarm'
    >
  >,
  current: UserProgress,
): Promise<void> {
  const userRef = doc(db, 'users', uid);
  const path = `users/${uid}`;
  try {
    const batch = writeBatch(db);
    batch.update(userRef, {
      ...updates,
      updatedAt: serverTimestamp(),
    });

    if (
      updates.showOnLeaderboard !== undefined ||
      updates.displayName !== undefined
    ) {
      batch.set(
        doc(db, 'leaderboard', uid),
        {
          uid,
          displayName: (updates.displayName ?? current.displayName).slice(0, 80),
          ...(current.photoURL ? { photoURL: current.photoURL } : {}),
          totalXp: current.totalXp,
          weeklyXp: current.weeklyXp,
          level: current.level,
          currentStreak: current.currentStreak,
          showOnLeaderboard: updates.showOnLeaderboard ?? current.showOnLeaderboard,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function persistRewardedActivity(params: {
  user: User | null;
  current: UserProgress;
  claimId: string;
  activityType:
    | 'lesson'
    | 'daily_scripture'
    | 'weekly_challenge'
    | 'bible_chapter'
    | 'memory_review';
  activityId: string;
  xpAwarded: number;
  accuracy?: number;
  receiptSignature?: string;
  completedLessonId?: string;
  completedChapterKey?: string;
  completedBookName?: string;
  dailyDateKey?: string;
  claimedChallengeKey?: string;
}): Promise<{
  nextProgress: UserProgress;
  newAchievementIds: string[];
  leveledUp: boolean;
  previousLevel: number;
  streakIncreased: boolean;
  earnedShield: boolean;
  journeyCompleted: boolean;
  totalXpGained: number;
}> {
  const rolled = normalizeDateRollover(params.current);
  const previousLevel = rolled.level;

  const nextCompleted =
    params.completedLessonId && !rolled.completedLessonIds.includes(params.completedLessonId)
      ? [...rolled.completedLessonIds, params.completedLessonId]
      : rolled.completedLessonIds;

  const nextWeeklyLessonIds =
    params.completedLessonId && !(rolled.weeklyLessonIds ?? []).includes(params.completedLessonId)
      ? [...(rolled.weeklyLessonIds ?? []), params.completedLessonId]
      : (rolled.weeklyLessonIds ?? []);

  const nextChaptersRead =
    params.completedChapterKey && !(rolled.chaptersRead ?? []).includes(params.completedChapterKey)
      ? [...(rolled.chaptersRead ?? []), params.completedChapterKey]
      : (rolled.chaptersRead ?? []);

  const nextBooksRead =
    params.completedBookName && !(rolled.booksRead ?? []).includes(params.completedBookName)
      ? [...(rolled.booksRead ?? []), params.completedBookName]
      : (rolled.booksRead ?? []);

  const nextDailyDates =
    params.dailyDateKey && !rolled.dailyScriptureDates.includes(params.dailyDateKey)
      ? [...rolled.dailyScriptureDates, params.dailyDateKey]
      : rolled.dailyScriptureDates;

  const nextWeeklyDailyDates =
    params.dailyDateKey && !(rolled.weeklyDailyScriptureDates ?? []).includes(params.dailyDateKey)
      ? [...(rolled.weeklyDailyScriptureDates ?? []), params.dailyDateKey]
      : (rolled.weeklyDailyScriptureDates ?? []);

  const nextClaimedChallenges =
    params.claimedChallengeKey && !rolled.claimedChallengeIds.includes(params.claimedChallengeKey)
      ? [...rolled.claimedChallengeIds, params.claimedChallengeKey]
      : rolled.claimedChallengeIds;

  const streakUpdate = calculateUpdatedStreak(rolled);
  const baseShields = rolled.streakShields ?? DEFAULT_STREAK_SHIELDS;
  const challengeShield =
    params.activityType === 'weekly_challenge' && baseShields < MAX_STREAK_SHIELDS;
  const earnedShield = streakUpdate.earnedShield || challengeShield;
  const nextShields = Math.min(MAX_STREAK_SHIELDS, baseShields + (earnedShield ? 1 : 0));

  const interim: UserProgress = {
    ...rolled,
    totalXp: rolled.totalXp + params.xpAwarded,
    todayXp: rolled.todayXp + params.xpAwarded,
    weeklyXp: rolled.weeklyXp + params.xpAwarded,
    currentStreak: streakUpdate.currentStreak,
    longestStreak: streakUpdate.longestStreak,
    lastActiveDate: streakUpdate.lastActiveDate,
    streakShields: nextShields,
    completedLessonIds: nextCompleted,
    weeklyLessonIds: nextWeeklyLessonIds,
    chaptersRead: nextChaptersRead,
    booksRead: nextBooksRead,
    dailyScriptureDates: nextDailyDates,
    weeklyDailyScriptureDates: nextWeeklyDailyDates,
    claimedChallengeIds: nextClaimedChallenges,
  };

  const { newAchievementIds, bonusXp } = evaluateNewAchievements(interim, params.accuracy);
  const totalXpGained = Math.min(150, params.xpAwarded + bonusXp);

  const finalTotalXp = rolled.totalXp + totalXpGained;
  const levelInfo = computeLevelFromXp(finalTotalXp);

  const nextProgress: UserProgress = {
    ...interim,
    totalXp: finalTotalXp,
    todayXp: rolled.todayXp + totalXpGained,
    weeklyXp: rolled.weeklyXp + totalXpGained,
    level: levelInfo.level,
    unlockedAchievementIds: [...rolled.unlockedAchievementIds, ...newAchievementIds],
  };

  let journeyCompleted = false;
  if (params.completedLessonId) {
    const journey = getJourneyById(rolled.activeJourneyId) ?? JOURNEYS.find((j) =>
      j.units.some((u) => u.lessons.some((l) => l.id === params.completedLessonId)),
    );
    if (journey) {
      const allIds = journey.units.flatMap((u) => u.lessons.map((l) => l.id));
      const wasDoneBefore = allIds.every((id) => rolled.completedLessonIds.includes(id));
      const isDoneNow = allIds.every((id) => nextCompleted.includes(id));
      journeyCompleted = !wasDoneBefore && isDoneNow;
    }
  }

  // Always persist local caches so chapters read, shields, and guest progress never vanish
  saveLocalChaptersRead(nextProgress.chaptersRead ?? []);
  saveLocalShieldState(
    nextProgress.streakShields ?? DEFAULT_STREAK_SHIELDS,
    nextProgress.lastShieldUsedDate,
  );
  if (!params.user) {
    saveGuestProgress(nextProgress);
  }

  if (params.user && auth.currentUser) {
    const uid = params.user.uid;
    const claimRef = doc(db, 'users', uid, 'rewardClaims', params.claimId);
    const userRef = doc(db, 'users', uid);

    const commitProgress = async (includeExtendedFields: boolean) => {
      const existingClaim = await getDoc(claimRef);
      const batch = writeBatch(db);

      if (!existingClaim.exists() && totalXpGained > 0) {
        const claimActivityType =
          !includeExtendedFields &&
          (params.activityType === 'bible_chapter' || params.activityType === 'memory_review')
            ? 'daily_scripture'
            : params.activityType;
        batch.set(claimRef, {
          claimId: params.claimId,
          uid,
          activityType: claimActivityType,
          activityId: params.activityId,
          xpAwarded: totalXpGained,
          ...(params.accuracy !== undefined ? { accuracy: params.accuracy } : {}),
          ...(params.receiptSignature ? { receiptSignature: params.receiptSignature.slice(0, 128) } : {}),
          createdAt: serverTimestamp(),
        });
      }

      const baseUserPayload: Record<string, unknown> = {
        totalXp: existingClaim.exists() ? rolled.totalXp : nextProgress.totalXp,
        level: existingClaim.exists() ? rolled.level : nextProgress.level,
        currentStreak: nextProgress.currentStreak,
        longestStreak: nextProgress.longestStreak,
        lastActiveDate: nextProgress.lastActiveDate,
        todayXp: existingClaim.exists() ? rolled.todayXp : nextProgress.todayXp,
        todayDate: nextProgress.todayDate,
        weeklyXp: existingClaim.exists() ? rolled.weeklyXp : nextProgress.weeklyXp,
        weeklyStartDate: nextProgress.weeklyStartDate,
        completedLessonIds: nextProgress.completedLessonIds,
        unlockedAchievementIds: nextProgress.unlockedAchievementIds,
        claimedChallengeIds: nextProgress.claimedChallengeIds,
        dailyScriptureDates: nextProgress.dailyScriptureDates,
        updatedAt: serverTimestamp(),
      };

      const extendedUserPayload: Record<string, unknown> = includeExtendedFields
        ? {
            ...baseUserPayload,
            streakShields: nextProgress.streakShields ?? DEFAULT_STREAK_SHIELDS,
            ...(nextProgress.lastShieldUsedDate
              ? { lastShieldUsedDate: nextProgress.lastShieldUsedDate }
              : {}),
            chaptersRead: nextProgress.chaptersRead ?? [],
            weeklyLessonIds: nextProgress.weeklyLessonIds ?? [],
            weeklyDailyScriptureDates: nextProgress.weeklyDailyScriptureDates ?? [],
            booksRead: nextProgress.booksRead ?? [],
          }
        : baseUserPayload;

      batch.update(userRef, extendedUserPayload);

      batch.set(
        doc(db, 'leaderboard', uid),
        {
          uid,
          displayName: nextProgress.displayName.slice(0, 80),
          ...(nextProgress.photoURL ? { photoURL: nextProgress.photoURL } : {}),
          totalXp: existingClaim.exists() ? rolled.totalXp : nextProgress.totalXp,
          weeklyXp: existingClaim.exists() ? rolled.weeklyXp : nextProgress.weeklyXp,
          level: existingClaim.exists() ? rolled.level : nextProgress.level,
          currentStreak: nextProgress.currentStreak,
          showOnLeaderboard: nextProgress.showOnLeaderboard,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );

      await batch.commit();
    };

    try {
      await commitProgress(true);
    } catch {
      try {
        await commitProgress(false);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${uid}/rewardClaims/${params.claimId}`);
      }
    }
  }

  return {
    nextProgress,
    newAchievementIds,
    leveledUp: nextProgress.level > previousLevel,
    previousLevel,
    streakIncreased: streakUpdate.streakIncreased,
    earnedShield,
    journeyCompleted,
    totalXpGained,
  };
}

export async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
  try {
    const q = query(
      collection(db, 'leaderboard'),
      where('showOnLeaderboard', '==', true),
      orderBy('totalXp', 'desc'),
      limit(20),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as LeaderboardEntry);
  } catch {
    // Fallback query without composite index if index is still building
    try {
      const q = query(collection(db, 'leaderboard'), where('showOnLeaderboard', '==', true), limit(25));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => d.data() as LeaderboardEntry)
        .sort((a, b) => b.totalXp - a.totalXp);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'leaderboard');
    }
  }
}

export async function fetchAdminConfig(): Promise<AdminChallengeConfig | null> {
  try {
    const snap = await getDoc(doc(db, 'appConfig', 'challenges'));
    if (!snap.exists()) return null;
    return snap.data() as AdminChallengeConfig;
  } catch {
    return null;
  }
}

export async function saveAdminConfig(
  uid: string,
  title: string,
  targetXp: number,
): Promise<void> {
  const ref = doc(db, 'appConfig', 'challenges');
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        featuredChallengeTitle: title.slice(0, 120),
        featuredChallengeTargetXp: Math.min(2000, Math.max(20, Math.round(targetXp))),
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        featuredChallengeTitle: title.slice(0, 120),
        featuredChallengeTargetXp: Math.min(2000, Math.max(20, Math.round(targetXp))),
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'appConfig/challenges');
  }
}
