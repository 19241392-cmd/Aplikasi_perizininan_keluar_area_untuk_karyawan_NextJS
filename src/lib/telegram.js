/**
 * SISTEM PERIZINAN KELUAR AREA - PT PUPUK KUJANG CIKAMPEK
 * Telegram Bot Notification Helper (server-side only, fail-safe).
 * Mendukung routing per-user via users.telegram_chat_id dengan fallback .env TELEGRAM_CHAT_ID.
 */

import dns from 'node:dns';
import { query } from '@/lib/db';

try {
  dns.setDefaultResultOrder('ipv4first');
} catch {
  // Ignore on runtimes that do not support setDefaultResultOrder
}

const globalForTelegram = globalThis;
const recentDedupeMap = globalForTelegram.__kujangTelegramDedupe || new Map();
globalForTelegram.__kujangTelegramDedupe = recentDedupeMap;

const DEDUPE_TTL_MS = 20_000;

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getRoleLabel(role) {
  const normalized = String(role || '').trim().toLowerCase();
  switch (normalized) {
    case 'approver':
    case 'approver2':
      return 'Atasan';
    case 'karyawan':
      return 'Karyawan';
    case 'security':
      return 'Pos Jaga';
    case 'admin':
      return 'Admin K3';
    case 'all':
      return 'Semua Aktor';
    default:
      return role ? String(role) : 'Pengguna';
  }
}

function getStatusIcon(type, priority, title = '') {
  const lowerTitle = String(title || '').toLowerCase();
  if (lowerTitle.includes('otp') || lowerTitle.includes('pin')) return '🔐';
  if (lowerTitle.includes('darurat') || (priority === 'high' && type === 'warning')) return '🚨';
  if (lowerTitle.includes('terlambat')) return '⚠️';
  if (lowerTitle.includes('kedaluwarsa') || lowerTitle.includes('expired')) return '⏰';
  if (lowerTitle.includes('disetujui') || lowerTitle.includes('selesai')) return '✅';
  if (lowerTitle.includes('ditolak') || lowerTitle.includes('dibatalkan')) return '❌';

  switch (type) {
    case 'success':
      return '✅';
    case 'error':
      return '❌';
    case 'warning':
      return '⚠️';
    default:
      return '📩';
  }
}

function normalizeEventGroup(title = '', type = 'info') {
  const lower = String(title || '').toLowerCase();
  if (lower.includes('otp') || lower.includes('pin')) return 'otp_pin';
  if (lower.includes('izin baru') || lower.includes('izin darurat')) return 'new_ticket';
  if (lower.includes('perpanjangan') && lower.includes('disetujui')) return 'ext_approved';
  if (lower.includes('perpanjangan') && lower.includes('ditolak')) return 'ext_rejected';
  if (lower.includes('perpanjangan')) return 'extension';
  if (lower.includes('disetujui')) return 'approved';
  if (lower.includes('ditolak')) return 'rejected';
  if (lower.includes('terlambat')) return 'late_return';
  if (lower.includes('scan out')) return 'scan_out';
  if (lower.includes('tap in') || lower.includes('selesai')) return 'tap_in';
  if (lower.includes('kedaluwarsa')) return 'expired';
  return type || 'info';
}

function shouldSkipDuplicate(dedupeKey) {
  if (!dedupeKey) return false;
  const now = Date.now();
  for (const [key, expiresAt] of recentDedupeMap.entries()) {
    if (expiresAt <= now) recentDedupeMap.delete(key);
  }
  const existingExpiry = recentDedupeMap.get(dedupeKey);
  if (existingExpiry && existingExpiry > now) {
    return true;
  }
  recentDedupeMap.set(dedupeKey, now + DEDUPE_TTL_MS);
  return false;
}

function isValidChatId(val) {
  const s = String(val || '').trim();
  return Boolean(s && s !== '...' && !s.startsWith('isi_'));
}

// [PANDUAN:TAUTAN-TELEGRAM] Mencari chat_id Telegram penerima pada tabel users berdasarkan NIP atau nama.
async function resolveRecipientChatId({ recipientNip, recipientName }) {
  try {
    if (recipientNip) {
      const rows = await query(
        'SELECT telegram_chat_id FROM users WHERE nip = $1 LIMIT 1',
        [String(recipientNip).trim()]
      );
      if (isValidChatId(rows[0]?.telegram_chat_id)) {
        return String(rows[0].telegram_chat_id).trim();
      }
    }
    if (recipientName) {
      const rows = await query(
        'SELECT telegram_chat_id FROM users WHERE name ILIKE $1 LIMIT 1',
        [String(recipientName).trim()]
      );
      if (isValidChatId(rows[0]?.telegram_chat_id)) {
        return String(rows[0].telegram_chat_id).trim();
      }
    }
  } catch {
    // Abaikan jika kolom belum tersedia atau DB sedang sibuk; lanjut ke fallback .env
  }
  const fallback = process.env.TELEGRAM_CHAT_ID?.trim();
  return isValidChatId(fallback) ? fallback : null;
}

