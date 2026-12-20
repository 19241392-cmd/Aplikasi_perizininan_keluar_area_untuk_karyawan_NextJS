// [PANDUAN:TAHAP1-OTORISASI] Helper RBAC dan pemeriksaan kepemilikan tiket (kompatibel dengan Role Switcher demo Pilihan A).
import type { SessionPayload, TicketUpdateAction, ValidationResult } from '@/types/domain';

const APPROVER_UPDATE_ACTIONS: readonly TicketUpdateAction[] = [
  'approve',
  'reject',
  'approve_extension',
  'reject_extension',
];

const SECURITY_UPDATE_ACTIONS: readonly TicketUpdateAction[] = ['scan_out'];

const EMPLOYEE_OWNED_ACTIONS: readonly TicketUpdateAction[] = [
  'cancel',
  'request_extension',
  'cancel_extension',
  'tap_in',
];

export function isEmployeeRole(role: string): boolean {
  return role === 'karyawan' || role === 'karyawan2';
}

export function isApproverRole(role: string): boolean {
  return role === 'approver' || role === 'approver2';
}

/**
 * Memeriksa hak mutasi tiket pada POST /api/tickets untuk sesi karyawan vs atasan/pos jaga/admin.
 */
export function authorizeTicketSyncMutation(
  session: Pick<SessionPayload, 'nip' | 'role'>,
  params: {
    ticketAlreadyExists: boolean;
    existingApplicantNip?: string | null;
    existingStatus?: string | null;
    existingIsEmergency?: boolean | number | null;
    isMemberOfTicket?: boolean;
    requestedStatus: string;
    isEmergency: number;
  }
): ValidationResult<{ effectiveStatus: string }> {
  const {
    ticketAlreadyExists,
    existingApplicantNip,
    existingStatus,
    existingIsEmergency,
    isMemberOfTicket = false,
    requestedStatus,
    isEmergency,
  } = params;

  if (!isEmployeeRole(session.role)) {
    return { ok: true, data: { effectiveStatus: requestedStatus } };
  }

  if (!ticketAlreadyExists) {
    const initialStatus = isEmergency ? 'Menunggu Otorisasi Darurat' : 'Menunggu Persetujuan';
    return { ok: true, data: { effectiveStatus: initialStatus } };
  }

  const isOwnerOrMember = existingApplicantNip === session.nip || isMemberOfTicket;
  if (!isOwnerOrMember) {
    return {
      ok: false,
      error: 'Akses ditolak: Anda tidak memiliki hak mengubah tiket ini.',
      status: 403,
    };
  }

  if (requestedStatus !== existingStatus) {
    const blockedApprove = requestedStatus === 'Disetujui' && !existingIsEmergency && !isEmergency;
    const blockedGateStatus = requestedStatus === 'Sedang di Luar';
    if (blockedApprove || blockedGateStatus) {
      return {
        ok: false,
        error: 'Akses ditolak: transisi status ini memerlukan otorisasi Atasan atau Pos Jaga.',
        status: 403,
      };
    }
  }

  return { ok: true, data: { effectiveStatus: requestedStatus } };
}

/**
 * Memeriksa hak eksekusi aksi pada POST /api/tickets/update.
 */
export function authorizeTicketUpdateAction(
  session: Pick<SessionPayload, 'nip' | 'role'>,
  action: TicketUpdateAction,
  ticketApplicantNip?: string | null,
  isMemberOfTicket = false
): ValidationResult<true> {
  if (APPROVER_UPDATE_ACTIONS.includes(action) && !['approver', 'approver2', 'admin'].includes(session.role)) {
    return {
      ok: false,
      error: 'Akses ditolak: hanya Atasan atau Admin yang dapat memproses persetujuan.',
      status: 403,
    };
  }

  if (SECURITY_UPDATE_ACTIONS.includes(action) && !['security', 'admin'].includes(session.role)) {
    return {
      ok: false,
      error: 'Akses ditolak: hanya Pos Jaga atau Admin yang dapat memproses scan keluar.',
      status: 403,
    };
  }

  if (isEmployeeRole(session.role) && EMPLOYEE_OWNED_ACTIONS.includes(action)) {
    const isOwnerOrMember = ticketApplicantNip === session.nip || isMemberOfTicket;
    if (!isOwnerOrMember) {
      return {
        ok: false,
        error: 'Akses ditolak: Anda hanya dapat memperbarui tiket milik Anda sendiri.',
        status: 403,
      };
    }
  }

  return { ok: true, data: true };
}

/**
 * Menentukan peran dan NIP efektif untuk operasi soft_delete riwayat tiket.
 */
export function resolveSoftDeleteActor(
  session: Pick<SessionPayload, 'nip' | 'role'>,
  requestedRole: unknown,
  requestedNip: unknown
): { role: string; nip: string } {
  if (session.role === 'admin') {
    return {
      role: String(requestedRole || 'karyawan').trim(),
      nip: String(requestedNip || '').trim(),
    };
  }

  if (isEmployeeRole(session.role)) {
    return { role: 'karyawan', nip: session.nip };
  }

  if (isApproverRole(session.role)) {
    const reqRole = String(requestedRole || '').trim();
    const safeRole = ['approver1', 'approver2', 'approver'].includes(reqRole) ? reqRole : session.role;
    return { role: safeRole, nip: session.nip };
  }

  return { role: session.role, nip: session.nip };
}
