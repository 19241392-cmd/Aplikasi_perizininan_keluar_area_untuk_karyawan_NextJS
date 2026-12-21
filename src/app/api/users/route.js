import crypto from 'node:crypto';
import { query } from '@/lib/db';
import { sendResponse, getWibParts } from '@/lib/formatters';
import { sendTelegramNotification } from '@/lib/telegram';
import { verifyPassword, hashPassword, isHashedPassword } from '@/lib/password';
import {
  getSessionFromRequest,
  setSessionCookie,
  clearSessionCookie,
  unauthorizedResponse,
  getOtpTokenFromRequest,
  setOtpCookie,
  clearOtpCookie,
  verifyOtpChallengeToken,
} from '@/lib/session';
import { NextResponse } from 'next/server';

function buildUserSession(user, lastLoginDisplay) {
  return {
    id: user.id,
    kujangId: user.kujang_id,
    nip: user.nip,
    username: user.username,
    name: user.name,
    email: user.email,
    phone: user.phone,
    department: user.department,
    title: user.title,
    role: user.role_key,
    roleKey: user.role_key,
    roleLabel: user.role,
    approverLevel: Number(user.approver_level || 1),
    directSupervisor: user.direct_supervisor,
    supervisor: user.supervisor,
    avatar: user.avatar,
    badgeColor: user.badge_color,
    lastLogin: lastLoginDisplay || user.last_login,
    telegramChatId: user.telegram_chat_id || null,
    hasTelegramConnected: Boolean(user.telegram_chat_id && String(user.telegram_chat_id).trim() !== ''),
  };
}

async function issueOtpResponse(user, message) {
  const otpCode = String(crypto.randomInt(100000, 1000000));
  const hasPersonalTelegram = Boolean(user.telegram_chat_id && String(user.telegram_chat_id).trim() !== '');
  let otpDelivery = 'fallback';

  if (hasPersonalTelegram) {
    const tgRes = await sendTelegramNotification({
      recipientRole: user.role_key,
      recipientNip: user.nip,
      recipientName: user.name,
      title: 'Kode OTP Login KUJANG ID',
      message: `Kode OTP login Anda: ${otpCode} (berlaku 5 menit). Jangan bagikan kode ini kepada siapa pun.`,
      type: 'info',
      priority: 'high',
      dedupeKey: `otp:${user.nip}:${Date.now()}`,
    });
    if (tgRes?.ok && !tgRes?.skipped) {
      otpDelivery = 'telegram';
    }
  }

  const userSession = buildUserSession(user);
  const payload = {
    ...userSession,
    otpDelivery,
    ...(otpDelivery === 'fallback' ? { fallbackOtp: otpCode } : {}),
  };

  const res = NextResponse.json({
    success: true,
    data: payload,
    message,
  });
  return setOtpCookie(res, user.nip, otpCode);
}

export const dynamic = 'force-dynamic';

let hasCheckedPinColumn = false;
async function ensureEmergencyPinColumn() {
  if (hasCheckedPinColumn) return;
  try {
    await query('SELECT emergency_pin FROM users LIMIT 1');
    hasCheckedPinColumn = true;
  } catch {
    try {
      await query('ALTER TABLE users ADD COLUMN IF NOT EXISTS emergency_pin VARCHAR(20) NULL');
      hasCheckedPinColumn = true;
    } catch {
      // Ignore if column already exists or user lacks ALTER privilege
    }
  }
}

