import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Lock } from 'lucide-react';

interface TeacherEntryGateProps {
  onVerified: (token: string) => void;
  onBackToLanding: () => void;
}

const STATIC_PASSCODE_SALT = 'mindon-static-gate-v1:';
const STATIC_PASSCODE_DIGEST =
  '96b496d4efcfce14d21cc6cab4099ac8cd0a07fa1f83f1900891df9b3797e6b2';

async function verifyStaticPasscode(candidate: string): Promise<boolean> {
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    return false;
  }
  const encoded = new TextEncoder().encode(`${STATIC_PASSCODE_SALT}${candidate}`);
  const hashBuffer = await window.crypto.subtle.digest('SHA-256', encoded);
  const hashHex = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return hashHex === STATIC_PASSCODE_DIGEST;
}

export const TeacherEntryGate: React.FC<TeacherEntryGateProps> = ({
  onVerified,
  onBackToLanding,
}) => {
  const [code, setCode] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim();
    if (!trimmed) {
      setError('교사용 코드를 입력해 주세요.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/teacher/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: trimmed }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = (await res.json()) as { token?: string; error?: string };
        if (!res.ok || !data.token) {
          setError(data.error || '교사용 코드가 올바르지 않습니다. 다시 확인해 주세요.');
          return;
        }
        onVerified(data.token);
        return;
      }

      if (res.status === 404 || res.status === 405) {
        const validStatic = await verifyStaticPasscode(trimmed);
        if (validStatic) {
          onVerified('static-teacher-session');
          return;
        }
        setError('교사용 코드가 올바르지 않습니다. 다시 확인해 주세요.');
        return;
      }

      setError('교사용 코드가 올바르지 않습니다. 다시 확인해 주세요.');
    } catch {
      setError('코드 확인 중 연결 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="max-w-md mx-auto py-8 sm:py-14">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6"
      >
        <div className="space-y-2 text-center">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5 text-slate-700" aria-hidden="true" />
          </div>
          <p className="text-xs font-semibold text-slate-500">교사용 평가실 보안 확인</p>
          <h1 className="text-2xl font-bold text-slate-900">교사용 코드를 입력해 주세요</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            학생 성찰 기록 조회, 루브릭 채점 및 학생 명단 관리는 교사용 코드를 올바르게 입력해야 들어갈 수 있습니다.
          </p>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="teacher-passcode-input"
            className="block text-sm font-semibold text-slate-700"
          >
            교사용 코드
          </label>
          <div className="relative">
            <input
              id="teacher-passcode-input"
              type={showCode ? 'text' : 'password'}
              inputMode="numeric"
              autoComplete="off"
              autoFocus
              maxLength={32}
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                if (error) setError('');
              }}
              placeholder="교사용 코드 입력"
              className="w-full h-12 pl-4 pr-11 text-base tracking-widest bg-slate-50 border border-slate-300 rounded-xl text-slate-900 placeholder:tracking-normal placeholder:text-slate-400 focus:outline-none focus:border-sky-600 focus:bg-white"
            />
            <button
              type="button"
              onClick={() => setShowCode((prev) => !prev)}
              aria-label={showCode ? '코드 숨기기' : '코드 보기'}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
            >
              {showCode ? (
                <EyeOff className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Eye className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {error && (
            <p className="text-sm font-medium text-rose-700 pt-1">{error}</p>
          )}
        </div>

        <div className="space-y-3">
          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-semibold bg-slate-900 text-white rounded-xl hover:bg-slate-800 disabled:opacity-50 transition-colors"
          >
            <span>{submitting ? '확인 중...' : '교사용 화면 들어가기'}</span>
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
    </section>
  );
};
