import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isFinalStatus,
  isPreGateStatus,
  isOutsideAreaStatus,
  isPulangMendahuluiType,
  sanitizeGateFieldsForStatus,
} from '@/services/ticketRules';

test('klasifikasi status final, pra-gerbang, dan di luar area akurat', () => {
  assert.equal(isFinalStatus('Selesai'), true);
  assert.equal(isFinalStatus('Selesai (Terlambat)'), true);
  assert.equal(isFinalStatus('Disetujui'), false);

  assert.equal(isPreGateStatus('Menunggu Persetujuan'), true);
  assert.equal(isPreGateStatus('Sedang di Luar'), false);

  assert.equal(isOutsideAreaStatus('Sedang di Luar'), true);
  assert.equal(isOutsideAreaStatus('Terlambat'), true);
  assert.equal(isOutsideAreaStatus('Selesai'), false);
});

test('isPulangMendahuluiType mengenali variasi izin pulang awal', () => {
  assert.equal(isPulangMendahuluiType('Pulang Mendahului'), true);
  assert.equal(isPulangMendahuluiType('Tidak Kembali (Pulang)'), true);
  assert.equal(isPulangMendahuluiType('Kembali ke Area'), false);
});

test('sanitizeGateFieldsForStatus membersihkan field gerbang sesuai fase tiket', () => {
  const preGate = sanitizeGateFieldsForStatus('Disetujui', {
    scanOutGate: 'Pos 1',
    scanOutTime: '09:00',
    scanInGate: 'Pos 1',
    scanInTime: '10:00',
    tapInTime: '10:00',
  });
  assert.equal(preGate.scanOutGate, null);
  assert.equal(preGate.scanOutTime, null);
  assert.equal(preGate.scanInGate, null);
  assert.equal(preGate.tapInTime, null);

  const outside = sanitizeGateFieldsForStatus('Sedang di Luar', {
    scanOutGate: 'Pos 1',
    scanOutTime: '09:00',
    scanInGate: 'Pos 2',
    scanInTime: '11:00',
  });
  assert.equal(outside.scanOutGate, 'Pos 1');
  assert.equal(outside.scanOutTime, '09:00');
  assert.equal(outside.scanInGate, null);
  assert.equal(outside.scanInTime, null);
});
