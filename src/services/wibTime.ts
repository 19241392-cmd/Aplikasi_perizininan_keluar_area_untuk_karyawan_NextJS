// [PANDUAN:TAHAP1-WAKTU] Layanan tunggal pengelolaan zona waktu WIB (UTC+7), kalkulasi keterlambatan, dan batas kedaluwarsa tiket.

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

export interface WibDateParts {
  year: number;
  monthIdx: number;
  month: string;
  day: string;
  dayNum: number;
  hours: string;
  minutes: string;
  seconds: string;
}

/**
 * Mem-parsing Date atau string tanggal menjadi objek Date dengan asumsi WIB (+07:00) bila tanpa offset.
 */
export function parseWibDate(input: Date | string = new Date()): Date {
  if (input instanceof Date) return input;
  const s = String(input ?? '').trim();
  const naiveMatch = s.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::(\d{2}))?$/);
  if (naiveMatch) {
    const sec = naiveMatch[3] || '00';
    return new Date(`${naiveMatch[1]}T${naiveMatch[2]}:${sec}+07:00`);
  }
  return new Date(s);
}

/**
 * Mengambil komponen tanggal/jam dalam zona waktu WIB (UTC+7).
 */
export function getWibParts(input: Date | string = new Date()): WibDateParts {
  const date = parseWibDate(input);
  if (Number.isNaN(date.getTime())) {
    return getWibParts(new Date());
  }
  const wib = new Date(date.getTime() + WIB_OFFSET_MS);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return {
    year: wib.getUTCFullYear(),
    monthIdx: wib.getUTCMonth(),
    month: pad(wib.getUTCMonth() + 1),
    day: pad(wib.getUTCDate()),
    dayNum: wib.getUTCDate(),
    hours: pad(wib.getUTCHours()),
    minutes: pad(wib.getUTCMinutes()),
    seconds: pad(wib.getUTCSeconds()),
  };
}

/**
 * Memformat tanggal ke tampilan standar WIB: 'DD MMM YYYY, HH.mm WIB'.
 */
export function formatWibDisplay(input: Date | string = new Date()): string {
  const p = getWibParts(input);
  return `${p.day} ${MONTHS_SHORT[p.monthIdx]} ${p.year}, ${p.hours}.${p.minutes} WIB`;
}

/**
 * Mengonversi tanggal ke string DATETIME SQL zona WIB: 'YYYY-MM-DD HH:mm:ss'.
 */
export function toMysqlDatetime(input: Date | string | null | undefined): string | null {
  if (!input) return null;
  const d = parseWibDate(input);
  if (Number.isNaN(d.getTime())) return null;
  const p = getWibParts(d);
  return `${p.year}-${p.month}-${p.day} ${p.hours}:${p.minutes}:${p.seconds}`;
}

/**
 * Menghitung selisih menit keterlambatan antara waktu kembali aktual dan estimasi kembali.
 */
export function computeLateMinutes(
  estimatedReturn: Date | string | null | undefined,
  referenceNow: Date | string = new Date()
): number {
  if (!estimatedReturn) return 0;
  const est = parseWibDate(estimatedReturn);
  const now = parseWibDate(referenceNow);
  if (Number.isNaN(est.getTime()) || Number.isNaN(now.getTime())) return 0;
  const diffMs = now.getTime() - est.getTime();
  return diffMs > 0 ? Math.floor(diffMs / 60000) : 0;
}

/**
 * Memeriksa apakah tiket belum keluar gerbang telah melewati batas waktu plannedExit server.
 */
export function isPlannedExitExpired(
  plannedExit: Date | string | null | undefined,
  referenceNow: Date | string = new Date(),
  graceMs = 5000
): boolean {
  if (!plannedExit) return false;
  const planned = parseWibDate(plannedExit);
  const now = parseWibDate(referenceNow);
  if (Number.isNaN(planned.getTime()) || Number.isNaN(now.getTime())) return false;
  return now.getTime() > planned.getTime() - graceMs;
}
