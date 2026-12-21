'use client';

import { FileSpreadsheet, FileText } from 'lucide-react';
import {
  DataTableOrCards,
  FilterToolbar,
  PermitCard,
  type TableColumn,
  type ViewMode,
} from '@/components/ui';
import type { AdminTicket } from '@/services/adminHelpers';

export interface AdminReportTabProps {
  reportTickets: AdminTicket[];
  search: string;
  onSearchChange: (value: string) => void;
  reportStatusFilter: string;
  onReportStatusFilterChange: (value: string) => void;
  reportCategoryFilter: string;
  onReportCategoryFilterChange: (value: string) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  ticketColumns: TableColumn<AdminTicket>[];
  onExportExcel: () => void;
  onOpenPdf: () => void;
  onSelectDetail: (ticket: AdminTicket) => void;
}

// [PANDUAN:LAPORAN-K3-ADMIN] Tab Laporan & Rekapitulasi Data K3 dengan filter status/kategori dan ekspor Excel (.xlsx) / PDF.
export function AdminReportTab({
  reportTickets,
  search,
  onSearchChange,
  reportStatusFilter,
  onReportStatusFilterChange,
  reportCategoryFilter,
  onReportCategoryFilterChange,
  viewMode,
  onViewModeChange,
  loading,
  error,
  onRetry,
  ticketColumns,
  onExportExcel,
  onOpenPdf,
  onSelectDetail,
}: AdminReportTabProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-foreground">Laporan & Rekapitulasi Data K3</h2>
          <p className="text-xs text-muted-foreground">
            Menampilkan {reportTickets.length} data perizinan siap ekspor.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onExportExcel}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Ekspor Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={onOpenPdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground"
          >
            <FileText className="h-4 w-4" />
            Pratinjau & Unduh PDF Resmi
          </button>
        </div>
      </div>

      <FilterToolbar
        search={search}
        onSearchChange={onSearchChange}
        viewMode={viewMode}
        onViewModeChange={onViewModeChange}
        activePill={reportStatusFilter}
        onPillChange={onReportStatusFilterChange}
        pills={[
          { value: 'final', label: 'Status Final' },
          { value: 'all', label: 'Semua Status' },
          { value: 'Selesai', label: 'Selesai' },
          { value: 'Ditolak', label: 'Ditolak' },
          { value: 'Kedaluwarsa', label: 'Kedaluwarsa' },
        ]}
        filters={
          <select
            aria-label="Filter Kategori Laporan"
            value={reportCategoryFilter}
            onChange={(e) => onReportCategoryFilterChange(e.target.value)}
            className="rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs font-medium"
          >
            <option value="all">Semua Kategori</option>
            <option value="Dinas Kantor">Dinas Kantor</option>
            <option value="Urusan Pribadi">Urusan Pribadi</option>
            <option value="darurat">Izin Darurat</option>
          </select>
        }
      />

      <DataTableOrCards
        items={reportTickets}
        getKey={(t) => t.id}
        mode={viewMode}
        loading={loading}
        error={error}
        onRetry={onRetry}
        columns={ticketColumns}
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
