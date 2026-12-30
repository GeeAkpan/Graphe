import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  HeartHandshake,
  PenLine,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ModernScrollIcon } from '../icons/GrapheIcons';
import {
  getLessonFormationPrompts,
  type FillBlankStep,
  type Lesson,
  type LessonStep,
  type MatchingStep,
  type MultipleChoiceStep,
  type OrderingStep,
  type ScriptureStep,
  type TrueFalseStep,
} from '../../shared/curriculum';
import {
  isSoundEnabled,
  playCorrectSound,
  playIncorrectSound,
  playTapSound,
  setSoundEnabled,
} from '../../utils/sound';
import { FolioMascot } from '../mascot/FolioMascot';
import { Badge } from '@/components/wensity/badge';
import { Button } from '@/components/wensity/button';
import { Card } from '@/components/wensity/card';
import { Progress } from '@/components/wensity/progress';

export type LessonAnswerRecord = Record<
  string,
  | { type: 'multiple_choice'; selectedIndex: number }
  | { type: 'true_false'; answer: boolean }
  | { type: 'fill_blank'; word: string }
  | { type: 'matching'; pairs: Record<string, string> }
  | { type: 'ordering'; order: string[] }
>;

export interface LessonCompletionPayload {
  answers: LessonAnswerRecord;
  reflectionNote?: string;
  prayerNote?: string;
  keyTruth: string;
}

interface LessonEngineProps {
  lesson: Lesson;
  alreadyCompleted: boolean;
  onExit: () => void;
  onOpenPassageInBible?: (reference: string) => void;
  onComplete: (payload: LessonCompletionPayload) => Promise<void>;
}

type JourneyBeat = 'read' | 'understand' | 'remember' | 'live';

