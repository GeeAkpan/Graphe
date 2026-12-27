import { useMemo, useState } from 'react';
import {
  Brain,
  CheckCircle2,
  Eye,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  SRS_INTERVAL_DAYS,
  STAGE_LABELS,
  buildBlankExercise,
  buildFirstLetterHint,
  type MemoryCard,
} from '../../services/memoryService';
import { playCorrectSound, playIncorrectSound, playTapSound } from '../../utils/sound';
import { Badge } from '@/components/wensity/badge';
import { Button } from '@/components/wensity/button';
import { Card } from '@/components/wensity/card';
import { Progress } from '@/components/wensity/progress';

interface ScriptureMemoryPracticeProps {
  cards: MemoryCard[];
  onClose: () => void;
  onCardGraded: (cardId: string, recalled: boolean) => void;
  onSessionFinished: (summary: { reviewedCount: number; recalledCount: number }) => Promise<void>;
}

export function ScriptureMemoryPractice({
  cards,
  onClose,
  onCardGraded,
  onSessionFinished,
}: ScriptureMemoryPracticeProps) {
  const prefersReducedMotion = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [recalledCount, setRecalledCount] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [filledBlanks, setFilledBlanks] = useState<string[]>([]);
  const [checkedBlanks, setCheckedBlanks] = useState<'correct' | 'wrong' | null>(null);
  const [finishing, setFinishing] = useState(false);

  const card = cards[index];
  const progressPct = Math.round(((index + (revealed || checkedBlanks ? 1 : 0.25)) / Math.max(1, cards.length)) * 100);

  // Mode depends on card's spaced-repetition stage:
  // Stage 0: Read & absorb -> 1 quick blank
  // Stage 1-2: Fill-in-the-blank word bank (2 or 3 blanks)
  // Stage 3: First-letter recall -> self-check
  // Stage 4+: Full recall from reference -> self-check
  const practiceMode: 'fill' | 'first_letter' | 'full_recall' =
    !card || card.stage <= 2
      ? 'fill'
      : card.stage === 3
        ? 'first_letter'
        : 'full_recall';

  const blankExercise = useMemo(() => {
    if (!card || practiceMode !== 'fill') return null;
    const count = card.stage === 0 ? 1 : card.stage === 1 ? 2 : 3;
    return buildBlankExercise(card.text, count);
  }, [card, practiceMode]);

  const firstLetterText = useMemo(() => {
    if (!card || practiceMode !== 'first_letter') return '';
    return buildFirstLetterHint(card.text);
  }, [card, practiceMode]);

  if (!card) return null;

  const advance = async (recalled: boolean) => {
    const nextRecalled = recalled ? recalledCount + 1 : recalledCount;
    onCardGraded(card.id, recalled);
    setRecalledCount(nextRecalled);

    if (index < cards.length - 1) {
      setIndex((i) => i + 1);
      setRevealed(false);
      setFilledBlanks([]);
      setCheckedBlanks(null);
      return;
    }

    setFinishing(true);
    try {
      await onSessionFinished({
        reviewedCount: cards.length,
        recalledCount: nextRecalled,
      });
    } finally {
      setFinishing(false);
    }
  };

  const handleTapBankWord = (word: string) => {
    if (!blankExercise || checkedBlanks) return;
    playTapSound();
    if (filledBlanks.length >= blankExercise.correctWords.length) return;
    setFilledBlanks((prev) => [...prev, word]);
  };

  const handleRemoveBlank = (blankIdx: number) => {
    if (checkedBlanks) return;
    playTapSound();
    setFilledBlanks((prev) => prev.filter((_, i) => i !== blankIdx));
  };

  const handleCheckBlanks = () => {
    if (!blankExercise) return;
    const allMatch = blankExercise.correctWords.every(
      (expected, idx) => (filledBlanks[idx] ?? '').toLowerCase() === expected.toLowerCase(),
    );
    if (allMatch) {
      playCorrectSound();
      setCheckedBlanks('correct');
    } else {
      playIncorrectSound();
      setCheckedBlanks('wrong');
    }
  };

  const stageLabel = STAGE_LABELS[Math.min(STAGE_LABELS.length - 1, card.stage)] ?? 'Review';
  const nextIntervalOnPass =
    SRS_INTERVAL_DAYS[Math.min(SRS_INTERVAL_DAYS.length - 1, card.stage + 1)];

  return (
    <div className="min-h-dvh bg-ivory flex flex-col overflow-x-clip">
      <header className="sticky top-0 z-30 bg-ivory/90 backdrop-blur-md border-b border-border pt-safe">
        <div className="max-w-3xl mx-auto px-4 h-14 sm:h-16 flex items-center gap-3 sm:gap-4">
          <Button size="icon" variant="ghost" onClick={onClose} aria-label="Close memory practice">
            <X />
          </Button>
          <Progress className="flex-1" size="lg" value={Math.max(5, progressPct)} label="Memory practice progress" />
          <span className="text-xs font-medium text-muted-foreground tabular-nums whitespace-nowrap">
            {index + 1} of {cards.length}
          </span>
        </div>
      </header>

      <main className="flex-1 flex flex-col justify-center max-w-2xl w-full mx-auto px-4 py-8 pb-44">
        <AnimatePresence mode="wait">
          <motion.div
            key={card.id}
            initial={prefersReducedMotion ? false : { opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, x: -14 }}
            transition={{ duration: 0.2 }}
            className="space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-gold-deep">
                <Brain className="w-4 h-4" />
                <span>Scripture Memory · {stageLabel}</span>
              </div>
              <Badge variant="neutral" size="sm" radius="pill">
                {card.reference} · {card.versionCode}
              </Badge>
            </div>

            {practiceMode === 'fill' && blankExercise && (
              <div className="space-y-6">
                <Card className="p-6 sm:p-10 space-y-5">
                  <p className="font-display text-2xl sm:text-3xl leading-[1.6] text-foreground">
                    “
                    {blankExercise.tokens.map((tok, idx) => {
                      if (!tok.isBlank || tok.blankIndex === undefined) {
                        return <span key={idx}>{tok.text}</span>;
                      }
                      const chosen = filledBlanks[tok.blankIndex];
                      const [prefix, suffix] = tok.text.split('___');
                      const isRightSlot =
                        checkedBlanks &&
                        (chosen ?? '').toLowerCase() === (tok.cleanWord ?? '').toLowerCase();

                      return (
                        <span key={idx}>
                          {prefix}
                          <button
                            type="button"
                            disabled={Boolean(checkedBlanks)}
                            onClick={() => chosen && handleRemoveBlank(tok.blankIndex!)}
                            className={`inline-flex items-center justify-center min-w-[84px] px-3 py-0.5 mx-0.5 rounded-xl border-b-2 font-medium align-baseline transition-colors ${
                              checkedBlanks
                                ? isRightSlot
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-600'
                                  : 'bg-red-50 text-red-700 border-red-500'
                                : chosen
                                  ? 'bg-emerald-700 text-white border-emerald-900 cursor-pointer'
                                  : 'bg-muted text-muted-foreground border-border-strong'
                            }`}
                          >
                            {chosen ?? '_____'}
                          </button>
                          {suffix}
                        </span>
                      );
                    })}
                    ”
                  </p>
                  <p className="text-sm font-semibold text-gold-deep">
                    — {card.reference} ({card.versionCode})
                  </p>
                </Card>

                {!checkedBlanks ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm text-muted-foreground">
                        Tap the missing {blankExercise.correctWords.length === 1 ? 'word' : 'words'} in order
                      </p>
                      {filledBlanks.length > 0 && (
                        <Button
                          size="sm"
                          variant="ghost"
                          leftIcon={<RotateCcw />}
                          onClick={() => {
                            playTapSound();
                            setFilledBlanks([]);
                          }}
                        >
                          Reset
                        </Button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                      {blankExercise.wordBank.map((word, wIdx) => {
                        const usedCount = filledBlanks.filter((w) => w === word).length;
                        const bankCountBefore = blankExercise.wordBank
                          .slice(0, wIdx)
                          .filter((w) => w === word).length;
                        const isUsed = usedCount > bankCountBefore;
                        return (
                          <button
                            key={`${word}-${wIdx}`}
                            type="button"
                            disabled={isUsed}
                            onClick={() => handleTapBankWord(word)}
                            className={`min-h-[46px] px-5 py-2 rounded-full border font-display text-base font-medium transition-all cursor-pointer ${
                              isUsed
                                ? 'bg-muted border-border text-muted-foreground opacity-45 cursor-not-allowed'
                                : 'bg-surface border-border hover:border-emerald-700/50 text-foreground'
                            }`}
                          >
                            {word}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div
                    className={`rounded-3xl border p-5 space-y-2 ${
                      checkedBlanks === 'correct'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                        : 'bg-red-50 border-red-200 text-red-950'
                    }`}
                  >
                    <p className="font-display text-lg font-medium flex items-center gap-2">
                      <CheckCircle2 className="w-5 h-5" />
                      <span>
                        {checkedBlanks === 'correct'
                          ? `Well remembered! Next review in ${nextIntervalOnPass} ${nextIntervalOnPass === 1 ? 'day' : 'days'}.`
                          : 'Almost there—we’ll bring this verse back tomorrow to lock it in.'}
                      </span>
                    </p>
                    {checkedBlanks === 'wrong' && (
                      <p className="text-sm leading-relaxed">
                        Full verse: “{card.text}”
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {(practiceMode === 'first_letter' || practiceMode === 'full_recall') && (
              <Card className="p-6 sm:p-10 space-y-5">
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {practiceMode === 'first_letter'
                      ? 'Recite using the first-letter cues'
                      : 'Recite from memory'}
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-medium text-foreground">
                    {card.reference}
                  </h2>
                </div>

                {!revealed ? (
                  <div className="space-y-5">
                    {practiceMode === 'first_letter' ? (
                      <p className="font-mono text-base sm:text-lg leading-relaxed text-muted-foreground bg-muted/70 rounded-2xl p-5">
                        {firstLetterText}
                      </p>
                    ) : (
                      <div className="rounded-2xl bg-muted/60 border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                        Say or think through {card.reference} quietly, then tap Reveal Verse to check.
                      </div>
                    )}
                    <Button
                      size="lg"
                      variant="outline"
                      leftIcon={<Eye />}
                      onClick={() => {
                        playTapSound();
                        setRevealed(true);
                      }}
                    >
                      Reveal verse
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <blockquote className="font-display text-2xl sm:text-3xl leading-[1.5] text-foreground">
                      “{card.text}”
                    </blockquote>
                    <p className="text-xs text-muted-foreground">
                      How well did you recall it? Be honest—spaced repetition adapts to you.
                    </p>
                  </div>
                )}
              </Card>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Bottom Action Drawer */}
      <div className="fixed bottom-0 left-0 right-0 z-30 bg-ivory/95 backdrop-blur-md border-t border-border">
        <div className="max-w-3xl mx-auto px-4 py-4 pb-safe flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {practiceMode === 'fill' && blankExercise ? (
            !checkedBlanks ? (
              <>
                <span className="hidden sm:block text-sm text-muted-foreground">
                  Complete the verse to strengthen long-term recall.
                </span>
                <Button
                  size="lg"
                  className="w-full sm:w-auto sm:min-w-[190px]"
                  disabled={filledBlanks.length < blankExercise.correctWords.length}
                  onClick={handleCheckBlanks}
                >
                  Check answer
                </Button>
              </>
            ) : (
              <>
                <span className="hidden sm:block text-sm text-muted-foreground">
                  {index < cards.length - 1 ? 'Ready for the next verse?' : 'Finish today’s memory practice.'}
                </span>
                <Button
                  size="lg"
                  className="w-full sm:w-auto sm:min-w-[190px]"
                  loading={finishing}
                  disabled={finishing}
                  leftIcon={<Sparkles />}
                  onClick={() => {
                    playTapSound();
                    void advance(checkedBlanks === 'correct');
                  }}
                >
                  {index < cards.length - 1 ? 'Next verse' : 'Finish practice'}
                </Button>
              </>
            )
          ) : revealed ? (
            <div className="w-full grid grid-cols-2 gap-3">
              <Button
                size="lg"
                variant="outline"
                disabled={finishing}
                onClick={() => {
                  playTapSound();
                  void advance(false);
                }}
              >
                Review tomorrow
              </Button>
              <Button
                size="lg"
                loading={finishing}
                disabled={finishing}
                onClick={() => {
                  playCorrectSound();
                  void advance(true);
                }}
              >
                I recalled it · {nextIntervalOnPass}d
              </Button>
            </div>
          ) : (
            <div className="w-full flex justify-end">
              <Button
                size="lg"
                className="w-full sm:w-auto sm:min-w-[190px]"
                leftIcon={<Eye />}
                onClick={() => {
                  playTapSound();
                  setRevealed(true);
                }}
              >
                Reveal verse
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
