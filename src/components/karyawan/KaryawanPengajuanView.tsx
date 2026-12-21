'use client';

import {
  Camera,
  Clock,
  FilePlus2,
  KeyRound,
  LogIn,
  QrCode,
  XCircle,
} from 'lucide-react';
import { PermitCard, StatusBadge } from '@/components/ui';
import { KaryawanPermitForm } from '@/components/karyawan/KaryawanPermitForm';
import type { CreatePermitFormPayload, PortalUserProfile } from '@/hooks/useKaryawanPortal';
import type { EmployeeTicket } from '@/services/karyawanHelpers';

// [PANDUAN:PENGAJUAN-KARYAWAN] Tampilan pengajuan izin karyawan: kontrol tiket aktif, pembatalan, Tap In dinas, dan form pengajuan baru.
export function KaryawanPengajuanView({
  currentEmployee,
  activeTicket,
  approvers,
  colleagues,
  submitting,
  showFormWhenActive,
  onToggleForm,
  onSubmitPermit,
  onOpenDetail,
  onOpenQr,
  onOpenEmergencyUnlock,
  onOpenExtend,
  onCancelExtension,
  onOpenCancelModal,
  onTapInDinas,
  onOpenArrivalProof,
}: {
  currentEmployee: PortalUserProfile;
  activeTicket: EmployeeTicket | null;
  approvers: PortalUserProfile[];
  colleagues: PortalUserProfile[];
  submitting: boolean;
  showFormWhenActive: boolean;
  onToggleForm: (show: boolean) => void;
  onSubmitPermit: (payload: CreatePermitFormPayload) => Promise<string | null>;
  onOpenDetail: (t: EmployeeTicket) => void;
  onOpenQr: (t: EmployeeTicket) => void;
  onOpenEmergencyUnlock: (t: EmployeeTicket) => void;
  onOpenExtend: (t: EmployeeTicket) => void;
  onCancelExtension: (ticketId: string) => Promise<boolean>;
  onOpenCancelModal: (t: EmployeeTicket) => void;
  onTapInDinas: (t: EmployeeTicket) => Promise<boolean>;
  onOpenArrivalProof: (t: EmployeeTicket) => void;
}) {
  if (!activeTicket || showFormWhenActive) {
    return (
      <div className="space-y-4">
        {activeTicket && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
            <span>
              Anda masih memiliki izin aktif <strong>#{activeTicket.id}</strong> ({activeTicket.status}).
            </span>
            <button
              type="button"
              onClick={() => onToggleForm(false)}
              className="font-bold underline"
            >
              Kembali ke Izin Aktif
            </button>
          </div>
        )}
        <KaryawanPermitForm
          currentEmployee={currentEmployee}
          approvers={approvers}
          colleagues={colleagues}
          submitting={submitting}
          onSubmit={async (payload) => {
            const id = await onSubmitPermit(payload);
            if (id) onToggleForm(false);
            return id;
          }}
        />
      </div>
    );
  }

  const canCancel = [
    'Menunggu Persetujuan',
    'Menunggu Otorisasi Darurat',
    'Disetujui',
  ].includes(activeTicket.status);

  const isOutside =
    activeTicket.status === 'Sedang di Luar' || activeTicket.status === 'Terlambat';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-foreground">Pengajuan Izin Aktif</h2>
          <p className="text-xs text-muted-foreground">
            Pantau status, tampilkan QR Pass, atau kelola perpanjangan waktu keluar Anda.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onToggleForm(true)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-secondary"
        >
          <FilePlus2 className="h-3.5 w-3.5" />
          Buat Pengajuan Baru
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <PermitCard
            ticket={{
              id: activeTicket.id,
              status: activeTicket.status,
              applicantName: activeTicket.applicantName,
              applicantNip: activeTicket.applicantNip,
              department: activeTicket.department,
              destination: activeTicket.destination,
              reason: activeTicket.reason,
              plannedExit: activeTicket.plannedExit,
              estimatedReturn: activeTicket.estimatedReturn,
              isEmergency: activeTicket.isEmergency,
              isGroupDinas: activeTicket.isGroupDinas,
              membersCount: activeTicket.members?.length,
              lateMinutes: activeTicket.lateMinutes,
            }}
            onOpenDetail={() => onOpenDetail(activeTicket)}
            actions={
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onOpenDetail(activeTicket)}
                  className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-secondary"
                >
                  Detail Lengkap
                </button>

                {activeTicket.status === 'Menunggu Otorisasi Darurat' && (
                  <button
                    type="button"
                    onClick={() => onOpenEmergencyUnlock(activeTicket)}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Buka Kunci QR Darurat
                  </button>
                )}

                {activeTicket.status === 'Disetujui' && (
                  <button
                    type="button"
                    onClick={() => onOpenQr(activeTicket)}
                    className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    Tampilkan QR Pass
                  </button>
                )}

                {isOutside && !activeTicket.hasExtensionPending && (
                  <button
                    type="button"
                    onClick={() => onOpenExtend(activeTicket)}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                  >
                    <Clock className="h-3.5 w-3.5" />
                    Perpanjang Waktu
                  </button>
                )}

                {isOutside && activeTicket.hasExtensionPending && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void onCancelExtension(activeTicket.id)}
                    className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                  >
                    Batalkan Perpanjangan
                  </button>
                )}

                {isOutside && activeTicket.isGroupDinas && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void onTapInDinas(activeTicket)}
                    className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    Lapor Tap In Dinas
                  </button>
                )}

                {(isOutside || activeTicket.status === 'Menunggu Verifikasi Atasan') && (
                  <button
                    type="button"
                    onClick={() => onOpenArrivalProof(activeTicket)}
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Bukti Kedatangan
                  </button>
                )}

                {canCancel && (
                  <button
                    type="button"
                    onClick={() => onOpenCancelModal(activeTicket)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Batalkan Izin
                  </button>
                )}
              </div>
            }
          />

          {activeTicket.hasExtensionPending && activeTicket.pendingExtension && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
              <p className="font-bold">Permohonan Perpanjangan Sedang Ditinjau</p>
              <p className="mt-1">
                Estimasi baru diminta: <strong>{activeTicket.pendingExtension.newEstimatedReturn}</strong> • Alasan: {activeTicket.pendingExtension.reason}
              </p>
            </div>
          )}
        </div>

        {/* Kronologi Singkat */}
        <aside className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-foreground">Kronologi Tercatat</h3>
            <StatusBadge status={activeTicket.status} size="sm" />
          </div>
          <div className="space-y-3">
            {(activeTicket.timeline || []).map((tl, idx) => (
              <div key={idx} className="border-l-2 border-primary/40 pl-3 text-xs">
                <p className="font-semibold text-foreground">{tl.event || tl.title}</p>
                <p className="text-[11px] text-muted-foreground">{tl.time}</p>
                <p className="mt-0.5 text-muted-foreground">{tl.desc || tl.description}</p>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
