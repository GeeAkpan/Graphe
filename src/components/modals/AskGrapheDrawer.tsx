import { useEffect, useState } from 'react';
import {
  BookOpen,
  GitBranch,
  Languages,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { playTapSound } from '../../utils/sound';
import { Badge } from '@/components/wensity/badge';
import { Button } from '@/components/wensity/button';

export type CompanionMode = 'explain' | 'languages' | 'cross_ref' | 'deepen';

export interface AskGraphePayload {
  reference: string;
  verseText: string;
  versionCode: string;
}

interface AskGrapheDrawerProps {
  open: boolean;
  passage: AskGraphePayload | null;
  onClose: () => void;
}

const MODES: {
  id: CompanionMode;
  label: string;
  shortDesc: string;
  icon: typeof BookOpen;
}[] = [
  {
    id: 'explain',
    label: 'Explain Scripture',
    shortDesc: 'Meaning in immediate context',
    icon: BookOpen,
  },
  {
    id: 'languages',
    label: 'Original Languages',
    shortDesc: 'Hebrew & Greek word study',
    icon: Languages,
  },
  {
    id: 'cross_ref',
    label: 'Cross-Reference',
    shortDesc: 'OT & NT connections',
    icon: GitBranch,
  },
  {
    id: 'deepen',
    label: 'Go Deeper',
    shortDesc: 'Theology & daily living',
    icon: Sparkles,
  },
];

const QUICK_QUESTIONS = [
  'What is the historical context here?',
  'How does this point to Christ or the bigger story?',
  'Explain this in simpler everyday language.',
];

export function AskGrapheDrawer({ open, passage, onClose }: AskGrapheDrawerProps) {
  const prefersReducedMotion = useReducedMotion();
  const [mode, setMode] = useState<CompanionMode>('explain');
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchStudyGuide = async (targetMode: CompanionMode, customQuestion = '') => {
    if (!passage) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/companion/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reference: passage.reference,
          verseText: passage.verseText,
          versionCode: passage.versionCode,
          mode: targetMode,
          question: customQuestion.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { answer?: string; error?: string };
      if (!res.ok || !data.answer) {
        throw new Error(data.error || 'Could not load study notes right now.');
      }
      setAnswer(data.answer);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach Ask GRAPHĒ.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open || !passage) return;
    setMode('explain');
    setQuestion('');
    setAnswer(null);
    setError(null);
    void fetchStudyGuide('explain', '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, passage?.reference, passage?.versionCode]);

  if (!open || !passage) return null;

  const handleModeClick = (nextMode: CompanionMode) => {
    playTapSound();
    setMode(nextMode);
    setQuestion('');
    void fetchStudyGuide(nextMode, '');
  };

  const handleAskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || loading) return;
    playTapSound();
    void fetchStudyGuide(mode, question);
  };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-emerald-950/65 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ask-graphe-title"
      >
        <motion.div
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 18 }}
          transition={{ duration: 0.24 }}
          className="w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl bg-surface border-t-2 sm:border-2 border-border shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col"
        >
          {/* Header */}
          <div className="bg-emerald-900 px-5 sm:px-6 pt-3 pb-4 sm:py-5 text-ivory shrink-0">
            <div className="sm:hidden w-10 h-1.5 rounded-full bg-white/25 mx-auto mb-3" />
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-gold">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Ask GRAPHĒ · Bible Study Companion</span>
                </div>
                <h2 id="ask-graphe-title" className="font-display text-lg sm:text-2xl font-medium truncate">
                  {passage.reference} ({passage.versionCode})
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Ask GRAPHĒ"
                className="w-10 h-10 rounded-xl hover:bg-white/10 flex items-center justify-center text-ivory cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-6 pb-safe space-y-5 overflow-y-auto flex-1">
            {/* Anchor Scripture Quote */}
            <blockquote className="rounded-2xl bg-ivory border border-border px-4 py-3.5 font-display text-base sm:text-lg leading-relaxed text-foreground">
              “{passage.verseText}”
            </blockquote>

            {/* 4 Study Modes */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {MODES.map((m) => {
                const Icon = m.icon;
                const active = mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={loading}
                    onClick={() => handleModeClick(m.id)}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer space-y-1 ${
                      active
                        ? 'bg-emerald-800 border-emerald-800 text-ivory shadow-sm'
                        : 'bg-ivory border-border text-foreground hover:border-emerald-700/40'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${active ? 'text-gold' : 'text-emerald-700'}`} />
                    <div className="text-xs font-semibold leading-tight">{m.label}</div>
                    <div className={`text-[10px] leading-snug ${active ? 'text-white/75' : 'text-muted-foreground'}`}>
                      {m.shortDesc}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Companion Response Area */}
            <div className="rounded-3xl bg-muted/60 border border-border p-5 min-h-[160px] space-y-3">
              {loading ? (
                <div className="space-y-3 py-2" aria-live="polite">
                  <div className="flex items-center gap-2 text-xs font-medium text-emerald-800">
                    <Sparkles className="w-4 h-4 animate-pulse" />
                    <span>Studying {passage.reference} in context…</span>
                  </div>
                  <div className="h-4 w-3/4 rounded-full bg-muted animate-pulse" />
                  <div className="h-4 w-full rounded-full bg-muted animate-pulse" />
                  <div className="h-4 w-5/6 rounded-full bg-muted animate-pulse" />
                </div>
              ) : error ? (
                <div className="space-y-3">
                  <p className="text-sm font-medium text-red-800">{error}</p>
                  <div className="rounded-2xl bg-surface border border-border p-4 space-y-1.5 text-xs text-muted-foreground">
                    <p className="font-semibold text-foreground">Self-study prompts for {passage.reference}:</p>
                    <p>• Read 5 verses before and after to see who is speaking and why.</p>
                    <p>• Notice repeated words or contrasts in the verse itself.</p>
                    <p>• Ask: What does this show about God’s character, and how does it shape today?</p>
                  </div>
                </div>
              ) : answer ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="brand" size="sm" radius="pill">
                      {MODES.find((m) => m.id === mode)?.label}
                    </Badge>
                    <span className="text-[11px] text-muted-foreground">
                      Grounded in {passage.versionCode}
                    </span>
                  </div>
                  <div className="text-sm sm:text-[15px] leading-relaxed text-foreground whitespace-pre-wrap">
                    {answer}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Follow-up Question Input */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-1.5">
                {QUICK_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      playTapSound();
                      setQuestion(q);
                      void fetchStudyGuide(mode, q);
                    }}
                    className="px-3 py-1.5 rounded-full bg-ivory border border-border hover:border-emerald-700/40 text-[11px] font-medium text-foreground cursor-pointer transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>

              <form onSubmit={handleAskSubmit} className="flex gap-2">
                <input
                  type="text"
                  maxLength={300}
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder={`Ask a question about ${passage.reference}…`}
                  className="flex-1 min-h-[44px] rounded-full bg-ivory border border-border px-4 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-emerald-600"
                />
                <Button
                  type="submit"
                  disabled={!question.trim() || loading}
                  loading={loading}
                  leftIcon={<Send />}
                >
                  Ask
                </Button>
              </form>

              <p className="text-[11px] text-muted-foreground text-center">
                AI assists biblical study—always weigh explanations against Scripture itself.
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
