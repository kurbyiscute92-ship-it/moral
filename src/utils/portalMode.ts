export type PortalRole = 'student' | 'teacher';
export type PortalMode = 'landing' | PortalRole;

export type StudentTab = 'simulation' | 'journal';
export type TeacherTab = 'teacher' | 'roster';
export type PortalTab = StudentTab | TeacherTab;

export function detectPortalMode(): PortalMode {
  if (typeof window === 'undefined') return 'landing';

  const params = new URLSearchParams(window.location.search);
  const roleParam = (params.get('role') || params.get('mode') || '').toLowerCase();
  if (roleParam === 'teacher') return 'teacher';
  if (roleParam === 'student') return 'student';

  const hash = window.location.hash.toLowerCase();
  if (hash.startsWith('#/teacher') || hash === '#teacher') return 'teacher';
  if (hash.startsWith('#/student') || hash === '#student') return 'student';

  const pathname = window.location.pathname.toLowerCase().replace(/\/+$/, '');
  if (pathname.endsWith('/teacher')) return 'teacher';
  if (pathname.endsWith('/student')) return 'student';

  return 'landing';
}

export function buildPortalUrl(mode: PortalRole): string {
  if (typeof window === 'undefined') return `?role=${mode}`;
  const url = new URL(window.location.href);
  url.hash = '';
  url.search = `?role=${mode}`;
  return url.toString();
}

export function getDefaultTabForMode(mode: PortalMode): PortalTab {
  return mode === 'teacher' ? 'teacher' : 'simulation';
}

export function normalizeTabForMode(tab: PortalTab | undefined, mode: PortalMode): PortalTab {
  if (mode === 'teacher') {
    return tab === 'teacher' || tab === 'roster' ? tab : 'teacher';
  }
  return tab === 'simulation' || tab === 'journal' ? tab : 'simulation';
}
