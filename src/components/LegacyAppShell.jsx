'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useState } from 'react';
import ToastContainer from '@/components/ui/ToastContainer';
import {
  getStoredActiveRole,
  getStoredCurrentUser,
  LOGOUT_EVENT_NAME,
  setStoredActiveRole,
  setStoredCurrentUser,
} from '@/lib/clientSession';

function WorkspaceLoadingFallback() {
  return (
    <div
      className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-background text-foreground"
      role="status"
      aria-live="polite"
    >
      <div className="h-9 w-9 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-600" />
      <p className="text-sm font-semibold">Memuat ruang kerja...</p>
    </div>
  );
}

const KujangAuthOverlay = dynamic(() => import('@/components/auth/KujangAuthOverlay'), {
  ssr: false,
  loading: WorkspaceLoadingFallback,
});
const KaryawanWorkspace = dynamic(() => import('@/components/karyawan/KaryawanWorkspace'), {
  ssr: false,
  loading: WorkspaceLoadingFallback,
});
const ApproverWorkspace = dynamic(() => import('@/components/approver/ApproverWorkspace'), {
  ssr: false,
  loading: WorkspaceLoadingFallback,
});
const SecurityWorkspace = dynamic(() => import('@/components/security/SecurityWorkspace'), {
  ssr: false,
  loading: WorkspaceLoadingFallback,
});
const AdminWorkspace = dynamic(() => import('@/components/admin/AdminWorkspace'), {
  ssr: false,
  loading: WorkspaceLoadingFallback,
});

function normalizeActorRole(rawRole) {
  const role = String(rawRole || '').trim().toLowerCase();
  if (role === 'karyawan2') return 'karyawan2';
  if (role === 'approver') return 'approver';
  if (role === 'approver2') return 'approver2';
  if (role === 'security') return 'security';
  if (role === 'admin') return 'admin';
  return 'karyawan';
}

function detectInitialActorRole(sessionUser) {
  if (typeof window === 'undefined') return 'karyawan';
  try {
    const params = new URLSearchParams(window.location.search);
    const urlRole = params.get('role');
    if (urlRole) return normalizeActorRole(urlRole);
  } catch {}

  const storedRole = getStoredActiveRole();
  if (storedRole) return normalizeActorRole(storedRole);

  const user = sessionUser || getStoredCurrentUser();
  if (user?.roleKey || user?.role) {
    return normalizeActorRole(user.roleKey || user.role);
  }
  return 'karyawan';
}

