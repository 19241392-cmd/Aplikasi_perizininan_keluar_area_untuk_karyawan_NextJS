// [PANDUAN:TAHAP1-ATURAN] Konstanta status, normalisasi, dan aturan siklus hidup tiket perizinan.

export const FINAL_STATUSES = [
  'Selesai',
  'Selesai (Terlambat)',
  'Ditolak',
  'Dibatalkan',
  'Kedaluwarsa',
  'Kadaluwarsa',
] as const;

export const PRE_GATE_STATUSES = [
  'Menunggu Persetujuan',
  'Disetujui',
  'Menunggu Otorisasi Darurat',
] as const;

export const OUTSIDE_AREA_STATUSES = [
  'Sedang di Luar',
  'Terlambat',
] as const;

export const ALLOWED_TICKET_STATUSES = [
  ...PRE_GATE_STATUSES,
  ...OUTSIDE_AREA_STATUSES,
  'Menunggu Verifikasi Atasan',
  ...FINAL_STATUSES,
] as const;

export function isFinalStatus(status: string): boolean {
  const s = String(status || '').trim();
  return (FINAL_STATUSES as readonly string[]).includes(s) || s.startsWith('Selesai');
}

export function isPreGateStatus(status: string): boolean {
  return (PRE_GATE_STATUSES as readonly string[]).includes(String(status || '').trim());
}

export function isOutsideAreaStatus(status: string): boolean {
  return (OUTSIDE_AREA_STATUSES as readonly string[]).includes(String(status || '').trim());
}

export function isPulangMendahuluiType(type: string): boolean {
  const clean = String(type || '').trim();
  return clean === 'Pulang Mendahului' || clean === 'Tidak Kembali (Pulang)';
}

/**
 * Membersihkan field gerbang keluar/masuk ketika status tiket masih berada sebelum atau di luar gerbang.
 */
export function sanitizeGateFieldsForStatus(
  status: string,
  fields: {
    scanOutGate?: string | null;
    securityOfficerOut?: string | null;
    scanOutTime?: string | null;
    scanInGate?: string | null;
    securityOfficerIn?: string | null;
    scanInTime?: string | null;
    tapInTime?: string | null;
  }
) {
  let {
    scanOutGate = null,
    securityOfficerOut = null,
    scanOutTime = null,
    scanInGate = null,
    securityOfficerIn = null,
    scanInTime = null,
    tapInTime = null,
  } = fields;

  if (isPreGateStatus(status)) {
    scanOutGate = null;
    securityOfficerOut = null;
    scanOutTime = null;
    scanInGate = null;
    securityOfficerIn = null;
    scanInTime = null;
    tapInTime = null;
  } else if (isOutsideAreaStatus(status)) {
    scanInGate = null;
    securityOfficerIn = null;
    scanInTime = null;
    tapInTime = null;
  }

  return {
    scanOutGate,
    securityOfficerOut,
    scanOutTime,
    scanInGate,
    securityOfficerIn,
    scanInTime,
    tapInTime,
  };
}
