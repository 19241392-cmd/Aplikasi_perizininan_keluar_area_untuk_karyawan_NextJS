'use client';

import { useCallback, useMemo, useState } from 'react';
import {
  buildExcelReportRows,
  computeAdminMetrics,
  computeDepartmentVolume,
  computeHourlyTraffic,
  type AdminTicket,
} from '@/services/adminHelpers';
import { exportRowsToExcel } from '@/lib/lazyVendor';
import { useSharedPortalData } from '@/hooks/useSharedPortalData';
import type { PortalUserProfile } from '@/hooks/useKaryawanPortal';
import { getStoredCurrentUser } from '@/lib/clientSession';

function notifyToast(msg: string, type: 'success' | 'info' | 'warning' | 'danger' = 'info') {
  if (typeof window !== 'undefined' && typeof window.showToast === 'function') {
    window.showToast(msg, type);
  }
}

export interface UpsertUserPayload {
  originalId?: string;
  kujangId: string;
  nip: string;
  username?: string;
  name: string;
  email: string;
  phone?: string;
  department: string;
  role: string;
  roleKey: string;
  title?: string;
  directSupervisor?: string | null;
  status: 'Aktif' | 'Nonaktif' | 'Dicabut';
  avatar?: string;
  password?: string;
}

// [PANDUAN:TAHAP5-ADMIN-HOOK] Hook state, analitik K3, manajemen pengguna KUJANG ID, dan ekspor Admin.
export function useAdminPortal() {
  const shared = useSharedPortalData();
  const [submitting, setSubmitting] = useState(false);

  const currentAdmin = useMemo<PortalUserProfile>(() => {
    const sessUser = getStoredCurrentUser();

    if (sessUser && sessUser.roleKey === 'admin') {
      const fromDir = shared.users.find((u) => u.nip === sessUser.nip);
      return fromDir ? { ...sessUser, ...fromDir } : sessUser;
    }

    return (
      shared.users.find((u) => u.roleKey === 'admin' && u.status === 'Aktif') ||
      shared.users.find((u) => u.roleKey === 'admin') || {
        kujangId: 'KJG-661009',
        nip: 'ADM-2016-019',
        name: 'Bambang Sutrisno, S.T.',
        department: 'Departemen Pengamanan & K3',
        title: 'Supervisi Pengamanan & K3',
        role: 'Administrator Pengamanan & K3',
        roleKey: 'admin',
      }
    );
  }, [shared.users]);

  const metrics = useMemo(
    () => computeAdminMetrics(shared.tickets as AdminTicket[]),
    [shared.tickets]
  );

  const departmentStats = useMemo(
    () => computeDepartmentVolume(shared.tickets as AdminTicket[]),
    [shared.tickets]
  );

  const trafficStats = useMemo(
    () => computeHourlyTraffic(shared.tickets as AdminTicket[]),
    [shared.tickets]
  );

  const myNotifications = useMemo(
    () =>
      shared.notifications.filter(
        (n) => n.recipientRole === 'admin' || n.recipientRole === 'all' || n.recipientNip === currentAdmin.nip
      ),
    [currentAdmin.nip, shared.notifications]
  );

  const upsertUser = useCallback(
    async (payload: UpsertUserPayload) => {
      setSubmitting(true);
      try {
        const res = await fetch('/api/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'upsert_user', ...payload }),
        });
        const json = await res.json();
        if (!res.ok || !json?.success) {
          throw new Error(json?.message || 'Gagal menyimpan data pengguna');
        }
        await shared.syncSilent();
        notifyToast(`Data akun ${payload.name} berhasil disimpan.`, 'success');
        return true;
      } catch (err: unknown) {
        notifyToast(err instanceof Error ? err.message : 'Gagal menyimpan pengguna', 'danger');
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [shared]
  );

  const toggleUserStatus = useCallback(
    async (user: PortalUserProfile) => {
      if (user.roleKey === 'admin' && user.status === 'Aktif') {
        const activeAdmins = shared.users.filter((u) => u.roleKey === 'admin' && u.status === 'Aktif');
        if (activeAdmins.length <= 1) {
          notifyToast('Tidak dapat mencabut akses Administrator utama satu-satunya.', 'warning');
          return false;
        }
      }
      const nextStatus = user.status === 'Aktif' ? 'Dicabut' : 'Aktif';
      setSubmitting(true);
      try {
        const res = await fetch('/api/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'toggle_status',
            kujangId: user.kujangId,
            nip: user.nip,
            status: nextStatus,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json?.success) {
          throw new Error(json?.message || 'Gagal mengubah status pengguna');
        }
        await shared.syncSilent();
        notifyToast(`Akses ${user.name} diubah menjadi ${nextStatus}.`, 'success');
        return true;
      } catch (err: unknown) {
        notifyToast(err instanceof Error ? err.message : 'Gagal mengubah status akun', 'danger');
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [shared]
  );

  const deleteUser = useCallback(
    async (user: PortalUserProfile) => {
      if (user.roleKey === 'admin' && user.status === 'Aktif') {
        const activeAdmins = shared.users.filter((u) => u.roleKey === 'admin' && u.status === 'Aktif');
        if (activeAdmins.length <= 1) {
          notifyToast('Tidak dapat menghapus Administrator utama satu-satunya.', 'warning');
          return false;
        }
      }
      setSubmitting(true);
      try {
        const res = await fetch('/api/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'delete_user',
            kujangId: user.kujangId,
            nip: user.nip,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json?.success) {
          throw new Error(json?.message || 'Gagal menghapus pengguna');
        }
        await shared.syncSilent();
        notifyToast(`Akun ${user.name} telah dihapus.`, 'info');
        return true;
      } catch (err: unknown) {
        notifyToast(err instanceof Error ? err.message : 'Gagal menghapus akun', 'danger');
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [shared]
  );

  const exportExcel = useCallback(async (ticketsToExport: AdminTicket[]) => {
    try {
      const rows = buildExcelReportRows(ticketsToExport);
      const stamp = new Date().toISOString().slice(0, 10);
      await exportRowsToExcel(rows, `Laporan_Izin_Keluar_PKC_${stamp}.xlsx`);
      notifyToast(`Berhasil mengunduh Excel (${rows.length} baris).`, 'success');
    } catch (err: unknown) {
      notifyToast(err instanceof Error ? err.message : 'Gagal mengekspor Excel', 'danger');
    }
  }, []);

  const archiveAuditTickets = useCallback(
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
            role: 'admin',
            nip: currentAdmin.nip,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json?.success) {
          throw new Error(json?.message || 'Gagal menyembunyikan entri audit');
        }
        await shared.syncSilent();
        notifyToast(`${ticketIds.length} entri audit diarsipkan dari tampilan.`, 'success');
        return true;
      } catch (err: unknown) {
        notifyToast(err instanceof Error ? err.message : 'Gagal mengarsipkan audit', 'danger');
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [currentAdmin.nip, shared]
  );

  return {
    ...shared,
    currentAdmin,
    metrics,
    departmentStats,
    trafficStats,
    notifications: myNotifications,
    submitting,
    upsertUser,
    toggleUserStatus,
    deleteUser,
    exportExcel,
    archiveAuditTickets,
    markAllNotificationsRead: () => shared.markNotificationsRead('admin', currentAdmin.nip),
  };
}
