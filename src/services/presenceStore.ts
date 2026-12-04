import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase.ts';
import type { StudentPresence, StudentProfile } from '../types.ts';

const PRESENCE_COLLECTION = 'presence';
const SESSION_KEY = 'mindon_presence_session_id';

export const PRESENCE_HEARTBEAT_MS = 15_000;
export const PRESENCE_TTL_MS = 45_000;

const ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;
const MAX_ID_LEN = 128;

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, MAX_ID_LEN);
  if (cleaned && ID_PATTERN.test(cleaned)) {
    return cleaned;
  }
  return `sess-${Date.now()}`;
}

function clampText(raw: string, maxLength: number, fallback: string): string {
  const trimmed = raw.trim().slice(0, maxLength);
  return trimmed || fallback;
}

export function getPresenceSessionId(): string {
  if (typeof window === 'undefined') return `sess-${Date.now()}`;
  try {
    const existing = window.sessionStorage.getItem(SESSION_KEY);
    if (existing && ID_PATTERN.test(existing) && existing.length <= MAX_ID_LEN) {
      return existing;
    }
    const created = sanitizeId(
      `sess-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    );
    window.sessionStorage.setItem(SESSION_KEY, created);
    return created;
  } catch {
    return sanitizeId(`sess-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  }
}

export function isPresenceActive(
  presence: StudentPresence,
  nowMs: number = Date.now()
): boolean {
  if (!presence.isOnline) return false;
  const lastMs = new Date(presence.lastSeenAt).getTime();
  if (!Number.isFinite(lastMs)) return false;
  return nowMs - lastMs < PRESENCE_TTL_MS;
}

export async function upsertStudentPresence(
  sessionId: string,
  student: StudentProfile,
  activityLabel: string,
  isOnline: boolean = true
): Promise<void> {
  const safeId = sanitizeId(sessionId);
  const path = `${PRESENCE_COLLECTION}/${safeId}`;
  const payload: StudentPresence = {
    id: safeId,
    grade: clampText(student.grade || '5', 10, '5'),
    classRoom: clampText(student.classRoom || '1', 10, '1'),
    studentNumber: clampText(student.studentNumber || '1', 10, '1'),
    name: clampText(student.name || '', 30, '학생'),
    isOnline,
    activityLabel: clampText(activityLabel, 80, '접속 중'),
    lastSeenAt: new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, PRESENCE_COLLECTION, safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function clearStudentPresence(sessionId: string): Promise<void> {
  const safeId = sanitizeId(sessionId);
  const path = `${PRESENCE_COLLECTION}/${safeId}`;
  try {
    await deleteDoc(doc(db, PRESENCE_COLLECTION, safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToPresence(
  onData: (records: StudentPresence[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const q = query(collection(db, PRESENCE_COLLECTION), limit(500));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: StudentPresence[] = snapshot.docs.map(
        (docSnap) => docSnap.data() as StudentPresence
      );
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, PRESENCE_COLLECTION);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}
