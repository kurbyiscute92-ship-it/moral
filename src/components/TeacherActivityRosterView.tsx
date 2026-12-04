import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  ClipboardList,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  RosterStudent,
  SituationType,
  StudentPresence,
  SubmissionRecord,
} from '../types.ts';

interface TeacherActivityRosterViewProps {
  submissions: SubmissionRecord[];
  roster: RosterStudent[];
  onlineStudents: StudentPresence[];
  onAddRosterStudent: (
    student: Omit<RosterStudent, 'id' | 'createdAt'>
  ) => Promise<void>;
  onUpdateRosterStudent: (
    id: string,
    updates: Pick<RosterStudent, 'grade' | 'classRoom' | 'studentNumber' | 'name'>
  ) => Promise<void>;
  onDeleteRosterStudent: (id: string) => Promise<void>;
  onOpenInEvaluationRoom: (submissionId: string) => void;
  onRequestReset: () => void;
}

type ActivityFilter = 'all' | 'online' | 'both' | 'partial' | 'none';

function resolveSituationType(rec: SubmissionRecord): SituationType {
  if (rec.situationType) return rec.situationType;
  return rec.role === 'victim' ? 'victim' : 'non_victim';
}

function makeStudentKey(grade: string, classRoom: string, studentNumber: string): string {
  return `${grade.trim()}-${classRoom.trim()}-${studentNumber.trim()}`;
}

