'use client';

import { useEffect } from 'react';

// [PANDUAN:ERROR-BOUNDARY] Error boundary App Router Next.js 16 untuk menangani error runtime dengan tombol coba lagi (retry).
export default function Error({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error('[App ErrorBoundary]', error);
  }, [error]);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-background px-6 text-center text-foreground"
      role="alert"
    >
      <p className="text-base font-semibold">Terjadi kesalahan pada aplikasi.</p>
      <p className="max-w-md text-sm text-muted-foreground">
        Silakan coba muat ulang halaman ini. Jika masalah berlanjut, hubungi Administrator.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
      >
        Coba Lagi
      </button>
    </div>
  );
}
