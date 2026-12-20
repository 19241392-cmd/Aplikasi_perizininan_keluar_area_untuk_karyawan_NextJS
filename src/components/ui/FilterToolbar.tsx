'use client';

import type { ReactNode } from 'react';
import { LayoutGrid, List, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ViewMode = 'cards' | 'table';

export interface FilterPillOption {
  value: string;
  label: string;
  count?: number;
}

export interface FilterToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  pills?: FilterPillOption[];
  activePill?: string;
  onPillChange?: (value: string) => void;
  viewMode?: ViewMode;
  onViewModeChange?: (mode: ViewMode) => void;
  filters?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

// [PANDUAN:TAHAP2-FILTER-TOOLBAR] Bilah pencarian, filter status/periode, pengalih mode tampilan, dan tombol aksi.
export function FilterToolbar({
  search,
  onSearchChange,
  searchPlaceholder = 'Cari nama, NIP, tujuan, atau nomor tiket...',
  pills,
  activePill,
  onPillChange,
  viewMode,
  onViewModeChange,
  filters,
  actions,
  className,
}: FilterToolbarProps) {
  return (
    <div className={cn('space-y-3 rounded-xl border border-border bg-card p-3 sm:p-4', className)}>
      <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="w-full rounded-lg border border-input bg-background py-2 pr-9 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Hapus pencarian"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {filters}

          {viewMode && onViewModeChange && (
            <div
              className="inline-flex rounded-lg border border-border bg-secondary p-0.5"
              role="group"
              aria-label="Mode tampilan daftar"
            >
              <button
                type="button"
                onClick={() => onViewModeChange('cards')}
                aria-pressed={viewMode === 'cards'}
                aria-label="Tampilan kartu"
                className={cn(
                  'inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors',
                  viewMode === 'cards'
                    ? 'bg-card text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Kartu</span>
              </button>
              <button
                type="button"
                onClick={() => onViewModeChange('table')}
                aria-pressed={viewMode === 'table'}
                aria-label="Tampilan tabel"
                className={cn(
                  'inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors',
                  viewMode === 'table'
                    ? 'bg-card text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <List className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Tabel</span>
              </button>
            </div>
          )}

          {actions}
        </div>
      </div>

      {pills && pills.length > 0 && onPillChange && (
        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {pills.map((pill) => {
            const isActive = activePill === pill.value;
            return (
              <button
                key={pill.value}
                type="button"
                onClick={() => onPillChange(pill.value)}
                aria-pressed={isActive}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                  isActive
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground'
                )}
              >
                <span>{pill.label}</span>
                {typeof pill.count === 'number' && (
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none',
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-secondary text-secondary-foreground'
                    )}
                  >
                    {pill.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
