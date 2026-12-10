import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ModernScrollIcon } from '../icons/GrapheIcons';
import type {
  FillBlankStep,
  Lesson,
  LessonStep,
  MatchingStep,
  MultipleChoiceStep,
  OrderingStep,
  ScriptureStep,
  TrueFalseStep,
} from '../../shared/curriculum';
import {
  isSoundEnabled,
  playCorrectSound,
  playIncorrectSound,
  playTapSound,
  setSoundEnabled,
} from '../../utils/sound';
import { FolioMascot } from '../mascot/FolioMascot';

export type LessonAnswerRecord = Record<
  string,
  | { type: 'multiple_choice'; selectedIndex: number }
  | { type: 'true_false'; answer: boolean }
  | { type: 'fill_blank'; word: string }
  | { type: 'matching'; pairs: Record<string, string> }
  | { type: 'ordering'; order: string[] }
>;

interface LessonEngineProps {
  lesson: Lesson;
  alreadyCompleted: boolean;
  onExit: () => void;
  onComplete: (answers: LessonAnswerRecord) => Promise<void>;
}

function deterministicShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  for (let i = arr.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function LessonEngine({
  lesson,
  alreadyCompleted,
  onExit,
  onComplete,
}: LessonEngineProps) {
  const prefersReducedMotion = useReducedMotion();
  const [showIntro, setShowIntro] = useState(true);
  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<LessonAnswerRecord>({});
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled());
  const [submitting, setSubmitting] = useState(false);

  // Per-step interactive draft state
  const [mcChoice, setMcChoice] = useState<number | null>(null);
  const [tfChoice, setTfChoice] = useState<boolean | null>(null);
  const [blankWord, setBlankWord] = useState<string | null>(null);
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [matchedPairs, setMatchedPairs] = useState<Record<string, string>>({});
  const [orderItems, setOrderItems] = useState<string[]>([]);

  // Feedback banner state
  const [checkedState, setCheckedState] = useState<{
    correct: boolean;
    explanation: string;
    correctSummary: string;
    reference: string;
  } | null>(null);

  const currentStep: LessonStep = lesson.steps[stepIndex];
  const progressPct = showIntro
    ? 0
    : Math.round(((stepIndex + (checkedState ? 1 : 0.25)) / lesson.steps.length) * 100);

  // Initialize shuffled ordering items when entering an ordering step
  const shuffledRightOptions = useMemo(() => {
    if (currentStep.type !== 'matching') return [];
    return deterministicShuffle(
      currentStep.pairs.map((p) => p.right),
      `${lesson.id}-${currentStep.id}`,
    );
  }, [currentStep, lesson.id]);

  useEffect(() => {
    setMcChoice(null);
    setTfChoice(null);
    setBlankWord(null);
    setSelectedLeft(null);
    setMatchedPairs({});
    setCheckedState(null);

    if (currentStep.type === 'ordering') {
      const shuffled = deterministicShuffle(
        currentStep.itemsInCorrectOrder,
        `${lesson.id}-${currentStep.id}`,
      );
      // Ensure initial order isn't accidentally identical to solved order if > 1 item
      if (
        shuffled.length > 1 &&
        shuffled.every((v, idx) => v === currentStep.itemsInCorrectOrder[idx])
      ) {
        [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
      }
      setOrderItems(shuffled);
    } else {
      setOrderItems([]);
    }
  }, [stepIndex, currentStep, lesson.id]);

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    if (next) playTapSound();
  };

  const canCheckCurrentStep = (() => {
    if (currentStep.type === 'scripture') return true;
    if (currentStep.type === 'multiple_choice') return mcChoice !== null;
    if (currentStep.type === 'true_false') return tfChoice !== null;
    if (currentStep.type === 'fill_blank') return blankWord !== null;
    if (currentStep.type === 'matching') {
      return Object.keys(matchedPairs).length === currentStep.pairs.length;
    }
    if (currentStep.type === 'ordering') return orderItems.length > 0;
    return false;
  })();

  const handleCheckStep = () => {
    if (currentStep.type === 'scripture') {
      playTapSound();
      advanceStep(answers);
      return;
    }

    let isCorrect = false;
    let correctSummary = '';
    let nextAnswers: LessonAnswerRecord = { ...answers };

    switch (currentStep.type) {
      case 'multiple_choice': {
        if (mcChoice === null) return;
        isCorrect = mcChoice === currentStep.correctIndex;
        correctSummary = currentStep.options[currentStep.correctIndex];
        nextAnswers[currentStep.id] = { type: 'multiple_choice', selectedIndex: mcChoice };
        break;
      }
      case 'true_false': {
        if (tfChoice === null) return;
        isCorrect = tfChoice === currentStep.correctAnswer;
        correctSummary = currentStep.correctAnswer ? 'True' : 'False';
        nextAnswers[currentStep.id] = { type: 'true_false', answer: tfChoice };
        break;
      }
      case 'fill_blank': {
        if (!blankWord) return;
        isCorrect = blankWord.toLowerCase() === currentStep.correctWord.toLowerCase();
        correctSummary = currentStep.correctWord;
        nextAnswers[currentStep.id] = { type: 'fill_blank', word: blankWord };
        break;
      }
      case 'matching': {
        isCorrect = currentStep.pairs.every((p) => matchedPairs[p.left] === p.right);
        correctSummary = currentStep.pairs.map((p) => `${p.left} → ${p.right}`).join(' · ');
        nextAnswers[currentStep.id] = { type: 'matching', pairs: matchedPairs };
        break;
      }
      case 'ordering': {
        isCorrect = currentStep.itemsInCorrectOrder.every(
          (item, idx) => orderItems[idx] === item,
        );
        correctSummary = currentStep.itemsInCorrectOrder.join(' → ');
        nextAnswers[currentStep.id] = { type: 'ordering', order: orderItems };
        break;
      }
    }

    setAnswers(nextAnswers);
    if (isCorrect) {
      playCorrectSound();
    } else {
      playIncorrectSound();
    }

    setCheckedState({
      correct: isCorrect,
      explanation: currentStep.explanation,
      correctSummary,
      reference: currentStep.reference,
    });
  };

  const advanceStep = async (latestAnswers: LessonAnswerRecord) => {
    if (stepIndex < lesson.steps.length - 1) {
      setStepIndex((i) => i + 1);
      return;
    }

    setSubmitting(true);
    try {
      await onComplete(latestAnswers);
    } finally {
      setSubmitting(false);
    }
  };

  const moveOrderItem = (index: number, direction: -1 | 1) => {
    if (checkedState) return;
    const target = index + direction;
    if (target < 0 || target >= orderItems.length) return;
    playTapSound();
    const copy = [...orderItems];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setOrderItems(copy);
  };

  const renderScriptureStep = (step: ScriptureStep) => {
    const phrase = step.highlightPhrase;
    let before = step.passage;
    let highlighted = '';
    let after = '';

    if (phrase && step.passage.includes(phrase)) {
      const idx = step.passage.indexOf(phrase);
      before = step.passage.slice(0, idx);
      highlighted = phrase;
      after = step.passage.slice(idx + phrase.length);
    }

    return (
      <div className="space-y-6">
        <div className="flex items-center gap-2 text-xs font-bold text-[#173D2D]/70">
          <ModernScrollIcon size={18} />
          <span>Scripture Reading</span>
          <span aria-hidden="true">·</span>
          <span>{step.reference}</span>
        </div>

        <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#173D2D] text-balance">
          {step.title}
        </h2>

        <div className="rounded-3xl bg-[#FCF9F2] border border-[#173D2D]/15 p-6 sm:p-8 shadow-sm">
          <blockquote className="text-lg sm:text-xl leading-relaxed font-medium text-[#173D2D]">
            “{before}
            {highlighted && (
              <mark className="bg-[#C5A46D]/25 text-[#173D2D] px-1.5 py-0.5 rounded-md font-semibold">
                {highlighted}
              </mark>
            )}
            {after}”
          </blockquote>
          <p className="mt-4 text-xs font-bold text-[#A68449]">{step.reference}</p>
        </div>

        <div className="rounded-2xl bg-[#DCE5D9]/55 border border-[#173D2D]/10 p-5 text-sm sm:text-base text-[#252A26] leading-relaxed">
          <span className="font-display font-bold text-[#173D2D] block mb-1">
            Context & Insight
          </span>
          {step.insight}
        </div>
      </div>
    );
  };

  const renderMultipleChoice = (step: MultipleChoiceStep) => (
    <div className="space-y-6">
      <div className="text-xs font-bold text-[#173D2D]/70">Choose the best answer</div>
      <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#173D2D] leading-snug text-balance">
        {step.prompt}
      </h2>

      <div className="space-y-3">
        {step.options.map((option, idx) => {
          const isSelected = mcChoice === idx;
          const isSolvedCorrect = checkedState && idx === step.correctIndex;
          const isSolvedWrong = checkedState && !checkedState.correct && isSelected;

          return (
            <motion.button
              key={option}
              type="button"
              disabled={Boolean(checkedState)}
              whileTap={!checkedState && !prefersReducedMotion ? { scale: 0.99 } : undefined}
              onClick={() => {
                playTapSound();
                setMcChoice(idx);
              }}
              className={`w-full min-h-[56px] p-4 rounded-2xl border-2 text-left flex items-center gap-3.5 transition-all cursor-pointer ${
                isSolvedCorrect
                  ? 'bg-[#E5F4EC] border-[#1E7F4F] text-[#173D2D]'
                  : isSolvedWrong
                    ? 'bg-[#FBEAEA] border-[#C63D3D] text-[#9E2A2A]'
                    : isSelected
                      ? 'bg-[#173D2D] border-[#173D2D] text-[#F5F0E5] shadow-sm'
                      : 'bg-[#FCF9F2] border-[#173D2D]/15 text-[#252A26] hover:border-[#173D2D]/40'
              }`}
            >
              <span
                className={`w-8 h-8 rounded-xl flex items-center justify-center font-display text-xs font-extrabold shrink-0 ${
                  isSelected && !checkedState
                    ? 'bg-[#C5A46D] text-[#173D2D]'
                    : 'bg-[#F5F0E5] text-[#173D2D] border border-[#173D2D]/15'
                }`}
              >
                {idx + 1}
              </span>
              <span className="font-medium text-sm sm:text-base">{option}</span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );

  const renderTrueFalse = (step: TrueFalseStep) => (
    <div className="space-y-6">
      <div className="text-xs font-bold text-[#173D2D]/70">True or False</div>
      <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#173D2D] leading-snug text-balance">
        {step.statement}
      </h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
        {[true, false].map((val) => {
          const isSelected = tfChoice === val;
          const isSolvedCorrect = checkedState && val === step.correctAnswer;
          const isSolvedWrong = checkedState && !checkedState.correct && isSelected;

          return (
            <motion.button
              key={String(val)}
              type="button"
              disabled={Boolean(checkedState)}
              whileTap={!checkedState && !prefersReducedMotion ? { scale: 0.98 } : undefined}
              onClick={() => {
                playTapSound();
                setTfChoice(val);
              }}
              className={`min-h-[88px] p-5 rounded-2xl border-2 border-b-4 flex items-center justify-center gap-3 font-display text-lg font-extrabold transition-all cursor-pointer ${
                isSolvedCorrect
                  ? 'bg-[#E5F4EC] border-[#1E7F4F] text-[#173D2D]'
                  : isSolvedWrong
                    ? 'bg-[#FBEAEA] border-[#C63D3D] text-[#9E2A2A]'
                    : isSelected
                      ? 'bg-[#173D2D] border-[#0F2B1F] text-[#F5F0E5]'
                      : 'bg-[#FCF9F2] border-[#173D2D]/18 text-[#173D2D] hover:border-[#173D2D]/40'
              }`}
            >
              {val ? <CheckCircle2 className="w-6 h-6" /> : <XCircle className="w-6 h-6" />}
              <span>{val ? 'True' : 'False'}</span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );

  const renderFillBlank = (step: FillBlankStep) => (
    <div className="space-y-6">
      <div className="text-xs font-bold text-[#173D2D]/70">Complete the Scripture verse</div>

      <div className="rounded-3xl bg-[#FCF9F2] border border-[#173D2D]/15 p-6 sm:p-8 shadow-sm">
        <p className="font-display text-xl sm:text-2xl font-bold text-[#173D2D] leading-relaxed">
          “{step.beforeBlank}
          <button
            type="button"
            disabled={Boolean(checkedState)}
            onClick={() => {
              if (!checkedState && blankWord) {
                playTapSound();
                setBlankWord(null);
              }
            }}
            className={`inline-flex items-center justify-center min-w-[110px] px-3 py-1 mx-1 rounded-xl border-b-2 font-extrabold transition-colors ${
              checkedState
                ? checkedState.correct
                  ? 'bg-[#E5F4EC] text-[#1E7F4F] border-[#1E7F4F]'
                  : 'bg-[#FBEAEA] text-[#C63D3D] border-[#C63D3D]'
                : blankWord
                  ? 'bg-[#173D2D] text-[#C5A46D] border-[#0F2B1F] cursor-pointer'
                  : 'bg-[#DCE5D9]/70 text-[#173D2D]/40 border-[#173D2D]/30'
            }`}
          >
            {blankWord ?? '_____'}
          </button>
          {step.afterBlank}”
        </p>
        <p className="mt-3 text-xs font-bold text-[#A68449]">{step.reference}</p>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-bold text-[#252A26]/65">Tap a word to fill the blank</p>
        <div className="flex flex-wrap gap-3">
          {step.wordBank.map((word) => {
            const active = blankWord === word;
            return (
              <button
                key={word}
                type="button"
                disabled={Boolean(checkedState)}
                onClick={() => {
                  playTapSound();
                  setBlankWord(active ? null : word);
                }}
                className={`min-h-[46px] px-5 py-2.5 rounded-2xl border-2 border-b-4 font-display text-sm font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-[#C5A46D] border-[#97763E] text-[#173D2D]'
                    : 'bg-[#FCF9F2] border-[#173D2D]/18 text-[#173D2D] hover:border-[#173D2D]/45'
                }`}
              >
                {word}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  const renderMatching = (step: MatchingStep) => {
    const usedRightValues = new Set(Object.values(matchedPairs));

    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#173D2D]/70">
            Tap a term on the left, then its match on the right
          </span>
          {!checkedState && Object.keys(matchedPairs).length > 0 && (
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setMatchedPairs({});
                setSelectedLeft(null);
              }}
              className="text-xs font-bold text-[#173D2D] inline-flex items-center gap-1 hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>

        <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#173D2D] text-balance">
          {step.prompt}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Left Column */}
          <div className="space-y-2.5">
            {step.pairs.map((pair, idx) => {
              const isSelected = selectedLeft === pair.left;
              const pairedValue = matchedPairs[pair.left];
              const isPairCorrect = checkedState && pairedValue === pair.right;
              const isPairWrong = checkedState && pairedValue && pairedValue !== pair.right;

              return (
                <button
                  key={pair.id}
                  type="button"
                  disabled={Boolean(checkedState)}
                  onClick={() => {
                    playTapSound();
                    setSelectedLeft(isSelected ? null : pair.left);
                  }}
                  className={`w-full min-h-[54px] p-3.5 rounded-2xl border-2 text-left text-sm font-bold transition-all cursor-pointer flex items-center justify-between gap-2 ${
                    isPairCorrect
                      ? 'bg-[#E5F4EC] border-[#1E7F4F] text-[#173D2D]'
                      : isPairWrong
                        ? 'bg-[#FBEAEA] border-[#C63D3D] text-[#9E2A2A]'
                        : isSelected
                          ? 'bg-[#173D2D] border-[#173D2D] text-[#F5F0E5]'
                          : pairedValue
                            ? 'bg-[#F8F0DC] border-[#C5A46D] text-[#173D2D]'
                            : 'bg-[#FCF9F2] border-[#173D2D]/15 text-[#173D2D] hover:border-[#173D2D]/40'
                  }`}
                >
                  <span>
                    {idx + 1}. {pair.left}
                  </span>
                  {pairedValue && (
                    <span className="text-[11px] font-semibold opacity-80 truncate max-w-[110px]">
                      → {pairedValue}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Right Column */}
          <div className="space-y-2.5">
            {shuffledRightOptions.map((rightVal) => {
              const isUsed = usedRightValues.has(rightVal);
              const assignedLeft = Object.entries(matchedPairs).find(
                ([, val]) => val === rightVal,
              )?.[0];

              return (
                <button
                  key={rightVal}
                  type="button"
                  disabled={Boolean(checkedState)}
                  onClick={() => {
                    playTapSound();
                    if (selectedLeft) {
                      setMatchedPairs((prev) => {
                        const updated = { ...prev };
                        // Clear if rightVal was already assigned elsewhere
                        for (const [k, v] of Object.entries(updated)) {
                          if (v === rightVal) delete updated[k];
                        }
                        updated[selectedLeft] = rightVal;
                        return updated;
                      });
                      setSelectedLeft(null);
                    } else if (assignedLeft) {
                      setMatchedPairs((prev) => {
                        const updated = { ...prev };
                        delete updated[assignedLeft];
                        return updated;
                      });
                    }
                  }}
                  className={`w-full min-h-[54px] p-3.5 rounded-2xl border-2 text-left text-sm font-medium transition-all cursor-pointer ${
                    isUsed
                      ? 'bg-[#DCE5D9]/70 border-[#173D2D]/30 text-[#173D2D]'
                      : selectedLeft
                        ? 'bg-[#FCF9F2] border-[#C5A46D] text-[#173D2D] hover:bg-[#F8F0DC]'
                        : 'bg-[#FCF9F2] border-[#173D2D]/15 text-[#252A26]'
                  }`}
                >
                  {rightVal}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  const renderOrdering = (step: OrderingStep) => (
    <div className="space-y-5">
      <div className="text-xs font-bold text-[#173D2D]/70">
        Arrange in the correct order using the arrows
      </div>
      <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#173D2D] text-balance">
        {step.prompt}
      </h2>

      <div className="space-y-2.5">
        {orderItems.map((item, idx) => {
          const isCorrectSlot = checkedState && step.itemsInCorrectOrder[idx] === item;
          const isWrongSlot = checkedState && step.itemsInCorrectOrder[idx] !== item;

          return (
            <div
              key={item}
              className={`rounded-2xl border-2 p-3.5 flex items-center justify-between gap-3 ${
                isCorrectSlot
                  ? 'bg-[#E5F4EC] border-[#1E7F4F] text-[#173D2D]'
                  : isWrongSlot
                    ? 'bg-[#FBEAEA] border-[#C63D3D] text-[#9E2A2A]'
                    : 'bg-[#FCF9F2] border-[#173D2D]/15 text-[#173D2D]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-[#F5F0E5] border border-[#173D2D]/15 flex items-center justify-center font-display text-xs font-extrabold shrink-0 tabular-nums">
                  {idx + 1}
                </span>
                <span className="text-sm sm:text-base font-semibold">{item}</span>
              </div>

              {!checkedState && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveOrderItem(idx, -1)}
                    aria-label={`Move "${item}" up`}
                    className="w-11 h-11 rounded-xl bg-[#F5F0E5] hover:bg-[#DCE5D9] disabled:opacity-35 flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === orderItems.length - 1}
                    onClick={() => moveOrderItem(idx, 1)}
                    aria-label={`Move "${item}" down`}
                    className="w-11 h-11 rounded-xl bg-[#F5F0E5] hover:bg-[#DCE5D9] disabled:opacity-35 flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-[#F5F0E5] flex flex-col overflow-x-hidden">
      {/* Focused Lesson Top Bar */}
      <header className="sticky top-0 z-30 bg-[#F5F0E5]/95 backdrop-blur-md border-b border-[#173D2D]/10 pt-safe">
        <div className="max-w-3xl mx-auto px-3.5 sm:px-4 h-14 sm:h-16 flex items-center gap-3 sm:gap-4">
          <button
            type="button"
            onClick={onExit}
            aria-label="Exit lesson"
            className="w-11 h-11 rounded-xl hover:bg-[#DCE5D9]/60 flex items-center justify-center text-[#173D2D] cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>

          <div className="flex-1 space-y-1">
            <div className="w-full h-3.5 rounded-full bg-[#DCE5D9] overflow-hidden">
              <motion.div
                className="h-full rounded-full bg-[#1E7F4F]"
                initial={false}
                animate={{ width: `${Math.max(4, progressPct)}%` }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              />
            </div>
          </div>

          <span className="text-xs font-bold text-[#173D2D]/70 tabular-nums whitespace-nowrap">
            {showIntro ? 'Intro' : `${stepIndex + 1} / ${lesson.steps.length}`}
          </span>

          <button
            type="button"
            onClick={toggleSound}
            aria-label={soundOn ? 'Mute sound effects' : 'Unmute sound effects'}
            className="w-11 h-11 rounded-xl hover:bg-[#DCE5D9]/60 flex items-center justify-center text-[#173D2D] cursor-pointer shrink-0 transition-colors"
          >
            {soundOn ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Main Stage */}
      <main className="flex-1 flex flex-col justify-center max-w-2xl w-full mx-auto px-4 py-6 sm:py-8 pb-52 sm:pb-40">
        <AnimatePresence mode="wait">
          {showIntro ? (
            <motion.div
              key="lesson-intro"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -12 }}
              transition={{ duration: 0.2 }}
              className="rounded-3xl bg-[#FCF9F2] border border-[#173D2D]/15 p-5 sm:p-10 text-center space-y-5 sm:space-y-6 shadow-sm"
            >
              <div className="flex justify-center">
                <FolioMascot mood="waving" size="lg" />
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold text-[#A68449]">
                  {lesson.scriptureFocus} · {lesson.estimatedMinutes} min ·{' '}
                  {alreadyCompleted ? 'Review Practice' : `+${lesson.xpReward} XP`}
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#173D2D] text-balance">
                  {lesson.title}
                </h1>
                <p className="text-sm sm:text-base text-[#252A26]/80 max-w-md mx-auto">
                  {lesson.subtitle}. Take your time—each screen brings one clear insight or question.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setShowIntro(false);
                }}
                className="w-full sm:w-auto min-h-[50px] px-8 py-3 rounded-2xl bg-[#173D2D] hover:bg-[#235741] active:translate-y-0.5 text-[#F5F0E5] font-display font-extrabold text-base border-b-4 border-[#0F2B1F] cursor-pointer transition-all"
              >
                Begin Lesson
              </button>
            </motion.div>
          ) : (
            <motion.div
              key={currentStep.id}
              initial={prefersReducedMotion ? false : { opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, x: -16 }}
              transition={{ duration: 0.22 }}
            >
              {/* Show Folio thoughtfully alongside interactive questions (never over Scripture reading!) */}
              {currentStep.type !== 'scripture' && !checkedState && (
                <div className="mb-4 flex items-center gap-3">
                  <FolioMascot mood="thinking" size="xs" />
                  <span className="text-xs font-semibold text-[#173D2D]/65">
                    {lesson.title}
                  </span>
                </div>
              )}

              {currentStep.type === 'scripture' && renderScriptureStep(currentStep)}
              {currentStep.type === 'multiple_choice' && renderMultipleChoice(currentStep)}
              {currentStep.type === 'true_false' && renderTrueFalse(currentStep)}
              {currentStep.type === 'fill_blank' && renderFillBlank(currentStep)}
              {currentStep.type === 'matching' && renderMatching(currentStep)}
              {currentStep.type === 'ordering' && renderOrdering(currentStep)}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Bottom Sticky Action & Instant Feedback Drawer */}
      {!showIntro && (
        <div
          className={`fixed bottom-0 left-0 right-0 z-30 border-t transition-colors ${
            checkedState
              ? checkedState.correct
                ? 'bg-[#E5F4EC] border-[#1E7F4F]/30'
                : 'bg-[#FBEAEA] border-[#C63D3D]/30'
              : 'bg-[#FCF9F2]/95 backdrop-blur-md border-[#173D2D]/12'
          }`}
        >
          <div className="max-w-3xl mx-auto px-4 py-4 pb-safe flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            {checkedState ? (
              <div className="flex items-start gap-3.5 flex-1">
                <FolioMascot
                  mood={checkedState.correct ? 'happy' : 'encouraging'}
                  size="xs"
                />
                <div className="space-y-1 text-sm">
                  <p
                    className={`font-display font-extrabold ${
                      checkedState.correct ? 'text-[#1E7F4F]' : 'text-[#9E2A2A]'
                    }`}
                  >
                    {checkedState.correct ? 'Spot on!' : 'Good try — here is the key:'}
                  </p>
                  {!checkedState.correct && (
                    <p className="font-bold text-[#173D2D]">
                      Correct answer: {checkedState.correctSummary}
                    </p>
                  )}
                  <p className="text-xs sm:text-sm text-[#252A26]/85 leading-relaxed">
                    {checkedState.explanation}{' '}
                    <span className="font-bold text-[#173D2D]">({checkedState.reference})</span>
                  </p>
                </div>
              </div>
            ) : (
              <div className="hidden sm:block text-xs font-semibold text-[#252A26]/65">
                {currentStep.type === 'scripture'
                  ? 'Read thoughtfully, then continue when ready.'
                  : 'Select your answer to check.'}
              </div>
            )}

            {checkedState ? (
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  playTapSound();
                  advanceStep(answers);
                }}
                className={`w-full sm:w-auto min-h-[48px] px-7 py-3 rounded-2xl font-display font-extrabold text-base border-b-4 cursor-pointer transition-all shrink-0 whitespace-nowrap ${
                  checkedState.correct
                    ? 'bg-[#1E7F4F] hover:bg-[#196E44] border-[#125232] text-white'
                    : 'bg-[#C63D3D] hover:bg-[#B23333] border-[#8A2323] text-white'
                }`}
              >
                {submitting
                  ? 'Validating...'
                  : stepIndex < lesson.steps.length - 1
                    ? 'Continue'
                    : 'Finish Lesson'}
              </button>
            ) : (
              <button
                type="button"
                disabled={!canCheckCurrentStep}
                onClick={handleCheckStep}
                className="w-full sm:w-auto min-h-[48px] px-7 py-3 rounded-2xl bg-[#173D2D] hover:bg-[#235741] disabled:opacity-40 disabled:cursor-not-allowed text-[#F5F0E5] font-display font-extrabold text-base border-b-4 border-[#0F2B1F] cursor-pointer transition-all shrink-0 whitespace-nowrap"
              >
                {currentStep.type === 'scripture' ? 'Continue' : 'Check Answer'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
