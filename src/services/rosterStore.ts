import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { SEED_ROSTER } from '../data/seedRoster.ts';
import { db, handleFirestoreError, OperationType } from '../firebase.ts';
import type { RosterStudent } from '../types.ts';

const ROSTER_COLLECTION = 'roster';

// Volumetric bounds synchronized verbatim with firebase-blueprint.json & firestore.rules
const ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;
const MAX_ID_LEN = 128;

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, MAX_ID_LEN);
  if (cleaned && ID_PATTERN.test(cleaned)) {
    return cleaned;
  }
  return `roster-${Date.now()}`;
}

function clampText(raw: string, maxLength: number): string {
  return raw.trim().slice(0, maxLength);
}

function sanitizeForCreate(student: RosterStudent): RosterStudent {
  return {
    id: sanitizeId(student.id),
    grade: clampText(student.grade || '5', 10) || '5',
    classRoom: clampText(student.classRoom || '1', 10) || '1',
    studentNumber: clampText(student.studentNumber || '1', 10) || '1',
    name: clampText(student.name, 30) || '학생',
    createdAt: clampText(student.createdAt || new Date().toISOString(), 64),
  };
}

let seededRosterOnce = false;

export async function seedInitialRosterIfEmpty(): Promise<void> {
  if (seededRosterOnce) return;
  seededRosterOnce = true;

  try {
    const existing = await getDocs(
      query(collection(db, ROSTER_COLLECTION), limit(500))
    );
    if (!existing.empty) return;

    const batch = writeBatch(db);
    for (const item of SEED_ROSTER) {
      batch.set(doc(db, ROSTER_COLLECTION, item.id), item);
    }
    await batch.commit();
  } catch (error) {
    console.warn('Initial Firestore roster seed skipped:', error);
  }
}

export function subscribeToRoster(
  onData: (records: RosterStudent[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, ROSTER_COLLECTION),
    orderBy('createdAt', 'asc'),
    limit(500)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.empty && !seededRosterOnce) {
        void seedInitialRosterIfEmpty();
      }
      const list: RosterStudent[] = snapshot.docs.map(
        (docSnap) => docSnap.data() as RosterStudent
      );
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, ROSTER_COLLECTION);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export async function createRosterStudentInFirestore(
  student: RosterStudent
): Promise<RosterStudent> {
  const clean = sanitizeForCreate(student);
  const path = `${ROSTER_COLLECTION}/${clean.id}`;
  try {
    await setDoc(doc(db, ROSTER_COLLECTION, clean.id), clean);
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateRosterStudentInFirestore(
  id: string,
  updates: Pick<RosterStudent, 'grade' | 'classRoom' | 'studentNumber' | 'name'>
): Promise<void> {
  const safeId = sanitizeId(id);
  const path = `${ROSTER_COLLECTION}/${safeId}`;
  try {
    await updateDoc(doc(db, ROSTER_COLLECTION, safeId), {
      grade: clampText(updates.grade || '5', 10) || '5',
      classRoom: clampText(updates.classRoom || '1', 10) || '1',
      studentNumber: clampText(updates.studentNumber || '1', 10) || '1',
      name: clampText(updates.name, 30) || '학생',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRosterStudentInFirestore(id: string): Promise<void> {
  const safeId = sanitizeId(id);
  const path = `${ROSTER_COLLECTION}/${safeId}`;
  try {
    await deleteDoc(doc(db, ROSTER_COLLECTION, safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

const SEED_ROSTER_IDS = new Set(SEED_ROSTER.map((item) => item.id));

export async function resetRosterInFirestore(): Promise<void> {
  try {
    const snap = await getDocs(
      query(collection(db, ROSTER_COLLECTION), limit(500))
    );
    const existingIds = new Set(snap.docs.map((d) => d.id));
    const batch = writeBatch(db);
    let hasWrites = false;

    snap.docs.forEach((docSnap) => {
      if (!SEED_ROSTER_IDS.has(docSnap.id)) {
        batch.delete(docSnap.ref);
        hasWrites = true;
      }
    });

    for (const item of SEED_ROSTER) {
      if (!existingIds.has(item.id)) {
        batch.set(doc(db, ROSTER_COLLECTION, item.id), item);
        hasWrites = true;
      }
    }

    if (hasWrites) {
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, ROSTER_COLLECTION);
  }
}
