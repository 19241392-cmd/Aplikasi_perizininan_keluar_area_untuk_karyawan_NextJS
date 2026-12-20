import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExcelReportRows,
  computeAdminMetrics,
  computeDepartmentVolume,
  computeHourlyTraffic,
  filterAdminReportTickets,
  filterAdminUsers,
  flattenAuditEvents,
} from '@/services/adminHelpers';

const SAMPLE_TICKETS = [
  {
    id: 'TK-201',
    applicantNip: 'PK-2024-8841',
    applicantName: 'Budi Pratama, S.T.',
    department: 'Rekayasa',
    category: 'Dinas Kantor',
    type: 'Kembali ke Area',
    destination: 'Karawang',
    reason: 'Audit vendor',
    plannedExit: '18 Des 2026, 08.30 WIB',
    estimatedReturn: '18 Des 2026, 11.30 WIB',
    scanOutTime: '18 Des 2026, 08.45 WIB',
    status: 'Sedang di Luar',
    timeline: [
      { event: 'Pengajuan Dibuat', time: '08.15 WIB', by: 'Budi Pratama', desc: 'Tiket baru' },
      { event: 'Scan Out Pos Jaga', time: '08.45 WIB', by: 'Pos 1', desc: 'Keluar area' },
    ],
  },
  {
    id: 'TK-202',
    applicantNip: 'PK-2022-4410',
    applicantName: 'Siti Aminah, S.E.',
    department: 'Rekayasa',
    category: 'Urusan Pribadi',
    type: 'Tidak Kembali',
    destination: 'Cikampek',
    reason: 'Keperluan keluarga',
    plannedExit: '18 Des 2026, 10.15 WIB',
    scanOutTime: '18 Des 2026, 10.20 WIB',
    status: 'Terlambat',
    lateMinutes: 25,
    timeline: [{ event: 'Terlambat Kembali', time: '12.25 WIB', by: 'Sistem', desc: 'Lewat batas' }],
  },
  {
    id: 'TK-203',
    applicantNip: 'PK-2020-1122',
    applicantName: 'Andi Wijaya',
    department: 'Produksi NPK',
    category: 'Dinas Kantor',
    type: 'Kembali ke Area',
    destination: 'Purwakarta',
    reason: 'Inspeksi pipa',
    plannedExit: '18 Des 2026, 13.00 WIB',
    status: 'Menunggu Persetujuan',
  },
  {
    id: 'TK-204',
    applicantNip: 'PK-2019-7788',
    applicantName: 'Rina Kusuma',
    department: 'K3LH',
    category: 'Keperluan Kesehatan',
    type: 'Kembali ke Area',
    destination: 'RS Karya Husada',
    reason: 'Darurat medis',
    isEmergency: true,
    plannedExit: '18 Des 2026, 09.10 WIB',
    scanOutTime: '18 Des 2026, 09.12 WIB',
    scanInTime: '18 Des 2026, 12.40 WIB',
    status: 'Selesai (Tepat Waktu)',
    timeline: [{ event: 'Tap In Gerbang', time: '12.40 WIB', by: 'Pos 2', desc: 'Kembali aman' }],
  },
  {
    id: 'TK-205',
    applicantNip: 'PK-2018-5501',
    applicantName: 'Dedi Mulyana',
    department: 'Keuangan',
    category: 'Dinas Kantor',
    type: 'Kembali ke Area',
    destination: 'Jakarta',
    reason: 'Rapat bank',
    plannedExit: '18 Des 2026, 07.00 WIB',
    status: 'Kedaluwarsa',
    deletedFromAudit: true,
    timeline: [{ event: 'Kedaluwarsa', time: '10.00 WIB', by: 'Sistem', desc: 'Arsip audit' }],
  },
  {
    id: 'TK-206',
    applicantNip: 'PK-2021-3309',
    applicantName: 'Eko Santoso',
    department: 'Logistik',
    category: 'Urusan Pribadi',
    type: 'Kembali ke Area',
    destination: 'Subang',
    reason: 'Urusan bank',
    plannedExit: '18 Des 2026, 14.00 WIB',
    status: 'Disetujui',
  },
];

const SAMPLE_USERS = [
  {
    id: 'u1',
    kujangId: 'PK-2024-8841',
    nip: 'PK-2024-8841',
    name: 'Budi Pratama, S.T.',
    email: 'budi@pupuk-kujang.co.id',
    role: 'Karyawan',
    roleKey: 'karyawan',
    department: 'Rekayasa',
    status: 'Aktif',
  },
  {
    id: 'u2',
    kujangId: 'PK-2010-0001',
    nip: 'PK-2010-0001',
    name: 'Drs. Rahmat Hidayat',
    email: 'rahmat.k3@pupuk-kujang.co.id',
    role: 'Admin Pengamanan & K3',
    roleKey: 'admin',
    department: 'K3 & Pengamanan',
    status: 'Aktif',
  },
];

