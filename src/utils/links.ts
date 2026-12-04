export type AppMode = 'student' | 'teacher';

export function detectAppMode(): AppMode {
  if (typeof window === 'undefined') return 'student';

  const params = new URLSearchParams(window.location.search);
  const modeParam = params.get('mode');
  if (modeParam === 'teacher') return 'teacher';
  if (modeParam === 'student') return 'student';

  const hash = window.location.hash.toLowerCase();
  if (hash.startsWith('#/teacher') || hash === '#teacher') return 'teacher';
  if (hash.startsWith('#/student') || hash === '#student') return 'student';

  const path = window.location.pathname.toLowerCase();
  if (path.endsWith('/teacher') || path.endsWith('/teacher/')) return 'teacher';

  return 'student';
}

export function getModeUrl(mode: AppMode): string {
  if (typeof window === 'undefined') return `?mode=${mode}`;
  const url = new URL(window.location.href);
  url.searchParams.set('mode', mode);
  url.hash = '';
  return url.toString();
}
