// [PANDUAN:TAHAP6-CLIENT-SESSION] Pengelola sesi sisi browser tanpa bergantung pada skrip global legacy.
import type { PortalUserProfile } from '@/hooks/useKaryawanPortal';

export const USER_STORAGE_KEY = 'kujang_current_user';
export const ACTIVE_ROLE_STORAGE_KEY = 'KUJANG_ACTIVE_ROLE';
export const THEME_STORAGE_KEY = 'kujang_theme';
export const LOGOUT_EVENT_NAME = 'kujang-logout';

/**
 * Membaca profil pengguna aktif dari sessionStorage atau localStorage browser.
 */
export function getStoredCurrentUser(): PortalUserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw =
      window.sessionStorage.getItem(USER_STORAGE_KEY) ||
      window.localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as PortalUserProfile) : null;
  } catch {
    return null;
  }
}

/**
 * Menyimpan atau menghapus profil pengguna aktif di storage browser.
 */
export function setStoredCurrentUser(user: PortalUserProfile | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!user) {
      window.sessionStorage.removeItem(USER_STORAGE_KEY);
      window.localStorage.removeItem(USER_STORAGE_KEY);
      return;
    }
    const serialized = JSON.stringify(user);
    window.sessionStorage.setItem(USER_STORAGE_KEY, serialized);
  } catch {}
}

/**
 * Membaca peran demo/aktif terakhir yang tersimpan di browser.
 */
export function getStoredActiveRole(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return (
      window.sessionStorage.getItem(ACTIVE_ROLE_STORAGE_KEY) ||
      window.localStorage.getItem(ACTIVE_ROLE_STORAGE_KEY)
    );
  } catch {
    return null;
  }
}

/**
 * Menyimpan atau menghapus peran aktif di storage browser.
 */
export function setStoredActiveRole(role: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!role) {
      window.sessionStorage.removeItem(ACTIVE_ROLE_STORAGE_KEY);
      window.localStorage.removeItem(ACTIVE_ROLE_STORAGE_KEY);
      return;
    }
    window.sessionStorage.setItem(ACTIVE_ROLE_STORAGE_KEY, role);
  } catch {}
}

/**
 * Mengakhiri sesi HTTP cookie server dan membersihkan status sesi lokal browser.
 */
export async function performClientLogout(): Promise<void> {
  try {
    await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'logout' }),
      cache: 'no-store',
    });
  } catch {}
  setStoredCurrentUser(null);
  setStoredActiveRole(null);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(LOGOUT_EVENT_NAME));
  }
}
