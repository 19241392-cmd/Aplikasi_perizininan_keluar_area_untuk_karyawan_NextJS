// [PANDUAN:LOADING-STATE] Tampilan fallback loading global App Router Next.js saat segmen halaman sedang dimuat.
export default function Loading() {
  return (
    <div
      className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-background text-foreground"
      role="status"
      aria-live="polite"
    >
      <div className="h-9 w-9 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-600" />
      <p className="text-sm font-semibold">Memuat aplikasi...</p>
    </div>
  );
}
