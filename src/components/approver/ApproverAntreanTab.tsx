'use client';

import {
  DataTableOrCards,
  PermitCard,
  type TableColumn,
} from '@/components/ui';
import type { ApproverTicket } from '@/services/approverHelpers';

export type AntreanSubTab = 'permits' | 'extensions_arrivals' | 'reassigned';

export interface ApproverAntreanTabProps {
  antreanSub: AntreanSubTab;
  onSubTabChange: (sub: AntreanSubTab) => void;
  queues: {
    pendingPermits: ApproverTicket[];
    pendingExtensions: ApproverTicket[];
    pendingArrivals: ApproverTicket[];
    reassignedWatch: ApproverTicket[];
  };
  loading: boolean;
  submitting: boolean;
  error: string | null;
  onRetry: () => void;
  trackingColumns: TableColumn<ApproverTicket>[];
  onSelectDetail: (ticket: ApproverTicket) => void;
  onOpenDecision: (ticket: ApproverTicket, mode: 'approve' | 'reject') => void;
  onOpenExtension: (ticket: ApproverTicket) => void;
  onAskPhoto: (ticket: ApproverTicket) => void;
  onConfirmArrival: (ticket: ApproverTicket) => void;
}

// [PANDUAN:ANTREAN-ATASAN] Tab Antrean Persetujuan Atasan (izin baru/darurat, perpanjangan & verifikasi kedatangan, pantau pengalihan).
export function ApproverAntreanTab({
  antreanSub,
  onSubTabChange,
  queues,
  loading,
  submitting,
  error,
  onRetry,
  trackingColumns,
  onSelectDetail,
  onOpenDecision,
  onOpenExtension,
  onAskPhoto,
  onConfirmArrival,
}: ApproverAntreanTabProps) {
  return (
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
            onClick={() => onSubTabChange(sub.key)}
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
          loading={loading}
          error={error}
          onRetry={onRetry}
          columns={trackingColumns}
          emptyTitle="Antrean persetujuan bersih"
          emptyDescription="Tidak ada pengajuan baru atau darurat yang menunggu keputusan Anda."
          renderCard={(t) => (
            <PermitCard
              ticket={t}
              onOpenDetail={() => onSelectDetail(t)}
              actions={
                <>
                  <button
                    type="button"
                    onClick={() => onSelectDetail(t)}
                    className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold"
                  >
                    Detail
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenDecision(t, 'reject')}
                    className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700"
                  >
                    Tolak
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenDecision(t, 'approve')}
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
                    onOpenDetail={() => onSelectDetail(t)}
                    actions={
                      <button
                        type="button"
                        onClick={() => onOpenExtension(t)}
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
                    onOpenDetail={() => onSelectDetail(t)}
                    actions={
                      <>
                        <button
                          type="button"
                          onClick={() => onAskPhoto(t)}
                          className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800"
                        >
                          Minta Bukti Foto
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => onConfirmArrival(t)}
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
              onOpenDetail={() => onSelectDetail(t)}
              actions={
                <button
                  type="button"
                  onClick={() => onSelectDetail(t)}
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
  );
}
