import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseWibDate,
  formatWibDisplay,
  toMysqlDatetime,
  computeLateMinutes,
  isPlannedExitExpired,
} from '@/services/wibTime';

test('parseWibDate menganggap string datetime tanpa offset sebagai WIB (+07:00)', () => {
  const parsed = parseWibDate('2026-12-18 09:30:00');
  assert.equal(parsed.toISOString(), '2026-12-18T02:30:00.000Z');
});

test('formatWibDisplay memformat jam UTC ke tampilan WIB dengan benar', () => {
  const formatted = formatWibDisplay('2026-10-02T02:55:00Z');
  assert.equal(formatted, '02 Oct 2026, 09.55 WIB');
});

test('toMysqlDatetime menghasilkan format SQL zona WIB', () => {
  assert.equal(toMysqlDatetime('2026-12-18T01:05:09Z'), '2026-12-18 08:05:09');
  assert.equal(toMysqlDatetime(''), null);
  assert.equal(toMysqlDatetime('invalid-date'), null);
});

test('computeLateMinutes menghitung selisih keterlambatan secara akurat', () => {
  assert.equal(computeLateMinutes('2026-12-18 10:00:00', '2026-12-18 09:45:00'), 0);
  assert.equal(computeLateMinutes('2026-12-18 10:00:00', '2026-12-18 10:27:40'), 27);
});

test('isPlannedExitExpired menghormati grace window 5 detik server', () => {
  assert.equal(isPlannedExitExpired('2026-12-18 10:00:00', '2026-12-18 09:59:50', 5000), false);
  assert.equal(isPlannedExitExpired('2026-12-18 10:00:00', '2026-12-18 10:00:01', 5000), true);
});
