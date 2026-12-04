import React, { useState } from 'react';
import { ArrowLeft, Check, Copy, Lock } from 'lucide-react';
import { buildPortalUrl, type PortalMode, type PortalTab } from '../utils/portalMode.ts';

export type AppTab = PortalTab;

interface TopNavProps {
  portalMode: PortalMode;
  studentConfirmed?: boolean;
  teacherAuthenticated?: boolean;
  inStage?: boolean;
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onStartNextMission: () => void;
  onBack?: () => void;
  onGoLanding?: () => void;
  onLockTeacher?: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  portalMode,
  studentConfirmed = true,
  teacherAuthenticated = false,
  inStage = false,
  activeTab,
  onSelectTab,
  onStartNextMission,
  onBack,
  onGoLanding,
  onLockTeacher,
}) => {
  const [copiedRole, setCopiedRole] = useState<'student' | 'teacher' | null>(null);

  const showBackButton =
    Boolean(onBack) &&
    (portalMode === 'teacher' || (portalMode === 'student' && !inStage));

  const navItems: { id: AppTab; label: string }[] =
    portalMode === 'teacher' && teacherAuthenticated
      ? [
          { id: 'teacher', label: '교사용 평가실' },
          { id: 'roster', label: '학생 활동 현황·명단 관리' },
        ]
      : portalMode === 'student' && studentConfirmed
        ? [
            { id: 'simulation', label: '시뮬레이션' },
            { id: 'journal', label: '나의 성장 기록' },
          ]
        : [];

  const handleCopyPortalLink = async (role: 'student' | 'teacher') => {
    const url = buildPortalUrl(role);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedRole(role);
      setTimeout(() => setCopiedRole(null), 2000);
    } catch {
      // ignore clipboard error
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 sm:gap-6">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          {showBackButton && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-semibold text-slate-700 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
              aria-label="뒤로가기"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>뒤로가기</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (portalMode === 'teacher' && teacherAuthenticated) {
                onSelectTab('teacher');
              } else if (portalMode === 'student') {
                onSelectTab('simulation');
              } else if (onGoLanding) {
                onGoLanding();
              }
            }}
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap truncate focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-600"
          >
            {portalMode === 'teacher'
              ? '마음온 배움터 · 교사용'
              : portalMode === 'student'
                ? '마음온 배움터 · 학생용'
                : '마음온 배움터'}
          </button>
        </div>

        {navItems.length > 0 && (
          <nav
            aria-label="주요 메뉴"
            className="hidden md:flex items-center gap-6 text-base font-medium text-slate-600"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-600 ${
                    isActive
                      ? 'text-sky-700 border-sky-600 font-semibold'
                      : 'text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        )}

        <div className="flex items-center gap-2 shrink-0">
          {portalMode === 'teacher' && teacherAuthenticated && (
            <>
              <button
                type="button"
                onClick={() => void handleCopyPortalLink('teacher')}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                {copiedRole === 'teacher' ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                    <span>교사용 링크 복사됨</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" aria-hidden="true" />
                    <span>교사용 링크 복사</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => void handleCopyPortalLink('student')}
                className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-sky-600 rounded-lg hover:bg-sky-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
              >
                {copiedRole === 'student' ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>학생용 링크 복사됨</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" aria-hidden="true" />
                    <span>학생용 링크 복사</span>
                  </>
                )}
              </button>
              {onLockTeacher && (
                <button
                  type="button"
                  onClick={onLockTeacher}
                  className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
                  title="교사용 화면 잠그기"
                >
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">잠금</span>
                </button>
              )}
            </>
          )}

          {portalMode === 'student' && studentConfirmed && !inStage && (
            <button
              type="button"
              onClick={onStartNextMission}
              className="px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-sky-600 rounded-lg hover:bg-sky-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
            >
              체험 시작하기
            </button>
          )}
        </div>
      </div>

      {/* Mobile navigation bar */}
      {navItems.length > 0 && (
        <nav
          aria-label="모바일 메뉴"
          className="md:hidden flex items-center justify-around border-t border-slate-100 px-2 py-2 bg-white text-xs font-medium"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`px-3 py-1.5 rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  isActive ? 'text-sky-700 bg-sky-50 font-semibold' : 'text-slate-600'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
};
