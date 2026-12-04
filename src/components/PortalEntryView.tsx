import React from 'react';
import { ArrowRight, ClipboardList, GraduationCap } from 'lucide-react';
import type { PortalRole } from '../utils/portalMode.ts';

interface PortalEntryViewProps {
  onEnterRole: (role: PortalRole) => void;
}

export const PortalEntryView: React.FC<PortalEntryViewProps> = ({ onEnterRole }) => {
  return (
    <section className="max-w-4xl mx-auto py-4 sm:py-8 space-y-6">
      <div className="space-y-1.5 text-center">
        <p className="text-xs font-semibold text-sky-700">
          초등 4~6학년 도덕 · 사이버 윤리 체험
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          접속할 화면을 선택해 주세요
        </h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Student Card */}
        <div className="bg-white border border-sky-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center shrink-0">
                <GraduationCap className="w-5 h-5 text-sky-700" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs font-bold text-sky-700">학생용</div>
                <h2 className="text-lg font-bold text-slate-900">학생 체험 화면</h2>
              </div>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              접속하면 먼저 반·번호·이름을 입력한 뒤, 단톡방 상황을 체험하고 내 생각을 기록합니다.
            </p>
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

        {/* Teacher Card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                <ClipboardList className="w-5 h-5 text-slate-700" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-600">교사용</div>
                <h2 className="text-lg font-bold text-slate-900">교사용 평가실</h2>
              </div>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              교사용 코드를 입력한 뒤 교사용 평가실과 학생 활동 현황·명단 관리 화면에서 성찰 채점과 학급 명단을 관리할 수 있습니다.
            </p>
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
