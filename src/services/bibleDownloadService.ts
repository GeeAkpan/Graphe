import { getBibleBookById } from '../shared/bibleCanon';
import {
  BIBLE_VERSIONS,
  getBibleBundleForVersion,
  type BibleChapterBundle,
  type BibleVersionBundle,
  type BibleVersionId,
} from '../shared/bibleVersions';

const DB_NAME = 'graphe_offline_bibles';
const DB_VERSION = 1;
const STORE_NAME = 'versions';
const PREFERRED_VERSION_KEY = 'graphe_preferred_bible_version';

const chapterMemoryCache = new Map<string, BibleChapterBundle>();

function openBibleDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open offline Bible store.'));
  });
}

export interface StoredBibleRecord {
  id: BibleVersionId;
  bundle: BibleVersionBundle;
  downloadedAt: string;
  byteSize: number;
}

export async function listOfflineBibleVersions(): Promise<Record<BibleVersionId, StoredBibleRecord | null>> {
  const result: Record<BibleVersionId, StoredBibleRecord | null> = {
    bsb: null,
    web: null,
    net: null,
    leb: null,
    fbv: null,
    kjv: null,
    asv: null,
    bbe: null,
  };

  try {
    const db = await openBibleDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = req.result as StoredBibleRecord[];
        for (const row of rows) {
          if (row && row.id in result) {
            result[row.id] = row;
          }
        }
        resolve();
      };
      req.onerror = () => reject(req.error);
    });
    db.close();
  } catch {
    // Return empty map if IndexedDB unavailable
  }
  return result;
}

export async function downloadBibleVersionOffline(
  versionId: BibleVersionId,
): Promise<StoredBibleRecord> {
  const res = await fetch(`/api/bibles/${versionId}/full`);
  if (!res.ok) {
    throw new Error(`Could not download complete ${versionId.toUpperCase()} Bible.`);
  }
  const bundle = (await res.json()) as BibleVersionBundle;
  const serialized = JSON.stringify(bundle);
  const byteSize = new Blob([serialized]).size;
  const downloadedAt = new Date().toISOString();

  const record: StoredBibleRecord = {
    id: versionId,
    bundle: {
      ...bundle,
      downloadedAt,
      byteSize,
    },
    downloadedAt,
    byteSize,
  };

  const db = await openBibleDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save offline Bible.'));
  });
  db.close();

  return record;
}

export async function removeOfflineBibleVersion(versionId: BibleVersionId): Promise<void> {
  const db = await openBibleDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(versionId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to delete offline Bible.'));
  });
  db.close();
}

export async function fetchBibleChapter(
  versionId: BibleVersionId,
  bookId: string,
  chapterNum: number,
  offlineRecord?: StoredBibleRecord | null,
): Promise<BibleChapterBundle> {
  const chapterId = `${bookId}-${chapterNum}`;
  const cacheKey = `${versionId}:${chapterId}`;

  // 1. Check complete offline downloaded Bible first (instant, zero network)
  const offlineChapter = offlineRecord?.bundle.chapters.find((c) => c.id === chapterId);
  if (offlineChapter && offlineChapter.verses.length > 0) {
    return offlineChapter;
  }

  // 2. Check session memory cache
  const memCached = chapterMemoryCache.get(cacheKey);
  if (memCached) {
    return memCached;
  }

  // 3. Fetch complete chapter from GRAPHĒ backend
  try {
    const res = await fetch(`/api/bibles/${versionId}/chapter/${bookId}/${chapterNum}`);
    if (res.ok) {
      const data = (await res.json()) as BibleChapterBundle;
      chapterMemoryCache.set(cacheKey, data);
      return data;
    }
  } catch {
    // Fall back to bundled chapters when offline
  }

  // 4. Fallback to bundled sample chapters if available offline
  const bundled = getBibleBundleForVersion(versionId).chapters.find((c) => c.id === chapterId);
  if (bundled) {
    return bundled;
  }

  const book = getBibleBookById(bookId);
  throw new Error(
    `Could not load ${book?.name ?? bookId} ${chapterNum}. Download ${versionId.toUpperCase()} offline or reconnect to read any of all 66 books.`,
  );
}

export function exportBibleBundleToTxt(bundle: BibleVersionBundle): void {
  const lines: string[] = [
    `GRAPHĒ · ${bundle.metadata.name} (${bundle.metadata.code})`,
    `${bundle.metadata.style} · ${bundle.metadata.license}`,
    `Chapters included: ${bundle.chapters.length}`,
    '====================================================',
    '',
  ];

  for (const ch of bundle.chapters) {
    lines.push(`${ch.book} ${ch.chapter} — ${ch.title}`);
    lines.push('----------------------------------------------------');
    for (const v of ch.verses) {
      lines.push(`${v.verse}. ${v.text}`);
    }
    lines.push('');
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `graphe-bible-${bundle.metadata.id}.txt`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function getPreferredBibleVersion(): BibleVersionId {
  if (typeof window === 'undefined') return 'bsb';
  const stored = window.localStorage.getItem(PREFERRED_VERSION_KEY);
  if (stored && BIBLE_VERSIONS.some((v) => v.id === stored)) {
    return stored as BibleVersionId;
  }
  return 'bsb';
}

export function setPreferredBibleVersion(versionId: BibleVersionId): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(PREFERRED_VERSION_KEY, versionId);
}
