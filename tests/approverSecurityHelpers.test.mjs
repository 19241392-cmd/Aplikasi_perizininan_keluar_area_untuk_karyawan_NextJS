import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildApproverQueues,
  isTicketAssignedToApprover,
  parseEmergencyRequestQrText,
} from '@/services/approverHelpers';
import {
  buildSecurityQueues,
  evaluateGateScanEligibility,
  findTicketByScanQuery,
} from '@/services/securityHelpers';

const HENDRA = { nip: 'PK-2015-1002', name: 'Ir. Hendra Gunawan, M.T.', roleKey: 'approver' };
const DEWI = { nip: 'PK-2012-0845', name: 'Dewi Sartika, S.T., M.M.', roleKey: 'approver2' };

const MOCK_TICKETS = [
  {
    id: 'TK-101',
    applicantNip: 'PK-2024-8841',
    applicantName: 'Budi Pratama, S.T.',
    department: 'Rekayasa',
    category: 'Dinas Kantor',
    type: 'Kembali ke Area',
    destination: 'Karawang',
    reason: 'Koordinasi',
    plannedExit: '2026-12-18 09:00:00',
    estimatedReturn: '2026-12-18 11:00:00',
    status: 'Menunggu Persetujuan',
    approverNip: 'PK-2015-1002',
    approverName: 'Ir. Hendra Gunawan, M.T.',
  },
  {
    id: 'TK-102',
    applicantNip: 'PK-2024-8841',
    applicantName: 'Budi Pratama, S.T.',
    department: 'Rekayasa',
    category: 'Urusan Pribadi',
    type: 'Kembali ke Area',
    destination: 'Bandung',
    reason: 'Dialihkan ke Plt',
    plannedExit: '2026-12-18 10:00:00',
    status: 'Menunggu Persetujuan',
    approverNip: 'PK-2015-1002',
    reassignedTo: 'Dewi Sartika, S.T., M.M.',
    reassignedToNip: 'PK-2012-0845',
    reassignedFrom: 'Ir. Hendra Gunawan, M.T.',
    reassignedFromNip: 'PK-2015-1002',
  },
  {
    id: 'TK-103',
    applicantNip: 'PK-2024-8845',
    applicantName: 'Moreno Ardiansyah, S.T.',
    department: 'Rekayasa',
    category: 'Dinas Kantor',
    type: 'Kembali ke Area',
    destination: 'Bekasi',
    reason: 'Audit vendor',
    plannedExit: '2026-12-18 08:00:00',
    status: 'Disetujui',
    approverNip: 'PK-2015-1002',
  },
  {
    id: 'TK-104',
    applicantNip: 'PK-2024-8846',
    applicantName: 'Gusti Pratama, S.Tr.T.',
    department: 'Rekayasa',
    category: 'Urusan Pribadi',
    type: 'Kembali ke Area',
    destination: 'Klinik',
    reason: 'Pemeriksaan',
    plannedExit: '2026-12-18 08:00:00',
    status: 'Sedang di Luar',
    scanOutGate: 'Pos 1 Gerbang Utama',
    scanOutTime: '18 Dec 2026, 08.10 WIB',
    approverNip: 'PK-2012-0845',
  },
];

test('isTicketAssignedToApprover memisahkan tiket langsung dan tiket pengalihan Plt', () => {
  assert.equal(isTicketAssignedToApprover(MOCK_TICKETS[0], HENDRA), true);
  assert.equal(isTicketAssignedToApprover(MOCK_TICKETS[1], HENDRA), false);
  assert.equal(isTicketAssignedToApprover(MOCK_TICKETS[1], DEWI), true);
});

test('buildApproverQueues memetakan antrean persetujuan, pantauan pengalihan, dan tim di luar', () => {
  const hendraQueues = buildApproverQueues(MOCK_TICKETS, HENDRA, new Set(['PK-2024-8841']));
  assert.deepEqual(
    hendraQueues.pendingPermits.map((t) => t.id),
    ['TK-101']
  );
  assert.deepEqual(
    hendraQueues.reassignedWatch.map((t) => t.id),
    ['TK-102']
  );

  const dewiQueues = buildApproverQueues(MOCK_TICKETS, DEWI);
  assert.deepEqual(
    dewiQueues.pendingPermits.map((t) => t.id),
    ['TK-102']
  );
  assert.deepEqual(
    dewiQueues.outsideSubordinates.map((t) => t.id),
    ['TK-104']
  );
});

test('parseEmergencyRequestQrText mem-parsing QR permintaan darurat dengan benar', () => {
  assert.deepEqual(
    parseEmergencyRequestQrText('KUJANG-EMG-REQ|IZ-EMG-99|PK-2024-8841|PK-2015-1002'),
    { ticketId: 'IZ-EMG-99', isEmergencyReq: true }
  );
});

test('findTicketByScanQuery dan evaluateGateScanEligibility memvalidasi QR & aksi gerbang Pos Jaga', () => {
  const foundByQr = findTicketByScanQuery(
    MOCK_TICKETS,
    'KUJANG-PASS|TK-103|PK-2024-8845|Dinas Kantor|2026-12-18'
  );
  assert.equal(foundByQr?.id, 'TK-103');
  assert.equal(evaluateGateScanEligibility(foundByQr).actionType, 'scan_out');

  const outsideTicket = findTicketByScanQuery(MOCK_TICKETS, 'PK-2024-8846');
  assert.equal(outsideTicket?.id, 'TK-104');
  assert.equal(evaluateGateScanEligibility(outsideTicket).actionType, 'tap_in');

  const blockedPending = evaluateGateScanEligibility(MOCK_TICKETS[0]);
  assert.equal(blockedPending.actionType, 'blocked');
});

test('buildSecurityQueues menyaring siap keluar, di luar, dan log berdasarkan pos jaga', () => {
  const pos1 = buildSecurityQueues(MOCK_TICKETS, 'Pos 1');
  assert.deepEqual(
    pos1.readyForExit.map((t) => t.id),
    ['TK-103']
  );
  assert.deepEqual(
    pos1.currentlyOutside.map((t) => t.id),
    ['TK-104']
  );
  assert.deepEqual(
    pos1.gateLogs.map((t) => t.id),
    ['TK-104']
  );

  const pos2 = buildSecurityQueues(MOCK_TICKETS, 'Pos 2');
  assert.equal(pos2.gateLogs.length, 0);
});
