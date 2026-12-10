import { useEffect } from 'react';
import { ArrowRight, Clock, VolumeX } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  CONSISTENCY_PLANS,
  formatAlarmTimeDisplay,
  type StudyAlarmConfig,
} from '../../shared/curriculum';
import { startAlarmRing, stopAlarmRing } from '../../utils/sound';
import { ModernAlarmIcon, ModernStreakIcon } from '../icons/GrapheIcons';
import { FolioMascot } from '../mascot/FolioMascot';

interface AlarmRingingModalProps {
  open: boolean;
  alarm: StudyAlarmConfig;
  currentStreak: number;
  nextLessonTitle: string;
  onStartLesson: () => void;
  onSnooze: () => void;
  onDismiss: () => void;
}

export function AlarmRingingModal({
  open,
  alarm,
  currentStreak,
  nextLessonTitle,
  onStartLesson,
  onSnooze,
  onDismiss,
}: AlarmRingingModalProps) {
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!open) {
      stopAlarmRing();
      return;
    }

    startAlarmRing();
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate([220, 120, 220, 120, 300]);
      } catch {
        // ignore vibration errors
      }
    }

    return () => {
      stopAlarmRing();
    };
  }, [open]);

  if (!open) return null;

  const plan = CONSISTENCY_PLANS.find((p) => p.id === alarm.planId) ?? CONSISTENCY_PLANS[0];

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#0F2B1F]/75 backdrop-blur-md"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="alarm-ring-title"
      >
        <motion.div
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 18 }}
          transition={{ duration: 0.25 }}
          className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#FCF9F2] border-t-2 sm:border-2 border-[#C5A46D] shadow-2xl overflow-hidden text-center max-h-[92dvh] flex flex-col"
        >
          <div className="bg-gradient-to-br from-[#173D2D] via-[#1E4C38] to-[#235741] px-5 sm:px-6 pt-4 sm:pt-7 pb-5 sm:pb-6 text-[#F5F0E5] space-y-3 shrink-0">
            <div className="sm:hidden w-10 h-1.5 rounded-full bg-white/25 mx-auto mb-2" />
            <div className="flex justify-center items-center gap-3">
              <motion.div
                animate={
                  prefersReducedMotion
                    ? undefined
                    : { rotate: [-12, 12, -10, 10, 0], scale: [1, 1.08, 1] }
                }
                transition={{ duration: 1.1, repeat: Infinity, repeatDelay: 0.8 }}
              >
                <ModernAlarmIcon size={38} />
              </motion.div>
              <FolioMascot mood="celebrating" size="sm" />
            </div>

            <div className="text-xs font-bold text-[#C5A46D] uppercase tracking-wider">
              {plan.title} · {formatAlarmTimeDisplay(alarm.time)}
            </div>

            <h2 id="alarm-ring-title" className="font-display text-xl sm:text-2xl font-extrabold">
              Time for Scripture Study!
            </h2>
            <p className="text-sm text-[#DCE5D9]">
              {alarm.label || 'Your scheduled GRAPHĒ session is ringing.'}
            </p>
          </div>

          <div className="p-4 sm:p-6 pb-safe space-y-4 sm:space-y-5 overflow-y-auto">
            <div className="rounded-2xl bg-[#F5F0E5] border border-[#173D2D]/12 px-4 py-3 flex items-center justify-between gap-3 text-left">
              <div>
                <p className="text-[11px] font-bold text-[#A68449]">Up Next</p>
                <p className="font-display text-sm font-extrabold text-[#173D2D]">
                  {nextLessonTitle}
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#D96B27] tabular-nums shrink-0">
                <ModernStreakIcon size={18} />
                <span>{currentStreak}d streak</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                stopAlarmRing();
                onStartLesson();
              }}
              className="w-full min-h-[50px] px-6 rounded-2xl bg-[#C5A46D] hover:bg-[#D2B37E] text-[#173D2D] font-display font-extrabold text-base border-b-4 border-[#97763E] inline-flex items-center justify-center gap-2 cursor-pointer transition-all"
            >
              <span>Start Lesson Now</span>
              <ArrowRight className="w-5 h-5" />
            </button>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  stopAlarmRing();
                  onSnooze();
                }}
                className="min-h-[44px] px-4 rounded-xl bg-[#F5F0E5] border border-[#173D2D]/20 hover:border-[#173D2D]/45 text-xs font-bold text-[#173D2D] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Clock className="w-4 h-4 text-[#A68449]" />
                <span>Snooze 5 min</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  stopAlarmRing();
                  onDismiss();
                }}
                className="min-h-[44px] px-4 rounded-xl bg-[#F5F0E5] border border-[#173D2D]/20 hover:border-[#173D2D]/45 text-xs font-bold text-[#252A26] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <VolumeX className="w-4 h-4 text-[#C63D3D]" />
                <span>Dismiss</span>
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
