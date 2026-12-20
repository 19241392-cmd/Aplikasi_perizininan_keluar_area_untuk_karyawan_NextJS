'use client';

import { useCallback, useMemo, useState } from 'react';
import { formatWibDisplay } from '@/services/wibTime';
import {
  buildApproverQueues,
  cleanPersonName,
  parseEmergencyRequestQrText,
  type ApproverIdentity,
  type ApproverTicket,
} from '@/services/approverHelpers';
import { useSharedPortalData } from '@/hooks/useSharedPortalData';
import type { PortalUserProfile } from '@/hooks/useKaryawanPortal';
import { getStoredCurrentUser } from '@/lib/clientSession';

function notifyToast(msg: string, type: 'success' | 'info' | 'warning' | 'danger' = 'info') {
  if (typeof window !== 'undefined' && typeof window.showToast === 'function') {
    window.showToast(msg, type);
  }
}

function getDefaultApprover(roleKey: string): PortalUserProfile {
  if (roleKey === 'approver2') {
    return {
      kujangId: 'KJG-881202',
      nip: 'PK-2012-0845',
      name: 'Dewi Sartika, S.T., M.M.',
      department: 'Departemen Rekayasa & Pemeliharaan',
      title: 'Supervisor Operasional Lapangan (Plt. Manager)',
      role: 'Atasan 2 (Supervisor / Plt)',
      roleKey: 'approver2',
    };
  }
  return {
    kujangId: 'KJG-881201',
    nip: 'PK-2015-1002',
    name: 'Ir. Hendra Gunawan, M.T.',
    department: 'Departemen Rekayasa & Pemeliharaan',
    title: 'Manager Rekayasa & Pemeliharaan',
    role: 'Atasan 1 (Manager)',
    roleKey: 'approver',
  };
}

