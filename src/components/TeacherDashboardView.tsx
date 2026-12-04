import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Copy,
  Download,
  Link2,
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
  SubmissionRecord,
  TeacherDraft,
} from '../types.ts';
import { buildPortalUrl } from '../utils/portalMode.ts';
import { loadFromStorage, saveToStorage, STORAGE_KEYS } from '../utils/storage.ts';

interface TeacherDashboardViewProps {
  submissions: SubmissionRecord[];
  roster: RosterStudent[];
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
  selectedId: string | null;
}

function resolveSituationType(rec: SubmissionRecord): SituationType {
  if (rec.situationType) return rec.situationType;
  return rec.role === 'victim' ? 'victim' : 'non_victim';
}

export const TeacherDashboardView: React.FC<TeacherDashboardViewProps> = ({
  submissions,
  roster,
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
  const [selectedId, setSelectedId] = useState<string | null>(
    initialFilters.selectedId ?? submissions[0]?.id ?? null
  );

  useEffect(() => {
    setSearchQuery('');
    setSituationFilter('all');
    setStatusFilter('all');
    setSelectedId(submissions[0]?.id ?? null);
  }, [resetKey]);

  useEffect(() => {
    if (!focusedSubmissionId) return;
    setSearchQuery('');
    setSituationFilter('all');
    setStatusFilter('all');
    setSelectedId(focusedSubmissionId);
    onClearFocusedSubmission?.();
  }, [focusedSubmissionId, onClearFocusedSubmission]);

  useEffect(() => {
    saveToStorage<SavedTeacherFilters>(STORAGE_KEYS.TEACHER_FILTERS, {
      searchQuery,
      situationFilter,
      statusFilter,
      selectedId,
    });
  }, [searchQuery, situationFilter, statusFilter, selectedId]);

  const rosterLookup = useMemo(() => {
    const map = new Map<string, RosterStudent>();
    for (const r of roster) {
      const key = `${r.grade.trim()}-${r.classRoom.trim()}-${r.studentNumber.trim()}`;
      map.set(key, r);
    }
    return map;
  }, [roster]);

  const getDisplayNameForRecord = (rec: SubmissionRecord): string => {
    const fallbackLabel = `${rec.student.classRoom}반 ${rec.student.studentNumber}번`;
    const matched = rosterLookup.get(
      `${rec.student.grade.trim()}-${rec.student.classRoom.trim()}-${rec.student.studentNumber.trim()}`
    );
    if (rec.student.name === fallbackLabel && matched) {
      return matched.name;
    }
    return rec.student.name || matched?.name || fallbackLabel;
  };

  const filtered = useMemo(() => {
    return submissions.filter((item) => {
      if (
        situationFilter !== 'all' &&
        resolveSituationType(item) !== situationFilter
      ) {
        return false;
      }
      if (statusFilter === 'pending' && item.evaluatedByTeacher) return false;
      if (statusFilter === 'done' && !item.evaluatedByTeacher) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchedName = getDisplayNameForRecord(item);
        const hay = `${item.student.grade}학년 ${item.student.classRoom}반 ${item.student.studentNumber}번 ${item.student.name} ${matchedName} ${item.scenarioTitle} ${item.reflectionText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [submissions, situationFilter, statusFilter, searchQuery, rosterLookup]);

  const selectedRecord = useMemo(
    () => submissions.find((s) => s.id === selectedId) ?? filtered[0] ?? null,
    [submissions, selectedId, filtered]
  );

  const [draftRubric, setDraftRubric] = useState<RubricScores>({
    empathyRewrite: '중',
    moralAction: '중',
    reflectionDepth: '중',
  });
  const [draftFeedback, setDraftFeedback] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [copiedRole, setCopiedRole] = useState<'student' | 'teacher' | null>(null);

  const studentUrl = useMemo(() => buildPortalUrl('student'), []);
  const teacherUrl = useMemo(() => buildPortalUrl('teacher'), []);

  const handleCopyUrl = async (role: 'student' | 'teacher', url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedRole(role);
      setTimeout(() => setCopiedRole(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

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
    const nonVictimCount = submissions.filter(
      (s) => resolveSituationType(s) === 'non_victim'
    ).length;
    const victimCount = submissions.filter(
      (s) => resolveSituationType(s) === 'victim'
    ).length;

    return {
      total,
      evaluated,
      pending: total - evaluated,
      nonVictimCount,
      victimCount,
    };
  }, [submissions]);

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

    const rows = filtered.map((r) => {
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
        getDisplayNameForRecord(r),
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
    });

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
          <div className="text-sm font-medium text-slate-500">
            담임교사 · 도덕과 전담 교사용 학생 성찰 기록 및 루브릭 평가실
          </div>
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

      {/* Separated Student & Teacher URLs (No Login) */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-sky-50/70 border border-sky-200 min-w-0">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-bold text-sky-800">
              <Link2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>학생용 링크 (접속 시 반·번호·이름 입력 → 체험 진행)</span>
            </div>
            <p className="text-xs font-mono text-slate-600 truncate mt-0.5">{studentUrl}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleCopyUrl('student', studentUrl)}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-white border border-sky-300 text-sky-800 rounded-md hover:bg-sky-50 whitespace-nowrap shrink-0"
          >
            {copiedRole === 'student' ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                <span>복사됨</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>학생용 복사</span>
              </>
            )}
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200 min-w-0">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <Link2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>교사용 링크 (평가실 · 데이터 수집/내보내기)</span>
            </div>
            <p className="text-xs font-mono text-slate-600 truncate mt-0.5">{teacherUrl}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleCopyUrl('teacher', teacherUrl)}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 text-slate-800 rounded-md hover:bg-slate-100 whitespace-nowrap shrink-0"
          >
            {copiedRole === 'teacher' ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                <span>복사됨</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>교사용 복사</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 3-Column Objective Summary Strip + Evaluation Rubric Toggle */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-sm text-slate-500">누적 성찰 기록</div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {stats.total}건
          </div>
          <div className="text-sm text-slate-500 mt-1 tabular-nums">
            비피해자 {stats.nonVictimCount} · 피해자 {stats.victimCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-sm text-slate-500">교사 평가 완료</div>
          <div className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">
            {stats.evaluated}건
          </div>
          <div className="text-sm text-slate-500 mt-1 tabular-nums">
            전체 {stats.total}건 중 기록 완료
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-sm text-slate-500">교사 평가 대기</div>
          <div className="text-2xl font-bold text-amber-700 tabular-nums mt-1">
            {stats.pending}건
          </div>
          <div className="text-sm text-slate-500 mt-1">
            아래 목록에서 학생 기록을 확인해 채점하세요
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

      {/* Master-Detail Workspace: Student Table + Evidence & Rubric Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Table */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-sm font-semibold text-slate-600">
                  <th className="py-3.5 px-4 whitespace-nowrap">학생</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">체험 상황</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">선택 행동</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">평가 상태</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-12 text-center text-slate-500">
                      조건에 맞는 학생 성찰 기록이 없습니다.
                    </td>
                  </tr>
                ) : (
                  filtered.map((rec) => {
                    const isSelected = selectedRecord?.id === rec.id;
                    return (
                      <tr
                        key={rec.id}
                        onClick={() => setSelectedId(rec.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-sky-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {(() => {
                            const displayName = getDisplayNameForRecord(rec);
                            const isClassNumOnly =
                              displayName ===
                              `${rec.student.classRoom}반 ${rec.student.studentNumber}번`;
                            return isClassNumOnly ? (
                              <>
                                <div className="font-semibold text-slate-900 tabular-nums">
                                  {rec.student.classRoom}반 {rec.student.studentNumber}번
                                </div>
                                <div className="text-xs text-slate-500 tabular-nums">
                                  {rec.student.grade}학년
                                </div>
                              </>
                            ) : (
                              <>
                                <div className="font-semibold text-slate-900">{displayName}</div>
                                <div className="text-xs text-slate-500 tabular-nums">
                                  {rec.student.grade}-{rec.student.classRoom}{' '}
                                  {rec.student.studentNumber}번
                                </div>
                              </>
                            );
                          })()}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-slate-800 whitespace-nowrap">
                            {resolveSituationType(rec) === 'victim' ? '피해자 상황' : '비피해자 상황'}
                          </div>
                          <div className="text-xs text-slate-500 truncate max-w-[150px]">
                            {rec.scenarioTitle}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="text-slate-800 font-medium">
                            {CHOICE_CATEGORY_TEXT[rec.finalChoiceCategory] || rec.finalChoiceCategory}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {rec.evaluatedByTeacher ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                              <span>평가 완료</span>
                            </span>
                          ) : (
                            <span className="text-amber-700 font-medium">평가 대기</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Evidence Inspector & Rubric Grader */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-2xl p-6">
          {!selectedRecord ? (
            <div className="py-12 text-center space-y-2 text-slate-500">
              <Users className="w-8 h-8 mx-auto text-slate-400" aria-hidden="true" />
              <p className="text-base">왼쪽 목록에서 학생을 선택하면 성찰 기록과 루브릭 채점 창이 열립니다.</p>
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-5">
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <div className="text-sm text-slate-500 tabular-nums">
                    {selectedRecord.student.grade}학년 {selectedRecord.student.classRoom}반{' '}
                    {selectedRecord.student.studentNumber}번 · {selectedRecord.roleLabel}
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                    {(() => {
                      const displayName = getDisplayNameForRecord(selectedRecord);
                      const isClassNumOnly =
                        displayName ===
                        `${selectedRecord.student.classRoom}반 ${selectedRecord.student.studentNumber}번`;
                      return isClassNumOnly
                        ? `${selectedRecord.student.grade}학년 ${selectedRecord.student.classRoom}반 ${selectedRecord.student.studentNumber}번 학생 성찰 기록`
                        : `${displayName} 학생 성찰 기록`;
                    })()}
                  </h3>
                </div>
                <span className="text-sm font-mono tabular-nums text-slate-500">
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
                              handleUpdateDraftRubric((prev) => ({ ...prev, [criterion.key]: lvl }))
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
          )}
        </div>
      </div>
    </section>
  );
};
