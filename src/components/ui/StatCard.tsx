import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type StatTone = 'emerald' | 'amber' | 'sky' | 'rose' | 'indigo' | 'slate';

const ACCENT_MAP: Record<StatTone, string> = {
  emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  amber: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  sky: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  rose: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  indigo: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  slate: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

export interface StatCardProps {
  label: string;
  value: string | number;
  subtitle?: string;
  icon?: ReactNode;
  tone?: StatTone;
  active?: boolean;
  onClick?: () => void;
  className?: string;
}

// [PANDUAN:TAHAP2-STAT-CARD] Kartu statistik ringkas responsif untuk seluruh dashboard peran.
export function StatCard({
  label,
  value,
  subtitle,
  icon,
  tone = 'emerald',
  active = false,
  onClick,
  className,
}: StatCardProps) {
  const interactive = typeof onClick === 'function';
  const Tag = interactive ? 'button' : 'div';

  return (
    <Tag
      {...(interactive ? { type: 'button' as const, onClick } : {})}
      className={cn(
        'w-full rounded-xl border border-border bg-card p-3.5 sm:p-4 text-left text-card-foreground shadow-xs transition-all',
        interactive && 'cursor-pointer hover:border-primary/50 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        active && 'border-primary ring-2 ring-primary/20',
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium text-muted-foreground">{label}</p>
          <p className="mt-1 text-xl font-bold tracking-tight sm:text-2xl">{value}</p>
          {subtitle && (
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{subtitle}</p>
          )}
        </div>
        {icon && (
          <div
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
              ACCENT_MAP[tone]
            )}
            aria-hidden="true"
          >
            {icon}
          </div>
        )}
      </div>
    </Tag>
  );
}

export function StatGrid({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4', className)}>
      {children}
    </div>
  );
}
