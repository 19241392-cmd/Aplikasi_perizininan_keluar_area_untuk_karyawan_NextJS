// [PANDUAN:TAHAP3-KARYAWAN-HELPER] Helper murni untuk penyaringan tiket, statistik, QR payload, dan riwayat karyawan.
import { isFinalStatus } from '@/services/ticketRules';

export interface EmployeeTicketMember {
  nip: string;
  name: string;
  department?: string;
  role?: string;
  status?: string;
}

export interface EmployeeTicket {
  id: string;
  applicantNip: string;
  applicantName: string;
  applicantPhone?: string | null;
  createdForNip?: string | null;
  department: string;
  category: string;
  type: string;
  destination: string;
  reason: string;
  transportMode?: string;
  vehiclePlate?: string | null;
  plannedExit: string;
  estimatedReturn?: string | null;
  status: string;
  isEmergency?: boolean;
  isGroupDinas?: boolean;
  isLate?: boolean;
  lateMinutes?: number;
  approverNip?: string | null;
  approverName?: string | null;
  approverTitle?: string | null;
  approverNote?: string | null;
  rejectionReason?: string | null;
  cancellationReason?: string | null;
  emergencyLocked?: boolean;
  qrLocked?: boolean;
  emergencyUnlockMethod?: string | null;
  scanOutGate?: string | null;
  securityOfficerOut?: string | null;
  scanOutTime?: string | null;
  scanInGate?: string | null;
  securityOfficerIn?: string | null;
  scanInTime?: string | null;
  tapInTime?: string | null;
  arrivalReportedAt?: string | null;
  arrivalProofPhoto?: string | null;
  documentName?: string | null;
  documentUrl?: string | null;
  hasExtensionPending?: boolean;
  pendingExtension?: {
    newEstimatedReturn?: string;
    reason?: string;
    status?: string;
  } | null;
  members?: EmployeeTicketMember[];
  timeline?: Array<{
    event?: string;
    title?: string;
    time?: string;
    by?: string;
    actor?: string;
    desc?: string;
    description?: string;
    gate?: string | null;
  }>;
  deletedByKaryawan?: boolean;
  deletedByKaryawanNips?: string[];
  createdAt?: string;
}

export interface EmployeeStatsSummary {
  total: number;
  activeCount: number;
  doneCount: number;
  lateCount: number;
  byCategory: {
    dinas: number;
    pribadi: number;
    darurat: number;
  };
}

/**
 * Memeriksa apakah tiket termasuk milik karyawan tertentu (pemohon utama atau anggota rombongan).
 */
export function isTicketOwnedByEmployee(ticket: EmployeeTicket, nip: string): boolean {
  if (!ticket || !nip) return false;
  if (ticket.applicantNip === nip || ticket.createdForNip === nip) return true;
  if (Array.isArray(ticket.members)) {
    return ticket.members.some((m) => m && m.nip === nip);
  }
  return false;
}

/**
 * Memeriksa apakah tiket sudah disembunyikan (soft-delete) dari riwayat karyawan tertentu.
 */
export function isTicketSoftDeletedForEmployee(ticket: EmployeeTicket, nip: string): boolean {
  if (Array.isArray(ticket.deletedByKaryawanNips) && ticket.deletedByKaryawanNips.includes(nip)) {
    return true;
  }
  if (ticket.deletedByKaryawan && ticket.applicantNip === nip) {
    return true;
  }
  return false;
}

/**
 * Mengambil seluruh tiket milik karyawan yang belum dihapus dari tampilan riwayatnya.
 */
export function getEmployeeTickets(tickets: EmployeeTicket[], nip: string): EmployeeTicket[] {
  return (tickets || []).filter(
    (t) => isTicketOwnedByEmployee(t, nip) && !isTicketSoftDeletedForEmployee(t, nip)
  );
}

/**
 * Mengambil satu tiket izin aktif terbaru milik karyawan yang belum berstatus final.
 */
export function getActiveEmployeeTicket(tickets: EmployeeTicket[], nip: string): EmployeeTicket | null {
  const owned = (tickets || []).filter((t) => isTicketOwnedByEmployee(t, nip));
  return owned.find((t) => !isFinalStatus(t.status)) || null;
}

/**
 * Menghitung ringkasan statistik dan sebaran kategori pengajuan karyawan.
 */
export function computeEmployeeStats(tickets: EmployeeTicket[], nip: string): EmployeeStatsSummary {
  const owned = (tickets || []).filter((t) => isTicketOwnedByEmployee(t, nip));
  let activeCount = 0;
  let doneCount = 0;
  let lateCount = 0;
  let dinas = 0;
  let pribadi = 0;
  let darurat = 0;

  for (const t of owned) {
    if (!isFinalStatus(t.status)) {
      activeCount++;
    }
    if (String(t.status || '').startsWith('Selesai')) {
      doneCount++;
    }
    if (t.isLate || t.status === 'Terlambat' || t.status === 'Selesai (Terlambat)') {
      lateCount++;
    }
    if (t.isEmergency) {
      darurat++;
    } else if (String(t.category || '').toLowerCase().includes('dinas')) {
      dinas++;
    } else {
      pribadi++;
    }
  }

  return {
    total: owned.length,
    activeCount,
    doneCount,
    lateCount,
    byCategory: { dinas, pribadi, darurat },
  };
}

/**
 * Menyaring daftar riwayat karyawan berdasarkan kata kunci dan filter status.
 */
export function filterEmployeeHistoryTickets(
  tickets: EmployeeTicket[],
  nip: string,
  options: { search?: string; statusFilter?: string } = {}
): EmployeeTicket[] {
  const search = String(options.search || '').trim().toLowerCase();
  const statusFilter = String(options.statusFilter || 'all').trim();

  return getEmployeeTickets(tickets, nip).filter((t) => {
    if (statusFilter !== 'all') {
      if (statusFilter === 'active') {
        if (isFinalStatus(t.status)) return false;
      } else if (statusFilter === 'selesai') {
        if (!String(t.status || '').startsWith('Selesai')) return false;
      } else if (statusFilter === 'darurat') {
        if (!t.isEmergency) return false;
      } else if (t.status !== statusFilter) {
        return false;
      }
    }

    if (search) {
      const hay = [
        t.id,
        t.destination,
        t.reason,
        t.category,
        t.approverName,
        t.status,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(search)) return false;
    }

    return true;
  });
}

export function buildDigitalPassQrPayload(ticket: Pick<EmployeeTicket, 'id' | 'applicantNip' | 'category' | 'plannedExit'>): string {
  return `KUJANG-PASS|${ticket.id}|${ticket.applicantNip || 'PK-2024-8841'}|${ticket.category}|${ticket.plannedExit}`;
}

export function buildEmergencyRequestQrPayload(ticket: Pick<EmployeeTicket, 'id' | 'applicantNip' | 'approverNip'>): string {
  return `KUJANG-EMG-REQ|${ticket.id}|${ticket.applicantNip || ''}|${ticket.approverNip || ''}`;
}
