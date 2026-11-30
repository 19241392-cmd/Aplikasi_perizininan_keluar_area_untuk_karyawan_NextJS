'use client';

import { useEffect } from 'react';
import { LEGACY_BODY_HTML } from '@/lib/legacyBodyHtml';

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
    script.src = src;
    script.async = false;
    script.dataset.kujangSrc = src;
    script.onload = () => resolve();
    script.onerror = (err) => reject(err);
    document.body.appendChild(script);
  });
}

export default function LegacyAppShell() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.__kujangLegacyBootPromise) return;

    window.__kujangLegacyBootPromise = (async () => {
      try {
        for (const src of LEGACY_SCRIPTS) {
          await loadScriptSequential(src);
        }
        if (!window.__kujangDomLoadedDispatched) {
          window.__kujangDomLoadedDispatched = true;
          document.dispatchEvent(new Event('DOMContentLoaded', { bubbles: true, cancelable: true }));
        }
      } catch (err) {
        console.error('[LegacyAppShell] Gagal memuat script:', err);
      }
    })();
  }, []);

  return (
    <div
      id="kujangLegacyRoot"
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: LEGACY_BODY_HTML }}
    />
  );
}
