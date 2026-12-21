'use client';

import { useEffect, useRef, useState } from 'react';
import { QrCode } from 'lucide-react';
import { loadQrCodeLib } from '@/lib/lazyVendor';
import { cn } from '@/lib/utils';

export interface QrCodeCanvasProps {
  value: string;
  size?: number;
  caption?: string;
  className?: string;
}

// [PANDUAN:TAHAP2-QR-CANVAS] Merender QR Code secara lazy dengan bingkai putih kontras tinggi agar selalu terbaca di dark mode.
export function QrCodeCanvas({
  value,
  size = 200,
  caption,
  className,
}: QrCodeCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    const host = containerRef.current;
    if (!host || !value) {
      setStatus('error');
      setErrorMsg('Data QR tidak tersedia');
      return;
    }

    setStatus('loading');
    setErrorMsg('');
    host.innerHTML = '';

    loadQrCodeLib()
      .then((QRCode) => {
        if (!active || !containerRef.current) return;
        containerRef.current.innerHTML = '';
        new QRCode(containerRef.current, {
          text: value,
          width: size,
          height: size,
          colorDark: '#0f172a',
          colorLight: '#ffffff',
          correctLevel: QRCode.CorrectLevel?.M ?? 0,
        });
        setStatus('ready');
      })
      .catch((err: unknown) => {
        if (!active) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat generator QR');
      });

    return () => {
      active = false;
    };
  }, [value, size]);

  return (
    <div className={cn('inline-flex flex-col items-center', className)}>
      <div
        className="relative flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-3 shadow-xs"
        style={{ minWidth: size + 24, minHeight: size + 24 }}
      >
        <div ref={containerRef} aria-label={caption || 'QR Code Izin Keluar'} />
        {status === 'loading' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-white/95 text-slate-500">
            <QrCode className="h-6 w-6 animate-pulse" />
            <span className="text-[11px] font-medium">Membuat QR...</span>
          </div>
        )}
        {status === 'error' && (
          <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-rose-50 px-3 text-center text-xs font-medium text-rose-700">
            {errorMsg}
          </div>
        )}
      </div>
      {caption && (
        <p className="mt-2 text-center font-mono text-xs font-semibold text-muted-foreground">
          {caption}
        </p>
      )}
    </div>
  );
}
