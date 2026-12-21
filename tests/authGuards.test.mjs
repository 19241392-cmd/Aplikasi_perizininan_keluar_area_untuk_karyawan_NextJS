import test from 'node:test';
import assert from 'node:assert/strict';
import {
  authorizeTicketSyncMutation,
  authorizeTicketUpdateAction,
  resolveSoftDeleteActor,
} from '@/services/authGuards';

test('karyawan tidak dapat membuat tiket langsung berstatus Disetujui atau Sedang di Luar', () => {
  const res = authorizeTicketSyncMutation(
    { nip: 'PK-2024-8841', role: 'karyawan' },
    {
      ticketAlreadyExists: false,
      requestedStatus: 'Disetujui',
      isEmergency: 0,
    }
  );
  assert.equal(res.ok, true);
  if (res.ok) assert.equal(res.data.effectiveStatus, 'Menunggu Persetujuan');
});

test('karyawan ditolak saat mencoba menyetujui tiket reguler atau mengubah tiket orang lain', () => {
  const selfApprove = authorizeTicketSyncMutation(
    { nip: 'PK-2024-8841', role: 'karyawan' },
    {
      ticketAlreadyExists: true,
      existingApplicantNip: 'PK-2024-8841',
      existingStatus: 'Menunggu Persetujuan',
      existingIsEmergency: 0,
      requestedStatus: 'Disetujui',
      isEmergency: 0,
    }
  );
  assert.equal(selfApprove.ok, false);
  if (!selfApprove.ok) assert.equal(selfApprove.status, 403);

  const otherTicket = authorizeTicketSyncMutation(
    { nip: 'PK-2024-8841', role: 'karyawan' },
    {
      ticketAlreadyExists: true,
      existingApplicantNip: 'PK-2024-9999',
      existingStatus: 'Menunggu Persetujuan',
      existingIsEmergency: 0,
      requestedStatus: 'Dibatalkan',
      isEmergency: 0,
    }
  );
  assert.equal(otherTicket.ok, false);
  if (!otherTicket.ok) assert.equal(otherTicket.status, 403);
});

test('authorizeTicketUpdateAction menegakkan peran atasan, pos jaga, dan kepemilikan karyawan', () => {
  const empApprove = authorizeTicketUpdateAction({ nip: 'PK-1', role: 'karyawan' }, 'approve', 'PK-1');
  assert.equal(empApprove.ok, false);

  const approverOk = authorizeTicketUpdateAction({ nip: 'PK-2015-1002', role: 'approver' }, 'approve', 'PK-1');
  assert.equal(approverOk.ok, true);

  const empScanOut = authorizeTicketUpdateAction({ nip: 'PK-1', role: 'karyawan' }, 'scan_out', 'PK-1');
  assert.equal(empScanOut.ok, false);

  const empTapInOther = authorizeTicketUpdateAction({ nip: 'PK-1', role: 'karyawan' }, 'tap_in', 'PK-2', false);
  assert.equal(empTapInOther.ok, false);

  const memberTapIn = authorizeTicketUpdateAction({ nip: 'PK-1', role: 'karyawan' }, 'tap_in', 'PK-2', true);
  assert.equal(memberTapIn.ok, true);
});

test('resolveSoftDeleteActor memaksa sesi non-admin memakai identitas cookie sendiri', () => {
  const emp = resolveSoftDeleteActor({ nip: 'PK-2024-8841', role: 'karyawan' }, 'admin', 'ADM-1');
  assert.deepEqual(emp, { role: 'karyawan', nip: 'PK-2024-8841' });

  const admin = resolveSoftDeleteActor({ nip: 'ADM-2016-019', role: 'admin' }, 'security', '');
  assert.deepEqual(admin, { role: 'security', nip: '' });
});