const JOURNEY_BEATS: { id: JourneyBeat; label: string }[] = [
  { id: 'read', label: '1. Read' },
  { id: 'understand', label: '2. Understand' },
  { id: 'remember', label: '3. Remember' },
  { id: 'live', label: '4. Live' },
];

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
  onOpenPassageInBible,
  onComplete,
}: LessonEngineProps) {
  const prefersReducedMotion = useReducedMotion();
  const [phase, setPhase] = useState<'intro' | 'steps' | 'review' | 'live'>('intro');
  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<LessonAnswerRecord>({});
  const [missedSteps, setMissedSteps] = useState<LessonStep[]>([]);
  const [reviewIndex, setReviewIndex] = useState(0);
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled());
  const [submitting, setSubmitting] = useState(false);

  // Beat 4 ("Live the Word") optional reflection state
  const [goDeeperOpen, setGoDeeperOpen] = useState(false);
  const [reflectionNote, setReflectionNote] = useState('');
  const [prayerNote, setPrayerNote] = useState('');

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

  const formation = useMemo(() => getLessonFormationPrompts(lesson), [lesson]);
  const showIntro = phase === 'intro';
  const currentStep: LessonStep =
    phase === 'review' ? (missedSteps[reviewIndex] ?? lesson.steps[0]) : lesson.steps[stepIndex];

  const totalUnits = lesson.steps.length + missedSteps.length + 1; // +1 for Beat 4 (Live)
  const completedUnits =
    phase === 'intro'
      ? 0
      : phase === 'steps'
        ? stepIndex + (checkedState ? 1 : 0.25)
        : phase === 'review'
          ? lesson.steps.length + reviewIndex + (checkedState ? 1 : 0.35)
          : totalUnits;
  const progressPct = Math.min(100, Math.round((completedUnits / Math.max(1, totalUnits)) * 100));

  const currentBeat: JourneyBeat =
    phase === 'live'
      ? 'live'
      : phase === 'review'
        ? 'remember'
        : currentStep.type === 'scripture'
          ? 'read'
          : currentStep.type === 'fill_blank'
            ? 'remember'
            : 'understand';

  // Initialize shuffled ordering items when entering an ordering step
  const shuffledRightOptions = useMemo(() => {
    if (phase === 'intro' || phase === 'live' || currentStep.type !== 'matching') return [];
    return deterministicShuffle(
      currentStep.pairs.map((p) => p.right),
      `${lesson.id}-${currentStep.id}-${phase}`,
    );
  }, [currentStep, lesson.id, phase]);

  useEffect(() => {
    setMcChoice(null);
    setTfChoice(null);
    setBlankWord(null);
    setSelectedLeft(null);
    setMatchedPairs({});
    setCheckedState(null);

    if ((phase === 'steps' || phase === 'review') && currentStep.type === 'ordering') {
      const shuffled = deterministicShuffle(
        currentStep.itemsInCorrectOrder,
        `${lesson.id}-${currentStep.id}-${phase}`,
      );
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
  }, [stepIndex, reviewIndex, phase, currentStep, lesson.id]);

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
      advanceStep(answers, missedSteps);
      return;
    }

    let isCorrect = false;
    let correctSummary = '';
    const nextAnswers: LessonAnswerRecord = { ...answers };
    const recordFirstAttempt = phase === 'steps';

    switch (currentStep.type) {
      case 'multiple_choice': {
        if (mcChoice === null) return;
        isCorrect = mcChoice === currentStep.correctIndex;
        correctSummary = currentStep.options[currentStep.correctIndex];
        if (recordFirstAttempt) {
          nextAnswers[currentStep.id] = { type: 'multiple_choice', selectedIndex: mcChoice };
        }
        break;
      }
      case 'true_false': {
        if (tfChoice === null) return;
        isCorrect = tfChoice === currentStep.correctAnswer;
        correctSummary = currentStep.correctAnswer ? 'True' : 'False';
        if (recordFirstAttempt) {
          nextAnswers[currentStep.id] = { type: 'true_false', answer: tfChoice };
        }
        break;
      }
      case 'fill_blank': {
        if (!blankWord) return;
        isCorrect = blankWord.toLowerCase() === currentStep.correctWord.toLowerCase();
        correctSummary = currentStep.correctWord;
        if (recordFirstAttempt) {
          nextAnswers[currentStep.id] = { type: 'fill_blank', word: blankWord };
        }
        break;
      }
      case 'matching': {
        isCorrect = currentStep.pairs.every((p) => matchedPairs[p.left] === p.right);
        correctSummary = currentStep.pairs.map((p) => `${p.left} → ${p.right}`).join(' · ');
        if (recordFirstAttempt) {
          nextAnswers[currentStep.id] = { type: 'matching', pairs: matchedPairs };
        }
        break;
      }
      case 'ordering': {
        isCorrect = currentStep.itemsInCorrectOrder.every(
          (item, idx) => orderItems[idx] === item,
        );
        correctSummary = currentStep.itemsInCorrectOrder.join(' → ');
        if (recordFirstAttempt) {
          nextAnswers[currentStep.id] = { type: 'ordering', order: orderItems };
        }
        break;
      }
    }

    if (recordFirstAttempt) {
      setAnswers(nextAnswers);
      if (!isCorrect && !missedSteps.some((s) => s.id === currentStep.id)) {
        setMissedSteps((prev) => [...prev, currentStep]);
      }
    }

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

  const advanceStep = (latestAnswers: LessonAnswerRecord, latestMissed: LessonStep[]) => {
    if (phase === 'steps') {
      if (stepIndex < lesson.steps.length - 1) {
        setStepIndex((i) => i + 1);
        return;
      }
      if (latestMissed.length > 0) {
        setReviewIndex(0);
        setPhase('review');
        return;
      }
      setPhase('live');
      return;
    }

    if (phase === 'review') {
      if (reviewIndex < latestMissed.length - 1) {
        setReviewIndex((i) => i + 1);
        return;
      }
      setPhase('live');
      return;
    }

    void handleFinishJourney(latestAnswers);
  };

  const handleFinishJourney = async (latestAnswers: LessonAnswerRecord) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await onComplete({
        answers: latestAnswers,
        reflectionNote: reflectionNote.trim() || undefined,
        prayerNote: prayerNote.trim() || undefined,
        keyTruth: formation.keyTruth,
      });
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

  type OptionState = 'idle' | 'selected' | 'correct' | 'wrong' | 'paired';
  const optionClass = (state: OptionState) =>
    ({
      idle: 'bg-surface border-border hover:border-emerald-700/40 hover:bg-muted/40 text-foreground',
      selected: 'bg-emerald-50 border-emerald-700 ring-2 ring-emerald-700/20 text-emerald-950',
      correct: 'bg-emerald-50 border-emerald-600 text-emerald-900',
      wrong: 'bg-red-50 border-red-500 text-red-900',
      paired: 'bg-gold/15 border-gold text-foreground',
    })[state];

  const eyebrow = (text: string) => (
    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-gold-deep">{text}</p>
  );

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
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <ModernScrollIcon size={18} />
            <span>Scripture reading</span>
            <span aria-hidden="true">·</span>
            <span>{step.reference}</span>
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-balance leading-tight">
            {step.title}
          </h2>
        </div>

        <Card className="p-6 sm:p-10">
          <blockquote className="font-display text-2xl sm:text-3xl leading-[1.45] text-foreground">
            “{before}
            {highlighted && (
              <mark className="bg-gold/30 text-foreground px-1.5 py-0.5 rounded-lg">{highlighted}</mark>
            )}
            {after}”
          </blockquote>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold text-gold-deep tracking-wide">{step.reference}</p>
            {onOpenPassageInBible && (
              <Button
                size="sm"
                variant="ghost"
                leftIcon={<BookOpen className="w-4 h-4" />}
                onClick={() => {
                  playTapSound();
                  onOpenPassageInBible(step.reference);
                }}
              >
                Open full chapter
              </Button>
            )}
          </div>
        </Card>

        <div className="rounded-3xl bg-muted/80 p-5 sm:p-6 space-y-1.5">
          <span className="font-display text-lg font-medium block">Context and insight</span>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">{step.insight}</p>
        </div>
      </div>
    );
  };

  const renderMultipleChoice = (step: MultipleChoiceStep) => (
    <div className="space-y-6">
      <div className="space-y-2">
        {eyebrow('Choose the best answer')}
        <h2 className="font-display text-2xl sm:text-3xl font-medium tracking-tight leading-snug text-balance">
          {step.prompt}
        </h2>
      </div>

      <div className="space-y-3">
        {step.options.map((option, idx) => {
          const isSelected = mcChoice === idx;
          const isSolvedCorrect = checkedState && idx === step.correctIndex;
          const isSolvedWrong = checkedState && !checkedState.correct && isSelected;
          const state: OptionState = isSolvedCorrect
            ? 'correct'
            : isSolvedWrong
              ? 'wrong'
              : isSelected
                ? 'selected'
                : 'idle';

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
              className={`w-full min-h-[60px] px-4 py-3.5 rounded-2xl border text-left flex items-center gap-4 transition-all cursor-pointer ${optionClass(state)}`}
            >
              <span
                className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-semibold shrink-0 tabular-nums ${
                  state === 'selected'
                    ? 'bg-emerald-700 text-white'
                    : state === 'correct'
                      ? 'bg-emerald-600 text-white'
                      : state === 'wrong'
                        ? 'bg-red-500 text-white'
                        : 'bg-muted text-muted-foreground'
                }`}
              >
                {idx + 1}
              </span>
              <span className="font-medium text-base">{option}</span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );

  const renderTrueFalse = (step: TrueFalseStep) => (
    <div className="space-y-6">
      <div className="space-y-2">
        {eyebrow('True or false')}
        <h2 className="font-display text-2xl sm:text-3xl font-medium tracking-tight leading-snug text-balance">
          {step.statement}
        </h2>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 pt-1">
        {[true, false].map((val) => {
          const isSelected = tfChoice === val;
          const isSolvedCorrect = checkedState && val === step.correctAnswer;
          const isSolvedWrong = checkedState && !checkedState.correct && isSelected;
          const state: OptionState = isSolvedCorrect
            ? 'correct'
            : isSolvedWrong
              ? 'wrong'
              : isSelected
                ? 'selected'
                : 'idle';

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
              className={`min-h-[104px] sm:min-h-[120px] p-5 rounded-3xl border flex flex-col items-center justify-center gap-2 font-display text-xl font-medium transition-all cursor-pointer ${optionClass(state)}`}
            >
              {val ? <CheckCircle2 className="w-7 h-7" /> : <XCircle className="w-7 h-7" />}
              <span>{val ? 'True' : 'False'}</span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );

  const renderFillBlank = (step: FillBlankStep) => (
    <div className="space-y-6">
      {eyebrow('Complete the verse')}

      <Card className="p-6 sm:p-10">
        <p className="font-display text-2xl sm:text-3xl leading-[1.6] text-foreground">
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
            className={`inline-flex items-center justify-center min-w-[120px] px-3.5 py-0.5 mx-1 rounded-xl border-b-2 font-medium align-baseline transition-colors ${
              checkedState
                ? checkedState.correct
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-600'
                  : 'bg-red-50 text-red-700 border-red-500'
                : blankWord
                  ? 'bg-emerald-700 text-white border-emerald-900 cursor-pointer'
                  : 'bg-muted text-muted-foreground border-border-strong'
            }`}
          >
            {blankWord ?? '_____'}
          </button>
          {step.afterBlank}”
        </p>
        <p className="mt-5 text-sm font-semibold text-gold-deep tracking-wide">{step.reference}</p>
      </Card>

      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">Tap a word to fill the blank</p>
        <div className="flex flex-wrap gap-2.5">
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
                className={`min-h-[48px] px-5 py-2 rounded-full border font-display text-base font-medium transition-all cursor-pointer ${
                  active ? optionClass('selected') : optionClass('idle')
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
      <div className="space-y-6">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            {eyebrow('Match the pairs')}
            {!checkedState && Object.keys(matchedPairs).length > 0 && (
              <Button
                size="sm"
                variant="ghost"
                leftIcon={<RotateCcw />}
                onClick={() => {
                  playTapSound();
                  setMatchedPairs({});
                  setSelectedLeft(null);
                }}
              >
                Reset
              </Button>
            )}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-balance">
            {step.prompt}
          </h2>
          <p className="text-sm text-muted-foreground">
            Tap a term on the left, then its match on the right.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2.5">
            {step.pairs.map((pair, idx) => {
              const isSelected = selectedLeft === pair.left;
              const pairedValue = matchedPairs[pair.left];
              const isPairCorrect = checkedState && pairedValue === pair.right;
              const isPairWrong = checkedState && pairedValue && pairedValue !== pair.right;
              const state: OptionState = isPairCorrect
                ? 'correct'
                : isPairWrong
                  ? 'wrong'
                  : isSelected
                    ? 'selected'
                    : pairedValue
                      ? 'paired'
                      : 'idle';

              return (
                <button
                  key={pair.id}
                  type="button"
                  disabled={Boolean(checkedState)}
                  onClick={() => {
                    playTapSound();
                    setSelectedLeft(isSelected ? null : pair.left);
                  }}
                  className={`w-full min-h-[58px] px-4 py-3 rounded-2xl border text-left text-base font-medium transition-all cursor-pointer flex items-center justify-between gap-2 ${optionClass(state)}`}
                >
                  <span>
                    {idx + 1}. {pair.left}
                  </span>
                  {pairedValue && (
                    <span className="text-xs font-medium opacity-75 truncate max-w-[110px]">
                      → {pairedValue}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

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
                  className={`w-full min-h-[58px] px-4 py-3 rounded-2xl border text-left text-base transition-all cursor-pointer ${
                    isUsed
                      ? 'bg-muted border-border text-muted-foreground'
                      : selectedLeft
                        ? 'bg-surface border-gold text-foreground hover:bg-gold/10'
                        : optionClass('idle')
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
    <div className="space-y-6">
      <div className="space-y-2">
        {eyebrow('Put in order')}
        <h2 className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-balance">
          {step.prompt}
        </h2>
        <p className="text-sm text-muted-foreground">Use the arrows to arrange the items.</p>
      </div>

      <div className="space-y-2.5">
        {orderItems.map((item, idx) => {
          const isCorrectSlot = checkedState && step.itemsInCorrectOrder[idx] === item;
          const isWrongSlot = checkedState && step.itemsInCorrectOrder[idx] !== item;
          const state: OptionState = isCorrectSlot ? 'correct' : isWrongSlot ? 'wrong' : 'idle';

          return (
            <div
              key={item}
              className={`rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-3 ${optionClass(state)}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-8 h-8 rounded-full bg-muted text-muted-foreground flex items-center justify-center text-sm font-semibold shrink-0 tabular-nums">
                  {idx + 1}
                </span>
                <span className="text-base font-medium">{item}</span>
              </div>

              {!checkedState && (
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    size="icon"
                    variant="ghost"
                    disabled={idx === 0}
                    onClick={() => moveOrderItem(idx, -1)}
                    aria-label={`Move "${item}" up`}
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    disabled={idx === orderItems.length - 1}
                    onClick={() => moveOrderItem(idx, 1)}
                    aria-label={`Move "${item}" down`}
                  >
                    <ArrowDown />
                  </Button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-ivory flex flex-col overflow-x-clip">
      {/* Focused lesson top bar */}
      <header className="sticky top-0 z-30 bg-ivory/90 backdrop-blur-md border-b border-border pt-safe">
        <div className="max-w-3xl mx-auto px-3.5 sm:px-4 h-14 sm:h-16 flex items-center gap-3 sm:gap-4">
          <Button size="icon" variant="ghost" onClick={onExit} aria-label="Exit lesson">
            <X />
          </Button>

          <Progress
            className="flex-1"
            size="lg"
            value={Math.max(4, progressPct)}
            label="Lesson progress"
          />

          <span className="text-xs font-medium text-muted-foreground tabular-nums whitespace-nowrap">
            {phase === 'intro'
              ? 'Intro'
              : phase === 'live'
                ? 'Live'
                : phase === 'review'
                  ? `Review ${reviewIndex + 1}/${missedSteps.length}`
                  : `${stepIndex + 1} of ${lesson.steps.length}`}
          </span>

          <Button
            size="icon"
            variant="ghost"
            onClick={toggleSound}
            aria-label={soundOn ? 'Mute sound effects' : 'Unmute sound effects'}
          >
            {soundOn ? <Volume2 /> : <VolumeX />}
          </Button>
        </div>

        {/* 4-Beat Formation Rhythm Indicator */}
        {phase !== 'intro' && (
          <div className="max-w-3xl mx-auto px-3.5 sm:px-4 pb-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {JOURNEY_BEATS.map((beat) => {
              const active = beat.id === currentBeat;
              return (
                <span
                  key={beat.id}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-emerald-800 text-ivory'
                      : 'bg-muted/80 text-muted-foreground'
                  }`}
                >
                  {beat.label}
                </span>
              );
            })}
          </div>
        )}
      </header>

      {/* Main stage */}
      <main className="flex-1 flex flex-col justify-center max-w-2xl w-full mx-auto px-4 py-6 sm:py-10 pb-56 sm:pb-44">
        <AnimatePresence mode="wait">
          {showIntro ? (
            <motion.div
              key="lesson-intro"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -12 }}
              transition={{ duration: 0.2 }}
            >
              <Card className="p-6 sm:p-12 text-center space-y-6 sm:space-y-8">
                <div className="flex justify-center">
                  <FolioMascot mood="waving" size="lg" />
                </div>

                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Badge variant="neutral" size="md" radius="pill">
                      {lesson.scriptureFocus}
                    </Badge>
                    <Badge variant="neutral" size="md" radius="pill">
                      {lesson.estimatedMinutes}–5 min
                    </Badge>
                    <Badge variant={alreadyCompleted ? 'neutral' : 'brand'} size="md" radius="pill">
                      {alreadyCompleted ? 'Review practice' : `+${lesson.xpReward} XP`}
                    </Badge>
                  </div>
                  <h1 className="font-display text-3xl sm:text-5xl font-medium tracking-tight text-balance leading-[1.08]">
                    {lesson.title}
                  </h1>
                  <p className="text-base text-muted-foreground max-w-md mx-auto text-balance">
                    {lesson.subtitle}. Move gently through Read, Understand, Remember, and Live.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
                  {JOURNEY_BEATS.map((beat) => (
                    <span
                      key={beat.id}
                      className="px-3 py-1 rounded-full bg-muted font-medium"
                    >
                      {beat.label}
                    </span>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                  <Button
                    size="lg"
                    className="w-full sm:w-auto sm:min-w-[220px]"
                    onClick={() => {
                      playTapSound();
                      setPhase('steps');
                    }}
                  >
                    Begin journey
                  </Button>
                  {onOpenPassageInBible && (
                    <Button
                      size="lg"
                      variant="outline"
                      leftIcon={<BookOpen />}
                      onClick={() => {
                        playTapSound();
                        onOpenPassageInBible(lesson.scriptureFocus.split('·')[0].trim());
                      }}
                    >
                      Read in Bible
                    </Button>
                  )}
                </div>
              </Card>
            </motion.div>
          ) : phase === 'live' ? (
            <motion.div
              key="lesson-live"
              initial={prefersReducedMotion ? false : { opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, x: -16 }}
              transition={{ duration: 0.22 }}
              className="space-y-5"
            >
              <div className="space-y-2">
                {eyebrow('Beat 4 · Meditate, Pray & Live the Word')}
                <h2 className="font-display text-3xl sm:text-4xl font-medium tracking-tight leading-tight text-balance">
                  Carry this into today
                </h2>
                <p className="text-sm text-muted-foreground">
                  Pause for 30 seconds before finishing—let Scripture move from your mind into your day.
                </p>
              </div>

              {/* Key Truth */}
              <Card className="p-5 sm:p-7 space-y-2.5 bg-surface">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gold-deep">
                  <Sparkles className="w-4 h-4" />
                  <span>Remember this truth</span>
                </div>
                <p className="font-display text-xl sm:text-2xl leading-relaxed text-foreground">
                  {formation.keyTruth}
                </p>
                <p className="text-xs font-semibold text-muted-foreground">{lesson.scriptureFocus}</p>
              </Card>

              {/* Pray + Live Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-3xl bg-emerald-50/80 border border-emerald-200/80 p-5 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-800">
                    <HeartHandshake className="w-4 h-4" />
                    <span>Pray the Word</span>
                  </div>
                  <p className="font-display text-base leading-relaxed text-emerald-950 italic">
                    “{formation.prayerStarter}”
                  </p>
                </div>

                <div className="rounded-3xl bg-muted/80 border border-border p-5 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gold-deep">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Live it today</span>
                  </div>
                  <p className="text-sm sm:text-base leading-relaxed text-foreground">
                    {formation.liveItStep}
                  </p>
                </div>
              </div>

              {/* Optional Go Deeper Reflection Toggle */}
              <div className="rounded-3xl bg-surface border border-border overflow-hidden">
                <button
                  type="button"
                  aria-expanded={goDeeperOpen}
                  onClick={() => {
                    playTapSound();
                    setGoDeeperOpen((v) => !v);
                  }}
                  className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-muted/40 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                      <PenLine className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-base font-medium text-foreground">
                        Go deeper · Write a reflection (optional)
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        Saves privately to your Spiritual Journal
                      </p>
                    </div>
                  </div>
                  <ChevronDown
                    className={`w-5 h-5 text-muted-foreground shrink-0 transition-transform ${
                      goDeeperOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {goDeeperOpen && (
                  <div className="px-5 pb-5 pt-1 space-y-4 border-t border-border">
                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-foreground block">
                        {formation.meditatePrompt}
                      </span>
                      <textarea
                        rows={3}
                        maxLength={1500}
                        value={reflectionNote}
                        onChange={(e) => setReflectionNote(e.target.value)}
                        placeholder="Write one honest thought or takeaway from today's passage..."
                        className="w-full [field-sizing:content] min-h-[5.5rem] max-h-60 rounded-2xl bg-ivory border border-border px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-emerald-600"
                      />
                    </label>

                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-muted-foreground block">
                        Personal prayer (optional)
                      </span>
                      <input
                        type="text"
                        maxLength={500}
                        value={prayerNote}
                        onChange={(e) => setPrayerNote(e.target.value)}
                        placeholder="e.g. Lord, help me practice patience with my team today..."
                        className="w-full min-h-[44px] rounded-2xl bg-ivory border border-border px-4 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-emerald-600"
                      />
                    </label>

                    {onOpenPassageInBible && (
                      <Button
                        size="sm"
                        variant="outline"
                        leftIcon={<BookOpen />}
                        onClick={() => {
                          playTapSound();
                          onOpenPassageInBible(lesson.scriptureFocus.split('·')[0].trim());
                        }}
                      >
                        Read full chapter in Bible
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          ) : (
            <motion.div
              key={`${phase}-${currentStep.id}`}
              initial={prefersReducedMotion ? false : { opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, x: -16 }}
              transition={{ duration: 0.22 }}
            >
              {phase === 'review' && (
                <div className="mb-4 rounded-2xl bg-gold/15 border border-gold/40 px-4 py-2.5 flex items-center gap-2.5 text-xs font-semibold text-foreground">
                  <RotateCcw className="w-4 h-4 text-gold-deep shrink-0" />
                  <span>Quick review — let’s lock in what you missed earlier</span>
                </div>
              )}

              {currentStep.type !== 'scripture' && !checkedState && (
                <div className="mb-5 flex items-center gap-3">
                  <FolioMascot mood="thinking" size="xs" />
                  <span className="text-xs font-medium text-muted-foreground">{lesson.title}</span>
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

      {/* Bottom action and feedback drawer */}
      {!showIntro && (
        <div
          className={`fixed bottom-0 left-0 right-0 z-30 border-t transition-colors ${
            checkedState
              ? checkedState.correct
                ? 'bg-emerald-50 border-emerald-200'
                : 'bg-red-50 border-red-200'
              : 'bg-ivory/95 backdrop-blur-md border-border'
          }`}
        >
          <div className="max-w-3xl mx-auto px-4 py-4 pb-safe flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            {phase === 'live' ? (
              <>
                <div className="hidden sm:block text-sm text-muted-foreground">
                  {reflectionNote.trim() || prayerNote.trim()
                    ? 'Your reflection will be saved to your Spiritual Journal.'
                    : 'Finished in 3 minutes? Tap complete whenever you’re ready.'}
                </div>
                <Button
                  size="lg"
                  className="w-full sm:w-auto sm:min-w-[210px] shrink-0"
                  loading={submitting}
                  disabled={submitting}
                  onClick={() => {
                    playTapSound();
                    void handleFinishJourney(answers);
                  }}
                >
                  {submitting
                    ? 'Saving…'
                    : reflectionNote.trim() || prayerNote.trim()
                      ? 'Save reflection & finish'
                      : 'Complete journey'}
                </Button>
              </>
            ) : checkedState ? (
              <>
                <div className="flex items-start gap-3.5 flex-1">
                  <FolioMascot
                    mood={checkedState.correct ? 'happy' : 'encouraging'}
                    size="xs"
                  />
                  <div className="space-y-1 text-sm">
                    <p
                      className={`font-display text-xl font-medium ${
                        checkedState.correct ? 'text-emerald-800' : 'text-red-800'
                      }`}
                    >
                      {checkedState.correct
                        ? phase === 'review'
                          ? 'Locked in!'
                          : 'Spot on'
                        : 'Good try. Here’s the key:'}
                    </p>
                    {!checkedState.correct && (
                      <p className="font-semibold text-foreground">
                        Correct answer: {checkedState.correctSummary}
                      </p>
                    )}
                    <p className="text-sm text-foreground/80 leading-relaxed">
                      {checkedState.explanation}{' '}
                      <span className="font-semibold text-foreground">({checkedState.reference})</span>
                    </p>
                  </div>
                </div>

                <Button
                  size="lg"
                  className="w-full sm:w-auto sm:min-w-[180px] shrink-0"
                  loading={submitting}
                  disabled={submitting}
                  onClick={() => {
                    playTapSound();
                    advanceStep(answers, missedSteps);
                  }}
                >
                  {phase === 'steps' && stepIndex === lesson.steps.length - 1
                    ? missedSteps.length > 0
                      ? 'Review missed'
                      : 'Next: Live it'
                    : phase === 'review' && reviewIndex === missedSteps.length - 1
                      ? 'Next: Live it'
                      : 'Continue'}
                </Button>
              </>
            ) : (
              <>
                <div className="hidden sm:block text-sm text-muted-foreground">
                  {currentStep.type === 'scripture'
                    ? 'Read thoughtfully, then continue when ready.'
                    : 'Choose your answer, then check it.'}
                </div>
                <Button
                  size="lg"
                  className="w-full sm:w-auto sm:min-w-[180px] shrink-0"
                  disabled={!canCheckCurrentStep}
                  onClick={handleCheckStep}
                >
                  {currentStep.type === 'scripture' ? 'Continue' : 'Check answer'}
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
