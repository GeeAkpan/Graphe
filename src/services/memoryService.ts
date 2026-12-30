import { getLocalDateKey } from './progressService';

export interface MemoryCard {
  id: string;
  reference: string;
  text: string;
  versionCode: string;
  bookId?: string;
  chapter?: number;
  verse?: number;
  /** Interval index into SRS_INTERVAL_DAYS: 0=1d, 1=2d, 2=4d, 3=7d, 4=14d, 5=30d */
  stage: number;
  nextReviewDate: string; // YYYY-MM-DD
  lastReviewedDate?: string;
  reviewCount: number;
  lapses: number;
  createdAtMs: number;
}

export const SRS_INTERVAL_DAYS = [1, 2, 4, 7, 14, 30] as const;

export const STAGE_LABELS = [
  'Learn',
  'Fill Blanks',
  'Key Words',
  'First-Letter Recall',
  'Full Recall',
  'Mastered',
] as const;

const MEMORY_STORAGE_KEY = 'graphe_memory_cards_v1';

const STARTER_VERSES: Omit<MemoryCard, 'stage' | 'nextReviewDate' | 'reviewCount' | 'lapses' | 'createdAtMs'>[] = [
  {
    id: 'mem_psa_119_105',
    reference: 'Psalm 119:105',
    text: 'Your word is a lamp to my feet and a light to my path.',
    versionCode: 'WEB',
    bookId: 'psa',
    chapter: 119,
    verse: 105,
  },
  {
    id: 'mem_rom_8_1',
    reference: 'Romans 8:1',
    text: 'There is therefore now no condemnation for those who are in Christ Jesus.',
    versionCode: 'WEB',
    bookId: 'rom',
    chapter: 8,
    verse: 1,
  },
  {
    id: 'mem_pro_3_5',
    reference: 'Proverbs 3:5–6',
    text: 'Trust in the Lord with all your heart, and do not lean on your own understanding. In all your ways acknowledge him, and he will make straight your paths.',
    versionCode: 'WEB',
    bookId: 'pro',
    chapter: 3,
    verse: 5,
  },
  {
    id: 'mem_mic_6_8',
    reference: 'Micah 6:8',
    text: 'He has told you, O man, what is good; and what does the Lord require of you but to do justice, and to love kindness, and to walk humbly with your God?',
    versionCode: 'WEB',
    bookId: 'mic',
    chapter: 6,
    verse: 8,
  },
];

export function addDaysToDateKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return getLocalDateKey(dt);
}

export function loadMemoryCards(): MemoryCard[] {
  const today = getLocalDateKey();
  const buildStarter = (): MemoryCard[] =>
    STARTER_VERSES.map((v, idx) => ({
      ...v,
      stage: 0,
      nextReviewDate: idx < 2 ? today : addDaysToDateKey(today, idx - 1),
      reviewCount: 0,
      lapses: 0,
      createdAtMs: Date.now() - (STARTER_VERSES.length - idx) * 1000,
    }));

  if (typeof window === 'undefined') return buildStarter();

  try {
    const raw = window.localStorage.getItem(MEMORY_STORAGE_KEY);
    if (!raw) {
      const seeded = buildStarter();
      saveMemoryCards(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      const seeded = buildStarter();
      saveMemoryCards(seeded);
      return seeded;
    }
    return parsed
      .filter(
        (c): c is MemoryCard =>
          Boolean(c) &&
          typeof c.id === 'string' &&
          typeof c.reference === 'string' &&
          typeof c.text === 'string',
      )
      .slice(0, 200);
  } catch {
    return buildStarter();
  }
}

export function saveMemoryCards(cards: MemoryCard[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(cards.slice(0, 200)));
  } catch {
    // ignore storage errors
  }
}

export function getDueMemoryCards(cards: MemoryCard[], todayKey = getLocalDateKey()): MemoryCard[] {
  return cards
    .filter((c) => c.nextReviewDate <= todayKey)
    .sort((a, b) => a.stage - b.stage || a.nextReviewDate.localeCompare(b.nextReviewDate));
}

export function upsertMemoryCard(
  currentCards: MemoryCard[],
  input: {
    reference: string;
    text: string;
    versionCode?: string;
    bookId?: string;
    chapter?: number;
    verse?: number;
  },
): { cards: MemoryCard[]; added: boolean; card: MemoryCard } {
  const cleanRef = input.reference.trim().slice(0, 80);
  const cleanText = input.text.trim().replace(/\s+/g, ' ').slice(0, 600);
  const existing = currentCards.find(
    (c) => c.reference.toLowerCase() === cleanRef.toLowerCase(),
  );

  if (existing) {
    return { cards: currentCards, added: false, card: existing };
  }

  const today = getLocalDateKey();
  const safeId = `mem_${cleanRef.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 48)}_${Date.now().toString(36)}`;
  const card: MemoryCard = {
    id: safeId,
    reference: cleanRef,
    text: cleanText,
    versionCode: (input.versionCode || 'WEB').toUpperCase().slice(0, 12),
    ...(input.bookId ? { bookId: input.bookId } : {}),
    ...(input.chapter ? { chapter: input.chapter } : {}),
    ...(input.verse ? { verse: input.verse } : {}),
    stage: 0,
    nextReviewDate: today,
    reviewCount: 0,
    lapses: 0,
    createdAtMs: Date.now(),
  };

  const nextCards = [card, ...currentCards].slice(0, 200);
  saveMemoryCards(nextCards);
  return { cards: nextCards, added: true, card };
}

