import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Download,
  RotateCcw,
  Search,
  Users,
} from 'lucide-react';
import { RUBRIC_CRITERIA } from '../data/rubric.ts';
import type {
  RosterStudent,
  RubricLevel,
  RubricScores,
  SituationType,
  StudentPresence,
  SubmissionRecord,
  TeacherDraft,
} from '../types.ts';
import { loadFromStorage, saveToStorage, STORAGE_KEYS } from '../utils/storage.ts';

interface TeacherDashboardViewProps {
  submissions: SubmissionRecord[];
  roster: RosterStudent[];
  onlineStudents: StudentPresence[];
  teacherDrafts: Record<string, TeacherDraft>;
  resetKey: number;
  focusedSubmissionId?: string | null;
  onClearFocusedSubmission?: () => void;
  onSaveTeacherDraft: (submissionId: string, draft: TeacherDraft) => void;
  onSaveEvaluation: (
    id: string,
    teacherRubric: RubricScores,
    teacherFeedback: string
  ) => Promise<void>;
  onRequestReset: () => void;
}

const CHOICE_CATEGORY_TEXT: Record<string, string> = {
  conform: '동조·맞대응',
  bystander: '방관·회피',
  support: '지지·도움 요청',
  upstander: '직접 중재·표현',
};

const RUBRIC_OPTIONS: RubricLevel[] = ['상', '중', '노력 요함'];

interface SavedTeacherFilters {
  searchQuery: string;
  situationFilter: 'all' | SituationType;
  statusFilter: 'all' | 'pending' | 'done';
  selectedStudentKey?: string | null;
  selectedId: string | null;
}

interface StudentSubmissionGroup {
  studentKey: string;
  grade: string;
  classRoom: string;
  studentNumber: string;
  displayName: string;
  isClassNumOnly: boolean;
  records: SubmissionRecord[];
  hasNonVictim: boolean;
  hasVictim: boolean;
  evaluatedCount: number;
  allEvaluated: boolean;
  latestCreatedAt: string;
}

function resolveSituationType(rec: SubmissionRecord): SituationType {
  if (rec.situationType) return rec.situationType;
  return rec.role === 'victim' ? 'victim' : 'non_victim';
}

function findOnlinePresenceForStudent(
  onlineStudents: StudentPresence[],
  grade: string,
  classRoom: string,
  studentNumber: string,
  displayName: string
): StudentPresence | null {
  const fallback = `${classRoom}반 ${studentNumber}번`;
  let latest: StudentPresence | null = null;
  for (const p of onlineStudents) {
    if (
      p.grade.trim() === grade &&
      p.classRoom.trim() === classRoom &&
      p.studentNumber.trim() === studentNumber
    ) {
      const pName = p.name.trim();
      const nameMatches =
        !pName || !displayName || displayName === fallback || pName === displayName;
      if (!nameMatches) continue;
      if (
        !latest ||
        new Date(p.lastSeenAt).getTime() > new Date(latest.lastSeenAt).getTime()
      ) {
        latest = p;
      }
    }
  }
  return latest;
}

