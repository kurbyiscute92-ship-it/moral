import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  HeartHandshake,
  MessageSquareHeart,
  Pencil,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import heroClassroomImg from '../assets/images/hero_empathy_classroom_1794986466881.jpg';
import type { Scenario, StudentProfile } from '../types.ts';

interface HeroBannerProps {
  student: StudentProfile;
  scenarios: Scenario[];
  activeScenarioId: string;
  completedScenarioIds: string[];
  onSelectScenario: (id: string) => void;
  onEditStudentInfo: () => void;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({
  student,
  scenarios,
  activeScenarioId,
  completedScenarioIds,
  onSelectScenario,
  onEditStudentInfo,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <section className="space-y-7 max-w-5xl mx-auto">
      {/* Compact Header & Confirmed Student Info */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
          <div className="md:col-span-8 p-6 sm:p-7 flex flex-col justify-between space-y-5">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-sky-700">초등 4~6학년 도덕 · 사이버 윤리 체험</p>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 leading-snug">
                상황을 고르고, 내 선택과 생각을 적어 보아요
              </h1>
              <p className="text-sm sm:text-base text-slate-600">
                대화를 읽고 내 행동을 정한 뒤, 이어지는 결과를 보며 질문에 답해 보세요.
              </p>
            </div>

            {/* Compact Confirmed Student Info Strip */}
            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-800 tabular-nums">
                <UserCheck className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />
                <span>
                  {student.grade}학년 {student.classRoom}반 {student.studentNumber}번
                  {student.name.trim() ? ` · ${student.name.trim()}` : ''}
                </span>
              </div>

              <button
                type="button"
                onClick={onEditStudentInfo}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                <span>학생 정보 바꾸기</span>
              </button>
            </div>
          </div>

          <div className="md:col-span-4 bg-slate-100 relative min-h-[180px]">
            {!imgFailed ? (
              <img
                src={heroClassroomImg}
                alt="교실에서 태블릿으로 함께 이야기를 나누는 학생들"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-sky-50 to-slate-100">
                <HeartHandshake className="w-10 h-10 text-sky-600 mb-2" aria-hidden="true" />
                <p className="text-sm font-semibold text-slate-800">사이버 갈등 상황 체험</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2 Situation Selection Cards */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900">체험할 상황 고르기</h2>
          <p className="text-sm font-medium text-slate-500 tabular-nums">
            완료 {completedScenarioIds.length} / {scenarios.length}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {scenarios.map((sc) => {
            const isActive = sc.id === activeScenarioId;
            const isCompleted = completedScenarioIds.includes(sc.id);
            const isVictim = sc.situationType === 'victim';
            const RoleIcon = isVictim ? ShieldAlert : MessageSquareHeart;

            return (
              <motion.button
                key={sc.id}
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.99 }}
                transition={{ duration: 0.16 }}
                onClick={() => onSelectScenario(sc.id)}
                className={`text-left p-5 rounded-2xl border transition-colors flex flex-col justify-between gap-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
                  isActive
                    ? 'bg-white border-sky-500 shadow-sm'
                    : 'bg-white border-slate-200 hover:border-sky-400'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="font-bold text-sky-700 flex items-center gap-1.5">
                      <RoleIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{sc.perspectiveLabel}</span>
                    </span>
                    {isCompleted && (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold text-xs">
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        <span>완료</span>
                      </span>
                    )}
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 leading-snug">{sc.title}</h3>
                  <p className="text-sm text-slate-600">{sc.summary}</p>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs font-medium pt-3 border-t border-slate-100">
                  <span className="text-slate-500">{sc.platform}</span>
                  <span className="inline-flex items-center gap-1 text-sky-700 font-bold text-sm">
                    <span>들어갈게요</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
