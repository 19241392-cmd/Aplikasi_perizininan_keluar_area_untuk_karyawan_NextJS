'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatWibDisplay, toMysqlDatetime } from '@/services/wibTime';
import {
  computeEmployeeStats,
  getActiveEmployeeTicket,
  getEmployeeTickets,
  type EmployeeTicket,
  type EmployeeTicketMember,
} from '@/services/karyawanHelpers';
import { getStoredCurrentUser, THEME_STORAGE_KEY } from '@/lib/clientSession';

export interface PortalUserProfile {
  kujangId: string;
  nip: string;
  username?: string;
  name: string;
  email?: string;
  phone?: string;
  department: string;
  title?: string;
  role: string;
  roleKey: string;
  directSupervisor?: string | null;
  status?: string;
  avatar?: string;
}

export interface PortalNotificationItem {
  id: string;
  recipientRole: string;
  recipientNip?: string | null;
  recipientName?: string | null;
  title: string;
  message: string;
  ticketId?: string | null;
  type?: string;
  priority?: string;
  isRead: boolean;
  createdAt?: string;
}

export interface CreatePermitFormPayload {
  isEmergency: boolean;
  approverNip: string;
  approverName: string;
  approverTitle: string;
  category: string;
  type: string;
  destination: string;
  reason: string;
  transportMode: string;
  vehiclePlate: string;
  plannedExit: string;
  estimatedReturn: string;
  isGroupDinas: boolean;
  members: EmployeeTicketMember[];
  documentName: string | null;
  documentUrl: string | null;
}

declare global {
  interface Window {
    ticketsList?: EmployeeTicket[];
    MOCK_USERS?: PortalUserProfile[];
    saveTickets?: (tickets: EmployeeTicket[]) => void;
    loadTickets?: () => EmployeeTicket[];
    loadUsers?: () => PortalUserProfile[];
    getKujangCurrentUser?: () => PortalUserProfile | null;
    kujangLogout?: () => void;
    switchRole?: (role: string, kujangId?: unknown) => void;
    showToast?: (message: string, type?: string) => void;
    SyncEngine?: {
      fetchFromMySQL?: () => Promise<void>;
    };
  }
}

function getDefaultEmployeeByRole(roleKey: string): PortalUserProfile {
  if (roleKey === 'karyawan2') {
    return {
      kujangId: 'KJG-991025',
      nip: 'PK-2024-8842',
      name: 'Arthur Morgan, S.Tr.T.',
      department: 'Departemen Rekayasa & Pemeliharaan',
      title: 'Staf Instrumentasi & Otomasi Pabrik',
      role: 'Karyawan',
      roleKey: 'karyawan2',
      directSupervisor: 'Ir. Hendra Gunawan, M.T.',
      avatar: '🤠',
    };
  }
  return {
    kujangId: 'KJG-991024',
    nip: 'PK-2024-8841',
    name: 'Budi Pratama, S.T.',
    department: 'Departemen Rekayasa & Pemeliharaan',
    title: 'Staf Rekayasa Mesin',
    role: 'Karyawan',
    roleKey: 'karyawan',
    directSupervisor: 'Ir. Hendra Gunawan, M.T.',
    avatar: '👷‍♂️',
  };
}

function notifyToast(msg: string, type: 'success' | 'info' | 'warning' | 'danger' | 'error' = 'info') {
  if (typeof window !== 'undefined' && typeof window.showToast === 'function') {
    window.showToast(msg, type);
  }
}

function generateTicketId(isEmergency: boolean): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(100 + Math.random() * 900);
  return isEmergency ? `IZ-EMG-${y}${m}${d}-${rand}` : `TK-${y}${m}${d}-${rand}`;
}