/**
 * Mengirim notifikasi ke Telegram secara fail-safe (tidak melempar error ke caller).
 */
// [PANDUAN:NOTIFIKASI-TELEGRAM] Mengirim pesan notifikasi HTML beserta tombol deep-link via Telegram Bot API.
// [PANDUAN:ALUR-DARI] Dipanggil dari: src/app/api/tickets/route.js, src/app/api/tickets/update/route.js, src/app/api/notifications/route.js
export async function sendTelegramNotification({
  title,
  message,
  recipientRole,
  recipientNip,
  recipientName,
  ticketId,
  type = 'info',
  priority = 'normal',
  dedupeKey = null,
}) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const rawAppUrl = (process.env.APP_BASE_URL || 'http://localhost:3000').trim().replace(/\/+$/, '');
  const appUrl = /^https?:\/\//i.test(rawAppUrl) ? rawAppUrl : `https://${rawAppUrl}`;

  if (!token || token === '...' || token.startsWith('@')) {
    return { ok: false, skipped: true, reason: 'Missing or placeholder TELEGRAM_BOT_TOKEN' };
  }

  const chatId = await resolveRecipientChatId({ recipientNip, recipientName });
  if (!chatId) {
    return { ok: false, skipped: true, reason: 'No recipient telegram_chat_id or fallback TELEGRAM_CHAT_ID' };
  }

  const eventGroup = normalizeEventGroup(title, type);
  const semanticKey = ticketId
    ? `${ticketId}|${recipientRole || ''}|${recipientNip || ''}|${eventGroup}`
    : dedupeKey;

  if (shouldSkipDuplicate(semanticKey || dedupeKey)) {
    return { ok: true, skipped: true, reason: 'Duplicate notification suppressed' };
  }

  const icon = getStatusIcon(type, priority, title);
  const roleLabel = getRoleLabel(recipientRole);
  const safeName = recipientName ? escapeHtml(recipientName) : escapeHtml(roleLabel);
  const safeNip = recipientNip ? `<code>${escapeHtml(recipientNip)}</code>` : '-';

  const linkParams = new URLSearchParams();
  const normalizedRole = String(recipientRole || '').trim().toLowerCase();
  if (normalizedRole && normalizedRole !== 'all') {
    linkParams.set('role', normalizedRole);
  }
  if (recipientNip) {
    linkParams.set('nip', String(recipientNip).trim());
  }
  if (normalizedRole === 'approver' || normalizedRole === 'approver2') {
    linkParams.set('nav', 'antrean');
  } else if (normalizedRole === 'karyawan' || normalizedRole === 'karyawan2') {
    linkParams.set('nav', 'pengajuan');
  }
  const deepLinkUrl = linkParams.toString() ? `${appUrl}/?${linkParams.toString()}` : appUrl;

  const lines = [
    `${icon} <b>${escapeHtml(title || 'Notifikasi Perizinan')}</b>`,
    `━━━━━━━━━━━━━━━━━━`,
    `👤 <b>Kepada :</b> ${safeName}`,
    `🪪 <b>NIP / Role :</b> ${safeNip} (${escapeHtml(roleLabel)})`,
  ];

  if (ticketId) {
    lines.push(`🎫 <b>No. Tiket :</b> <code>${escapeHtml(ticketId)}</code>`);
  }

  lines.push(
    '',
    `📝 <b>Keterangan :</b>`,
    escapeHtml(message || '-'),
    '',
    `🔗 <b>Buka (${escapeHtml(roleLabel)}) :</b> <a href="${escapeHtml(deepLinkUrl)}">${escapeHtml(deepLinkUrl)}</a>`
  );

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: lines.join('\n'),
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      console.warn('[Telegram] Gagal mengirim pesan:', response.status, errText);
      return { ok: false, status: response.status };
    }

    return { ok: true };
  } catch (error) {
    console.warn('[Telegram] Error mengirim notifikasi:', error?.message || error);
    return { ok: false, error: error?.message || 'Unknown error' };
  }
}
