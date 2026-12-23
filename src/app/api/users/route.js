import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { pool, query, isMysql } from '@/lib/db';
import { sendResponse, getWibParts, formatWibDisplay } from '@/lib/formatters';
import { sendTelegramNotification } from '@/lib/telegram';
import { verifyPassword, hashPassword, isHashedPassword } from '@/lib/password';
import {
  getSessionFromRequest,
  setSessionCookie,
  clearSessionCookie,
  unauthorizedResponse,
} from '@/lib/session';

export const dynamic = 'force-dynamic';

const PIN_MAX_ATTEMPTS = 3;
const PIN_LOCK_MS = 5 * 60 * 1000;
const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;

let hasCheckedUserColumns = false;
async function ensureEmergencyPinColumn() {
  if (hasCheckedUserColumns) return;
  try {
    await query('SELECT emergency_pin FROM users LIMIT 1');
  } catch {
    try {
      await query(
        isMysql
          ? 'ALTER TABLE users ADD COLUMN emergency_pin VARCHAR(255) NULL'
          : 'ALTER TABLE users ADD COLUMN IF NOT EXISTS emergency_pin VARCHAR(255) NULL'
      );
    } catch {
      // Ignore if column already exists or user lacks ALTER privilege
    }
  }
  try {
    await query(
      isMysql
        ? 'ALTER TABLE users MODIFY COLUMN emergency_pin VARCHAR(255) NULL'
        : 'ALTER TABLE users ALTER COLUMN emergency_pin TYPE VARCHAR(255)'
    );
  } catch {
    // Ignore if already widened or user lacks ALTER privilege
  }
  try {
    await query('SELECT telegram_chat_id FROM users LIMIT 1');
  } catch {
    try {
      await query(
        isMysql
          ? 'ALTER TABLE users ADD COLUMN telegram_chat_id VARCHAR(64) NULL'
          : 'ALTER TABLE users ADD COLUMN IF NOT EXISTS telegram_chat_id VARCHAR(64) NULL'
      );
    } catch {
      // Ignore if column already exists or user lacks ALTER privilege
    }
  }
  hasCheckedUserColumns = true;
}

function generateSixDigitOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function maskEmail(em) {
  if (!em || !em.includes('@')) return '';
  const [local, domain] = em.split('@');
  const head = local.slice(0, Math.min(2, local.length));
  return `${head}${'*'.repeat(Math.max(3, local.length - head.length))}@${domain}`;
}

function maskPhone(phone) {
  if (!phone) return '';
  const clean = String(phone).trim();
  if (clean.length < 7) return clean;
  const start = clean.slice(0, 4);
  const end = clean.slice(-4);
  const formattedStart = start.startsWith('0') ? `+62 ${start.slice(1)}` : start;
  return `${formattedStart}-****-${end}`;
}

function timingSafeEqualStr(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getPinLockStore() {
  if (!globalThis.__kujangPinVerifyLocks) {
    globalThis.__kujangPinVerifyLocks = new Map();
  }
  return globalThis.__kujangPinVerifyLocks;
}

function getLoginOtpStore() {
  if (!globalThis.__kujangLoginOtps) {
    globalThis.__kujangLoginOtps = new Map();
  }
  return globalThis.__kujangLoginOtps;
}

function getPinResetOtpStore() {
  if (!globalThis.__kujangPinResetOtps) {
    globalThis.__kujangPinResetOtps = new Map();
  }
  return globalThis.__kujangPinResetOtps;
}

function canExposeDemoOtp(deliveredViaTelegram) {
  if (deliveredViaTelegram) return false;
  return process.env.NODE_ENV !== 'production' || process.env.ALLOW_DEMO_OTP === 'true';
}

function buildPublicUserSession(user, nowDisplay) {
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
    lastLogin: nowDisplay || user.last_login,
    telegramChatId: user.telegram_chat_id || null,
    hasTelegramConnected: Boolean(user.telegram_chat_id && String(user.telegram_chat_id).trim() !== ''),
  };
}

/**
 * Resolves the target user for a self-service account action and enforces strict ownership.
 * Never trusts client-supplied `nip` alone (prevents bypassing check via `kujangId`).
 */
