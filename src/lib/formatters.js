import { NextResponse } from 'next/server';
import {
  parseWibDate,
  getWibParts,
  formatWibDisplay,
  toMysqlDatetime,
} from '@/services/wibTime';

export { parseWibDate, getWibParts, formatWibDisplay, toMysqlDatetime };

/**
 * Standard JSON response matching legacy PHP sendResponse()
 */
// [PANDUAN:API-RESPONSE] Helper standar respons JSON NextResponse untuk seluruh route API.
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

export function generateNotifId() {
  const rand = Math.floor(100 + Math.random() * 900);
  return `NOTIF-${Date.now()}-${rand}`;
}
