// [PANDUAN:TAHAP1-VALIDASI] Skema validasi input terpusat untuk seluruh payload API tiket, notifikasi, dan pengguna.
import type {
  TicketUpdateAction,
  ValidationResult,
} from '@/types/domain';
import {
  ALLOWED_TICKET_STATUSES,
  isPulangMendahuluiType,
} from '@/services/ticketRules';

const MAX_DATA_URL_LENGTH = 8 * 1024 * 1024; // ~8 MB base64 cap agar payload DB tetap terkendali

/**
 * Memastikan lampiran/foto hanya memakai path relatif aman, HTTPS, atau Data URL gambar/PDF non-SVG.
 */
export function isSafeAttachmentValue(value: string): boolean {
  const s = value.trim();
  if (!s) return true;
  if (s.startsWith('/') && !s.startsWith('//')) return true;
  if (/^https:\/\//i.test(s)) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=]+$/i.test(s)) return true;
  if (/^data:application\/pdf;base64,[a-z0-9+/=]+$/i.test(s)) return true;
  return false;
}

function asTrimmedString(value: unknown, maxLen = 500): string {
  return String(value ?? '').trim().slice(0, maxLen);
}

function asNullableString(value: unknown, maxLen = 500): string | null {
  if (value === undefined || value === null) return null;
  const s = String(value).trim();
  return s ? s.slice(0, maxLen) : null;
}

export interface ValidatedTicketCreateInput {
  id: string;
  updateOnly: boolean;
  applicantNip: string;
  applicantName: string;
  applicantPhone: string | null;
  department: string;
  category: string;
  type: string;
  destination: string;
  reason: string;
  transportMode: string;
  vehiclePlate: string | null;
  plannedExit: string;
  estimatedReturn: string;
  isEmergency: number;
  isGroupDinas: number;
  requestedStatus: string;
  documentUrl: string | null;
  arrivalProofPhoto: string | null;
}

/**
 * Memvalidasi payload pembuatan atau sinkronisasi tiket pada POST /api/tickets.
 */
export function validateTicketPayload(rawInput: unknown): ValidationResult<ValidatedTicketCreateInput> {
  if (!rawInput || typeof rawInput !== 'object' || Array.isArray(rawInput)) {
    return { ok: false, error: 'Data input JSON tidak boleh kosong', status: 400 };
  }
  const input = rawInput as Record<string, unknown>;
  if (Object.keys(input).length === 0) {
    return { ok: false, error: 'Data input JSON tidak boleh kosong', status: 400 };
  }

  const applicantNip = asTrimmedString(input.applicantNip, 50);
  const applicantName = asTrimmedString(input.applicantName, 150);
  const department = asTrimmedString(input.department, 150);
  const category = asTrimmedString(input.category || 'Dinas Kantor', 80) || 'Dinas Kantor';
  const type = asTrimmedString(input.type || 'Kembali ke Area', 80) || 'Kembali ke Area';
  const destination = asTrimmedString(input.destination, 300);
  const reason = asTrimmedString(input.reason, 2000);
  const plannedExit = asTrimmedString(input.plannedExit, 80);
  const estimatedReturn = asTrimmedString(input.estimatedReturn, 80);

  const isPulangAwal = isPulangMendahuluiType(type);
  if (!applicantNip || !applicantName || !destination || !reason || !plannedExit || (!isPulangAwal && !estimatedReturn)) {
    return { ok: false, error: 'Harap lengkapi semua data wajib pengajuan izin', status: 400 };
  }

  const docUrl = input.documentUrl ? String(input.documentUrl).trim() : null;
  if (docUrl && docUrl.length > MAX_DATA_URL_LENGTH) {
    return { ok: false, error: 'Ukuran lampiran dokumen melebihi batas maksimum', status: 413 };
  }
  if (docUrl && !isSafeAttachmentValue(docUrl)) {
    return { ok: false, error: 'Format lampiran dokumen tidak diizinkan (gunakan PDF atau gambar PNG/JPG)', status: 400 };
  }
  const proofPhoto = input.arrivalProofPhoto ? String(input.arrivalProofPhoto).trim() : null;
  if (proofPhoto && proofPhoto.length > MAX_DATA_URL_LENGTH) {
    return { ok: false, error: 'Ukuran foto bukti kedatangan melebihi batas maksimum', status: 413 };
  }
  if (proofPhoto && !isSafeAttachmentValue(proofPhoto)) {
    return { ok: false, error: 'Format foto bukti kedatangan tidak diizinkan (gunakan PNG/JPG/WebP)', status: 400 };
  }

  const isEmergency = input.isEmergency ? 1 : 0;
  const isGroupDinas = input.isGroupDinas ? 1 : 0;
  const rawStatus = asTrimmedString(input.status, 60);
  const defaultStatus = isEmergency ? 'Sedang di Luar' : 'Menunggu Persetujuan';
  const requestedStatus = rawStatus || defaultStatus;

  if (!(ALLOWED_TICKET_STATUSES as readonly string[]).includes(requestedStatus)) {
    return { ok: false, error: `Status tiket '${requestedStatus}' tidak valid`, status: 400 };
  }

  let ticketId = asTrimmedString(input.id, 60);
  if (!ticketId) {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const randNum = Math.floor(100 + Math.random() * 900);
    ticketId = `TK-${y}${m}${d}-${randNum}`;
  }

  return {
    ok: true,
    data: {
      id: ticketId,
      updateOnly: Boolean(input.updateOnly),
      applicantNip,
      applicantName,
      applicantPhone: asNullableString(input.applicantPhone, 50),
      department,
      category,
      type,
      destination,
      reason,
      transportMode: asTrimmedString(input.transportMode || 'Kendaraan dinas', 80) || 'Kendaraan dinas',
      vehiclePlate: asNullableString(input.vehiclePlate, 40),
      plannedExit,
      estimatedReturn,
      isEmergency,
      isGroupDinas,
      requestedStatus,
      documentUrl: docUrl,
      arrivalProofPhoto: proofPhoto,
    },
  };
}

export const ALLOWED_UPDATE_ACTIONS: readonly TicketUpdateAction[] = [
  'approve',
  'reject',
  'cancel',
  'scan_out',
  'tap_in',
  'request_extension',
  'approve_extension',
  'reject_extension',
  'cancel_extension',
  'cancel_member',
];

export interface ValidatedTicketUpdateInput {
  ticketId: string;
  action: TicketUpdateAction;
}

/**
 * Memvalidasi parameter wajib dan aksi siklus hidup tiket pada POST /api/tickets/update.
 */
export function validateTicketUpdateInput(rawInput: unknown): ValidationResult<ValidatedTicketUpdateInput> {
  if (!rawInput || typeof rawInput !== 'object' || Array.isArray(rawInput)) {
    return { ok: false, error: 'Data input JSON tidak valid', status: 400 };
  }
  const input = rawInput as Record<string, unknown>;
  const ticketId = asTrimmedString(input.ticketId, 60);
  const action = asTrimmedString(input.action, 40) as TicketUpdateAction;

  if (!ticketId || !action) {
    return { ok: false, error: 'Parameter ticketId dan action wajib disertakan', status: 400 };
  }
  if (!ALLOWED_UPDATE_ACTIONS.includes(action)) {
    return { ok: false, error: `Aksi '${action}' tidak dikenal`, status: 400 };
  }
  if (action === 'request_extension') {
    if (!asTrimmedString(input.newEstimatedReturn, 80) || !asTrimmedString(input.reason, 1000)) {
      return { ok: false, error: 'Waktu kembali baru dan alasan perpanjangan wajib diisi', status: 400 };
    }
  }
  if (action === 'cancel_member' && !asTrimmedString(input.memberNip, 50)) {
    return { ok: false, error: 'NIP anggota wajib disertakan', status: 400 };
  }

  return { ok: true, data: { ticketId, action } };
}

export interface ValidatedTicketDeleteInput {
  ticketIds: string[];
  action: 'soft_delete' | 'purge';
}

/**
 * Memvalidasi daftar ticketId dan jenis aksi hapus pada POST /api/tickets/delete.
 */
export function validateTicketDeleteInput(rawInput: unknown): ValidationResult<ValidatedTicketDeleteInput> {
  if (!rawInput || typeof rawInput !== 'object' || Array.isArray(rawInput)) {
    return { ok: false, error: 'Data input JSON tidak valid', status: 400 };
  }
  const input = rawInput as Record<string, unknown>;
  const singleId = asTrimmedString(input.ticketId, 60);
  const ticketIds = Array.isArray(input.ticketIds)
    ? input.ticketIds.map((x) => asTrimmedString(x, 60)).filter(Boolean)
    : [];
  if (singleId && !ticketIds.includes(singleId)) {
    ticketIds.push(singleId);
  }
  if (ticketIds.length === 0) {
    return { ok: false, error: 'Parameter ticketId atau ticketIds wajib disertakan', status: 400 };
  }
  const rawAction = asTrimmedString(input.action || 'soft_delete', 30);
  const action = rawAction === 'purge' ? 'purge' : 'soft_delete';
  return { ok: true, data: { ticketIds, action } };
}

export function isValidSixDigitPin(pin: unknown): boolean {
  return /^\d{6}$/.test(String(pin ?? '').trim());
}

export interface ValidatedUserUpsertInput {
  originalId: string;
  kujangId: string;
  nip: string;
  name: string;
  email: string;
  department: string;
  roleLabel: string;
  roleKey: string;
  directSupervisor: string | null;
  status: 'Aktif' | 'Nonaktif' | 'Dicabut';
  avatar: string;
  phone: string | null;
  title: string;
  approverLevel: number;
  badgeColor: string;
}

const ALLOWED_USER_ROLE_KEYS = ['karyawan', 'karyawan2', 'approver', 'approver2', 'security', 'admin'];
const ALLOWED_USER_STATUSES = ['Aktif', 'Nonaktif', 'Dicabut'] as const;

/**
 * Memvalidasi input pembuatan atau pembaruan pengguna oleh Admin pada POST /api/users (action: upsert_user).
 */
export function validateUserUpsertInput(rawInput: unknown): ValidationResult<ValidatedUserUpsertInput> {
  if (!rawInput || typeof rawInput !== 'object' || Array.isArray(rawInput)) {
    return { ok: false, error: 'Data input pengguna tidak valid', status: 400 };
  }
  const input = rawInput as Record<string, unknown>;
  const originalId = asTrimmedString(input.originalId, 50);
  const kujangId = asTrimmedString(input.kujangId, 50);
  const nip = asTrimmedString(input.nip, 50);
  const name = asTrimmedString(input.name, 150);
  const email = asTrimmedString(input.email, 150);

  if (!kujangId || !nip || !name || !email) {
    return { ok: false, error: 'kujangId, nip, name, dan email wajib diisi', status: 400 };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Format alamat email tidak valid', status: 400 };
  }

  const avatar = asTrimmedString(input.avatar || '👷‍♂️', 250000) || '👷‍♂️';
  if (avatar.length > 250000) {
    return { ok: false, error: 'Ukuran data avatar melebihi batas maksimum', status: 413 };
  }

  const rawRoleKey = asTrimmedString(input.roleKey || 'karyawan', 50) || 'karyawan';
  const roleKey = ALLOWED_USER_ROLE_KEYS.includes(rawRoleKey) ? rawRoleKey : 'karyawan';
  const roleLabel = asTrimmedString(input.role || 'Karyawan', 80) || 'Karyawan';
  const rawStatus = asTrimmedString(input.status, 20);
  const status = (ALLOWED_USER_STATUSES as readonly string[]).includes(rawStatus)
    ? (rawStatus as 'Aktif' | 'Nonaktif' | 'Dicabut')
    : 'Aktif';
  const approverLevel = roleKey === 'approver2' ? 2 : 1;
  const badgeColor = roleKey.startsWith('approver')
    ? '#0f766e'
    : roleKey === 'security'
      ? '#1e3a8a'
      : roleKey === 'admin'
        ? '#7c3aed'
        : '#059669';

  return {
    ok: true,
    data: {
      originalId,
      kujangId,
      nip,
      name,
      email,
      department: asTrimmedString(input.department || 'Departemen Rekayasa & Pemeliharaan', 150) || 'Departemen Rekayasa & Pemeliharaan',
      roleLabel,
      roleKey,
      directSupervisor: asNullableString(input.directSupervisor, 150),
      status,
      avatar,
      phone: asNullableString(input.phone, 50),
      title: asTrimmedString(input.title || roleLabel, 150) || roleLabel,
      approverLevel,
      badgeColor,
    },
  };
}

export interface ValidatedNotificationCreateInput {
  id: string | null;
  title: string;
  message: string;
  eventId: string | null;
  recipientRole: string;
  recipientNip: string | null;
  recipientName: string | null;
  actorSource: string;
  type: string;
  priority: string;
  ticketId: string | null;
}

/**
 * Memvalidasi payload pembuatan notifikasi pada POST /api/notifications (action: create).
 */
export function validateNotificationCreateInput(rawInput: unknown): ValidationResult<ValidatedNotificationCreateInput> {
  if (!rawInput || typeof rawInput !== 'object' || Array.isArray(rawInput)) {
    return { ok: false, error: 'Data input notifikasi tidak valid', status: 400 };
  }
  const input = rawInput as Record<string, unknown>;
  const title = asTrimmedString(input.title, 200);
  const message = asTrimmedString(input.message, 2000);
  if (!title || !message) {
    return { ok: false, error: 'Title dan message notifikasi wajib diisi', status: 400 };
  }

  return {
    ok: true,
    data: {
      id: asNullableString(input.id, 80),
      title,
      message,
      eventId: asNullableString(input.eventId, 120),
      recipientRole: asTrimmedString(input.recipientRole || 'karyawan', 50) || 'karyawan',
      recipientNip: asNullableString(input.recipientNip, 50),
      recipientName: asNullableString(input.recipientName, 150),
      actorSource: asTrimmedString(input.actorSource || 'system', 50) || 'system',
      type: asTrimmedString(input.type || 'info', 40) || 'info',
      priority: asTrimmedString(input.priority || 'normal', 20) || 'normal',
      ticketId: asNullableString(input.ticketId, 60),
    },
  };
}
