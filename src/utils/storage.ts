export const STORAGE_KEYS = {
  STUDENT: 'mindon_student_profile_v3',
  SUBMISSIONS: 'mindon_submissions_v2',
  ROSTER: 'mindon_roster_v1',
  SIMULATION_DRAFTS: 'mindon_simulation_drafts_v1',
  TEACHER_DRAFTS: 'mindon_teacher_drafts_v1',
  TEACHER_FILTERS: 'mindon_teacher_filters_v1',
  UI_STATE: 'mindon_ui_state_v1',
  STUDENT_SESSION_CONFIRMED: 'mindon_student_confirmed_v1',
} as const;

export function hasStorageKey(key: string): boolean {
  try {
    return localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}

export function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveToStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export function clearAllAppStorage(): void {
  try {
    Object.values(STORAGE_KEYS).forEach((key) => {
      localStorage.removeItem(key);
    });
    sessionStorage.removeItem(STORAGE_KEYS.STUDENT_SESSION_CONFIRMED);
    // Also clean up any legacy keys from earlier versions
    localStorage.removeItem('mindon_student_profile_v1');
    localStorage.removeItem('mindon_student_profile_v2');
    localStorage.removeItem('mindon_submissions_cache_v1');
  } catch {
    // ignore
  }
}
