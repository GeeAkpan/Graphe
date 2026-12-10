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

export interface UserProgress {
  uid: string;
  displayName: string;
  photoURL?: string;
  totalXp: number;
  level: number;
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string;
  dailyGoalXp: number;
  todayXp: number;
  todayDate: string;
  weeklyXp: number;
  weeklyStartDate: string;
  activeJourneyId: string;
  completedLessonIds: string[];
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

export function createGuestProgress(): UserProgress {
  const today = getLocalDateKey();
  const weekStart = getWeekStartKey();
  return {
    uid: 'guest',
    displayName: 'Guest Learner',
    totalXp: 0,
    level: 1,
    currentStreak: 0,
    longestStreak: 0,
    lastActiveDate: '',
    dailyGoalXp: 50,
    todayXp: 0,
    todayDate: today,
    weeklyXp: 0,
    weeklyStartDate: weekStart,
    activeJourneyId: JOURNEYS[0].id,
    completedLessonIds: [],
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
}

const GUEST_GOALS_KEY = 'graphe_guest_bible_goals';
const GUEST_BOOKS_KEY = 'graphe_guest_books_read';
const GUEST_ALARM_KEY = 'graphe_study_alarm';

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

export function normalizeDateRollover(progress: UserProgress): UserProgress {
  const today = getLocalDateKey();
  const weekStart = getWeekStartKey();
  const yesterday = getYesterdayDateKey();

  let currentStreak = progress.currentStreak;
  if (
    progress.lastActiveDate &&
    progress.lastActiveDate !== today &&
    progress.lastActiveDate !== yesterday
  ) {
    currentStreak = 0;
  }

  return {
    ...progress,
    currentStreak,
    todayXp: progress.todayDate === today ? progress.todayXp : 0,
    todayDate: today,
    weeklyXp: progress.weeklyStartDate === weekStart ? progress.weeklyXp : 0,
    weeklyStartDate: weekStart,
  };
}

export function calculateUpdatedStreak(progress: UserProgress): {
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string;
  streakIncreased: boolean;
} {
  const today = getLocalDateKey();
  const yesterday = getYesterdayDateKey();

  if (progress.lastActiveDate === today) {
    return {
      currentStreak: Math.max(1, progress.currentStreak),
      longestStreak: Math.max(progress.longestStreak, Math.max(1, progress.currentStreak)),
      lastActiveDate: today,
      streakIncreased: false,
    };
  }

  const nextStreak = progress.lastActiveDate === yesterday ? progress.currentStreak + 1 : 1;
  return {
    currentStreak: nextStreak,
    longestStreak: Math.max(progress.longestStreak, nextStreak),
    lastActiveDate: today,
    streakIncreased: true,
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
  if (progress.dailyScriptureDates.length >= 1 && !existing.has('daily-reader')) {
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

export async function loadOrCreateUserProgress(user: User): Promise<UserProgress> {
  const userPath = `users/${user.uid}`;
  const privatePath = `users/${user.uid}/private/profile`;
  const userRef = doc(db, 'users', user.uid);
  const privateRef = doc(db, 'users', user.uid, 'private', 'profile');

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data() as UserProgress;
      const normalized = normalizeDateRollover(data);
      const isBootstrapAdmin = user.email === 'godswillyhurhighnezz@gmail.com' && user.emailVerified;
      return {
        ...normalized,
        role: isBootstrapAdmin ? 'admin' : normalized.role,
      };
    }

    const today = getLocalDateKey();
    const weekStart = getWeekStartKey();
    const initial: UserProgress = {
      uid: user.uid,
      displayName: (user.displayName || 'Learner').slice(0, 80),
      ...(user.photoURL ? { photoURL: user.photoURL.slice(0, 500) } : {}),
      totalXp: 0,
      level: 1,
      currentStreak: 0,
      longestStreak: 0,
      lastActiveDate: '',
      dailyGoalXp: 50,
      todayXp: 0,
      todayDate: today,
      weeklyXp: 0,
      weeklyStartDate: weekStart,
      activeJourneyId: JOURNEYS[0].id,
      completedLessonIds: [],
      unlockedAchievementIds: [],
      claimedChallengeIds: [],
      dailyScriptureDates: [],
      bibleGoals: loadGuestBibleGoals(),
      booksRead: loadGuestBooksRead(),
      studyAlarm: loadGuestStudyAlarm(),
      showOnLeaderboard: true,
      onboardingCompleted: false,
      role: 'learner',
    };

    const batch = writeBatch(db);
    batch.set(userRef, {
      ...initial,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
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

    const isBootstrapAdmin = user.email === 'godswillyhurhighnezz@gmail.com' && user.emailVerified;
    return {
      ...initial,
      role: isBootstrapAdmin ? 'admin' : 'learner',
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
      'dailyGoalXp' | 'activeJourneyId' | 'showOnLeaderboard' | 'onboardingCompleted' | 'displayName' | 'bibleGoals' | 'booksRead' | 'studyAlarm'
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
  activityType: 'lesson' | 'daily_scripture' | 'weekly_challenge';
  activityId: string;
  xpAwarded: number;
  accuracy?: number;
  receiptSignature?: string;
  completedLessonId?: string;
  dailyDateKey?: string;
  claimedChallengeKey?: string;
}): Promise<{
  nextProgress: UserProgress;
  newAchievementIds: string[];
  leveledUp: boolean;
  previousLevel: number;
  streakIncreased: boolean;
  journeyCompleted: boolean;
  totalXpGained: number;
}> {
  const rolled = normalizeDateRollover(params.current);
  const previousLevel = rolled.level;

  const nextCompleted =
    params.completedLessonId && !rolled.completedLessonIds.includes(params.completedLessonId)
      ? [...rolled.completedLessonIds, params.completedLessonId]
      : rolled.completedLessonIds;

  const nextDailyDates =
    params.dailyDateKey && !rolled.dailyScriptureDates.includes(params.dailyDateKey)
      ? [...rolled.dailyScriptureDates, params.dailyDateKey]
      : rolled.dailyScriptureDates;

  const nextClaimedChallenges =
    params.claimedChallengeKey && !rolled.claimedChallengeIds.includes(params.claimedChallengeKey)
      ? [...rolled.claimedChallengeIds, params.claimedChallengeKey]
      : rolled.claimedChallengeIds;

  const streakUpdate = calculateUpdatedStreak(rolled);

  const interim: UserProgress = {
    ...rolled,
    totalXp: rolled.totalXp + params.xpAwarded,
    todayXp: rolled.todayXp + params.xpAwarded,
    weeklyXp: rolled.weeklyXp + params.xpAwarded,
    currentStreak: streakUpdate.currentStreak,
    longestStreak: streakUpdate.longestStreak,
    lastActiveDate: streakUpdate.lastActiveDate,
    completedLessonIds: nextCompleted,
    dailyScriptureDates: nextDailyDates,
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

  if (params.user && auth.currentUser) {
    const uid = params.user.uid;
    const claimRef = doc(db, 'users', uid, 'rewardClaims', params.claimId);
    const userRef = doc(db, 'users', uid);

    try {
      const existingClaim = await getDoc(claimRef);
      const batch = writeBatch(db);

      if (!existingClaim.exists() && totalXpGained > 0) {
        batch.set(claimRef, {
          claimId: params.claimId,
          uid,
          activityType: params.activityType,
          activityId: params.activityId,
          xpAwarded: totalXpGained,
          ...(params.accuracy !== undefined ? { accuracy: params.accuracy } : {}),
          ...(params.receiptSignature ? { receiptSignature: params.receiptSignature.slice(0, 128) } : {}),
          createdAt: serverTimestamp(),
        });
      }

      const safeUserPayload: Record<string, unknown> = {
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

      batch.update(userRef, safeUserPayload);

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
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}/rewardClaims/${params.claimId}`);
    }
  }

  return {
    nextProgress,
    newAchievementIds,
    leveledUp: nextProgress.level > previousLevel,
    previousLevel,
    streakIncreased: streakUpdate.streakIncreased,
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
