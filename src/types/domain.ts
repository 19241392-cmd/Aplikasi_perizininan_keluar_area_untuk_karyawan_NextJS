// [PANDUAN:TAHAP1-TIPE] Definisi tipe data domain utama untuk pengguna, tiket, notifikasi, dan respons API.

export type UserRoleKey =
  | 'karyawan'
  | 'karyawan2'
  | 'approver'
  | 'approver2'
  | 'security'
  | 'admin';

export type UserStatus = 'Aktif' | 'Nonaktif' | 'Dicabut';

export type TicketStatus =
  | 'Menunggu Persetujuan'
  | 'Menunggu Otorisasi Darurat'
  | 'Disetujui'
  | 'Sedang di Luar'
  | 'Terlambat'
  | 'Menunggu Verifikasi Atasan'
  | 'Selesai'
  | 'Selesai (Terlambat)'
  | 'Ditolak'
  | 'Dibatalkan'
  | 'Kedaluwarsa'
  | 'Kadaluwarsa';

export type TicketUpdateAction =
  | 'approve'
  | 'reject'
  | 'cancel'
  | 'scan_out'
  | 'tap_in'
  | 'request_extension'
  | 'approve_extension'
  | 'reject_extension'
  | 'cancel_extension'
  | 'cancel_member';

export interface SessionPayload {
  nip: string;
  role: UserRoleKey | string;
  nama: string;
  iat: number;
  exp: number;
}

export interface TicketMemberInput {
  nip: string;
  name: string;
  department?: string | null;
  role?: string;
  status?: string;
}

export interface TicketTimelineInput {
  event?: string;
  title?: string;
  time?: string;
  by?: string;
  actor?: string;
  desc?: string;
  description?: string;
  gate?: string | null;
}

export interface TicketExtensionInput {
  id?: number;
  newEstimatedReturn?: string;
  reason?: string;
  status?: string;
  requestedAt?: string | null;
  approverNote?: string | null;
  decidedAt?: string | null;
}

export interface TicketSyncInput {
  id: string;
  updateOnly?: number | boolean;
  applicantNip: string;
  applicantName: string;
  applicantPhone?: string | null;
  department: string;
  category: string;
  type: string;
  destination: string;
  reason: string;
  transportMode: string;
  vehiclePlate?: string | null;
  plannedExit: string;
  estimatedReturn?: string | null;
  status: string;
  isLate: number;
  lateMinutes: number;
  tapInTime?: string | null;
  tapInMember?: string | null;
  tapInNip?: string | null;
  arrivalReportedTime?: string | null;
  arrivalReportedAt?: string | null;
  timeFrozen: number;
  isEmergency: number;
  isGroupDinas: number;
  members: TicketMemberInput[];
  approverNip?: string | null;
  approverName?: string | null;
  approverTitle?: string | null;
  approverNote?: string | null;
  rejectionReason?: string | null;
  cancellationReason?: string | null;
  emergencyAuthorizerNip?: string | null;
  emergencyAuthorizerName?: string | null;
  emergencyAuthorizerPhone?: string | null;
  emergencyAuthorizationNote?: string | null;
  hasExtensionPending: number;
  pendingExtension?: TicketExtensionInput | null;
  extensionResolvedStatus?: string | null;
  scanOutGate?: string | null;
  securityOfficerOut?: string | null;
  scanOutTime?: string | null;
  scanInGate?: string | null;
  securityOfficerIn?: string | null;
  scanInTime?: string | null;
  timeline: TicketTimelineInput[];
  documentName?: string | null;
  documentUrl?: string | null;
  arrivalProofPhoto?: string | null;
  arrivalProofAt?: string | null;
  arrivalProofBy?: string | null;
  arrivalProofNote?: string | null;
  deletedByKaryawan: number;
  deletedByKaryawanNips: string[];
  deletedByApprover1: number;
  deletedByApprover2: number;
  deletedByApproverNips: string[];
  deletedBySecurity: number;
  deletedFromAudit: number;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data: T | null;
  message: string;
}

export interface ValidationSuccess<T> {
  ok: true;
  data: T;
}

export interface ValidationFailure {
  ok: false;
  error: string;
  status: number;
}

export type ValidationResult<T> = ValidationSuccess<T> | ValidationFailure;
