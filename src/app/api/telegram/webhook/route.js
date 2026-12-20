import crypto from 'node:crypto';
import dns from 'node:dns';
import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

try {
  dns.setDefaultResultOrder('ipv4first');
} catch {
  // Ignore
}

export const dynamic = 'force-dynamic';

async function replyTelegram(token, chatId, text) {
  if (!token || !chatId) return;
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
      }),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    // Abaikan kegagalan reply agar webhook tetap mengembalikan 200 OK ke Telegram
  }
}

// [PANDUAN:WEBHOOK-TELEGRAM] Memvalidasi header X-Telegram-Bot-Api-Secret-Token dan menyaring HTML sebelum membalas pesan Telegram.
function escapeTelegramHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function isValidWebhookSecret(request) {
  const expected = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (!expected) {
    return process.env.NODE_ENV !== 'production';
  }
  const provided = request.headers.get('x-telegram-bot-api-secret-token')?.trim() || '';
  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(provided, 'utf8');
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

// [PANDUAN:WEBHOOK-TELEGRAM] Endpoint POST webhook Telegram untuk menautkan akun via perintah /start dan NIP/username.
export async function POST(request) {
  if (!isValidWebhookSecret(request)) {
    return NextResponse.json({ ok: false, message: 'Forbidden' }, { status: 403 });
  }
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  let update = {};
  try {
    update = await request.json();
  } catch {
    return NextResponse.json({ ok: true });
  }

  const msg = update?.message;
  const chatId = msg?.chat?.id ? String(msg.chat.id) : null;
  const text = String(msg?.text || '').trim();

  if (!chatId || !text) {
    return NextResponse.json({ ok: true });
  }

  const startMatch = text.match(/^\/start(?:@\w+)?(?:\s+(.+))?$/i);
  if (startMatch) {
    const identifier = String(startMatch[1] || '').trim();
    if (!identifier) {
      await replyTelegram(
        token,
        chatId,
        `Halo! Chat ID Telegram Anda adalah: <code>${chatId}</code>\n\nUntuk menghubungkan akun SAKTI GatePass secara otomatis, kirim:\n<code>/start NIP_ANDA</code>\nContoh: <code>/start PK-2015-1002</code>`
      );
      return NextResponse.json({ ok: true });
    }

    try {
      const rows = await query(
        'SELECT id, nip, name, role FROM users WHERE LOWER(nip) = LOWER($1) OR LOWER(username) = LOWER($1) OR LOWER(kujang_id) = LOWER($1) LIMIT 1',
        [identifier]
      );
      const user = rows[0];
      if (!user) {
        await replyTelegram(
          token,
          chatId,
          `❌ Akun dengan identitas <code>${escapeTelegramHtml(identifier)}</code> tidak ditemukan di SAKTI GatePass.\nPastikan NIP / Username benar.`
        );
        return NextResponse.json({ ok: true });
      }

      await query(
        'UPDATE users SET telegram_chat_id = $1, updated_at = NOW() WHERE id = $2',
        [chatId, user.id]
      );
      await replyTelegram(
        token,
        chatId,
        `✅ <b>Telegram Terhubung!</b>\n\n👤 <b>Nama:</b> ${escapeTelegramHtml(user.name)}\n🪪 <b>NIP:</b> <code>${escapeTelegramHtml(user.nip)}</code>\n🏷️ <b>Peran:</b> ${escapeTelegramHtml(user.role)}\n\nNotifikasi izin keluar dan kode OTP Reset PIN Anda akan dikirim langsung ke chat ini.`
      );
    } catch {
      await replyTelegram(token, chatId, '⚠️ Gagal menghubungkan akun. Silakan coba lagi beberapa saat lagi.');
    }
  }

  return NextResponse.json({ ok: true });
}
