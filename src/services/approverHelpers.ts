// [PANDUAN:TAHAP4-ATASAN-HELPER] Helper murni penentuan antrean persetujuan, pengalihan atasan/Plt, dan statistik tim.
import { isFinalStatus, isOutsideAreaStatus } from '@/services/ticketRules';
import type { EmployeeTicket } from '@/services/karyawanHelpers';

export interface ApproverTicket extends EmployeeTicket {
  reassignedTo?: string | null;
  reassignedToNip?: string | null;
  reassignedFrom?: string | null;
  reassignedFromNip?: string | null;
  directSupervisor?: string | null;
  directSupervisorNip?: string | null;
  deletedByApprover1?: boolean;
  deletedByApprover2?: boolean;
  deletedByApproverNips?: string[];
}

export interface ApproverIdentity {
  nip: string;
  name: string;
  roleKey: string;
  department?: string;
}

export function cleanPersonName(name: string | null | undefined): string {
  return String(name || '')
    .toLowerCase()
    .replace(/\b(ir|dr|drs|h|hj|s\.?t|s\.?tr\.?t|m\.?t|m\.?m|s\.?tr)\b\.?/gi, '')
    .replace(/[.,]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isTicketAssignedToApprover(
  ticket: ApproverTicket,
  approver: Pick<ApproverIdentity, 'nip' | 'name'>
): boolean {
  if (!ticket || !approver) return false;
  const aNip = String(approver.nip || '').trim();
  const cActor = cleanPersonName(approver.name);

  if (ticket.reassignedTo || ticket.reassignedToNip) {
    if (ticket.reassignedToNip && aNip && ticket.reassignedToNip === aNip) return true;
    const cReassigned = cleanPersonName(ticket.reassignedTo);
    if (cReassigned && cActor && (cReassigned === cActor || cReassigned.includes(cActor) || cActor.includes(cReassigned))) {
      return true;
    }
    return false;
  }

  if (ticket.approverNip && aNip) {
    return ticket.approverNip === aNip;
  }

  const cTarget = cleanPersonName(ticket.approverName);
  if (cTarget && cActor) {
    return cTarget === cActor || cTarget.includes(cActor) || cActor.includes(cTarget);
  }
  return false;
}

export function isTicketReassignedFromApprover(
  ticket: ApproverTicket,
  approver: Pick<ApproverIdentity, 'nip' | 'name'>,
  subordinateNips: Set<string> = new Set()
): boolean {
  if (!ticket || isTicketAssignedToApprover(ticket, approver)) return false;
  const aNip = String(approver.nip || '').trim();
  const cActor = cleanPersonName(approver.name);

  if (ticket.reassignedFromNip && aNip && ticket.reassignedFromNip === aNip) return true;
  const cFrom = cleanPersonName(ticket.reassignedFrom);
  if (cFrom && cActor && (cFrom === cActor || cFrom.includes(cActor) || cActor.includes(cFrom))) {
    return true;
  }
  if (ticket.directSupervisorNip && aNip && ticket.directSupervisorNip === aNip) return true;
  const cSup = cleanPersonName(ticket.directSupervisor);
  if (cSup && cActor && (cSup === cActor || cSup.includes(cActor) || cActor.includes(cSup))) {
    return true;
  }
  return Boolean(ticket.applicantNip && subordinateNips.has(ticket.applicantNip));
}

export function isTicketSoftDeletedForApprover(
  ticket: ApproverTicket,
  approver: Pick<ApproverIdentity, 'nip' | 'roleKey'>
): boolean {
  if (Array.isArray(ticket.deletedByApproverNips) && ticket.deletedByApproverNips.includes(approver.nip)) {
    return true;
  }
  if (approver.roleKey === 'approver2' && ticket.deletedByApprover2) return true;
  if (approver.roleKey === 'approver' && ticket.deletedByApprover1) return true;
  return false;
}

export interface ApproverQueueSummary {
  pendingPermits: ApproverTicket[];
  pendingExtensions: ApproverTicket[];
  pendingArrivals: ApproverTicket[];
  reassignedWatch: ApproverTicket[];
  outsideSubordinates: ApproverTicket[];
  historyTickets: ApproverTicket[];
  urgentCount: number;
}

/**
 * Mengelompokkan antrean persetujuan, pengalihan, pemantauan tim, dan arsip untuk Atasan aktif.
 */
export function buildApproverQueues(
  tickets: ApproverTicket[],
  approver: ApproverIdentity,
  subordinateNips: Set<string> = new Set()
): ApproverQueueSummary {
  const pendingPermits: ApproverTicket[] = [];
  const pendingExtensions: ApproverTicket[] = [];
  const pendingArrivals: ApproverTicket[] = [];
  const reassignedWatch: ApproverTicket[] = [];
  const outsideSubordinates: ApproverTicket[] = [];
  const historyTickets: ApproverTicket[] = [];

  for (const t of tickets || []) {
    const mine = isTicketAssignedToApprover(t, approver);
    const reassigned = !mine && isTicketReassignedFromApprover(t, approver, subordinateNips);

    if (mine) {
      if (t.status === 'Menunggu Persetujuan' || t.status === 'Menunggu Otorisasi Darurat') {
        pendingPermits.push(t);
      }
      if (isOutsideAreaStatus(t.status)) {
        outsideSubordinates.push(t);
        if (t.hasExtensionPending || t.pendingExtension?.status === 'Menunggu Persetujuan') {
          pendingExtensions.push(t);
        }
      }
      if (t.status === 'Menunggu Verifikasi Atasan') {
        pendingArrivals.push(t);
      }
      if (isFinalStatus(t.status) && !isTicketSoftDeletedForApprover(t, approver)) {
        historyTickets.push(t);
      }
    } else if (reassigned) {
      if (!isFinalStatus(t.status)) {
        reassignedWatch.push(t);
      } else if (!isTicketSoftDeletedForApprover(t, approver)) {
        historyTickets.push(t);
      }
    }
  }

  const urgentCount =
    pendingPermits.filter((t) => t.isEmergency).length +
    outsideSubordinates.filter((t) => t.status === 'Terlambat').length +
    pendingArrivals.length;

  return {
    pendingPermits,
    pendingExtensions,
    pendingArrivals,
    reassignedWatch,
    outsideSubordinates,
    historyTickets,
    urgentCount,
  };
}

/**
 * Mengekstrak ID tiket dan NIP pemohon dari teks QR permintaan darurat (`KUJANG-EMG-REQ|id|nip|approverNip`).
 */
export function parseEmergencyRequestQrText(rawText: string): { ticketId: string; isEmergencyReq: boolean } {
  const clean = String(rawText || '').trim();
  if (!clean) return { ticketId: '', isEmergencyReq: false };
  if (clean.includes('|')) {
    const parts = clean.split('|').map((p) => p.trim());
    return {
      ticketId: parts[1] || '',
      isEmergencyReq: parts[0].toUpperCase().includes('EMG'),
    };
  }
  return { ticketId: clean, isEmergencyReq: false };
}
