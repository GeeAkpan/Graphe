import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';

export interface JournalEntry {
  id: string;
  dateKey: string;
  reference: string;
  title: string;
  reflection: string;
  prayer?: string;
  actionStep?: string;
  lessonId?: string;
  updatedAtMs: number;
}

const JOURNAL_STORAGE_KEY = 'graphe_journal_entries_v1';

export function loadLocalJournalEntries(): JournalEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(JOURNAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is JournalEntry =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.dateKey === 'string' &&
          typeof item.reference === 'string' &&
          typeof item.title === 'string' &&
          typeof item.reflection === 'string',
      )
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      .slice(0, 200);
  } catch {
    return [];
  }
}

export function saveLocalJournalEntries(entries: JournalEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(JOURNAL_STORAGE_KEY, JSON.stringify(entries.slice(0, 200)));
  } catch {
    // ignore storage quota errors
  }
}

export async function loadUserJournalEntries(uid: string): Promise<JournalEntry[]> {
  const local = loadLocalJournalEntries();
  if (!auth.currentUser || auth.currentUser.uid !== uid) {
    return local;
  }

  try {
    const q = query(
      collection(db, 'users', uid, 'journalEntries'),
      where('uid', '==', uid),
      orderBy('updatedAt', 'desc'),
    );
    const snap = await getDocs(q);
    const remote: JournalEntry[] = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const updatedTs = data.updatedAt as { toMillis?: () => number } | undefined;
      return {
        id: String(data.id ?? d.id),
        dateKey: String(data.dateKey ?? ''),
        reference: String(data.reference ?? ''),
        title: String(data.title ?? ''),
        reflection: String(data.reflection ?? ''),
        ...(typeof data.prayer === 'string' && data.prayer ? { prayer: data.prayer } : {}),
        ...(typeof data.actionStep === 'string' && data.actionStep
          ? { actionStep: data.actionStep }
          : {}),
        ...(typeof data.lessonId === 'string' && data.lessonId ? { lessonId: data.lessonId } : {}),
        updatedAtMs: updatedTs?.toMillis ? updatedTs.toMillis() : Date.now(),
      };
    });

    // Merge remote and local by id (preferring newer updatedAtMs)
    const merged = new Map<string, JournalEntry>();
    for (const item of [...local, ...remote]) {
      const prev = merged.get(item.id);
      if (!prev || item.updatedAtMs >= prev.updatedAtMs) {
        merged.set(item.id, item);
      }
    }
    const sorted = Array.from(merged.values()).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
    saveLocalJournalEntries(sorted);
    return sorted;
  } catch {
    // Gracefully fall back to local entries if new subcollection rules aren't deployed yet
    return local;
  }
}

export async function saveJournalEntry(params: {
  uid: string | null;
  entry: Omit<JournalEntry, 'id' | 'updatedAtMs'> & { id?: string };
  currentEntries: JournalEntry[];
}): Promise<JournalEntry[]> {
  const now = Date.now();
  const safeId =
    params.entry.id ??
    `j_${params.entry.dateKey.replace(/[^0-9]/g, '')}_${now.toString(36)}`;

  const nextEntry: JournalEntry = {
    id: safeId,
    dateKey: params.entry.dateKey.slice(0, 10),
    reference: params.entry.reference.trim().slice(0, 80) || 'Daily Scripture',
    title: params.entry.title.trim().slice(0, 120) || 'Scripture Reflection',
    reflection: params.entry.reflection.trim().slice(0, 2000),
    ...(params.entry.prayer?.trim() ? { prayer: params.entry.prayer.trim().slice(0, 1000) } : {}),
    ...(params.entry.actionStep?.trim()
      ? { actionStep: params.entry.actionStep.trim().slice(0, 500) }
      : {}),
    ...(params.entry.lessonId ? { lessonId: params.entry.lessonId.slice(0, 64) } : {}),
    updatedAtMs: now,
  };

  const nextList = [nextEntry, ...params.currentEntries.filter((e) => e.id !== safeId)].sort(
    (a, b) => b.updatedAtMs - a.updatedAtMs,
  );
  saveLocalJournalEntries(nextList);

  if (params.uid && auth.currentUser && auth.currentUser.uid === params.uid) {
    try {
      const ref = doc(db, 'users', params.uid, 'journalEntries', safeId);
      const isUpdate = Boolean(
        params.entry.id && params.currentEntries.some((e) => e.id === params.entry.id),
      );
      if (isUpdate) {
        await updateDoc(ref, {
          reference: nextEntry.reference,
          title: nextEntry.title,
          reflection: nextEntry.reflection,
          ...(nextEntry.prayer ? { prayer: nextEntry.prayer } : {}),
          ...(nextEntry.actionStep ? { actionStep: nextEntry.actionStep } : {}),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          id: safeId,
          uid: params.uid,
          dateKey: nextEntry.dateKey,
          reference: nextEntry.reference,
          title: nextEntry.title,
          reflection: nextEntry.reflection,
          ...(nextEntry.prayer ? { prayer: nextEntry.prayer } : {}),
          ...(nextEntry.actionStep ? { actionStep: nextEntry.actionStep } : {}),
          ...(nextEntry.lessonId ? { lessonId: nextEntry.lessonId } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Keep local entry intact even if rules haven't been deployed yet
    }
  }

  return nextList;
}

export async function deleteJournalEntry(params: {
  uid: string | null;
  entryId: string;
  currentEntries: JournalEntry[];
}): Promise<JournalEntry[]> {
  const nextList = params.currentEntries.filter((e) => e.id !== params.entryId);
  saveLocalJournalEntries(nextList);

  if (params.uid && auth.currentUser && auth.currentUser.uid === params.uid) {
    try {
      await deleteDoc(doc(db, 'users', params.uid, 'journalEntries', params.entryId));
    } catch {
      // ignore if offline or rules not yet deployed
    }
  }

  return nextList;
}
