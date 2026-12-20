'use client';

import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';

export type ConfirmVariant = 'default' | 'danger' | 'warning' | 'success';

const VARIANT_CONFIG: Record<
  ConfirmVariant,
  { iconBg: string; btnClass: string; Icon: typeof Info }
> = {
  default: {
    iconBg: 'bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-300',
    btnClass: 'bg-primary text-primary-foreground hover:opacity-95',
    Icon: Info,
  },
  success: {
    iconBg: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300',
    btnClass: 'bg-emerald-600 text-white hover:bg-emerald-700',
    Icon: CheckCircle2,
  },
  warning: {
    iconBg: 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300',
    btnClass: 'bg-amber-600 text-white hover:bg-amber-700',
    Icon: AlertTriangle,
  },
  danger: {
    iconBg: 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300',
    btnClass: 'bg-destructive text-destructive-foreground hover:opacity-95',
    Icon: AlertTriangle,
  },
};

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description: ReactNode;
  confirmText?: string;
  cancelText?: string;
  hideCancel?: boolean;
  variant?: ConfirmVariant;
  loading?: boolean;
}

// [PANDUAN:TAHAP2-CONFIRM-DIALOG] Dialog konfirmasi & pemberitahuan React pengganti confirm()/alert() native browser.
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmText = 'Konfirmasi',
  cancelText = 'Batal',
  hideCancel = false,
  variant = 'default',
  loading = false,
}: ConfirmDialogProps) {
  const { iconBg, btnClass, Icon } = VARIANT_CONFIG[variant];

  return (
    <ResponsiveModal
      open={open}
      onClose={loading ? () => {} : onClose}
      title={title}
      size="sm"
      closeOnBackdrop={!loading}
      footer={
        <>
          {!hideCancel && (
            <button
              type="button"
              disabled={loading}
              onClick={onClose}
              className="rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-secondary disabled:opacity-50"
            >
              {cancelText}
            </button>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={() => void onConfirm()}
            className={cn(
              'inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold transition-opacity disabled:opacity-60',
              btnClass
            )}
          >
            {loading ? 'Memproses...' : confirmText}
          </button>
        </>
      }
    >
      <div className="flex items-start gap-3.5">
        <div
          className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', iconBg)}
          aria-hidden="true"
        >
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1 text-sm leading-relaxed text-muted-foreground">
          {description}
        </div>
      </div>
    </ResponsiveModal>
  );
}
