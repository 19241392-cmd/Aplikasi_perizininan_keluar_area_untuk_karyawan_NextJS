'use client';

import { FileText, Trash2 } from 'lucide-react';
import {
  DataTableOrCards,
  FilterToolbar,
  type TableColumn,
} from '@/components/ui';
import type { AdminTicket, FlattenedAuditEvent } from '@/services/adminHelpers';

export interface AdminAuditTabProps {
  auditEvents: FlattenedAuditEvent[];
  search: string;
  onSearchChange: (value: string) => void;
  auditEventFilter: string;
  onAuditEventFilterChange: (value: string) => void;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpenPdf: () => void;
  onSelectDetail: (ticket: AdminTicket) => void;
  onArchiveAudit: (ticketIds: string[]) => void;
}

// [PANDUAN:AUDIT-TRAIL-ADMIN] Tab Audit Trail & Investigasi Admin K3 dengan filter peristiwa, ekspor PDF, dan arsip log.
export function AdminAuditTab({
  auditEvents,
  search,
  onSearchChange,
  auditEventFilter,
  onAuditEventFilterChange,
  loading,
  error,
  onRetry,
  onOpenPdf,
  onSelectDetail,
  onArchiveAudit,
}: AdminAuditTabProps) {
  const auditColumns: TableColumn<FlattenedAuditEvent>[] = [
    {
      key: 'time',
      header: 'Waktu',
      render: (ev) => <span className="whitespace-nowrap text-xs text-muted-foreground">{ev.time}</span>,
    },
    {
      key: 'ticket',
      header: 'Tiket',
      render: (ev) => (
        <button
          type="button"
          onClick={() => onSelectDetail(ev.ticket)}
          className="font-mono text-xs font-bold text-primary hover:underline"
        >
          #{ev.ticketId}
        </button>
      ),
    },
    {
      key: 'person',
      header: 'Karyawan',
      render: (ev) => (
        <div className="text-xs">
          <p className="font-semibold text-foreground">{ev.applicantName}</p>
          <p className="text-muted-foreground">{ev.applicantNip}</p>
        </div>
      ),
    },
    {
      key: 'event',
      header: 'Peristiwa & Eksekutor',
      render: (ev) => (
        <div className="text-xs">
          <p className="font-semibold text-foreground">{ev.event}</p>
          <p className="text-muted-foreground">Oleh: {ev.by}</p>
        </div>
      ),
    },
    {
      key: 'desc',
      header: 'Keterangan',
      render: (ev) => <p className="max-w-xs text-xs text-muted-foreground">{ev.desc}</p>,
    },
    {
      key: 'archive',
      header: 'Aksi',
      align: 'right',
      render: (ev) => (
        <button
          type="button"
          onClick={() => onArchiveAudit([ev.ticketId])}
          aria-label={`Sembunyikan audit ${ev.ticketId}`}
          className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 dark:border-rose-900/60"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-foreground">Audit Trail & Investigasi</h2>
          <p className="text-xs text-muted-foreground">
            Menampilkan {auditEvents.length} peristiwa kronologi tiket.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenPdf}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground"
        >
          <FileText className="h-3.5 w-3.5" />
          Pratinjau & Unduh PDF Audit
        </button>
      </div>

      <FilterToolbar
        search={search}
        onSearchChange={onSearchChange}
        activePill={auditEventFilter}
        onPillChange={onAuditEventFilterChange}
        pills={[
          { value: 'all', label: 'Semua Peristiwa' },
          { value: 'disetujui', label: 'Persetujuan' },
          { value: 'scan out', label: 'Scan Out' },
          { value: 'tap in', label: 'Tap In' },
          { value: 'darurat', label: 'Darurat' },
          { value: 'perpanjangan', label: 'Perpanjangan' },
        ]}
      />

      <DataTableOrCards
        items={auditEvents}
        getKey={(ev) => ev.uid}
        mode="table"
        loading={loading}
        error={error}
        onRetry={onRetry}
        columns={auditColumns}
        emptyTitle="Tidak ada log audit sesuai filter"
        renderCard={(ev) => (
          <div className="rounded-xl border border-border bg-card p-3.5 text-xs">
            <p className="font-bold text-foreground">
              #{ev.ticketId} — {ev.event}
            </p>
            <p className="mt-1 text-muted-foreground">{ev.time} • Oleh: {ev.by}</p>
            <p className="mt-1 text-foreground">{ev.desc}</p>
          </div>
        )}
      />
    </div>
  );
}
