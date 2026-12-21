'use client';

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  LayoutDashboard,
  LogIn,
  LogOut,
  QrCode,
  ScanLine,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import {
  ConfirmDialog,
  DataTableOrCards,
  FilterToolbar,
  PermitCard,
  PortalShell,
  QrScannerBox,
  ResponsiveModal,
  StatCard,
  StatGrid,
  StatusBadge,
  type TableColumn,
  type ViewMode,
} from '@/components/ui';
import { TicketDetailModal } from '@/components/karyawan/KaryawanModals';
import { useSecurityPortal } from '@/hooks/useSecurityPortal';
import {
  GATE_LOCATIONS,
  type GateEligibilityResult,
  type SecurityTicket,
} from '@/services/securityHelpers';
import { isFinalStatus } from '@/services/ticketRules';

type SecurityTab = 'dashboard' | 'scanner' | 'pelacakan' | 'riwayat';

// [PANDUAN:TAHAP4-SECURITY-WORKSPACE] Antarmuka React terpadu Desktop dan Mobile untuk Pos Jaga (Pos 1-3).
export default function SecurityWorkspace({
  activeRole,
  onSwitchRole,
}: {
  activeRole: string;
  onSwitchRole: (role: string, kujangId?: string) => void;
}) {
  const portal = useSecurityPortal();

  const [activeTab, setActiveTab] = useState<SecurityTab>('dashboard');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  const [detailTicket, setDetailTicket] = useState<SecurityTicket | null>(null);
  const [scanResult, setScanResult] = useState<{
    ticket: SecurityTicket;
    eligibility: GateEligibilityResult;
  } | null>(null);
  const [archiveIds, setArchiveIds] = useState<string[] | null>(null);

  const { queues } = portal;

  const filteredOutside = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return queues.currentlyOutside;
    return queues.currentlyOutside.filter((t) =>
      `${t.id} ${t.applicantName} ${t.applicantNip} ${t.destination}`.toLowerCase().includes(q)
    );
  }, [queues.currentlyOutside, search]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return queues.gateLogs;
    return queues.gateLogs.filter((t) =>
      `${t.id} ${t.applicantName} ${t.applicantNip} ${t.scanOutGate || ''} ${t.scanInGate || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [queues.gateLogs, search]);

  const outsideColumns: TableColumn<SecurityTicket>[] = [
    {
      key: 'id',
      header: 'Tiket',
      render: (t) => (
        <button
          type="button"
          onClick={() => setDetailTicket(t)}
          className="font-mono text-xs font-bold text-primary hover:underline"
        >
          #{t.id}
        </button>
      ),
    },
    {
      key: 'person',
      header: 'Karyawan',
      render: (t) => (
        <div>
          <p className="font-semibold text-foreground">{t.applicantName}</p>
          <p className="text-xs text-muted-foreground">{t.applicantNip} • {t.department}</p>
        </div>
      ),
    },
    {
      key: 'gate',
      header: 'Keluar & Estimasi Kembali',
      render: (t) => (
        <div className="text-xs">
          <p className="font-medium text-foreground">{t.scanOutTime || '-'}</p>
          <p className="text-muted-foreground">Batas: {t.estimatedReturn || 'Tidak kembali'}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (t) => <StatusBadge status={t.status} size="sm" />,
    },
    {
      key: 'action',
      header: 'Aksi',
      align: 'right',
      render: (t) => (
        <button
          type="button"
          disabled={portal.submitting}
          onClick={() => void portal.executeTapIn(t)}
          className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
        >
          <LogIn className="h-3.5 w-3.5" />
          Tap In Masuk
        </button>
      ),
    },
  ];

  return (
    <PortalShell
      roleLabel="Pos Pengamanan Gerbang"
      actorName={portal.officer.name}
      actorSubtitle={`${portal.officer.nip} • ${portal.selectedGate}`}
      activeRole={activeRole}
      onSwitchRole={onSwitchRole}
      navItems={[
        { key: 'dashboard', label: 'Dashboard Gerbang', mobileLabel: 'Beranda', icon: LayoutDashboard },
        { key: 'scanner', label: 'Pemindai QR', mobileLabel: 'Scan QR', icon: ScanLine },
        {
          key: 'pelacakan',
          label: 'Personel di Luar',
          mobileLabel: 'Di Luar',
          badgeCount: queues.currentlyOutside.length,
          icon: Users,
        },
        { key: 'riwayat', label: 'Riwayat Gerbang', mobileLabel: 'Riwayat', icon: Clock },
      ]}
      activeTab={activeTab}
      onTabChange={(k) => setActiveTab(k as SecurityTab)}
      pageTitle={
        activeTab === 'dashboard'
          ? 'Dashboard Pos Jaga'
          : activeTab === 'scanner'
            ? 'Terminal Pemindai QR'
            : activeTab === 'pelacakan'
              ? 'Karyawan di Luar Area'
              : 'Riwayat Gerbang Pos 1–3'
      }
      notifications={portal.notifications}
      onMarkNotificationsRead={portal.markAllNotificationsRead}
      loading={portal.loading}
      onRefresh={portal.refresh}
      isDark={portal.isDark}
      onToggleTheme={portal.toggleTheme}
      headerExtra={
        <select
          aria-label="Pilih Pos Jaga Aktif"
          value={portal.selectedGate}
          onChange={(e) => portal.setSelectedGate(e.target.value)}
          className="hidden rounded-lg border border-border bg-secondary/70 px-2.5 py-1.5 text-xs font-semibold text-foreground sm:block"
        >
          {GATE_LOCATIONS.map((g) => (
            <option key={g} value={g} className="bg-card">
              {g}
            </option>
          ))}
        </select>
      }
    >
      {activeTab === 'dashboard' && (
        <div className="space-y-5">
          <section className="rounded-2xl bg-gradient-to-br from-[#0f172a] via-[#1e3a8a] to-[#0369a1] p-5 text-white shadow-sm sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {portal.selectedGate} • {portal.officer.name}
                </span>
                <h1 className="mt-2.5 text-xl font-bold sm:text-2xl">
                  Terminal Pengawasan Keluar-Masuk
                </h1>
                <p className="mt-1 text-xs text-sky-100 sm:text-sm">
                  Verifikasi QR Pass karyawan dan pantau personel yang sedang berada di luar kawasan pabrik.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('scanner')}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-slate-900 shadow-xs sm:text-sm"
              >
                <QrCode className="h-4 w-4" />
                Buka Pemindai QR
              </button>
            </div>
          </section>

          {queues.lateOutsideCount > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
              <span className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Peringatan: {queues.lateOutsideCount} personel tercatat terlambat kembali melewati estimasi.
              </span>
              <button
                type="button"
                onClick={() => setActiveTab('pelacakan')}
                className="font-bold underline"
              >
                Lihat Daftar
              </button>
            </div>
          )}

          <StatGrid>
            <StatCard
              label="Siap Keluar (Disetujui)"
              value={queues.readyForExit.length}
              subtitle="Menunggu Scan Out"
              tone="emerald"
              icon={<LogOut className="h-4 w-4" />}
              onClick={() => setActiveTab('scanner')}
            />
            <StatCard
              label="Sedang di Luar Area"
              value={queues.currentlyOutside.length}
              subtitle="Belum Tap In kembali"
              tone="sky"
              icon={<Users className="h-4 w-4" />}
              onClick={() => setActiveTab('pelacakan')}
            />
            <StatCard
              label="Melewati Estimasi"
              value={queues.lateOutsideCount}
              subtitle="Status Terlambat"
              tone="rose"
              icon={<AlertTriangle className="h-4 w-4" />}
              onClick={() => setActiveTab('pelacakan')}
            />
            <StatCard
              label="Log Aktivitas Gerbang"
              value={queues.gateLogs.length}
              subtitle="Scan Out & Tap In"
              tone="indigo"
              icon={<CheckCircle2 className="h-4 w-4" />}
              onClick={() => setActiveTab('riwayat')}
            />
          </StatGrid>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5">
              <h2 className="mb-3 text-sm font-bold text-foreground sm:text-base">
                Antrean Siap Scan Out ({queues.readyForExit.length})
              </h2>
              {queues.readyForExit.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  Belum ada tiket Disetujui yang menunggu Scan Out.
                </p>
              ) : (
                <div className="space-y-3">
                  {queues.readyForExit.slice(0, 4).map((t) => (
                    <PermitCard
                      key={t.id}
                      ticket={t}
                      onOpenDetail={() => setDetailTicket(t)}
                      actions={
                        <button
                          type="button"
                          disabled={portal.submitting}
                          onClick={() => void portal.executeScanOut(t)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          Scan Out ({portal.selectedGate.split(' ').slice(0, 2).join(' ')})
                        </button>
                      }
                    />
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5">
              <h2 className="mb-3 text-sm font-bold text-foreground sm:text-base">
                Personel Sedang di Luar ({queues.currentlyOutside.length})
              </h2>
              {queues.currentlyOutside.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  Tidak ada karyawan di luar area saat ini.
                </p>
              ) : (
                <div className="space-y-3">
                  {queues.currentlyOutside.slice(0, 4).map((t) => (
                    <PermitCard
                      key={t.id}
                      ticket={t}
                      onOpenDetail={() => setDetailTicket(t)}
                      actions={
                        <button
                          type="button"
                          disabled={portal.submitting}
                          onClick={() => void portal.executeTapIn(t)}
                          className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
                        >
                          <LogIn className="h-3.5 w-3.5" />
                          Tap In Masuk
                        </button>
                      }
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {activeTab === 'scanner' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <QrScannerBox
              onScan={(decoded) => {
                const res = portal.verifyScanQuery(decoded);
                if (res) setScanResult(res);
              }}
            />
          </div>

          <aside className="space-y-4">
            <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
              <h3 className="text-sm font-bold text-foreground">Gerbang Aktif</h3>
              <select
                value={portal.selectedGate}
                onChange={(e) => portal.setSelectedGate(e.target.value)}
                className="mt-2 w-full rounded-lg border border-input bg-background px-3 py-2 text-xs font-semibold"
              >
                {GATE_LOCATIONS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
              <p className="mt-2 text-xs text-muted-foreground">
                Petugas aktif: <strong>{portal.officer.name}</strong> ({portal.officer.nip})
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-4 text-xs text-muted-foreground shadow-xs">
              <h3 className="text-sm font-bold text-foreground">SOP Verifikasi Gerbang</h3>
              <ul className="mt-2 space-y-1.5">
                <li>1. Hanya tiket berstatus <strong>Disetujui</strong> yang diizinkan Scan Out.</li>
                <li>2. Tiket Kedaluwarsa atau Izin Darurat Terkunci otomatis ditolak.</li>
                <li>3. Scan ulang / input manual NIP untuk proses Tap In kepulangan.</li>
              </ul>
            </div>
          </aside>
        </div>
      )}

      {activeTab === 'pelacakan' && (
        <div className="space-y-4">
          <FilterToolbar
            search={search}
            onSearchChange={setSearch}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
          />
          <DataTableOrCards
            items={filteredOutside}
            getKey={(t) => t.id}
            mode={viewMode}
            loading={portal.loading}
            error={portal.error}
            onRetry={() => void portal.refresh()}
            columns={outsideColumns}
            emptyTitle="Tidak ada personel di luar area"
            renderCard={(t) => (
              <PermitCard
                ticket={t}
                onOpenDetail={() => setDetailTicket(t)}
                actions={
                  <button
                    type="button"
                    disabled={portal.submitting}
                    onClick={() => void portal.executeTapIn(t)}
                    className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    Tap In Masuk
                  </button>
                }
              />
            )}
          />
        </div>
      )}

      {activeTab === 'riwayat' && (
        <div className="space-y-4">
          <FilterToolbar
            search={search}
            onSearchChange={setSearch}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            activePill={portal.historyGateFilter}
            onPillChange={portal.setHistoryGateFilter}
            pills={[
              { value: 'all', label: 'Semua Pos' },
              { value: 'Pos 1', label: 'Pos 1' },
              { value: 'Pos 2', label: 'Pos 2' },
              { value: 'Pos 3', label: 'Pos 3' },
            ]}
          />

          <DataTableOrCards
            items={filteredLogs}
            getKey={(t) => t.id}
            mode={viewMode}
            loading={portal.loading}
            error={portal.error}
            onRetry={() => void portal.refresh()}
            columns={[
              ...outsideColumns.slice(0, 4),
              {
                key: 'actions',
                header: 'Aksi',
                align: 'right',
                render: (t) => (
                  <div className="inline-flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setDetailTicket(t)}
                      className="rounded-lg border border-border px-2.5 py-1 text-xs font-medium"
                    >
                      Detail
                    </button>
                    {isFinalStatus(t.status) && (
                      <button
                        type="button"
                        onClick={() => setArchiveIds([t.id])}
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
            emptyTitle="Belum ada catatan log gerbang"
            renderCard={(t) => (
              <PermitCard
                ticket={t}
                onOpenDetail={() => setDetailTicket(t)}
                actions={
                  <>
                    {isFinalStatus(t.status) && (
                      <button
                        type="button"
                        onClick={() => setArchiveIds([t.id])}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Arsipkan
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDetailTicket(t)}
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
      )}

      {detailTicket && (
        <TicketDetailModal
          key={`sec-detail-${detailTicket.id}`}
          ticket={detailTicket}
          open={true}
          onClose={() => setDetailTicket(null)}
        />
      )}

      {scanResult && (
        <ResponsiveModal
          open={true}
          onClose={() => setScanResult(null)}
          title={`Hasil Verifikasi #${scanResult.ticket.id}`}
          subtitle={`${scanResult.ticket.applicantName} (${scanResult.ticket.applicantNip})`}
          size="md"
          footer={
            <>
              <button
                type="button"
                onClick={() => setScanResult(null)}
                className="rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium"
              >
                Tutup
              </button>
              {scanResult.eligibility.actionType === 'scan_out' && (
                <button
                  type="button"
                  disabled={portal.submitting}
                  onClick={async () => {
                    const ok = await portal.executeScanOut(scanResult.ticket);
                    if (ok) setScanResult(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white"
                >
                  <LogOut className="h-4 w-4" />
                  Proses Scan Out
                </button>
              )}
              {scanResult.eligibility.actionType === 'tap_in' && (
                <button
                  type="button"
                  disabled={portal.submitting}
                  onClick={async () => {
                    const ok = await portal.executeTapIn(scanResult.ticket);
                    if (ok) setScanResult(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white"
                >
                  <LogIn className="h-4 w-4" />
                  Proses Tap In
                </button>
              )}
            </>
          }
        >
          <div className="space-y-3 text-xs sm:text-sm">
            <div className="flex items-center justify-between">
              <StatusBadge status={scanResult.ticket.status} />
              <span className="font-mono text-xs text-muted-foreground">{portal.selectedGate}</span>
            </div>
            <div className="rounded-xl border border-border bg-secondary/40 p-3">
              <p className="font-semibold text-foreground">{scanResult.eligibility.message}</p>
              <p className="mt-1 text-muted-foreground">
                Tujuan: {scanResult.ticket.destination} • {scanResult.ticket.category}
              </p>
              <p className="mt-1 text-muted-foreground">
                Jadwal: {scanResult.ticket.plannedExit} → {scanResult.ticket.estimatedReturn || 'Tidak kembali'}
              </p>
            </div>
          </div>
        </ResponsiveModal>
      )}

      <ConfirmDialog
        open={Boolean(archiveIds && archiveIds.length > 0)}
        onClose={() => setArchiveIds(null)}
        loading={portal.submitting}
        variant="danger"
        title="Arsipkan Log Pos Jaga"
        confirmText="Ya, Arsipkan"
        description="Log gerbang ini akan disembunyikan dari riwayat Pos Jaga tanpa menghapus data audit utama."
        onConfirm={async () => {
          if (!archiveIds) return;
          const ok = await portal.archiveSecurityHistory(archiveIds);
          if (ok) setArchiveIds(null);
        }}
      />
    </PortalShell>
  );
}
