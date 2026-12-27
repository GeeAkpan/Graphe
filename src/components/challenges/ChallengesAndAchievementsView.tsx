import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Lock,
  Settings2,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ModernAwardIcon,
  ModernBookIcon,
  ModernCompassIcon,
  ModernCrownIcon,
  ModernStarIcon,
  ModernStreakIcon,
  ModernTrophyIcon,
  ModernUsersIcon,
  ModernXpIcon,
} from '../icons/GrapheIcons';
import {
  fetchAdminConfig,
  fetchLeaderboard,
  getWeekStartKey,
  saveAdminConfig,
  type AdminChallengeConfig,
  type LeaderboardEntry,
  type UserProgress,
} from '../../services/progressService';
import {
  ACHIEVEMENTS,
  WEEKLY_CHALLENGES,
  type AchievementDefinition,
} from '../../shared/curriculum';
import { playTapSound } from '../../utils/sound';
import { AnimatedNumber } from '../common/AnimatedNumber';
import { FolioMascot } from '../mascot/FolioMascot';
import { Badge } from '@/components/wensity/badge';
import { Button } from '@/components/wensity/button';
import { Card } from '@/components/wensity/card';
import { Progress } from '@/components/wensity/progress';

interface ChallengesAndAchievementsViewProps {
  progress: UserProgress;
  isSignedIn: boolean;
  onClaimChallenge: (challengeId: string, currentValue: number) => Promise<void>;
  onToggleLeaderboard: (enabled: boolean) => Promise<void>;
  onSignIn: () => void;
}

