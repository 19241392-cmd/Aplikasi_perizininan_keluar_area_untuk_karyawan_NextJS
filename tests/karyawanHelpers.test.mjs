import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDigitalPassQrPayload,
  buildEmergencyRequestQrPayload,
  computeEmployeeStats,
  filterEmployeeHistoryTickets,
  getActiveEmployeeTicket,
  getEmployeeTickets,
} from '@/services/karyawanHelpers';

const SAMPLE_TICKETS = [
  {
    id: 'TK-1',
    applicantNip: 'PK-2024-8841',
    applicantName: 'Budi Pratama, S.T.',
    department: 'Rekayasa',
    category: 'Dinas Kantor',
    type: 'Kembali ke Area',
    destination: 'Karawang',
    reason: 'Inspeksi pipa',
    plannedExit: '2026-12-18 09:00:00',
    status: 'Disetujui',
    isEmergency: false,
    isLate: false,
  },
  {
    id: 'TK-2',
    applicantNip: 'PK-2024-8842',
    applicantName: 'Arthur Morgan',
    department: 'Rekayasa',
    category: 'Dinas Kantor',
    type: 'Kembali ke Area',
    destination: 'Cikampek',
    reason: 'Tim lapangan',
    plannedExit: '2026-12-17 10:00:00',
    status: 'Selesai (Terlambat)',
    isEmergency: false,
    isLate: true,
    members: [{ nip: 'PK-2024-8841', name: 'Budi Pratama, S.T.', status: 'aktif' }],
  },
  {
    id: 'TK-3',
    applicantNip: 'PK-2024-8841',
    applicantName: 'Budi Pratama, S.T.',
    department: 'Rekayasa',
    category: 'Urusan Pribadi',
    type: 'Kembali ke Area',
    destination: 'Poliklinik',
    reason: 'Kontrol medis',
    plannedExit: '2026-12-16 08:00:00',
    status: 'Selesai',
    isEmergency: true,
    deletedByKaryawanNips: ['PK-2024-8841'],
  },
];

test('getEmployeeTickets dan getActiveEmployeeTicket menyaring kepemilikan, tim, dan arsip', () => {
  const visible = getEmployeeTickets(SAMPLE_TICKETS, 'PK-2024-8841');
  assert.deepEqual(
    visible.map((t) => t.id),
    ['TK-1', 'TK-2']
  );

  const active = getActiveEmployeeTicket(SAMPLE_TICKETS, 'PK-2024-8841');
  assert.equal(active?.id, 'TK-1');
});

test('computeEmployeeStats menghitung metrik dan kategori karyawan dengan akurat', () => {
  const stats = computeEmployeeStats(SAMPLE_TICKETS, 'PK-2024-8841');
  assert.equal(stats.total, 3);
  assert.equal(stats.activeCount, 1);
  assert.equal(stats.doneCount, 2);
  assert.equal(stats.lateCount, 1);
  assert.deepEqual(stats.byCategory, { dinas: 2, pribadi: 0, darurat: 1 });
});

test('filterEmployeeHistoryTickets memfilter kata kunci dan status dengan benar', () => {
  const bySearch = filterEmployeeHistoryTickets(SAMPLE_TICKETS, 'PK-2024-8841', {
    search: 'Cikampek',
    statusFilter: 'all',
  });
  assert.deepEqual(
    bySearch.map((t) => t.id),
    ['TK-2']
  );

  const byDone = filterEmployeeHistoryTickets(SAMPLE_TICKETS, 'PK-2024-8841', {
    statusFilter: 'selesai',
  });
  assert.deepEqual(
    byDone.map((t) => t.id),
    ['TK-2']
  );
});

test('buildDigitalPassQrPayload dan buildEmergencyRequestQrPayload menghasilkan format QR standar', () => {
  assert.equal(
    buildDigitalPassQrPayload(SAMPLE_TICKETS[0]),
    'KUJANG-PASS|TK-1|PK-2024-8841|Dinas Kantor|2026-12-18 09:00:00'
  );
  assert.equal(
    buildEmergencyRequestQrPayload({ id: 'IZ-EMG-1', applicantNip: 'PK-1', approverNip: 'PK-2' }),
    'KUJANG-EMG-REQ|IZ-EMG-1|PK-1|PK-2'
  );
});
