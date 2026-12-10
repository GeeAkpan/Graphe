export type Testament = 'OT' | 'NT';

export interface BibleBookInfo {
  index: number;
  id: string;
  name: string;
  shortName: string;
  webSlug: string;
  testament: Testament;
  category: string;
  chapters: number;
}

export const BIBLE_BOOKS: BibleBookInfo[] = [
  // Old Testament (39 books)
  { index: 0, id: 'gen', name: 'Genesis', shortName: 'Gen', webSlug: 'genesis', testament: 'OT', category: 'Law', chapters: 50 },
  { index: 1, id: 'exo', name: 'Exodus', shortName: 'Exod', webSlug: 'exodus', testament: 'OT', category: 'Law', chapters: 40 },
  { index: 2, id: 'lev', name: 'Leviticus', shortName: 'Lev', webSlug: 'leviticus', testament: 'OT', category: 'Law', chapters: 27 },
  { index: 3, id: 'num', name: 'Numbers', shortName: 'Num', webSlug: 'numbers', testament: 'OT', category: 'Law', chapters: 36 },
  { index: 4, id: 'deu', name: 'Deuteronomy', shortName: 'Deut', webSlug: 'deuteronomy', testament: 'OT', category: 'Law', chapters: 34 },

  { index: 5, id: 'jos', name: 'Joshua', shortName: 'Josh', webSlug: 'joshua', testament: 'OT', category: 'History', chapters: 24 },
  { index: 6, id: 'jdg', name: 'Judges', shortName: 'Judg', webSlug: 'judges', testament: 'OT', category: 'History', chapters: 21 },
  { index: 7, id: 'rut', name: 'Ruth', shortName: 'Ruth', webSlug: 'ruth', testament: 'OT', category: 'History', chapters: 4 },
  { index: 8, id: '1sa', name: '1 Samuel', shortName: '1 Sam', webSlug: '1samuel', testament: 'OT', category: 'History', chapters: 31 },
  { index: 9, id: '2sa', name: '2 Samuel', shortName: '2 Sam', webSlug: '2samuel', testament: 'OT', category: 'History', chapters: 24 },
  { index: 10, id: '1ki', name: '1 Kings', shortName: '1 Kgs', webSlug: '1kings', testament: 'OT', category: 'History', chapters: 22 },
  { index: 11, id: '2ki', name: '2 Kings', shortName: '2 Kgs', webSlug: '2kings', testament: 'OT', category: 'History', chapters: 25 },
  { index: 12, id: '1ch', name: '1 Chronicles', shortName: '1 Chr', webSlug: '1chronicles', testament: 'OT', category: 'History', chapters: 29 },
  { index: 13, id: '2ch', name: '2 Chronicles', shortName: '2 Chr', webSlug: '2chronicles', testament: 'OT', category: 'History', chapters: 36 },
  { index: 14, id: 'ezr', name: 'Ezra', shortName: 'Ezra', webSlug: 'ezra', testament: 'OT', category: 'History', chapters: 10 },
  { index: 15, id: 'neh', name: 'Nehemiah', shortName: 'Neh', webSlug: 'nehemiah', testament: 'OT', category: 'History', chapters: 13 },
  { index: 16, id: 'est', name: 'Esther', shortName: 'Esth', webSlug: 'esther', testament: 'OT', category: 'History', chapters: 10 },

  { index: 17, id: 'job', name: 'Job', shortName: 'Job', webSlug: 'job', testament: 'OT', category: 'Poetry & Wisdom', chapters: 42 },
  { index: 18, id: 'psa', name: 'Psalms', shortName: 'Ps', webSlug: 'psalms', testament: 'OT', category: 'Poetry & Wisdom', chapters: 150 },
  { index: 19, id: 'pro', name: 'Proverbs', shortName: 'Prov', webSlug: 'proverbs', testament: 'OT', category: 'Poetry & Wisdom', chapters: 31 },
  { index: 20, id: 'ecc', name: 'Ecclesiastes', shortName: 'Eccl', webSlug: 'ecclesiastes', testament: 'OT', category: 'Poetry & Wisdom', chapters: 12 },
  { index: 21, id: 'sng', name: 'Song of Solomon', shortName: 'Song', webSlug: 'songofsolomon', testament: 'OT', category: 'Poetry & Wisdom', chapters: 8 },

  { index: 22, id: 'isa', name: 'Isaiah', shortName: 'Isa', webSlug: 'isaiah', testament: 'OT', category: 'Major Prophets', chapters: 66 },
  { index: 23, id: 'jer', name: 'Jeremiah', shortName: 'Jer', webSlug: 'jeremiah', testament: 'OT', category: 'Major Prophets', chapters: 52 },
  { index: 24, id: 'lam', name: 'Lamentations', shortName: 'Lam', webSlug: 'lamentations', testament: 'OT', category: 'Major Prophets', chapters: 5 },
  { index: 25, id: 'ezk', name: 'Ezekiel', shortName: 'Ezek', webSlug: 'ezekiel', testament: 'OT', category: 'Major Prophets', chapters: 48 },
  { index: 26, id: 'dan', name: 'Daniel', shortName: 'Dan', webSlug: 'daniel', testament: 'OT', category: 'Major Prophets', chapters: 12 },

  { index: 27, id: 'hos', name: 'Hosea', shortName: 'Hos', webSlug: 'hosea', testament: 'OT', category: 'Minor Prophets', chapters: 14 },
  { index: 28, id: 'jol', name: 'Joel', shortName: 'Joel', webSlug: 'joel', testament: 'OT', category: 'Minor Prophets', chapters: 3 },
  { index: 29, id: 'amo', name: 'Amos', shortName: 'Amos', webSlug: 'amos', testament: 'OT', category: 'Minor Prophets', chapters: 9 },
  { index: 30, id: 'oba', name: 'Obadiah', shortName: 'Obad', webSlug: 'obadiah', testament: 'OT', category: 'Minor Prophets', chapters: 1 },
  { index: 31, id: 'jon', name: 'Jonah', shortName: 'Jonah', webSlug: 'jonah', testament: 'OT', category: 'Minor Prophets', chapters: 4 },
  { index: 32, id: 'mic', name: 'Micah', shortName: 'Mic', webSlug: 'micah', testament: 'OT', category: 'Minor Prophets', chapters: 7 },
  { index: 33, id: 'nam', name: 'Nahum', shortName: 'Nah', webSlug: 'nahum', testament: 'OT', category: 'Minor Prophets', chapters: 3 },
  { index: 34, id: 'hab', name: 'Habakkuk', shortName: 'Hab', webSlug: 'habakkuk', testament: 'OT', category: 'Minor Prophets', chapters: 3 },
  { index: 35, id: 'zep', name: 'Zephaniah', shortName: 'Zeph', webSlug: 'zephaniah', testament: 'OT', category: 'Minor Prophets', chapters: 3 },
  { index: 36, id: 'hag', name: 'Haggai', shortName: 'Hag', webSlug: 'haggai', testament: 'OT', category: 'Minor Prophets', chapters: 2 },
  { index: 37, id: 'zec', name: 'Zechariah', shortName: 'Zech', webSlug: 'zechariah', testament: 'OT', category: 'Minor Prophets', chapters: 14 },
  { index: 38, id: 'mal', name: 'Malachi', shortName: 'Mal', webSlug: 'malachi', testament: 'OT', category: 'Minor Prophets', chapters: 4 },

  // New Testament (27 books)
  { index: 39, id: 'mat', name: 'Matthew', shortName: 'Matt', webSlug: 'matthew', testament: 'NT', category: 'Gospels & Acts', chapters: 28 },
  { index: 40, id: 'mrk', name: 'Mark', shortName: 'Mark', webSlug: 'mark', testament: 'NT', category: 'Gospels & Acts', chapters: 16 },
  { index: 41, id: 'luk', name: 'Luke', shortName: 'Luke', webSlug: 'luke', testament: 'NT', category: 'Gospels & Acts', chapters: 24 },
  { index: 42, id: 'jhn', name: 'John', shortName: 'John', webSlug: 'john', testament: 'NT', category: 'Gospels & Acts', chapters: 21 },
  { index: 43, id: 'act', name: 'Acts', shortName: 'Acts', webSlug: 'acts', testament: 'NT', category: 'Gospels & Acts', chapters: 28 },

  { index: 44, id: 'rom', name: 'Romans', shortName: 'Rom', webSlug: 'romans', testament: 'NT', category: 'Pauline Epistles', chapters: 16 },
  { index: 45, id: '1co', name: '1 Corinthians', shortName: '1 Cor', webSlug: '1corinthians', testament: 'NT', category: 'Pauline Epistles', chapters: 16 },
  { index: 46, id: '2co', name: '2 Corinthians', shortName: '2 Cor', webSlug: '2corinthians', testament: 'NT', category: 'Pauline Epistles', chapters: 13 },
  { index: 47, id: 'gal', name: 'Galatians', shortName: 'Gal', webSlug: 'galatians', testament: 'NT', category: 'Pauline Epistles', chapters: 6 },
  { index: 48, id: 'eph', name: 'Ephesians', shortName: 'Eph', webSlug: 'ephesians', testament: 'NT', category: 'Pauline Epistles', chapters: 6 },
  { index: 49, id: 'php', name: 'Philippians', shortName: 'Phil', webSlug: 'philippians', testament: 'NT', category: 'Pauline Epistles', chapters: 4 },
  { index: 50, id: 'col', name: 'Colossians', shortName: 'Col', webSlug: 'colossians', testament: 'NT', category: 'Pauline Epistles', chapters: 4 },
  { index: 51, id: '1th', name: '1 Thessalonians', shortName: '1 Thess', webSlug: '1thessalonians', testament: 'NT', category: 'Pauline Epistles', chapters: 5 },
  { index: 52, id: '2th', name: '2 Thessalonians', shortName: '2 Thess', webSlug: '2thessalonians', testament: 'NT', category: 'Pauline Epistles', chapters: 3 },
  { index: 53, id: '1ti', name: '1 Timothy', shortName: '1 Tim', webSlug: '1timothy', testament: 'NT', category: 'Pauline Epistles', chapters: 6 },
  { index: 54, id: '2ti', name: '2 Timothy', shortName: '2 Tim', webSlug: '2timothy', testament: 'NT', category: 'Pauline Epistles', chapters: 4 },
  { index: 55, id: 'tit', name: 'Titus', shortName: 'Titus', webSlug: 'titus', testament: 'NT', category: 'Pauline Epistles', chapters: 3 },
  { index: 56, id: 'phm', name: 'Philemon', shortName: 'Phlm', webSlug: 'philemon', testament: 'NT', category: 'Pauline Epistles', chapters: 1 },

  { index: 57, id: 'heb', name: 'Hebrews', shortName: 'Heb', webSlug: 'hebrews', testament: 'NT', category: 'General Epistles & Prophecy', chapters: 13 },
  { index: 58, id: 'jas', name: 'James', shortName: 'Jas', webSlug: 'james', testament: 'NT', category: 'General Epistles & Prophecy', chapters: 5 },
  { index: 59, id: '1pe', name: '1 Peter', shortName: '1 Pet', webSlug: '1peter', testament: 'NT', category: 'General Epistles & Prophecy', chapters: 5 },
  { index: 60, id: '2pe', name: '2 Peter', shortName: '2 Pet', webSlug: '2peter', testament: 'NT', category: 'General Epistles & Prophecy', chapters: 3 },
  { index: 61, id: '1jn', name: '1 John', shortName: '1 John', webSlug: '1john', testament: 'NT', category: 'General Epistles & Prophecy', chapters: 5 },
  { index: 62, id: '2jn', name: '2 John', shortName: '2 John', webSlug: '2john', testament: 'NT', category: 'General Epistles & Prophecy', chapters: 1 },
  { index: 63, id: '3jn', name: '3 John', shortName: '3 John', webSlug: '3john', testament: 'NT', category: 'General Epistles & Prophecy', chapters: 1 },
  { index: 64, id: 'jud', name: 'Jude', shortName: 'Jude', webSlug: 'jude', testament: 'NT', category: 'General Epistles & Prophecy', chapters: 1 },
  { index: 65, id: 'rev', name: 'Revelation', shortName: 'Rev', webSlug: 'revelation', testament: 'NT', category: 'General Epistles & Prophecy', chapters: 22 },
];

