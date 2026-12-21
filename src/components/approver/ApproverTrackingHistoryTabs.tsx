'use client';

import { Trash2 } from 'lucide-react';
import {
  DataTableOrCards,
  FilterToolbar,
  PermitCard,
  type TableColumn,
  type ViewMode,
} from '@/components/ui';
import type { ApproverTicket } from '@/services/approverHelpers';
import { isFinalStatus } from '@/services/ticketRules';

interface TrackingTabProps {
  items: ApproverTicket[];
  search: string;
  onSearchChange: (value: string) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  columns: TableColumn<ApproverTicket>[];
  onSelectDetail: (ticket: ApproverTicket) => void;
}

// [PANDUAN:PELACAKAN-RIWAYAT-ATASAN] Tab Pelacakan Tim di luar area dan Riwayat Keputusan Atasan beserta aksi arsip.
export function ApproverTrackingTab({
  items,
  search,
  onSearchChange,
  viewMode,
  onViewModeChange,
  loading,
  error,
  onRetry,
  columns,
  onSelectDetail,
}: TrackingTabProps) {
  return (
    <div className="space-y-4">
      <FilterToolbar
        search={search}
        onSearchChange={onSearchChange}
        viewMode={viewMode}
        onViewModeChange={onViewModeChange}
      />
      <DataTableOrCards
        items={items}
        getKey={(t) => t.id}
        mode={viewMode}
        loading={loading}
        error={error}
        onRetry={onRetry}
        columns={columns}
        emptyTitle="Tidak ada personel di luar area"
        renderCard={(t) => (
          <PermitCard
            ticket={t}
            onOpenDetail={() => onSelectDetail(t)}
            actions={
              <button
                type="button"
                onClick={() => onSelectDetail(t)}
                className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold"
              >
                Detail
              </button>
            }
          />
        )}
      />
    </div>
  );
}

interface HistoryTabProps extends TrackingTabProps {
  onArchive: (ticketIds: string[]) => void;
}

export function ApproverHistoryTab({
  items,
  search,
  onSearchChange,
  viewMode,
  onViewModeChange,
  loading,
  error,
  onRetry,
  columns,
  onSelectDetail,
  onArchive,
}: HistoryTabProps) {
  return (
    <div className="space-y-4">
      <FilterToolbar
        search={search}
        onSearchChange={onSearchChange}
        viewMode={viewMode}
        onViewModeChange={onViewModeChange}
      />
      <DataTableOrCards
        items={items}
        getKey={(t) => t.id}
        mode={viewMode}
        loading={loading}
        error={error}
        onRetry={onRetry}
        columns={[
          ...columns.slice(0, 4),
          {
            key: 'actions',
            header: 'Aksi',
            align: 'right',
            render: (t) => (
              <div className="inline-flex gap-1.5">
                <button
                  type="button"
                  onClick={() => onSelectDetail(t)}
                  className="rounded-lg border border-border px-2.5 py-1 text-xs font-medium"
                >
                  Detail
                </button>
                {isFinalStatus(t.status) && (
                  <button
                    type="button"
                    onClick={() => onArchive([t.id])}
                    aria-label={`Arsipkan ${t.id}`}
                    className="rounded-lg border border-rose-200 p-1.5 text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ),
          },
        ]}
        emptyTitle="Belum ada riwayat keputusan"
        renderCard={(t) => (
          <PermitCard
            ticket={t}
            onOpenDetail={() => onSelectDetail(t)}
            actions={
              <>
                {isFinalStatus(t.status) && (
                  <button
                    type="button"
                    onClick={() => onArchive([t.id])}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Arsipkan
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onSelectDetail(t)}
                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold"
                >
                  Detail
                </button>
              </>
            }
          />
        )}
      />
    </div>
  );
}
