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
          <p className="mt-5 text-sm font-semibold text-gold-deep tracking-wide">{step.reference}</p>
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
            {showIntro ? 'Intro' : `${stepIndex + 1} of ${lesson.steps.length}`}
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
                      {lesson.estimatedMinutes} min
                    </Badge>
                    <Badge variant={alreadyCompleted ? 'neutral' : 'brand'} size="md" radius="pill">
                      {alreadyCompleted ? 'Review practice' : `+${lesson.xpReward} XP`}
                    </Badge>
                  </div>
                  <h1 className="font-display text-3xl sm:text-5xl font-medium tracking-tight text-balance leading-[1.08]">
                    {lesson.title}
                  </h1>
                  <p className="text-base text-muted-foreground max-w-md mx-auto text-balance">
                    {lesson.subtitle}. Take your time. Each screen brings one clear insight or question.
                  </p>
                </div>

                <Button
                  size="lg"
                  className="w-full sm:w-auto sm:min-w-[220px]"
                  onClick={() => {
                    playTapSound();
                    setShowIntro(false);
                  }}
                >
                  Begin lesson
                </Button>
              </Card>
            </motion.div>
          ) : (
            <motion.div
              key={currentStep.id}
              initial={prefersReducedMotion ? false : { opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, x: -16 }}
              transition={{ duration: 0.22 }}
            >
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
            {checkedState ? (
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
                    {checkedState.correct ? 'Spot on' : 'Good try. Here’s the key:'}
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
            ) : (
              <div className="hidden sm:block text-sm text-muted-foreground">
                {currentStep.type === 'scripture'
                  ? 'Read thoughtfully, then continue when ready.'
                  : 'Choose your answer, then check it.'}
              </div>
            )}

            {checkedState ? (
              <Button
                size="lg"
                className="w-full sm:w-auto sm:min-w-[180px] shrink-0"
                loading={submitting}
                disabled={submitting}
                onClick={() => {
                  playTapSound();
                  advanceStep(answers);
                }}
              >
                {submitting
                  ? 'Saving…'
                  : stepIndex < lesson.steps.length - 1
                    ? 'Continue'
                    : 'Finish lesson'}
              </Button>
            ) : (
              <Button
                size="lg"
                className="w-full sm:w-auto sm:min-w-[180px] shrink-0"
                disabled={!canCheckCurrentStep}
                onClick={handleCheckStep}
              >
                {currentStep.type === 'scripture' ? 'Continue' : 'Check answer'}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