test('computeAdminMetrics menghitung headcount luar area dan rincian 7 status dengan tepat', () => {
  const m = computeAdminMetrics(SAMPLE_TICKETS);
  assert.equal(m.total, 6);
  assert.equal(m.outsideCount, 2);
  assert.equal(m.overdueCount, 1);
  assert.equal(m.pendingCount, 1);
  assert.equal(m.approvedCount, 1);
  assert.equal(m.completedCount, 1);
  assert.equal(m.expiredCount, 1);
  assert.deepEqual(
    m.outsideTickets.map((t) => t.id),
    ['TK-201', 'TK-202']
  );
});

test('computeDepartmentVolume mengurutkan departemen terbanyak dan menghitung persentase relatif', () => {
  const top = computeDepartmentVolume(SAMPLE_TICKETS, 3);
  assert.equal(top.length, 3);
  assert.equal(top[0].department, 'Rekayasa');
  assert.equal(top[0].count, 2);
  assert.equal(top[0].percentage, 100);
});

test('computeHourlyTraffic mengelompokkan trafik keluar dan masuk ke slot 2-jam', () => {
  const traffic = computeHourlyTraffic(SAMPLE_TICKETS);
  const slot08 = traffic.find((x) => x.hourLabel === '08:00');
  const slot12 = traffic.find((x) => x.hourLabel === '12:00');
  assert.ok(slot08 && slot08.outCount >= 2);
  assert.ok(slot12 && slot12.inCount === 1);
});

test('flattenAuditEvents melewati tiket yang dihapus dari audit serta mendukung filter dan pencarian', () => {
  const all = flattenAuditEvents(SAMPLE_TICKETS);
  assert.equal(all.some((ev) => ev.ticketId === 'TK-205'), false);
  assert.equal(all.length, 4);

  const scanEvents = flattenAuditEvents(SAMPLE_TICKETS, { eventFilter: 'scan out' });
  assert.equal(scanEvents.length, 1);
  assert.equal(scanEvents[0].ticketId, 'TK-201');

  const searchRina = flattenAuditEvents(SAMPLE_TICKETS, { search: 'Rina' });
  assert.equal(searchRina.length, 1);
  assert.equal(searchRina[0].ticketId, 'TK-204');
});

test('filterAdminReportTickets menyaring status final, kategori darurat, dan kata kunci', () => {
  const finals = filterAdminReportTickets(SAMPLE_TICKETS, { statusFilter: 'final' });
  assert.deepEqual(
    finals.map((t) => t.id),
    ['TK-204', 'TK-205']
  );

  const emergency = filterAdminReportTickets(SAMPLE_TICKETS, {
    statusFilter: 'all',
    categoryFilter: 'darurat',
  });
  assert.deepEqual(
    emergency.map((t) => t.id),
    ['TK-204']
  );

  const searched = filterAdminReportTickets(SAMPLE_TICKETS, {
    statusFilter: 'all',
    search: 'purwakarta',
  });
  assert.deepEqual(
    searched.map((t) => t.id),
    ['TK-203']
  );
});

test('buildExcelReportRows memformat baris laporan Excel termasuk label darurat dan keterlambatan', () => {
  const rows = buildExcelReportRows([SAMPLE_TICKETS[1], SAMPLE_TICKETS[3]]);
  assert.equal(rows.length, 2);
  assert.equal(rows[0]['No. Tiket'], 'TK-202');
  assert.equal(rows[0]['Terlambat (Menit)'], 25);
  assert.equal(rows[1].Kategori, 'Keperluan Kesehatan (Darurat)');
  assert.equal(rows[1]['Scan In / Tap In'], '18 Des 2026, 12.40 WIB');
});

test('filterAdminUsers menyaring direktori user berdasarkan role dan pencarian NIP/nama', () => {
  const admins = filterAdminUsers(SAMPLE_USERS, { roleFilter: 'admin' });
  assert.deepEqual(
    admins.map((u) => u.nip),
    ['PK-2010-0001']
  );

  const byEmail = filterAdminUsers(SAMPLE_USERS, { search: 'budi@pupuk-kujang' });
  assert.deepEqual(
    byEmail.map((u) => u.nip),
    ['PK-2024-8841']
  );
});
