'use client';

import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Clock,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  Pencil,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react';
import {
  ConfirmDialog,
  DataTableOrCards,
  FilterToolbar,
  PermitCard,
  PortalShell,
  StatCard,
  StatGrid,
  StatusBadge,
  type TableColumn,
  type ViewMode,
} from '@/components/ui';
import { TicketDetailModal } from '@/components/karyawan/KaryawanModals';
import { AdminPdfPreviewModal, AdminUserModal } from '@/components/admin/AdminModals';
import { AdminDashboardTab } from '@/components/admin/AdminDashboardTab';
import { AdminAuditTab } from '@/components/admin/AdminAuditTab';
import { AdminReportTab } from '@/components/admin/AdminReportTab';
import { AdminUsersTab } from '@/components/admin/AdminUsersTab';
import { useAdminPortal } from '@/hooks/useAdminPortal';
import {
  filterAdminReportTickets,
  filterAdminUsers,
  flattenAuditEvents,
  type AdminTicket,
  type FlattenedAuditEvent,
} from '@/services/adminHelpers';
import type { PortalUserProfile } from '@/hooks/useKaryawanPortal';

type AdminTab = 'dashboard' | 'audit' | 'report' | 'users';

// [PANDUAN:TAHAP5-ADMIN-WORKSPACE] Antarmuka React terpadu Desktop dan Mobile untuk Administrator Pengamanan & K3.
export default function AdminWorkspace({
  activeRole,
  onSwitchRole,
}: {
  activeRole: string;
  onSwitchRole: (role: string, kujangId?: string) => void;
}) {
  const portal = useAdminPortal();

  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [search, setSearch] = useState('');
  const [statusTrackFilter, setStatusTrackFilter] = useState('all');
  const [auditEventFilter, setAuditEventFilter] = useState('all');
  const [reportStatusFilter, setReportStatusFilter] = useState('final');
  const [reportCategoryFilter, setReportCategoryFilter] = useState('all');
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [viewMode, setViewMode] = useState<ViewMode>('table');

  const [detailTicket, setDetailTicket] = useState<AdminTicket | null>(null);
  const [userModalState, setUserModalState] = useState<{
    open: boolean;
    editUser: PortalUserProfile | null;
  }>({ open: false, editUser: null });
  const [pdfModalMode, setPdfModalMode] = useState<'report' | 'audit' | null>(null);
  const [confirmToggleUser, setConfirmToggleUser] = useState<PortalUserProfile | null>(null);
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<PortalUserProfile | null>(null);
  const [archiveAuditIds, setArchiveAuditIds] = useState<string[] | null>(null);

  const { metrics, departmentStats, trafficStats } = portal;

  const approverList = useMemo(
    () =>
      portal.users.filter(
        (u) => u.status === 'Aktif' && (u.roleKey === 'approver' || u.roleKey === 'approver2')
      ),
    [portal.users]
  );

  const filteredTracking = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (portal.tickets as AdminTicket[]).filter((t) => {
      if (statusTrackFilter !== 'all' && t.status !== statusTrackFilter) return false;
      if (!q) return true;
      return `${t.id} ${t.applicantName} ${t.applicantNip} ${t.department} ${t.destination}`
        .toLowerCase()
        .includes(q);
    });
  }, [portal.tickets, search, statusTrackFilter]);

  const auditEvents = useMemo(
    () =>
      flattenAuditEvents(portal.tickets as AdminTicket[], {
        search,
        eventFilter: auditEventFilter,
      }),
    [auditEventFilter, portal.tickets, search]
  );

  const reportTickets = useMemo(
    () =>
      filterAdminReportTickets(portal.tickets as AdminTicket[], {
        search,
        statusFilter: reportStatusFilter,
        categoryFilter: reportCategoryFilter,
      }),
    [portal.tickets, reportCategoryFilter, reportStatusFilter, search]
  );

  const filteredUsers = useMemo(
    () => filterAdminUsers(portal.users, { search, roleFilter: userRoleFilter }),
    [portal.users, search, userRoleFilter]
  );

  const maxTraffic = Math.max(
    1,
    ...trafficStats.map((pt) => Math.max(pt.outCount, pt.inCount))
  );

  const ticketColumns: TableColumn<AdminTicket>[] = [
    {
      key: 'id',
      header: 'No. Tiket',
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
      key: 'applicant',
      header: 'Karyawan & Departemen',
      render: (t) => (
        <div>
          <p className="font-semibold text-foreground">{t.applicantName}</p>
          <p className="text-xs text-muted-foreground">{t.applicantNip} • {t.department}</p>
        </div>
      ),
    },
    {
      key: 'dest',
      header: 'Tujuan & Kategori',
      render: (t) => (
        <div className="text-xs">
          <p className="font-medium text-foreground">{t.destination}</p>
          <p className="text-muted-foreground">{t.category}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (t) => <StatusBadge status={t.status} size="sm" />,
    },
    {
      key: 'act',
      header: 'Aksi',
      align: 'right',
      render: (t) => (
        <button
          type="button"
          onClick={() => setDetailTicket(t)}
          className="rounded-lg border border-border px-2.5 py-1 text-xs font-medium hover:bg-secondary"
        >
          Detail
        </button>
      ),
    },
  ];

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
          onClick={() => setDetailTicket(ev.ticket)}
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
          onClick={() => setArchiveAuditIds([ev.ticketId])}
          aria-label={`Sembunyikan audit ${ev.ticketId}`}
          className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 dark:border-rose-900/60"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      ),
    },
  ];

  const userColumns: TableColumn<PortalUserProfile>[] = [
    {
      key: 'id',
      header: 'KUJANG ID / NIP',
      render: (u) => (
        <div className="text-xs">
          <p className="font-mono font-bold text-primary">{u.kujangId}</p>
          <p className="text-muted-foreground">{u.nip}</p>
        </div>
      ),
    },
    {
      key: 'name',
      header: 'Pengguna',
      render: (u) => (
        <div>
          <p className="font-semibold text-foreground">{u.name}</p>
          <p className="text-xs text-muted-foreground">{u.email}</p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Peran & Departemen',
      render: (u) => (
        <div className="text-xs">
          <p className="font-semibold text-foreground">{u.role}</p>
          <p className="text-muted-foreground">{u.department}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Akses',
      render: (u) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            u.status === 'Aktif'
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
              : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
          }`}
        >
          {u.status || 'Aktif'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'right',
      render: (u) => (
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setUserModalState({ open: true, editUser: u })}
            aria-label={`Edit ${u.name}`}
            className="rounded-lg border border-border p-1.5 text-foreground hover:bg-secondary"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setConfirmToggleUser(u)}
            aria-label={u.status === 'Aktif' ? `Cabut akses ${u.name}` : `Aktifkan ${u.name}`}
            className="rounded-lg border border-amber-200 p-1.5 text-amber-700 hover:bg-amber-50 dark:border-amber-900/60"
          >
            {u.status === 'Aktif' ? <UserX className="h-3.5 w-3.5" /> : <UserCheck className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setConfirmDeleteUser(u)}
            aria-label={`Hapus ${u.name}`}
            className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 dark:border-rose-900/60"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <PortalShell
      roleLabel="Administrator K3 & Keamanan"
      actorName={portal.currentAdmin.name}
      actorSubtitle={`${portal.currentAdmin.nip} • ${portal.currentAdmin.department}`}
      activeRole={activeRole}
      onSwitchRole={onSwitchRole}
      navItems={[
        {
          key: 'dashboard',
          label: 'Monitoring Headcount',
          mobileLabel: 'Pantau',
          badgeCount: metrics.outsideCount,
          icon: LayoutDashboard,
        },
        { key: 'audit', label: 'Audit Trail', mobileLabel: 'Audit', icon: Activity },
        { key: 'report', label: 'Laporan K3', mobileLabel: 'Laporan', icon: FileText },
        { key: 'users', label: 'Hak Akses KUJANG ID', mobileLabel: 'Pengguna', icon: Users },
      ]}
      activeTab={activeTab}
      onTabChange={(k) => {
        setActiveTab(k as AdminTab);
        setSearch('');
      }}
      pageTitle={
        activeTab === 'dashboard'
          ? 'Dashboard Admin K3'
          : activeTab === 'audit'
            ? 'Audit Trail & Investigasi'
            : activeTab === 'report'
              ? 'Laporan & Rekapitulasi K3'
              : 'Manajemen Hak Akses KUJANG ID'
      }
      notifications={portal.notifications}
      onMarkNotificationsRead={portal.markAllNotificationsRead}
      loading={portal.loading}
      onRefresh={portal.refresh}
      isDark={portal.isDark}
      onToggleTheme={portal.toggleTheme}
    >
      {activeTab === 'dashboard' && (
        <div className="space-y-5">
          {/* Calm Corporate Header + Headcount Alert */}
          <section className="rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Pusat Kendali Pengamanan & K3
                </span>
                <h1 className="mt-2 text-xl font-bold text-foreground sm:text-2xl">
                  Muster Roll & Headcount Personel
                </h1>
                <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                  {metrics.outsideCount === 0
                    ? 'Seluruh personel berada di dalam kawasan industri pabrik (Kondisi Normal).'
                    : `${metrics.outsideCount} personel terpantau berada di luar gerbang pabrik saat ini.`}
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-secondary/60 px-6 py-3 text-center">
                <p className="text-[11px] font-semibold text-muted-foreground uppercase">Di Luar Area</p>
                <p className="text-3xl font-extrabold text-primary">{metrics.outsideCount}</p>
              </div>
            </div>
          </section>

          <StatGrid>
            <StatCard
              label="Total Pengajuan"
              value={metrics.total}
              subtitle="Seluruh catatan izin"
              tone="indigo"
              icon={<FileText className="h-4 w-4" />}
            />
            <StatCard
              label="Menunggu Persetujuan"
              value={metrics.pendingCount}
              subtitle="Antrean atasan"
              tone="amber"
              icon={<Clock className="h-4 w-4" />}
            />
            <StatCard
              label="Personel Terlambat"
              value={metrics.overdueCount}
              subtitle="Melewati estimasi kembali"
              tone="rose"
              icon={<AlertTriangle className="h-4 w-4" />}
            />
            <StatCard
              label="Tiket Kedaluwarsa"
              value={metrics.expiredCount}
              subtitle="Hangus sebelum Scan Out"
              tone="slate"
              icon={<BarChart3 className="h-4 w-4" />}
            />
          </StatGrid>

          {/* 2-Column SVG Analytics */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5">
              <h2 className="text-sm font-bold text-foreground">Lalu Lintas Gerbang Per Jam</h2>
              <p className="text-xs text-muted-foreground">Distribusi Scan Out & Tap In kawasan pabrik</p>
              <div className="mt-4 grid grid-cols-7 gap-2 items-end h-36">
                {trafficStats.map((pt) => (
                  <div key={pt.hourLabel} className="flex flex-col items-center gap-1 h-full justify-end">
                    <div className="flex w-full items-end justify-center gap-1 flex-1">
                      <div
                        title={`Keluar: ${pt.outCount}`}
                        className="w-2.5 rounded-t bg-emerald-500 transition-all"
                        style={{ height: `${Math.max(8, Math.round((pt.outCount / maxTraffic) * 100))}%` }}
                      />
                      <div
                        title={`Masuk: ${pt.inCount}`}
                        className="w-2.5 rounded-t bg-sky-500 transition-all"
                        style={{ height: `${Math.max(8, Math.round((pt.inCount / maxTraffic) * 100))}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-medium text-muted-foreground">{pt.hourLabel.slice(0, 2)}</span>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex gap-4 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Keluar (Scan Out)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-sky-500" /> Masuk (Tap In)
                </span>
              </div>
            </section>

            <section className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5">
              <h2 className="text-sm font-bold text-foreground">Sebaran Izin per Departemen</h2>
              <p className="text-xs text-muted-foreground">Top 5 unit kerja berdasarkan volume izin</p>
              <div className="mt-4 space-y-3 text-xs">
                {departmentStats.length === 0 ? (
                  <p className="py-8 text-center text-muted-foreground">Belum ada data departemen.</p>
                ) : (
                  departmentStats.map((d) => (
                    <div key={d.department}>
                      <div className="mb-1 flex justify-between gap-2">
                        <span className="truncate font-medium text-foreground">{d.department}</span>
                        <span className="shrink-0 font-bold text-muted-foreground">{d.count}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-secondary">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${Math.max(6, d.percentage)}%` }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>

          {/* Live 7-Status Tracking */}
          <div className="space-y-3">
            <h2 className="text-base font-bold text-foreground">Pelacakan 7 Status Tiket Langsung</h2>
            <FilterToolbar
              search={search}
              onSearchChange={setSearch}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              activePill={statusTrackFilter}
              onPillChange={setStatusTrackFilter}
              pills={[
                { value: 'all', label: 'Semua', count: portal.tickets.length },
                { value: 'Menunggu Persetujuan', label: 'Menunggu' },
                { value: 'Menunggu Otorisasi Darurat', label: 'Darurat Terkunci' },
                { value: 'Disetujui', label: 'Disetujui' },
                { value: 'Sedang di Luar', label: 'Di Luar Area' },
                { value: 'Terlambat', label: 'Terlambat' },
                { value: 'Selesai', label: 'Selesai' },
                { value: 'Kedaluwarsa', label: 'Kedaluwarsa' },
              ]}
            />
            <DataTableOrCards
              items={filteredTracking}
              getKey={(t) => t.id}
              mode={viewMode}
              loading={portal.loading}
              error={portal.error}
              onRetry={() => void portal.refresh()}
              columns={ticketColumns}
              renderCard={(t) => (
                <PermitCard
                  ticket={t}
                  onOpenDetail={() => setDetailTicket(t)}
                  actions={
                    <button
                      type="button"
                      onClick={() => setDetailTicket(t)}
                      className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold"
                    >
                      Detail
                    </button>
                  }
                />
              )}
            />
          </div>
        </div>
        <AdminDashboardTab
          metrics={metrics}
          trafficStats={trafficStats}
          departmentStats={departmentStats}
          maxTraffic={maxTraffic}
          ticketsCount={portal.tickets.length}
          filteredTracking={filteredTracking}
          search={search}
          onSearchChange={setSearch}
          statusTrackFilter={statusTrackFilter}
          onStatusTrackFilterChange={setStatusTrackFilter}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          loading={portal.loading}
          error={portal.error}
          onRetry={() => void portal.refresh()}
          ticketColumns={ticketColumns}
          onSelectDetail={setDetailTicket}
        />
      )}

      {activeTab === 'audit' && (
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
              onClick={() => setPdfModalMode('audit')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground"
            >
              <FileText className="h-3.5 w-3.5" />
              Pratinjau & Unduh PDF Audit
            </button>
          </div>

          <FilterToolbar
            search={search}
            onSearchChange={setSearch}
            activePill={auditEventFilter}
            onPillChange={setAuditEventFilter}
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
            loading={portal.loading}
            error={portal.error}
            onRetry={() => void portal.refresh()}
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
        <AdminAuditTab
          auditEvents={auditEvents}
          search={search}
          onSearchChange={setSearch}
          auditEventFilter={auditEventFilter}
          onAuditEventFilterChange={setAuditEventFilter}
          loading={portal.loading}
          error={portal.error}
          onRetry={() => void portal.refresh()}
          onOpenPdf={() => setPdfModalMode('audit')}
          onSelectDetail={setDetailTicket}
          onArchiveAudit={setArchiveAuditIds}
        />
      )}

      {activeTab === 'report' && (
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
                onClick={() => void portal.exportExcel(reportTickets)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
              >
                <FileSpreadsheet className="h-4 w-4" />
                Ekspor Excel (.xlsx)
              </button>
              <button
                type="button"
                onClick={() => setPdfModalMode('report')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground"
              >
                <FileText className="h-4 w-4" />
                Pratinjau & Unduh PDF Resmi
              </button>
            </div>
          </div>

          <FilterToolbar
            search={search}
            onSearchChange={setSearch}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            activePill={reportStatusFilter}
            onPillChange={setReportStatusFilter}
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
                onChange={(e) => setReportCategoryFilter(e.target.value)}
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
            loading={portal.loading}
            error={portal.error}
            onRetry={() => void portal.refresh()}
            columns={ticketColumns}
            renderCard={(t) => (
              <PermitCard
                ticket={t}
                onOpenDetail={() => setDetailTicket(t)}
                actions={
                  <button
                    type="button"
                    onClick={() => setDetailTicket(t)}
                    className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold"
                  >
                    Detail
                  </button>
                }
              />
            )}
          />
        </div>
        <AdminReportTab
          reportTickets={reportTickets}
          search={search}
          onSearchChange={setSearch}
          reportStatusFilter={reportStatusFilter}
          onReportStatusFilterChange={setReportStatusFilter}
          reportCategoryFilter={reportCategoryFilter}
          onReportCategoryFilterChange={setReportCategoryFilter}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          loading={portal.loading}
          error={portal.error}
          onRetry={() => void portal.refresh()}
          ticketColumns={ticketColumns}
          onExportExcel={() => void portal.exportExcel(reportTickets)}
          onOpenPdf={() => setPdfModalMode('report')}
          onSelectDetail={setDetailTicket}
        />
      )}

      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-foreground">Manajemen Hak Akses KUJANG ID</h2>
              <p className="text-xs text-muted-foreground">
                Total {filteredUsers.length} akun terdaftar di direktori sistem.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setUserModalState({ open: true, editUser: null })}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground"
            >
              <UserPlus className="h-4 w-4" />
              Tambah Pengguna
            </button>
          </div>

          <FilterToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Cari KUJANG ID, nama, NIP, email, atau departemen..."
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            activePill={userRoleFilter}
            onPillChange={setUserRoleFilter}
            pills={[
              { value: 'all', label: 'Semua Peran' },
              { value: 'karyawan', label: 'Karyawan' },
              { value: 'approver', label: 'Atasan 1' },
              { value: 'approver2', label: 'Atasan 2' },
              { value: 'security', label: 'Pos Jaga' },
              { value: 'admin', label: 'Admin K3' },
            ]}
          />

          <DataTableOrCards
            items={filteredUsers}
            getKey={(u) => u.kujangId || u.nip}
            mode={viewMode}
            loading={portal.loading}
            error={portal.error}
            onRetry={() => void portal.refresh()}
            columns={userColumns}
            renderCard={(u) => (
              <div className="flex flex-col justify-between rounded-xl border border-border bg-card p-4 text-xs shadow-xs">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono font-bold text-primary">{u.kujangId}</p>
                      <h3 className="mt-0.5 text-sm font-bold text-foreground">{u.name}</h3>
                      <p className="text-muted-foreground">{u.nip} • {u.role}</p>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        u.status === 'Aktif'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {u.status || 'Aktif'}
                    </span>
                  </div>
                  <p className="mt-2 text-muted-foreground">{u.department}</p>
                </div>
                <div className="mt-3 flex justify-end gap-2 border-t border-border pt-2.5">
                  <button
                    type="button"
                    onClick={() => setUserModalState({ open: true, editUser: u })}
                    className="rounded-lg border border-border px-2.5 py-1 font-semibold"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmToggleUser(u)}
                    className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-semibold text-amber-800"
                  >
                    {u.status === 'Aktif' ? 'Cabut' : 'Aktifkan'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteUser(u)}
                    className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-semibold text-rose-700"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            )}
          />
        </div>
        <AdminUsersTab
          filteredUsers={filteredUsers}
          search={search}
          onSearchChange={setSearch}
          userRoleFilter={userRoleFilter}
          onUserRoleFilterChange={setUserRoleFilter}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          loading={portal.loading}
          error={portal.error}
          onRetry={() => void portal.refresh()}
          onAddUser={() => setUserModalState({ open: true, editUser: null })}
          onEditUser={(u) => setUserModalState({ open: true, editUser: u })}
          onToggleUser={setConfirmToggleUser}
          onDeleteUser={setConfirmDeleteUser}
        />
      )}

      {detailTicket && (
        <TicketDetailModal
          key={`adm-detail-${detailTicket.id}`}
          ticket={detailTicket}
          open={true}
          onClose={() => setDetailTicket(null)}
        />
      )}

      {userModalState.open && (
        <AdminUserModal
          key={userModalState.editUser?.kujangId || 'new-user'}
          editUser={userModalState.editUser}
          approvers={approverList}
          loading={portal.submitting}
          onClose={() => setUserModalState({ open: false, editUser: null })}
          onSave={portal.upsertUser}
        />
      )}

      {pdfModalMode && (
        <AdminPdfPreviewModal
          open={true}
          mode={pdfModalMode}
          tickets={reportTickets}
          auditEvents={auditEvents}
          signer={portal.currentAdmin}
          onClose={() => setPdfModalMode(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(confirmToggleUser)}
        onClose={() => setConfirmToggleUser(null)}
        loading={portal.submitting}
        variant="warning"
        title={confirmToggleUser?.status === 'Aktif' ? 'Cabut Hak Akses Pengguna' : 'Aktifkan Hak Akses'}
        confirmText={confirmToggleUser?.status === 'Aktif' ? 'Ya, Cabut Akses' : 'Ya, Aktifkan'}
        description={`Ubah status akses akun ${confirmToggleUser?.name} (${confirmToggleUser?.nip}) di database?`}
        onConfirm={async () => {
          if (!confirmToggleUser) return;
          const ok = await portal.toggleUserStatus(confirmToggleUser);
          if (ok) setConfirmToggleUser(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteUser)}
        onClose={() => setConfirmDeleteUser(null)}
        loading={portal.submitting}
        variant="danger"
        title="Hapus Pengguna Permanen"
        confirmText="Ya, Hapus Akun"
        description={`Hapus permanen akun ${confirmDeleteUser?.name} (${confirmDeleteUser?.kujangId}) dari tabel pengguna?`}
        onConfirm={async () => {
          if (!confirmDeleteUser) return;
          const ok = await portal.deleteUser(confirmDeleteUser);
          if (ok) setConfirmDeleteUser(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(archiveAuditIds && archiveAuditIds.length > 0)}
        onClose={() => setArchiveAuditIds(null)}
        loading={portal.submitting}
        variant="danger"
        title="Sembunyikan Entri Audit"
        confirmText="Ya, Sembunyikan"
        description="Tiket ini akan disembunyikan dari tampilan audit trail Admin."
        onConfirm={async () => {
          if (!archiveAuditIds) return;
          const ok = await portal.archiveAuditTickets(archiveAuditIds);
          if (ok) setArchiveAuditIds(null);
        }}
      />
    </PortalShell>
  );
}
