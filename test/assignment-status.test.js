import test from 'node:test';
import assert from 'node:assert/strict';
import { assignmentStatus, parseDate } from '../src/shared/dates.js';

const now = new Date('2026-07-31T12:00:00');

test('sin asignación abierta, la VPN está deshabilitada', () => {
  assert.equal(assignmentStatus(null, now), 'deshabilitada');
});

test('calcula estados usando fechas completas e inclusivas', () => {
  assert.equal(assignmentStatus({ starts_at: '2026-08-01', ends_at: '2026-08-02' }, now), 'programada');
  assert.equal(assignmentStatus({ starts_at: '2026-07-31', ends_at: '2026-07-31' }, now), 'operativa');
  assert.equal(assignmentStatus({ starts_at: '2026-07-29', ends_at: '2026-07-30' }, now), 'suspendida');
});

test('valida fechas reales en formato ISO', () => {
  assert.equal(parseDate('2026-08-05'), '2026-08-05');
  assert.equal(parseDate('2026-02-30'), null);
  assert.equal(parseDate('05/08/2026'), null);
});