export const TOTAL_CANONICAL_CHAPTERS = BIBLE_BOOKS.reduce((sum, b) => sum + b.chapters, 0);

export function getBibleBookById(bookId: string): BibleBookInfo | undefined {
  const lower = bookId.trim().toLowerCase();
  return BIBLE_BOOKS.find((b) => b.id === lower);
}

export function getAdjacentChapter(
  bookId: string,
  chapter: number,
  direction: -1 | 1,
): { bookId: string; chapter: number } | null {
  const book = getBibleBookById(bookId);
  if (!book) return null;

  if (direction === 1) {
    if (chapter < book.chapters) {
      return { bookId: book.id, chapter: chapter + 1 };
    }
    const nextBook = BIBLE_BOOKS[book.index + 1];
    return nextBook ? { bookId: nextBook.id, chapter: 1 } : null;
  }

  if (chapter > 1) {
    return { bookId: book.id, chapter: chapter - 1 };
  }
  const prevBook = BIBLE_BOOKS[book.index - 1];
  return prevBook ? { bookId: prevBook.id, chapter: prevBook.chapters } : null;
}

export function parseScriptureReference(
  input: string,
): { bookId: string; chapter: number; verse?: number } | null {
  const cleaned = input.trim().replace(/\s+/g, ' ');
  if (!cleaned) return null;

  const match = cleaned.match(/^(.+?)(?:\s+(\d+)(?::(\d+))?)?$/);
  if (!match) return null;

  const rawBook = match[1].trim().toLowerCase();
  const parsedChapter = match[2] ? Number.parseInt(match[2], 10) : 1;
  const parsedVerse = match[3] ? Number.parseInt(match[3], 10) : undefined;

  const normalized = rawBook.replace(/\./g, '').replace(/^psalm$/, 'psalms').replace(/^songs?$/, 'song of solomon');
  const book =
    BIBLE_BOOKS.find(
      (b) =>
        b.name.toLowerCase() === normalized ||
        b.shortName.toLowerCase() === normalized ||
        b.id === normalized ||
        b.webSlug === normalized.replace(/\s+/g, ''),
    ) ??
    BIBLE_BOOKS.find(
      (b) =>
        b.name.toLowerCase().startsWith(normalized) ||
        b.shortName.toLowerCase().startsWith(normalized),
    );

  if (!book) return null;
  const chapter = Math.min(book.chapters, Math.max(1, Number.isFinite(parsedChapter) ? parsedChapter : 1));
  return {
    bookId: book.id,
    chapter,
    verse: parsedVerse && parsedVerse > 0 ? parsedVerse : undefined,
  };
}
