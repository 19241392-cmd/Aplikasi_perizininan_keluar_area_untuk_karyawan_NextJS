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
  const [authVisible, setAuthVisible] = useState(true);
  const pendingAccountRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    window.__kujangSetAuthVisible = (nextVisible) => {
      setAuthVisible(Boolean(nextVisible));
    };

    const syncInitialAuth = async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const urlRole = params.get('role');
        const hasSession = Boolean(
          sessionStorage.getItem('kujang_current_user') || localStorage.getItem('kujang_current_user')
        );
        if (!urlRole && !hasSession) {
          setAuthVisible(true);
          return;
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
              setAuthVisible(true);
              return;
            }
          } catch {
            // Biarkan fallback lokal jika jaringan sedang offline
          }
        }
        setAuthVisible(false);
      } catch {
        setAuthVisible(true);
      }
    };
    const microTimer = setTimeout(syncInitialAuth, 0);

    if (window.__kujangLegacyBootPromise) {
      return () => {
        clearTimeout(microTimer);
        if (window.__kujangSetAuthVisible) {
          delete window.__kujangSetAuthVisible;
        }
      };
    }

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

    return () => {
      clearTimeout(microTimer);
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
    setAuthVisible(false);

    if (typeof window.completeKujangLogin === 'function') {
      window.completeKujangLogin(account);
    } else {
      pendingAccountRef.current = account;
    }
  }, []);

  return (
    <>
      <KujangAuthOverlay visible={authVisible} onLoginSuccess={handleReactLoginSuccess} />
      <div
        id="kujangLegacyRoot"
        suppressHydrationWarning
        style={authVisible ? { visibility: 'hidden', pointerEvents: 'none' } : undefined}
        dangerouslySetInnerHTML={{ __html: LEGACY_BODY_HTML }}
      />
      <ToastContainer />
    </>
  );
}
