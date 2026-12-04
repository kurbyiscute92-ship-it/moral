import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, ClipboardList, Copy, GraduationCap, Link2 } from 'lucide-react';
import { buildPortalUrl, type PortalRole } from '../utils/portalMode.ts';

interface PortalEntryViewProps {
  onEnterRole: (role: PortalRole) => void;
}

export const PortalEntryView: React.FC<PortalEntryViewProps> = ({ onEnterRole }) => {
  const [copiedRole, setCopiedRole] = useState<PortalRole | null>(null);

  const studentUrl = useMemo(() => buildPortalUrl('student'), []);
  const teacherUrl = useMemo(() => buildPortalUrl('teacher'), []);

  const handleCopy = async (role: PortalRole, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedRole(role);
      setTimeout(() => setCopiedRole(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <section className="max-w-4xl mx-auto py-4 sm:py-8 space-y-6">
      <div className="space-y-1.5 text-center">
        <p className="text-xs font-semibold text-sky-700">
          초등 4~6학년 도덕 · 사이버 윤리 체험
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          접속할 화면을 선택해 주세요
        </h1>
        <p className="text-sm text-slate-600">
          학생용 링크와 교사용 링크가 나뉘어 있어 각 목적에 맞게 바로 접속하거나 복사해 공유할 수 있습니다.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Student Link Card */}
        <div className="bg-white border border-sky-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center shrink-0">
                <GraduationCap className="w-5 h-5 text-sky-700" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs font-bold text-sky-700">학생용 링크</div>
                <h2 className="text-lg font-bold text-slate-900">학생 체험 화면</h2>
              </div>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              접속하면 먼저 반·번호·이름을 입력한 뒤, 단톡방 상황을 체험하고 내 생각을 기록합니다.
            </p>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <Link2 className="w-3.5 h-3.5 text-sky-700 shrink-0" aria-hidden="true" />
                <span className="text-xs font-mono text-slate-600 truncate">{studentUrl}</span>
              </div>
              <button
                type="button"
                onClick={() => void handleCopy('student', studentUrl)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-white border border-slate-300 text-slate-700 rounded-md hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                {copiedRole === 'student' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                    <span>복사됨</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>복사</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onEnterRole('student')}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-semibold bg-sky-600 text-white rounded-xl hover:bg-sky-700 transition-colors"
          >
            <span>학생용으로 시작하기</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Teacher Link Card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                <ClipboardList className="w-5 h-5 text-slate-700" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-600">교사용 링크</div>
                <h2 className="text-lg font-bold text-slate-900">교사용 평가실</h2>
              </div>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              교사용 코드를 입력한 뒤 교사용 평가실과 학생 활동 현황·명단 관리 화면에서 성찰 채점과 학급 명단을 관리할 수 있습니다.
            </p>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <Link2 className="w-3.5 h-3.5 text-slate-600 shrink-0" aria-hidden="true" />
                <span className="text-xs font-mono text-slate-600 truncate">{teacherUrl}</span>
              </div>
              <button
                type="button"
                onClick={() => void handleCopy('teacher', teacherUrl)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-white border border-slate-300 text-slate-700 rounded-md hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                {copiedRole === 'teacher' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                    <span>복사됨</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>복사</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onEnterRole('teacher')}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-semibold bg-slate-800 text-white rounded-xl hover:bg-slate-900 transition-colors"
          >
            <span>교사용으로 들어가기</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
};
