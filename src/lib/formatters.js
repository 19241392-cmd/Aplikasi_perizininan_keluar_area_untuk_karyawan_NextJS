import { NextResponse } from 'next/server';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Standard JSON response matching legacy PHP sendResponse()
 */
export function sendResponse(success, data = null, message = '', status = 200, extraHeaders = {}) {
  return NextResponse.json(
    { success, data, message },
    {
      status,
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
        Pragma: 'no-cache',
        'X-Server-Time': String(Date.now()),
        ...extraHeaders,
      },
    }
  );
}

/**
 * Parse Date atau string tanggal WIB (tanpa offset zona waktu diasumsikan +07:00)
 */
export function parseWibDate(input = new Date()) {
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
 * Convert Date or date-string to WIB (UTC+7) Date parts
 */
export function getWibParts(input = new Date()) {
  const date = parseWibDate(input);
  if (Number.isNaN(date.getTime())) {
    return getWibParts(new Date());
  }
  const wibMs = date.getTime() + 7 * 60 * 60 * 1000;
  const wib = new Date(wibMs);
  const pad = (n) => String(n).padStart(2, '0');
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
 * Format display timestamp matching PHP date('d M Y, H.i \W\I\B')
 */
export function formatWibDisplay(input = new Date()) {
  const p = getWibParts(input);
  return `${p.day} ${MONTHS_SHORT[p.monthIdx]} ${p.year}, ${p.hours}.${p.minutes} WIB`;
}

/**
 * Format MySQL DATETIME string 'YYYY-MM-DD HH:mm:ss' in WIB
 */
export function toMysqlDatetime(input) {
  if (!input) return null;
  const d = parseWibDate(input);
  if (Number.isNaN(d.getTime())) return null;
  const p = getWibParts(d);
  return `${p.year}-${p.month}-${p.day} ${p.hours}:${p.minutes}:${p.seconds}`;
}

export function generateNotifId() {
  const rand = Math.floor(100 + Math.random() * 900);
  return `NOTIF-${Date.now()}-${rand}`;
}
