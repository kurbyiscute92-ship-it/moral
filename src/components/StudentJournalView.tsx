import React from 'react';
import { Award, MessageSquareQuote } from 'lucide-react';
import { SCENARIOS } from '../data/scenarios.ts';
import type { SituationType, StudentProfile, SubmissionRecord } from '../types.ts';

interface StudentJournalViewProps {
  student: StudentProfile;
  submissions: SubmissionRecord[];
  onGoToSimulation: (scenarioId?: string) => void;
}

function getSituationTypeForRecord(rec: SubmissionRecord): SituationType {
  if (rec.situationType) return rec.situationType;
  return rec.role === 'victim' ? 'victim' : 'non_victim';
}

export const StudentJournalView: React.FC<StudentJournalViewProps> = ({
  student,
  submissions,
  onGoToSimulation,
}) => {
  const myRecords = submissions.filter((s) => {
    const sameClassNum =
      s.student.grade.trim() === student.grade.trim() &&
      s.student.classRoom.trim() === student.classRoom.trim() &&
      s.student.studentNumber.trim() === student.studentNumber.trim();
    if (student.classRoom.trim() && student.studentNumber.trim()) {
      if (!sameClassNum) return false;
      const cleanStuName = student.name.trim();
      const cleanRecName = s.student.name.trim();
      const fallback = `${student.classRoom.trim()}반 ${student.studentNumber.trim()}번`;
      if (!cleanStuName || !cleanRecName || cleanRecName === fallback) return true;
      return cleanRecName === cleanStuName;
    }
    return student.name.trim() !== '' && s.student.name.trim() === student.name.trim();
  });

  const completedSituations = new Set(myRecords.map(getSituationTypeForRecord));
  const cleanName = student.name.trim();
  const studentDisplay = `${student.grade}학년 ${student.classRoom}반 ${student.studentNumber}번${
    cleanName ? ` ${cleanName}` : ''
  }`;

  return (
    <section className="space-y-8">
      {/* Summary Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
        <div className="space-y-2">
          <div className="text-sm font-medium text-slate-500">
            {studentDisplay} · 나의 성장 기록
          </div>
          <h2 className="text-2xl font-bold text-slate-900">
            {cleanName
              ? `${student.classRoom}반 ${student.studentNumber}번 ${cleanName} 생각 일지`
              : `${student.classRoom}반 ${student.studentNumber}번 생각 일지`}
          </h2>
          <p className="text-base text-slate-600">
            내가 느낀 감정 변화, 선택한 행동과 이유, 실천 다짐, 선생님 피드백을 모아 볼 수 있어요.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-6 pt-4 md:pt-0 border-t md:border-t-0 md:border-l border-slate-100 md:pl-8 shrink-0">
          <div>
            <div className="text-sm text-slate-500">완료 기록</div>
            <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
              {myRecords.length}건
            </div>
          </div>
          <div>
            <div className="text-sm text-slate-500">체험한 상황</div>
            <div className="text-2xl font-bold text-sky-700 tabular-nums mt-1">
              {completedSituations.size} / 2
            </div>
          </div>
        </div>
      </div>

      {/* 2 Situation Mastery Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          {
            situationType: 'non_victim' as const,
            title: '내가 피해자가 아닌 상황',
            desc: '친구가 놀림받을 때, 나는 어떻게 행동하고 어떤 결과가 나타나는지 체험해요.',
          },
          {
            situationType: 'victim' as const,
            title: '내가 피해자인 상황',
            desc: '단톡방에서 내가 직접 놀림받을 때, 어떻게 대응하고 내 마음을 지키는지 체험해요.',
          },
        ].map((item) => {
          const done = completedSituations.has(item.situationType);
          const matchingScenario = SCENARIOS.find(
            (s) => s.situationType === item.situationType
          );
          return (
            <div
              key={item.situationType}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-bold text-slate-800">{item.title}</span>
                  <span className={done ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                    {done ? '체험 완료' : '체험 전'}
                  </span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
              {!done && matchingScenario && (
                <button
                  type="button"
                  onClick={() => onGoToSimulation(matchingScenario.id)}
                  className="text-sm font-semibold text-sky-700 hover:text-sky-800 text-left"
                >
                  체험하러 가기 →
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Reflection Cards */}
      {myRecords.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
          <Award className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
          <h3 className="text-lg font-bold text-slate-900">
            아직 {studentDisplay}의 기록이 없어요
          </h3>
          <p className="text-base text-slate-500">
            시뮬레이션에서 상황을 체험하고 나의 선택과 성찰을 남겨 보세요.
          </p>
          <button
            type="button"
            onClick={() => onGoToSimulation()}
            className="inline-flex items-center px-4 py-2.5 text-sm font-semibold bg-sky-600 text-white rounded-lg hover:bg-sky-700 transition-colors"
          >
            체험하러 가기
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-slate-900">내가 남긴 선택과 생각</h3>
          <div className="grid grid-cols-1 gap-4">
            {myRecords.map((rec) => {
              const probTexts =
                rec.problemStatementTexts && rec.problemStatementTexts.length > 0
                  ? rec.problemStatementTexts
                  : rec.problemStatementText
                    ? [rec.problemStatementText]
                    : rec.originalHurtfulText
                      ? [rec.originalHurtfulText]
                      : [];
              const probReason = rec.problemReasonText || rec.rewrittenKindText;

              return (
                <article
                  key={rec.id}
                  className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
                      <span className="font-bold text-slate-900 text-base">{rec.scenarioTitle}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-sky-700 font-semibold">{rec.roleLabel}</span>
                    </div>
                    <span className="text-sm text-slate-500 tabular-nums">
                      {new Date(rec.createdAt).toLocaleDateString('ko-KR')}
                    </span>
                  </div>

                  {/* Emotion Before -> After */}
                  {(rec.feltEmotions.length > 0 || (rec.afterEmotions?.length ?? 0) > 0) && (
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                      <div className="text-sm font-semibold text-slate-600">나의 감정 변화</div>
                      <p className="text-sm font-bold text-slate-900">
                        처음: {rec.feltEmotions.join(', ')}
                        {rec.afterEmotions && rec.afterEmotions.length > 0
                          ? ` → 결과 후: ${rec.afterEmotions.join(', ')}`
                          : ''}
                      </p>
                      {rec.emotionChangeReflection && (
                        <p className="text-sm text-slate-700 leading-relaxed">
                          {rec.emotionChangeReflection}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Chosen Action & Reason */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                    <div className="text-sm font-semibold text-slate-600">
                      내가 고른 행동과 이유
                    </div>
                    <p className="text-base font-bold text-slate-900">{rec.finalChoiceLabel}</p>
                    {rec.choiceHistory && rec.choiceHistory.length > 0 && (
                      <p className="text-sm text-slate-700">
                        이유: "{rec.choiceHistory[rec.choiceHistory.length - 1].reason}"
                      </p>
                    )}
                  </div>

                  {/* Problem Statements & Reason */}
                  {probTexts.length > 0 && (
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                      <div className="text-sm font-semibold text-slate-600">
                        내가 짚은 문제 발언 ({probTexts.length}개)과 이유
                      </div>
                      <ul className="space-y-1">
                        {probTexts.map((txt, idx) => (
                          <li key={idx} className="text-sm font-semibold text-slate-900">
                            • "{txt}"
                          </li>
                        ))}
                      </ul>
                      {probReason && (
                        <p className="text-sm text-slate-700 leading-relaxed">{probReason}</p>
                      )}
                    </div>
                  )}

                  {/* Post-outcome Reflection */}
                  <div className="space-y-1.5">
                    <div className="text-sm font-semibold text-slate-600">
                      결과를 보고 정리한 내 생각
                      {rec.selectedValues.length > 0 && ` (${rec.selectedValues.join(' · ')})`}
                    </div>
                    <p className="text-base text-slate-800 leading-relaxed">{rec.reflectionText}</p>
                  </div>

                  {/* Action Plan */}
                  {rec.actionPlanText && (
                    <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1">
                      <div className="text-sm font-bold text-emerald-900">
                        사이버 윤리 실천 다짐
                      </div>
                      <p className="text-sm text-slate-800 leading-relaxed">{rec.actionPlanText}</p>
                    </div>
                  )}

                  {rec.teacherFeedback && (
                    <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-200 space-y-1">
                      <div className="flex items-center gap-1.5 text-sm font-bold text-sky-900">
                        <MessageSquareQuote className="w-4 h-4 text-sky-700" aria-hidden="true" />
                        <span>선생님 피드백</span>
                      </div>
                      <p className="text-base text-slate-800 leading-relaxed">{rec.teacherFeedback}</p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
