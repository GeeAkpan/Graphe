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
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-emerald-950/65 backdrop-blur-sm overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="study-alarm-title"
      >
        <motion.div
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 18 }}
          transition={{ duration: 0.24 }}
          className="w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl bg-surface border-t-2 sm:border-2 border-border shadow-2xl overflow-hidden sm:my-auto max-h-[92dvh] flex flex-col"
        >
          {/* Header */}
          <div className="bg-emerald-800 px-4 sm:px-6 pt-3 pb-4 sm:py-5 text-ivory shrink-0">
            <div className="sm:hidden w-10 h-1.5 rounded-full bg-white/25 mx-auto mb-3" />
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <FolioMascot mood={enabled ? 'streak' : 'happy'} size="xs" />
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-gold">
                    Consistency Plan &amp; Alarm
                  </div>
                  <h2 id="study-alarm-title" className="font-display text-base sm:text-xl font-medium leading-snug">
                    Set Your Scripture Study Alarm
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close alarm modal"
                className="w-11 h-11 rounded-xl hover:bg-white/10 flex items-center justify-center text-ivory cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <form onSubmit={handleSave} className="p-4 sm:p-6 pb-safe space-y-5 overflow-y-auto flex-1">
            {/* Enable Toggle + Time Preview */}
            <div className="rounded-2xl bg-ivory border border-border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-surface border border-border flex items-center justify-center shrink-0">
                  <ModernAlarmIcon size={28} />
                </div>
                <div>
                  <p className="font-display text-lg font-medium text-foreground tabular-nums">
                    {formatAlarmTimeDisplay(time)}
                  </p>
                  <p className="text-xs text-muted-foreground">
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
                className={`min-h-[42px] px-4 py-2 rounded-xl font-display text-xs font-medium border-2 transition-all cursor-pointer whitespace-nowrap ${
                  enabled
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'bg-surface border-border text-foreground'
                }`}
              >
                {enabled ? 'Alarm Enabled' : 'Turn Alarm On'}
              </button>
            </div>

            {/* Step 1: Choose Consistency Plan */}
            <div className="space-y-2.5">
              <span className="text-xs font-bold text-muted-foreground block">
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
                          ? 'bg-emerald-50 border-emerald-600 text-foreground'
                          : 'bg-ivory border-border text-foreground hover:border-border'
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="text-[11px] font-bold text-gold-deep">
                          {plan.cadenceLabel}
                        </div>
                        <p className="font-display text-sm font-medium text-foreground">
                          {plan.title}
                        </p>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          {plan.description}
                        </p>
                      </div>
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                          active
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'border-border'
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
                <span className="text-xs font-bold text-muted-foreground block">
                  2. Selected Alarm Time
                </span>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => {
                    setTime(e.target.value);
                    setEnabled(true);
                  }}
                  className="w-full min-h-[48px] rounded-xl bg-ivory border-2 border-border px-4 font-display text-lg font-medium text-foreground tabular-nums"
                />
              </label>

              <label className="sm:col-span-7 block space-y-1.5">
                <span className="text-xs font-bold text-muted-foreground block">
                  Alarm Reminder Note
                </span>
                <input
                  type="text"
                  maxLength={80}
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g. Morning Psalms & Parables"
                  className="w-full min-h-[48px] rounded-xl bg-ivory border border-border px-3.5 text-sm text-foreground"
                />
              </label>
            </div>

            {/* Days of Week Selector */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-muted-foreground block">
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
                      className={`min-h-[44px] rounded-xl text-[11px] sm:text-xs font-medium border-2 transition-all cursor-pointer px-0.5 ${
                        active
                          ? 'bg-emerald-800 border-border text-ivory'
                          : 'bg-ivory border-border text-muted-foreground hover:border-border'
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
            <div className="rounded-2xl bg-emerald-100/65 border border-border p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 sm:gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                    <ModernSparklesIcon size={16} />
                    <span>Alarm Ring & Notification Permissions</span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Accept alert permissions so GRAPHĒ can ring audibly and notify you when your scheduled study time arrives.
                  </p>
                </div>
                <span
                  className={`text-[11px] font-medium whitespace-nowrap px-2.5 py-1 rounded-lg ${
                    permissionState === 'granted'
                      ? 'bg-emerald-50 text-emerald-700'
                      : permissionState === 'denied'
                        ? 'bg-red-50 text-red-600'
                        : 'bg-surface text-foreground'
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
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-700 text-ivory text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Bell className="w-4 h-4 text-gold" />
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
                    className="min-h-[42px] px-3.5 py-2 rounded-xl bg-surface border border-border hover:border-border text-xs font-bold text-foreground inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Volume2 className="w-4 h-4 text-orange-500" />
                    <span>Test Full Alarm Ring</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[46px] px-5 rounded-2xl bg-ivory border border-border text-foreground font-display text-sm font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 sm:flex-initial min-h-[46px] px-7 rounded-2xl bg-gold hover:bg-gold disabled:opacity-45 text-foreground font-display font-medium text-base border-gold-deep transition-all cursor-pointer"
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