async function resolveAuthorizedTargetUser(session, { nip, kujangId }, actionLabel, extraColumns = '') {
  const cleanNip = String(nip || '').trim();
  const cleanKujangId = String(kujangId || '').trim();

  if (!cleanNip && !cleanKujangId) {
    const selfRows = await query(
      `SELECT id, kujang_id, nip, username, name, email, role_key${extraColumns ? `, ${extraColumns}` : ''} FROM users WHERE nip = $1 LIMIT 1`,
      [session.nip]
    );
    if (!selfRows[0]) {
      return { error: sendResponse(false, null, 'Akun pengguna tidak ditemukan', 404) };
    }
    return { user: selfRows[0] };
  }

  let rows = [];
  if (cleanNip) {
    rows = await query(
      `SELECT id, kujang_id, nip, username, name, email, role_key${extraColumns ? `, ${extraColumns}` : ''} FROM users WHERE nip = $1 LIMIT 1`,
      [cleanNip]
    );
  }
  if (!rows[0] && cleanKujangId) {
    rows = await query(
      `SELECT id, kujang_id, nip, username, name, email, role_key${extraColumns ? `, ${extraColumns}` : ''} FROM users WHERE kujang_id = $1 LIMIT 1`,
      [cleanKujangId]
    );
  }

  const user = rows[0];
  if (!user) {
    return { error: sendResponse(false, null, 'Akun pengguna tidak ditemukan', 404) };
  }

  if (session.role !== 'admin' && user.nip !== session.nip) {
    return {
      error: sendResponse(false, null, `Akses ditolak: tidak dapat ${actionLabel} akun lain.`, 403),
    };
  }

  return { user };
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
    const isAdmin = session.role === 'admin';
    const formatted = users.map((u) => {
      const isSelf = u.nip === session.nip;
      const base = {
        id: u.id,
        kujangId: u.kujang_id,
        nip: u.nip,
        username: u.username,
        name: u.name,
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
      };
      if (isAdmin || isSelf) {
        base.email = u.email;
        base.phone = u.phone;
        base.hasEmergencyPin = Boolean(u.emergency_pin && String(u.emergency_pin).trim() !== '');
        base.telegramChatId = u.telegram_chat_id || null;
        base.hasTelegramConnected = Boolean(u.telegram_chat_id && String(u.telegram_chat_id).trim() !== '');
      }
      return base;
    });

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
      return clearSessionCookie(res, request);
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

      const otp = generateSixDigitOtp();
      const otpChallengeId = crypto.randomBytes(24).toString('base64url');
      const store = getLoginOtpStore();
      // Bersihkan challenge kedaluwarsa
      const nowMs = Date.now();
      for (const [k, v] of store.entries()) {
        if (!v || v.expiresAt <= nowMs) store.delete(k);
      }
      store.set(otpChallengeId, {
        userId: user.id,
        nip: user.nip,
        otp,
        expiresAt: nowMs + OTP_TTL_MS,
        attempts: 0,
      });

      const tgResult = await sendTelegramNotification({
        title: 'Kode OTP Login KUJANG ID',
        message: `Kode verifikasi login Anda: ${otp}\nBerlaku 5 menit. Jangan bagikan kode ini kepada siapa pun.`,
        recipientRole: user.role_key,
        recipientNip: user.nip,
        recipientName: user.name,
        type: 'info',
        priority: 'high',
        dedupeKey: `login-otp|${user.nip}|${otpChallengeId}`,
      });

      const deliveredViaTelegram = Boolean(tgResult && tgResult.ok && !tgResult.skipped);
      const exposeDemoOtp = canExposeDemoOtp(deliveredViaTelegram);

      // Jangan terbitkan session cookie sebelum OTP terverifikasi!
      return sendResponse(
        true,
        {
          requiresOtp: true,
          otpChallengeId,
          name: user.name,
          maskedPhone: maskPhone(user.phone),
          expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
          deliveredViaTelegram,
          ...(exposeDemoOtp ? { demoOtp: otp } : {}),
        },
        deliveredViaTelegram
          ? 'Kode OTP 6 digit telah dikirim ke Telegram terdaftar Anda.'
          : exposeDemoOtp
            ? 'Masukkan kode OTP 6 digit untuk menyelesaikan login.'
            : 'Gagal mengirim OTP: Telegram belum terhubung pada akun ini. Hubungi Administrator.'
      );
    }

    if (action === 'resend_login_otp') {
      const otpChallengeId = String(input.otpChallengeId || '').trim();
      const store = getLoginOtpStore();
      const entry = otpChallengeId ? store.get(otpChallengeId) : null;
      if (!entry || Date.now() > entry.expiresAt) {
        if (entry) store.delete(otpChallengeId);
        return sendResponse(false, null, 'Sesi OTP sudah berakhir. Silakan ulangi login.', 401);
      }

      const rows = await query(
        'SELECT id, nip, name, role_key, phone, status FROM users WHERE id = $1 LIMIT 1',
        [entry.userId]
      );
      const user = rows[0];
      if (!user || user.status === 'Dicabut' || user.status === 'Nonaktif') {
        store.delete(otpChallengeId);
        return sendResponse(false, null, 'Akun tidak aktif atau tidak ditemukan.', 403);
      }

      const otp = generateSixDigitOtp();
      entry.otp = otp;
      entry.expiresAt = Date.now() + OTP_TTL_MS;
      entry.attempts = 0;

      const tgResult = await sendTelegramNotification({
        title: 'Kode OTP Login KUJANG ID (Kirim Ulang)',
        message: `Kode verifikasi login baru Anda: ${otp}\nBerlaku 5 menit. Jangan bagikan kode ini kepada siapa pun.`,
        recipientRole: user.role_key,
        recipientNip: user.nip,
        recipientName: user.name,
        type: 'info',
        priority: 'high',
        dedupeKey: `login-otp-resend|${user.nip}|${otp}|${Date.now()}`,
      });
      const deliveredViaTelegram = Boolean(tgResult && tgResult.ok && !tgResult.skipped);
      const exposeDemoOtp = canExposeDemoOtp(deliveredViaTelegram);

      return sendResponse(
        true,
        {
          otpChallengeId,
          deliveredViaTelegram,
          expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
          ...(exposeDemoOtp ? { demoOtp: otp } : {}),
        },
        'Kode OTP baru telah dikirim.'
      );
    }

    if (action === 'verify_login_otp') {
      const otpChallengeId = String(input.otpChallengeId || '').trim();
      const otpInput = String(input.otp || '').trim();
      if (!otpChallengeId || !/^\d{6}$/.test(otpInput)) {
        return sendResponse(false, null, 'Masukkan 6 digit kode OTP secara lengkap.', 400);
      }

      const store = getLoginOtpStore();
      const entry = store.get(otpChallengeId);
      if (!entry || Date.now() > entry.expiresAt) {
        if (entry) store.delete(otpChallengeId);
        return sendResponse(false, null, 'Kode OTP sudah kedaluwarsa. Silakan ulangi login.', 401);
      }

      if (entry.attempts >= OTP_MAX_ATTEMPTS) {
        store.delete(otpChallengeId);
        return sendResponse(false, null, 'Terlalu banyak percobaan OTP salah. Silakan ulangi login.', 429);
      }

      if (!timingSafeEqualStr(entry.otp, otpInput)) {
        entry.attempts += 1;
        return sendResponse(
          false,
          null,
          `Kode OTP tidak sesuai (sisa ${OTP_MAX_ATTEMPTS - entry.attempts} percobaan).`,
          401
        );
      }

      const rows = await query('SELECT * FROM users WHERE id = $1 LIMIT 1', [entry.userId]);
      const user = rows[0];
      store.delete(otpChallengeId);

      if (!user || user.status === 'Dicabut' || user.status === 'Nonaktif') {
        return sendResponse(false, null, 'Hak akses akun Anda sedang dinonaktifkan.', 403);
      }

      const p = getWibParts(new Date());
      const nowDisplay = `Hari ini, ${p.hours}:${p.minutes} WIB`;
      await query('UPDATE users SET last_login = $1 WHERE id = $2', [nowDisplay, user.id]);

      const userSession = buildPublicUserSession(user, nowDisplay);
      const res = NextResponse.json({
        success: true,
        data: userSession,
        message: 'Login berhasil',
      });
      return setSessionCookie(
        res,
        {
          nip: user.nip,
          role: user.role_key,
          nama: user.name,
        },
        request
      );
    }

    const session = getSessionFromRequest(request);
    if (!session) return unauthorizedResponse();

    if (action === 'update_telegram') {
      const telegramChatId = String(input.telegramChatId || '').trim();
      const target = await resolveAuthorizedTargetUser(
        session,
        { nip: input.nip, kujangId: input.kujangId },
        'mengubah Telegram'
      );
      if (target.error) return target.error;

      await query(
        'UPDATE users SET telegram_chat_id = $1, updated_at = NOW() WHERE id = $2',
        [telegramChatId || null, target.user.id]
      );
      return sendResponse(
        true,
        {
          kujangId: target.user.kujang_id,
          nip: target.user.nip,
          telegramChatId: telegramChatId || null,
          hasTelegramConnected: Boolean(telegramChatId),
        },
        telegramChatId ? 'Telegram Chat ID berhasil dihubungkan' : 'Telegram Chat ID berhasil dilepas'
      );
    }

    if (action === 'update_avatar') {
      const avatar = String(input.avatar || '').trim();
      if (!avatar) {
        return sendResponse(false, null, 'avatar wajib disertakan', 400);
      }
      const target = await resolveAuthorizedTargetUser(
        session,
        { nip: input.nip, kujangId: input.kujangId },
        'mengubah avatar'
      );
      if (target.error) return target.error;

      await query('UPDATE users SET avatar = $1 WHERE id = $2', [avatar, target.user.id]);
      return sendResponse(
        true,
        { kujangId: target.user.kujang_id, nip: target.user.nip, avatar },
        'Foto profil berhasil diperbarui'
      );
    }

    if (action === 'get_pin') {
      await ensureEmergencyPinColumn();
      const target = await resolveAuthorizedTargetUser(
        session,
        { nip: input.nip, kujangId: input.kujangId },
        'melihat status PIN',
        'emergency_pin'
      );
      if (target.error) return target.error;

      const user = target.user;
      const pinVal = user.emergency_pin ? String(user.emergency_pin).trim() : '';
      const rawEmail = user.email ? String(user.email).trim() : '';
      return sendResponse(
        true,
        { hasPin: Boolean(pinVal), maskedEmail: maskEmail(rawEmail) },
        'Status PIN atasan dimuat'
      );
    }

    if (action === 'request_pin_reset_otp') {
      await ensureEmergencyPinColumn();
      const target = await resolveAuthorizedTargetUser(
        session,
        { nip: input.nip, kujangId: input.kujangId },
        'meminta OTP reset PIN'
      );
      if (target.error) return target.error;

      const user = target.user;
      const rawEmail = user.email
        ? String(user.email).trim()
        : `${String(user.nip || 'atasan').toLowerCase()}@pupukkujang.co.id`;
      const masked = maskEmail(rawEmail);

      const otp = generateSixDigitOtp();
      const store = getPinResetOtpStore();
      store.set(String(user.nip), {
        otp,
        expiresAt: Date.now() + OTP_TTL_MS,
        attempts: 0,
        verified: false,
        resetToken: '',
      });
      const tgResult = await sendTelegramNotification({
        title: 'OTP Reset PIN Otorisasi Atasan',
        message: `Kode OTP Reset PIN untuk ${user.name} (${user.nip}): ${otp}\nBerlaku 5 menit. Jangan bagikan kode ini kepada siapa pun.`,
        recipientRole: 'approver',
        recipientNip: user.nip,
        recipientName: user.name,
        type: 'info',
        priority: 'high',
        dedupeKey: `pin-otp|${user.nip}|${otp}`,
      });
      const deliveredViaTelegram = Boolean(tgResult && tgResult.ok && !tgResult.skipped);
      const isSelf = session.nip === user.nip;
      const exposeDemoOtp = isSelf && canExposeDemoOtp(deliveredViaTelegram);

      return sendResponse(
        true,
        {
          maskedEmail: masked,
          expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
          deliveredViaTelegram,
          ...(exposeDemoOtp ? { demoOtp: otp } : {}),
        },
        deliveredViaTelegram
          ? 'Kode OTP 6 digit telah dikirim ke Telegram terdaftar Anda.'
          : exposeDemoOtp
            ? `Kode OTP 6 digit telah dikirim ke email ${masked}`
            : 'Telegram belum terhubung pada akun ini. Hubungkan Telegram untuk menerima OTP Reset PIN.'
      );
    }

    if (action === 'verify_pin_reset_otp') {
      const otpInput = String(input.otp || '').trim();
      if (!/^\d{6}$/.test(otpInput)) {
        return sendResponse(false, null, 'Masukkan 6 digit kode OTP yang valid', 400);
      }
      const target = await resolveAuthorizedTargetUser(
        session,
        { nip: input.nip, kujangId: input.kujangId },
        'memverifikasi OTP reset PIN'
      );
      if (target.error) return target.error;

      const user = target.user;
      const store = getPinResetOtpStore();
      const entry = store.get(String(user.nip));
      if (!entry || Date.now() > entry.expiresAt) {
        if (entry) store.delete(String(user.nip));
        return sendResponse(false, null, 'Kode OTP sudah kedaluwarsa atau belum diminta. Silakan kirim ulang OTP.', 400);
      }
      if (entry.attempts >= OTP_MAX_ATTEMPTS) {
        store.delete(String(user.nip));
        return sendResponse(false, null, 'Terlalu banyak percobaan OTP salah. Silakan kirim ulang kode OTP baru.', 429);
      }
      if (!timingSafeEqualStr(entry.otp, otpInput)) {
        entry.attempts += 1;
        return sendResponse(
          false,
          null,
          `Kode OTP tidak sesuai (sisa ${OTP_MAX_ATTEMPTS - entry.attempts} percobaan).`,
          401
        );
      }
      const resetToken = crypto.randomBytes(24).toString('base64url');
      entry.verified = true;
      entry.resetToken = resetToken;
      return sendResponse(true, { verified: true, resetToken }, 'OTP terverifikasi. Silakan buat PIN baru.');
    }

    if (action === 'reset_pin_with_otp') {
      await ensureEmergencyPinColumn();
      const resetToken = String(input.resetToken || '').trim();
      const pin = String(input.pin || '').trim();
      if (!/^\d{6}$/.test(pin)) {
        return sendResponse(false, null, 'PIN Otorisasi Atasan wajib terdiri dari 6 digit angka', 400);
      }
      const target = await resolveAuthorizedTargetUser(
        session,
        { nip: input.nip, kujangId: input.kujangId },
        'mereset PIN',
        'emergency_pin'
      );
      if (target.error) return target.error;

      const user = target.user;
      const store = getPinResetOtpStore();
      const entry = store.get(String(user.nip));
      if (
        !entry ||
        !entry.verified ||
        !resetToken ||
        !timingSafeEqualStr(entry.resetToken, resetToken) ||
        Date.now() > entry.expiresAt
      ) {
        return sendResponse(false, null, 'Sesi verifikasi OTP tidak valid atau sudah kedaluwarsa. Ulangi verifikasi OTP.', 401);
      }
      const currentPin = user.emergency_pin ? String(user.emergency_pin).trim() : '';
      if (currentPin && verifyPassword(pin, currentPin)) {
        return sendResponse(false, null, 'PIN baru sebaiknya berbeda dari PIN lama Anda', 400);
      }
      const hashedPin = hashPassword(pin);
      await query('UPDATE users SET emergency_pin = $1 WHERE id = $2', [hashedPin, user.id]);
      store.delete(String(user.nip));
      getPinLockStore().delete(String(user.nip));
      return sendResponse(
        true,
        { nip: user.nip, kujangId: user.kujang_id, hasPin: true },
        'PIN Otorisasi Atasan berhasil direset'
      );
    }

    if (action === 'update_pin') {
      await ensureEmergencyPinColumn();
      const oldPin = String(input.oldPin || '').trim();
      const pin = String(input.pin || '').trim();
      if (!/^\d{6}$/.test(pin)) {
        return sendResponse(false, null, 'PIN Otorisasi Atasan wajib terdiri dari 6 digit angka', 400);
      }
      const target = await resolveAuthorizedTargetUser(
        session,
        { nip: input.nip, kujangId: input.kujangId },
        'mengubah PIN',
        'emergency_pin'
      );
      if (target.error) return target.error;

      const user = target.user;
      const currentPin = user.emergency_pin ? String(user.emergency_pin).trim() : '';
      if (currentPin) {
        if (!oldPin) {
          return sendResponse(false, null, 'Masukkan PIN lama Anda terlebih dahulu untuk mengganti PIN', 400);
        }
        if (!verifyPassword(oldPin, currentPin)) {
          return sendResponse(false, null, 'PIN lama yang Anda masukkan tidak sesuai!', 401);
        }
        if (verifyPassword(pin, currentPin)) {
          return sendResponse(false, null, 'PIN baru tidak boleh sama dengan PIN lama', 400);
        }
      }
      const hashedPin = hashPassword(pin);
      await query('UPDATE users SET emergency_pin = $1 WHERE id = $2', [hashedPin, user.id]);
      getPinLockStore().delete(String(user.nip));
      return sendResponse(
        true,
        { nip: user.nip, kujangId: user.kujang_id, hasPin: true },
        'PIN Otorisasi Atasan berhasil disimpan'
      );
    }

    if (action === 'verify_pin') {
      await ensureEmergencyPinColumn();
      const approverNip = String(input.approverNip || '').trim();
      const approverName = String(input.approverName || '').trim();
      const ticketId = String(input.ticketId || '').trim();
      const pin = String(input.pin || '').trim();
      if (!/^\d{6}$/.test(pin)) {
        return sendResponse(false, null, 'Masukkan 6 digit angka PIN Atasan yang valid', 400);
      }

      let rows = [];
      let ticket = null;
      if (ticketId) {
        const ticketRows = await query('SELECT * FROM tickets WHERE id = $1 LIMIT 1', [ticketId]);
        ticket = ticketRows[0] || null;
        if (!ticket) {
          return sendResponse(false, null, `Tiket ${ticketId} tidak ditemukan`, 404);
        }
        if (
          session.role !== 'admin' &&
          ticket.applicant_nip !== session.nip &&
          ticket.approver_nip !== session.nip
        ) {
          return sendResponse(false, null, 'Akses ditolak: Anda tidak berwenang mengotorisasi tiket ini.', 403);
        }
        if (!['Menunggu Persetujuan', 'Menunggu Otorisasi Darurat'].includes(ticket.status)) {
          return sendResponse(false, null, `Tiket ${ticketId} sudah berstatus '${ticket.status}' dan tidak dapat diotorisasi ulang.`, 400);
        }
      }

      const lookupNip = (ticket && ticket.approver_nip) ? ticket.approver_nip : approverNip;
      const lookupName = (ticket && ticket.approver_name) ? ticket.approver_name : approverName;

      if (lookupNip) {
        rows = await query(
          "SELECT id, nip, name, title, emergency_pin FROM users WHERE nip = $1 AND role_key IN ('approver', 'approver2') LIMIT 1",
          [lookupNip]
        );
      }
      if (!rows.length && lookupName) {
        rows = await query(
          "SELECT id, nip, name, title, emergency_pin FROM users WHERE LOWER(name) = LOWER($1) AND role_key IN ('approver', 'approver2') LIMIT 1",
          [lookupName]
        );
      }
      const user = rows[0];
      if (!user) {
        return sendResponse(false, null, 'Data atasan peninjau tidak ditemukan', 404);
      }

      const lockStore = getPinLockStore();
      const lockKey = `${user.nip}|${ticketId || session.nip}`;
      const lockEntry = lockStore.get(lockKey) || { attempts: 0, lockedUntil: 0 };
      if (lockEntry.lockedUntil && Date.now() < lockEntry.lockedUntil) {
        const minsLeft = Math.ceil((lockEntry.lockedUntil - Date.now()) / 60000);
        return sendResponse(false, null, `PIN terkunci sementara. Coba lagi dalam ${minsLeft} menit.`, 429);
      }
      if (lockEntry.lockedUntil && Date.now() >= lockEntry.lockedUntil) {
        lockEntry.attempts = 0;
        lockEntry.lockedUntil = 0;
      }

      const savedPin = user.emergency_pin ? String(user.emergency_pin).trim() : '';
      if (!savedPin) {
        return sendResponse(false, null, 'Atasan belum membuat PIN Otorisasi Darurat di akunnya', 400);
      }
      if (!verifyPassword(pin, savedPin)) {
        lockEntry.attempts += 1;
        if (lockEntry.attempts >= PIN_MAX_ATTEMPTS) {
          lockEntry.lockedUntil = Date.now() + PIN_LOCK_MS;
          lockEntry.attempts = 0;
          lockStore.set(lockKey, lockEntry);
          return sendResponse(false, null, 'PIN salah 3 kali. Verifikasi PIN dikunci sementara selama 5 menit.', 429);
        }
        lockStore.set(lockKey, lockEntry);
        return sendResponse(
          false,
          null,
          `PIN Otorisasi Atasan salah! (Sisa ${PIN_MAX_ATTEMPTS - lockEntry.attempts} percobaan).`,
          401
        );
      }

      lockStore.delete(lockKey);

      // Upgrade legacy plaintext PIN to scrypt hash
      if (!isHashedPassword(savedPin)) {
        await query('UPDATE users SET emergency_pin = $1 WHERE id = $2', [hashPassword(pin), user.id]);
      }

      // If ticketId is supplied, atomically approve the emergency ticket server-side
      if (ticket) {
        const nowDisplay = formatWibDisplay(new Date());
        const approverNote = `[Otorisasi Sah]: QR Code dibuka via PIN Otorisasi Atasan oleh ${user.name}.`;
        const conn = await pool.getConnection();
        try {
          await conn.beginTransaction();
          const [updRows] = await conn.execute(
            "SELECT status FROM tickets WHERE id = $1 LIMIT 1",
            [ticket.id]
          );
          if (!updRows[0] || !['Menunggu Persetujuan', 'Menunggu Otorisasi Darurat'].includes(updRows[0].status)) {
            await conn.rollback();
            return sendResponse(false, null, 'Tiket sudah tidak berada pada status menunggu otorisasi.', 400);
          }
          await conn.execute(
            "UPDATE tickets SET status = 'Disetujui', approver_nip = $1, approver_name = $2, approver_title = COALESCE($3, approver_title), approver_note = $4, approved_at = NOW(), emergency_authorizer_nip = $1, emergency_authorizer_name = $2, emergency_verified_at = NOW(), updated_at = NOW() WHERE id = $5",
            [user.nip, user.name, user.title || null, approverNote, ticket.id]
          );
          await conn.execute(
            "INSERT INTO ticket_timeline (ticket_id, event, event_time, actor_by, description) VALUES ($1, 'Otorisasi Darurat Berhasil (PIN Atasan)', $2, $3, $4)",
            [ticket.id, nowDisplay, user.name, `Verifikasi PIN pribadi Atasan (${user.name}) berhasil secara tatap muka.`]
          );
          await conn.commit();
        } catch (err) {
          await conn.rollback();
          throw err;
        } finally {
          conn.release();
        }
      }

      return sendResponse(
        true,
        {
          verified: true,
          ticketApproved: Boolean(ticket),
          approverNip: user.nip,
          approverName: user.name,
        },
        'PIN Otorisasi Atasan terverifikasi'
      );
    }

    return sendResponse(false, null, `Aksi '${action}' tidak dikenal`, 400);
  } catch (error) {
    return sendResponse(false, null, 'Gagal memproses autentikasi: ' + error.message, 500);
  }
}
