/**
 * SISTEM PERIZINAN KELUAR AREA - PT PUPUK KUJANG CIKAMPEK
 * Telegram Bot Notification Helper (server-side only, fail-safe).
 */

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
  if (lowerTitle.includes('darurat') || (priority === 'high' && type === 'warning')) return '🚨';
  if (lowerTitle.includes('kedaluwarsa') || lowerTitle.includes('expired')) return '⏰';
  if (lowerTitle.includes('disetujui')) return '✅';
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
  if (lower.includes('izin baru') || lower.includes('izin darurat')) return 'new_ticket';
  if (lower.includes('disetujui')) return 'approved';
  if (lower.includes('ditolak')) return 'rejected';
  if (lower.includes('kedaluwarsa')) return 'expired';
  if (lower.includes('perpanjangan')) return 'extension';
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

/**
 * Mengirim notifikasi ke Telegram secara fail-safe (tidak melempar error ke caller).
 */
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
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  const appUrl = (process.env.APP_BASE_URL || 'http://localhost:3000').trim().replace(/\/+$/, '');

  if (!token || !chatId) {
    return { ok: false, skipped: true, reason: 'Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID' };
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
    `🔗 <b>Buka (${escapeHtml(roleLabel)}) :</b> ${escapeHtml(deepLinkUrl)}`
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
