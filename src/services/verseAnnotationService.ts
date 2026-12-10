import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { OperationType, auth, db, handleFirestoreError } from '../lib/firebase';
import type { BibleVersionId } from '../shared/bibleVersions';
import {
  VALID_HIGHLIGHT_COLORS,
  buildVerseAnnotationId,
  type HighlightColor,
  type VerseAnnotation,
} from '../shared/verseAnnotations';

const GUEST_ANNOTATIONS_KEY = 'graphe_verse_annotations';

function sanitizeAnnotation(raw: Partial<VerseAnnotation>): VerseAnnotation | null {
  if (
    typeof raw.id !== 'string' ||
    typeof raw.versionId !== 'string' ||
    typeof raw.bookId !== 'string' ||
    typeof raw.bookName !== 'string' ||
    typeof raw.chapter !== 'number' ||
    typeof raw.verse !== 'number' ||
    typeof raw.reference !== 'string'
  ) {
    return null;
  }

  const color = VALID_HIGHLIGHT_COLORS.includes(raw.highlightColor as HighlightColor)
    ? (raw.highlightColor as HighlightColor)
    : 'none';
  const bookmarked = Boolean(raw.bookmarked);
  if (color === 'none' && !bookmarked) {
    return null;
  }

  return {
    id: raw.id,
    uid: typeof raw.uid === 'string' ? raw.uid : 'guest',
    versionId: raw.versionId as BibleVersionId,
    bookId: raw.bookId,
    bookName: raw.bookName.slice(0, 40),
    chapter: raw.chapter,
    verse: raw.verse,
    reference: raw.reference.slice(0, 60),
    text: typeof raw.text === 'string' ? raw.text.slice(0, 1000) : '',
    highlightColor: color,
    bookmarked,
    updatedAtMs: typeof raw.updatedAtMs === 'number' ? raw.updatedAtMs : Date.now(),
  };
}

export function loadGuestVerseAnnotations(): Record<string, VerseAnnotation> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(GUEST_ANNOTATIONS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<VerseAnnotation>>;
    const result: Record<string, VerseAnnotation> = {};
    for (const [key, item] of Object.entries(parsed)) {
      const clean = sanitizeAnnotation(item);
      if (clean) {
        result[key] = clean;
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function saveGuestVerseAnnotations(map: Record<string, VerseAnnotation>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GUEST_ANNOTATIONS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export async function loadVerseAnnotations(uid?: string | null): Promise<Record<string, VerseAnnotation>> {
  const localMap = loadGuestVerseAnnotations();
  if (!uid || !auth.currentUser) {
    return localMap;
  }

  const path = `users/${uid}/verseAnnotations`;
  try {
    const q = query(
      collection(db, 'users', uid, 'verseAnnotations'),
      where('uid', '==', uid),
      limit(500),
    );
    const snap = await getDocs(q);
    const merged: Record<string, VerseAnnotation> = { ...localMap };
    for (const d of snap.docs) {
      const data = d.data() as Record<string, unknown>;
      const updatedTs = data.updatedAt as { toMillis?: () => number } | undefined;
      const clean = sanitizeAnnotation({
        ...(data as Partial<VerseAnnotation>),
        updatedAtMs: updatedTs?.toMillis ? updatedTs.toMillis() : Date.now(),
      });
      if (clean) {
        merged[clean.id] = clean;
      }
    }
    saveGuestVerseAnnotations(merged);
    return merged;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertVerseAnnotation(params: {
  uid?: string | null;
  versionId: BibleVersionId;
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  text: string;
  highlightColor: HighlightColor;
  bookmarked: boolean;
  currentMap: Record<string, VerseAnnotation>;
}): Promise<Record<string, VerseAnnotation>> {
  const id = buildVerseAnnotationId(params.versionId, params.bookId, params.chapter, params.verse);
  const reference = `${params.bookName} ${params.chapter}:${params.verse}`.slice(0, 60);
  const shouldDelete = params.highlightColor === 'none' && !params.bookmarked;

  const nextMap = { ...params.currentMap };
  if (shouldDelete) {
    delete nextMap[id];
  } else {
    nextMap[id] = {
      id,
      uid: params.uid || 'guest',
      versionId: params.versionId,
      bookId: params.bookId,
      bookName: params.bookName.slice(0, 40),
      chapter: params.chapter,
      verse: params.verse,
      reference,
      text: params.text.slice(0, 1000),
      highlightColor: params.highlightColor,
      bookmarked: params.bookmarked,
      updatedAtMs: Date.now(),
    };
  }
  saveGuestVerseAnnotations(nextMap);

  if (params.uid && auth.currentUser) {
    const docPath = `users/${params.uid}/verseAnnotations/${id}`;
    const ref = doc(db, 'users', params.uid, 'verseAnnotations', id);
    try {
      const existingSnap = await getDoc(ref);
      if (shouldDelete) {
        if (existingSnap.exists()) {
          await deleteDoc(ref);
        }
      } else if (existingSnap.exists()) {
        await updateDoc(ref, {
          highlightColor: params.highlightColor,
          bookmarked: params.bookmarked,
          text: params.text.slice(0, 1000),
          reference,
          bookName: params.bookName.slice(0, 40),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          id,
          uid: params.uid,
          versionId: params.versionId,
          bookId: params.bookId,
          bookName: params.bookName.slice(0, 40),
          chapter: params.chapter,
          verse: params.verse,
          reference,
          text: params.text.slice(0, 1000),
          highlightColor: params.highlightColor,
          bookmarked: params.bookmarked,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, shouldDelete ? OperationType.DELETE : OperationType.WRITE, docPath);
    }
  }

  return nextMap;
}
