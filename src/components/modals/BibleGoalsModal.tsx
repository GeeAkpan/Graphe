import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  BIBLE_BOOK_CATEGORIES,
  BIBLE_GOAL_CATEGORIES,
  structureStudyGoals,
} from '../../shared/curriculum';
import { playTapSound } from '../../utils/sound';
import {
  ModernBookIcon,
  ModernCompassIcon,
  ModernSparklesIcon,
} from '../icons/GrapheIcons';
import { FolioMascot } from '../mascot/FolioMascot';

interface BibleGoalsModalProps {
  open: boolean;
  initialGoals: string[];
  initialBooksRead: string[];
  initialDailyGoalXp: number;
  onClose: () => void;
  onSave: (payload: {
    bibleGoals: string[];
    booksRead: string[];
    dailyGoalXp: number;
    recommendedJourneyId: string;
  }) => Promise<void> | void;
}

export function BibleGoalsModal({
  open,
  initialGoals,
  initialBooksRead,
  initialDailyGoalXp,
  onClose,
  onSave,
}: BibleGoalsModalProps) {
  const prefersReducedMotion = useReducedMotion();
  const [step, setStep] = useState<'goals' | 'books'>('goals');
  const [selectedGoals, setSelectedGoals] = useState<string[]>(initialGoals);
  const [customGoal, setCustomGoal] = useState('');
  const [booksRead, setBooksRead] = useState<string[]>(initialBooksRead);
  const [dailyGoalXp, setDailyGoalXp] = useState<number>(initialDailyGoalXp);
  const [saving, setSaving] = useState(false);

  const previewPlan = useMemo(
    () => structureStudyGoals(selectedGoals, booksRead, dailyGoalXp),
    [selectedGoals, booksRead, dailyGoalXp],
  );

  if (!open) return null;

  const toggleGoal = (label: string) => {
    playTapSound();
    setSelectedGoals((prev) =>
      prev.includes(label)
        ? prev.filter((g) => g !== label)
        : prev.length < 8
          ? [...prev, label]
          : prev,
    );
  };

  const handleAddCustom = () => {
    const trimmed = customGoal.trim().slice(0, 80);
    if (!trimmed) return;
    playTapSound();
    if (!selectedGoals.includes(trimmed) && selectedGoals.length < 10) {
      setSelectedGoals((prev) => [...prev, trimmed]);
    }
    setCustomGoal('');
  };

  const toggleBook = (book: string) => {
    playTapSound();
    setBooksRead((prev) =>
      prev.includes(book)
        ? prev.filter((b) => b !== book)
        : prev.length < 80
          ? [...prev, book]
          : prev,
    );
  };

  const toggleCategoryAll = (books: string[]) => {
    playTapSound();
    const allSelected = books.every((b) => booksRead.includes(b));
    if (allSelected) {
      setBooksRead((prev) => prev.filter((b) => !books.includes(b)));
    } else {
      setBooksRead((prev) => {
        const merged = new Set([...prev, ...books]);
        return Array.from(merged).slice(0, 80);
      });
    }
  };

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const pendingCustom = customGoal.trim().slice(0, 80);
      const finalGoals =
        pendingCustom && !selectedGoals.includes(pendingCustom) && selectedGoals.length < 10
          ? [...selectedGoals, pendingCustom]
          : selectedGoals;

      const finalPlan = structureStudyGoals(finalGoals, booksRead, dailyGoalXp);

      await onSave({
        bibleGoals: finalGoals,
        booksRead,
        dailyGoalXp,
        recommendedJourneyId: finalPlan.recommendedJourneyId,
      });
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
        aria-labelledby="bible-goals-title"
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
                <FolioMascot mood={step === 'goals' ? 'waving' : 'thinking'} size="xs" />
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-[#C5A46D]">
                    {step === 'goals' ? 'Step 1 of 2 · Study Goals' : 'Step 2 of 2 · 5 Bible Categories'}
                  </div>
                  <h2 id="bible-goals-title" className="font-display text-base sm:text-xl font-extrabold leading-snug">
                    {step === 'goals'
                      ? 'What are your Bible goals?'
                      : 'Which books of the Bible have you read?'}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close personalization modal"
                className="w-11 h-11 rounded-xl hover:bg-white/10 flex items-center justify-center text-[#F5F0E5] cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <form onSubmit={handleFinish} className="p-4 sm:p-6 pb-safe space-y-5 overflow-y-auto flex-1">
            {step === 'goals' ? (
              <>
                <p className="text-xs sm:text-sm text-[#252A26]/80">
                  Pick one or more goals across our 5 learning categories. Next, we’ll ask which books you’ve read so we can structure your study plan.
                </p>

                <div className="space-y-2.5">
                  {BIBLE_GOAL_CATEGORIES.map((goal) => {
                    const selected = selectedGoals.includes(goal.goalLabel);
                    return (
                      <button
                        key={goal.id}
                        type="button"
                        onClick={() => toggleGoal(goal.goalLabel)}
                        className={`w-full p-3.5 rounded-2xl border-2 text-left flex items-center gap-3.5 transition-all cursor-pointer ${
                          selected
                            ? 'bg-[#E5F4EC] border-[#1E7F4F] text-[#173D2D]'
                            : 'bg-[#F5F0E5] border-[#173D2D]/12 text-[#252A26] hover:border-[#173D2D]/35'
                        }`}
                      >
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                            selected ? 'bg-[#1E7F4F]' : 'bg-[#FCF9F2]'
                          }`}
                        >
                          <ModernCompassIcon size={22} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-[11px] font-bold text-[#A68449]">
                            {goal.categoryLabel}
                          </div>
                          <p className="font-display text-sm font-bold text-[#173D2D]">
                            {goal.goalLabel}
                          </p>
                          <p className="text-xs text-[#252A26]/75 mt-0.5">{goal.description}</p>
                        </div>
                        <div
                          className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            selected
                              ? 'bg-[#1E7F4F] border-[#1E7F4F] text-white'
                              : 'border-[#173D2D]/25'
                          }`}
                        >
                          {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Custom Goal */}
                <div className="space-y-1.5">
                  <label htmlFor="custom-bible-goal" className="text-xs font-bold text-[#173D2D]/80 block">
                    Or add your own Bible goal (optional)
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="custom-bible-goal"
                      type="text"
                      maxLength={80}
                      value={customGoal}
                      onChange={(e) => setCustomGoal(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCustom();
                        }
                      }}
                      placeholder="e.g. Memorize Psalm 23 or read through Acts"
                      className="flex-1 min-h-[44px] rounded-xl bg-[#F5F0E5] border border-[#173D2D]/20 px-3.5 text-sm text-[#252A26]"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustom}
                      disabled={!customGoal.trim()}
                      className="min-h-[44px] px-4 rounded-xl bg-[#DCE5D9] hover:bg-[#B9CBB4] disabled:opacity-40 text-xs font-bold text-[#173D2D] cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                </div>

                {/* Daily Pace */}
                <div className="space-y-2">
                  <span className="text-xs font-bold text-[#173D2D]/80 block">Daily Study Pace</span>
                  <div className="grid grid-cols-3 gap-2.5">
                    {[
                      { xp: 30, label: 'Gentle', sub: '3 min/day' },
                      { xp: 50, label: 'Steady', sub: '5 min/day' },
                      { xp: 80, label: 'Deep Dive', sub: '10 min/day' },
                    ].map((tier) => (
                      <button
                        key={tier.xp}
                        type="button"
                        onClick={() => {
                          playTapSound();
                          setDailyGoalXp(tier.xp);
                        }}
                        className={`min-h-[56px] p-2.5 rounded-2xl border-2 text-center transition-all cursor-pointer ${
                          dailyGoalXp === tier.xp
                            ? 'bg-[#173D2D] border-[#173D2D] text-[#F5F0E5]'
                            : 'bg-[#F5F0E5] border-[#173D2D]/15 text-[#173D2D] hover:border-[#173D2D]/40'
                        }`}
                      >
                        <div className="font-display text-sm font-extrabold">{tier.label}</div>
                        <div className="text-[11px] opacity-80 tabular-nums">
                          {tier.xp} XP · {tier.sub}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    if (customGoal.trim()) handleAddCustom();
                    setStep('books');
                  }}
                  className="w-full min-h-[48px] rounded-2xl bg-[#173D2D] hover:bg-[#235741] text-[#F5F0E5] font-display font-extrabold text-base border-b-4 border-[#0F2B1F] transition-all cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <span>Next: Books You’ve Read</span>
                  <ArrowRight className="w-5 h-5 text-[#C5A46D]" />
                </button>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs sm:text-sm text-[#252A26]/80">
                    Tap any books you’ve already read across these <strong>5 categories</strong>—we’ll structure your goals around what’s next.
                  </p>
                  {booksRead.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound();
                        setBooksRead([]);
                      }}
                      className="text-xs font-bold text-[#173D2D] hover:underline cursor-pointer"
                    >
                      Clear ({booksRead.length})
                    </button>
                  )}
                </div>

                {/* 5 Categories of Bible Books */}
                <div className="space-y-4">
                  {BIBLE_BOOK_CATEGORIES.map((category) => {
                    const readInCat = category.books.filter((b) => booksRead.includes(b)).length;
                    const allSelected = readInCat === category.books.length;

                    return (
                      <div
                        key={category.id}
                        className="rounded-2xl bg-[#F5F0E5] border border-[#173D2D]/12 p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="font-display text-sm font-extrabold text-[#173D2D]">
                              {category.title}
                            </h3>
                            <p className="text-[11px] text-[#252A26]/70">
                              {category.subtitle} · {readInCat}/{category.books.length} read
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleCategoryAll(category.books)}
                            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#FCF9F2] border border-[#173D2D]/15 hover:border-[#173D2D]/40 text-[11px] font-bold text-[#173D2D] cursor-pointer whitespace-nowrap"
                          >
                            {allSelected ? 'Unselect All' : 'Select Category'}
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {category.books.map((book) => {
                            const active = booksRead.includes(book);
                            return (
                              <button
                                key={book}
                                type="button"
                                onClick={() => toggleBook(book)}
                                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                                  active
                                    ? 'bg-[#1E7F4F] border-[#1E7F4F] text-white'
                                    : 'bg-[#FCF9F2] border-[#173D2D]/15 text-[#252A26] hover:border-[#173D2D]/45'
                                }`}
                              >
                                {active && <Check className="w-3.5 h-3.5 stroke-[2.75]" />}
                                <span>{book}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Live Structured Plan Preview */}
                <div className="rounded-2xl bg-[#DCE5D9]/65 border border-[#173D2D]/15 p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-[#173D2D]">
                    <ModernSparklesIcon size={18} />
                    <span>How Your Goals Will Be Structured</span>
                  </div>
                  <p className="text-xs text-[#252A26]/85 leading-relaxed">
                    {previewPlan.focusSummary}
                  </p>
                  <div className="text-xs font-bold text-[#173D2D] flex items-center gap-1.5 pt-1">
                    <ModernBookIcon size={16} />
                    <span>Recommended Starting Journey: {previewPlan.recommendedJourneyTitle}</span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      setStep('goals');
                    }}
                    className="min-h-[48px] px-4 rounded-2xl bg-[#F5F0E5] border border-[#173D2D]/20 text-[#173D2D] font-display font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 min-h-[48px] rounded-2xl bg-[#C5A46D] hover:bg-[#D2B37E] disabled:opacity-45 text-[#173D2D] font-display font-extrabold text-base border-b-4 border-[#97763E] transition-all cursor-pointer"
                  >
                    {saving ? 'Structuring Your Plan...' : 'Save & Structure My Goals'}
                  </button>
                </div>
              </>
            )}
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
