import { BIBLE_BOOKS, getBibleBookById, type BibleBookInfo } from '../src/shared/bibleCanon.ts';
import {
  BIBLE_VERSIONS,
  getBibleBundleForVersion,
  type BibleChapterBundle,
  type BibleVerse,
  type BibleVersionBundle,
  type BibleVersionId,
} from '../src/shared/bibleVersions.ts';

interface ScrollmapperVerse {
  verse: number;
  text: string;
}

interface ScrollmapperChapter {
  chapter: number;
  verses: ScrollmapperVerse[];
}

interface ScrollmapperBook {
  name: string;
  chapters: ScrollmapperChapter[];
}

interface ScrollmapperBible {
  translation?: string;
  books: ScrollmapperBook[];
}

interface TehShrikeNode {
  type?: string;
  chapterNumber?: number;
  verseNumber?: number;
  value?: string;
}

interface HelloAoVerseItem {
  type?: string;
  number?: number;
  content?: Array<
    | string
    | {
        text?: string;
        poem?: number;
        lineBreak?: boolean;
        noteId?: number;
      }
  >;
}

interface HelloAoChapterResponse {
  chapter?: {
    number?: number;
    content?: HelloAoVerseItem[];
  };
}

const SCROLLMAPPER_URLS: Partial<Record<BibleVersionId, string>> = {
  kjv: 'https://cdn.jsdelivr.net/gh/scrollmapper/bible_databases@master/formats/json/KJV.json',
  asv: 'https://cdn.jsdelivr.net/gh/scrollmapper/bible_databases@master/formats/json/ASV.json',
  bbe: 'https://cdn.jsdelivr.net/gh/scrollmapper/bible_databases@master/formats/json/BBE.json',
};

// Open / Public-Domain translations hosted via Free Use Bible API (bible.helloao.org)
const HELLOAO_TRANSLATION_IDS: Record<BibleVersionId, string> = {
  bsb: 'BSB',
  web: 'ENGWEBP',
  net: 'eng_net',
  leb: 'eng_leb',
  fbv: 'eng_fbv',
  kjv: 'eng_kjv',
  asv: 'eng_asv',
  bbe: 'eng_bbe',
};

const HELLOAO_PRIMARY_VERSIONS = new Set<BibleVersionId>(['bsb', 'net', 'leb', 'fbv']);

// Cached parsed whole-Bible structures keyed by versionId -> bookId -> chapterNum -> BibleVerse[]
const fullBibleCache = new Map<BibleVersionId, Map<string, Map<number, BibleVerse[]>>>();
const webBookCache = new Map<string, Map<number, BibleVerse[]>>();
const helloAoChapterCache = new Map<string, BibleVerse[]>();
const inflightFullPromises = new Map<BibleVersionId, Promise<Map<string, Map<number, BibleVerse[]>>>>();
const inflightWebBookPromises = new Map<string, Promise<Map<number, BibleVerse[]>>>();
const inflightHelloAoChapterPromises = new Map<string, Promise<BibleVerse[]>>();

function cleanVerseText(raw: string): string {
  return raw
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();
}

function extractHelloAoVerses(payload: HelloAoChapterResponse): BibleVerse[] {
  const items = payload.chapter?.content;
  if (!Array.isArray(items)) return [];

  const verses: BibleVerse[] = [];
  for (const item of items) {
    if (item.type !== 'verse' || typeof item.number !== 'number' || !Array.isArray(item.content)) {
      continue;
    }
    const parts: string[] = [];
    for (const part of item.content) {
      if (typeof part === 'string') {
        parts.push(part);
      } else if (part && typeof part === 'object') {
        if (typeof part.text === 'string') {
          parts.push(part.text);
        } else if (part.lineBreak) {
          parts.push(' ');
        }
      }
    }
    const text = cleanVerseText(parts.join(' '));
    if (text) {
      verses.push({ verse: item.number, text });
    }
  }
  verses.sort((a, b) => a.verse - b.verse);
  return verses;
}

