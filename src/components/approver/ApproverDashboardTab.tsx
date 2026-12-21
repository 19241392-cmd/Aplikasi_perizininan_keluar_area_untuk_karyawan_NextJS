'use client';

import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Users,
  XCircle,
} from 'lucide-react';
import {
  PermitCard,
  StatCard,
  StatGrid,
} from '@/components/ui';
import type { ApproverTicket } from '@/services/approverHelpers';

export interface ApproverDashboardTabProps {
  currentApprover: {
    name: string;
    title?: string;
    role: string;
    department: string;
  };
  queues: {
    urgentCount: number;
    pendingPermits: ApproverTicket[];
    pendingExtensions: ApproverTicket[];
    pendingArrivals: ApproverTicket[];
    outsideSubordinates: ApproverTicket[];
    historyTickets: ApproverTicket[];
  };
  onGoToAntrean: (subTab?: 'permits' | 'extensions_arrivals' | 'reassigned') => void;
  onGoToPelacakan: () => void;
  onGoToRiwayat: () => void;
  onSelectDetail: (ticket: ApproverTicket) => void;
  onOpenDecision: (ticket: ApproverTicket, mode: 'approve' | 'reject') => void;
  onOpenExtension: (ticket: ApproverTicket) => void;
}

// [PANDUAN:DASHBOARD-ATASAN] Tab Dashboard Atasan dengan ringkasan mendesak, kartu statistik, antrean cepat, dan pantauan bawahan.
export function ApproverDashboardTab({
  currentApprover,
  queues,
  onGoToAntrean,
  onGoToPelacakan,
  onGoToRiwayat,
  onSelectDetail,
  onOpenDecision,
  onOpenExtension,
}: ApproverDashboardTabProps) {
  return (
    <div className="space-y-5">
      <section className="rounded-2xl bg-gradient-to-br from-[#0f2b48] via-[#163e68] to-[#0f766e] p-5 text-white shadow-sm sm:p-6">
        <h1 className="text-xl font-bold sm:text-2xl">
          Selamat Bertugas, {currentApprover.name}
        </h1>
        <p className="mt-1 text-xs text-sky-100 sm:text-sm">
          {currentApprover.title || currentApprover.role} • {currentApprover.department}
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
            onClick={() => onGoToAntrean()}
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
          onClick={() => onGoToAntrean('permits')}
        />
        <StatCard
          label="Perpanjangan & Kedatangan"
          value={queues.pendingExtensions.length + queues.pendingArrivals.length}
          subtitle="Perlu keputusan atasan"
          tone="indigo"
          icon={<Clock className="h-4 w-4" />}
          onClick={() => onGoToAntrean('extensions_arrivals')}
        />
        <StatCard
          label="Bawahan di Luar Area"
          value={queues.outsideSubordinates.length}
          subtitle="Sedang di luar / terlambat"
          tone="sky"
          icon={<Users className="h-4 w-4" />}
          onClick={onGoToPelacakan}
        />
        <StatCard
          label="Riwayat Keputusan"
          value={queues.historyTickets.length}
          subtitle="Tiket selesai diproses"
          tone="emerald"
          icon={<CheckCircle2 className="h-4 w-4" />}
          onClick={onGoToRiwayat}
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
              onClick={() => onGoToAntrean()}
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
                  onOpenDetail={() => onSelectDetail(t)}
                  actions={
                    <>
                      <button
                        type="button"
                        onClick={() => onOpenDecision(t, 'reject')}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Tolak
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenDecision(t, 'approve')}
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
              onClick={onGoToPelacakan}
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
                  onOpenDetail={() => onSelectDetail(t)}
                  actions={
                    t.hasExtensionPending ? (
                      <button
                        type="button"
                        onClick={() => onOpenExtension(t)}
                        className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Tinjau Perpanjangan
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSelectDetail(t)}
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
  );
}
