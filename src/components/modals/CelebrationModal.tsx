import { useEffect } from 'react';
import { BookMarked, ShieldCheck } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ACHIEVEMENTS, computeLevelFromXp } from '../../shared/curriculum';
import { triggerCelebrationConfetti } from '../../utils/confetti';
import { playCelebrationSound } from '../../utils/sound';
import { AnimatedNumber } from '../common/AnimatedNumber';
import {
  ModernAwardIcon,
  ModernCrownIcon,
  ModernShareIcon,
  ModernSparklesIcon,
  ModernStreakIcon,
  ModernTrophyIcon,
  ModernXpIcon,
} from '../icons/GrapheIcons';
import { FolioMascot } from '../mascot/FolioMascot';

export interface CelebrationPayload {
  kind: 'lesson' | 'daily_scripture' | 'weekly_challenge' | 'streak' | 'bible_chapter' | 'memory_review';
  title: string;
  subtitle: string;
  xpEarned: number;
  accuracy?: number;
  perfectBonus?: number;
  alreadyCompleted?: boolean;
  newAchievementIds: string[];
  leveledUp: boolean;
  newTotalXp: number;
  currentStreak: number;
  streakIncreased: boolean;
  earnedShield?: boolean;
  journeyCompleted: boolean;
  keyTruth?: string;
  reflectionSaved?: boolean;
}

interface CelebrationModalProps {
  celebration: CelebrationPayload | null;
  onClose: () => void;
  onShare?: (headline: string) => void;
}