async function fetchHelloAoChapter(
  versionId: BibleVersionId,
  book: BibleBookInfo,
  chapterNum: number,
): Promise<BibleVerse[]> {
  const cacheKey = `${versionId}:${book.id}:${chapterNum}`;
  const cached = helloAoChapterCache.get(cacheKey);
  if (cached) return cached;

  const inflight = inflightHelloAoChapterPromises.get(cacheKey);
  if (inflight) return inflight;

  const translationId = HELLOAO_TRANSLATION_IDS[versionId];
  const url = `https://bible.helloao.org/api/${translationId}/${book.id.toUpperCase()}/${chapterNum}.json`;

  const promise = (async () => {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Failed loading ${versionId.toUpperCase()} ${book.name} ${chapterNum} (${res.status})`);
    }
    const payload = (await res.json()) as HelloAoChapterResponse;
    const verses = extractHelloAoVerses(payload);
    if (verses.length === 0) {
      throw new Error(`No verses found for ${versionId.toUpperCase()} ${book.name} ${chapterNum}`);
    }
    if (helloAoChapterCache.size > 400) {
      const firstKey = helloAoChapterCache.keys().next().value;
      if (firstKey) helloAoChapterCache.delete(firstKey);
    }
    helloAoChapterCache.set(cacheKey, verses);
    return verses;
  })();

  inflightHelloAoChapterPromises.set(cacheKey, promise);
  try {
    return await promise;
  } finally {
    inflightHelloAoChapterPromises.delete(cacheKey);
  }
}

async function fetchFullHelloAoBible(
  versionId: BibleVersionId,
): Promise<Map<string, Map<number, BibleVerse[]>>> {
  const cached = fullBibleCache.get(versionId);
  if (cached) return cached;

  const inflight = inflightFullPromises.get(versionId);
  if (inflight) return inflight;

  const promise = (async () => {
    const bookMap = new Map<string, Map<number, BibleVerse[]>>();
    const allTasks: { book: BibleBookInfo; chapter: number }[] = [];
    for (const book of BIBLE_BOOKS) {
      bookMap.set(book.id, new Map<number, BibleVerse[]>());
      for (let ch = 1; ch <= book.chapters; ch++) {
        allTasks.push({ book, chapter: ch });
      }
    }

    const batchSize = 36;
    for (let i = 0; i < allTasks.length; i += batchSize) {
      const batch = allTasks.slice(i, i + batchSize);
      const results = await Promise.all(
        batch.map(async (item) => {
          try {
            const verses = await fetchHelloAoChapter(versionId, item.book, item.chapter);
            return { bookId: item.book.id, chapter: item.chapter, verses };
          } catch {
            return null;
          }
        }),
      );
      for (const res of results) {
        if (res && res.verses.length > 0) {
          bookMap.get(res.bookId)?.set(res.chapter, res.verses);
        }
      }
    }

    fullBibleCache.set(versionId, bookMap);
    return bookMap;
  })();

  inflightFullPromises.set(versionId, promise);
  try {
    return await promise;
  } finally {
    inflightFullPromises.delete(versionId);
  }
}

async function fetchScrollmapperBible(
  versionId: 'kjv' | 'asv' | 'bbe',
): Promise<Map<string, Map<number, BibleVerse[]>>> {
  const cached = fullBibleCache.get(versionId);
  if (cached) return cached;

  const inflight = inflightFullPromises.get(versionId);
  if (inflight) return inflight;

  const promise = (async () => {
    const url = SCROLLMAPPER_URLS[versionId];
    if (!url) throw new Error(`Unsupported version: ${versionId}`);
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Failed loading ${versionId.toUpperCase()} Bible (${res.status})`);
    }
    const payload = (await res.json()) as ScrollmapperBible;
    const bookMap = new Map<string, Map<number, BibleVerse[]>>();

    for (let i = 0; i < BIBLE_BOOKS.length; i++) {
      const canonical = BIBLE_BOOKS[i];
      const sourceBook = payload.books?.[i];
      const chaptersMap = new Map<number, BibleVerse[]>();
      if (sourceBook?.chapters) {
        for (const ch of sourceBook.chapters) {
          const verses: BibleVerse[] = (ch.verses || [])
            .map((v) => ({
              verse: Number(v.verse),
              text: cleanVerseText(String(v.text || '')),
            }))
            .filter((v) => v.verse > 0 && v.text.length > 0);
          chaptersMap.set(Number(ch.chapter), verses);
        }
      }
      bookMap.set(canonical.id, chaptersMap);
    }

    fullBibleCache.set(versionId, bookMap);
    return bookMap;
  })();

  inflightFullPromises.set(versionId, promise);
  try {
    return await promise;
  } finally {
    inflightFullPromises.delete(versionId);
  }
}

