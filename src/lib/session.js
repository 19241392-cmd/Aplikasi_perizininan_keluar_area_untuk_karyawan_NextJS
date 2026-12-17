import crypto from 'node:crypto';
import { NextResponse } from 'next/server';

export const SESSION_COOKIE_NAME = 'kujang_session';
export const OTP_COOKIE_NAME = 'kujang_otp';
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
const OTP_TTL_SECONDS = 5 * 60;

function getSessionSecret() {
  const configured = process.env.AUTH_SESSION_SECRET;
  if (configured && configured.trim().length >= 16) {
    return configured.trim();
  }
  const fallbackSeed = process.env.DATABASE_URL || 'kujang-local-session-seed';
  return crypto.createHash('sha256').update(`kujang-session:${fallbackSeed}`).digest('hex');
}

function signPayload(payloadB64) {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadB64)
    .digest('base64url');
}

/**
 * Creates a signed session token for an authenticated user.
 * @param {{ nip: string, role: string, nama?: string }} user
 * @returns {string}
 */
export function createSessionToken(user) {
  const payload = {
    nip: String(user.nip),
    role: String(user.role),
    nama: String(user.nama || ''),
    exp: Date.now() + SESSION_TTL_SECONDS * 1000,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signPayload(payloadB64);
  return `${payloadB64}.${signature}`;
}

/**
 * Verifies a signed session token and returns its payload if valid and unexpired.
 * @param {string | undefined | null} token
 * @returns {{ nip: string, role: string, nama: string, exp: number } | null}
 */
export function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;

  const payloadB64 = token.slice(0, dotIdx);
  const signature = token.slice(dotIdx + 1);
  if (!payloadB64 || !signature) return null;

  const expectedSig = signPayload(payloadB64);
  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!parsed || !parsed.nip || !parsed.role || typeof parsed.exp !== 'number') {
      return null;
    }
    if (Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Extracts and verifies the session payload from an incoming NextRequest.
 * @param {import('next/server').NextRequest} request
 */
export function getSessionFromRequest(request) {
  const token = request.cookies?.get?.(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

/**
 * Attaches the httpOnly signed session cookie onto a NextResponse.
 */
export function setSessionCookie(response, user) {
  const token = createSessionToken(user);
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
  return response;
}

/**
 * Clears the httpOnly session cookie on logout.
 */
export function clearSessionCookie(response) {
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return response;
}

/**
 * Standard 401 Unauthorized JSON response for protected API routes.
 */
export function unauthorizedResponse() {
  return NextResponse.json(
    {
      success: false,
      message: 'Sesi login tidak valid atau telah berakhir. Silakan login ulang.',
    },
    { status: 401 }
  );
}

function hashOtpCode(nip, code) {
  return crypto
    .createHash('sha256')
    .update(`kujang-otp:${String(nip).trim()}:${String(code).trim()}`)
    .digest('hex');
}

export function createOtpChallengeToken(nip, code) {
  const payload = {
    nip: String(nip).trim(),
    codeHash: hashOtpCode(nip, code),
    exp: Date.now() + OTP_TTL_SECONDS * 1000,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signPayload(payloadB64);
  return `${payloadB64}.${signature}`;
}

export function verifyOtpChallengeToken(token, nip, code) {
  if (!token || typeof token !== 'string' || !nip || !code) return false;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return false;

  const payloadB64 = token.slice(0, dotIdx);
  const signature = token.slice(dotIdx + 1);
  if (!payloadB64 || !signature) return false;

  const expectedSig = signPayload(payloadB64);
  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return false;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!parsed || parsed.nip !== String(nip).trim() || typeof parsed.exp !== 'number') {
      return false;
    }
    if (Date.now() > parsed.exp) return false;

    const actualHash = Buffer.from(hashOtpCode(nip, code), 'utf8');
    const expectedHash = Buffer.from(String(parsed.codeHash || ''), 'utf8');
    if (actualHash.length !== expectedHash.length) return false;
    return crypto.timingSafeEqual(actualHash, expectedHash);
  } catch {
    return false;
  }
}

export function getOtpTokenFromRequest(request) {
  return request.cookies?.get?.(OTP_COOKIE_NAME)?.value || null;
}

export function setOtpCookie(response, nip, code) {
  const token = createOtpChallengeToken(nip, code);
  response.cookies.set(OTP_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: OTP_TTL_SECONDS,
  });
  return response;
}

export function clearOtpCookie(response) {
  response.cookies.set(OTP_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return response;
}
