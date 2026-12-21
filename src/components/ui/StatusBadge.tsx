import type { ReactNode } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldAlert,
  TimerOff,
  XCircle,
  Navigation,
  UserCheck,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export type StatusTone =
  | 'amber'
  | 'emerald'
  | 'sky'
  | 'rose'
  | 'red'
  | 'slate'
  | 'indigo';

export interface StatusStyleMeta {
  tone: StatusTone;
  label: string;
  classes: string;
}

const TONE_CLASSES: Record<StatusTone, string> = {
  amber:
    'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-800/60',
  emerald:
    'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800/60',
  sky:
    'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-200 dark:border-sky-800/60',
  indigo:
    'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-200 dark:border-indigo-800/60',
  rose:
    'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-200 dark:border-rose-800/60',
  red:
    'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/50 dark:text-red-200 dark:border-red-800/60',
  slate:
    'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/70 dark:text-slate-300 dark:border-slate-700',
};

export function resolveStatusMeta(status: string): StatusStyleMeta {
  const s = String(status || '').trim();
  const lower = s.toLowerCase();

  if (lower.includes('darurat')) {
    return { tone: 'red', label: s || 'Otorisasi Darurat', classes: TONE_CLASSES.red };
  }
  if (lower.includes('terlambat') && !lower.startsWith('selesai')) {
    return { tone: 'rose', label: s, classes: TONE_CLASSES.rose };
  }
  if (lower.includes('menunggu verifikasi')) {
    return { tone: 'indigo', label: s, classes: TONE_CLASSES.indigo };
  }
  if (lower.includes('menunggu')) {
    return { tone: 'amber', label: s, classes: TONE_CLASSES.amber };
  }
  if (lower === 'disetujui') {
    return { tone: 'emerald', label: s, classes: TONE_CLASSES.emerald };
  }
  if (lower === 'sedang di luar') {
    return { tone: 'sky', label: s, classes: TONE_CLASSES.sky };
  }
  if (lower.startsWith('selesai')) {
    return { tone: 'emerald', label: s, classes: TONE_CLASSES.emerald };
  }
  if (lower === 'ditolak' || lower === 'dibatalkan') {
    return { tone: 'rose', label: s, classes: TONE_CLASSES.rose };
  }
  if (lower.includes('kedaluwarsa') || lower.includes('kadaluwarsa')) {
    return { tone: 'slate', label: s, classes: TONE_CLASSES.slate };
  }

  return { tone: 'slate', label: s || 'Tidak Diketahui', classes: TONE_CLASSES.slate };
}

function renderStatusIcon(status: string): ReactNode {
  const lower = String(status || '').toLowerCase();
  const iconProps = { className: 'h-3.5 w-3.5 shrink-0', 'aria-hidden': true as const };

  if (lower.includes('darurat')) return <ShieldAlert {...iconProps} />;
  if (lower.includes('terlambat')) return <AlertTriangle {...iconProps} />;
  if (lower.includes('menunggu verifikasi')) return <UserCheck {...iconProps} />;
  if (lower.includes('menunggu')) return <Clock {...iconProps} />;
  if (lower === 'sedang di luar') return <Navigation {...iconProps} />;
  if (lower === 'disetujui' || lower.startsWith('selesai')) return <CheckCircle2 {...iconProps} />;
  if (lower === 'ditolak' || lower === 'dibatalkan') return <XCircle {...iconProps} />;
  if (lower.includes('kedaluwarsa') || lower.includes('kadaluwarsa')) return <TimerOff {...iconProps} />;
  return <Clock {...iconProps} />;
}

export interface StatusBadgeProps {
  status: string;
  size?: 'sm' | 'md';
  showIcon?: boolean;
  className?: string;
}

// [PANDUAN:TAHAP2-STATUS-BADGE] Komponen lencana status tiket standar yang adaptif tema terang/gelap.
export function StatusBadge({
  status,
  size = 'md',
  showIcon = true,
  className,
}: StatusBadgeProps) {
  const meta = resolveStatusMeta(status);

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap leading-none',
        size === 'sm' ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1 text-xs',
        meta.classes,
        className
      )}
    >
      {showIcon && renderStatusIcon(status)}
      <span>{meta.label}</span>
    </span>
  );
}
