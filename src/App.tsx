import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { ConfirmResetModal } from './components/ConfirmResetModal.tsx';
import { HeroBanner } from './components/HeroBanner.tsx';
import { PortalEntryView } from './components/PortalEntryView.tsx';
import { SimulationStage } from './components/SimulationStage.tsx';
import { StudentEntryGate } from './components/StudentEntryGate.tsx';
import { StudentJournalView } from './components/StudentJournalView.tsx';
import { TeacherActivityRosterView } from './components/TeacherActivityRosterView.tsx';
import { TeacherDashboardView } from './components/TeacherDashboardView.tsx';
import { TeacherEntryGate } from './components/TeacherEntryGate.tsx';
import { TopNav, type AppTab } from './components/TopNav.tsx';
import { SCENARIOS } from './data/scenarios.ts';
import { SEED_ROSTER } from './data/seedRoster.ts';
import { SEED_SUBMISSIONS } from './data/seedSubmissions.ts';
import {
  clearStudentPresence,
  getPresenceSessionId,
  isPresenceActive,
  PRESENCE_HEARTBEAT_MS,
  subscribeToPresence,
  upsertStudentPresence,
} from './services/presenceStore.ts';
import {
  createRosterStudentInFirestore,
  deleteRosterStudentInFirestore,
  resetRosterInFirestore,
  subscribeToRoster,
  updateRosterStudentInFirestore,
} from './services/rosterStore.ts';
import {
  createSubmissionInFirestore,
  resetSubmissionsInFirestore,
  subscribeToSubmissions,
  updateEvaluationInFirestore,
} from './services/submissionsStore.ts';
import type {
  RosterStudent,
  RubricScores,
  ScenarioDraft,
  StudentPresence,
  StudentProfile,
  SubmissionRecord,
  TeacherDraft,
} from './types.ts';
import {
  buildPortalUrl,
  detectPortalMode,
  getDefaultTabForMode,
  normalizeTabForMode,
  type PortalMode,
  type PortalRole,
} from './utils/portalMode.ts';
import {
  clearAllAppStorage,
  hasStorageKey,
  loadFromStorage,
  saveToStorage,
  STORAGE_KEYS,
} from './utils/storage.ts';

const DEFAULT_STUDENT: StudentProfile = {
  grade: '5',
  classRoom: '',
  studentNumber: '',
  name: '',
};

interface SavedUiState {
  activeTab: AppTab;
  activeScenarioId: string;
  activeScene?: 'select' | 'stage';
}

