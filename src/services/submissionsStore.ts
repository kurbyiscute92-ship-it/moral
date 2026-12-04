import {
  collection,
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
import { SEED_SUBMISSIONS } from '../data/seedSubmissions.ts';
import { db, handleFirestoreError, OperationType } from '../firebase.ts';
import type { RubricScores, SubmissionRecord } from '../types.ts';

const SUBMISSIONS_COLLECTION = 'submissions';

// Volumetric bounds synchronized verbatim with firebase-blueprint.json & firestore.rules
const ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;
const MAX_ID_LEN = 128;
const MAX_SCENARIO_ID_LEN = 64;
const MAX_TITLE_LEN = 120;
const MAX_ROLE_LABEL_LEN = 50;
const MAX_CHOICE_ID_LEN = 64;
const MAX_CHOICE_LABEL_LEN = 160;
const MAX_HURTFUL_LEN = 400;
const MAX_REWRITE_LEN = 500;
const MAX_REFLECTION_LEN = 2000;
const MAX_FEEDBACK_LEN = 1500;

function sanitizeId(raw: string, fallbackPrefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, MAX_ID_LEN);
  if (cleaned && ID_PATTERN.test(cleaned)) {
    return cleaned;
  }
  return `${fallbackPrefix}-${Date.now()}`;
}

function clampText(raw: string, maxLength: number): string {
  return raw.trim().slice(0, maxLength);
}