// [PANDUAN:TAHAP3-PORTAL-HOOK] Hook state & sinkronisasi React Karyawan ke API PostgreSQL dan bridge window legacy.
export function useKaryawanPortal(activeRole: string) {
  const [tickets, setTickets] = useState<EmployeeTicket[]>([]);
  const [users, setUsers] = useState<PortalUserProfile[]>([]);
  const [notifications, setNotifications] = useState<PortalNotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [isDark, setIsDark] = useState(false);
  const mountedRef = useRef(true);
  const syncingRef = useRef(false);

  const syncFromApi = useCallback(async (silent = false) => {
    if (syncingRef.current && silent) return;
    syncingRef.current = true;
    if (!silent) setLoading(true);
    setError(null);
    try {
      const [ticketsRes, usersRes, notifsRes] = await Promise.all([
        fetch('/api/tickets?limit=150', { cache: 'no-store' }),
        fetch('/api/users', { cache: 'no-store' }),
        fetch('/api/notifications?limit=40', { cache: 'no-store' }),
      ]);

      if (!mountedRef.current) return;

      if (ticketsRes.ok) {
        const json = await ticketsRes.json();
        if (json?.success && Array.isArray(json.data)) {
          setTickets(json.data);
        }
      } else if (ticketsRes.status >= 500) {
        setError('Server sedang sibuk memuat daftar tiket.');
      }

      if (usersRes.ok) {
        const uJson = await usersRes.json();
        if (uJson?.success && Array.isArray(uJson.data)) {
          setUsers(uJson.data);
        }
      }

      if (notifsRes.ok) {
        const nJson = await notifsRes.json();
        if (nJson?.success && Array.isArray(nJson.data)) {
          setNotifications(nJson.data);
        }
      }
    } catch {
      if (!silent) {
        setError('Koneksi ke server terganggu. Menampilkan data tersimpan.');
      }
    } finally {
      syncingRef.current = false;
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const initTimer = window.setTimeout(() => {
      if (!mountedRef.current) return;
      try {
        setIsDark(document.documentElement.classList.contains('theme-dark'));
      } catch {}
      void syncFromApi(false);
    }, 0);

    const timer = window.setInterval(() => {
      if (!document.hidden) {
        void syncFromApi(true);
      }
    }, 8000);

    const handleVisibleOrFocus = () => {
      if (!document.hidden) void syncFromApi(true);
    };
    document.addEventListener('visibilitychange', handleVisibleOrFocus);
    window.addEventListener('focus', handleVisibleOrFocus);

    return () => {
      mountedRef.current = false;
      window.clearTimeout(initTimer);
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibleOrFocus);
      window.removeEventListener('focus', handleVisibleOrFocus);
    };
  }, [syncFromApi]);

  const currentEmployee = useMemo<PortalUserProfile>(() => {
    const sessUser = getStoredCurrentUser();

    if (sessUser && (sessUser.roleKey === activeRole || sessUser.role === activeRole)) {
      const fromDir = users.find((u) => u.nip === sessUser.nip);
      return fromDir ? { ...sessUser, ...fromDir } : sessUser;
    }

    const fromUsers = users.find((u) => u.roleKey === activeRole && u.status === 'Aktif')
      || users.find((u) => u.roleKey === activeRole);
    if (fromUsers) return fromUsers;

    return getDefaultEmployeeByRole(activeRole);
  }, [activeRole, users]);

  const approvers = useMemo(
    () =>
      users.filter(
        (u) =>
          u.status === 'Aktif' &&
          (u.roleKey === 'approver' || u.roleKey === 'approver2')
      ),
    [users]
  );

  const colleagues = useMemo(
    () =>
      users.filter(
        (u) =>
          u.status === 'Aktif' &&
          u.nip !== currentEmployee.nip &&
          (u.roleKey === 'karyawan' || u.roleKey === 'karyawan2')
      ),
    [users, currentEmployee.nip]
  );

  const employeeTickets = useMemo(
    () => getEmployeeTickets(tickets, currentEmployee.nip),
    [tickets, currentEmployee.nip]
  );

  const activeTicket = useMemo(
    () => getActiveEmployeeTicket(tickets, currentEmployee.nip),
    [tickets, currentEmployee.nip]
  );

  const stats = useMemo(
    () => computeEmployeeStats(tickets, currentEmployee.nip),
    [tickets, currentEmployee.nip]
  );

  const myNotifications = useMemo(
    () =>
      notifications.filter(
        (n) =>
          (!n.recipientNip && (n.recipientRole === 'karyawan' || n.recipientRole === 'all')) ||
          n.recipientNip === currentEmployee.nip
      ),
    [notifications, currentEmployee.nip]
  );

  const toggleTheme = useCallback(() => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    try {
      document.documentElement.classList.toggle('theme-dark', nextDark);
      document.body?.classList.toggle('theme-dark', nextDark);
      localStorage.setItem(THEME_STORAGE_KEY, nextDark ? 'dark' : 'light');
    } catch {}
  }, [isDark]);

  const submitPermitRequest = useCallback(
    async (form: CreatePermitFormPayload) => {
      setSubmitting(true);
      try {
        const ticketId = generateTicketId(form.isEmergency);
        const nowLabel = formatWibDisplay(new Date());
        const status = form.isEmergency ? 'Menunggu Otorisasi Darurat' : 'Menunggu Persetujuan';

        const payload = {
          id: ticketId,
          applicantNip: currentEmployee.nip,
          applicantName: currentEmployee.name,
          applicantPhone: currentEmployee.phone || null,
          department: currentEmployee.department,
          category: form.category,
          type: form.type,
          destination: form.destination,
          reason: form.reason,
          transportMode: form.transportMode || 'Kendaraan dinas',
          vehiclePlate: form.vehiclePlate || null,
          plannedExit: toMysqlDatetime(form.plannedExit) || form.plannedExit,
          estimatedReturn: form.estimatedReturn
            ? toMysqlDatetime(form.estimatedReturn) || form.estimatedReturn
            : null,
          status,
          isEmergency: form.isEmergency ? 1 : 0,
          isGroupDinas: form.isGroupDinas ? 1 : 0,
          members: form.isGroupDinas ? form.members : [],
          approverNip: form.approverNip || null,
          approverName: form.approverName || null,
          approverTitle: form.approverTitle || null,
          documentName: form.documentName,
          documentUrl: form.documentUrl,
          timeline: [
            {
              event: form.isEmergency ? 'Pengajuan Darurat Tercatat' : 'Pengajuan dibuat',
              time: nowLabel,
              by: currentEmployee.name,
              desc: `${form.category} — ${form.type}`,
            },
          ],
        };

        const res = await fetch('/api/tickets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const json = await res.json();
        if (!res.ok || !json?.success) {
          throw new Error(json?.message || 'Gagal menyimpan pengajuan izin');
        }

        await syncFromApi(true);
        notifyToast(
          `Pengajuan izin #${ticketId} berhasil dikirim ke ${form.approverName || 'Atasan'}.`,
          'success'
        );
        return ticketId;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Gagal mengirim pengajuan izin';
        notifyToast(msg, 'danger');
        return null;
      } finally {
        setSubmitting(false);
      }
    },
    [currentEmployee, syncFromApi]
  );

  const cancelPermitTicket = useCallback(
    async (ticketId: string, reason: string) => {
      setSubmitting(true);
      try {
        const res = await fetch('/api/tickets/update', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ticketId,
            action: 'cancel',
            cancellationReason: reason || 'Dibatalkan oleh pemohon.',
            cancelledBy: currentEmployee.name,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json?.success) {
          throw new Error(json?.message || 'Gagal membatalkan pengajuan');
        }
        await syncFromApi(true);
        notifyToast(`Tiket #${ticketId} berhasil dibatalkan.`, 'info');
        return true;
      } catch (err: unknown) {
        notifyToast(err instanceof Error ? err.message : 'Gagal membatalkan tiket', 'danger');
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [currentEmployee.name, syncFromApi]
  );

  const requestExtension = useCallback(
    async (ticketId: string, newEstimatedReturn: string, reason: string) => {
      setSubmitting(true);
      try {
        const res = await fetch('/api/tickets/update', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ticketId,
            action: 'request_extension',
            newEstimatedReturn: toMysqlDatetime(newEstimatedReturn) || newEstimatedReturn,
            reason,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json?.success) {
          throw new Error(json?.message || 'Gagal mengajukan perpanjangan waktu');
        }
        await syncFromApi(true);
        notifyToast(`Permohonan perpanjangan waktu tiket #${ticketId} dikirim.`, 'success');
        return true;
      } catch (err: unknown) {
        notifyToast(err instanceof Error ? err.message : 'Gagal mengajukan perpanjangan', 'danger');
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [syncFromApi]
  );

  const cancelExtension = useCallback(
    async (ticketId: string) => {
      setSubmitting(true);
      try {
        const res = await fetch('/api/tickets/update', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ticketId, action: 'cancel_extension' }),
        });
        const json = await res.json();
        if (!res.ok || !json?.success) {
          throw new Error(json?.message || 'Gagal membatalkan perpanjangan');
        }
        await syncFromApi(true);
        notifyToast('Permohonan perpanjangan waktu dibatalkan.', 'info');
        return true;
      } catch (err: unknown) {
        notifyToast(err instanceof Error ? err.message : 'Gagal membatalkan perpanjangan', 'danger');
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [syncFromApi]
  );

  const verifyEmergencyPinAndUnlock = useCallback(
    async (ticket: EmployeeTicket, pin: string) => {
      setSubmitting(true);
      try {
        const pinRes = await fetch('/api/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'verify_pin',
            approverNip: ticket.approverNip || '',
            approverName: ticket.approverName || '',
            pin,
          }),
        });
        const pinJson = await pinRes.json();
        if (!pinRes.ok || !pinJson?.success) {
          throw new Error(pinJson?.message || 'PIN Otorisasi Atasan tidak sesuai');
        }

        const nowLabel = formatWibDisplay(new Date());
        const authorizerName = pinJson.data?.name || ticket.approverName || 'Atasan Peninjau';
        const nextTimeline = [
          ...(ticket.timeline || []),
          {
            event: 'Otorisasi Darurat Berhasil (PIN Atasan)',
            time: nowLabel,
            by: authorizerName,
            desc: 'QR Code darurat dibuka menggunakan 6 digit PIN rahasia atasan.',
          },
        ];

        const syncRes = await fetch('/api/tickets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...ticket,
            updateOnly: 1,
            status: 'Disetujui',
            isEmergency: 1,
            approverNote: `[Otorisasi Sah]: QR Code dibuka via PIN Otorisasi Atasan oleh ${authorizerName}.`,
            emergencyAuthorizerNip: pinJson.data?.nip || ticket.approverNip || null,
            emergencyAuthorizerName: authorizerName,
            timeline: nextTimeline,
          }),
        });
        const syncJson = await syncRes.json();
        if (!syncRes.ok || !syncJson?.success) {
          throw new Error(syncJson?.message || 'Gagal membuka kunci tiket darurat');
        }

        await syncFromApi(true);
        notifyToast(`QR Code Darurat #${ticket.id} berhasil diaktifkan!`, 'success');
        return { ok: true as const };
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Verifikasi PIN gagal';
        return { ok: false as const, message: msg };
      } finally {
        setSubmitting(false);
      }
    },
    [syncFromApi]
  );

  const reportDinasTapIn = useCallback(
    async (ticket: EmployeeTicket, memberNip?: string, memberName?: string) => {
      setSubmitting(true);
      try {
        const nowLabel = formatWibDisplay(new Date());
        const actorNip = memberNip || currentEmployee.nip;
        const actorName = memberName || currentEmployee.name;
        const nextTimeline = [
          ...(ticket.timeline || []),
          {
            event: 'Tap In Gerbang Masuk',
            time: nowLabel,
            by: `${actorName} (${actorNip})`,
            desc: `Tap In kartu akses oleh ${actorName}. Menunggu verifikasi kehadiran oleh Atasan.`,
          },
        ];

        const res = await fetch('/api/tickets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...ticket,
            updateOnly: 1,
            status: 'Menunggu Verifikasi Atasan',
            tapInTime: nowLabel,
            tapInMember: actorName,
            tapInNip: actorNip,
            arrivalReportedTime: nowLabel,
            arrivalReportedAt: nowLabel,
            timeFrozen: 1,
            timeline: nextTimeline,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json?.success) {
          throw new Error(json?.message || 'Gagal mencatat Tap In');
        }

        await syncFromApi(true);
        notifyToast(`Tap In #${ticket.id} tercatat. Menunggu verifikasi atasan.`, 'success');
        return true;
      } catch (err: unknown) {
        notifyToast(err instanceof Error ? err.message : 'Gagal Tap In', 'danger');
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [currentEmployee.name, currentEmployee.nip, syncFromApi]
  );

  const submitArrivalProof = useCallback(
    async (ticket: EmployeeTicket, photoDataUrl: string, note: string) => {
      setSubmitting(true);
      try {
        const nowLabel = formatWibDisplay(new Date());
        const nextTimeline = [
          ...(ticket.timeline || []),
          {
            event: 'Bukti Kedatangan Diunggah',
            time: nowLabel,
            by: currentEmployee.name,
            desc: note || 'Foto bukti kedatangan fisik diunggah untuk verifikasi atasan.',
          },
        ];

        const res = await fetch('/api/tickets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...ticket,
            updateOnly: 1,
            status: 'Menunggu Verifikasi Atasan',
            arrivalProofPhoto: photoDataUrl,
            arrivalProofAt: nowLabel,
            arrivalProofBy: currentEmployee.name,
            arrivalProofNote: note || 'Foto bukti kedatangan di ruangan kerja',
            timeline: nextTimeline,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json?.success) {
          throw new Error(json?.message || 'Gagal mengirim bukti kedatangan');
        }
        await syncFromApi(true);
        notifyToast(`Foto bukti kedatangan untuk #${ticket.id} berhasil dikirim.`, 'success');
        return true;
      } catch (err: unknown) {
        notifyToast(err instanceof Error ? err.message : 'Gagal mengirim bukti kedatangan', 'danger');
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [currentEmployee.name, syncFromApi]
  );

  const archiveEmployeeHistory = useCallback(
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
            role: 'karyawan',
            nip: currentEmployee.nip,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json?.success) {
          throw new Error(json?.message || 'Gagal mengarsipkan riwayat');
        }

        const nextLocal = tickets.map((t) =>
          ticketIds.includes(t.id)
            ? {
                ...t,
                deletedByKaryawanNips: Array.from(
                  new Set([...(t.deletedByKaryawanNips || []), currentEmployee.nip])
                ),
              }
            : t
        );
        setTickets(nextLocal);
        await syncFromApi(true);
        notifyToast(`${ticketIds.length} riwayat berhasil diarsipkan.`, 'success');
        return true;
      } catch (err: unknown) {
        notifyToast(err instanceof Error ? err.message : 'Gagal mengarsipkan riwayat', 'danger');
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [currentEmployee.nip, syncFromApi, tickets]
  );

  const markAllNotificationsRead = useCallback(async () => {
    try {
      await fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'mark_all_read',
          role: 'karyawan',
          nip: currentEmployee.nip,
        }),
      });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {}
  }, [currentEmployee.nip]);

  return {
    currentEmployee,
    approvers,
    colleagues,
    tickets,
    employeeTickets,
    activeTicket,
    stats,
    notifications: myNotifications,
    loading,
    error,
    submitting,
    isDark,
    toggleTheme,
    refresh: () => syncFromApi(false),
    submitPermitRequest,
    cancelPermitTicket,
    requestExtension,
    cancelExtension,
    verifyEmergencyPinAndUnlock,
    reportDinasTapIn,
    submitArrivalProof,
    archiveEmployeeHistory,
    markAllNotificationsRead,
  };
}