export async function GET(request) {
  const session = getSessionFromRequest(request);
  if (!session) return unauthorizedResponse();

  try {
    await ensureEmergencyPinColumn();
    const { searchParams } = new URL(request.url);
    const roleKey = searchParams.get('roleKey')?.trim() || null;
    const status = searchParams.get('status')?.trim() || null;

    let sql =
      'SELECT id, kujang_id, nip, username, name, email, phone, department, title, role, role_key, approver_level, direct_supervisor, supervisor, status, avatar, badge_color, registered_at, last_login, emergency_pin, telegram_chat_id FROM users';
    const clauses = [];
    const params = [];

    if (roleKey) {
      params.push(roleKey);
      clauses.push(`role_key = $${params.length}`);
    }
    if (status) {
      params.push(status);
      clauses.push(`status = $${params.length}`);
    }
    if (clauses.length > 0) {
      sql += ' WHERE ' + clauses.join(' AND ');
    }
    sql += ' ORDER BY id ASC';

    const users = await query(sql, params);
    const formatted = users.map((u) => ({
      id: u.id,
      kujangId: u.kujang_id,
      nip: u.nip,
      username: u.username,
      name: u.name,
      email: u.email,
      phone: u.phone,
      department: u.department,
      title: u.title,
      role: u.role,
      roleKey: u.role_key,
      approverLevel: Number(u.approver_level || 1),
      directSupervisor: u.direct_supervisor,
      supervisor: u.supervisor,
      status: u.status,
      avatar: u.avatar,
      badgeColor: u.badge_color,
      registeredAt: u.registered_at,
      lastLogin: u.last_login,
      hasEmergencyPin: Boolean(u.emergency_pin && String(u.emergency_pin).trim() !== ''),
      telegramChatId: u.telegram_chat_id || null,
      hasTelegramConnected: Boolean(u.telegram_chat_id && String(u.telegram_chat_id).trim() !== ''),
    }));

    return sendResponse(true, formatted, 'Data master pengguna berhasil dimuat');
  } catch (error) {
    return sendResponse(false, null, 'Gagal memuat pengguna: ' + error.message, 500);
  }
}