export function ChallengesAndAchievementsView({
  progress,
  isSignedIn,
  onClaimChallenge,
  onToggleLeaderboard,
  onSignIn,
}: ChallengesAndAchievementsViewProps) {
  const prefersReducedMotion = useReducedMotion();
  const [tab, setTab] = useState<'challenges' | 'achievements' | 'leaderboard'>('challenges');
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(false);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [adminConfig, setAdminConfig] = useState<AdminChallengeConfig | null>(null);
  const [adminTitle, setAdminTitle] = useState('');
  const [adminTargetXp, setAdminTargetXp] = useState(120);
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [adminSavedMsg, setAdminSavedMsg] = useState<string | null>(null);

  const weekKey = getWeekStartKey();

  useEffect(() => {
    fetchAdminConfig().then((cfg) => {
      if (cfg) {
        setAdminConfig(cfg);
        setAdminTitle(cfg.featuredChallengeTitle);
        setAdminTargetXp(cfg.featuredChallengeTargetXp);
      }
    });
  }, []);

  useEffect(() => {
    if (tab !== 'leaderboard') return;
    setLoadingBoard(true);
    fetchLeaderboard()
      .then((rows) => setLeaderboard(rows))
      .catch(() => setLeaderboard([]))
      .finally(() => setLoadingBoard(false));
  }, [tab, progress.showOnLeaderboard, progress.totalXp]);

  const getMetricProgress = (metric: 'lessons' | 'xp' | 'daily_scriptures'): number => {
    if (metric === 'xp') return progress.weeklyXp;
    if (metric === 'lessons') {
      return progress.weeklyLessonIds
        ? progress.weeklyLessonIds.length
        : progress.completedLessonIds.length;
    }
    return progress.weeklyDailyScriptureDates
      ? progress.weeklyDailyScriptureDates.length
      : progress.dailyScriptureDates.filter((d) => d >= weekKey).length;
  };

  const renderAchievementIcon = (icon: AchievementDefinition['icon']) => {
    switch (icon) {
      case 'flame':
        return <ModernStreakIcon size={24} />;
      case 'star':
        return <ModernStarIcon size={24} />;
      case 'compass':
        return <ModernCompassIcon size={24} />;
      case 'book':
        return <ModernBookIcon size={24} />;
      case 'crown':
        return <ModernCrownIcon size={24} />;
      case 'trophy':
        return <ModernTrophyIcon size={24} />;
      default:
        return <ModernAwardIcon size={24} />;
    }
  };

  const handleSaveAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminTitle.trim() || savingAdmin) return;
    setSavingAdmin(true);
    setAdminSavedMsg(null);
    try {
      await saveAdminConfig(progress.uid, adminTitle.trim(), adminTargetXp);
      setAdminConfig({
        featuredChallengeTitle: adminTitle.trim(),
        featuredChallengeTargetXp: adminTargetXp,
        updatedBy: progress.uid,
      });
      setAdminSavedMsg('Community challenge spotlight updated.');
    } finally {
      setSavingAdmin(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Header + Segmented View Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-5xl font-medium tracking-tight">
            Challenges & milestones
          </h1>
          <p className="text-base text-muted-foreground mt-2">
            Stay consistent with weekly goals, unlock badges, and celebrate steady learning.
          </p>
        </div>

        <div role="tablist" className="w-full sm:w-auto grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 rounded-full bg-muted border border-border sm:self-start">
          {(
            [
              { id: 'challenges', label: 'Weekly challenges', shortLabel: 'Challenges' },
              { id: 'achievements', label: 'Badges', shortLabel: 'Badges' },
              { id: 'leaderboard', label: 'Leaderboard', shortLabel: 'Leaders' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => {
                playTapSound();
                setTab(item.id);
              }}
              className={`min-h-[40px] px-2.5 sm:px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-all cursor-pointer whitespace-nowrap ${
                tab === item.id
                  ? 'bg-surface text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <span className="sm:hidden">{item.shortLabel}</span>
              <span className="hidden sm:inline">{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Tab 1: Weekly Challenges */}
      {tab === 'challenges' && (
        <div className="space-y-5">
          {adminConfig && (
            <div className="rounded-3xl bg-emerald-900 text-white px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-gold">Community spotlight</p>
                <p className="font-display text-2xl font-medium mt-1">
                  {adminConfig.featuredChallengeTitle}
                </p>
              </div>
              <span className="text-sm font-medium text-white/80 tabular-nums">
                Goal: {adminConfig.featuredChallengeTargetXp} XP
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {WEEKLY_CHALLENGES.map((challenge) => {
              const currentVal = getMetricProgress(challenge.metric);
              const pct = Math.min(100, Math.round((currentVal / challenge.target) * 100));
              const scopedKey = `${challenge.id}__${weekKey}`;
              const claimed = progress.claimedChallengeIds.includes(scopedKey);
              const readyToClaim = currentVal >= challenge.target && !claimed;

              return (
                <motion.div
                  key={challenge.id}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex"
                >
                <Card className="p-6 flex flex-col justify-between gap-6 w-full">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="w-11 h-11 rounded-2xl bg-gold/20 flex items-center justify-center">
                        <ModernTrophyIcon size={22} />
                      </div>
                      <Badge variant="brand" size="md" radius="pill">
                        +{challenge.xpReward} XP
                      </Badge>
                    </div>

                    <div>
                      <h2 className="font-display text-xl font-medium">
                        {challenge.title}
                      </h2>
                      <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed">
                        {challenge.description}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between text-sm text-muted-foreground tabular-nums">
                        <span>Progress</span>
                        <span className="font-medium text-foreground">
                          {Math.min(currentVal, challenge.target)} / {challenge.target}
                        </span>
                      </div>
                      <Progress size="md" value={Math.max(pct, 3)} label={`${challenge.title} progress`} />
                    </div>
                  </div>

                  {claimed ? (
                    <div className="min-h-[48px] rounded-2xl bg-emerald-50 text-emerald-800 font-medium text-sm flex items-center justify-center gap-2">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Reward claimed</span>
                    </div>
                  ) : (
                    <Button
                      size="md"
                      variant={readyToClaim ? 'default' : 'secondary'}
                      className="w-full"
                      leftIcon={<ModernXpIcon size={18} />}
                      loading={claimingId === challenge.id}
                      disabled={!readyToClaim || claimingId === challenge.id}
                      onClick={async () => {
                        setClaimingId(challenge.id);
                        try {
                          await onClaimChallenge(challenge.id, currentVal);
                        } finally {
                          setClaimingId(null);
                        }
                      }}
                    >
                      {readyToClaim ? 'Claim reward' : 'In progress'}
                    </Button>
                  )}
                </Card>
                </motion.div>
              );
            })}
          </div>

          {/* Admin Challenge Manager (strictly visible to verified admins) */}
          {progress.role === 'admin' && (
            <form
              onSubmit={handleSaveAdmin}
              className="rounded-3xl bg-surface border border-border p-6 space-y-4 shadow-sm"
            >
              <div className="flex items-center gap-2.5 text-foreground">
                <Settings2 className="w-5 h-5 text-gold-deep" />
                <h3 className="font-display text-xl font-medium">
                  Administrator · featured weekly spotlight
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="sm:col-span-2 block space-y-1">
                  <span className="text-xs font-bold text-muted-foreground">Spotlight title</span>
                  <input
                    type="text"
                    maxLength={120}
                    value={adminTitle}
                    onChange={(e) => setAdminTitle(e.target.value)}
                    placeholder="e.g. Week of Psalms Reading Goal"
                    className="w-full min-h-[44px] rounded-xl bg-ivory border border-border px-3.5 text-sm text-foreground"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-bold text-muted-foreground">Target XP</span>
                  <input
                    type="number"
                    min={20}
                    max={2000}
                    value={adminTargetXp}
                    onChange={(e) => setAdminTargetXp(Number(e.target.value))}
                    className="w-full min-h-[44px] rounded-xl bg-ivory border border-border px-3.5 text-sm text-foreground tabular-nums"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-emerald-700 font-medium">
                  {adminSavedMsg ?? ''}
                </span>
                <Button type="submit" loading={savingAdmin} disabled={savingAdmin}>
                  Save spotlight
                </Button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Tab 2: Achievement Badges */}
      {tab === 'achievements' && (
        <div className="space-y-5">
          <div className="rounded-3xl bg-surface border border-border p-4 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <FolioMascot
              mood={progress.unlockedAchievementIds.length > 0 ? 'proud' : 'waving'}
              size="sm"
              message={
                progress.unlockedAchievementIds.length > 0
                  ? `You've unlocked ${progress.unlockedAchievementIds.length} of ${ACHIEVEMENTS.length} milestones!`
                  : 'Complete your first lesson or Daily Scripture reflection to earn your first badge.'
              }
            />
            <div className="sm:text-right shrink-0 self-end sm:self-auto">
              <div className="font-display text-4xl font-medium tabular-nums">
                <AnimatedNumber value={progress.unlockedAchievementIds.length} /> / {ACHIEVEMENTS.length}
              </div>
              <div className="text-sm text-muted-foreground">Badges earned</div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {ACHIEVEMENTS.map((ach) => {
              const unlocked = progress.unlockedAchievementIds.includes(ach.id);
              return (
                <div
                  key={ach.id}
                  className={`rounded-3xl border p-5 flex items-start gap-4 transition-colors ${
                    unlocked
                      ? 'bg-surface border-gold/60 shadow-sm'
                      : 'bg-muted/60 border-border opacity-80'
                  }`}
                >
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                      unlocked
                        ? 'bg-emerald-800 text-gold'
                        : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {unlocked ? renderAchievementIcon(ach.icon) : <Lock className="w-5 h-5" />}
                  </div>
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-medium leading-snug">
                        {ach.title}
                      </h3>
                      <span
                        className={`text-xs font-semibold tabular-nums ${
                          unlocked ? 'text-emerald-700' : 'text-muted-foreground'
                        }`}
                      >
                        +{ach.xpBonus} XP
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {ach.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 3: Optional Opt-In Leaderboard */}
      {tab === 'leaderboard' && (
        <div className="space-y-5">
          <div className="rounded-3xl bg-surface border border-border p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-emerald-50 flex items-center justify-center shrink-0">
                <ModernUsersIcon size={22} />
              </div>
              <div>
                <h2 className="font-display text-xl font-medium">
                  Community leaderboard (optional)
                </h2>
                <p className="text-sm text-muted-foreground mt-0.5">
                  Share your study momentum with fellow learners, or keep your learning private.
                </p>
              </div>
            </div>

            {isSignedIn ? (
              <Button
                variant={progress.showOnLeaderboard ? 'default' : 'outline'}
                className="shrink-0"
                onClick={() => {
                  playTapSound();
                  onToggleLeaderboard(!progress.showOnLeaderboard);
                }}
              >
                {progress.showOnLeaderboard ? 'Visible on leaderboard' : 'Hidden (opt in)'}
              </Button>
            ) : (
              <Button className="shrink-0" onClick={onSignIn}>
                Sign in to join
              </Button>
            )}
          </div>

          <div className="rounded-3xl bg-surface border border-border overflow-hidden shadow-sm">
            {loadingBoard ? (
              <div className="p-8 text-center text-sm text-muted-foreground">
                Loading community standings...
              </div>
            ) : leaderboard.length === 0 ? (
              <div className="p-8 flex flex-col items-center text-center gap-4">
                <FolioMascot
                  mood="idle"
                  size="md"
                  message="No learners have opted into the public board yet. Sign in and opt in above to lead the way!"
                />
              </div>
            ) : (
              <div className="divide-y divide-border">
                {leaderboard.map((entry, idx) => {
                  const isMe = entry.uid === progress.uid;
                  return (
                    <div
                      key={entry.uid}
                      className={`px-5 py-4 flex items-center justify-between gap-4 ${
                        isMe ? 'bg-emerald-50' : ''
                      }`}
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-semibold tabular-nums shrink-0 ${
                            idx === 0
                              ? 'bg-gold text-emerald-950'
                              : idx === 1
                                ? 'bg-emerald-100 text-emerald-900'
                                : idx === 2
                                  ? 'bg-orange-100 text-orange-700'
                                  : 'bg-muted text-muted-foreground'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="font-medium truncate">
                            {entry.displayName} {isMe ? '(You)' : ''}
                          </p>
                          <p className="text-xs text-muted-foreground tabular-nums">
                            Level {entry.level} · {entry.currentStreak}d streak
                          </p>
                        </div>
                      </div>
                      <div className="font-display text-lg font-medium tabular-nums shrink-0">
                        {entry.totalXp.toLocaleString()} XP
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
