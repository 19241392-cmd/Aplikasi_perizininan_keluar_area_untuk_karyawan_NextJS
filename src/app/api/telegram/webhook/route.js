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

export async function POST(request) {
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
          `❌ Akun dengan identitas <code>${identifier}</code> tidak ditemukan di SAKTI GatePass.\nPastikan NIP / Username benar.`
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
        `✅ <b>Telegram Terhubung!</b>\n\n👤 <b>Nama:</b> ${user.name}\n🪪 <b>NIP:</b> <code>${user.nip}</code>\n🏷️ <b>Peran:</b> ${user.role}\n\nNotifikasi izin keluar dan kode OTP Reset PIN Anda akan dikirim langsung ke chat ini.`
      );
    } catch (error) {
      await replyTelegram(token, chatId, `⚠️ Gagal menghubungkan akun: ${error.message}`);
    }
  }

  return NextResponse.json({ ok: true });
}
