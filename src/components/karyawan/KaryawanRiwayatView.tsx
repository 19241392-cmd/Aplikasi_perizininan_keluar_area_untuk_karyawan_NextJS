'use client';

import { useMemo, useState } from 'react';
import { QrCode, Trash2 } from 'lucide-react';
import {
  ConfirmDialog,
  DataTableOrCards,
  FilterToolbar,
  PermitCard,
  StatusBadge,
  type TableColumn,
  type ViewMode,
} from '@/components/ui';
import {
  filterEmployeeHistoryTickets,
  type EmployeeTicket,
} from '@/services/karyawanHelpers';
import { isFinalStatus } from '@/services/ticketRules';

// [PANDUAN:RIWAYAT-KARYAWAN] Tampilan daftar riwayat izin karyawan dengan pencarian, filter status, QR ulang, dan arsip mandiri.
export function KaryawanRiwayatView({
  nip,
  tickets,
  loading,
  error,
  submitting,
  onRetry,
  onOpenDetail,
  onOpenQr,
  onArchiveTickets,
}: {
  nip: string;
  tickets: EmployeeTicket[];
  loading: boolean;
  error: string | null;
  submitting: boolean;
  onRetry: () => void;
  onOpenDetail: (t: EmployeeTicket) => void;
  onOpenQr: (t: EmployeeTicket) => void;
  onArchiveTickets: (ids: string[]) => Promise<boolean>;
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmArchiveIds, setConfirmArchiveIds] = useState<string[] | null>(null);

  const filtered = useMemo(
    () => filterEmployeeHistoryTickets(tickets, nip, { search, statusFilter }),
    [nip, search, statusFilter, tickets]
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const columns: TableColumn<EmployeeTicket>[] = [
    {
      key: 'select',
      header: 'Pilih',
      render: (row) => (
        <input
          type="checkbox"
          disabled={!isFinalStatus(row.status)}
          checked={selectedIds.includes(row.id)}
          onChange={() => toggleSelect(row.id)}
          aria-label={`Pilih tiket ${row.id}`}
          className="h-4 w-4 rounded border-input accent-primary disabled:opacity-40"
        />
      ),
    },
    {
      key: 'id',
      header: 'No. Tiket',
      render: (row) => (
        <button
          type="button"
          onClick={() => onOpenDetail(row)}
          className="font-mono text-xs font-bold text-primary hover:underline"
        >
          #{row.id}
        </button>
      ),
    },
    {
      key: 'destination',
      header: 'Tujuan & Keperluan',
      render: (row) => (
        <div className="max-w-xs">
          <p className="truncate font-semibold text-foreground">{row.destination}</p>
          <p className="truncate text-xs text-muted-foreground">{row.reason}</p>
        </div>
      ),
    },
    {
      key: 'schedule',
      header: 'Jadwal',
      render: (row) => (
        <div className="text-xs text-muted-foreground">
          <p className="font-medium text-foreground">{row.plannedExit}</p>
          <p>{row.estimatedReturn || 'Tidak kembali'}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} size="sm" />,
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'right',
      render: (row) => (
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onOpenDetail(row)}
            className="rounded-lg border border-border px-2.5 py-1 text-xs font-medium hover:bg-secondary"
          >
            Detail
          </button>
          {row.status === 'Disetujui' && (
            <button
              type="button"
              onClick={() => onOpenQr(row)}
              className="rounded-lg bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground"
            >
              QR
            </button>
          )}
          {isFinalStatus(row.status) && (
            <button
              type="button"
              onClick={() => setConfirmArchiveIds([row.id])}
              aria-label={`Arsipkan tiket ${row.id}`}
              className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 dark:border-rose-900/60"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  const archivableSelected = selectedIds.filter((id) => {
    const t = filtered.find((x) => x.id === id);
    return t && isFinalStatus(t.status);
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-foreground">Riwayat Pengajuan Saya</h2>
          <p className="text-xs text-muted-foreground">
            Menampilkan {filtered.length} pengajuan izin milik Anda.
          </p>
        </div>

        {archivableSelected.length > 0 && (
          <button
            type="button"
            onClick={() => setConfirmArchiveIds(archivableSelected)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Arsipkan Terpilih ({archivableSelected.length})
          </button>
        )}
      </div>

      <FilterToolbar
        search={search}
        onSearchChange={setSearch}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        activePill={statusFilter}
        onPillChange={setStatusFilter}
        pills={[
          { value: 'all', label: 'Semua', count: tickets.length },
          { value: 'active', label: 'Aktif' },
          { value: 'selesai', label: 'Selesai' },
          { value: 'darurat', label: 'Darurat' },
          { value: 'Ditolak', label: 'Ditolak' },
          { value: 'Dibatalkan', label: 'Dibatalkan' },
        ]}
      />

      <DataTableOrCards
        items={filtered}
        getKey={(t) => t.id}
        mode={viewMode}
        loading={loading}
        error={error}
        onRetry={onRetry}
        columns={columns}
        emptyTitle="Belum ada riwayat sesuai filter"
        emptyDescription="Coba bersihkan kata kunci pencarian atau pilih tab filter status 'Semua'."
        renderCard={(t) => (
          <PermitCard
            ticket={{
              id: t.id,
              status: t.status,
              applicantName: t.applicantName,
              applicantNip: t.applicantNip,
              department: t.department,
              destination: t.destination,
              reason: t.reason,
              plannedExit: t.plannedExit,
              estimatedReturn: t.estimatedReturn,
              isEmergency: t.isEmergency,
              isGroupDinas: t.isGroupDinas,
              membersCount: t.members?.length,
              lateMinutes: t.lateMinutes,
            }}
            onOpenDetail={() => onOpenDetail(t)}
            actions={
              <>
                {isFinalStatus(t.status) && (
                  <button
                    type="button"
                    onClick={() => setConfirmArchiveIds([t.id])}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-rose-900/60"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Arsipkan
                  </button>
                )}
                {t.status === 'Disetujui' && (
                  <button
                    type="button"
                    onClick={() => onOpenQr(t)}
                    className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    QR
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenDetail(t)}
                  className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold hover:bg-secondary"
                >
                  Detail
                </button>
              </>
            }
          />
        )}
      />

      <ConfirmDialog
        open={Boolean(confirmArchiveIds && confirmArchiveIds.length > 0)}
        onClose={() => setConfirmArchiveIds(null)}
        loading={submitting}
        variant="danger"
        title="Arsipkan Riwayat Pengajuan"
        confirmText="Ya, Arsipkan"
        description={`Sembunyikan ${confirmArchiveIds?.length || 0} tiket berstatus final dari daftar riwayat Anda? Data audit utama perusahaan tetap tersimpan aman di server.`}
        onConfirm={async () => {
          if (!confirmArchiveIds) return;
          const ok = await onArchiveTickets(confirmArchiveIds);
          if (ok) {
            setSelectedIds((prev) => prev.filter((id) => !confirmArchiveIds.includes(id)));
            setConfirmArchiveIds(null);
          }
        }}
      />
    </div>
  );
}
