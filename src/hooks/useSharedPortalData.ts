'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { PortalNotificationItem, PortalUserProfile } from '@/hooks/useKaryawanPortal';
import type { EmployeeTicket } from '@/services/karyawanHelpers';
import { THEME_STORAGE_KEY } from '@/lib/clientSession';

const POLL_INTERVAL_MS = 8000;

// [PANDUAN:TAHAP6-SHARED-DATA] Hook sinkronisasi data portal React tanpa bergantung ke variabel global legacy.
export function useSharedPortalData() {
  const [tickets, setTickets] = useState<EmployeeTicket[]>([]);
  const [users, setUsers] = useState<PortalUserProfile[]>([]);
  const [notifications, setNotifications] = useState<PortalNotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDark, setIsDark] = useState(false);
  const mountedRef = useRef(true);
  const syncingRef = useRef(false);

  const syncFromApi = useCallback(async (silent = false) => {
    if (syncingRef.current && silent) return;
    syncingRef.current = true;
    if (!silent) setLoading(true);
    setError(null);
    try {
      const [ticketsRes, usersRes, notifsRes] = await Promise.all([
        fetch('/api/tickets?limit=150', { cache: 'no-store' }),
        fetch('/api/users', { cache: 'no-store' }),
        fetch('/api/notifications?limit=40', { cache: 'no-store' }),
      ]);

      if (!mountedRef.current) return;

      if (ticketsRes.ok) {
        const json = await ticketsRes.json();
        if (json?.success && Array.isArray(json.data)) {
          setTickets(json.data);
        }
      } else if (ticketsRes.status >= 500) {
        setError('Server sedang sibuk memuat data tiket.');
      }

      if (usersRes.ok) {
        const uJson = await usersRes.json();
        if (uJson?.success && Array.isArray(uJson.data)) setUsers(uJson.data);
      }

      if (notifsRes.ok) {
        const nJson = await notifsRes.json();
        if (nJson?.success && Array.isArray(nJson.data)) setNotifications(nJson.data);
      }
    } catch {
      if (!silent) setError('Koneksi ke server terganggu. Menampilkan data tersimpan.');
    } finally {
      syncingRef.current = false;
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const initTimer = window.setTimeout(() => {
      if (!mountedRef.current) return;
      try {
        setIsDark(document.documentElement.classList.contains('theme-dark'));
      } catch {}
      void syncFromApi(false);
    }, 0);

    const timer = window.setInterval(() => {
      if (!document.hidden) void syncFromApi(true);
    }, POLL_INTERVAL_MS);

    const handleVisibleOrFocus = () => {
      if (!document.hidden) void syncFromApi(true);
    };
    document.addEventListener('visibilitychange', handleVisibleOrFocus);
    window.addEventListener('focus', handleVisibleOrFocus);

    return () => {
      mountedRef.current = false;
      window.clearTimeout(initTimer);
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibleOrFocus);
      window.removeEventListener('focus', handleVisibleOrFocus);
    };
  }, [syncFromApi]);

  const toggleTheme = useCallback(() => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    try {
      document.documentElement.classList.toggle('theme-dark', nextDark);
      document.body?.classList.toggle('theme-dark', nextDark);
      localStorage.setItem(THEME_STORAGE_KEY, nextDark ? 'dark' : 'light');
    } catch {}
  }, [isDark]);

  const markNotificationsRead = useCallback(async (role: string, nip: string) => {
    try {
      await fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'mark_all_read', role, nip }),
      });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {}
  }, []);

  return {
    tickets,
    setTickets,
    users,
    notifications,
    loading,
    error,
    isDark,
    toggleTheme,
    refresh: () => syncFromApi(false),
    syncSilent: () => syncFromApi(true),
    markNotificationsRead,
  };
}