async function fetchWebBook(book: BibleBookInfo): Promise<Map<number, BibleVerse[]>> {
  const cached = webBookCache.get(book.id);
  if (cached) return cached;

  const inflight = inflightWebBookPromises.get(book.id);
  if (inflight) return inflight;

  const promise = (async () => {
    const url = `https://cdn.jsdelivr.net/gh/TehShrike/world-english-bible@master/json/${book.webSlug}.json`;
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Failed loading WEB ${book.name} (${res.status})`);
    }
    const nodes = (await res.json()) as TehShrikeNode[];
    const chaptersMap = new Map<number, Map<number, string[]>>();

    for (const node of nodes) {
      if (
        (node.type === 'paragraph text' || node.type === 'line text') &&
        typeof node.chapterNumber === 'number' &&
        typeof node.verseNumber === 'number' &&
        typeof node.value === 'string'
      ) {
        let verseMap = chaptersMap.get(node.chapterNumber);
        if (!verseMap) {
          verseMap = new Map<number, string[]>();
          chaptersMap.set(node.chapterNumber, verseMap);
        }
        const chunks = verseMap.get(node.verseNumber) ?? [];
        chunks.push(node.value);
        verseMap.set(node.verseNumber, chunks);
      }
    }

    const finalChapters = new Map<number, BibleVerse[]>();
    for (const [chNum, vMap] of chaptersMap.entries()) {
      const verses: BibleVerse[] = [];
      for (const [vNum, chunks] of vMap.entries()) {
        const text = cleanVerseText(chunks.join(' '));
        if (text) {
          verses.push({ verse: vNum, text });
        }
      }
      verses.sort((a, b) => a.verse - b.verse);
      finalChapters.set(chNum, verses);
    }

    webBookCache.set(book.id, finalChapters);
    return finalChapters;
  })();

  inflightWebBookPromises.set(book.id, promise);
  try {
    return await promise;
  } finally {
    inflightWebBookPromises.delete(book.id);
  }
}

async function fetchFullWebBible(): Promise<Map<string, Map<number, BibleVerse[]>>> {
  const cached = fullBibleCache.get('web');
  if (cached) return cached;

  const inflight = inflightFullPromises.get('web');
  if (inflight) return inflight;

  const promise = (async () => {
    const bookMap = new Map<string, Map<number, BibleVerse[]>>();
    const batchSize = 11;
    for (let i = 0; i < BIBLE_BOOKS.length; i += batchSize) {
      const batch = BIBLE_BOOKS.slice(i, i + batchSize);
      const results = await Promise.all(
        batch.map(async (b) => ({ id: b.id, chapters: await fetchWebBook(b) })),
      );
      for (const item of results) {
        bookMap.set(item.id, item.chapters);
      }
    }
    fullBibleCache.set('web', bookMap);
    return bookMap;
  })();

  inflightFullPromises.set('web', promise);
  try {
    return await promise;
  } finally {
    inflightFullPromises.delete(versionIdOrWeb());
  }
}

function versionIdOrWeb(): BibleVersionId {
  return 'web';
}

function getBundledFallbackChapter(
  versionId: BibleVersionId,
  bookId: string,
  chapterNum: number,
): BibleChapterBundle | null {
  const bundle = getBibleBundleForVersion(versionId);
  const id = `${bookId}-${chapterNum}`;
  return bundle.chapters.find((c) => c.id === id) ?? null;
}

export async function getBibleChapterPayload(
  versionId: BibleVersionId,
  bookId: string,
  chapterNum: number,
): Promise<{
  id: string;
  bookId: string;
  book: string;
  chapter: number;
  totalChapters: number;
  versionId: BibleVersionId;
  title: string;
  verses: BibleVerse[];
}> {
  const book = getBibleBookById(bookId);
  if (!book) {
    throw new Error('Bible book not found.');
  }
  if (!Number.isInteger(chapterNum) || chapterNum < 1 || chapterNum > book.chapters) {
    throw new Error(`Chapter must be between 1 and ${book.chapters} for ${book.name}.`);
  }

  let verses: BibleVerse[] | undefined;

  try {
    if (HELLOAO_PRIMARY_VERSIONS.has(versionId)) {
      verses =
        fullBibleCache.get(versionId)?.get(book.id)?.get(chapterNum) ??
        (await fetchHelloAoChapter(versionId, book, chapterNum));
    } else if (versionId === 'web') {
      const chaptersMap = fullBibleCache.get('web')?.get(book.id) ?? (await fetchWebBook(book));
      verses = chaptersMap.get(chapterNum);
    } else {
      const bookMap = await fetchScrollmapperBible(versionId as 'kjv' | 'asv' | 'bbe');
      verses = bookMap.get(book.id)?.get(chapterNum);
    }
  } catch {
    // Fallback to HelloAO Free Use Bible API for any version if primary CDN fails
    try {
      verses = await fetchHelloAoChapter(versionId, book, chapterNum);
    } catch {
      verses = undefined;
    }
  }

  if (verses && verses.length > 0) {
    const bundled = getBundledFallbackChapter(versionId, book.id, chapterNum);
    return {
      id: `${book.id}-${chapterNum}`,
      bookId: book.id,
      book: book.name,
      chapter: chapterNum,
      totalChapters: book.chapters,
      versionId,
      title: bundled?.title ?? `${book.name} Chapter ${chapterNum}`,
      verses,
    };
  }

  const fallback = getBundledFallbackChapter(versionId, book.id, chapterNum);
  if (fallback) {
    return {
      ...fallback,
      bookId: book.id,
      totalChapters: book.chapters,
      versionId,
    };
  }

  throw new Error(`Chapter ${book.name} ${chapterNum} is currently unavailable.`);
}

export async function getFullBibleBundlePayload(
  versionId: BibleVersionId,
): Promise<BibleVersionBundle> {
  const metadata = BIBLE_VERSIONS.find((v) => v.id === versionId) ?? BIBLE_VERSIONS[0];
  try {
    const bookMap = HELLOAO_PRIMARY_VERSIONS.has(versionId)
      ? await fetchFullHelloAoBible(versionId)
      : versionId === 'web'
        ? await fetchFullWebBible()
        : await fetchScrollmapperBible(versionId as 'kjv' | 'asv' | 'bbe');

    const chapters: BibleChapterBundle[] = [];
    for (const book of BIBLE_BOOKS) {
      const chaptersMap = bookMap.get(book.id);
      if (!chaptersMap) continue;
      for (let ch = 1; ch <= book.chapters; ch++) {
        const verses = chaptersMap.get(ch);
        if (!verses || verses.length === 0) continue;
        const bundled = getBundledFallbackChapter(versionId, book.id, ch);
        chapters.push({
          id: `${book.id}-${ch}`,
          book: book.name,
          chapter: ch,
          title: bundled?.title ?? `${book.name} ${ch}`,
          verses,
        });
      }
    }

    if (chapters.length > 0) {
      return { metadata, chapters };
    }
  } catch (err) {
    console.warn(`Falling back to bundled ${versionId} chapters:`, err);
  }

  return getBibleBundleForVersion(versionId);
}
