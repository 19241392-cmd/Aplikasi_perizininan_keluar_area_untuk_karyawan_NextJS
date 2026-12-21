'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';

// [PANDUAN:TOAST-UI] Memicu CustomEvent 'kujang-toast' agar notifikasi toast React tampil.
export function emitToast(message, type = 'info') {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('kujang-toast', { detail: { message, type } }));
}

const TOAST_STYLES = {
  success: {
    container: 'border-emerald-200 bg-card text-foreground dark:border-emerald-900/70',
    icon: CheckCircle2,
    iconClass: 'text-emerald-600 dark:text-emerald-400',
  },
  danger: {
    container: 'border-rose-200 bg-card text-foreground dark:border-rose-900/70',
    icon: AlertCircle,
    iconClass: 'text-rose-600 dark:text-rose-400',
  },
  error: {
    container: 'border-rose-200 bg-card text-foreground dark:border-rose-900/70',
    icon: AlertCircle,
    iconClass: 'text-rose-600 dark:text-rose-400',
  },
  warning: {
    container: 'border-amber-200 bg-card text-foreground dark:border-amber-900/70',
    icon: AlertTriangle,
    iconClass: 'text-amber-600 dark:text-amber-400',
  },
  info: {
    container: 'border-border bg-card text-foreground',
    icon: Info,
    iconClass: 'text-sky-600 dark:text-sky-400',
  },
};

// [PANDUAN:TOAST-CONTAINER] Komponen React penampung notifikasi toast dan mendaftarkan window.showToast.
export default function ToastContainer() {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    const handler = (e) => {
      const { message, type = 'info' } = e.detail || {};
      if (!message) return;
      const id = `${Date.now()}-${Math.random()}`;
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    };
    window.addEventListener('kujang-toast', handler);
    window.showToast = emitToast;
    return () => {
      window.removeEventListener('kujang-toast', handler);
    };
  }, []);

  const dismiss = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <div
      id="toastContainer"
      aria-live="polite"
      aria-atomic="true"
      className="fixed bottom-5 right-5 z-[10000] flex max-w-sm flex-col gap-2.5 pointer-events-none max-sm:left-4 max-sm:right-4 max-sm:bottom-20"
    >
      {toasts.map((t) => {
        const cfg = TOAST_STYLES[t.type] || TOAST_STYLES.info;
        const Icon = cfg.icon;
        return (
          <div
            key={t.id}
            role="status"
            className={cn(
              'pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg backdrop-blur-xs transition-all',
              cfg.container
            )}
          >
            <Icon className={cn('mt-0.5 size-4 shrink-0', cfg.iconClass)} aria-hidden="true" />
            <span className="flex-1 leading-snug">{t.message}</span>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Tutup pemberitahuan"
              className="rounded-md p-0.5 text-muted-foreground opacity-70 transition-opacity hover:bg-muted hover:opacity-100 cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
