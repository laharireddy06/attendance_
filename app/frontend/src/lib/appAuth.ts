export type AppUserRole = 'student' | 'teacher';

export interface AppUser {
  email: string;
  role: AppUserRole;
}

const STORAGE_KEY = 'smartattend_app_user';

export function getStoredAppUser(): AppUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value ? (JSON.parse(value) as AppUser) : null;
  } catch {
    return null;
  }
}

export function setStoredAppUser(user: AppUser) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
}

export function clearStoredAppUser() {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(STORAGE_KEY);
}
