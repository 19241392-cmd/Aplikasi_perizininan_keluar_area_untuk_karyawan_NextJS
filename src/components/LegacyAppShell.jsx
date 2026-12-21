'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { LEGACY_BODY_HTML } from '@/lib/legacyBodyHtml';
import KujangAuthOverlay from '@/components/auth/KujangAuthOverlay';
import ToastContainer from '@/components/ui/ToastContainer';

const LEGACY_SCRIPTS = [
  '/qrcode.min.js',
  '/html5-qrcode.min.js',
  '/html2pdf.bundle.min.js',
  '/xlsx.full.min.js',
  '/legacy/js/data/mockData.js',
  '/legacy/js/data/syncApi.js',
  '/legacy/js/data/authData.js',
  '/legacy/js/modules/auth.js',
  '/legacy/js/modules/notifications.js',
  '/legacy/js/modules/ui.js',
  '/legacy/js/modules/scheduler.js',
  '/legacy/js/modules/navigation.js',
  '/legacy/js/modules/karyawan.js',
  '/legacy/js/modules/approver.js',
  '/legacy/js/modules/security.js',
  '/legacy/js/modules/admin.js',
  '/legacy/js/modules/charts.js',
  '/legacy/js/modules/emergency.js',
  '/legacy/js/modules/modals.js',
  '/legacy/js/modules/mobile_karyawan.js',
  '/legacy/js/modules/mobile_atasan.js',
  '/legacy/js/modules/mobile_security.js',
  '/legacy/js/modules/mobile_app.js',
  '/legacy/js/modules/export_pdf.js',
  '/legacy/js/app.js',
  '/legacy/js/modules/motion.js',
];

function loadScriptSequential(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[data-kujang-src="${src}"]`);
    if (existing) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = src.startsWith('/legacy/') ? `${src}?v=20261217-1` : src;
    script.async = false;
    script.dataset.kujangSrc = src;
    script.onload = () => resolve();
    script.onerror = (err) => reject(err);
    document.body.appendChild(script);
  });
}

export default function LegacyAppShell() {
  // 'checking' | 'login' | 'ready'
  const [shellState, setShellState] = useState('checking');
  const pendingAccountRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;
    let bootDone = false;

    window.__kujangSetAuthVisible = (nextVisible) => {
      if (cancelled || !bootDone) return;
      setShellState(nextVisible ? 'login' : 'ready');
    };

    const bootLegacyScripts = async () => {
      if (!window.__kujangLegacyBootPromise) {
        window.__kujangLegacyBootPromise = (async () => {
          try {
            for (const src of LEGACY_SCRIPTS) {
              await loadScriptSequential(src);
            }
            if (!window.__kujangDomLoadedDispatched) {
              window.__kujangDomLoadedDispatched = true;
              document.dispatchEvent(new Event('DOMContentLoaded', { bubbles: true, cancelable: true }));
            }
            if (pendingAccountRef.current && typeof window.completeKujangLogin === 'function') {
              const acc = pendingAccountRef.current;
              pendingAccountRef.current = null;
              window.completeKujangLogin(acc);
            }
          } catch (err) {
            console.error('[LegacyAppShell] Gagal memuat script:', err);
          }
        })();
      }
      await window.__kujangLegacyBootPromise;
    };

    const checkSessionValid = async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const urlRole = params.get('role');
        const hasSession = Boolean(
          sessionStorage.getItem('kujang_current_user') || localStorage.getItem('kujang_current_user')
        );
        if (!urlRole && !hasSession) {
          return false;
        }
        if (hasSession) {
          try {
            const res = await fetch('/api/users', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'session' }),
              cache: 'no-store',
            });
            if (res.status === 401) {
              localStorage.removeItem('kujang_current_user');
              sessionStorage.removeItem('kujang_current_user');
              if (typeof window.setKujangCurrentUser === 'function') {
                window.setKujangCurrentUser(null);
              }
              return false;
            }
          } catch {
            // Biarkan fallback lokal jika jaringan sedang offline
          }
        }
        return true;
      } catch {
        return false;
      }
    };

    const runBoot = async () => {
      // Tunggu pengecekan sesi DAN seluruh script legacy selesai merender role yang benar
      const [isAuthenticated] = await Promise.all([checkSessionValid(), bootLegacyScripts()]);
      if (cancelled) return;

      if (!isAuthenticated) {
        bootDone = true;
        setShellState('login');
        return;
      }

      // Beri jeda singkat agar DOM role (desktop/mobile) selesai berpindah sebelum layar dibuka
      await new Promise((resolve) => setTimeout(resolve, 120));
      if (!cancelled) {
        bootDone = true;
        setShellState('ready');
      }
    };

    void runBoot();

    return () => {
      cancelled = true;
      if (window.__kujangSetAuthVisible) {
        delete window.__kujangSetAuthVisible;
      }
    };
  }, []);

  const handleReactLoginSuccess = useCallback((account) => {
    if (!account) return;
    try {
      sessionStorage.setItem('kujang_current_user', JSON.stringify(account));
    } catch {}
    setShellState('ready');

    if (typeof window.completeKujangLogin === 'function') {
      window.completeKujangLogin(account);
    } else {
      pendingAccountRef.current = account;
    }
  }, []);

  const hideLegacyRoot = shellState !== 'ready';

  return (
    <>
      {shellState === 'checking' && (
        <div
          id="kujangBootLoader"
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99999,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '14px',
            background: 'var(--bg-body, #f8fafc)',
            color: 'var(--text-primary, #0f172a)',
            fontFamily: 'var(--font-inter), Inter, system-ui, sans-serif',
          }}
        >
          <style>{`@keyframes kujangBootSpin { to { transform: rotate(360deg); } }`}</style>
          <img
            src="/pupuk-kujang-cikampek-seeklogo.png"
            alt="PT Pupuk Kujang"
            style={{ width: '56px', height: '56px', objectFit: 'contain' }}
          />
          <div
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '999px',
              border: '3.5px solid rgba(5, 150, 105, 0.2)',
              borderTopColor: '#059669',
              animation: 'kujangBootSpin 0.8s linear infinite',
            }}
          />
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '0.95rem', fontWeight: 700, letterSpacing: '-0.01em' }}>
              Memuat halaman...
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted, #64748b)', marginTop: '3px' }}>
              Memverifikasi sesi &amp; menyiapkan ruang kerja
            </div>
          </div>
        </div>
      )}
      <KujangAuthOverlay visible={shellState === 'login'} onLoginSuccess={handleReactLoginSuccess} />
      <div
        id="kujangLegacyRoot"
        suppressHydrationWarning
        style={
          hideLegacyRoot
            ? { visibility: 'hidden', pointerEvents: 'none', opacity: 0, position: 'fixed', inset: 0, overflow: 'hidden' }
            : undefined
        }
        dangerouslySetInnerHTML={{ __html: LEGACY_BODY_HTML }}
      />
      <ToastContainer />
    </>
  );
}