export const TeacherActivityRosterView: React.FC<TeacherActivityRosterViewProps> = ({
  submissions,
  roster,
  onlineStudents,
  onAddRosterStudent,
  onUpdateRosterStudent,
  onDeleteRosterStudent,
  onOpenInEvaluationRoom,
  onRequestReset,
}) => {
  const [newGrade, setNewGrade] = useState('5');
  const [newClassRoom, setNewClassRoom] = useState('2');
  const [newStudentNumber, setNewStudentNumber] = useState('');
  const [newName, setNewName] = useState('');
  const [rosterError, setRosterError] = useState('');
  const [rosterBusy, setRosterBusy] = useState(false);

  const [editingRosterId, setEditingRosterId] = useState<string | null>(null);
  const [editGrade, setEditGrade] = useState('5');
  const [editClassRoom, setEditClassRoom] = useState('');
  const [editStudentNumber, setEditStudentNumber] = useState('');
  const [editName, setEditName] = useState('');
  const [confirmDeleteRosterId, setConfirmDeleteRosterId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('all');

  const onlineByKey = useMemo(() => {
    const map = new Map<string, StudentPresence>();
    for (const p of onlineStudents) {
      const key = makeStudentKey(p.grade, p.classRoom, p.studentNumber);
      const existing = map.get(key);
      if (
        !existing ||
        new Date(p.lastSeenAt).getTime() > new Date(existing.lastSeenAt).getTime()
      ) {
        map.set(key, p);
      }
    }
    return map;
  }, [onlineStudents]);

  const submissionsByKey = useMemo(() => {
    const map = new Map<string, SubmissionRecord[]>();
    for (const sub of submissions) {
      const key = makeStudentKey(
        sub.student.grade,
        sub.student.classRoom,
        sub.student.studentNumber
      );
      const list = map.get(key) ?? [];
      list.push(sub);
      map.set(key, list);
    }
    return map;
  }, [submissions]);

  const sortedRoster = useMemo(() => {
    return [...roster].sort((a, b) => {
      const gDiff = Number(a.grade) - Number(b.grade);
      if (gDiff !== 0) return gDiff;
      const cDiff = Number(a.classRoom) - Number(b.classRoom);
      if (cDiff !== 0) return cDiff;
      return Number(a.studentNumber) - Number(b.studentNumber);
    });
  }, [roster]);

  const rosterRows = useMemo(() => {
    return sortedRoster.map((student) => {
      const key = makeStudentKey(student.grade, student.classRoom, student.studentNumber);
      const studentSubs = submissionsByKey.get(key) ?? [];
      const livePresence = onlineByKey.get(key) ?? null;
      const didNonVictim = studentSubs.some(
        (s) => resolveSituationType(s) === 'non_victim'
      );
      const didVictim = studentSubs.some(
        (s) => resolveSituationType(s) === 'victim'
      );
      const evaluatedCount = studentSubs.filter((s) => s.evaluatedByTeacher).length;
      const completionState: 'both' | 'partial' | 'none' =
        didNonVictim && didVictim
          ? 'both'
          : didNonVictim || didVictim
            ? 'partial'
            : 'none';

      return {
        student,
        studentSubs,
        livePresence,
        didNonVictim,
        didVictim,
        evaluatedCount,
        completionState,
      };
    });
  }, [sortedRoster, submissionsByKey, onlineByKey]);

  const summary = useMemo(() => {
    const totalRoster = rosterRows.length;
    const onlineCount = onlineByKey.size;
    const bothDone = rosterRows.filter((r) => r.completionState === 'both').length;
    const partialDone = rosterRows.filter((r) => r.completionState === 'partial').length;
    const notStarted = rosterRows.filter((r) => r.completionState === 'none').length;
    return { totalRoster, onlineCount, bothDone, partialDone, notStarted };
  }, [rosterRows, onlineByKey]);

  const unregisteredParticipants = useMemo(() => {
    const rosterKeys = new Set(
      roster.map((r) => makeStudentKey(r.grade, r.classRoom, r.studentNumber))
    );
    const map = new Map<
      string,
      {
        key: string;
        grade: string;
        classRoom: string;
        studentNumber: string;
        name: string;
        submissions: SubmissionRecord[];
        livePresence: StudentPresence | null;
      }
    >();

    for (const p of onlineStudents) {
      const key = makeStudentKey(p.grade, p.classRoom, p.studentNumber);
      if (rosterKeys.has(key)) continue;
      if (!map.has(key)) {
        map.set(key, {
          key,
          grade: p.grade.trim(),
          classRoom: p.classRoom.trim(),
          studentNumber: p.studentNumber.trim(),
          name: p.name.trim() || `${p.classRoom}반 ${p.studentNumber}번`,
          submissions: [],
          livePresence: p,
        });
      }
    }

    for (const sub of submissions) {
      const key = makeStudentKey(
        sub.student.grade,
        sub.student.classRoom,
        sub.student.studentNumber
      );
      if (rosterKeys.has(key)) continue;
      const existing = map.get(key);
      if (existing) {
        existing.submissions.push(sub);
      } else {
        map.set(key, {
          key,
          grade: sub.student.grade.trim(),
          classRoom: sub.student.classRoom.trim(),
          studentNumber: sub.student.studentNumber.trim(),
          name: sub.student.name.trim() || `${sub.student.classRoom}반 ${sub.student.studentNumber}번`,
          submissions: [sub],
          livePresence: onlineByKey.get(key) ?? null,
        });
      }
    }

    return Array.from(map.values());
  }, [roster, submissions, onlineStudents, onlineByKey]);

  const filteredRows = useMemo(() => {
    return rosterRows.filter((row) => {
      if (activityFilter === 'online' && !row.livePresence) {
        return false;
      }
      if (
        activityFilter !== 'all' &&
        activityFilter !== 'online' &&
        row.completionState !== activityFilter
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hay = `${row.student.grade}학년 ${row.student.classRoom}반 ${row.student.studentNumber}번 ${row.student.name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rosterRows, activityFilter, searchQuery]);

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanClass = newClassRoom.trim();
    const cleanNum = newStudentNumber.trim();
    const cleanName = newName.trim();
    if (!cleanClass || !cleanNum || !cleanName) {
      setRosterError('반, 번호, 이름을 모두 입력해 주세요.');
      return;
    }

    const dup = roster.some(
      (r) =>
        r.grade.trim() === newGrade.trim() &&
        r.classRoom.trim() === cleanClass &&
        r.studentNumber.trim() === cleanNum
    );
    if (dup) {
      setRosterError(`${newGrade}학년 ${cleanClass}반 ${cleanNum}번 학생이 이미 명단에 있습니다.`);
      return;
    }

    setRosterBusy(true);
    setRosterError('');
    try {
      await onAddRosterStudent({
        grade: newGrade,
        classRoom: cleanClass,
        studentNumber: cleanNum,
        name: cleanName,
      });
      setNewStudentNumber('');
      setNewName('');
    } catch {
      setRosterError('학생 추가 중 오류가 발생했습니다.');
    } finally {
      setRosterBusy(false);
    }
  };

  return (
    <section className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="space-y-1">
          <h2 className="text-2xl font-bold text-slate-900">
            학생 활동 현황 · 명단 관리
          </h2>
        </div>

        <button
          type="button"
          onClick={onRequestReset}
          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 transition-colors whitespace-nowrap self-start shrink-0"
        >
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
          <span>전체 초기화</span>
        </button>
      </div>

      {/* Activity Overview KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <div className="bg-white border border-sky-200 rounded-xl p-5">
          <div className="text-sm text-slate-500">현재 접속중</div>
          <div className="text-2xl font-bold text-sky-700 tabular-nums mt-1 flex items-center gap-2">
            <span>{summary.onlineCount}명</span>
            {summary.onlineCount > 0 && (
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
            )}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-sm text-slate-500">등록 학생 수</div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {summary.totalRoster}명
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-sm text-slate-500">2개 상황 모두 완료</div>
          <div className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">
            {summary.bothDone}명
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-sm text-slate-500">1개 상황 참여</div>
          <div className="text-2xl font-bold text-slate-800 tabular-nums mt-1">
            {summary.partialDone}명
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-sm text-slate-500">미참여 학생</div>
          <div className="text-2xl font-bold text-amber-700 tabular-nums mt-1">
            {summary.notStarted}명
          </div>
        </div>
      </div>

      {/* Unregistered Student Submissions or Live Online Guests */}
      {unregisteredParticipants.length > 0 && (
        <div className="bg-sky-50/70 border border-sky-200 rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-sky-900">
              <UserCheck className="w-4 h-4 text-sky-700 shrink-0" aria-hidden="true" />
              <span>명단에 없는 접속·참여 학생 ({unregisteredParticipants.length}명)</span>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {unregisteredParticipants.map((item) => (
              <div
                key={item.key}
                className="bg-white border border-sky-200 rounded-xl p-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold text-slate-900 truncate">
                      {item.name}
                    </span>
                    {item.livePresence && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        접속중
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 tabular-nums truncate">
                    {item.grade}학년 {item.classRoom}반 {item.studentNumber}번
                    {item.livePresence
                      ? ` · ${item.livePresence.activityLabel}`
                      : ` · 제출 ${item.submissions.length}건`}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={rosterBusy}
                    onClick={async () => {
                      setRosterBusy(true);
                      try {
                        await onAddRosterStudent({
                          grade: item.grade,
                          classRoom: item.classRoom,
                          studentNumber: item.studentNumber,
                          name: item.name,
                        });
                      } finally {
                        setRosterBusy(false);
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-sky-600 text-white rounded-lg hover:bg-sky-700 disabled:opacity-50 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>명단 등록</span>
                  </button>
                  {item.submissions.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onOpenInEvaluationRoom(item.submissions[0].id)}
                      className="inline-flex items-center gap-0.5 px-2.5 py-1.5 text-xs font-semibold bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 whitespace-nowrap"
                    >
                      <span>기록</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Student to Roster Form */}
      <form
        onSubmit={handleAddStudent}
        className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center gap-2 text-base font-bold text-slate-900">
          <UserPlus className="w-4 h-4 text-sky-600" aria-hidden="true" />
          <span>새 학생 명단 추가</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 items-end">
          <label className="block">
            <span className="block text-xs font-medium text-slate-500 mb-1">학년</span>
            <select
              value={newGrade}
              onChange={(e) => setNewGrade(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-sky-600"
            >
              <option value="4">4학년</option>
              <option value="5">5학년</option>
              <option value="6">6학년</option>
            </select>
          </label>

          <label className="block">
            <span className="block text-xs font-medium text-slate-500 mb-1">반</span>
            <input
              type="text"
              inputMode="numeric"
              maxLength={2}
              value={newClassRoom}
              onChange={(e) => {
                setNewClassRoom(e.target.value.replace(/[^0-9]/g, ''));
                if (rosterError) setRosterError('');
              }}
              placeholder="예: 2"
              className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 tabular-nums focus:outline-none focus:border-sky-600"
            />
          </label>

          <label className="block">
            <span className="block text-xs font-medium text-slate-500 mb-1">번호</span>
            <input
              type="text"
              inputMode="numeric"
              maxLength={2}
              value={newStudentNumber}
              onChange={(e) => {
                setNewStudentNumber(e.target.value.replace(/[^0-9]/g, ''));
                if (rosterError) setRosterError('');
              }}
              placeholder="예: 1"
              className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 tabular-nums focus:outline-none focus:border-sky-600"
            />
          </label>

          <label className="block col-span-2 sm:col-span-1">
            <span className="block text-xs font-medium text-slate-500 mb-1">이름</span>
            <input
              type="text"
              maxLength={20}
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                if (rosterError) setRosterError('');
              }}
              placeholder="예: 김민수"
              className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-sky-600"
            />
          </label>

          <button
            type="submit"
            disabled={rosterBusy}
            className="col-span-2 sm:col-span-1 h-10 inline-flex items-center justify-center gap-1.5 px-4 text-sm font-semibold bg-sky-600 text-white rounded-lg hover:bg-sky-700 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>학생 추가</span>
          </button>
        </div>

        {rosterError && <p className="text-sm font-medium text-rose-700">{rosterError}</p>}
      </form>

      {/* Filter & Roster Activity Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />
            <h3 className="text-base font-bold text-slate-900">
              학생별 활동 현황 및 명단 ({filteredRows.length}명)
            </h3>
          </div>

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
                placeholder="반·번호, 이름 검색..."
                className="pl-9 pr-3 h-9 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 w-52 focus:outline-none focus:border-sky-600"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'all', label: '전체' },
                  { id: 'online', label: '접속중' },
                  { id: 'both', label: '모두 완료' },
                  { id: 'partial', label: '1개 참여' },
                  { id: 'none', label: '미참여' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActivityFilter(tab.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    activityFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-sm font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-sm font-semibold text-slate-600">
                <th className="py-3 px-4 whitespace-nowrap">학년·반</th>
                <th className="py-3 px-4 whitespace-nowrap">번호</th>
                <th className="py-3 px-4 whitespace-nowrap">이름</th>
                <th className="py-3 px-4 whitespace-nowrap">접속 상태</th>
                <th className="py-3 px-4 whitespace-nowrap">체험 현황</th>
                <th className="py-3 px-4 whitespace-nowrap">교사 평가</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">관리</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    조건에 맞는 학생이 없습니다.
                  </td>
                </tr>
              ) : (
                filteredRows.map(
                  ({
                    student: item,
                    studentSubs,
                    livePresence,
                    didNonVictim,
                    didVictim,
                    evaluatedCount,
                  }) => {
                    const isEditing = editingRosterId === item.id;
                    const isConfirmDelete = confirmDeleteRosterId === item.id;

                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 whitespace-nowrap tabular-nums">
                          {isEditing ? (
                            <div className="flex items-center gap-1.5">
                              <select
                                value={editGrade}
                                onChange={(e) => setEditGrade(e.target.value)}
                                className="h-9 px-2 text-sm bg-white border border-slate-300 rounded-md"
                              >
                                <option value="4">4학년</option>
                                <option value="5">5학년</option>
                                <option value="6">6학년</option>
                              </select>
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={2}
                                value={editClassRoom}
                                onChange={(e) =>
                                  setEditClassRoom(e.target.value.replace(/[^0-9]/g, ''))
                                }
                                className="w-12 h-9 px-2 text-sm bg-white border border-slate-300 rounded-md tabular-nums"
                              />
                              <span className="text-xs text-slate-500">반</span>
                            </div>
                          ) : (
                            <span className="font-medium text-slate-800">
                              {item.grade}학년 {item.classRoom}반
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap tabular-nums">
                          {isEditing ? (
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={2}
                              value={editStudentNumber}
                              onChange={(e) =>
                                setEditStudentNumber(e.target.value.replace(/[^0-9]/g, ''))
                              }
                              className="w-14 h-9 px-2 text-sm bg-white border border-slate-300 rounded-md tabular-nums"
                            />
                          ) : (
                            <span className="text-slate-700">{item.studentNumber}번</span>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {isEditing ? (
                            <input
                              type="text"
                              maxLength={20}
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="w-28 h-9 px-2.5 text-sm bg-white border border-slate-300 rounded-md font-medium"
                            />
                          ) : (
                            <span className="font-semibold text-slate-900">{item.name}</span>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {livePresence ? (
                            <div className="space-y-0.5">
                              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                <span>접속중</span>
                              </span>
                              <div className="text-[11px] text-slate-500">
                                {livePresence.activityLabel}
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">미접속</span>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2 text-xs">
                            <span
                              className={`px-2 py-0.5 rounded font-medium ${
                                didNonVictim
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-slate-100 text-slate-400'
                              }`}
                            >
                              비피해자 {didNonVictim ? '완료' : '미참여'}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded font-medium ${
                                didVictim
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-slate-100 text-slate-400'
                              }`}
                            >
                              피해자 {didVictim ? '완료' : '미참여'}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {studentSubs.length === 0 ? (
                            <span className="text-xs text-slate-400">제출 전</span>
                          ) : (
                            <div className="flex items-center gap-2">
                              <span
                                className={`inline-flex items-center gap-1 text-xs font-semibold tabular-nums ${
                                  evaluatedCount === studentSubs.length
                                    ? 'text-emerald-700'
                                    : 'text-amber-700'
                                }`}
                              >
                                {evaluatedCount === studentSubs.length && (
                                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                )}
                                <span>
                                  {evaluatedCount}/{studentSubs.length}건 평가
                                </span>
                              </span>
                              <button
                                type="button"
                                onClick={() => onOpenInEvaluationRoom(studentSubs[0].id)}
                                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-sky-700 bg-sky-50 border border-sky-200 rounded-md hover:bg-sky-100 whitespace-nowrap"
                              >
                                <ClipboardList className="w-3 h-3" aria-hidden="true" />
                                <span>평가실 보기</span>
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={rosterBusy}
                                onClick={async () => {
                                  if (
                                    !editClassRoom.trim() ||
                                    !editStudentNumber.trim() ||
                                    !editName.trim()
                                  ) {
                                    return;
                                  }
                                  setRosterBusy(true);
                                  try {
                                    await onUpdateRosterStudent(item.id, {
                                      grade: editGrade,
                                      classRoom: editClassRoom.trim(),
                                      studentNumber: editStudentNumber.trim(),
                                      name: editName.trim(),
                                    });
                                    setEditingRosterId(null);
                                  } finally {
                                    setRosterBusy(false);
                                  }
                                }}
                                className="px-2.5 py-1 text-xs font-semibold bg-sky-600 text-white rounded-md hover:bg-sky-700"
                              >
                                저장
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingRosterId(null)}
                                className="p-1 text-slate-500 hover:text-slate-800"
                                aria-label="수정 취소"
                              >
                                <X className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </div>
                          ) : isConfirmDelete ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={rosterBusy}
                                onClick={async () => {
                                  setRosterBusy(true);
                                  try {
                                    await onDeleteRosterStudent(item.id);
                                    setConfirmDeleteRosterId(null);
                                  } finally {
                                    setRosterBusy(false);
                                  }
                                }}
                                className="px-2.5 py-1 text-xs font-semibold bg-rose-600 text-white rounded-md hover:bg-rose-700"
                              >
                                삭제 확인
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteRosterId(null)}
                                className="px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                              >
                                취소
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmDeleteRosterId(null);
                                  setEditingRosterId(item.id);
                                  setEditGrade(item.grade);
                                  setEditClassRoom(item.classRoom);
                                  setEditStudentNumber(item.studentNumber);
                                  setEditName(item.name);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200"
                              >
                                <Pencil className="w-3 h-3" aria-hidden="true" />
                                <span>수정</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingRosterId(null);
                                  setConfirmDeleteRosterId(item.id);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-rose-700 bg-rose-50 rounded-md hover:bg-rose-100"
                              >
                                <Trash2 className="w-3 h-3" aria-hidden="true" />
                                <span>삭제</span>
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  }
                )
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
