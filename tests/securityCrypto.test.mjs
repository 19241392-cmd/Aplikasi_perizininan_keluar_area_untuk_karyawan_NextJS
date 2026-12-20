import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, isHashedPassword, verifyPassword } from '@/lib/password';
import {
  createSessionToken,
  verifySessionToken,
  createOtpChallengeToken,
  verifyOtpChallengeToken,
  createPinResetGrantToken,
  verifyPinResetGrantToken,
} from '@/lib/session';

test('hashPassword dan verifyPassword scrypt memverifikasi kecocokan kata sandi', () => {
  const hashed = hashPassword('KujangDemo!2026');
  assert.equal(isHashedPassword(hashed), true);
  assert.equal(verifyPassword('KujangDemo!2026', hashed), true);
  assert.equal(verifyPassword('Salah123', hashed), false);
});

test('createSessionToken dan verifySessionToken menolak token yang dimodifikasi', () => {
  const token = createSessionToken({ nip: 'PK-2024-8841', role: 'karyawan', nama: 'Budi' });
  const parsed = verifySessionToken(token);
  assert.ok(parsed);
  assert.equal(parsed.nip, 'PK-2024-8841');
  assert.equal(parsed.role, 'karyawan');

  const tampered = token.slice(0, -4) + 'XXXX';
  assert.equal(verifySessionToken(tampered), null);
});

test('OTP challenge dan PIN reset grant token hanya sah untuk NIP dan kode yang sesuai', () => {
  const otpToken = createOtpChallengeToken('PK-2015-1002', '654321');
  assert.equal(verifyOtpChallengeToken(otpToken, 'PK-2015-1002', '654321'), true);
  assert.equal(verifyOtpChallengeToken(otpToken, 'PK-2015-1002', '000000'), false);
  assert.equal(verifyOtpChallengeToken(otpToken, 'PK-9999-0000', '654321'), false);

  const grant = createPinResetGrantToken('PK-2015-1002');
  assert.equal(verifyPinResetGrantToken(grant, 'PK-2015-1002'), true);
  assert.equal(verifyPinResetGrantToken(grant, 'PK-9999-0000'), false);
});