export default function App() {
  const [portalMode, setPortalMode] = useState<PortalMode>(() => detectPortalMode());

  const initialUi = loadFromStorage<SavedUiState>(STORAGE_KEYS.UI_STATE, {
    activeTab: getDefaultTabForMode(portalMode),
    activeScenarioId: SCENARIOS[0].id,
    activeScene: 'select',
  });

  const [activeTab, setActiveTab] = useState<AppTab>(() =>
    normalizeTabForMode(initialUi.activeTab, portalMode)
  );
  const [activeScenarioId, setActiveScenarioId] = useState<string>(() =>
    SCENARIOS.some((s) => s.id === initialUi.activeScenarioId)
      ? initialUi.activeScenarioId
      : SCENARIOS[0].id
  );
  const [activeScene, setActiveScene] = useState<'select' | 'stage'>(() =>
    initialUi.activeScene === 'stage' ? 'stage' : 'select'
  );

  const [student, setStudent] = useState<StudentProfile>(() =>
    loadFromStorage<StudentProfile>(STORAGE_KEYS.STUDENT, DEFAULT_STUDENT)
  );

  const [studentConfirmed, setStudentConfirmed] = useState<boolean>(() => {
    try {
      const saved = loadFromStorage<StudentProfile>(STORAGE_KEYS.STUDENT, DEFAULT_STUDENT);
      const hasIdentity = Boolean(
        saved.classRoom.trim() && saved.studentNumber.trim() && saved.name.trim()
      );
      return (
        hasIdentity &&
        sessionStorage.getItem(STORAGE_KEYS.STUDENT_SESSION_CONFIRMED) === 'true'
      );
    } catch {
      return false;
    }
  });

  const [submissions, setSubmissions] = useState<SubmissionRecord[]>(() =>
    loadFromStorage<SubmissionRecord[]>(STORAGE_KEYS.SUBMISSIONS, SEED_SUBMISSIONS)
  );

  const [roster, setRoster] = useState<RosterStudent[]>(SEED_ROSTER);

  const [teacherToken, setTeacherToken] = useState<string | null>(null);

  const [simulationDrafts, setSimulationDrafts] = useState<
    Record<string, ScenarioDraft>
  >(() =>
    loadFromStorage<Record<string, ScenarioDraft>>(
      STORAGE_KEYS.SIMULATION_DRAFTS,
      {}
    )
  );

  const [teacherDrafts, setTeacherDrafts] = useState<Record<string, TeacherDraft>>(
    () =>
      loadFromStorage<Record<string, TeacherDraft>>(
        STORAGE_KEYS.TEACHER_DRAFTS,
        {}
      )
  );

  const [loadingData, setLoadingData] = useState<boolean>(false);
  const [showResetModal, setShowResetModal] = useState<boolean>(false);
  const [resetKey, setResetKey] = useState<number>(0);
  const [resetNotice, setResetNotice] = useState<string>('');
  const [focusedSubmissionId, setFocusedSubmissionId] = useState<string | null>(null);
  const [presenceRecords, setPresenceRecords] = useState<StudentPresence[]>([]);
  const [presenceNowMs, setPresenceNowMs] = useState<number>(() => Date.now());

  // Sync portal mode if URL query or hash changes
  useEffect(() => {
    const syncPortalMode = () => {
      const nextMode = detectPortalMode();
      setPortalMode(nextMode);
      setActiveTab((prev) => normalizeTabForMode(prev, nextMode));
      if (nextMode !== 'teacher') {
        setTeacherToken(null);
      }
    };
    window.addEventListener('popstate', syncPortalMode);
    window.addEventListener('hashchange', syncPortalMode);
    return () => {
      window.removeEventListener('popstate', syncPortalMode);
      window.removeEventListener('hashchange', syncPortalMode);
    };
  }, []);

  // Persist every user-entered piece of state immediately to localStorage
  useEffect(() => {
    saveToStorage(STORAGE_KEYS.UI_STATE, {
      activeTab,
      activeScenarioId,
      activeScene,
    });
  }, [activeTab, activeScenarioId, activeScene]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.STUDENT, student);
  }, [student]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.SUBMISSIONS, submissions);
  }, [submissions]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.SIMULATION_DRAFTS, simulationDrafts);
  }, [simulationDrafts]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.TEACHER_DRAFTS, teacherDrafts);
  }, [teacherDrafts]);

  // Subscribe to Firestore for cross-device student/teacher sync, with API/localStorage fallback
  useEffect(() => {
    let unsub: (() => void) | undefined;
    try {
      unsub = subscribeToSubmissions(
        (records) => {
          const recordIds = new Set(records.map((r) => r.id));
          const missingSeeds = SEED_SUBMISSIONS.filter((seed) => !recordIds.has(seed.id));
          const merged = [...records, ...missingSeeds].sort(
            (a, b) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
          setSubmissions(merged);
          saveToStorage(STORAGE_KEYS.SUBMISSIONS, merged);
          setLoadingData(false);
        },
        () => {
          setLoadingData(false);
        }
      );
    } catch {
      setLoadingData(false);
    }

    const handleStorageSync = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEYS.SUBMISSIONS || !e.newValue) return;
      try {
        const parsed = JSON.parse(e.newValue) as SubmissionRecord[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setSubmissions(parsed);
        }
      } catch {
        // ignore parse error
      }
    };
    window.addEventListener('storage', handleStorageSync);

    return () => {
      if (unsub) unsub();
      window.removeEventListener('storage', handleStorageSync);
    };
  }, []);

  // Only fetch default structure from server if localStorage has NO saved submissions yet
  const loadDefaultIfNoStorage = useCallback(async () => {
    if (!hasStorageKey(STORAGE_KEYS.SUBMISSIONS)) {
      setLoadingData(true);
      try {
        const res = await fetch('/api/submissions');
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          const data = (await res.json()) as SubmissionRecord[];
          if (Array.isArray(data) && data.length > 0) {
            setSubmissions(data);
            saveToStorage(STORAGE_KEYS.SUBMISSIONS, data);
          }
        }
      } catch {
        // Fallback gracefully to SEED_SUBMISSIONS default structure on static hosting
      } finally {
        setLoadingData(false);
      }
    }
  }, []);

  // Fetch & subscribe to roster ONLY when authenticated in teacher mode
  useEffect(() => {
    if (portalMode !== 'teacher' || !teacherToken) return;

    let cancelled = false;
    const loadRoster = async () => {
      if (teacherToken === 'static-teacher-session') return;
      try {
        const res = await fetch('/api/roster', {
          headers: { Authorization: `Bearer ${teacherToken}` },
        });
        if (res.status === 401) {
          if (!cancelled) setTeacherToken(null);
          return;
        }
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          const data = (await res.json()) as RosterStudent[];
          if (!cancelled && Array.isArray(data)) {
            setRoster(data);
          }
        }
      } catch {
        // Fallback to Firestore/seed roster
      }
    };
    void loadRoster();

    let unsub: (() => void) | undefined;
    try {
      unsub = subscribeToRoster((records) => {
        if (records.length > 0) {
          setRoster(records);
        }
      });
    } catch {
      // ignore offline error
    }
    return () => {
      cancelled = true;
      if (unsub) unsub();
    };
  }, [portalMode, teacherToken]);

  // Subscribe to real-time student presence ONLY when authenticated in teacher mode
  useEffect(() => {
    if (portalMode !== 'teacher' || !teacherToken) {
      setPresenceRecords([]);
      return;
    }

    let unsub: (() => void) | undefined;
    try {
      unsub = subscribeToPresence((records) => {
        setPresenceRecords(records);
        setPresenceNowMs(Date.now());
      });
    } catch {
      // ignore offline error
    }

    const tick = window.setInterval(() => {
      setPresenceNowMs(Date.now());
    }, 10_000);

    return () => {
      if (unsub) unsub();
      window.clearInterval(tick);
    };
  }, [portalMode, teacherToken]);

  useEffect(() => {
    void loadDefaultIfNoStorage();
  }, [loadDefaultIfNoStorage]);

  const activeScenario = useMemo(
    () => SCENARIOS.find((s) => s.id === activeScenarioId) ?? SCENARIOS[0],
    [activeScenarioId]
  );

  const completedScenarioIds = useMemo(() => {
    const g = student.grade.trim();
    const c = student.classRoom.trim();
    const n = student.studentNumber.trim();
    const cleanName = student.name.trim();
    if (!c || !n) return [];
    const fallback = `${c}반 ${n}번`;
    const ids = submissions
      .filter((s) => {
        const sameClassNum =
          s.student.grade.trim() === g &&
          s.student.classRoom.trim() === c &&
          s.student.studentNumber.trim() === n;
        if (!sameClassNum) return false;
        const recName = s.student.name.trim();
        if (!cleanName || !recName || recName === fallback) return true;
        return recName === cleanName;
      })
      .map((s) => s.scenarioId);
    return Array.from(new Set(ids));
  }, [submissions, student.grade, student.classRoom, student.studentNumber, student.name]);

  const handleEnterRole = (role: PortalRole) => {
    try {
      const nextUrl = buildPortalUrl(role);
      window.history.pushState({}, '', nextUrl);
    } catch {
      // ignore history errors
    }
    setPortalMode(role);
    setActiveTab(getDefaultTabForMode(role));
    if (role !== 'teacher') {
      setTeacherToken(null);
    }
    if (role === 'student') {
      setActiveScene('select');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoLanding = () => {
    try {
      const url = new URL(window.location.href);
      url.search = '';
      url.hash = '';
      window.history.pushState({}, '', url.toString());
    } catch {
      // ignore history errors
    }
    setTeacherToken(null);
    setShowResetModal(false);
    setPortalMode('landing');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConfirmStudentEntry = (nextStudent: StudentProfile) => {
    setStudent(nextStudent);
    setStudentConfirmed(true);
    setActiveTab('simulation');
    setActiveScene('select');
    try {
      sessionStorage.setItem(STORAGE_KEYS.STUDENT_SESSION_CONFIRMED, 'true');
    } catch {
      // ignore sessionStorage error
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEditStudentInfo = () => {
    setStudentConfirmed(false);
    try {
      sessionStorage.removeItem(STORAGE_KEYS.STUDENT_SESSION_CONFIRMED);
    } catch {
      // ignore
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveSimulationDraft = useCallback(
    (scenarioId: string, draft: ScenarioDraft) => {
      setSimulationDrafts((prev) => ({
        ...prev,
        [scenarioId]: draft,
      }));
    },
    []
  );

  const handleClearSimulationDraft = useCallback((scenarioId: string) => {
    setSimulationDrafts((prev) => {
      const next = { ...prev };
      delete next[scenarioId];
      return next;
    });
  }, []);

  const handleSaveTeacherDraft = useCallback(
    (submissionId: string, draft: TeacherDraft) => {
      setTeacherDrafts((prev) => ({
        ...prev,
        [submissionId]: draft,
      }));
    },
    []
  );

  const handleSubmitRecord = async (record: SubmissionRecord) => {
    let savedRecord = record;

    try {
      savedRecord = await createSubmissionInFirestore(record);
    } catch (err) {
      console.warn('Firestore submission write failed:', err);
    }

    try {
      const res = await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(savedRecord),
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        savedRecord = (await res.json()) as SubmissionRecord;
      }
    } catch {
      // Keep local/Firestore record if static GitHub Pages or offline
    }

    setSubmissions((prev) => {
      const exists = prev.some((item) => item.id === savedRecord.id);
      if (exists) {
        return prev.map((item) => (item.id === savedRecord.id ? savedRecord : item));
      }
      return [savedRecord, ...prev];
    });
  };

  const handleSaveEvaluation = async (
    id: string,
    teacherRubric: RubricScores,
    teacherFeedback: string
  ) => {
    if (!teacherToken) return;

    try {
      await updateEvaluationInFirestore(id, teacherRubric, teacherFeedback);
    } catch {
      // Continue with API/local fallback
    }

    let updatedRecord: SubmissionRecord | null = null;
    if (teacherToken !== 'static-teacher-session') {
      try {
        const res = await fetch(`/api/submissions/${encodeURIComponent(id)}/evaluate`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${teacherToken}`,
          },
          body: JSON.stringify({ teacherRubric, teacherFeedback }),
        });
        if (res.status === 401) {
          setTeacherToken(null);
          return;
        }
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          updatedRecord = (await res.json()) as SubmissionRecord;
        }
      } catch {
        // Fallback locally
      }
    }

    setSubmissions((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        return (
          updatedRecord ?? {
            ...item,
            teacherRubric,
            teacherFeedback: teacherFeedback.trim(),
            evaluatedByTeacher: true,
          }
        );
      })
    );

    setTeacherDrafts((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleAddRosterStudent = async (
    input: Omit<RosterStudent, 'id' | 'createdAt'>
  ) => {
    if (!teacherToken) return;

    const draftItem: RosterStudent = {
      id: `roster-${Date.now()}`,
      grade: input.grade.trim() || '5',
      classRoom: input.classRoom.trim(),
      studentNumber: input.studentNumber.trim(),
      name: input.name.trim(),
      createdAt: new Date().toISOString(),
    };
    let saved = draftItem;

    try {
      saved = await createRosterStudentInFirestore(draftItem);
    } catch {
      // Continue with API/local fallback
    }

    if (teacherToken !== 'static-teacher-session') {
      try {
        const res = await fetch('/api/roster', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${teacherToken}`,
          },
          body: JSON.stringify(saved),
        });
        if (res.status === 401) {
          setTeacherToken(null);
          return;
        }
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          saved = (await res.json()) as RosterStudent;
        }
      } catch {
        // Continue with local/Firestore result
      }
    }

    setRoster((prev) => {
      const exists = prev.some((r) => r.id === saved.id);
      return exists ? prev.map((r) => (r.id === saved.id ? saved : r)) : [...prev, saved];
    });
  };

  const handleUpdateRosterStudent = async (
    id: string,
    updates: Pick<RosterStudent, 'grade' | 'classRoom' | 'studentNumber' | 'name'>
  ) => {
    if (!teacherToken) return;

    try {
      await updateRosterStudentInFirestore(id, updates);
    } catch {
      // Continue with API/local fallback
    }

    let updated: RosterStudent | null = null;
    if (teacherToken !== 'static-teacher-session') {
      try {
        const res = await fetch(`/api/roster/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${teacherToken}`,
          },
          body: JSON.stringify(updates),
        });
        if (res.status === 401) {
          setTeacherToken(null);
          return;
        }
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          updated = (await res.json()) as RosterStudent;
        }
      } catch {
        // Fallback locally
      }
    }

    setRoster((prev) =>
      prev.map((item) => (item.id === id ? updated ?? { ...item, ...updates } : item))
    );
  };

  const handleDeleteRosterStudent = async (id: string) => {
    if (!teacherToken) return;

    try {
      await deleteRosterStudentInFirestore(id);
    } catch {
      // Continue with API/local fallback
    }

    if (teacherToken !== 'static-teacher-session') {
      try {
        const res = await fetch(`/api/roster/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${teacherToken}` },
        });
        if (res.status === 401) {
          setTeacherToken(null);
          return;
        }
      } catch {
        // Continue locally
      }
    }

    setRoster((prev) => prev.filter((item) => item.id !== id));
  };

  const handleConfirmFullReset = async () => {
    if (!teacherToken) return;

    const seedSubmissionIds = new Set(SEED_SUBMISSIONS.map((s) => s.id));
    const seedRosterIds = new Set(SEED_ROSTER.map((r) => r.id));

    clearAllAppStorage();
    setShowResetModal(false);
    setActiveTab(getDefaultTabForMode(portalMode));
    setActiveScenarioId(SCENARIOS[0].id);
    setActiveScene('select');
    setStudent(DEFAULT_STUDENT);
    setStudentConfirmed(false);
    setSubmissions((prev) => {
      const existingSeeds = new Map(
        prev.filter((s) => seedSubmissionIds.has(s.id)).map((s) => [s.id, s])
      );
      return SEED_SUBMISSIONS.map((seed) => existingSeeds.get(seed.id) ?? seed);
    });
    setRoster((prev) => {
      const existingSeeds = new Map(
        prev.filter((r) => seedRosterIds.has(r.id)).map((r) => [r.id, r])
      );
      return SEED_ROSTER.map((seed) => existingSeeds.get(seed.id) ?? seed);
    });
    setSimulationDrafts({});
    setTeacherDrafts({});
    setResetKey((k) => k + 1);

    try {
      await resetSubmissionsInFirestore();
    } catch {
      // ignore Firestore offline reset error
    }

    try {
      await resetRosterInFirestore();
    } catch {
      // ignore Firestore offline roster reset error
    }

    if (teacherToken !== 'static-teacher-session') {
      try {
        await fetch('/api/submissions/reset', {
          method: 'POST',
          headers: { Authorization: `Bearer ${teacherToken}` },
        });
        await fetch('/api/roster/reset', {
          method: 'POST',
          headers: { Authorization: `Bearer ${teacherToken}` },
        });
      } catch {
        // ignore static/offline reset error
      }
    }

    setResetNotice('새로 입력된 데이터가 초기화되었으며, 기본 가상 학생 4명의 기록은 유지되었습니다.');
    setTimeout(() => {
      setResetNotice('');
    }, 3500);
  };

  const currentIdx = SCENARIOS.findIndex((s) => s.id === activeScenario.id);
  const nextScenario = SCENARIOS[(currentIdx + 1) % SCENARIOS.length];

  const handleStartNextMission = () => {
    const firstUncompleted = SCENARIOS.find((s) => !completedScenarioIds.includes(s.id));
    if (firstUncompleted) {
      setActiveScenarioId(firstUncompleted.id);
    }
    setActiveTab('simulation');
    setActiveScene('stage');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectScenario = (id: string) => {
    setActiveScenarioId(id);
    setActiveScene('stage');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectTab = (tab: AppTab) => {
    const normalized = normalizeTabForMode(tab, portalMode);
    setActiveTab(normalized);
    if (normalized === 'simulation') {
      setActiveScene('select');
    }
  };

  const isStudentReady =
    studentConfirmed &&
    Boolean(student.classRoom.trim()) &&
    Boolean(student.studentNumber.trim()) &&
    Boolean(student.name.trim());

  const isTeacherAuthenticated = portalMode === 'teacher' && Boolean(teacherToken);

  const studentActivityLabel = useMemo(() => {
    if (activeTab === 'journal') return '나의 성장 기록 열람 중';
    if (activeScene === 'stage') {
      return activeScenario.situationType === 'victim'
        ? '피해자 상황 체험 중'
        : '비피해자 상황 체험 중';
    }
    return '상황 선택 중';
  }, [activeTab, activeScene, activeScenario.situationType]);

  // Broadcast live student presence heartbeat while student session is active
  useEffect(() => {
    const sessionId = getPresenceSessionId();
    if (portalMode !== 'student' || !isStudentReady) {
      void clearStudentPresence(sessionId).catch(() => {});
      return;
    }

    const sendHeartbeat = () => {
      void upsertStudentPresence(sessionId, student, studentActivityLabel, true).catch(
        () => {}
      );
    };

    sendHeartbeat();
    const timer = window.setInterval(sendHeartbeat, PRESENCE_HEARTBEAT_MS);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        sendHeartbeat();
      }
    };
    const handleLeave = () => {
      void clearStudentPresence(sessionId).catch(() => {});
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handleLeave);
    window.addEventListener('beforeunload', handleLeave);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handleLeave);
      window.removeEventListener('beforeunload', handleLeave);
    };
  }, [
    portalMode,
    isStudentReady,
    student.grade,
    student.classRoom,
    student.studentNumber,
    student.name,
    studentActivityLabel,
  ]);

  const onlineStudents = useMemo(
    () => presenceRecords.filter((p) => isPresenceActive(p, presenceNowMs)),
    [presenceRecords, presenceNowMs]
  );

  const handleClearFocusedSubmission = useCallback(() => {
    setFocusedSubmissionId(null);
  }, []);

  const handleBack = () => {
    if (portalMode === 'teacher') {
      if (isTeacherAuthenticated && activeTab === 'roster') {
        setActiveTab('teacher');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      handleGoLanding();
      return;
    }

    if (portalMode === 'student') {
      if (!isStudentReady) {
        handleGoLanding();
        return;
      }
      if (activeTab === 'journal') {
        setActiveTab('simulation');
        setActiveScene('select');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      handleEditStudentInfo();
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopNav
        portalMode={portalMode}
        studentConfirmed={isStudentReady}
        teacherAuthenticated={isTeacherAuthenticated}
        inStage={portalMode === 'student' && activeTab === 'simulation' && activeScene === 'stage'}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onStartNextMission={handleStartNextMission}
        onBack={handleBack}
        onGoLanding={handleGoLanding}
        onLockTeacher={() => {
          setTeacherToken(null);
          setShowResetModal(false);
        }}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
        {resetNotice && (
          <div
            role="status"
            className="bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-semibold px-4 py-3 rounded-xl"
          >
            {resetNotice}
          </div>
        )}

        {portalMode === 'landing' && (
          <PortalEntryView onEnterRole={handleEnterRole} />
        )}

        {portalMode === 'student' && !isStudentReady && (
          <StudentEntryGate
            initialStudent={student}
            onConfirm={handleConfirmStudentEntry}
            onBackToLanding={handleGoLanding}
          />
        )}

        {portalMode === 'student' && isStudentReady && activeTab === 'simulation' && (
          <MotionConfig reducedMotion="user">
            <AnimatePresence mode="wait">
              {activeScene === 'select' ? (
                <motion.div
                  key="scene-select"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.22 }}
                >
                  <HeroBanner
                    student={student}
                    scenarios={SCENARIOS}
                    activeScenarioId={activeScenario.id}
                    completedScenarioIds={completedScenarioIds}
                    onSelectScenario={handleSelectScenario}
                    onEditStudentInfo={handleEditStudentInfo}
                  />
                </motion.div>
              ) : (
                <motion.div
                  key={`scene-stage-${activeScenario.id}`}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.24 }}
                >
                  <SimulationStage
                    scenario={activeScenario}
                    student={student}
                    draft={simulationDrafts[activeScenario.id]}
                    resetKey={resetKey}
                    onSaveDraft={handleSaveSimulationDraft}
                    onClearDraft={handleClearSimulationDraft}
                    onSubmitRecord={handleSubmitRecord}
                    onBackToSelect={() => setActiveScene('select')}
                    onNextScenario={() => handleSelectScenario(nextScenario.id)}
                    hasNextScenario={SCENARIOS.length > 1}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </MotionConfig>
        )}

        {portalMode === 'student' && isStudentReady && activeTab === 'journal' && (
          <StudentJournalView
            student={student}
            submissions={submissions}
            onGoToSimulation={(scenarioId) => {
              if (scenarioId) {
                setActiveScenarioId(scenarioId);
                setActiveScene('stage');
              } else {
                setActiveScene('select');
              }
              setActiveTab('simulation');
            }}
          />
        )}

        {portalMode === 'teacher' && !teacherToken && (
          <TeacherEntryGate
            onVerified={(token) => {
              setTeacherToken(token);
              setActiveTab('teacher');
            }}
            onBackToLanding={handleGoLanding}
          />
        )}

        {isTeacherAuthenticated && activeTab === 'teacher' && (
          <>
            {loadingData && submissions.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-sm text-slate-500">
                학급 평가 데이터를 불러오는 중입니다...
              </div>
            ) : (
              <TeacherDashboardView
                submissions={submissions}
                roster={roster}
                onlineStudents={onlineStudents}
                teacherDrafts={teacherDrafts}
                resetKey={resetKey}
                focusedSubmissionId={focusedSubmissionId}
                onClearFocusedSubmission={handleClearFocusedSubmission}
                onSaveTeacherDraft={handleSaveTeacherDraft}
                onSaveEvaluation={handleSaveEvaluation}
                onRequestReset={() => setShowResetModal(true)}
              />
            )}
          </>
        )}

        {isTeacherAuthenticated && activeTab === 'roster' && (
          <TeacherActivityRosterView
            submissions={submissions}
            roster={roster}
            onlineStudents={onlineStudents}
            onAddRosterStudent={handleAddRosterStudent}
            onUpdateRosterStudent={handleUpdateRosterStudent}
            onDeleteRosterStudent={handleDeleteRosterStudent}
            onOpenInEvaluationRoom={(submissionId) => {
              setFocusedSubmissionId(submissionId);
              setActiveTab('teacher');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onRequestReset={() => setShowResetModal(true)}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span>
            {portalMode === 'teacher'
              ? '마음온 배움터 · 교사용 평가실'
              : '마음온 배움터 · 초등학교 4~6학년 도덕과 사이버 윤리 체험'}
          </span>
          <div className="flex items-center gap-4">
            {portalMode === 'student' && isStudentReady && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('simulation');
                    setActiveScene('select');
                  }}
                  className="hover:text-slate-800 transition-colors"
                >
                  시뮬레이션
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('journal')}
                  className="hover:text-slate-800 transition-colors"
                >
                  나의 성장 기록
                </button>
              </>
            )}
            {isTeacherAuthenticated && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab('teacher')}
                  className="hover:text-slate-800 transition-colors"
                >
                  교사용 평가실
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('roster')}
                  className="hover:text-slate-800 transition-colors"
                >
                  학생 활동 현황·명단 관리
                </button>
                <button
                  type="button"
                  onClick={handleGoLanding}
                  className="hover:text-slate-800 transition-colors"
                >
                  접속 링크 안내
                </button>
                <button
                  type="button"
                  onClick={() => setShowResetModal(true)}
                  className="text-rose-600 hover:text-rose-800 font-medium transition-colors"
                >
                  전체 초기화
                </button>
              </>
            )}
          </div>
        </div>
      </footer>

      {isTeacherAuthenticated && (
        <ConfirmResetModal
          isOpen={showResetModal}
          onCancel={() => setShowResetModal(false)}
          onConfirm={() => void handleConfirmFullReset()}
        />
      )}
    </div>
  );
}