// [PANDUAN:TAHAP4-ATASAN-HOOK] Hook state dan aksi persetujuan, pengalihan, kedatangan, serta PIN darurat Atasan.
export function useApproverPortal(activeRole: string) {
  const shared = useSharedPortalData();
  const [submitting, setSubmitting] = useState(false);

  const currentApprover = useMemo<PortalUserProfile>(() => {
    const sessUser = getStoredCurrentUser();

    if (sessUser && (sessUser.roleKey === activeRole || sessUser.role === activeRole)) {
      const fromDir = shared.users.find((u) => u.nip === sessUser.nip);
      return fromDir ? { ...sessUser, ...fromDir } : sessUser;
    }

    const fromUsers =
      shared.users.find((u) => u.roleKey === activeRole && u.status === 'Aktif') ||
      shared.users.find((u) => u.roleKey === activeRole);
    return fromUsers || getDefaultApprover(activeRole);
  }, [activeRole, shared.users]);

  const approverIdentity = useMemo<ApproverIdentity>(
    () => ({
      nip: currentApprover.nip,
      name: currentApprover.name,
      roleKey: currentApprover.roleKey || activeRole,
      department: currentApprover.department,
    }),
    [activeRole, currentApprover.department, currentApprover.name, currentApprover.nip, currentApprover.roleKey]
  );

  const subordinateNips = useMemo(() => {
    const set = new Set<string>();
    const cleanActor = cleanPersonName(currentApprover.name);
    for (const u of shared.users) {
      const sup = cleanPersonName(u.directSupervisor || '');
      if (sup && cleanActor && (sup === cleanActor || sup.includes(cleanActor) || cleanActor.includes(sup))) {
        set.add(u.nip);
      }
    }
    return set;
  }, [currentApprover.name, shared.users]);

  const queues = useMemo(
    () => buildApproverQueues(shared.tickets as ApproverTicket[], approverIdentity, subordinateNips),
    [approverIdentity, shared.tickets, subordinateNips]
  );

  const myNotifications = useMemo(
    () =>
      shared.notifications.filter(
        (n) =>
          (!n.recipientNip && (n.recipientRole === 'approver' || n.recipientRole === 'approver2' || n.recipientRole === 'all')) ||
          n.recipientNip === currentApprover.nip
      ),
    [currentApprover.nip, shared.notifications]
  );

  const callUpdateTicket = useCallback(
    async (payload: Record<string, unknown>, successMsg: string) => {
      setSubmitting(true);
      try {
        const res = await fetch('/api/tickets/update', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const json = await res.json();
        if (res.status === 403) {
          throw new Error(
            json?.message || 'Akses server ditolak: login sebagai Atasan atau Admin untuk memproses persetujuan.'
          );
        }
        if (!res.ok || !json?.success) {
          throw new Error(json?.message || 'Gagal memperbarui status tiket');
        }
        await shared.syncSilent();
        notifyToast(successMsg, 'success');
        return true;
      } catch (err: unknown) {
        notifyToast(err instanceof Error ? err.message : 'Operasi gagal', 'danger');
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [shared]
  );

  const approvePermit = useCallback(
    (ticket: ApproverTicket, note: string) =>
      callUpdateTicket(
        {
          ticketId: ticket.id,
          action: 'approve',
          approverNip: currentApprover.nip,
          approverName: currentApprover.name,
          approverTitle: currentApprover.title || currentApprover.role,
          approverNote: note || 'Disetujui.',
        },
        `Pengajuan #${ticket.id} berhasil disetujui.`
      ),
    [callUpdateTicket, currentApprover.name, currentApprover.nip, currentApprover.role, currentApprover.title]
  );

  const rejectPermit = useCallback(
    (ticket: ApproverTicket, reason: string) =>
      callUpdateTicket(
        {
          ticketId: ticket.id,
          action: 'reject',
          approverName: currentApprover.name,
          rejectionReason: reason || 'Tidak disetujui.',
        },
        `Pengajuan #${ticket.id} ditolak.`
      ),
    [callUpdateTicket, currentApprover.name]
  );

  const decideExtension = useCallback(
    (ticket: ApproverTicket, decision: 'approve' | 'reject', note: string) =>
      callUpdateTicket(
        {
          ticketId: ticket.id,
          action: decision === 'approve' ? 'approve_extension' : 'reject_extension',
          approverName: currentApprover.name,
          note: note || (decision === 'approve' ? 'Perpanjangan disetujui.' : 'Perpanjangan ditolak.'),
        },
        decision === 'approve'
          ? `Perpanjangan waktu #${ticket.id} disetujui.`
          : `Perpanjangan waktu #${ticket.id} ditolak.`
      ),
    [callUpdateTicket, currentApprover.name]
  );

  const confirmArrival = useCallback(
    async (ticket: ApproverTicket) => {
      setSubmitting(true);
      try {
        const nowLabel = formatWibDisplay(new Date());
        const arrivalTime = ticket.tapInTime || ticket.arrivalReportedAt || nowLabel;
        const nextTimeline = [
          ...(ticket.timeline || []),
          {
            event: 'Kedatangan Dikonfirmasi Atasan (Selesai)',
            time: nowLabel,
            by: `${currentApprover.name} (Atasan)`,
            desc: `Kehadiran fisik di area kerja dikonfirmasi oleh ${currentApprover.name} (${arrivalTime}).`,
          },
        ];

        const res = await fetch('/api/tickets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...ticket,
            updateOnly: 1,
            status: 'Selesai',
            scanInTime: `${arrivalTime} (Dikonfirmasi Atasan: ${currentApprover.name})`,
            approverNote: `Kehadiran fisik diverifikasi oleh ${currentApprover.name}.`,
            timeline: nextTimeline,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json?.success) {
          throw new Error(json?.message || 'Gagal mengonfirmasi kedatangan');
        }
        await shared.syncSilent();
        notifyToast(`Kehadiran #${ticket.id} dikonfirmasi. Tiket resmi Selesai.`, 'success');
        return true;
      } catch (err: unknown) {
        notifyToast(err instanceof Error ? err.message : 'Gagal konfirmasi kedatangan', 'danger');
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [currentApprover.name, shared]
  );

  const requestArrivalPhoto = useCallback(
    async (ticket: ApproverTicket, reason: string) => {
      setSubmitting(true);
      try {
        const nowLabel = formatWibDisplay(new Date());
        const noteText = reason || 'Harap unggah foto bukti kehadiran fisik di area kerja.';
        const nextTimeline = [
          ...(ticket.timeline || []),
          {
            event: 'Diminta Bukti Foto Kedatangan',
            time: nowLabel,
            by: `${currentApprover.name} (Atasan)`,
            desc: noteText,
          },
        ];

        const res = await fetch('/api/tickets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...ticket,
            updateOnly: 1,
            status: 'Menunggu Verifikasi Atasan',
            approverNote: `[Minta Bukti Foto]: ${noteText}`,
            timeline: nextTimeline,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json?.success) {
          throw new Error(json?.message || 'Gagal mengirim permintaan foto');
        }

        await fetch('/api/notifications', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'create',
            recipientRole: 'karyawan',
            recipientNip: ticket.applicantNip,
            recipientName: ticket.applicantName,
            actorSource: 'approver',
            type: 'warning',
            priority: 'high',
            title: 'Verifikasi Kehadiran Memerlukan Bukti Foto',
            message: `Atasan (${currentApprover.name}) meminta Anda mengunggah foto bukti kehadiran untuk tiket #${ticket.id}: ${noteText}`,
            ticketId: ticket.id,
          }),
        });

        await shared.syncSilent();
        notifyToast(`Permintaan bukti foto dikirim ke ${ticket.applicantName}.`, 'info');
        return true;
      } catch (err: unknown) {
        notifyToast(err instanceof Error ? err.message : 'Gagal mengirim permintaan foto', 'danger');
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [currentApprover.name, shared]
  );

  const authorizeEmergencyQrScan = useCallback(
    async (rawQrText: string) => {
      const { ticketId } = parseEmergencyRequestQrText(rawQrText);
      const target = shared.tickets.find(
        (t) => t.id.trim().toUpperCase() === ticketId.trim().toUpperCase()
      ) as ApproverTicket | undefined;

      if (!target) {
        notifyToast(`Tiket darurat "${ticketId || rawQrText}" tidak ditemukan.`, 'danger');
        return false;
      }
      if (!target.isEmergency || target.status !== 'Menunggu Otorisasi Darurat') {
        notifyToast(`Tiket #${target.id} berstatus ${target.status}, bukan antrean otorisasi darurat.`, 'warning');
        return false;
      }

      return approvePermit(target, `[Otorisasi Sah]: Dibuka via Scan QR Atasan (${currentApprover.name}).`);
    },
    [approvePermit, currentApprover.name, shared.tickets]
  );

  const archiveApproverHistory = useCallback(
    async (ticketIds: string[]) => {
      if (ticketIds.length === 0) return false;
      setSubmitting(true);
      try {
        const res = await fetch('/api/tickets/delete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'soft_delete',
            ticketIds,
            role: activeRole === 'approver2' ? 'approver2' : 'approver',
            nip: currentApprover.nip,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json?.success) {
          throw new Error(json?.message || 'Gagal mengarsipkan riwayat atasan');
        }
        await shared.syncSilent();
        notifyToast(`${ticketIds.length} riwayat atasan diarsipkan.`, 'success');
        return true;
      } catch (err: unknown) {
        notifyToast(err instanceof Error ? err.message : 'Gagal mengarsipkan riwayat', 'danger');
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [activeRole, currentApprover.nip, shared]
  );

  return {
    ...shared,
    currentApprover,
    queues,
    notifications: myNotifications,
    submitting,
    approvePermit,
    rejectPermit,
    decideExtension,
    confirmArrival,
    requestArrivalPhoto,
    authorizeEmergencyQrScan,
    archiveApproverHistory,
    markAllNotificationsRead: () => shared.markNotificationsRead(activeRole, currentApprover.nip),
  };
}
