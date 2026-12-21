'use client';

import { useRef, useState } from 'react';
import { FileText, Paperclip, Trash2, Upload } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface AttachmentFileValue {
  name: string;
  dataUrl: string;
}

export interface AttachmentPreviewProps {
  value: AttachmentFileValue | null;
  onChange: (next: AttachmentFileValue | null) => void;
  accept?: string;
  maxSizeBytes?: number;
  label?: string;
  helperText?: string;
  className?: string;
}

// [PANDUAN:TAHAP2-LAMPIRAN] Komponen unggah dan pratinjau dokumen PDF atau foto bukti dengan batas ukuran aman.
export function AttachmentPreview({
  value,
  onChange,
  accept = 'image/*,application/pdf',
  maxSizeBytes = 5 * 1024 * 1024,
  label = 'Lampiran Surat Tugas / Bukti Foto',
  helperText = 'Format JPG, PNG, atau PDF maksimal 5 MB.',
  className,
}: AttachmentPreviewProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState('');

  const handleSelectFile = (file: File | undefined) => {
    setError('');
    if (!file) return;
    if (file.size > maxSizeBytes) {
      const maxMb = (maxSizeBytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, '');
      setError(`Ukuran berkas terlalu besar. Maksimal ${maxMb} MB.`);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange({ name: file.name, dataUrl: reader.result });
      }
    };
    reader.onerror = () => {
      setError('Gagal membaca berkas. Silakan pilih ulang.');
    };
    reader.readAsDataURL(file);
  };

  const isImage = Boolean(value?.dataUrl?.startsWith('data:image/'));

  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground sm:text-sm">{label}</span>
        {value && (
          <button
            type="button"
            onClick={() => {
              onChange(null);
              if (inputRef.current) inputRef.current.value = '';
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:underline dark:text-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Hapus
          </button>
        )}
      </div>

      {!value ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-input bg-secondary/40 px-4 py-4 text-xs font-medium text-muted-foreground transition-colors hover:border-primary hover:bg-secondary/70 hover:text-foreground"
        >
          <Upload className="h-4 w-4 text-primary" />
          <span>Pilih berkas untuk diunggah</span>
        </button>
      ) : (
        <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
          {isImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={value.dataUrl}
              alt={value.name}
              className="h-14 w-14 shrink-0 rounded-lg border border-border object-cover"
            />
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <FileText className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-foreground sm:text-sm">
              {value.name}
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
              <Paperclip className="h-3 w-3" />
              Siap dikirim bersama pengajuan
            </p>
          </div>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="rounded-lg border border-border bg-secondary px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-secondary/80"
          >
            Ganti
          </button>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => handleSelectFile(e.target.files?.[0])}
      />

      {error ? (
        <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
          {error}
        </p>
      ) : (
        <p className="text-[11px] text-muted-foreground">{helperText}</p>
      )}
    </div>
  );
}