// [PANDUAN:ENTRY-POINT] Shell aplikasi React murni yang mengelola verifikasi sesi server, autentikasi KUJANG ID, dan peralihan peran.
export default function LegacyAppShell() {
  // 'checking' | 'login' | 'authenticated' | 'error'
  const [authStatus, setAuthStatus] = useState('checking');
  const [activeActorRole, setActiveActorRole] = useState('karyawan');

  const syncInitialAuth = useCallback(async (isCancelled = () => false) => {
    try {
      const storedUser = getStoredCurrentUser();
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'session' }),
        cache: 'no-store',
      });

      if (isCancelled()) return;

      if (res.status === 401 || !res.ok) {
        setStoredCurrentUser(null);
        setStoredActiveRole(null);
        setAuthStatus('login');
        return;
      }

      const json = await res.json().catch(() => null);
      const sessionData = json?.success ? json.data : null;
      const resolvedRole = detectInitialActorRole(
        storedUser || (sessionData ? { roleKey: sessionData.role, nip: sessionData.nip } : null)
      );
      setActiveActorRole(resolvedRole);
      setAuthStatus('authenticated');
    } catch {
      if (isCancelled()) return;
      setAuthStatus('error');
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;

    const handleLogoutEvent = () => {
      if (!cancelled) {
        setAuthStatus('login');
      }
    };
    window.addEventListener(LOGOUT_EVENT_NAME, handleLogoutEvent);

    const runInitialAuth = async () => {
      try {
        const storedUser = getStoredCurrentUser();
        const res = await fetch('/api/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'session' }),
          cache: 'no-store',
        });

        if (cancelled) return;

        if (res.status === 401 || !res.ok) {
          setStoredCurrentUser(null);
          setStoredActiveRole(null);
          setAuthStatus('login');
          return;
        }

        const json = await res.json().catch(() => null);
        const sessionData = json?.success ? json.data : null;
        const resolvedRole = detectInitialActorRole(
          storedUser || (sessionData ? { roleKey: sessionData.role, nip: sessionData.nip } : null)
        );
        setActiveActorRole(resolvedRole);
        setAuthStatus('authenticated');
      } catch {
        if (cancelled) return;
        setAuthStatus('error');
      }
    };

    void runInitialAuth();

    return () => {
      cancelled = true;
      window.removeEventListener(LOGOUT_EVENT_NAME, handleLogoutEvent);
    };
  }, []);

  // [PANDUAN:LOGIN-KE-DASHBOARD] Callback ketika login OTP React selesai, menyimpan sesi client dan mengaktifkan dashboard sesuai peran.
  const handleReactLoginSuccess = useCallback((account) => {
    if (!account) return;
    const role = normalizeActorRole(account.roleKey || account.role || 'karyawan');
    setStoredCurrentUser(account);
    setStoredActiveRole(role);
    setActiveActorRole(role);
    setAuthStatus('authenticated');
  }, []);

  const handleRoleSwitchFromReact = useCallback((nextRole) => {
    const normalized = normalizeActorRole(nextRole);
    setActiveActorRole(normalized);
    setStoredActiveRole(normalized);
  }, []);

  const renderWorkspace = () => {
    if (authStatus !== 'authenticated') return null;

    if (activeActorRole === 'approver' || activeActorRole === 'approver2') {
      return (
        <ApproverWorkspace
          activeRole={activeActorRole}
          onSwitchRole={handleRoleSwitchFromReact}
        />
      );
    }
    if (activeActorRole === 'security') {
      return (
        <SecurityWorkspace
          activeRole={activeActorRole}
          onSwitchRole={handleRoleSwitchFromReact}
        />
      );
    }
    if (activeActorRole === 'admin') {
      return (
        <AdminWorkspace
          activeRole={activeActorRole}
          onSwitchRole={handleRoleSwitchFromReact}
        />
      );
    }
    return (
      <KaryawanWorkspace
        activeRole={activeActorRole}
        onSwitchRole={handleRoleSwitchFromReact}
      />
    );
  };

  return (
    <>
      {/* [PANDUAN:LOGIN-WEB] Overlay autentikasi KUJANG ID yang dimuat on-demand hanya saat authStatus bernilai login */}
      {authStatus === 'login' && (
        <KujangAuthOverlay
          visible
          onLoginSuccess={handleReactLoginSuccess}
        />
      )}
      {authStatus === 'checking' && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-background text-foreground"
          role="status"
          aria-live="polite"
        >
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-600" />
          <p className="text-sm font-semibold">Memeriksa sesi aplikasi...</p>
        </div>
      )}
      {authStatus === 'error' && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-background px-6 text-center text-foreground"
          role="alert"
        >
          <p className="text-base font-semibold">Tidak dapat terhubung ke server untuk memverifikasi sesi.</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Periksa koneksi jaringan Anda lalu coba muat ulang sesi aplikasi.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setAuthStatus('checking');
                void syncInitialAuth();
              }}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Coba Lagi
            </button>
            <button
              type="button"
              onClick={() => {
                setStoredCurrentUser(null);
                setStoredActiveRole(null);
                setAuthStatus('login');
              }}
              className="rounded-lg border border-border px-4 py-2 text-sm font-semibold hover:bg-muted"
            >
              Ke Halaman Login
            </button>
          </div>
        </div>
      )}
      {renderWorkspace()}
      <ToastContainer />
    </>
  );
}