function clampNumber(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

function sanitizeForCreate(record: SubmissionRecord): SubmissionRecord {
  const safeId = sanitizeId(record.id, 'sub');
  const safeHistory = (record.choiceHistory ?? []).slice(0, 20).map((item) => ({
    choiceId: clampText(item.choiceId, MAX_CHOICE_ID_LEN),
    choiceLabel: clampText(item.choiceLabel, MAX_CHOICE_LABEL_LEN),
    choiceCategory: item.choiceCategory,
    reason: clampText(item.reason, 600),
    timestamp: clampText(item.timestamp, 64),
  }));

  const safeGrade = clampText(record.student.grade || '5', 10) || '5';
  const safeClassRoom = clampText(record.student.classRoom || '1', 10) || '1';
  const safeStudentNumber = clampText(record.student.studentNumber || '1', 10) || '1';
  const fallbackName = `${safeClassRoom}반 ${safeStudentNumber}번`;

  return {
    id: safeId,
    student: {
      grade: safeGrade,
      classRoom: safeClassRoom,
      studentNumber: safeStudentNumber,
      name: clampText(record.student.name, 30) || fallbackName,
    },
    scenarioId: clampText(record.scenarioId, MAX_SCENARIO_ID_LEN),
    scenarioTitle: clampText(record.scenarioTitle, MAX_TITLE_LEN) || '체험 활동',
    ...(record.situationType ? { situationType: record.situationType } : {}),
    role: record.role,
    roleLabel: clampText(record.roleLabel, MAX_ROLE_LABEL_LEN) || '상황 체험',
    initialChoiceId: clampText(record.initialChoiceId, MAX_CHOICE_ID_LEN),
    initialChoiceLabel: clampText(record.initialChoiceLabel, MAX_CHOICE_LABEL_LEN),
    initialChoiceCategory: record.initialChoiceCategory,
    finalChoiceId: clampText(record.finalChoiceId, MAX_CHOICE_ID_LEN),
    finalChoiceLabel: clampText(record.finalChoiceLabel, MAX_CHOICE_LABEL_LEN),
    finalChoiceCategory: record.finalChoiceCategory,
    choiceHistory: safeHistory,
    feltEmotions: (record.feltEmotions ?? []).slice(0, 10).map((e) => clampText(e, 60)),
    ...(record.afterEmotions
      ? { afterEmotions: record.afterEmotions.slice(0, 10).map((e) => clampText(e, 60)) }
      : {}),
    ...(record.emotionChangeReflection
      ? { emotionChangeReflection: clampText(record.emotionChangeReflection, 1200) }
      : {}),
    originalHurtfulText: clampText(record.originalHurtfulText, MAX_HURTFUL_LEN),
    rewrittenKindText: clampText(record.rewrittenKindText, MAX_REWRITE_LEN) || '문제를 확인함',
    ...(record.problemStatementId
      ? { problemStatementId: clampText(record.problemStatementId, MAX_CHOICE_ID_LEN) }
      : {}),
    ...(record.problemStatementIds
      ? { problemStatementIds: record.problemStatementIds.slice(0, 10).map((id) => clampText(id, 60)) }
      : {}),
    ...(record.problemStatementText
      ? { problemStatementText: clampText(record.problemStatementText, 1200) }
      : {}),
    ...(record.problemStatementTexts
      ? { problemStatementTexts: record.problemStatementTexts.slice(0, 10).map((t) => clampText(t, 400)) }
      : {}),
    ...(record.problemReasonText
      ? { problemReasonText: clampText(record.problemReasonText, 1000) }
      : {}),
    messageScore: clampNumber(record.messageScore, 0, 100),
    selectedValues: (record.selectedValues ?? []).slice(0, 10).map((v) => clampText(v, 60)),
    reflectionText: clampText(record.reflectionText, MAX_REFLECTION_LEN),
    ...(record.actionPlanText
      ? { actionPlanText: clampText(record.actionPlanText, 1200) }
      : {}),
    heartTempBefore: clampNumber(record.heartTempBefore, 0, 100),
    heartTempAfter: clampNumber(record.heartTempAfter, 0, 100),
    ...(record.moralReasoning
      ? {
          moralReasoning: {
            stageCode: record.moralReasoning.stageCode,
            stageLabel: clampText(record.moralReasoning.stageLabel, 80),
            levelLabel: clampText(record.moralReasoning.levelLabel, 80),
            ...(record.moralReasoning.initialStageCode
              ? { initialStageCode: record.moralReasoning.initialStageCode }
              : {}),
            ...(record.moralReasoning.initialStageLabel
              ? { initialStageLabel: clampText(record.moralReasoning.initialStageLabel, 80) }
              : {}),
            evidenceSummary: clampText(record.moralReasoning.evidenceSummary, 600),
            teacherGuidance: clampText(record.moralReasoning.teacherGuidance, 600),
            source: record.moralReasoning.source === 'ai' ? 'ai' : 'rule',
          },
        }
      : {}),
    autoRubric: record.autoRubric,
    evaluatedByTeacher: false,
    createdAt: clampText(record.createdAt || new Date().toISOString(), 64),
  };
}

let seededOnce = false;

export async function seedInitialSubmissionsIfEmpty(): Promise<void> {
  if (seededOnce) return;
  seededOnce = true;

  try {
    const existing = await getDocs(
      query(collection(db, SUBMISSIONS_COLLECTION), limit(500))
    );
    const existingIds = new Set(existing.docs.map((d) => d.id));
    const missingSeeds = SEED_SUBMISSIONS.filter((seed) => !existingIds.has(seed.id));
    if (missingSeeds.length === 0) return;

    const batch = writeBatch(db);
    for (const seed of missingSeeds) {
      batch.set(doc(db, SUBMISSIONS_COLLECTION, seed.id), seed);
    }
    await batch.commit();
  } catch (error) {
    seededOnce = false;
    // Allow app to continue gracefully if seeding fails due to offline state
    console.warn('Initial Firestore seed skipped:', error);
  }
}

export function subscribeToSubmissions(
  onData: (records: SubmissionRecord[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, SUBMISSIONS_COLLECTION),
    orderBy('createdAt', 'desc'),
    limit(500)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const presentIds = new Set(snapshot.docs.map((d) => d.id));
      const hasMissingSeed = SEED_SUBMISSIONS.some((seed) => !presentIds.has(seed.id));
      if ((snapshot.empty || hasMissingSeed) && !seededOnce) {
        void seedInitialSubmissionsIfEmpty();
      }
      const list: SubmissionRecord[] = snapshot.docs
        .map((docSnap) => docSnap.data() as SubmissionRecord)
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, SUBMISSIONS_COLLECTION);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export async function createSubmissionInFirestore(
  record: SubmissionRecord
): Promise<SubmissionRecord> {
  const clean = sanitizeForCreate(record);
  const path = `${SUBMISSIONS_COLLECTION}/${clean.id}`;
  try {
    await setDoc(doc(db, SUBMISSIONS_COLLECTION, clean.id), clean);
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateEvaluationInFirestore(
  id: string,
  teacherRubric: RubricScores,
  teacherFeedback: string
): Promise<void> {
  const safeId = sanitizeId(id, 'sub');
  const path = `${SUBMISSIONS_COLLECTION}/${safeId}`;
  try {
    await updateDoc(doc(db, SUBMISSIONS_COLLECTION, safeId), {
      teacherRubric,
      teacherFeedback: clampText(teacherFeedback, MAX_FEEDBACK_LEN),
      evaluatedByTeacher: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

const SEED_SUBMISSION_IDS = new Set(SEED_SUBMISSIONS.map((seed) => seed.id));

export async function resetSubmissionsInFirestore(): Promise<void> {
  try {
    const snap = await getDocs(
      query(collection(db, SUBMISSIONS_COLLECTION), limit(500))
    );
    const existingIds = new Set(snap.docs.map((d) => d.id));
    const batch = writeBatch(db);
    let hasWrites = false;

    snap.docs.forEach((docSnap) => {
      if (!SEED_SUBMISSION_IDS.has(docSnap.id)) {
        batch.delete(docSnap.ref);
        hasWrites = true;
      }
    });

    for (const seed of SEED_SUBMISSIONS) {
      if (!existingIds.has(seed.id)) {
        batch.set(doc(db, SUBMISSIONS_COLLECTION, seed.id), seed);
        hasWrites = true;
      }
    }

    if (hasWrites) {
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, SUBMISSIONS_COLLECTION);
  }
}
