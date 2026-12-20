import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateTicketPayload,
  validateTicketUpdateInput,
  validateTicketDeleteInput,
  validateUserUpsertInput,
  validateNotificationCreateInput,
  isValidSixDigitPin,
  isSafeAttachmentValue,
} from '@/services/validators';

test('validateTicketPayload menerima pengajuan valid dan menghasilkan ID default', () => {
  const result = validateTicketPayload({
    applicantNip: 'PK-2024-8841',
    applicantName: 'Budi Pratama, S.T.',
    department: 'Departemen Rekayasa & Pemeliharaan',
    category: 'Dinas Kantor',
    type: 'Kembali ke Area',
    destination: 'Karawang',
    reason: 'Koordinasi teknis',
    plannedExit: '2026-12-18 10:00:00',
    estimatedReturn: '2026-12-18 12:00:00',
  });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.match(result.data.id, /^TK-\d{8}-\d{3}$/);
    assert.equal(result.data.requestedStatus, 'Menunggu Persetujuan');
  }
});

test('validateTicketPayload mengizinkan Pulang Mendahului tanpa estimatedReturn', () => {
  const result = validateTicketPayload({
    applicantNip: 'PK-2024-8841',
    applicantName: 'Budi Pratama, S.T.',
    type: 'Pulang Mendahului',
    destination: 'Rumah',
    reason: 'Keperluan keluarga',
    plannedExit: '2026-12-18 13:00:00',
  });
  assert.equal(result.ok, true);
});

test('validateTicketPayload menolak status tidak sah dan data wajib kosong', () => {
  const missing = validateTicketPayload({ applicantNip: 'PK-1' });
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.status, 400);

  const badStatus = validateTicketPayload({
    applicantNip: 'PK-2024-8841',
    applicantName: 'Budi',
    destination: 'Bandung',
    reason: 'Dinas',
    plannedExit: '2026-12-18 10:00:00',
    estimatedReturn: '2026-12-18 14:00:00',
    status: 'StatusPalsu',
  });
  assert.equal(badStatus.ok, false);
  if (!badStatus.ok) assert.equal(badStatus.status, 400);
});

test('validateTicketUpdateInput memvalidasi aksi dan parameter khusus', () => {
  assert.equal(validateTicketUpdateInput({ ticketId: 'TK-1', action: 'approve' }).ok, true);
  assert.equal(validateTicketUpdateInput({ ticketId: 'TK-1', action: 'unknown' }).ok, false);
  assert.equal(validateTicketUpdateInput({ ticketId: 'TK-1', action: 'request_extension' }).ok, false);
  assert.equal(validateTicketUpdateInput({ ticketId: 'TK-1', action: 'cancel_member' }).ok, false);
});

test('validateTicketDeleteInput dan isValidSixDigitPin bekerja konsisten', () => {
  const del = validateTicketDeleteInput({ ticketId: 'TK-1', ticketIds: ['TK-2', 'TK-1'], action: 'soft_delete' });
  assert.equal(del.ok, true);
  if (del.ok) assert.deepEqual(del.data.ticketIds, ['TK-2', 'TK-1']);

  assert.equal(isValidSixDigitPin('112121'), true);
  assert.equal(isValidSixDigitPin('12345'), false);
  assert.equal(isValidSixDigitPin('12a456'), false);
});

test('validateUserUpsertInput memvalidasi data wajib, email, dan badge role', () => {
  const invalid = validateUserUpsertInput({ kujangId: 'KJG-1', nip: 'PK-1', name: 'A', email: 'bukan-email' });
  assert.equal(invalid.ok, false);

  const valid = validateUserUpsertInput({
    kujangId: 'KJG-881202',
    nip: 'PK-2012-0845',
    name: 'Dewi Sartika, S.T., M.M.',
    email: 'dewi@pupuk-kujang.co.id',
    roleKey: 'approver2',
    status: 'Aktif',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.approverLevel, 2);
    assert.equal(valid.data.badgeColor, '#0f766e');
  }
});

test('validateNotificationCreateInput menolak judul/pesan kosong dan menerima payload valid', () => {
  assert.equal(validateNotificationCreateInput({ title: '', message: 'Isi' }).ok, false);
  const okRes = validateNotificationCreateInput({
    title: 'Izin Disetujui',
    message: 'Pengajuan izin Anda disetujui.',
    recipientRole: 'karyawan',
    recipientNip: 'PK-2024-8841',
  });
  assert.equal(okRes.ok, true);
  if (okRes.ok) {
    assert.equal(okRes.data.priority, 'normal');
  }
});

test('isSafeAttachmentValue hanya mengizinkan path relatif aman, HTTPS, gambar non-SVG, dan PDF', () => {
  assert.equal(isSafeAttachmentValue('/img/avatars/budi.svg'), true);
  assert.equal(isSafeAttachmentValue('https://cdn.example.com/doc.pdf'), true);
  assert.equal(isSafeAttachmentValue('data:image/png;base64,iVBORw0KGgo='), true);
  assert.equal(isSafeAttachmentValue('data:application/pdf;base64,JVBERi0xLjQ='), true);
  assert.equal(isSafeAttachmentValue('data:image/svg+xml;base64,PHN2Zz4='), false);
  assert.equal(isSafeAttachmentValue('javascript:alert(1)'), false);
  assert.equal(isSafeAttachmentValue('//evil.example.com/a.png'), false);

  const badAttach = validateTicketPayload({
    applicantNip: 'PK-2024-8841',
    applicantName: 'Budi',
    destination: 'Bandung',
    reason: 'Dinas',
    plannedExit: '2026-12-18 10:00:00',
    estimatedReturn: '2026-12-18 14:00:00',
    documentUrl: 'data:image/svg+xml;base64,PHN2Zz4=',
  });
  assert.equal(badAttach.ok, false);
  if (!badAttach.ok) assert.equal(badAttach.status, 400);
});
