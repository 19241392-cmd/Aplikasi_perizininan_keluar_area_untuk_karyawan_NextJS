'use client';

import type { ReactNode } from 'react';
import { AlertCircle, Inbox, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface TableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'center' | 'right';
  className?: string;
  render: (row: T) => ReactNode;
}

export interface DataTableOrCardsProps<T> {
  items: T[];
  getKey: (item: T) => string;
  columns: TableColumn<T>[];
  renderCard: (item: T) => ReactNode;
  mode?: 'auto' | 'cards' | 'table';
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  className?: string;
}

// [PANDUAN:TAHAP2-DATA-VIEW] Penyaji data adaptif (tabel desktop + kartu mobile) dilengkapi status loading, kosong, dan error.
export function DataTableOrCards<T>({
  items,
  getKey,
  columns,
  renderCard,
  mode = 'auto',
  loading = false,
  error = null,
  onRetry,
  emptyTitle = 'Belum ada data ditampilkan',
  emptyDescription = 'Ubah kata kunci pencarian atau filter status untuk melihat data lainnya.',
  emptyAction,
  className,
}: DataTableOrCardsProps<T>) {
  if (loading) {
    return (
      <div className={cn('grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3', className)}>
        {[1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-36 animate-pulse rounded-xl border border-border bg-card p-4"
          >
            <div className="h-4 w-1/3 rounded bg-secondary" />
            <div className="mt-3 h-3 w-3/4 rounded bg-secondary" />
            <div className="mt-2 h-3 w-1/2 rounded bg-secondary" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className={cn(
          'flex flex-col items-center justify-center rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-8 text-center dark:border-rose-900/60 dark:bg-rose-950/30',
          className
        )}
      >
        <AlertCircle className="h-8 w-8 text-rose-600 dark:text-rose-400" />
        <p className="mt-2 text-sm font-semibold text-foreground">Gagal memuat data</p>
        <p className="mt-1 max-w-md text-xs text-muted-foreground">{error}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground hover:opacity-95"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Coba Lagi
          </button>
        )}
      </div>
    );
  }

  if (!items || items.length === 0) {
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-4 py-10 text-center',
          className
        )}
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-secondary text-muted-foreground">
          <Inbox className="h-5 w-5" />
        </div>
        <p className="mt-3 text-sm font-semibold text-foreground">{emptyTitle}</p>
        <p className="mt-1 max-w-md text-xs text-muted-foreground">{emptyDescription}</p>
        {emptyAction && <div className="mt-4">{emptyAction}</div>}
      </div>
    );
  }

  const showCardsClass =
    mode === 'cards'
      ? 'grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3'
      : mode === 'table'
        ? 'hidden'
        : 'grid grid-cols-1 gap-3 md:hidden';

  const showTableClass =
    mode === 'table'
      ? 'block'
      : mode === 'cards'
        ? 'hidden'
        : 'hidden md:block';

  return (
    <div className={className}>
      <div className={showCardsClass}>
        {items.map((item) => (
          <div key={getKey(item)}>{renderCard(item)}</div>
        ))}
      </div>

      <div className={cn('overflow-x-auto rounded-xl border border-border bg-card', showTableClass)}>
        <table className="w-full border-collapse text-left text-sm">
          <thead className="border-b border-border bg-secondary/60 text-xs font-semibold text-muted-foreground">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={cn(
                    'px-4 py-3 whitespace-nowrap',
                    col.align === 'center' && 'text-center',
                    col.align === 'right' && 'text-right',
                    col.className
                  )}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.map((item) => (
              <tr
                key={getKey(item)}
                className="transition-colors hover:bg-secondary/35"
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={cn(
                      'px-4 py-3 align-middle text-foreground',
                      col.align === 'center' && 'text-center',
                      col.align === 'right' && 'text-right',
                      col.className
                    )}
                  >
                    {col.render(item)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
