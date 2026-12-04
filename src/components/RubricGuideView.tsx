import React from 'react';
import { RUBRIC_CRITERIA } from '../data/rubric.ts';

export const RubricGuideView: React.FC = () => {
  return (
    <section className="space-y-8">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-3">
        <div className="text-sm font-medium text-slate-500">
          초등학교 도덕과 정의적 영역 · 평가용 루브릭
        </div>
        <h2 className="text-2xl font-bold text-slate-900">
          사이버 윤리 판단 근거 및 성찰 평가 기준표 (루브릭)
        </h2>
        <p className="text-base text-slate-600 leading-relaxed max-w-3xl">
          학생이 고른 행동 자체의 옳고 그름만이 아니라, 그 행동을 선택한 이유, 대화 속 문제 발언을
          짚어낸 근거, 그리고 선택 결과를 확인한 뒤 남긴 성찰의 깊이를 교사가 직접 살펴보며 관찰·평가합니다.
        </p>
      </div>

      <div className="space-y-6">
        {RUBRIC_CRITERIA.map((criterion) => (
          <div
            key={criterion.key}
            className="bg-white border border-slate-200 rounded-2xl overflow-hidden"
          >
            <div className="px-6 py-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{criterion.title}</h3>
                <p className="text-sm text-slate-500 mt-0.5">{criterion.subtitle}</p>
              </div>
              <span className="text-sm font-medium text-slate-500 whitespace-nowrap">
                3단계 성취 기준
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-100">
              {criterion.levels.map((lvl) => {
                const levelStyle =
                  lvl.level === '상'
                    ? 'text-emerald-700'
                    : lvl.level === '중'
                      ? 'text-sky-700'
                      : 'text-amber-700';

                return (
                  <div key={lvl.level} className="p-6 space-y-2">
                    <div className={`text-base font-bold ${levelStyle}`}>
                      성취 수준 · {lvl.level}
                    </div>
                    <p className="text-base text-slate-700 leading-relaxed">{lvl.description}</p>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
