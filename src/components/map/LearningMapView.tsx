import { useState, type CSSProperties } from 'react';
import {
  Check,
  Lock,
  Play,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type { UserProgress } from '../../services/progressService';
import {
  JOURNEYS,
  LEARNING_LEVELS,
  getJourneyById,
  getNextLessonForJourney,
  isLessonUnlocked,
  type LearningLevelId,
  type Lesson,
} from '../../shared/curriculum';
import { playTapSound } from '../../utils/sound';
import {
  ModernAwardIcon,
  ModernBookIcon,
  ModernCrownIcon,
  ModernShieldCheckIcon,
  ModernSparklesIcon,
  ModernStreakIcon,
} from '../icons/GrapheIcons';
import { FolioMascot } from '../mascot/FolioMascot';
import { Badge } from '@/components/wensity/badge';
import { Button } from '@/components/wensity/button';
import { Card } from '@/components/wensity/card';
import { Progress } from '@/components/wensity/progress';

interface LearningMapViewProps {
  progress: UserProgress;
  onSelectJourney: (journeyId: string) => void;
  onStartLesson: (lessonId: string) => void;
}

const WINDING_OFFSETS = [0, -52, -74, -44, 18, 64, 52, 8];

export function LearningMapView({
  progress,
  onSelectJourney,
  onStartLesson,
}: LearningMapViewProps) {
  const prefersReducedMotion = useReducedMotion();
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);
  const [levelFilter, setLevelFilter] = useState<'all' | LearningLevelId>('all');

  const visibleJourneys =
    levelFilter === 'all' ? JOURNEYS : JOURNEYS.filter((j) => j.level === levelFilter);
  const activeJourney =
    visibleJourneys.find((j) => j.id === progress.activeJourneyId) ??
    getJourneyById(progress.activeJourneyId) ??
    JOURNEYS[0];
  const activeLevelMeta =
    LEARNING_LEVELS.find((lvl) => lvl.id === activeJourney.level) ?? LEARNING_LEVELS[0];
  const allLessons = activeJourney.units.flatMap((u) => u.lessons);
  const completedCount = allLessons.filter((l) =>
    progress.completedLessonIds.includes(l.id),
  ).length;
  const pct = Math.round((completedCount / allLessons.length) * 100);
  const nextLesson = getNextLessonForJourney(activeJourney, progress.completedLessonIds);
  const journeyCompleted = completedCount === allLessons.length;

  let runningNodeIndex = 0;

  const renderNodeIcon = (lesson: Lesson, completed: boolean, unlocked: boolean) => {
    if (!unlocked) return <Lock className="w-6 h-6" />;
    if (completed) return <Check className="w-7 h-7 stroke-[2.75]" />;
    if (lesson.kind === 'milestone') return <ModernCrownIcon size={30} />;
    if (lesson.kind === 'challenge') return <ModernStreakIcon size={30} />;
    if (lesson.kind === 'checkpoint') return <ModernShieldCheckIcon size={30} />;
    return <ModernBookIcon size={28} />;
  };

  const getNodeKindLabel = (kind: Lesson['kind']) => {
    switch (kind) {
      case 'checkpoint':
        return 'Unit Checkpoint';
      case 'challenge':
        return 'Special Challenge';
      case 'milestone':
        return 'Journey Milestone';
      default:
        return 'Lesson';
    }
  };

  return (
    <div className="space-y-6 pb-10">
      {/* 3 Learning Levels Explorer (Discover · Understand · Deepen) */}
      <div className="rounded-3xl bg-surface border border-border p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-gold-deep">
              Bible Learning Levels
            </p>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Explore any depth freely—start where you are and grow at your own pace.
            </p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 rounded-full bg-muted self-start">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setLevelFilter('all');
              }}
              className={`min-h-[34px] px-3 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                levelFilter === 'all'
                  ? 'bg-surface text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              All Levels
            </button>
            {LEARNING_LEVELS.map((lvl) => (
              <button
                key={lvl.id}
                type="button"
                onClick={() => {
                  playTapSound();
                  setLevelFilter(lvl.id);
                  const firstMatch = JOURNEYS.find((j) => j.level === lvl.id);
                  if (firstMatch) onSelectJourney(firstMatch.id);
                }}
                className={`min-h-[34px] px-3 rounded-full text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                  levelFilter === lvl.id
                    ? 'bg-emerald-800 text-ivory shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                L{lvl.levelNumber} · {lvl.title}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Journey Switcher Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {visibleJourneys.map((journey) => {
          const selected = journey.id === activeJourney.id;
          const jLessons = journey.units.flatMap((u) => u.lessons);
          const jDone = jLessons.filter((l) =>
            progress.completedLessonIds.includes(l.id),
          ).length;

          return (
            <button
              key={journey.id}
              type="button"
              onClick={() => {
                playTapSound();
                setLockedNotice(null);
                onSelectJourney(journey.id);
              }}
              className={`min-h-[44px] px-4 py-2 rounded-full border text-left transition-all shrink-0 cursor-pointer flex items-center gap-2.5 ${
                selected
                  ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                  : 'bg-surface text-foreground border-border hover:border-emerald-700/40'
              }`}
            >
              <span className="text-sm font-medium whitespace-nowrap">{journey.title}</span>
              <span
                className={`text-xs font-medium tabular-nums ${
                  selected ? 'text-white/75' : 'text-muted-foreground'
                }`}
              >
                {jDone}/{jLessons.length}
              </span>
            </button>
          );
        })}
      </div>

      {/* Journey hero */}
      <Card className="overflow-hidden p-0">
        <div className="relative h-52 sm:h-60 bg-emerald-950">
          <img
            src={activeJourney.coverImage}
            alt={activeJourney.title}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/35 to-transparent" />
          <div className="relative h-full flex flex-col justify-end p-5 sm:p-8 text-white gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-white/80">
              <span className="rounded-full bg-white/15 backdrop-blur-sm px-2.5 py-0.5 font-semibold text-[#E4C98F]">
                Level {activeLevelMeta.levelNumber} · {activeLevelMeta.title}
              </span>
              <span>{activeJourney.subtitle}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {completedCount} of {allLessons.length} nodes completed
              </span>
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-medium tracking-tight text-balance">
              {activeJourney.title}
            </h1>
            <p className="text-sm sm:text-base text-white/85 leading-relaxed max-w-2xl line-clamp-2">
              {activeJourney.description}
            </p>
          </div>
        </div>

        <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex-1 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Journey progress</span>
              <span className="font-semibold tabular-nums">{pct}%</span>
            </div>
            <Progress size="lg" value={Math.max(4, pct)} label="Journey progress" />
          </div>

          <Button
            size="lg"
            leftIcon={<Play className="fill-current" />}
            className="w-full sm:w-auto sm:min-w-[190px] shrink-0"
            onClick={() => {
              playTapSound();
              onStartLesson(nextLesson.id);
            }}
          >
            {journeyCompleted ? 'Review journey' : 'Continue path'}
          </Button>
        </div>
      </Card>

      {/* Locked Lesson Toast / Folio Guidance */}
      {lockedNotice && (
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl bg-surface border border-gold/50 px-5 py-3.5 flex items-center justify-between gap-4 shadow-sm"
        >
          <FolioMascot mood="encouraging" size="xs" message={lockedNotice} />
          <Button size="sm" variant="ghost" onClick={() => setLockedNotice(null)}>
            Dismiss
          </Button>
        </motion.div>
      )}

      {/* Winding Vertical Units & Path */}
      <div className="space-y-8">
        {activeJourney.units.map((unit) => {
          const unitDone = unit.lessons.filter((l) =>
            progress.completedLessonIds.includes(l.id),
          ).length;

          return (
            <section
              key={unit.id}
              className="rounded-3xl bg-surface border border-border p-4 sm:p-8 shadow-sm overflow-hidden"
            >
              {/* Unit Banner */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 sm:pb-6 border-b border-border">
                <div>
                  <h2 className="font-display text-2xl font-medium tracking-tight">
                    {unit.title}
                  </h2>
                  <p className="text-sm text-muted-foreground mt-1">{unit.description}</p>
                </div>
                <Badge
                  variant={unitDone === unit.lessons.length ? 'success' : 'neutral'}
                  size="md"
                  radius="pill"
                  className="self-start sm:self-auto tabular-nums"
                >
                  {unitDone} / {unit.lessons.length} complete
                </Badge>
              </div>

              {/* Winding Path Canvas */}
              <div className="relative pt-8 sm:pt-10 pb-6 flex flex-col items-center">
                {unit.lessons.map((lesson, lessonIdx) => {
                  const nodeIdx = runningNodeIndex++;
                  const offsetX = WINDING_OFFSETS[nodeIdx % WINDING_OFFSETS.length];
                  const nextOffsetX =
                    WINDING_OFFSETS[(nodeIdx + 1) % WINDING_OFFSETS.length];

                  const completed = progress.completedLessonIds.includes(lesson.id);
                  const unlocked = isLessonUnlocked(
                    activeJourney,
                    lesson.id,
                    progress.completedLessonIds,
                  );
                  const isCurrent = unlocked && !completed && nextLesson.id === lesson.id;
                  const isLastInUnit = lessonIdx === unit.lessons.length - 1;

                  const nodeColorClass = completed
                    ? 'bg-emerald-600 text-white shadow-emerald-700/30'
                    : isCurrent
                      ? lesson.kind === 'challenge'
                        ? 'bg-orange-500 text-white shadow-orange-500/40'
                        : 'bg-gold text-emerald-950 shadow-gold/50'
                      : unlocked
                        ? 'bg-emerald-800 text-white shadow-emerald-900/25'
                        : 'bg-muted text-muted-foreground shadow-none';

                  return (
                    <div key={lesson.id} className="relative flex flex-col items-center w-full">
                      {/* Current Node Floating Label */}
                      {isCurrent && (
                        <div
                          className="winding-node mb-3"
                          style={{ '--node-offset': `${offsetX}px` } as CSSProperties}
                        >
                          <motion.div
                            animate={prefersReducedMotion ? undefined : { y: [0, -5, 0] }}
                            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                            className="px-3.5 py-1.5 rounded-full bg-emerald-800 text-white text-xs font-medium shadow-md flex items-center gap-1.5"
                          >
                            <ModernSparklesIcon size={16} />
                            <span>Up Next</span>
                          </motion.div>
                        </div>
                      )}

                      {/* Node + Info Card Row */}
                      <div
                        className="winding-node relative flex flex-col sm:flex-row items-center gap-3 sm:gap-5 z-10"
                        style={{ '--node-offset': `${offsetX}px` } as CSSProperties}
                      >
                        <div className="relative">
                          {isCurrent && !prefersReducedMotion && (
                            <motion.div
                              aria-hidden="true"
                              animate={{ scale: [1, 1.24, 1], opacity: [0.45, 0, 0.45] }}
                              transition={{ duration: 2.1, repeat: Infinity }}
                              className="absolute -inset-2 rounded-full bg-gold/45"
                            />
                          )}

                          <motion.button
                            type="button"
                            whileHover={
                              unlocked && !prefersReducedMotion ? { scale: 1.06 } : undefined
                            }
                            whileTap={
                              unlocked && !prefersReducedMotion ? { scale: 0.94 } : undefined
                            }
                            onClick={() => {
                              playTapSound();
                              if (!unlocked) {
                                setLockedNotice(
                                  `Complete the previous node to unlock "${lesson.title}". Every step builds on the last!`,
                                );
                                return;
                              }
                              setLockedNotice(null);
                              onStartLesson(lesson.id);
                            }}
                            aria-label={`${lesson.title} (${
                              completed ? 'Completed' : unlocked ? 'Available' : 'Locked'
                            })`}
                            className={`relative w-20 h-20 rounded-full ring-4 ring-surface flex items-center justify-center shadow-lg transition-colors cursor-pointer focus:outline-none focus-visible:ring-emerald-700/50 ${nodeColorClass}`}
                          >
                            {renderNodeIcon(lesson, completed, unlocked)}
                          </motion.button>
                        </div>

                        {/* Node Label Pill-Free Clean Typography */}
                        <button
                          type="button"
                          onClick={() => {
                            playTapSound();
                            if (!unlocked) {
                              setLockedNotice(
                                `Complete the previous node to unlock "${lesson.title}".`,
                              );
                              return;
                            }
                            onStartLesson(lesson.id);
                          }}
                          className={`text-center sm:text-left max-w-[230px] rounded-2xl px-3.5 py-2.5 transition-colors cursor-pointer ${
                            isCurrent
                              ? 'bg-ivory border border-gold/50 shadow-xs'
                              : 'hover:bg-muted/60'
                          }`}
                        >
                          <div className="text-[11px] font-medium uppercase tracking-wider text-gold-deep">
                            {getNodeKindLabel(lesson.kind)} · +{lesson.xpReward} XP
                          </div>
                          <div className="font-display text-base font-medium leading-snug">
                            {lesson.title}
                          </div>
                          <div className="text-xs text-muted-foreground mt-0.5">
                            {lesson.scriptureFocus}
                          </div>
                        </button>
                      </div>

                      {/* Curved SVG Path Connector to Next Node */}
                      {!isLastInUnit && (
                        <div className="h-14 w-64 relative -my-1 pointer-events-none scale-x-[0.36] sm:scale-x-100 origin-center" aria-hidden="true">
                          <svg
                            viewBox="0 0 256 56"
                            className="w-full h-full overflow-visible"
                            fill="none"
                          >
                            <path
                              d={`M ${128 + offsetX} 0 C ${128 + offsetX} 28, ${128 + nextOffsetX} 28, ${128 + nextOffsetX} 56`}
                              stroke={completed ? '#059669' : '#D6D3C8'}
                              strokeWidth="5"
                              strokeDasharray={completed ? undefined : '7 7'}
                              strokeLinecap="round"
                            />
                          </svg>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Journey Completion Milestone Footer */}
      <div
        className={`rounded-3xl p-6 border flex flex-col sm:flex-row items-center justify-between gap-4 ${
          journeyCompleted
            ? 'bg-emerald-50 border-emerald-200'
            : 'bg-surface border-border'
        }`}
      >
        <FolioMascot
          mood={journeyCompleted ? 'proud' : 'idle'}
          size="sm"
          message={
            journeyCompleted
              ? `Congratulations! You finished every node in ${activeJourney.title}.`
              : `Finish all ${allLessons.length} nodes in ${activeJourney.title} to earn the Journey Completion Milestone.`
          }
        />
        <div className="flex items-center gap-2 text-sm font-medium shrink-0">
          <ModernAwardIcon size={22} />
          <span className="tabular-nums">
            {completedCount} / {allLessons.length} complete
          </span>
        </div>
      </div>
    </div>
  );
}