export async function POST(request) {
  let input = {};
  try {
    input = await request.json();
  } catch {
    return sendResponse(false, null, 'Data input JSON tidak valid', 400);
  }

  const action = String(input.action || 'login').trim();

  try {
    if (action === 'logout') {
      const res = NextResponse.json({
        success: true,
        data: null,
        message: 'Logout berhasil',
      });
      return clearSessionCookie(res);
    }

    if (action === 'session') {
      const session = getSessionFromRequest(request);
      if (!session) return unauthorizedResponse();
      return sendResponse(true, session, 'Sesi aktif');
    }

    if (action === 'login') {
      const identifier = String(input.identifier || '').trim();
      const password = String(input.password || '').trim();

      if (!identifier || !password) {
        return sendResponse(false, null, 'Username/NIP dan password wajib diisi', 400);
      }

      const rows = await query(
        'SELECT * FROM users WHERE username = $1 OR nip = $1 OR email = $1 LIMIT 1',
        [identifier]
      );
      const user = rows[0];

      if (!user) {
        return sendResponse(false, null, 'Akun tidak terdaftar di sistem Kujang ID', 404);
      }

      if (user.status === 'Dicabut' || user.status === 'Nonaktif') {
        return sendResponse(
          false,
          null,
          'Hak akses akun Anda sedang dinonaktifkan oleh Administrator',
          403
        );
      }

      const passwordValid = verifyPassword(password, user.password);
      if (!passwordValid) {
        return sendResponse(false, null, 'Password yang Anda masukkan salah', 401);
      }

      if (!isHashedPassword(user.password)) {
        const upgradedHash = hashPassword(password);
        await query('UPDATE users SET password = $1 WHERE id = $2', [upgradedHash, user.id]);
      }

      return await issueOtpResponse(user, 'Kode OTP telah dikirim');
    }

    if (action === 'resend_otp') {
      const identifier = String(input.nip || input.identifier || '').trim();
      if (!identifier) {
        return sendResponse(false, null, 'NIP atau identifier wajib diisi', 400);
      }
      const rows = await query(
        'SELECT * FROM users WHERE nip = $1 OR username = $1 OR email = $1 LIMIT 1',
        [identifier]
      );
      const user = rows[0];
      if (!user) {
        return sendResponse(false, null, 'Akun tidak ditemukan', 404);
      }
      if (user.status === 'Dicabut' || user.status === 'Nonaktif') {
        return sendResponse(false, null, 'Hak akses akun Anda sedang dinonaktifkan', 403);
      }
      return await issueOtpResponse(user, 'Kode OTP baru telah dikirim');
    }

    if (action === 'verify_otp') {
      const nip = String(input.nip || '').trim();
      const code = String(input.code || '').trim();
      if (!nip || !code) {
        return sendResponse(false, null, 'NIP dan kode OTP wajib diisi', 400);
      }

      const otpToken = getOtpTokenFromRequest(request);
      const isValidOtp = verifyOtpChallengeToken(otpToken, nip, code);
      if (!isValidOtp) {
        return sendResponse(false, null, 'Kode OTP tidak valid atau sudah kedaluwarsa. Silakan klik Kirim ulang OTP.', 401);
      }

      const rows = await query('SELECT * FROM users WHERE nip = $1 LIMIT 1', [nip]);
      const user = rows[0];
      if (!user) {
        return sendResponse(false, null, 'Akun tidak ditemukan', 404);
      }
      if (user.status === 'Dicabut' || user.status === 'Nonaktif') {
        return sendResponse(false, null, 'Hak akses akun Anda sedang dinonaktifkan oleh Administrator', 403);
      }

      const p = getWibParts(new Date());
      const nowDisplay = `Hari ini, ${p.hours}:${p.minutes} WIB`;
      await query('UPDATE users SET last_login = $1 WHERE id = $2', [nowDisplay, user.id]);

      const userSession = buildUserSession(user, nowDisplay);
      const res = NextResponse.json({
        success: true,
        data: userSession,
        message: 'Verifikasi OTP berhasil',
      });
      clearOtpCookie(res);
      return setSessionCookie(res, {
        nip: user.nip,
        role: user.role_key,
        nama: user.name,
      });
    }

    const session = getSessionFromRequest(request);
    if (!session) return unauthorizedResponse();

    if (action === 'upsert_user') {
      if (session.role !== 'admin') {
        return sendResponse(false, null, 'Akses ditolak: hanya Admin yang dapat menambah atau mengubah pengguna.', 403);
      }

      const originalId = String(input.originalId || '').trim();
      const kujangId = String(input.kujangId || '').trim();
      const nip = String(input.nip || '').trim();
      const name = String(input.name || '').trim();
      const email = String(input.email || '').trim();
      const department = String(input.department || 'Departemen Rekayasa & Pemeliharaan').trim();
      const roleLabel = String(input.role || 'Karyawan').trim();
      const roleKey = String(input.roleKey || 'karyawan').trim();
      const directSupervisor = input.directSupervisor ? String(input.directSupervisor).trim() : null;
      const status = ['Aktif', 'Nonaktif', 'Dicabut'].includes(input.status) ? input.status : 'Aktif';
      const avatar = String(input.avatar || '👷‍♂️').trim();
      const phone = input.phone ? String(input.phone).trim() : null;
      const title = String(input.title || roleLabel).trim();
      const approverLevel = roleKey === 'approver2' ? 2 : 1;
      const badgeColor = roleKey.startsWith('approver') ? '#0f766e' : roleKey === 'security' ? '#1e3a8a' : roleKey === 'admin' ? '#7c3aed' : '#059669';

      if (!kujangId || !nip || !name || !email) {
        return sendResponse(false, null, 'kujangId, nip, name, dan email wajib diisi', 400);
      }

      const existing = await query(
        'SELECT id, username FROM users WHERE kujang_id = $1 OR kujang_id = $2 OR nip = $3 LIMIT 1',
        [originalId || kujangId, kujangId, nip]
      );

      if (existing.length > 0) {
        const targetId = existing[0].id;
        await query(
          `UPDATE users
           SET kujang_id = $1, nip = $2, name = $3, email = $4, phone = COALESCE($5, phone),
               department = $6, title = $7, role = $8, role_key = $9, approver_level = $10,
               direct_supervisor = $11, supervisor = $12, status = $13, avatar = $14,
               badge_color = $15, updated_at = NOW()
           WHERE id = $16`,
          [
            kujangId,
            nip,
            name,
            email,
            phone,
            department,
            title,
            roleLabel,
            roleKey,
            approverLevel,
            directSupervisor,
            directSupervisor,
            status,
            avatar,
            badgeColor,
            targetId,
          ]
        );
        if (input.password && String(input.password).trim() !== '') {
          const newHash = hashPassword(String(input.password).trim());
          await query('UPDATE users SET password = $1 WHERE id = $2', [newHash, targetId]);
        }
        return sendResponse(true, { kujangId, nip, updated: true }, 'Data pengguna berhasil diperbarui di database');
      }

      const baseUsernameRaw = (String(input.username || '').trim() || email.split('@')[0] || nip)
        .toLowerCase()
        .replace(/[^a-z0-9._-]/g, '');
      let candidateUsername = baseUsernameRaw || nip.toLowerCase();
      const dupUsername = await query('SELECT id FROM users WHERE username = $1 LIMIT 1', [candidateUsername]);
      if (dupUsername.length > 0) {
        candidateUsername = `${candidateUsername}_${Math.floor(100 + Math.random() * 900)}`;
      }

      const hashedPw = hashPassword(String(input.password || '123').trim() || '123');
      await query(
        `INSERT INTO users (
          kujang_id, nip, username, name, email, phone, password,
          department, title, role, role_key, approver_level,
          direct_supervisor, supervisor, status, avatar, badge_color
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
        [
          kujangId,
          nip,
          candidateUsername,
          name,
          email,
          phone,
          hashedPw,
          department,
          title,
          roleLabel,
          roleKey,
          approverLevel,
          directSupervisor,
          directSupervisor,
          status,
          avatar,
          badgeColor,
        ]
      );
      return sendResponse(true, { kujangId, nip, username: candidateUsername, created: true }, 'Pengguna baru berhasil ditambahkan ke database');
    }

    if (action === 'toggle_status') {
      if (session.role !== 'admin') {
        return sendResponse(false, null, 'Akses ditolak: hanya Admin yang dapat mengubah status akun.', 403);
      }
      const kujangId = String(input.kujangId || '').trim();
      const nip = String(input.nip || '').trim();
      const status = ['Aktif', 'Nonaktif', 'Dicabut'].includes(input.status) ? input.status : null;
      if (!status || (!kujangId && !nip)) {
        return sendResponse(false, null, 'Parameter status dan kujangId/nip wajib valid', 400);
      }
      await query(
        'UPDATE users SET status = $1, updated_at = NOW() WHERE kujang_id = $2 OR nip = $3',
        [status, kujangId, nip]
      );
      return sendResponse(true, { kujangId, nip, status }, 'Status pengguna berhasil diperbarui');
    }

    if (action === 'delete_user') {
      if (session.role !== 'admin') {
        return sendResponse(false, null, 'Akses ditolak: hanya Admin yang dapat menghapus pengguna.', 403);
      }
      const kujangId = String(input.kujangId || '').trim();
      const nip = String(input.nip || '').trim();
      if (!kujangId && !nip) {
        return sendResponse(false, null, 'kujangId atau nip wajib disertakan', 400);
      }
      await query('DELETE FROM users WHERE kujang_id = $1 OR nip = $2', [kujangId, nip]);
      return sendResponse(true, { kujangId, nip }, 'Pengguna berhasil dihapus dari database');
    }

    if (action === 'update_telegram') {
      const kujangId = String(input.kujangId || '').trim();
      const nip = String(input.nip || '').trim();
      const telegramChatId = String(input.telegramChatId || '').trim();
      if (!kujangId && !nip) {
        return sendResponse(false, null, 'kujangId atau nip wajib disertakan', 400);
      }
      if (session.role !== 'admin' && nip && nip !== session.nip) {
        return sendResponse(false, null, 'Akses ditolak: tidak dapat mengubah Telegram akun lain.', 403);
      }
      await query(
        'UPDATE users SET telegram_chat_id = $1, updated_at = NOW() WHERE kujang_id = $2 OR nip = $3',
        [telegramChatId || null, kujangId, nip]
      );
      return sendResponse(
        true,
        { kujangId, nip, telegramChatId: telegramChatId || null, hasTelegramConnected: Boolean(telegramChatId) },
        telegramChatId ? 'Telegram Chat ID berhasil dihubungkan' : 'Telegram Chat ID berhasil dilepas'
      );
    }

    if (action === 'update_avatar') {
      const kujangId = String(input.kujangId || '').trim();
      const nip = String(input.nip || '').trim();
      const avatar = String(input.avatar || '').trim();
      if (!avatar || (!kujangId && !nip)) {
        return sendResponse(false, null, 'kujangId/nip dan avatar wajib disertakan', 400);
      }
      if (session.role !== 'admin' && nip && nip !== session.nip) {
        return sendResponse(false, null, 'Akses ditolak: tidak dapat mengubah avatar akun lain.', 403);
      }
      await query(
        'UPDATE users SET avatar = $1 WHERE kujang_id = $2 OR nip = $3',
        [avatar, kujangId, nip]
      );
      return sendResponse(true, { kujangId, nip, avatar }, 'Foto profil berhasil diperbarui');
    }

    if (action === 'get_pin') {
      await ensureEmergencyPinColumn();
      const kujangId = String(input.kujangId || '').trim();
      const nip = String(input.nip || '').trim();
      if (!kujangId && !nip) {
        return sendResponse(false, null, 'kujangId atau nip wajib disertakan', 400);
      }
      if (session.role !== 'admin' && nip && nip !== session.nip) {
        return sendResponse(false, null, 'Akses ditolak: tidak dapat mengubah Telegram akun lain.', 403);
      }
      const rows = await query(
        'SELECT nip, kujang_id, name, email, emergency_pin FROM users WHERE nip = $1 OR kujang_id = $2 LIMIT 1',
        [nip, kujangId]
      );
      const user = rows[0];
      if (!user) {
        return sendResponse(false, null, 'Akun atasan tidak ditemukan', 404);
      }
      const pinVal = user.emergency_pin ? String(user.emergency_pin).trim() : '';
      const rawEmail = user.email ? String(user.email).trim() : '';
      const maskEmail = (em) => {
        if (!em || !em.includes('@')) return '';
        const [local, domain] = em.split('@');
        const head = local.slice(0, Math.min(2, local.length));
        return `${head}${'*'.repeat(Math.max(3, local.length - head.length))}@${domain}`;
      };
      return sendResponse(
        true,
        { hasPin: Boolean(pinVal), email: rawEmail, maskedEmail: maskEmail(rawEmail) },
        'Status PIN atasan dimuat'
      );
    }

    if (action === 'request_pin_reset_otp') {
      await ensureEmergencyPinColumn();
      const kujangId = String(input.kujangId || '').trim();
      const nip = String(input.nip || '').trim();
      if (!kujangId && !nip) {
        return sendResponse(false, null, 'kujangId atau nip wajib disertakan', 400);
      }
      if (session.role !== 'admin' && nip && nip !== session.nip) {
        return sendResponse(false, null, 'Akses ditolak: tidak dapat mengubah Telegram akun lain.', 403);
      }
      const rows = await query(
        'SELECT nip, kujang_id, name, email FROM users WHERE nip = $1 OR kujang_id = $2 LIMIT 1',
        [nip, kujangId]
      );
      const user = rows[0];
      if (!user) {
        return sendResponse(false, null, 'Akun atasan tidak ditemukan', 404);
      }
      const rawEmail = user.email ? String(user.email).trim() : `${String(user.nip || 'atasan').toLowerCase()}@pupukkujang.co.id`;
      const [local, domain] = rawEmail.includes('@') ? rawEmail.split('@') : [rawEmail, 'pupukkujang.co.id'];
      const head = local.slice(0, Math.min(2, local.length));
      const maskedEmail = `${head}${'*'.repeat(Math.max(3, local.length - head.length))}@${domain}`;

      const otp = String(Math.floor(100000 + Math.random() * 900000));
      if (!globalThis.__kujangPinResetOtps) {
        globalThis.__kujangPinResetOtps = new Map();
      }
      globalThis.__kujangPinResetOtps.set(String(user.nip), {
        otp,
        expiresAt: Date.now() + 5 * 60 * 1000,
        attempts: 0,
        verified: false,
        resetToken: '',
      });
      await sendTelegramNotification({
        title: 'OTP Reset PIN Otorisasi Atasan',
        message: `Kode OTP Reset PIN untuk ${user.name} (${user.nip}): ${otp}\nBerlaku 5 menit. Jangan bagikan kode ini kepada siapa pun.`,
        recipientRole: 'approver',
        recipientNip: user.nip,
        recipientName: user.name,
        type: 'info',
        priority: 'high',
        dedupeKey: `pin-otp|${user.nip}|${otp}`,
      });
      return sendResponse(
        true,
        { email: rawEmail, maskedEmail, expiresInSeconds: 300, demoOtp: otp },
        `Kode OTP 6 digit telah dikirim ke email ${maskedEmail}`
      );
    }

    if (action === 'verify_pin_reset_otp') {
      const kujangId = String(input.kujangId || '').trim();
      const nip = String(input.nip || '').trim();
      const otpInput = String(input.otp || '').trim();
      if (!kujangId && !nip) {
        return sendResponse(false, null, 'kujangId atau nip wajib disertakan', 400);
      }
      if (session.role !== 'admin' && nip && nip !== session.nip) {
        return sendResponse(false, null, 'Akses ditolak: tidak dapat mengubah Telegram akun lain.', 403);
      }
      if (!/^\d{6}$/.test(otpInput)) {
        return sendResponse(false, null, 'Masukkan 6 digit kode OTP email yang valid', 400);
      }
      const rows = await query('SELECT nip FROM users WHERE nip = $1 OR kujang_id = $2 LIMIT 1', [nip, kujangId]);
      const user = rows[0];
      if (!user) {
        return sendResponse(false, null, 'Akun atasan tidak ditemukan', 404);
      }
      const store = globalThis.__kujangPinResetOtps;
      const entry = store ? store.get(String(user.nip)) : null;
      if (!entry || Date.now() > entry.expiresAt) {
        if (store && entry) store.delete(String(user.nip));
        return sendResponse(false, null, 'Kode OTP sudah kedaluwarsa atau belum diminta. Silakan kirim ulang OTP.', 400);
      }
      if (entry.attempts >= 5) {
        store.delete(String(user.nip));
        return sendResponse(false, null, 'Terlalu banyak percobaan OTP salah. Silakan kirim ulang kode OTP baru.', 429);
      }
      if (entry.otp !== otpInput) {
        entry.attempts += 1;
        return sendResponse(false, null, `Kode OTP email tidak sesuai (sisa ${5 - entry.attempts} percobaan).`, 401);
      }
      const resetToken = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      entry.verified = true;
      entry.resetToken = resetToken;
      return sendResponse(true, { verified: true, resetToken }, 'OTP email terverifikasi. Silakan buat PIN baru.');
    }

    if (action === 'reset_pin_with_otp') {
      await ensureEmergencyPinColumn();
      const kujangId = String(input.kujangId || '').trim();
      const nip = String(input.nip || '').trim();
      const resetToken = String(input.resetToken || '').trim();
      const pin = String(input.pin || '').trim();
      if (!kujangId && !nip) {
        return sendResponse(false, null, 'kujangId atau nip wajib disertakan', 400);
      }
      if (session.role !== 'admin' && nip && nip !== session.nip) {
        return sendResponse(false, null, 'Akses ditolak: tidak dapat mengubah Telegram akun lain.', 403);
      }
      if (!/^\d{6}$/.test(pin)) {
        return sendResponse(false, null, 'PIN Otorisasi Atasan wajib terdiri dari 6 digit angka', 400);
      }
      const rows = await query(
        'SELECT nip, emergency_pin FROM users WHERE nip = $1 OR kujang_id = $2 LIMIT 1',
        [nip, kujangId]
      );
      const user = rows[0];
      if (!user) {
        return sendResponse(false, null, 'Akun atasan tidak ditemukan', 404);
      }
      const store = globalThis.__kujangPinResetOtps;
      const entry = store ? store.get(String(user.nip)) : null;
      if (!entry || !entry.verified || !resetToken || entry.resetToken !== resetToken || Date.now() > entry.expiresAt) {
        return sendResponse(false, null, 'Sesi verifikasi OTP tidak valid atau sudah kedaluwarsa. Ulangi verifikasi email.', 401);
      }
      const currentPin = user.emergency_pin ? String(user.emergency_pin).trim() : '';
      if (currentPin && pin === currentPin) {
        return sendResponse(false, null, 'PIN baru sebaiknya berbeda dari PIN lama Anda', 400);
      }
      await query('UPDATE users SET emergency_pin = $1 WHERE nip = $2', [pin, user.nip]);
      store.delete(String(user.nip));
      return sendResponse(true, { nip: user.nip, kujangId, hasPin: true }, 'PIN Otorisasi Atasan berhasil direset via Email');
    }

    if (action === 'update_pin') {
      await ensureEmergencyPinColumn();
      const kujangId = String(input.kujangId || '').trim();
      const nip = String(input.nip || '').trim();
      const oldPin = String(input.oldPin || '').trim();
      const pin = String(input.pin || '').trim();
      if (!kujangId && !nip) {
        return sendResponse(false, null, 'kujangId atau nip wajib disertakan', 400);
      }
      if (session.role !== 'admin' && nip && nip !== session.nip) {
        return sendResponse(false, null, 'Akses ditolak: tidak dapat mengubah Telegram akun lain.', 403);
      }
      if (!/^\d{6}$/.test(pin)) {
        return sendResponse(false, null, 'PIN Otorisasi Atasan wajib terdiri dari 6 digit angka', 400);
      }
      const existingRows = await query(
        'SELECT emergency_pin FROM users WHERE nip = $1 OR kujang_id = $2 LIMIT 1',
        [nip, kujangId]
      );
      const currentPin = existingRows[0]?.emergency_pin ? String(existingRows[0].emergency_pin).trim() : '';
      if (currentPin) {
        if (!oldPin) {
          return sendResponse(false, null, 'Masukkan PIN lama Anda terlebih dahulu untuk mengganti PIN', 400);
        }
        if (oldPin !== currentPin) {
          return sendResponse(false, null, 'PIN lama yang Anda masukkan tidak sesuai!', 401);
        }
        if (pin === currentPin) {
          return sendResponse(false, null, 'PIN baru tidak boleh sama dengan PIN lama', 400);
        }
      }
      await query(
        'UPDATE users SET emergency_pin = $1 WHERE nip = $2 OR kujang_id = $3',
        [pin, nip, kujangId]
      );
      return sendResponse(true, { nip, kujangId, hasPin: true }, 'PIN Otorisasi Atasan berhasil disimpan');
    }

    if (action === 'verify_pin') {
      await ensureEmergencyPinColumn();
      const approverNip = String(input.approverNip || '').trim();
      const approverName = String(input.approverName || '').trim();
      const pin = String(input.pin || '').trim();
      if (!/^\d{6}$/.test(pin)) {
        return sendResponse(false, null, 'Masukkan 6 digit angka PIN Atasan yang valid', 400);
      }
      let rows = [];
      if (approverNip) {
        rows = await query('SELECT id, nip, name, emergency_pin FROM users WHERE nip = $1 LIMIT 1', [approverNip]);
      }
      if (!rows.length && approverName) {
        rows = await query(
          "SELECT id, nip, name, emergency_pin FROM users WHERE name ILIKE $1 AND (role_key = 'approver' OR role_key = 'approver2') LIMIT 1",
          [`%${approverName}%`]
        );
      }
      const user = rows[0];
      if (!user) {
        return sendResponse(false, null, 'Data atasan peninjau tidak ditemukan', 404);
      }
      const savedPin = user.emergency_pin ? String(user.emergency_pin).trim() : '';
      if (!savedPin) {
        return sendResponse(false, null, 'Atasan belum membuat PIN Otorisasi Darurat di akunnya', 400);
      }
      if (pin !== savedPin) {
        return sendResponse(false, null, 'PIN Otorisasi Atasan salah! Pastikan Atasan sendiri yang mengetikkan PIN.', 401);
      }
      return sendResponse(true, { verified: true, approverNip: user.nip, approverName: user.name }, 'PIN Otorisasi Atasan terverifikasi');
    }

    return sendResponse(false, null, `Aksi '${action}' tidak dikenal`, 400);
  } catch (error) {
    return sendResponse(false, null, 'Gagal memproses autentikasi: ' + error.message, 500);
  }
}
