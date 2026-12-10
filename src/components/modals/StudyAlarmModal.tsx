import { useState } from 'react';
import { Bell, Check, Volume2, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  CONSISTENCY_PLANS,
  DEFAULT_STUDY_ALARM,
  formatAlarmTimeDisplay,
  type StudyAlarmConfig,
} from '../../shared/curriculum';
import { playAlarmChime, playTapSound, unlockAudioContext } from '../../utils/sound';
import { ModernAlarmIcon, ModernSparklesIcon } from '../icons/GrapheIcons';
import { FolioMascot } from '../mascot/FolioMascot';

interface StudyAlarmModalProps {
  open: boolean;
  initialAlarm: StudyAlarmConfig;
  onClose: () => void;
  onSave: (alarm: StudyAlarmConfig) => Promise<void> | void;
  onPreviewRing?: (alarm: StudyAlarmConfig) => void;
}

const WEEK_DAYS = [
  { idx: 0, short: 'Sun' },
  { idx: 1, short: 'Mon' },
  { idx: 2, short: 'Tue' },
  { idx: 3, short: 'Wed' },
  { idx: 4, short: 'Thu' },
  { idx: 5, short: 'Fri' },
  { idx: 6, short: 'Sat' },
];

export function StudyAlarmModal({
  open,
  initialAlarm,
  onClose,
  onSave,
  onPreviewRing,
}: StudyAlarmModalProps) {
  const prefersReducedMotion = useReducedMotion();
  const [planId, setPlanId] = useState(initialAlarm.planId || DEFAULT_STUDY_ALARM.planId);
  const [time, setTime] = useState(initialAlarm.time || DEFAULT_STUDY_ALARM.time);
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>(
    initialAlarm.daysOfWeek?.length ? initialAlarm.daysOfWeek : DEFAULT_STUDY_ALARM.daysOfWeek,
  );
  const [enabled, setEnabled] = useState<boolean>(initialAlarm.enabled);
  const [label, setLabel] = useState<string>(initialAlarm.label || DEFAULT_STUDY_ALARM.label || '');
  const [permissionState, setPermissionState] = useState<NotificationPermission | 'unsupported'>(
    () => {
      if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
      return Notification.permission;
    },
  );
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const selectedPlan = CONSISTENCY_PLANS.find((p) => p.id === planId) ?? CONSISTENCY_PLANS[0];

  const handleSelectPlan = (nextPlanId: string) => {
    playTapSound();
    const plan = CONSISTENCY_PLANS.find((p) => p.id === nextPlanId);
    if (!plan) return;
    setPlanId(plan.id);
    setDaysOfWeek(plan.daysOfWeek);
    setTime(plan.defaultTime);
    setEnabled(true);
  };

  const toggleDay = (dayIdx: number) => {
    playTapSound();
    setDaysOfWeek((prev) => {
      if (prev.includes(dayIdx)) {
        return prev.length > 1 ? prev.filter((d) => d !== dayIdx) : prev;
      }
      return [...prev, dayIdx].sort((a, b) => a - b);
    });
  };

  const handleAcceptPermissions = async () => {
    unlockAudioContext();
    playAlarmChime();
    setAudioUnlocked(true);

    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const res = await Notification.requestPermission();
        setPermissionState(res);
      } catch {
        setPermissionState(Notification.permission);
      }
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      unlockAudioContext();
      if (
        enabled &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'default'
      ) {
        try {
          const res = await Notification.requestPermission();
          setPermissionState(res);
        } catch {
          // ignore if blocked
        }
      }

      const nextAlarm: StudyAlarmConfig = {
        enabled,
        planId,
        time: /^\d{2}:\d{2}$/.test(time) ? time : '07:30',
        daysOfWeek: daysOfWeek.length > 0 ? daysOfWeek : [0, 1, 2, 3, 4, 5, 6],
        label: (label.trim() || `${selectedPlan.title} Study`).slice(0, 80),
      };

      await onSave(nextAlarm);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#0F2B1F]/65 backdrop-blur-sm overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="study-alarm-title"
      >
        <motion.div
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 18 }}
          transition={{ duration: 0.24 }}
          className="w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl bg-[#FCF9F2] border-t-2 sm:border-2 border-[#173D2D]/15 shadow-2xl overflow-hidden sm:my-auto max-h-[92dvh] flex flex-col"
        >
          {/* Header */}
          <div className="bg-[#173D2D] px-4 sm:px-6 pt-3 pb-4 sm:py-5 text-[#F5F0E5] shrink-0">
            <div className="sm:hidden w-10 h-1.5 rounded-full bg-white/25 mx-auto mb-3" />
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <FolioMascot mood={enabled ? 'streak' : 'happy'} size="xs" />
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-[#C5A46D]">
                    Consistency Plan &amp; Alarm
                  </div>
                  <h2 id="study-alarm-title" className="font-display text-base sm:text-xl font-extrabold leading-snug">
                    Set Your Scripture Study Alarm
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close alarm modal"
                className="w-11 h-11 rounded-xl hover:bg-white/10 flex items-center justify-center text-[#F5F0E5] cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <form onSubmit={handleSave} className="p-4 sm:p-6 pb-safe space-y-5 overflow-y-auto flex-1">
            {/* Enable Toggle + Time Preview */}
            <div className="rounded-2xl bg-[#F5F0E5] border border-[#173D2D]/12 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-[#FCF9F2] border border-[#173D2D]/10 flex items-center justify-center shrink-0">
                  <ModernAlarmIcon size={28} />
                </div>
                <div>
                  <p className="font-display text-lg font-extrabold text-[#173D2D] tabular-nums">
                    {formatAlarmTimeDisplay(time)}
                  </p>
                  <p className="text-xs text-[#252A26]/75">
                    {enabled ? `Active · ${selectedPlan.title}` : 'Alarm currently paused'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                onClick={() => {
                  playTapSound();
                  setEnabled((v) => !v);
                }}
                className={`min-h-[42px] px-4 py-2 rounded-xl font-display text-xs font-extrabold border-2 transition-all cursor-pointer whitespace-nowrap ${
                  enabled
                    ? 'bg-[#1E7F4F] border-[#1E7F4F] text-white'
                    : 'bg-[#FCF9F2] border-[#173D2D]/20 text-[#173D2D]'
                }`}
              >
                {enabled ? 'Alarm Enabled' : 'Turn Alarm On'}
              </button>
            </div>

            {/* Step 1: Choose Consistency Plan */}
            <div className="space-y-2.5">
              <span className="text-xs font-bold text-[#173D2D]/80 block">
                1. Choose a Consistency Plan
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {CONSISTENCY_PLANS.map((plan) => {
                  const active = planId === plan.id;
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => handleSelectPlan(plan.id)}
                      className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-start justify-between gap-2.5 ${
                        active
                          ? 'bg-[#E5F4EC] border-[#1E7F4F] text-[#173D2D]'
                          : 'bg-[#F5F0E5] border-[#173D2D]/12 text-[#252A26] hover:border-[#173D2D]/35'
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="text-[11px] font-bold text-[#A68449]">
                          {plan.cadenceLabel}
                        </div>
                        <p className="font-display text-sm font-extrabold text-[#173D2D]">
                          {plan.title}
                        </p>
                        <p className="text-xs text-[#252A26]/75 leading-relaxed">
                          {plan.description}
                        </p>
                      </div>
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                          active
                            ? 'bg-[#1E7F4F] border-[#1E7F4F] text-white'
                            : 'border-[#173D2D]/25'
                        }`}
                      >
                        {active && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Select Time & Days */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <label className="sm:col-span-5 block space-y-1.5">
                <span className="text-xs font-bold text-[#173D2D]/80 block">
                  2. Selected Alarm Time
                </span>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => {
                    setTime(e.target.value);
                    setEnabled(true);
                  }}
                  className="w-full min-h-[48px] rounded-xl bg-[#F5F0E5] border-2 border-[#173D2D]/20 px-4 font-display text-lg font-extrabold text-[#173D2D] tabular-nums"
                />
              </label>

              <label className="sm:col-span-7 block space-y-1.5">
                <span className="text-xs font-bold text-[#173D2D]/80 block">
                  Alarm Reminder Note
                </span>
                <input
                  type="text"
                  maxLength={80}
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g. Morning Psalms & Parables"
                  className="w-full min-h-[48px] rounded-xl bg-[#F5F0E5] border border-[#173D2D]/20 px-3.5 text-sm text-[#252A26]"
                />
              </label>
            </div>

            {/* Days of Week Selector */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-[#173D2D]/80 block">
                Repeat on Selected Days
              </span>
              <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                {WEEK_DAYS.map((d) => {
                  const active = daysOfWeek.includes(d.idx);
                  return (
                    <button
                      key={d.idx}
                      type="button"
                      onClick={() => toggleDay(d.idx)}
                      className={`min-h-[44px] rounded-xl text-[11px] sm:text-xs font-extrabold border-2 transition-all cursor-pointer px-0.5 ${
                        active
                          ? 'bg-[#173D2D] border-[#173D2D] text-[#F5F0E5]'
                          : 'bg-[#F5F0E5] border-[#173D2D]/15 text-[#252A26]/70 hover:border-[#173D2D]/40'
                      }`}
                    >
                      <span className="sm:hidden">{d.short.slice(0, 2)}</span>
                      <span className="hidden sm:inline">{d.short}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 3: Accept Alert & Sound Permissions */}
            <div className="rounded-2xl bg-[#DCE5D9]/65 border border-[#173D2D]/15 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 sm:gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-[#173D2D]">
                    <ModernSparklesIcon size={16} />
                    <span>Alarm Ring & Notification Permissions</span>
                  </div>
                  <p className="text-xs text-[#252A26]/80 leading-relaxed">
                    Accept alert permissions so GRAPHĒ can ring audibly and notify you when your scheduled study time arrives.
                  </p>
                </div>
                <span
                  className={`text-[11px] font-extrabold whitespace-nowrap px-2.5 py-1 rounded-lg ${
                    permissionState === 'granted'
                      ? 'bg-[#E5F4EC] text-[#1E7F4F]'
                      : permissionState === 'denied'
                        ? 'bg-[#FBEAEA] text-[#C63D3D]'
                        : 'bg-[#FCF9F2] text-[#173D2D]'
                  }`}
                >
                  {permissionState === 'granted'
                    ? 'Notifications Allowed'
                    : permissionState === 'denied'
                      ? 'Browser Blocked'
                      : audioUnlocked
                        ? 'Sound Ready'
                        : 'Permission Pending'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleAcceptPermissions}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#173D2D] hover:bg-[#235741] text-[#F5F0E5] text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Bell className="w-4 h-4 text-[#C5A46D]" />
                  <span>
                    {permissionState === 'granted' && audioUnlocked
                      ? 'Permissions Active · Test Chime'
                      : 'Accept Permissions & Unlock Sound'}
                  </span>
                </button>

                {onPreviewRing && (
                  <button
                    type="button"
                    onClick={() => {
                      unlockAudioContext();
                      onClose();
                      onPreviewRing({
                        enabled: true,
                        planId,
                        time,
                        daysOfWeek,
                        label: label.trim() || selectedPlan.title,
                      });
                    }}
                    className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#FCF9F2] border border-[#173D2D]/20 hover:border-[#173D2D]/45 text-xs font-bold text-[#173D2D] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Volume2 className="w-4 h-4 text-[#D96B27]" />
                    <span>Test Full Alarm Ring</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[46px] px-5 rounded-2xl bg-[#F5F0E5] border border-[#173D2D]/20 text-[#173D2D] font-display text-sm font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 sm:flex-initial min-h-[46px] px-7 rounded-2xl bg-[#C5A46D] hover:bg-[#D2B37E] disabled:opacity-45 text-[#173D2D] font-display font-extrabold text-base border-b-4 border-[#97763E] transition-all cursor-pointer"
              >
                {saving ? 'Saving Alarm...' : 'Save Consistency Alarm'}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
