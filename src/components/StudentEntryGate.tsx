import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, ArrowRight, UserCheck } from 'lucide-react';
import type { StudentProfile } from '../types.ts';

interface StudentEntryGateProps {
  initialStudent: StudentProfile;
  onConfirm: (next: StudentProfile) => void;
  onBackToLanding: () => void;
}

export const StudentEntryGate: React.FC<StudentEntryGateProps> = ({
  initialStudent,
  onConfirm,
  onBackToLanding,
}) => {
  const [grade, setGrade] = useState(initialStudent.grade || '5');
  const [classRoom, setClassRoom] = useState(initialStudent.classRoom || '');
  const [studentNumber, setStudentNumber] = useState(initialStudent.studentNumber || '');
  const [name, setName] = useState(initialStudent.name || '');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanClass = classRoom.trim();
    const cleanNum = studentNumber.trim();
    const cleanName = name.trim();

    if (!cleanClass || !cleanNum || !cleanName) {
      setError('반, 번호, 이름을 모두 적어 주세요.');
      return;
    }

    setError('');
    onConfirm({
      grade,
      classRoom: cleanClass,
      studentNumber: cleanNum,
      name: cleanName,
    });
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24 }}
      className="max-w-md mx-auto py-4 sm:py-10"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6"
      >
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-700">
            <UserCheck className="w-4 h-4" aria-hidden="true" />
            <span>학생 확인</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 leading-snug">
            반, 번호, 이름을 입력해 주세요
          </h1>
          <p className="text-sm text-slate-600">
            학년, 반, 번호, 이름으로 나의 체험 기록이 저장돼요.
          </p>
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <span className="block text-sm font-semibold text-slate-700">학년</span>
            <div className="grid grid-cols-3 gap-2">
              {['4', '5', '6'].map((g) => {
                const active = grade === g;
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGrade(g)}
                    className={`h-10 text-sm font-semibold rounded-xl border transition-colors ${
                      active
                        ? 'bg-sky-50 border-sky-600 text-sky-800'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {g}학년
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="block text-sm font-semibold text-slate-700">
                반 <span className="text-rose-600">*</span>
              </span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={2}
                autoFocus
                value={classRoom}
                onChange={(e) => {
                  setClassRoom(e.target.value.replace(/[^0-9]/g, ''));
                  if (error) setError('');
                }}
                placeholder="예: 2"
                className="w-full h-11 px-3.5 text-base bg-white border border-slate-300 rounded-xl text-slate-900 tabular-nums focus:outline-none focus:border-sky-600"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="block text-sm font-semibold text-slate-700">
                번호 <span className="text-rose-600">*</span>
              </span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={2}
                value={studentNumber}
                onChange={(e) => {
                  setStudentNumber(e.target.value.replace(/[^0-9]/g, ''));
                  if (error) setError('');
                }}
                placeholder="예: 5"
                className="w-full h-11 px-3.5 text-base bg-white border border-slate-300 rounded-xl text-slate-900 tabular-nums focus:outline-none focus:border-sky-600"
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="block text-sm font-semibold text-slate-700">
              이름 <span className="text-rose-600">*</span>
            </span>
            <input
              type="text"
              maxLength={20}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="예: 김민수"
              className="w-full h-11 px-3.5 text-base bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:border-sky-600"
            />
          </label>

          {error && <p className="text-sm font-medium text-rose-700">{error}</p>}
        </div>

        <div className="space-y-3">
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 py-3 px-4 text-base font-semibold bg-sky-600 text-white rounded-xl hover:bg-sky-700 transition-colors"
          >
            <span>체험 시작하기</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onBackToLanding}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>뒤로가기</span>
          </button>
        </div>
      </form>
    </motion.section>
  );
};
