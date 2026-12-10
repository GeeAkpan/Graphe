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
    if (metric === 'lessons') return progress.completedLessonIds.length;
    return progress.dailyScriptureDates.length;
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
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#173D2D]">
            Challenges & Milestones
          </h1>
          <p className="text-sm text-[#252A26]/75 mt-1">
            Stay consistent with weekly goals, unlock badges, and celebrate steady learning.
          </p>
        </div>

        <div className="w-full sm:w-auto grid grid-cols-3 sm:inline-flex items-center gap-1 p-1.5 rounded-2xl bg-[#DCE5D9]/70 border border-[#173D2D]/10 sm:self-start">
          {(
            [
              { id: 'challenges', label: 'Weekly Challenges', shortLabel: 'Challenges' },
              { id: 'achievements', label: 'Badges', shortLabel: 'Badges' },
              { id: 'leaderboard', label: 'Leaderboard', shortLabel: 'Leaders' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                playTapSound();
                setTab(item.id);
              }}
              className={`min-h-[42px] px-2 sm:px-3.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all cursor-pointer whitespace-nowrap truncate ${
                tab === item.id
                  ? 'bg-[#173D2D] text-[#F5F0E5] shadow-xs'
                  : 'text-[#173D2D]/80 hover:text-[#173D2D]'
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
            <div className="rounded-2xl bg-[#173D2D] text-[#F5F0E5] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#C5A46D]">Community Spotlight</p>
                <p className="font-display text-lg font-extrabold">
                  {adminConfig.featuredChallengeTitle}
                </p>
              </div>
              <span className="text-sm font-bold text-[#DCE5D9] tabular-nums">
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
                  className="rounded-3xl bg-[#FCF9F2] border border-[#173D2D]/12 p-5 shadow-sm flex flex-col justify-between gap-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="w-10 h-10 rounded-2xl bg-[#F8F0DC] flex items-center justify-center">
                        <ModernTrophyIcon size={22} />
                      </div>
                      <span className="font-display text-sm font-extrabold text-[#1E7F4F] tabular-nums">
                        +{challenge.xpReward} XP
                      </span>
                    </div>

                    <div>
                      <h2 className="font-display text-base font-extrabold text-[#173D2D]">
                        {challenge.title}
                      </h2>
                      <p className="text-xs text-[#252A26]/75 mt-1 leading-relaxed">
                        {challenge.description}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs font-semibold text-[#173D2D] tabular-nums">
                        <span>Progress</span>
                        <span>
                          {Math.min(currentVal, challenge.target)} / {challenge.target}
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-[#DCE5D9] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            claimed || readyToClaim ? 'bg-[#1E7F4F]' : 'bg-[#C5A46D]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {claimed ? (
                    <div className="min-h-[44px] rounded-2xl bg-[#E5F4EC] text-[#1E7F4F] font-display font-bold text-sm flex items-center justify-center gap-2">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Reward Claimed</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!readyToClaim || claimingId === challenge.id}
                      onClick={async () => {
                        setClaimingId(challenge.id);
                        try {
                          await onClaimChallenge(challenge.id, currentVal);
                        } finally {
                          setClaimingId(null);
                        }
                      }}
                      className={`min-h-[44px] rounded-2xl font-display font-bold text-sm flex items-center justify-center gap-2 transition-all ${
                        readyToClaim
                          ? 'bg-[#C5A46D] hover:bg-[#D2B37E] text-[#173D2D] border-b-4 border-[#97763E] cursor-pointer'
                          : 'bg-[#F5F0E5] text-[#252A26]/45 border border-[#173D2D]/10 cursor-not-allowed'
                      }`}
                    >
                      <ModernXpIcon size={18} />
                      <span>
                        {claimingId === challenge.id
                          ? 'Validating...'
                          : readyToClaim
                            ? 'Claim Reward'
                            : 'In Progress'}
                      </span>
                    </button>
                  )}
                </motion.div>
              );
            })}
          </div>

          {/* Admin Challenge Manager (strictly visible to verified admins) */}
          {progress.role === 'admin' && (
            <form
              onSubmit={handleSaveAdmin}
              className="rounded-3xl bg-[#FCF9F2] border border-[#173D2D]/20 p-6 space-y-4 shadow-sm"
            >
              <div className="flex items-center gap-2.5 text-[#173D2D]">
                <Settings2 className="w-5 h-5 text-[#C5A46D]" />
                <h3 className="font-display text-base font-extrabold">
                  Administrator · Featured Weekly Spotlight
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="sm:col-span-2 block space-y-1">
                  <span className="text-xs font-bold text-[#173D2D]/80">Spotlight Title</span>
                  <input
                    type="text"
                    maxLength={120}
                    value={adminTitle}
                    onChange={(e) => setAdminTitle(e.target.value)}
                    placeholder="e.g. Week of Psalms Reading Goal"
                    className="w-full min-h-[44px] rounded-xl bg-[#F5F0E5] border border-[#173D2D]/20 px-3.5 text-sm text-[#252A26]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-bold text-[#173D2D]/80">Target XP</span>
                  <input
                    type="number"
                    min={20}
                    max={2000}
                    value={adminTargetXp}
                    onChange={(e) => setAdminTargetXp(Number(e.target.value))}
                    className="w-full min-h-[44px] rounded-xl bg-[#F5F0E5] border border-[#173D2D]/20 px-3.5 text-sm text-[#252A26] tabular-nums"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-[#1E7F4F] font-semibold">
                  {adminSavedMsg ?? ''}
                </span>
                <button
                  type="submit"
                  disabled={savingAdmin}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#173D2D] hover:bg-[#235741] text-[#F5F0E5] text-sm font-bold cursor-pointer"
                >
                  {savingAdmin ? 'Saving...' : 'Save Spotlight'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Tab 2: Achievement Badges */}
      {tab === 'achievements' && (
        <div className="space-y-5">
          <div className="rounded-3xl bg-[#FCF9F2] border border-[#173D2D]/12 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
              <div className="font-display text-2xl font-extrabold text-[#173D2D] tabular-nums">
                <AnimatedNumber value={progress.unlockedAchievementIds.length} /> / {ACHIEVEMENTS.length}
              </div>
              <div className="text-xs text-[#252A26]/65">Badges earned</div>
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
                      ? 'bg-[#FCF9F2] border-[#C5A46D]/60 shadow-sm'
                      : 'bg-[#F5F0E5]/70 border-[#173D2D]/10 opacity-80'
                  }`}
                >
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                      unlocked
                        ? 'bg-[#173D2D] text-[#C5A46D]'
                        : 'bg-[#DCE5D9] text-[#252A26]/45'
                    }`}
                  >
                    {unlocked ? renderAchievementIcon(ach.icon) : <Lock className="w-5 h-5" />}
                  </div>
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-extrabold text-[#173D2D]">
                        {ach.title}
                      </h3>
                      <span
                        className={`text-xs font-bold tabular-nums ${
                          unlocked ? 'text-[#1E7F4F]' : 'text-[#252A26]/55'
                        }`}
                      >
                        +{ach.xpBonus} XP
                      </span>
                    </div>
                    <p className="text-xs text-[#252A26]/75 leading-relaxed">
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
          <div className="rounded-3xl bg-[#FCF9F2] border border-[#173D2D]/12 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-[#DCE5D9] flex items-center justify-center shrink-0">
                <ModernUsersIcon size={22} />
              </div>
              <div>
                <h2 className="font-display text-base font-extrabold text-[#173D2D]">
                  Community Leaderboard (Optional)
                </h2>
                <p className="text-xs text-[#252A26]/75 mt-0.5">
                  Share your study momentum with fellow learners, or keep your learning private.
                </p>
              </div>
            </div>

            {isSignedIn ? (
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  onToggleLeaderboard(!progress.showOnLeaderboard);
                }}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  progress.showOnLeaderboard
                    ? 'bg-[#1E7F4F] text-white border-[#1E7F4F]'
                    : 'bg-[#F5F0E5] text-[#173D2D] border-[#173D2D]/20'
                }`}
              >
                {progress.showOnLeaderboard ? 'Visible on Leaderboard' : 'Hidden (Opt In)'}
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#173D2D] text-[#F5F0E5] text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
              >
                Sign in to Join
              </button>
            )}
          </div>

          <div className="rounded-3xl bg-[#FCF9F2] border border-[#173D2D]/12 overflow-hidden shadow-sm">
            {loadingBoard ? (
              <div className="p-8 text-center text-sm text-[#252A26]/65">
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
              <div className="divide-y divide-[#173D2D]/10">
                {leaderboard.map((entry, idx) => {
                  const isMe = entry.uid === progress.uid;
                  return (
                    <div
                      key={entry.uid}
                      className={`px-5 py-4 flex items-center justify-between gap-4 ${
                        isMe ? 'bg-[#DCE5D9]/45' : ''
                      }`}
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-xl flex items-center justify-center font-display text-sm font-extrabold tabular-nums shrink-0 ${
                            idx === 0
                              ? 'bg-[#C5A46D] text-[#173D2D]'
                              : idx === 1
                                ? 'bg-[#DCE5D9] text-[#173D2D]'
                                : idx === 2
                                  ? 'bg-[#FCEEE4] text-[#D96B27]'
                                  : 'bg-[#F5F0E5] text-[#252A26]/70'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="font-display text-sm font-bold text-[#173D2D] truncate">
                            {entry.displayName} {isMe ? '(You)' : ''}
                          </p>
                          <p className="text-xs text-[#252A26]/65 tabular-nums">
                            Level {entry.level} · {entry.currentStreak}d streak
                          </p>
                        </div>
                      </div>
                      <div className="font-display text-base font-extrabold text-[#173D2D] tabular-nums shrink-0">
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
