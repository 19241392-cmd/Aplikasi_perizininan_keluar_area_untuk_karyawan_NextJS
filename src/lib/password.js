import crypto from 'node:crypto';

const SCRYPT_PREFIX = 'scrypt';
const KEY_LENGTH = 64;

/**
 * Checks whether a stored password value already uses the scrypt hash format.
 * @param {string} stored
 * @returns {boolean}
 */
// [PANDUAN:PASSWORD-CHECK] Memeriksa apakah nilai password di database sudah memakai format hash scrypt.
export function isHashedPassword(stored) {
  if (typeof stored !== 'string') return false;
  const parts = stored.split('$');
  return parts.length === 3 && parts[0] === SCRYPT_PREFIX && parts[1].length >= 16 && parts[2].length === KEY_LENGTH * 2;
}

/**
 * Hashes a plain-text password using scrypt with a random 16-byte salt.
 * @param {string} plainPassword
 * @returns {string}
 */
// [PANDUAN:PASSWORD-HASH] Menghasilkan hash password scrypt dengan salt acak 16-byte untuk penyimpanan aman.
export function hashPassword(plainPassword) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(String(plainPassword), salt, KEY_LENGTH).toString('hex');
  return `${SCRYPT_PREFIX}$${salt}$${derivedKey}`;
}

/**
 * Verifies a plain-text password against a stored scrypt hash (or legacy plain-text during transition).
 * @param {string} plainPassword
 * @param {string} storedPassword
 * @returns {boolean}
 */
// [PANDUAN:PASSWORD-VERIFY] Memverifikasi password input terhadap hash scrypt atau teks biasa transisi dengan perbandingan konstan.
// [PANDUAN:ALUR-DARI] Dipanggil dari: src/app/api/users/route.js -> POST (action: login)
export function verifyPassword(plainPassword, storedPassword) {
  if (typeof plainPassword !== 'string' || typeof storedPassword !== 'string' || !plainPassword || !storedPassword) {
    return false;
  }

  if (isHashedPassword(storedPassword)) {
    const [, salt, expectedHex] = storedPassword.split('$');
    const derived = crypto.scryptSync(plainPassword, salt, KEY_LENGTH);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  }

  const plainBuf = Buffer.from(plainPassword, 'utf8');
  const storedBuf = Buffer.from(storedPassword, 'utf8');
  if (plainBuf.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(plainBuf, storedBuf);
}
