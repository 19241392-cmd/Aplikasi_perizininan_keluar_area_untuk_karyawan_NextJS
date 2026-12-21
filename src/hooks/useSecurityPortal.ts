'use client';

import { useCallback, useMemo, useState } from 'react';
import { computeLateMinutes } from '@/services/wibTime';
import {
  buildSecurityQueues,
  evaluateGateScanEligibility,
  findTicketByScanQuery,
  GATE_LOCATIONS,
  type GateEligibilityResult,
  type SecurityTicket,
} from '@/services/securityHelpers';
import { useSharedPortalData } from '@/hooks/useSharedPortalData';
import type { PortalUserProfile } from '@/hooks/useKaryawanPortal';

function notifyToast(msg: string, type: 'success' | 'info' | 'warning' | 'danger' = 'info') {
  if (typeof window !== 'undefined' && typeof window.showToast === 'function') {
    window.showToast(msg, type);
  }
}

function getGateOfficerProfile(gate: string, users: PortalUserProfile[]): { name: string; nip: string } {
  const gLower = gate.toLowerCase();
  const matched = users.find(
    (u) =>
      u.roleKey === 'security' &&
      ((gLower.includes('pos 2') && String(u.role || '').toLowerCase().includes('pos 2')) ||
        (gLower.includes('pos 3') && String(u.role || '').toLowerCase().includes('pos 3')) ||
        (gLower.includes('pos 1') && String(u.role || '').toLowerCase().includes('pos 1')))
  );
  if (matched) return { name: matched.name, nip: matched.nip };
  if (gLower.includes('pos 2')) return { name: 'Kopral Dani', nip: 'SEC-2019-088' };
  if (gLower.includes('pos 3')) return { name: 'Praka Ilham', nip: 'SEC-2020-105' };
  return { name: 'Sertu Agus', nip: 'SEC-2018-042' };
}

// [PANDUAN:TAHAP4-SECURITY-HOOK] Hook state, pemindai QR gerbang, dan mutasi Scan Out / Tap In Pos Jaga.
export function useSecurityPortal() {
  const shared = useSharedPortalData();
  const [selectedGate, setSelectedGate] = useState<string>(GATE_LOCATIONS[0]);
  const [historyGateFilter, setHistoryGateFilter] = useState<string>('all');
  const [submitting, setSubmitting] = useState(false);

  const officer = useMemo(
    () => getGateOfficerProfile(selectedGate, shared.users),
    [selectedGate, shared.users]
  );

  const queues = useMemo(
    () => buildSecurityQueues(shared.tickets as SecurityTicket[], historyGateFilter),
    [historyGateFilter, shared.tickets]
  );

  const myNotifications = useMemo(
    () =>
      shared.notifications.filter(
        (n) => n.recipientRole === 'security' || n.recipientRole === 'all' || n.recipientNip === officer.nip
      ),
    [officer.nip, shared.notifications]
  );

  const verifyScanQuery = useCallback(
    (rawQuery: string): { ticket: SecurityTicket; eligibility: GateEligibilityResult } | null => {
      const ticket = findTicketByScanQuery(shared.tickets as SecurityTicket[], rawQuery);
      if (!ticket) {
        notifyToast(`Tiket atau NIP "${rawQuery}" tidak ditemukan di sistem.`, 'danger');
        return null;
      }
      const eligibility = evaluateGateScanEligibility(ticket);
      const toastTone =
        eligibility.tone === 'danger'
          ? 'danger'
          : eligibility.tone === 'warning'
            ? 'warning'
            : eligibility.tone === 'success'
              ? 'success'
              : 'info';
      notifyToast(eligibility.message, toastTone);
      return { ticket, eligibility };
    },
    [shared.tickets]
  );

  const executeScanOut = useCallback(
    async (ticket: SecurityTicket) => {
      setSubmitting(true);
      try {
        const res = await fetch('/api/tickets/update', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ticketId: ticket.id,
            action: 'scan_out',
            gate: selectedGate,
            officer: officer.name,
          }),
        });
        const json = await res.json();
        if (res.status === 403) {
          throw new Error(
            json?.message || 'Akses server ditolak: login sebagai Pos Jaga atau Admin untuk memproses Scan Out.'
          );
        }
        if (!res.ok || !json?.success) {
          throw new Error(json?.message || 'Gagal mencatat Scan Out');
        }
        await shared.syncSilent();
        notifyToast(`Scan Out #${ticket.id} berhasil di ${selectedGate}.`, 'success');
        return true;
      } catch (err: unknown) {
        notifyToast(err instanceof Error ? err.message : 'Gagal mencatat Scan Out', 'danger');
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [officer.name, selectedGate, shared]
  );

  const executeTapIn = useCallback(
    async (ticket: SecurityTicket) => {
      setSubmitting(true);
      try {
        const lateMinutes = computeLateMinutes(ticket.estimatedReturn);
        const isLate = ticket.status === 'Terlambat' || lateMinutes > 0;
        const res = await fetch('/api/tickets/update', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ticketId: ticket.id,
            action: 'tap_in',
            gate: selectedGate,
            officer: officer.name,
            isLate: isLate ? 1 : 0,
            lateMinutes,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json?.success) {
          throw new Error(json?.message || 'Gagal mencatat Tap In');
        }
        await shared.syncSilent();
        notifyToast(
          isLate
            ? `Tap In #${ticket.id} tercatat (Terlambat ${lateMinutes} menit).`
            : `Tap In #${ticket.id} tercatat tepat waktu di ${selectedGate}.`,
          isLate ? 'warning' : 'success'
        );
        return true;
      } catch (err: unknown) {
        notifyToast(err instanceof Error ? err.message : 'Gagal mencatat Tap In', 'danger');
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [officer.name, selectedGate, shared]
  );

  const archiveSecurityHistory = useCallback(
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
            role: 'security',
            nip: officer.nip,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json?.success) {
          throw new Error(json?.message || 'Gagal mengarsipkan riwayat Pos Jaga');
        }
        await shared.syncSilent();
        notifyToast(`${ticketIds.length} log gerbang diarsipkan.`, 'success');
        return true;
      } catch (err: unknown) {
        notifyToast(err instanceof Error ? err.message : 'Gagal mengarsipkan log', 'danger');
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [officer.nip, shared]
  );

  return {
    ...shared,
    selectedGate,
    setSelectedGate,
    historyGateFilter,
    setHistoryGateFilter,
    officer,
    queues,
    notifications: myNotifications,
    submitting,
    verifyScanQuery,
    executeScanOut,
    executeTapIn,
    archiveSecurityHistory,
    markAllNotificationsRead: () => shared.markNotificationsRead('security', officer.nip),
  };
}
