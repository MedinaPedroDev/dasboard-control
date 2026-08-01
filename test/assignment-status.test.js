import test from 'node:test';
import assert from 'node:assert/strict';
import { assignmentStatus } from '../src/shared/dates.js';

const now = new Date('2026-07-31T12:00:00');

test('sin asignación abierta, la VPN está deshabilitada', () => {
  assert.equal(assignmentStatus(null, now), 'deshabilitada');
});

test('calcula asignaciones programadas, operativas y suspendidas', () => {
  assert.equal(assignmentStatus({ starts_at: '2026-08-01 12:00:00', ends_at: '2026-08-02 12:00:00' }, now), 'programada');
  assert.equal(assignmentStatus({ starts_at: '2026-07-31 10:00:00', ends_at: '2026-07-31 14:00:00' }, now), 'operativa');
  assert.equal(assignmentStatus({ starts_at: '2026-07-29 10:00:00', ends_at: '2026-07-30 14:00:00' }, now), 'suspendida');
});
