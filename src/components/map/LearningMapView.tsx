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
  getJourneyById,
  getNextLessonForJourney,
  isLessonUnlocked,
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

  const activeJourney = getJourneyById(progress.activeJourneyId) ?? JOURNEYS[0];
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
      {/* Journey Switcher Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {JOURNEYS.map((journey) => {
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
              className={`min-h-[44px] px-4 py-2 rounded-2xl border text-left transition-all shrink-0 cursor-pointer flex items-center gap-2.5 ${
                selected
                  ? 'bg-[#173D2D] text-[#F5F0E5] border-[#173D2D] shadow-sm'
                  : 'bg-[#FCF9F2] text-[#252A26] border-[#173D2D]/15 hover:border-[#173D2D]/40'
              }`}
            >
              <span className="font-display text-sm font-bold whitespace-nowrap">
                {journey.title}
              </span>
              <span
                className={`text-xs font-bold tabular-nums ${
                  selected ? 'text-[#C5A46D]' : 'text-[#173D2D]/60'
                }`}
              >
                {jDone}/{jLessons.length}
              </span>
            </button>
          );
        })}
      </div>

      {/* Journey Hero Header */}
      <div className="rounded-3xl bg-[#173D2D] text-[#F5F0E5] overflow-hidden shadow-sm border border-[#173D2D]">
        <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
          <div className="md:col-span-4 h-44 md:h-auto bg-[#0F2B1F]">
            <img
              src={activeJourney.coverImage}
              alt={activeJourney.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="md:col-span-8 p-6 sm:p-7 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#DCE5D9]">
                <span>{activeJourney.subtitle}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {completedCount} of {allLessons.length} nodes completed
                </span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
                {activeJourney.title}
              </h1>
              <p className="text-sm text-[#DCE5D9]/90 leading-relaxed max-w-2xl">
                {activeJourney.description}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex-1 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-[#DCE5D9]">Journey Progress</span>
                  <span className="text-[#C5A46D] tabular-nums">{pct}%</span>
                </div>
                <div className="w-full h-3 rounded-full bg-[#0F2B1F] overflow-hidden">
                  <motion.div
                    className="h-full rounded-full bg-[#C5A46D]"
                    initial={prefersReducedMotion ? false : { width: 0 }}
                    animate={{ width: `${Math.max(4, pct)}%` }}
                    transition={{ duration: 0.5 }}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  onStartLesson(nextLesson.id);
                }}
                className="min-h-[46px] px-5 py-2.5 rounded-2xl bg-[#C5A46D] hover:bg-[#D4B57E] active:translate-y-0.5 text-[#173D2D] font-display font-extrabold text-sm border-b-4 border-[#97763E] inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-all"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{journeyCompleted ? 'Review Journey' : 'Continue Path'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Locked Lesson Toast / Folio Guidance */}
      {lockedNotice && (
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl bg-[#FCF9F2] border border-[#C5A46D]/50 px-5 py-3.5 flex items-center justify-between gap-4 shadow-sm"
        >
          <FolioMascot mood="encouraging" size="xs" message={lockedNotice} />
          <button
            type="button"
            onClick={() => setLockedNotice(null)}
            className="text-xs font-bold text-[#173D2D] hover:underline shrink-0 cursor-pointer px-2 py-1"
          >
            Dismiss
          </button>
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
              className="rounded-3xl bg-[#FCF9F2] border border-[#173D2D]/12 p-4 sm:p-8 shadow-sm overflow-hidden"
            >
              {/* Unit Banner */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 sm:pb-6 border-b border-[#173D2D]/10">
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#173D2D]">
                    {unit.title}
                  </h2>
                  <p className="text-sm text-[#252A26]/75 mt-0.5">{unit.description}</p>
                </div>
                <div className="text-xs font-bold text-[#173D2D] bg-[#DCE5D9]/60 px-3.5 py-2 rounded-xl whitespace-nowrap self-start sm:self-auto tabular-nums">
                  {unitDone} / {unit.lessons.length} complete
                </div>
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
                    ? 'bg-[#1E7F4F] border-[#135735] text-white'
                    : isCurrent
                      ? lesson.kind === 'challenge'
                        ? 'bg-[#D96B27] border-[#A34B15] text-white'
                        : 'bg-[#C5A46D] border-[#97763E] text-[#173D2D]'
                      : unlocked
                        ? 'bg-[#173D2D] border-[#0F2B1F] text-[#F5F0E5]'
                        : 'bg-[#DCE5D9] border-[#B9CBB4] text-[#252A26]/45';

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
                            className="px-3.5 py-1.5 rounded-xl bg-[#173D2D] text-[#F5F0E5] font-display text-xs font-bold shadow-md flex items-center gap-1.5"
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
                              className="absolute -inset-2 rounded-full bg-[#C5A46D]/45"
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
                            className={`relative w-20 h-20 rounded-full border-b-[6px] flex items-center justify-center shadow-md transition-colors cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-[#173D2D]/40 ${nodeColorClass}`}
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
                              ? 'bg-[#F5F0E5] border border-[#C5A46D]/50 shadow-xs'
                              : 'hover:bg-[#F5F0E5]/80'
                          }`}
                        >
                          <div className="text-[11px] font-semibold text-[#173D2D]/65">
                            {getNodeKindLabel(lesson.kind)} · +{lesson.xpReward} XP
                          </div>
                          <div className="font-display text-sm font-bold text-[#173D2D]">
                            {lesson.title}
                          </div>
                          <div className="text-xs text-[#252A26]/70 mt-0.5">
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
                              stroke={completed ? '#1E7F4F' : '#B9CBB4'}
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
            ? 'bg-[#E5F4EC] border-[#1E7F4F]/35'
            : 'bg-[#FCF9F2] border-[#173D2D]/12'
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
        <div className="flex items-center gap-2 text-sm font-bold text-[#173D2D] shrink-0">
          <ModernAwardIcon size={22} />
          <span className="tabular-nums">
            {completedCount} / {allLessons.length} Complete
          </span>
        </div>
      </div>
    </div>
  );
}
