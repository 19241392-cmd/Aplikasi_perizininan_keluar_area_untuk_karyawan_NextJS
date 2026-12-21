'use client';

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  KeyRound,
  LayoutDashboard,
  QrCode,
  Trash2,
  Users,
  XCircle,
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
import {
  ApproveDecisionModal,
  ApproverEmergencyScanModal,
  ApproverPinModal,
  ExtensionDecisionModal,
} from '@/components/approver/ApproverModals';
import { ApproverDashboardTab } from '@/components/approver/ApproverDashboardTab';
import { ApproverAntreanTab, type AntreanSubTab } from '@/components/approver/ApproverAntreanTab';
import {
  ApproverHistoryTab,
  ApproverTrackingTab,
} from '@/components/approver/ApproverTrackingHistoryTabs';
import { useApproverPortal } from '@/hooks/useApproverPortal';
import type { ApproverTicket } from '@/services/approverHelpers';
import { isFinalStatus } from '@/services/ticketRules';

type ApproverTab = 'dashboard' | 'antrean' | 'pelacakan' | 'riwayat';
type AntreanSubTab = 'permits' | 'extensions_arrivals' | 'reassigned';

// [PANDUAN:TAHAP4-ATASAN-WORKSPACE] Antarmuka React terpadu Desktop dan Mobile untuk seluruh fitur Atasan (Level 1 & Level 2 / Plt).
export default function ApproverWorkspace({
  activeRole,
  onSwitchRole,
}: {
  activeRole: string;
  onSwitchRole: (role: string, kujangId?: string) => void;
}) {
  const portal = useApproverPortal(activeRole);

  const [activeTab, setActiveTab] = useState<ApproverTab>('dashboard');
  const [antreanSub, setAntreanSub] = useState<AntreanSubTab>('permits');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('cards');

  const [detailTicket, setDetailTicket] = useState<ApproverTicket | null>(null);
  const [decisionState, setDecisionState] = useState<{
    ticket: ApproverTicket;
    mode: 'approve' | 'reject';
  } | null>(null);
  const [extTicket, setExtTicket] = useState<ApproverTicket | null>(null);
  const [askPhotoTicket, setAskPhotoTicket] = useState<ApproverTicket | null>(null);
  const [photoReason, setPhotoReason] = useState('');
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [scanEmgOpen, setScanEmgOpen] = useState(false);
  const [archiveIds, setArchiveIds] = useState<string[] | null>(null);

  const { queues } = portal;
  const pendingTotalBadge =
    queues.pendingPermits.length + queues.pendingExtensions.length + queues.pendingArrivals.length;

  const filteredTracking = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = [...queues.outsideSubordinates, ...queues.reassignedWatch];
    if (!q) return list;
    return list.filter((t) =>
      `${t.id} ${t.applicantName} ${t.applicantNip} ${t.destination}`.toLowerCase().includes(q)
    );
  }, [queues.outsideSubordinates, queues.reassignedWatch, search]);

  const filteredHistory = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return queues.historyTickets;
    return queues.historyTickets.filter((t) =>
      `${t.id} ${t.applicantName} ${t.applicantNip} ${t.destination} ${t.status}`.toLowerCase().includes(q)
    );
  }, [queues.historyTickets, search]);

  const trackingColumns: TableColumn<ApproverTicket>[] = [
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
      key: 'applicant',
      header: 'Karyawan',
      render: (t) => (
        <div>
          <p className="font-semibold text-foreground">{t.applicantName}</p>
          <p className="text-xs text-muted-foreground">{t.applicantNip}</p>
        </div>
      ),
    },
    {
      key: 'destination',
      header: 'Tujuan & Estimasi Kembali',
      render: (t) => (
        <div className="text-xs">
          <p className="font-medium text-foreground">{t.destination}</p>
          <p className="text-muted-foreground">Kembali: {t.estimatedReturn || '-'}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (t) => <StatusBadge status={t.status} size="sm" />,
    },
    {
      key: 'actions',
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

  return (
    <PortalShell
      roleLabel={activeRole === 'approver2' ? 'Atasan 2 (Plt)' : 'Atasan 1 (Manager)'}
      actorName={portal.currentApprover.name}
      actorSubtitle={`${portal.currentApprover.nip} • ${portal.currentApprover.department}`}
      activeRole={activeRole}
      onSwitchRole={onSwitchRole}
      navItems={[
        { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        {
          key: 'antrean',
          label: 'Antrean Persetujuan',
          mobileLabel: 'Antrean',
          badgeCount: pendingTotalBadge,
          icon: ClipboardCheck,
        },
        { key: 'pelacakan', label: 'Pelacakan Tim', mobileLabel: 'Tim', icon: Users },
        { key: 'riwayat', label: 'Riwayat Keputusan', mobileLabel: 'Riwayat', icon: Clock },
      ]}
      activeTab={activeTab}
      onTabChange={(k) => setActiveTab(k as ApproverTab)}
      pageTitle={
        activeTab === 'dashboard'
          ? 'Dashboard Atasan'
          : activeTab === 'antrean'
            ? 'Antrean Persetujuan'
            : activeTab === 'pelacakan'
              ? 'Pelacakan Tim'
              : 'Riwayat Keputusan'
      }
      notifications={portal.notifications}
      onMarkNotificationsRead={portal.markAllNotificationsRead}
      loading={portal.loading}
      onRefresh={portal.refresh}
      isDark={portal.isDark}
      onToggleTheme={portal.toggleTheme}
      headerExtra={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setScanEmgOpen(true)}
            title="Scan QR Darurat Karyawan"
            className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
          >
            <QrCode className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">QR Darurat</span>
          </button>
          <button
            type="button"
            onClick={() => setPinModalOpen(true)}
            title="Atur PIN Otorisasi Atasan"
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold text-foreground hover:bg-secondary"
          >
            <KeyRound className="h-3.5 w-3.5 text-primary" />
            <span className="hidden sm:inline">PIN Saya</span>
          </button>
        </div>
      }
    >
      {activeTab === 'dashboard' && (
        <div className="space-y-5">
          <section className="rounded-2xl bg-gradient-to-br from-[#0f2b48] via-[#163e68] to-[#0f766e] p-5 text-white shadow-sm sm:p-6">
            <h1 className="text-xl font-bold sm:text-2xl">
              Selamat Bertugas, {portal.currentApprover.name}
            </h1>
            <p className="mt-1 text-xs text-sky-100 sm:text-sm">
              {portal.currentApprover.title || portal.currentApprover.role} • {portal.currentApprover.department}
            </p>
          </section>

          {queues.urgentCount > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Terdapat {queues.urgentCount} item mendesak (darurat, keterlambatan, atau verifikasi kedatangan).
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('antrean')}
                className="font-bold underline"
              >
                Buka Antrean
              </button>
            </div>
          )}

          <StatGrid>
            <StatCard
              label="Menunggu Persetujuan"
              value={queues.pendingPermits.length}
              subtitle="Izin baru & darurat"
              tone="amber"
              icon={<ClipboardCheck className="h-4 w-4" />}
              onClick={() => {
                setActiveTab('antrean');
                setAntreanSub('permits');
              }}
            />
            <StatCard
              label="Perpanjangan & Kedatangan"
              value={queues.pendingExtensions.length + queues.pendingArrivals.length}
              subtitle="Perlu keputusan atasan"
              tone="indigo"
              icon={<Clock className="h-4 w-4" />}
              onClick={() => {
                setActiveTab('antrean');
                setAntreanSub('extensions_arrivals');
              }}
            />
            <StatCard
              label="Bawahan di Luar Area"
              value={queues.outsideSubordinates.length}
              subtitle="Sedang di luar / terlambat"
              tone="sky"
              icon={<Users className="h-4 w-4" />}
              onClick={() => setActiveTab('pelacakan')}
            />
            <StatCard
              label="Riwayat Keputusan"
              value={queues.historyTickets.length}
              subtitle="Tiket selesai diproses"
              tone="emerald"
              icon={<CheckCircle2 className="h-4 w-4" />}
              onClick={() => setActiveTab('riwayat')}
            />
          </StatGrid>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold text-foreground sm:text-base">
                  Antrean Persetujuan Cepat
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('antrean')}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Lihat Semua
                </button>
              </div>
              {queues.pendingPermits.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  Tidak ada pengajuan baru menunggu persetujuan.
                </p>
              ) : (
                <div className="space-y-3">
                  {queues.pendingPermits.slice(0, 3).map((t) => (
                    <PermitCard
                      key={t.id}
                      ticket={t}
                      onOpenDetail={() => setDetailTicket(t)}
                      actions={
                        <>
                          <button
                            type="button"
                            onClick={() => setDecisionState({ ticket: t, mode: 'reject' })}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Tolak
                          </button>
                          <button
                            type="button"
                            onClick={() => setDecisionState({ ticket: t, mode: 'approve' })}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Setujui
                          </button>
                        </>
                      }
                    />
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold text-foreground sm:text-base">
                  Bawahan Sedang di Luar Area
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('pelacakan')}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Pantau Tim
                </button>
              </div>
              {queues.outsideSubordinates.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  Semua bawahan berada di dalam kawasan pabrik.
                </p>
              ) : (
                <div className="space-y-3">
                  {queues.outsideSubordinates.slice(0, 3).map((t) => (
                    <PermitCard
                      key={t.id}
                      ticket={t}
                      onOpenDetail={() => setDetailTicket(t)}
                      actions={
                        t.hasExtensionPending ? (
                          <button
                            type="button"
                            onClick={() => setExtTicket(t)}
                            className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white"
                          >
                            Tinjau Perpanjangan
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setDetailTicket(t)}
                            className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold"
                          >
                            Detail
                          </button>
                        )
                      }
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
        <ApproverDashboardTab
          currentApprover={portal.currentApprover}
          queues={queues}
          onGoToAntrean={(sub) => {
            setActiveTab('antrean');
            if (sub) setAntreanSub(sub);
          }}
          onGoToPelacakan={() => setActiveTab('pelacakan')}
          onGoToRiwayat={() => setActiveTab('riwayat')}
          onSelectDetail={setDetailTicket}
          onOpenDecision={(ticket, mode) => setDecisionState({ ticket, mode })}
          onOpenExtension={setExtTicket}
        />
      )}

      {activeTab === 'antrean' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {[
              { key: 'permits' as const, label: `Izin Baru & Darurat (${queues.pendingPermits.length})` },
              {
                key: 'extensions_arrivals' as const,
                label: `Perpanjangan & Kedatangan (${queues.pendingExtensions.length + queues.pendingArrivals.length})`,
              },
              { key: 'reassigned' as const, label: `Pantau Pengalihan (${queues.reassignedWatch.length})` },
            ].map((sub) => (
              <button
                key={sub.key}
                type="button"
                onClick={() => setAntreanSub(sub.key)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  antreanSub === sub.key
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-muted-foreground hover:text-foreground'
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>

          {antreanSub === 'permits' && (
            <DataTableOrCards
              items={queues.pendingPermits}
              getKey={(t) => t.id}
              mode="cards"
              loading={portal.loading}
              error={portal.error}
              onRetry={() => void portal.refresh()}
              columns={trackingColumns}
              emptyTitle="Antrean persetujuan bersih"
              emptyDescription="Tidak ada pengajuan baru atau darurat yang menunggu keputusan Anda."
              renderCard={(t) => (
                <PermitCard
                  ticket={t}
                  onOpenDetail={() => setDetailTicket(t)}
                  actions={
                    <>
                      <button
                        type="button"
                        onClick={() => setDetailTicket(t)}
                        className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold"
                      >
                        Detail
                      </button>
                      <button
                        type="button"
                        onClick={() => setDecisionState({ ticket: t, mode: 'reject' })}
                        className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700"
                      >
                        Tolak
                      </button>
                      <button
                        type="button"
                        onClick={() => setDecisionState({ ticket: t, mode: 'approve' })}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Setujui
                      </button>
                    </>
                  }
                />
              )}
            />
          )}

          {antreanSub === 'extensions_arrivals' && (
            <div className="space-y-4">
              {queues.pendingExtensions.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-foreground">Permohonan Perpanjangan Waktu</h3>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {queues.pendingExtensions.map((t) => (
                      <PermitCard
                        key={t.id}
                        ticket={t}
                        onOpenDetail={() => setDetailTicket(t)}
                        actions={
                          <button
                            type="button"
                            onClick={() => setExtTicket(t)}
                            className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white"
                          >
                            Putuskan Perpanjangan
                          </button>
                        }
                      />
                    ))}
                  </div>
                </div>
              )}

              {queues.pendingArrivals.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-foreground">Verifikasi Kedatangan Fisik</h3>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {queues.pendingArrivals.map((t) => (
                      <PermitCard
                        key={t.id}
                        ticket={t}
                        onOpenDetail={() => setDetailTicket(t)}
                        actions={
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setAskPhotoTicket(t);
                                setPhotoReason('');
                              }}
                              className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800"
                            >
                              Minta Bukti Foto
                            </button>
                            <button
                              type="button"
                              disabled={portal.submitting}
                              onClick={() => void portal.confirmArrival(t)}
                              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              Konfirmasi Tiba (Selesai)
                            </button>
                          </>
                        }
                      />
                    ))}
                  </div>
                </div>
              )}

              {queues.pendingExtensions.length === 0 && queues.pendingArrivals.length === 0 && (
                <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-xs text-muted-foreground">
                  Tidak ada permohonan perpanjangan atau verifikasi kedatangan saat ini.
                </div>
              )}
            </div>
          )}

          {antreanSub === 'reassigned' && (
            <DataTableOrCards
              items={queues.reassignedWatch}
              getKey={(t) => t.id}
              mode="cards"
              columns={trackingColumns}
              emptyTitle="Tidak ada tiket pengalihan aktif"
              emptyDescription="Tiket bawahan yang dialihkan ke atasan Plt lain akan tampil di sini."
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
                      Pantau Detail
                    </button>
                  }
                />
              )}
            />
          )}
        </div>
        <ApproverAntreanTab
          antreanSub={antreanSub}
          onSubTabChange={setAntreanSub}
          queues={queues}
          loading={portal.loading}
          submitting={portal.submitting}
          error={portal.error}
          onRetry={() => void portal.refresh()}
          trackingColumns={trackingColumns}
          onSelectDetail={setDetailTicket}
          onOpenDecision={(ticket, mode) => setDecisionState({ ticket, mode })}
          onOpenExtension={setExtTicket}
          onAskPhoto={(t) => {
            setAskPhotoTicket(t);
            setPhotoReason('');
          }}
          onConfirmArrival={(t) => void portal.confirmArrival(t)}
        />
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
            items={filteredTracking}
            getKey={(t) => t.id}
            mode={viewMode}
            loading={portal.loading}
            error={portal.error}
            onRetry={() => void portal.refresh()}
            columns={trackingColumns}
            emptyTitle="Tidak ada personel di luar area"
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
        <ApproverTrackingTab
          items={filteredTracking}
          search={search}
          onSearchChange={setSearch}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          loading={portal.loading}
          error={portal.error}
          onRetry={() => void portal.refresh()}
          columns={trackingColumns}
          onSelectDetail={setDetailTicket}
        />
      )}

      {activeTab === 'riwayat' && (
        <div className="space-y-4">
          <FilterToolbar
            search={search}
            onSearchChange={setSearch}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
          />
          <DataTableOrCards
            items={filteredHistory}
            getKey={(t) => t.id}
            mode={viewMode}
            loading={portal.loading}
            error={portal.error}
            onRetry={() => void portal.refresh()}
            columns={[
              ...trackingColumns.slice(0, 4),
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
            emptyTitle="Belum ada riwayat keputusan"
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
        <ApproverHistoryTab
          items={filteredHistory}
          search={search}
          onSearchChange={setSearch}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          loading={portal.loading}
          error={portal.error}
          onRetry={() => void portal.refresh()}
          columns={trackingColumns}
          onSelectDetail={setDetailTicket}
          onArchive={setArchiveIds}
        />
      )}

      {detailTicket && (
        <TicketDetailModal
          key={`appr-detail-${detailTicket.id}`}
          ticket={detailTicket}
          open={true}
          onClose={() => setDetailTicket(null)}
        />
      )}

      {decisionState && (
        <ApproveDecisionModal
          key={`dec-${decisionState.ticket.id}-${decisionState.mode}`}
          ticket={decisionState.ticket}
          mode={decisionState.mode}
          loading={portal.submitting}
          onClose={() => setDecisionState(null)}
          onApprove={portal.approvePermit}
          onReject={portal.rejectPermit}
        />
      )}

      {extTicket && (
        <ExtensionDecisionModal
          key={`ext-${extTicket.id}`}
          ticket={extTicket}
          loading={portal.submitting}
          onClose={() => setExtTicket(null)}
          onDecide={portal.decideExtension}
        />
      )}

      <ApproverPinModal
        approver={portal.currentApprover}
        open={pinModalOpen}
        onClose={() => setPinModalOpen(false)}
      />

      <ApproverEmergencyScanModal
        open={scanEmgOpen}
        onClose={() => setScanEmgOpen(false)}
        onScanDecoded={portal.authorizeEmergencyQrScan}
      />

      <ConfirmDialog
        open={Boolean(askPhotoTicket)}
        onClose={() => setAskPhotoTicket(null)}
        loading={portal.submitting}
        variant="warning"
        title="Minta Foto Bukti Kedatangan"
        confirmText="Kirim Permintaan"
        description={
          <div className="space-y-2">
            <p>Masukkan catatan alasan agar karyawan mengunggah foto bukti kehadiran di area kerja.</p>
            <input
              type="text"
              value={photoReason}
              onChange={(e) => setPhotoReason(e.target.value)}
              placeholder="Contoh: Personel belum terlihat di ruangan"
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-xs text-foreground"
            />
          </div>
        }
        onConfirm={async () => {
          if (!askPhotoTicket) return;
          const ok = await portal.requestArrivalPhoto(askPhotoTicket, photoReason.trim());
          if (ok) setAskPhotoTicket(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(archiveIds && archiveIds.length > 0)}
        onClose={() => setArchiveIds(null)}
        loading={portal.submitting}
        variant="danger"
        title="Arsipkan Riwayat Atasan"
        confirmText="Ya, Arsipkan"
        description="Tiket ini akan disembunyikan dari daftar riwayat Anda tanpa menghapus data audit utama."
        onConfirm={async () => {
          if (!archiveIds) return;
          const ok = await portal.archiveApproverHistory(archiveIds);
          if (ok) setArchiveIds(null);
        }}
      />
    </PortalShell>
  );
}