export function gradeMemoryCard(
  currentCards: MemoryCard[],
  cardId: string,
  recalled: boolean,
  todayKey = getLocalDateKey(),
): MemoryCard[] {
  const nextCards = currentCards.map((card) => {
    if (card.id !== cardId) return card;

    const nextStage = recalled
      ? Math.min(SRS_INTERVAL_DAYS.length - 1, card.stage + 1)
      : Math.max(0, card.stage - 1);
    const intervalDays = recalled ? SRS_INTERVAL_DAYS[nextStage] : 1;

    return {
      ...card,
      stage: nextStage,
      nextReviewDate: addDaysToDateKey(todayKey, intervalDays),
      lastReviewedDate: todayKey,
      reviewCount: card.reviewCount + 1,
      lapses: recalled ? card.lapses : card.lapses + 1,
    };
  });

  saveMemoryCards(nextCards);
  return nextCards;
}

export function removeMemoryCard(currentCards: MemoryCard[], cardId: string): MemoryCard[] {
  const nextCards = currentCards.filter((c) => c.id !== cardId);
  saveMemoryCards(nextCards);
  return nextCards;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'you', 'your', 'are', 'from', 'his', 'him', 'her',
  'all', 'not', 'but', 'who', 'will', 'has', 'have', 'they', 'their', 'this', 'those',
  'into', 'unto', 'shall', 'upon', 'there', 'now', 'our', 'own', 'what', 'when', 'where',
]);

const DISTRACTOR_POOL = [
  'grace', 'mercy', 'truth', 'peace', 'light', 'wisdom', 'strength', 'heart', 'spirit',
  'path', 'faith', 'hope', 'love', 'justice', 'kindness', 'shield', 'rock', 'river',
  'covenant', 'promise', 'kingdom', 'glory', 'joy', 'endurance', 'shepherd', 'rest',
];

export interface BlankExercise {
  tokens: { text: string; isBlank: boolean; blankIndex?: number; cleanWord?: string }[];
  correctWords: string[];
  wordBank: string[];
}

export function buildBlankExercise(verseText: string, blankCount: number): BlankExercise {
  const rawTokens = verseText.split(/(\s+)/);
  const candidateIndices: number[] = [];

  rawTokens.forEach((tok, idx) => {
    const clean = tok.replace(/^[^a-zA-Z]+|[^a-zA-Z]+$/g, '');
    if (clean.length >= 4 && !STOP_WORDS.has(clean.toLowerCase())) {
      candidateIndices.push(idx);
    }
  });

  const chosen = new Set<number>();
  const target = Math.min(blankCount, Math.max(1, candidateIndices.length));
  const step = Math.max(1, Math.floor(candidateIndices.length / target));
  for (let i = 0; i < candidateIndices.length && chosen.size < target; i += step) {
    chosen.add(candidateIndices[i]);
  }
  for (const idx of candidateIndices) {
    if (chosen.size >= target) break;
    chosen.add(idx);
  }

  const correctWords: string[] = [];
  let blankCursor = 0;

  const tokens = rawTokens.map((tok, idx) => {
    if (!chosen.has(idx)) {
      return { text: tok, isBlank: false };
    }
    const clean = tok.replace(/^[^a-zA-Z]+|[^a-zA-Z]+$/g, '');
    const prefix = tok.slice(0, tok.indexOf(clean));
    const suffix = tok.slice(tok.indexOf(clean) + clean.length);
    const currentBlank = blankCursor++;
    correctWords.push(clean);
    return {
      text: `${prefix}___${suffix}`,
      isBlank: true,
      blankIndex: currentBlank,
      cleanWord: clean,
    };
  });

  const correctLower = new Set(correctWords.map((w) => w.toLowerCase()));
  const distractors = DISTRACTOR_POOL.filter((w) => !correctLower.has(w)).slice(0, 3);
  const bank = [...correctWords, ...distractors];

  // Deterministic shuffle based on verse length
  let seed = verseText.length * 131 + blankCount * 17;
  for (let i = bank.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [bank[i], bank[j]] = [bank[j], bank[i]];
  }

  return { tokens, correctWords, wordBank: bank };
}

export function buildFirstLetterHint(verseText: string): string {
  return verseText
    .split(/(\s+)/)
    .map((tok) => {
      if (/^\s+$/.test(tok)) return tok;
      return tok.replace(/([a-zA-Z])([a-zA-Z]*)/g, (_m, first: string, rest: string) => {
        if (!rest) return first;
        return `${first}${'_'.repeat(Math.min(4, rest.length))}`;
      });
    })
    .join('');
}
