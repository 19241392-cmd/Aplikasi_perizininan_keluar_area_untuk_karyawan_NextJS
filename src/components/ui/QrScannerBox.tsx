'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Camera, CameraOff, ImageUp, Keyboard } from 'lucide-react';
import { loadHtml5QrcodeLib } from '@/lib/lazyVendor';
import { cn } from '@/lib/utils';

export interface QrScannerBoxProps {
  onScan: (decodedText: string) => void;
  manualPlaceholder?: string;
  className?: string;
}

type Html5QrcodeInstance = InstanceType<NonNullable<Window['Html5Qrcode']>>;

// [PANDUAN:TAHAP2-QR-SCANNER] Pemindai QR kamera (lazy-loaded Html5Qrcode) dilengkapi fallback unggah gambar dan input manual.
export function QrScannerBox({
  onScan,
  manualPlaceholder = 'Masukkan nomor tiket (contoh: TK-20261218-001)',
  className,
}: QrScannerBoxProps) {
  const readerId = useId().replace(/:/g, '_');
  const scannerRef = useRef<Html5QrcodeInstance | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const stopCamera = useCallback(async () => {
    const inst = scannerRef.current;
    scannerRef.current = null;
    if (inst) {
      try {
        await inst.stop();
      } catch {
        // Ignore if already stopped
      }
      try {
        inst.clear();
      } catch {
        // Ignore clear errors
      }
    }
    setScanning(false);
  }, []);

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, [stopCamera]);

  const startCamera = async () => {
    setErrorMsg('');
    setBusy(true);
    try {
      const Html5Qrcode = await loadHtml5QrcodeLib();
      await stopCamera();
      const inst = new Html5Qrcode(`qr_reader_${readerId}`);
      scannerRef.current = inst;

      await inst.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 }, aspectRatio: 1 },
        (decodedText) => {
          void stopCamera();
          onScan(decodedText);
        }
      );
      setScanning(true);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Kamera tidak dapat diakses. Pastikan izin kamera diizinkan pada HTTPS.'
      );
      await stopCamera();
    } finally {
      setBusy(false);
    }
  };

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg('');
    setBusy(true);
    try {
      const Html5Qrcode = await loadHtml5QrcodeLib();
      await stopCamera();
      const inst = new Html5Qrcode(`qr_reader_${readerId}`);
      const decoded = await inst.scanFile(file, false);
      try {
        inst.clear();
      } catch {
        // Ignore clear error
      }
      onScan(decoded);
    } catch {
      setErrorMsg('QR Code tidak terbaca pada gambar tersebut. Coba gambar lebih jelas atau input manual.');
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className={cn('space-y-3 rounded-xl border border-border bg-card p-4', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-foreground">Pemindai QR Code</span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => (scanning ? void stopCamera() : void startCamera())}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60',
              scanning
                ? 'bg-rose-600 text-white hover:bg-rose-700'
                : 'bg-primary text-primary-foreground hover:opacity-95'
            )}
          >
            {scanning ? <CameraOff className="h-3.5 w-3.5" /> : <Camera className="h-3.5 w-3.5" />}
            {scanning ? 'Matikan Kamera' : busy ? 'Menyiapkan...' : 'Buka Kamera'}
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground hover:bg-secondary/80 disabled:opacity-60"
          >
            <ImageUp className="h-3.5 w-3.5" />
            Unggah Foto QR
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => void handleFileUpload(e.target.files?.[0])}
          />
        </div>
      </div>

      <div
        id={`qr_reader_${readerId}`}
        className={cn(
          'overflow-hidden rounded-xl border border-dashed border-border bg-slate-950/5 dark:bg-slate-900',
          scanning ? 'min-h-[240px]' : 'flex min-h-[120px] items-center justify-center p-4 text-center text-xs text-muted-foreground'
        )}
      >
        {!scanning && 'Klik "Buka Kamera" untuk memindai QR langsung atau unggah gambar QR.'}
      </div>

      {errorMsg && (
        <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          {errorMsg}
        </p>
      )}

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const clean = manualCode.trim();
          if (clean) {
            onScan(clean);
            setManualCode('');
          }
        }}
      >
        <div className="relative flex-1">
          <Keyboard
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="text"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder={manualPlaceholder}
            aria-label="Input manual kode tiket"
            className="w-full rounded-lg border border-input bg-background py-2 pr-3 pl-9 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 sm:text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={!manualCode.trim()}
          className="rounded-lg border border-border bg-secondary px-3.5 py-2 text-xs font-semibold text-secondary-foreground hover:bg-secondary/80 disabled:opacity-50"
        >
          Verifikasi
        </button>
      </form>
    </div>
  );
}
