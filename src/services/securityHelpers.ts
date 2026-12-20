// [PANDUAN:TAHAP4-SECURITY-HELPER] Helper murni untuk pencocokan QR gerbang, validasi kelayakan Scan Out/Tap In, dan antrean Pos Jaga.
import { isFinalStatus, isOutsideAreaStatus } from '@/services/ticketRules';
import type { EmployeeTicket } from '@/services/karyawanHelpers';

export const GATE_LOCATIONS = [
  'Pos 1 Gerbang Utama',
  'Pos 2 Gerbang Barat',
  'Pos 3 Gerbang Timur',
] as const;

export interface SecurityTicket extends EmployeeTicket {
  deletedBySecurity?: boolean;
}

export interface GateEligibilityResult {
  actionType: 'scan_out' | 'tap_in' | 'blocked' | 'done';
  tone: 'success' | 'warning' | 'danger' | 'info';
  message: string;
}

/**
 * Mencocokkan tiket dari hasil scan QR (`KUJANG-PASS|id|...`), ID tiket langsung, atau NIP karyawan.
 */
export function findTicketByScanQuery(
  tickets: SecurityTicket[],
  rawQuery: string
): SecurityTicket | null {
  const q = String(rawQuery || '').trim();
  if (!q) return null;

  let searchId = q;
  if (q.includes('|')) {
    const parts = q.split('|').map((p) => p.trim());
    if (parts.length >= 2 && parts[1]) {
      searchId = parts[1];
    }
  }

  const upperId = searchId.toUpperCase();
  const upperFull = q.toUpperCase();

  const byId = (tickets || []).find((t) => {
    const tid = String(t.id || '').trim().toUpperCase();
    return tid === upperId || tid === upperFull;
  });
  if (byId) return byId;

  const byNipList = (tickets || []).filter(
    (t) => String(t.applicantNip || '').trim().toUpperCase() === upperFull
  );
  if (byNipList.length === 0) return null;

  return byNipList.find((t) => !isFinalStatus(t.status)) || byNipList[0];
}

/**
 * Menilai apakah tiket dapat diproses Scan Out, Tap In, atau harus ditolak di Pos Jaga.
 */
export function evaluateGateScanEligibility(ticket: SecurityTicket): GateEligibilityResult {
  if (!ticket) {
    return { actionType: 'blocked', tone: 'danger', message: 'Data tiket tidak ditemukan.' };
  }

  if (ticket.isEmergency && ticket.emergencyLocked) {
    return {
      actionType: 'blocked',
      tone: 'danger',
      message: `Akses Ditolak: Tiket darurat #${ticket.id} masih terkunci dan belum diotorisasi Atasan.`,
    };
  }

  if (ticket.status === 'Kedaluwarsa' || ticket.status === 'Kadaluwarsa') {
    return {
      actionType: 'blocked',
      tone: 'danger',
      message: `Akses Ditolak: Tiket #${ticket.id} telah KEDALUWARSA. Karyawan wajib mengajukan ulang.`,
    };
  }

  if (ticket.status === 'Menunggu Persetujuan' || ticket.status === 'Menunggu Otorisasi Darurat') {
    return {
      actionType: 'blocked',
      tone: 'warning',
      message: `Akses Ditolak: Tiket #${ticket.id} belum disetujui Atasan.`,
    };
  }

  if (ticket.status === 'Disetujui') {
    if (ticket.scanOutTime) {
      return {
        actionType: 'blocked',
        tone: 'danger',
        message: `Tiket #${ticket.id} sudah pernah tercatat Scan Out (${ticket.scanOutTime}).`,
      };
    }
    return {
      actionType: 'scan_out',
      tone: ticket.isEmergency ? 'warning' : 'success',
      message: ticket.isEmergency
        ? `Tiket Darurat #${ticket.id} SAH. Periksa kondisi fisik sebelum Scan Out.`
        : `Tiket #${ticket.id} valid dan disetujui. Siap diproses Scan Out.`,
    };
  }

  if (isOutsideAreaStatus(ticket.status)) {
    return {
      actionType: 'tap_in',
      tone: ticket.status === 'Terlambat' ? 'warning' : 'info',
      message: `Tiket #${ticket.id} berstatus ${ticket.status}. Dapat diproses Tap In kepulangan di gerbang.`,
    };
  }

  return {
    actionType: 'done',
    tone: 'info',
    message: `Tiket #${ticket.id} berstatus ${ticket.status}.`,
  };
}

export interface SecurityQueueSummary {
  readyForExit: SecurityTicket[];
  currentlyOutside: SecurityTicket[];
  lateOutsideCount: number;
  gateLogs: SecurityTicket[];
}

/**
 * Mengelompokkan antrean Pos Jaga (siap keluar, di luar area, keterlambatan, dan log gerbang).
 */
export function buildSecurityQueues(
  tickets: SecurityTicket[],
  gateFilter = 'all'
): SecurityQueueSummary {
  const readyForExit: SecurityTicket[] = [];
  const currentlyOutside: SecurityTicket[] = [];
  const gateLogs: SecurityTicket[] = [];

  for (const t of tickets || []) {
    if (t.status === 'Disetujui' && !t.scanOutTime) {
      readyForExit.push(t);
    }
    if (isOutsideAreaStatus(t.status)) {
      currentlyOutside.push(t);
    }
    const hasGateActivity = Boolean(t.scanOutTime || t.scanInTime);
    if (hasGateActivity && !t.deletedBySecurity) {
      if (gateFilter === 'all') {
        gateLogs.push(t);
      } else {
        const prefix = gateFilter.split(' ').slice(0, 2).join(' ').toLowerCase();
        const hay = `${t.scanOutGate || ''} ${t.scanOutTime || ''} ${t.scanInGate || ''} ${t.scanInTime || ''}`.toLowerCase();
        if (hay.includes(prefix)) {
          gateLogs.push(t);
        }
      }
    }
  }

  return {
    readyForExit,
    currentlyOutside,
    lateOutsideCount: currentlyOutside.filter((t) => t.status === 'Terlambat').length,
    gateLogs,
  };
}