export function CelebrationModal({ celebration, onClose, onShare }: CelebrationModalProps) {
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!celebration) return;
    playCelebrationSound();
    const isGrand =
      celebration.leveledUp ||
      celebration.journeyCompleted ||
      celebration.newAchievementIds.length > 0;
    triggerCelebrationConfetti(isGrand ? 'grand' : 'normal');
  }, [celebration]);

  if (!celebration) return null;

  const levelInfo = computeLevelFromXp(celebration.newTotalXp);
  const unlockedDefs = ACHIEVEMENTS.filter((a) =>
    celebration.newAchievementIds.includes(a.id),
  );

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-emerald-950/60 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="celebration-title"
      >
        <motion.div
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 18 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-surface border-t-2 sm:border-2 border-border shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col"
        >
          {/* Top Banner */}
          <div className="bg-gradient-to-br from-[#173D2D] via-[#1E4C38] to-[#235741] px-5 sm:px-6 pt-4 sm:pt-7 pb-5 sm:pb-6 text-ivory text-center relative shrink-0">
            <div className="sm:hidden w-10 h-1.5 rounded-full bg-white/25 mx-auto mb-3" />
            <div className="flex justify-center mb-2.5 sm:mb-3">
              <FolioMascot
                mood={celebration.journeyCompleted || celebration.leveledUp ? 'proud' : 'celebrating'}
                size="md"
              />
            </div>

            <h2
              id="celebration-title"
              className="font-display text-xl sm:text-3xl font-medium tracking-tight text-balance"
            >
              {celebration.title}
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-emerald-100">{celebration.subtitle}</p>
          </div>

          {/* Metrics & Milestones */}
          <div className="p-4 sm:p-6 pb-safe space-y-4 sm:space-y-5 overflow-y-auto flex-1">
            {celebration.keyTruth && (
              <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/80 px-4 py-3.5 space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
                  Carry this with you
                </p>
                <p className="font-display text-sm sm:text-base leading-relaxed text-emerald-950">
                  {celebration.keyTruth}
                </p>
                {celebration.reflectionSaved && (
                  <p className="text-xs font-medium text-emerald-700 inline-flex items-center gap-1.5 pt-1">
                    <BookMarked className="w-3.5 h-3.5" />
                    <span>Saved to your Spiritual Journal</span>
                  </p>
                )}
              </div>
            )}

            {celebration.earnedShield && (
              <div className="flex items-center gap-3 rounded-2xl bg-ivory border border-gold/50 px-4 py-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-display text-sm font-bold text-foreground">
                    Grace Shield Earned
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Protects your reading rhythm automatically if life gets busy for a day.
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="rounded-2xl bg-ivory border border-border p-3.5 text-center">
                <div className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-gold/20 mb-1.5">
                  <ModernXpIcon size={22} />
                </div>
                <div className="font-display text-xl font-medium text-foreground">
                  +<AnimatedNumber value={celebration.xpEarned} /> XP
                </div>
                <div className="text-xs text-muted-foreground">
                  {celebration.alreadyCompleted
                    ? 'Review completed'
                    : celebration.perfectBonus
                      ? `Includes +${celebration.perfectBonus} perfect bonus`
                      : 'Server verified'}
                </div>
              </div>

              {celebration.accuracy !== undefined && (
                <div className="rounded-2xl bg-ivory border border-border p-3.5 text-center">
                  <div className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-emerald-600/15 mb-1.5">
                    <ModernSparklesIcon size={20} />
                  </div>
                  <div className="font-display text-xl font-medium text-foreground">
                    <AnimatedNumber value={celebration.accuracy} suffix="%" />
                  </div>
                  <div className="text-xs text-muted-foreground">Accuracy</div>
                </div>
              )}

              <div className="rounded-2xl bg-ivory border border-border p-3.5 text-center col-span-2 sm:col-span-1">
                <div className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-orange-500/15 mb-1.5">
                  <ModernStreakIcon size={22} />
                </div>
                <div className="font-display text-xl font-medium text-foreground">
                  <AnimatedNumber value={celebration.currentStreak} /> {celebration.currentStreak === 1 ? 'Day' : 'Days'}
                </div>
                <div className="text-xs text-muted-foreground">
                  {celebration.streakIncreased ? 'Streak extended!' : 'Active streak'}
                </div>
              </div>
            </div>

            {/* Level Up Banner */}
            {celebration.leveledUp && (
              <div className="flex items-center gap-3.5 rounded-2xl bg-gold/15 border border-gold/50 px-4 py-3.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-800 flex items-center justify-center shrink-0">
                  <ModernCrownIcon size={24} />
                </div>
                <div>
                  <p className="font-display text-sm font-bold text-foreground">
                    Level Up · Level {levelInfo.level} {levelInfo.title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Your steady study carried you to a new learning milestone.
                  </p>
                </div>
              </div>
            )}

            {/* Journey Completion */}
            {celebration.journeyCompleted && (
              <div className="flex items-center gap-3.5 rounded-2xl bg-emerald-50 border border-emerald-600/30 px-4 py-3.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-600/15 flex items-center justify-center shrink-0">
                  <ModernTrophyIcon size={24} />
                </div>
                <div>
                  <p className="font-display text-sm font-bold text-foreground">
                    Journey Completed!
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Every node on this path is now complete. Choose another journey anytime.
                  </p>
                </div>
              </div>
            )}

            {/* New Achievements */}
            {unlockedDefs.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-muted-foreground">New Achievements Unlocked</p>
                {unlockedDefs.map((ach) => (
                  <div
                    key={ach.id}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-emerald-100/60 border border-border px-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-emerald-800 flex items-center justify-center shrink-0">
                        <ModernAwardIcon size={22} />
                      </div>
                      <div>
                        <p className="font-display text-sm font-bold text-foreground">{ach.title}</p>
                        <p className="text-xs text-muted-foreground">{ach.description}</p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-emerald-700 whitespace-nowrap tabular-nums">
                      +{ach.xpBonus} XP
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
              {onShare && (
                <button
                  type="button"
                  onClick={() => onShare(celebration.title)}
                  className="sm:w-auto min-h-[48px] px-5 rounded-2xl bg-ivory hover:bg-emerald-100/70 border-2 border-border text-foreground font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0"
                >
                  <ModernShareIcon size={18} />
                  <span>Share</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="flex-1 min-h-[48px] rounded-2xl bg-emerald-800 hover:bg-emerald-900 active:translate-y-0.5 text-ivory font-display font-bold text-base border-emerald-950 transition-all cursor-pointer"
              >
                Continue Learning
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