export const TeacherDashboardView: React.FC<TeacherDashboardViewProps> = ({
  submissions,
  roster,
  onlineStudents,
  teacherDrafts,
  resetKey,
  focusedSubmissionId,
  onClearFocusedSubmission,
  onSaveTeacherDraft,
  onSaveEvaluation,
  onRequestReset,
}) => {
  const [showRubricGuide, setShowRubricGuide] = useState(false);
  const initialFilters = loadFromStorage<SavedTeacherFilters>(
    STORAGE_KEYS.TEACHER_FILTERS,
    {
      searchQuery: '',
      situationFilter: 'all',
      statusFilter: 'all',
      selectedStudentKey: null,
      selectedId: submissions[0]?.id ?? null,
    }
  );

  const [searchQuery, setSearchQuery] = useState(initialFilters.searchQuery);
  const [situationFilter, setSituationFilter] = useState<'all' | SituationType>(
    initialFilters.situationFilter ?? 'all'
  );
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'done'>(
    initialFilters.statusFilter
  );
  const [selectedStudentKey, setSelectedStudentKey] = useState<string | null>(
    initialFilters.selectedStudentKey ?? null
  );
  const [selectedId, setSelectedId] = useState<string | null>(
    initialFilters.selectedId ?? submissions[0]?.id ?? null
  );

  const rosterLookup = useMemo(() => {
    const map = new Map<string, RosterStudent>();
    for (const r of roster) {
      const key = `${r.grade.trim()}-${r.classRoom.trim()}-${r.studentNumber.trim()}`;
      map.set(key, r);
    }
    return map;
  }, [roster]);

  const uniqueOnlineCount = useMemo(() => {
    const keys = new Set<string>();
    for (const p of onlineStudents) {
      keys.add(
        `${p.grade.trim()}-${p.classRoom.trim()}-${p.studentNumber.trim()}::${p.name.trim()}`
      );
    }
    return keys.size;
  }, [onlineStudents]);

  const studentGroups = useMemo<StudentSubmissionGroup[]>(() => {
    const map = new Map<
      string,
      {
        studentKey: string;
        grade: string;
        classRoom: string;
        studentNumber: string;
        displayName: string;
        isClassNumOnly: boolean;
        records: SubmissionRecord[];
      }
    >();

    for (const rec of submissions) {
      const grade = rec.student.grade.trim() || '5';
      const classRoom = rec.student.classRoom.trim();
      const studentNumber = rec.student.studentNumber.trim();
      const fallbackLabel = `${classRoom}반 ${studentNumber}번`;
      const matched = rosterLookup.get(`${grade}-${classRoom}-${studentNumber}`);
      const rawName = rec.student.name.trim();
      const displayName =
        rawName && rawName !== fallbackLabel
          ? rawName
          : matched?.name || fallbackLabel;
      const isClassNumOnly = displayName === fallbackLabel;
      const studentKey = `${grade}-${classRoom}-${studentNumber}::${displayName}`;

      const existing = map.get(studentKey);
      if (existing) {
        existing.records.push(rec);
      } else {
        map.set(studentKey, {
          studentKey,
          grade,
          classRoom,
          studentNumber,
          displayName,
          isClassNumOnly,
          records: [rec],
        });
      }
    }

    const groups: StudentSubmissionGroup[] = Array.from(map.values()).map((entry) => {
      const sortedRecords = [...entry.records].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      const evaluatedCount = sortedRecords.filter((r) => r.evaluatedByTeacher).length;
      const hasNonVictim = sortedRecords.some(
        (r) => resolveSituationType(r) === 'non_victim'
      );
      const hasVictim = sortedRecords.some(
        (r) => resolveSituationType(r) === 'victim'
      );
      return {
        ...entry,
        records: sortedRecords,
        hasNonVictim,
        hasVictim,
        evaluatedCount,
        allEvaluated: evaluatedCount === sortedRecords.length,
        latestCreatedAt: sortedRecords[0]?.createdAt ?? '',
      };
    });

    return groups.sort(
      (a, b) =>
        new Date(b.latestCreatedAt).getTime() -
        new Date(a.latestCreatedAt).getTime()
    );
  }, [submissions, rosterLookup]);

  useEffect(() => {
    setSearchQuery('');
    setSituationFilter('all');
    setStatusFilter('all');
    setSelectedStudentKey(null);
    setSelectedId(submissions[0]?.id ?? null);
  }, [resetKey]);

  useEffect(() => {
    if (!focusedSubmissionId) return;
    const ownerGroup = studentGroups.find((g) =>
      g.records.some((r) => r.id === focusedSubmissionId)
    );
    setSearchQuery('');
    setSituationFilter('all');
    setStatusFilter('all');
    if (ownerGroup) {
      setSelectedStudentKey(ownerGroup.studentKey);
    }
    setSelectedId(focusedSubmissionId);
    onClearFocusedSubmission?.();
  }, [focusedSubmissionId, studentGroups, onClearFocusedSubmission]);

  useEffect(() => {
    saveToStorage<SavedTeacherFilters>(STORAGE_KEYS.TEACHER_FILTERS, {
      searchQuery,
      situationFilter,
      statusFilter,
      selectedStudentKey,
      selectedId,
    });
  }, [searchQuery, situationFilter, statusFilter, selectedStudentKey, selectedId]);

  const filteredGroups = useMemo(() => {
    return studentGroups.filter((group) => {
      if (situationFilter === 'non_victim' && !group.hasNonVictim) return false;
      if (situationFilter === 'victim' && !group.hasVictim) return false;
      if (statusFilter === 'pending' && group.allEvaluated) return false;
      if (statusFilter === 'done' && !group.allEvaluated) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const recordsText = group.records
          .map((r) => `${r.scenarioTitle} ${r.reflectionText} ${r.actionPlanText ?? ''}`)
          .join(' ');
        const hay = `${group.grade}학년 ${group.classRoom}반 ${group.studentNumber}번 ${group.displayName} ${recordsText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [studentGroups, situationFilter, statusFilter, searchQuery]);

  const selectedGroup = useMemo(() => {
    if (selectedStudentKey) {
      const matchedInFiltered = filteredGroups.find(
        (g) => g.studentKey === selectedStudentKey
      );
      if (matchedInFiltered) return matchedInFiltered;
    }
    if (selectedId) {
      const matchedByRecord = filteredGroups.find((g) =>
        g.records.some((r) => r.id === selectedId)
      );
      if (matchedByRecord) return matchedByRecord;
    }
    return filteredGroups[0] ?? null;
  }, [filteredGroups, selectedStudentKey, selectedId]);

  const selectedRecord = useMemo(() => {
    if (!selectedGroup) return null;
    return (
      selectedGroup.records.find((r) => r.id === selectedId) ??
      selectedGroup.records.find((r) => !r.evaluatedByTeacher) ??
      selectedGroup.records[0] ??
      null
    );
  }, [selectedGroup, selectedId]);

  const [draftRubric, setDraftRubric] = useState<RubricScores>({
    empathyRewrite: '중',
    moralAction: '중',
    reflectionDepth: '중',
  });
  const [draftFeedback, setDraftFeedback] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');

  useEffect(() => {
    if (selectedRecord) {
      const savedDraft = teacherDrafts[selectedRecord.id];
      if (savedDraft) {
        setDraftRubric(savedDraft.rubric);
        setDraftFeedback(savedDraft.feedback);
      } else {
        setDraftRubric(
          selectedRecord.teacherRubric ?? {
            empathyRewrite: '중',
            moralAction: '중',
            reflectionDepth: '중',
          }
        );
        setDraftFeedback(selectedRecord.teacherFeedback ?? '');
      }
      setSaveMessage('');
    }
  }, [selectedRecord?.id, resetKey]);

  const handleUpdateDraftRubric = (updater: (prev: RubricScores) => RubricScores) => {
    setDraftRubric((prev) => {
      const next = updater(prev);
      if (selectedRecord) {
        onSaveTeacherDraft(selectedRecord.id, { rubric: next, feedback: draftFeedback });
      }
      return next;
    });
  };

  const handleUpdateDraftFeedback = (nextFeedback: string) => {
    setDraftFeedback(nextFeedback);
    if (selectedRecord) {
      onSaveTeacherDraft(selectedRecord.id, { rubric: draftRubric, feedback: nextFeedback });
    }
  };

  // Objective submission & evaluation counts
  const stats = useMemo(() => {
    const total = submissions.length;
    const evaluated = submissions.filter((s) => s.evaluatedByTeacher).length;
    return {
      total,
      evaluated,
      pending: total - evaluated,
      studentCount: studentGroups.length,
    };
  }, [submissions, studentGroups.length]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecord) return;
    setSaving(true);
    setSaveMessage('');
    try {
      await onSaveEvaluation(selectedRecord.id, draftRubric, draftFeedback);
      setSaveMessage('루브릭 평가와 피드백이 저장되었습니다.');
    } catch {
      setSaveMessage('저장 중 오류가 발생했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      '학년',
      '반',
      '번호',
      '이름',
      '체험 상황',
      '처음 감정',
      '결과 후 감정',
      '감정 변화 소감',
      '선택 행동',
      '선택 및 이유 과정',
      '지목한 문제 발언',
      '문제라고 본 이유',
      '결과 확인 후 성찰',
      '사이버 윤리 실천 다짐',
      '문제 발언 인식 및 근거',
      '상황 판단 및 대응 이유',
      '결과 성찰 및 실천 의지',
      '교사 피드백',
      '제출 일시',
    ];

    const rows = filteredGroups.flatMap((group) =>
      group.records.map((r) => {
        const rub = r.evaluatedByTeacher && r.teacherRubric ? r.teacherRubric : null;
        const historySummary =
          r.choiceHistory && r.choiceHistory.length > 0
            ? r.choiceHistory
                .map(
                  (a, idx) =>
                    `${idx + 1}차 [${CHOICE_CATEGORY_TEXT[a.choiceCategory] || ''}] ${a.choiceLabel} (이유: ${a.reason})`
                )
                .join(' / ')
            : '';
        const problemList =
          r.problemStatementTexts && r.problemStatementTexts.length > 0
            ? r.problemStatementTexts.join(' / ')
            : r.problemStatementText || r.originalHurtfulText;

        return [
          r.student.grade,
          r.student.classRoom,
          r.student.studentNumber,
          group.displayName,
          r.roleLabel,
          r.feltEmotions.join(', '),
          (r.afterEmotions ?? []).join(', '),
          r.emotionChangeReflection || '',
          `${CHOICE_CATEGORY_TEXT[r.finalChoiceCategory] || ''}: ${r.finalChoiceLabel}`,
          historySummary,
          problemList,
          r.problemReasonText || r.rewrittenKindText,
          r.reflectionText,
          r.actionPlanText || '',
          rub ? rub.empathyRewrite : '미평가',
          rub ? rub.moralAction : '미평가',
          rub ? rub.reflectionDepth : '미평가',
          r.teacherFeedback || '',
          new Date(r.createdAt).toLocaleString('ko-KR'),
        ].map((cell) => `"${String(cell).replace(/"/g, '""')}"`);
      })
    );

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `마음온_도덕과_성찰평가기록_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section className="space-y-6">
      {/* Header & CSV Export */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="space-y-1">
          <h2 className="text-2xl font-bold text-slate-900">
            학급별 학생 성찰 기록 및 루브릭 평가 현황
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-white border border-slate-300 text-slate-800 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-slate-600" aria-hidden="true" />
            <span>학급 평가 기록 CSV 내보내기</span>
          </button>
          <button
            type="button"
            onClick={onRequestReset}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>전체 초기화</span>
          </button>
        </div>
      </div>

      {/* 4-Column Objective Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-sm text-slate-500">기록 제출 학생</div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {stats.studentCount}명 ({stats.total}건)
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-sm text-slate-500">교사 평가 완료</div>
          <div className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">
            {stats.evaluated}건
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-sm text-slate-500">교사 평가 대기</div>
          <div className="text-2xl font-bold text-amber-700 tabular-nums mt-1">
            {stats.pending}건
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-sm text-slate-500">현재 접속중 학생</div>
          <div className="text-2xl font-bold text-sky-700 tabular-nums mt-1">
            {uniqueOnlineCount}명
          </div>
        </div>
      </div>

      {/* Collapsible Evaluation Rubric Reference */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowRubricGuide((prev) => !prev)}
          className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 transition-colors"
        >
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />
            <span className="text-sm font-bold text-slate-900">
              평가용 루브릭 기준표 펼쳐 보기
            </span>
            <span className="text-xs text-slate-500 hidden sm:inline">
              (학생 기록을 읽고 교사가 직접 상 · 중 · 노력 요함 기준으로 평가할 때 참고)
            </span>
          </div>
          {showRubricGuide ? (
            <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
          )}
        </button>

        {showRubricGuide && (
          <div className="border-t border-slate-200 divide-y divide-slate-100">
            {RUBRIC_CRITERIA.map((criterion) => (
              <div key={criterion.key} className="p-4 sm:p-5 space-y-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{criterion.title}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{criterion.subtitle}</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {criterion.levels.map((lvl) => (
                    <div
                      key={lvl.level}
                      className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1"
                    >
                      <div
                        className={`text-xs font-bold ${
                          lvl.level === '상'
                            ? 'text-emerald-700'
                            : lvl.level === '중'
                              ? 'text-sky-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {lvl.level}
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">{lvl.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="반·번호, 이름, 성찰 내용 검색..."
              className="pl-9 pr-3 h-10 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 w-64 focus:outline-none focus:border-sky-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {[
              { id: 'all', label: '전체 상황' },
              { id: 'non_victim', label: '피해자가 아닌 상황' },
              { id: 'victim', label: '피해자인 상황' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSituationFilter(tab.id as 'all' | SituationType)}
                className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  situationFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start lg:self-auto">
          {[
            { id: 'all', label: '전체 상태' },
            { id: 'pending', label: '평가 대기' },
            { id: 'done', label: '평가 완료' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id as 'all' | 'pending' | 'done')}
              className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                statusFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Master-Detail Workspace: Grouped by Student + Per-Student Record Selector & Rubric Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Student Table */}
        <div className="xl:col-span-6 bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-sm font-semibold text-slate-600">
                  <th className="py-3.5 px-4 whitespace-nowrap">학생</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">모아진 기록</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">평가 현황</th>
                  <th className="py-3.5 px-4 whitespace-nowrap text-right">최근 제출</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredGroups.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-12 text-center text-slate-500">
                      조건에 맞는 학생 성찰 기록이 없습니다.
                    </td>
                  </tr>
                ) : (
                  filteredGroups.map((group) => {
                    const isSelected = selectedGroup?.studentKey === group.studentKey;
                    const livePresence = findOnlinePresenceForStudent(
                      onlineStudents,
                      group.grade,
                      group.classRoom,
                      group.studentNumber,
                      group.displayName
                    );

                    return (
                      <tr
                        key={group.studentKey}
                        onClick={() => {
                          setSelectedStudentKey(group.studentKey);
                          const firstPending = group.records.find(
                            (r) => !r.evaluatedByTeacher
                          );
                          setSelectedId((firstPending ?? group.records[0])?.id ?? null);
                        }}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-sky-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {group.isClassNumOnly ? (
                            <>
                              <div className="flex items-center gap-1.5 font-semibold text-slate-900 tabular-nums">
                                <span>
                                  {group.classRoom}반 {group.studentNumber}번
                                </span>
                                {livePresence && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                    접속중
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-500 tabular-nums">
                                {group.grade}학년
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                                <span>{group.displayName}</span>
                                {livePresence && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                    접속중
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-500 tabular-nums">
                                {group.grade}-{group.classRoom} {group.studentNumber}번
                              </div>
                            </>
                          )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 text-xs">
                            <span className="font-bold text-slate-900 tabular-nums">
                              {group.records.length}건
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded font-medium ${
                                group.hasNonVictim
                                  ? 'bg-sky-50 text-sky-700'
                                  : 'bg-slate-100 text-slate-400'
                              }`}
                            >
                              비피해자
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded font-medium ${
                                group.hasVictim
                                  ? 'bg-sky-50 text-sky-700'
                                  : 'bg-slate-100 text-slate-400'
                              }`}
                            >
                              피해자
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {group.allEvaluated ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold tabular-nums">
                              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                              <span>
                                완료 ({group.evaluatedCount}/{group.records.length})
                              </span>
                            </span>
                          ) : group.evaluatedCount > 0 ? (
                            <span className="text-sky-700 font-semibold tabular-nums">
                              일부 완료 ({group.evaluatedCount}/{group.records.length})
                            </span>
                          ) : (
                            <span className="text-amber-700 font-medium tabular-nums">
                              평가 대기 ({group.records.length}건)
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-right text-xs text-slate-500 tabular-nums">
                          {group.latestCreatedAt
                            ? new Date(group.latestCreatedAt).toLocaleDateString('ko-KR')
                            : '-'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Per-Student Collected Records & Rubric Grader */}
        <div className="xl:col-span-6 bg-white border border-slate-200 rounded-2xl p-6">
          {!selectedGroup || !selectedRecord ? (
            <div className="py-12 text-center space-y-2 text-slate-500">
              <Users className="w-8 h-8 mx-auto text-slate-400" aria-hidden="true" />
              <p className="text-base">
                왼쪽 목록에서 학생을 선택하면 해당 학생의 기록을 모아 보고 평가할 수 있습니다.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Student Profile Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <div className="text-sm text-slate-500 tabular-nums">
                    {selectedGroup.grade}학년 {selectedGroup.classRoom}반{' '}
                    {selectedGroup.studentNumber}번 · 제출 {selectedGroup.records.length}건
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mt-0.5 flex flex-wrap items-center gap-2">
                    <span>
                      {selectedGroup.isClassNumOnly
                        ? `${selectedGroup.grade}학년 ${selectedGroup.classRoom}반 ${selectedGroup.studentNumber}번 학생`
                        : `${selectedGroup.displayName} 학생`}{' '}
                      기록 모아보기
                    </span>
                    {(() => {
                      const live = findOnlinePresenceForStudent(
                        onlineStudents,
                        selectedGroup.grade,
                        selectedGroup.classRoom,
                        selectedGroup.studentNumber,
                        selectedGroup.displayName
                      );
                      if (!live) return null;
                      return (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          <span>접속중 · {live.activityLabel}</span>
                        </span>
                      );
                    })()}
                  </h3>
                </div>

                <span
                  className={`text-xs font-semibold px-2.5 py-1 rounded-md tabular-nums ${
                    selectedGroup.allEvaluated
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border border-amber-200'
                  }`}
                >
                  평가 {selectedGroup.evaluatedCount} / {selectedGroup.records.length}건
                </span>
              </div>

              {/* Record Selector Strip for this Student */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-500">
                  이 학생이 제출한 상황별 기록 ({selectedGroup.records.length}건) — 평가할 기록을 선택하세요
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {selectedGroup.records.map((rec, idx) => {
                    const isActiveRec = selectedRecord.id === rec.id;
                    const sitLabel =
                      resolveSituationType(rec) === 'victim'
                        ? '피해자 상황'
                        : '비피해자 상황';
                    return (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => setSelectedId(rec.id)}
                        className={`text-left p-3 rounded-xl border transition-colors space-y-1 ${
                          isActiveRec
                            ? 'bg-sky-50/80 border-sky-500 shadow-xs'
                            : 'bg-slate-50/70 border-slate-200 hover:bg-slate-100/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900">
                            {idx + 1}. {sitLabel}
                          </span>
                          {rec.evaluatedByTeacher ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>평가 완료</span>
                            </span>
                          ) : (
                            <span className="text-[11px] font-semibold text-amber-700">
                              평가 대기
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-600 truncate">
                          {CHOICE_CATEGORY_TEXT[rec.finalChoiceCategory] ||
                            rec.finalChoiceCategory}{' '}
                          · {rec.finalChoiceLabel}
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          {new Date(rec.createdAt).toLocaleString('ko-KR', {
                            month: 'numeric',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Record Details & Evaluation Form */}
              <form onSubmit={handleSave} className="space-y-5 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-bold text-slate-900">
                    {selectedRecord.roleLabel} ({selectedRecord.scenarioTitle})
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {new Date(selectedRecord.createdAt).toLocaleDateString('ko-KR')}
                  </span>
                </div>

                {/* Student Evidence Trajectory */}
                <div className="space-y-3 text-sm">
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                    <div className="font-semibold text-slate-700">1. 감정 흐름 및 소감</div>
                    <p className="text-slate-900 font-medium">
                      처음: {selectedRecord.feltEmotions.join(', ')}
                      {selectedRecord.afterEmotions && selectedRecord.afterEmotions.length > 0
                        ? ` → 결과 후: ${selectedRecord.afterEmotions.join(', ')}`
                        : ''}
                    </p>
                    {selectedRecord.emotionChangeReflection && (
                      <p className="text-slate-700 leading-relaxed">
                        소감: {selectedRecord.emotionChangeReflection}
                      </p>
                    )}
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="font-semibold text-slate-700">2. 행동 선택 및 이유</div>
                    {selectedRecord.choiceHistory && selectedRecord.choiceHistory.length > 0 ? (
                      <ol className="space-y-2">
                        {selectedRecord.choiceHistory.map((attempt, idx) => (
                          <li
                            key={`${attempt.choiceId}-${idx}`}
                            className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-0.5"
                          >
                            <div className="font-semibold text-slate-900">
                              [{CHOICE_CATEGORY_TEXT[attempt.choiceCategory] || attempt.choiceCategory}]{' '}
                              {attempt.choiceLabel}
                            </div>
                            <div className="text-slate-600">
                              선택 이유: "{attempt.reason}"
                            </div>
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <div className="text-slate-700">
                        [{CHOICE_CATEGORY_TEXT[selectedRecord.finalChoiceCategory]}]{' '}
                        {selectedRecord.finalChoiceLabel}
                      </div>
                    )}
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                    <div className="font-semibold text-slate-700">3. 지목한 문제 발언 및 이유</div>
                    {selectedRecord.problemStatementTexts &&
                    selectedRecord.problemStatementTexts.length > 0 ? (
                      <ul className="space-y-1">
                        {selectedRecord.problemStatementTexts.map((txt, idx) => (
                          <li key={idx} className="text-slate-900 font-medium">
                            • "{txt}"
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-slate-900 font-medium">
                        "{selectedRecord.problemStatementText || selectedRecord.originalHurtfulText}"
                      </p>
                    )}
                    <p className="text-slate-700 leading-relaxed">
                      문제 이유: {selectedRecord.problemReasonText || selectedRecord.rewrittenKindText}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-700">4. 결과 확인 후 성찰</span>
                      {selectedRecord.selectedValues.length > 0 && (
                        <span className="text-sky-700 font-medium">
                          {selectedRecord.selectedValues.join(' · ')}
                        </span>
                      )}
                    </div>
                    <p className="text-base text-slate-800 leading-relaxed">
                      {selectedRecord.reflectionText}
                    </p>
                  </div>

                  {selectedRecord.actionPlanText && (
                    <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-1">
                      <div className="font-semibold text-emerald-900">5. 사이버 윤리 실천 다짐</div>
                      <p className="text-slate-800 leading-relaxed">
                        {selectedRecord.actionPlanText}
                      </p>
                    </div>
                  )}
                </div>

                {/* Objective Rubric Controls */}
                <div className="pt-3 border-t border-slate-100 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <ClipboardCheck className="w-4 h-4 text-sky-600" aria-hidden="true" />
                      <span>평가용 루브릭 채점</span>
                    </h4>
                    <span className="text-xs text-slate-500">교사 직접 선택</span>
                  </div>

                  {[
                    { key: 'empathyRewrite' as const, label: '01. 문제 발언 인식 및 근거' },
                    { key: 'moralAction' as const, label: '02. 상황 판단 및 대응 이유' },
                    { key: 'reflectionDepth' as const, label: '03. 결과 성찰 및 실천 의지' },
                  ].map((criterion) => (
                    <div
                      key={criterion.key}
                      className="flex items-center justify-between gap-2 text-sm"
                    >
                      <span className="font-medium text-slate-700">{criterion.label}</span>
                      <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg shrink-0">
                        {RUBRIC_OPTIONS.map((lvl) => {
                          const active = draftRubric[criterion.key] === lvl;
                          return (
                            <button
                              key={lvl}
                              type="button"
                              onClick={() =>
                                handleUpdateDraftRubric((prev) => ({
                                  ...prev,
                                  [criterion.key]: lvl,
                                }))
                              }
                              className={`px-3 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                                active
                                  ? 'bg-white text-sky-700 shadow-sm font-semibold'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {lvl}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Teacher Feedback Box */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="teacher-feedback-input"
                    className="block text-sm font-semibold text-slate-700"
                  >
                    학생에게 전달할 교사 피드백
                  </label>
                  <textarea
                    id="teacher-feedback-input"
                    rows={3}
                    value={draftFeedback}
                    onChange={(e) => handleUpdateDraftFeedback(e.target.value)}
                    placeholder="학생의 판단 근거와 결과를 본 뒤의 생각에서 잘한 점, 더 생각해 볼 질문을 적어 주세요."
                    className="w-full p-3.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-sky-600 focus:bg-white"
                  />
                </div>

                {saveMessage && (
                  <p className="text-sm font-semibold text-emerald-700">{saveMessage}</p>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full py-3 px-4 text-sm font-semibold bg-sky-600 text-white rounded-lg hover:bg-sky-700 disabled:opacity-50 transition-colors"
                >
                  {saving ? '평가 저장 중...' : '평가 및 피드백 저장하기'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
